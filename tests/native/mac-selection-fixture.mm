// Replace only the macOS boundary in this test build. The .app ships a separate
// build of selection-mac.mm with the real frameworks and no fixture entry point.
#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
#include <cstdlib>
#include <cstring>
#include <unistd.h>

static bool scenario(const char *name) {
    const char *current = std::getenv("QON_TEST_SELECTION_CASE");
    return current && !std::strcmp(current, name);
}

@interface FixtureWorkspace : NSObject
+ (instancetype)sharedWorkspace;
- (instancetype)frontmostApplication;
- (pid_t)processIdentifier;
@end

@implementation FixtureWorkspace
+ (instancetype)sharedWorkspace { return [self new]; }
- (instancetype)frontmostApplication { return self; }
- (pid_t)processIdentifier { return scenario("self") ? getpid() : getpid() + 1; }
@end

static AXUIElementRef fixtureApplication(pid_t) {
    return (AXUIElementRef)CFBridgingRetain(@"app");
}

static unsigned focusReads = 0;
static unsigned webReads = 0;

static AXError copyAttribute(AXUIElementRef raw, CFStringRef attr, CFTypeRef *out) {
    NSString *node = (__bridge NSString *)raw;
    id value = nil;
    if ([node isEqual:@"app"]) {
        if (CFEqual(attr, kAXFocusedUIElementAttribute)) {
            if (scenario("password")) value = @"password";
            else if (scenario("textedit") || scenario("range") || scenario("empty-range")) value = @"editor";
            else if (scenario("moved") && ++focusReads > 1) value = @"different";
            else value = @"window";
        } else if (CFEqual(attr, kAXFocusedWindowAttribute)) value = @"window";
        else if (CFEqual(attr, kAXFrontmostAttribute)) value = @YES;
    }
    if (CFEqual(attr, kAXRoleAttribute)) {
        value = @{@"window": @"AXWindow", @"container": @"AXGroup",
                  @"web": @"AXWebArea", @"password": @"AXTextField", @"editor": @"AXTextArea"}[node];
    }
    if ([node isEqual:@"editor"]) {
        if (CFEqual(attr, kAXSelectedTextAttribute) && scenario("textedit")) value = @"café";
        if (CFEqual(attr, kAXSelectedTextRangeAttribute) && !scenario("textedit")) {
            CFRange range = CFRangeMake(5, scenario("empty-range") ? 0 : 4);
            *out = AXValueCreate(kAXValueTypeCFRange, &range);
            return kAXErrorSuccess;
        }
    }
    if ([node isEqual:@"password"]) {
        if (CFEqual(attr, kAXSubroleAttribute)) value = @"AXSecureTextField";
        if (CFEqual(attr, kAXSelectedTextAttribute)) value = @"must-never-be-returned";
    }
    if ([node isEqual:@"web"]) {
        if (CFEqual(attr, kAXSelectedTextAttribute) && !scenario("marker") &&
            (!scenario("cold") || ++webReads > 1)) value = @"café";
        if (CFEqual(attr, CFSTR("AXSelectedTextMarkerRange")) && scenario("marker"))
            value = @"synthetic-range";
    }
    if (!value) return kAXErrorNoValue;
    *out = CFBridgingRetain(value);
    return kAXErrorSuccess;
}

static AXError copyChildren(AXUIElementRef raw, CFStringRef key, CFIndex, CFIndex, CFArrayRef *out) {
    if (!CFEqual(key, CFSTR("AXVisibleChildren")) && !CFEqual(key, kAXChildrenAttribute))
        return kAXErrorAttributeUnsupported;
    NSString *node = (__bridge NSString *)raw;
    NSArray *children = [node isEqual:@"window"] ? @[@"container"]
                        : [node isEqual:@"container"] ? @[@"web"] : @[];
    *out = (CFArrayRef)CFBridgingRetain(children);
    return kAXErrorSuccess;
}

static AXError copyParameterized(AXUIElementRef, CFStringRef key, CFTypeRef range, CFTypeRef *out) {
    if (CFEqual(key, kAXStringForRangeParameterizedAttribute) && CFGetTypeID(range) == AXValueGetTypeID()) {
        CFRange requested;
        if (!AXValueGetValue((AXValueRef)range, kAXValueTypeCFRange, &requested) ||
            requested.location != 5 || requested.length != 4) return kAXErrorNoValue;
    } else if (!CFEqual(key, CFSTR("AXStringForTextMarkerRange")) ||
               ![(__bridge id)range isEqual:@"synthetic-range"]) return kAXErrorNoValue;
    *out = CFBridgingRetain(@"café");
    return kAXErrorSuccess;
}

#define NSWorkspace FixtureWorkspace
#define AXIsProcessTrusted() (!scenario("permission"))
#define AXUIElementGetTypeID CFStringGetTypeID
#define AXUIElementCreateApplication fixtureApplication
#define AXUIElementSetMessagingTimeout(...) (void)0
#define AXUIElementSetAttributeValue(...) (void)0
#define AXUIElementCopyAttributeValue copyAttribute
#define AXUIElementCopyAttributeValues copyChildren
#define AXUIElementCopyParameterizedAttributeValue copyParameterized
#include "../../scripts/native/selection-mac.mm"
