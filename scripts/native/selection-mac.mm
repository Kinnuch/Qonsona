#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
#include <node_api.h>
#include <chrono>
#include <memory>

using Clock = std::chrono::steady_clock;
using namespace std::chrono_literals;

// AX calls can involve IPC with another application. Keep them off Electron's UI thread.
struct Request {
    napi_deferred deferred{};
    napi_async_work work{};
    pid_t pid{};
    Clock::time_point deadline;
    const char *status = "unavailable";
    NSString *text = nil;
};

static bool isElement(id obj) {
    return obj && CFGetTypeID((__bridge CFTypeRef)obj) == AXUIElementGetTypeID();
}

static AXUIElementRef ref(id element) { return (__bridge AXUIElementRef)element; }

static bool canQuery(id element, const Request& request) {
    if (!isElement(element) || Clock::now() >= request.deadline) return false;
    AXUIElementSetMessagingTimeout(ref(element), 0.20);
    return true;
}

static id attribute(id element, CFStringRef key, const Request& request) {
    if (!canQuery(element, request)) return nil;
    CFTypeRef value = nullptr;
    if (AXUIElementCopyAttributeValue(ref(element), key, &value) != kAXErrorSuccess) return nil;
    return CFBridgingRelease(value);
}

static bool protectedElement(id element, const Request& request) {
    return [attribute(element, kAXSubroleAttribute, request) isEqual:@"AXSecureTextField"] ||
           [attribute(element, CFSTR("AXProtectedContent"), request) isEqual:@YES];
}

static NSString *stringForRange(id element, CFStringRef key, id range, const Request& request) {
    if (!range || !canQuery(element, request)) return nil;
    CFTypeRef value = nullptr;
    if (AXUIElementCopyParameterizedAttributeValue(ref(element), key,
            (__bridge CFTypeRef)range, &value) != kAXErrorSuccess) return nil;
    id result = CFBridgingRelease(value);
    return [result isKindOfClass:NSString.class] ? result : nil;
}

static NSString *selection(id element, const Request& request) {
    id text = attribute(element, kAXSelectedTextAttribute, request);
    if ([text isKindOfClass:NSString.class] && [text length]) return text;
    id marker = attribute(element, CFSTR("AXSelectedTextMarkerRange"), request);
    NSString *fromMarker = stringForRange(element, CFSTR("AXStringForTextMarkerRange"), marker, request);
    if (fromMarker.length) return fromMarker;
    id range = attribute(element, kAXSelectedTextRangeAttribute, request);
    if (!range || CFGetTypeID((__bridge CFTypeRef)range) != AXValueGetTypeID()) return nil;
    CFRange bounds;
    if (!AXValueGetValue((__bridge AXValueRef)range, kAXValueTypeCFRange, &bounds) ||
        bounds.location < 0 || bounds.length <= 0 || bounds.length > 256) return nil;
    return stringForRange(element, kAXStringForRangeParameterizedAttribute, range, request);
}

// Chromium can leave AX focus on the outer window after the user selects ordinary page text.
// Search for web areas in that one window. Do not read arbitrary element values or documents
// from other windows, and never return an ambiguous selection from two different web areas.
static NSString *visibleWebSelection(id window, const Request& request) {
    if (!isElement(window)) return nil;
    const auto scanUntil = request.deadline - 500ms; // Reserve time to recheck the focused element and window.
    NSMutableArray *queue = [NSMutableArray arrayWithObject:window];
    NSMutableSet *visited = [NSMutableSet setWithObject:window];
    NSString *found = nil;
    for (NSUInteger i = 0; i < queue.count && Clock::now() < scanUntil; ++i) {
        id node = queue[i];
        if (protectedElement(node, request) || [attribute(node, CFSTR("AXHidden"), request) isEqual:@YES]) continue;
        id role = attribute(node, kAXRoleAttribute, request);
        if ([role isEqual:@"AXWebArea"]) {
            NSString *text = selection(node, request);
            if (text.length) {
                if (found && ![found isEqual:text]) return nil;
                found = text;
            }
            continue;
        }
        // Standard tab selectors and toolbars cannot contain the active page's web area.
        if ([role isEqual:@"AXToolbar"] || [role isEqual:@"AXMenuBar"] ||
            [role isEqual:@"AXTabButton"] || [role isEqual:@"AXTextField"]) continue;
        for (NSString *key in @[@"AXVisibleChildren", @"AXChildren"]) {
            if (!canQuery(node, request)) break;
            CFArrayRef children = nullptr;
            if (AXUIElementCopyAttributeValues(ref(node), (__bridge CFStringRef)key, 0, 24, &children) != kAXErrorSuccess) continue;
            NSArray *items = CFBridgingRelease(children);
            for (id child in items) {
                if (queue.count >= 96) break;
                if (isElement(child) && ![visited containsObject:child]) {
                    [visited addObject:child];
                    [queue addObject:child];
                }
            }
            if (items.count) break;
        }
    }
    return found;
}

static bool same(id a, id b) { return a && b && CFEqual((__bridge CFTypeRef)a, (__bridge CFTypeRef)b); }

