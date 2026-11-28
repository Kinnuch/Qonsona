#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>

// Read only the selection exposed by the focused element or one of its ancestors.
static id attribute(AXUIElementRef element, CFStringRef name) {
    CFTypeRef value = NULL;
    if (AXUIElementCopyAttributeValue(element, name, &value) != kAXErrorSuccess) return nil;
    return CFBridgingRelease(value);
}

static NSString *selectedText(AXUIElementRef element) {
    id text = attribute(element, kAXSelectedTextAttribute);
    if ([text isKindOfClass:[NSString class]] && [text length]) return text;

    // Safari and Chromium can expose a web page selection as text markers.
    id range = attribute(element, CFSTR("AXSelectedTextMarkerRange"));
    if (!range) return nil;
    CFTypeRef value = NULL;
    if (AXUIElementCopyParameterizedAttributeValue(element, CFSTR("AXStringForTextMarkerRange"),
            (__bridge CFTypeRef)range, &value) != kAXErrorSuccess) return nil;
    id result = CFBridgingRelease(value);
    return [result isKindOfClass:[NSString class]] ? result : nil;
}

int main(void) {
    @autoreleasepool {
        if (!AXIsProcessTrusted()) return 1;
        pid_t pid = NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier;
        if (pid <= 0) return 0;
        id app = CFBridgingRelease(AXUIElementCreateApplication(pid));
        AXUIElementRef appRef = (__bridge AXUIElementRef)app;
        AXUIElementSetMessagingTimeout(appRef, 1);
        // Some browsers expose the page tree only after an accessibility client opts in.
        // Set the accessibility attributes on this foreground application only.
        AXUIElementSetAttributeValue(appRef, CFSTR("AXManualAccessibility"), kCFBooleanTrue);
        AXUIElementSetAttributeValue(appRef, CFSTR("AXEnhancedUserInterface"), kCFBooleanTrue);
        id focused = attribute(appRef, kAXFocusedUIElementAttribute);
        id element = focused;
        for (unsigned depth = 0; element && depth < 24; depth++) {
            AXUIElementRef ref = (__bridge AXUIElementRef)element;
            if ([attribute(ref, kAXSubroleAttribute) isEqual:@"AXSecureTextField"]) break;
            NSString *selection = selectedText(ref);
            if (selection.length > 0) {
                if (selection.length <= 256 &&
                    NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier == pid &&
                    [focused isEqual:attribute(appRef, kAXFocusedUIElementAttribute)]) {
                    NSData *bytes = [selection dataUsingEncoding:NSUTF8StringEncoding];
                    fwrite(bytes.bytes, 1, bytes.length, stdout);
                }
                break;
            }
            element = attribute(ref, kAXParentAttribute);
            if ([element isEqual:app] || (element && CFGetTypeID((__bridge CFTypeRef)element) != AXUIElementGetTypeID())) break;
        }
    }
    return 0;
}