static void readFromApp(Request& request) {
    if (!AXIsProcessTrusted()) { request.status = "permission-denied"; return; }
    id app = CFBridgingRelease(AXUIElementCreateApplication(request.pid));
    if (!canQuery(app, request)) return;
    AXUIElementSetAttributeValue(ref(app), CFSTR("AXManualAccessibility"), kCFBooleanTrue);
    if (canQuery(app, request))
        AXUIElementSetAttributeValue(ref(app), CFSTR("AXEnhancedUserInterface"), kCFBooleanTrue);

    id initialFocus = nil, initialWindow = nil;
    for (unsigned attempt = 0; attempt < 5 && Clock::now() < request.deadline; ++attempt) {
        if (attempt) [NSThread sleepForTimeInterval:0.10];
        id front = attribute(app, kAXFrontmostAttribute, request);
        if ([front isEqual:@NO]) { request.status = "focus-changed"; return; }
        id focus = attribute(app, kAXFocusedUIElementAttribute, request);
        id window = attribute(app, kAXFocusedWindowAttribute, request);
        if (!isElement(focus) || !isElement(window)) continue;
        if (!initialFocus) { initialFocus = focus; initialWindow = window; }
        if (!same(focus, initialFocus) || !same(window, initialWindow)) {
            request.status = "focus-changed";
            return;
        }
        request.status = "no-selection";
        NSMutableArray *chain = [NSMutableArray array];
        for (id node = focus; isElement(node) && !same(node, app) && chain.count < 24; ) {
            if (protectedElement(node, request)) return;
            [chain addObject:node];
            if (same(node, window)) break;
            id parent = attribute(node, kAXParentAttribute, request);
            if (!parent || same(node, parent)) break;
            node = parent;
        }
        NSString *text = nil;
        id focusRole = attribute(focus, kAXRoleAttribute, request);
        bool editing = [focusRole isEqual:@"AXTextField"] || [focusRole isEqual:@"AXTextArea"] ||
                       [focusRole isEqual:@"AXComboBox"];
        for (id node in chain) {
            text = selection(node, request);
            if (text.length || editing) break;
        }
        if (!text.length) {
            if (focusRole && [@[@"AXApplication", @"AXWindow", @"AXSheet", @"AXGroup", @"AXSplitGroup",
                                @"AXScrollArea", @"AXWebArea"] containsObject:focusRole]) {
                text = visibleWebSelection(window, request);
            }
        }
        if (!text.length) continue;
        if (text.length > 256) return;
        if (!same(focus, attribute(app, kAXFocusedUIElementAttribute, request)) ||
            !same(window, attribute(app, kAXFocusedWindowAttribute, request))) {
            request.status = "focus-changed";
            return;
        }
        request.text = text;
        request.status = "ok";
        return;
    }
}

static void execute(napi_env, void *data) {
    auto *request = static_cast<Request *>(data);
    @autoreleasepool {
        @try { readFromApp(*request); }
        @catch (NSException *exception) { request->status = "unavailable"; request->text = nil; }
    }
}

static void resolveResult(napi_env env, napi_deferred deferred, const char *status, NSString *text) {
    napi_value result, jsStatus;
    NSData *bytes = text ? [text dataUsingEncoding:NSUTF8StringEncoding] : nil;
    if (text && !bytes.length) status = "unavailable";
    napi_create_object(env, &result);
    napi_create_string_utf8(env, status, NAPI_AUTO_LENGTH, &jsStatus);
    napi_set_named_property(env, result, "status", jsStatus);
    if (bytes.length) {
        napi_value jsText;
        napi_create_string_utf8(env, (const char *)bytes.bytes, bytes.length, &jsText);
        napi_set_named_property(env, result, "text", jsText);
    }
    napi_resolve_deferred(env, deferred, result);
}

static void complete(napi_env env, napi_status workStatus, void *data) {
    std::unique_ptr<Request> request(static_cast<Request *>(data));
    if (!env) return;
    @autoreleasepool {
        if (workStatus != napi_ok) resolveResult(env, request->deferred, "unavailable", nil);
        else if (NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier != request->pid)
            resolveResult(env, request->deferred, "focus-changed", nil);
        else resolveResult(env, request->deferred, request->status, request->text);
    }
    napi_delete_async_work(env, request->work);
}

static napi_value readSelection(napi_env env, napi_callback_info) {
    std::unique_ptr<Request> request(new Request());
    napi_value promise, name;
    if (napi_create_promise(env, &request->deferred, &promise) != napi_ok) return nullptr;
    // A trust check must finish before touching any external application.
    if (!AXIsProcessTrusted()) {
        resolveResult(env, request->deferred, "permission-denied", nil);
        return promise;
    }
    request->pid = NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier;
    request->deadline = Clock::now() + 2200ms;
    if (request->pid <= 0 || request->pid == NSProcessInfo.processInfo.processIdentifier) {
        resolveResult(env, request->deferred, "no-selection", nil);
        return promise;
    }
    napi_create_string_utf8(env, "Qonsona read selection", NAPI_AUTO_LENGTH, &name);
    if (napi_create_async_work(env, nullptr, name, execute, complete, request.get(), &request->work) != napi_ok ||
        napi_queue_async_work(env, request->work) != napi_ok) {
        if (request->work) napi_delete_async_work(env, request->work);
        resolveResult(env, request->deferred, "unavailable", nil);
        return promise;
    }
    request.release();
    return promise;
}

static napi_value isTrusted(napi_env env, napi_callback_info) {
    napi_value result;
    napi_get_boolean(env, AXIsProcessTrusted(), &result);
    return result;
}

NAPI_MODULE_INIT() {
    napi_property_descriptor exportsList[] = {
        { "readSelection", nullptr, readSelection, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "isTrusted", nullptr, isTrusted, nullptr, nullptr, nullptr, napi_default, nullptr }
    };
    if (napi_define_properties(env, exports, 2, exportsList) != napi_ok) return nullptr;
    return exports;
}
