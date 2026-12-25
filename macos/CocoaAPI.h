// macOS 13+. Public Objective-C interface subset used by the cross compiler.
// Only the platform frameworks are loaded at runtime.
#include <objc/NSObject.h>
#include <dispatch/dispatch.h>
#include <unistd.h>
#include <sys/stat.h>
#include <stdlib.h>
#include <fcntl.h>
#include <signal.h>
#include <string.h>
typedef struct CGPoint { double x,y; } CGPoint;
typedef struct CGSize { double width,height; } CGSize;
typedef struct CGRect { CGPoint origin; CGSize size; } CGRect;
typedef CGRect NSRect;
typedef CGSize NSSize;
typedef void (^Reply)(id,NSString *);
@class NSData, NSDictionary, NSArray, NSURL, NSError, NSNumber, NSFileHandle, NSWindow, NSView, NSMenu, NSMenuItem, NSNotification, NSURLResponse, NSScreen;
@interface NSString : NSObject
+ (id)stringWithFormat:(NSString *)s,...;
+ (id)stringWithUTF8String:(const char *)s;
- (instancetype)initWithData:(NSData *)data encoding:(NSUInteger)e;
- (NSData *)dataUsingEncoding:(NSUInteger)e;
- (NSString *)stringByAppendingPathComponent:(NSString *)s;
- (NSString *)stringByAppendingString:(NSString *)s;
- (NSString *)stringByExpandingTildeInPath;
- (NSString *)stringByDeletingLastPathComponent;
- (NSString *)stringByResolvingSymlinksInPath;
- (NSString *)lastPathComponent;
- (NSString *)lowercaseString;
- (NSString *)stringByTrimmingCharactersInSet:(id)c;
- (NSArray *)componentsSeparatedByString:(NSString *)s;
- (BOOL)hasSuffix:(NSString *)s;
- (BOOL)hasPrefix:(NSString *)s;
- (BOOL)isEqualToString:(NSString *)s;
- (NSString *)substringToIndex:(NSUInteger)n;
- (NSUInteger)length;
- (NSInteger)integerValue;
- (const char *)fileSystemRepresentation;
- (const char *)UTF8String;
@end
@interface NSCharacterSet : NSObject
+ (id)whitespaceAndNewlineCharacterSet;
@end
@interface NSNumber : NSObject
+ (id)numberWithDouble:(double)v;
+ (id)numberWithInteger:(NSInteger)v;
+ (id)numberWithUnsignedInteger:(NSUInteger)v;
+ (id)numberWithInt:(int)v;
+ (id)numberWithBool:(BOOL)v;
+ (id)numberWithLong:(long)v;
- (NSInteger)integerValue;
- (BOOL)boolValue;
- (double)doubleValue;
- (NSString *)stringValue;
@end
@interface NSArray : NSObject
+ (instancetype)arrayWithObjects:(const id [])objects count:(NSUInteger)cnt;
- (id)objectAtIndexedSubscript:(NSUInteger)i;
- (NSUInteger)count;
- (BOOL)containsObject:(id)o;
- (NSArray *)sortedArrayUsingSelector:(SEL)s;
- (NSString *)componentsJoinedByString:(NSString *)s;
@end
@interface NSMutableArray : NSArray
+ (instancetype)array;
- (void)addObject:(id)o;
- (void)addObjectsFromArray:(NSArray *)a;
@end
@interface NSDictionary : NSObject
+ (instancetype)dictionary;
+ (instancetype)dictionaryWithObjects:(const id [])objects forKeys:(const id [])keys count:(NSUInteger)cnt;
- (id)objectForKeyedSubscript:(id)key;
- (NSUInteger)count;
@end
@interface NSMutableDictionary : NSDictionary
+ (instancetype)dictionary;
- (void)setObject:(id)o forKeyedSubscript:(id)k;
- (void)removeObjectForKey:(id)key;
@end
@interface NSData : NSObject
+ (instancetype)dataWithContentsOfFile:(NSString *)file;
+ (instancetype)dataWithBytes:(const void *)bytes length:(NSUInteger)len;
- (const void *)bytes;
- (NSString *)base64EncodedStringWithOptions:(NSUInteger)opts;
- (NSUInteger)length;
- (BOOL)writeToFile:(NSString *)path atomically:(BOOL)atomic;
@end
@interface NSJSONSerialization : NSObject
+ (NSData *)dataWithJSONObject:(id)obj options:(NSUInteger)opts error:(NSError **)err;
+ (id)JSONObjectWithData:(NSData *)d options:(NSUInteger)opts error:(NSError **)err;
@end
@interface NSURL : NSObject
+ (instancetype)fileURLWithPath:(NSString *)p;
+ (instancetype)URLWithString:(NSString *)s;
- (NSString *)path;
- (NSString *)user;
- (NSString *)password;
- (NSNumber *)port;
- (NSString *)query;
- (NSString *)fragment;
- (NSString *)scheme;
- (NSString *)host;
- (NSString *)absoluteString;
@end
@interface NSUUID : NSObject
+ (instancetype)UUID;
- (NSString *)UUIDString;
@end
@interface NSBundle : NSObject
+ (instancetype)mainBundle;
- (NSString *)resourcePath;
@end
@interface NSFileManager : NSObject
+ (instancetype)defaultManager;
- (BOOL)fileExistsAtPath:(NSString *)p;
- (BOOL)isExecutableFileAtPath:(NSString *)p;
- (NSArray *)contentsOfDirectoryAtPath:(NSString *)path error:(NSError **)err;
- (BOOL)createDirectoryAtPath:(NSString *)path withIntermediateDirectories:(BOOL)create attributes:(NSDictionary *)att error:(NSError **)err;
- (BOOL)createFileAtPath:(NSString *)path contents:(NSData *)data attributes:(NSDictionary *)att;
- (BOOL)removeItemAtPath:(NSString *)path error:(NSError **)err;
@end
extern NSString *NSHomeDirectory(void);
extern NSString *NSTemporaryDirectory(void);
@interface NSUserDefaults : NSObject
+ (instancetype)standardUserDefaults;
- (NSString *)stringForKey:(NSString *)k;
- (BOOL)boolForKey:(NSString *)k;
- (void)setObject:(id)obj forKey:(NSString *)k;
- (void)setBool:(BOOL)b forKey:(NSString *)k;
- (void)removeObjectForKey:(NSString *)k;
@end
@interface NSFileHandle : NSObject
+ (instancetype)fileHandleForReadingAtPath:(NSString *)p;
+ (instancetype)fileHandleForWritingAtPath:(NSString *)p;
+ (instancetype)fileHandleWithNullDevice;
- (instancetype)initWithFileDescriptor:(int)fd closeOnDealloc:(BOOL)close;
- (void)closeFile;
@end
@interface NSProcessInfo : NSObject
+ (instancetype)processInfo;
- (NSDictionary *)environment;
@end
@interface NSTask : NSObject
@property (copy) NSURL *executableURL;
@property (copy) NSArray *arguments;
@property (copy) NSURL *currentDirectoryURL;
@property (copy) NSDictionary *environment;
@property (strong) id standardInput,standardOutput,standardError;
- (BOOL)launchAndReturnError:(NSError **)err;
- (BOOL)isRunning;
- (int)terminationStatus;
- (int)processIdentifier;
- (void)terminate;
- (void)waitUntilExit;
@end
@interface NSURLResponse : NSObject
@end
@interface NSHTTPURLResponse : NSURLResponse
- (NSInteger)statusCode;
@end
@interface NSMutableURLRequest : NSObject
+ (instancetype)requestWithURL:(NSURL *)url;
@property (copy) NSString *HTTPMethod;
@property (copy) NSData *HTTPBody;
@property double timeoutInterval;
- (void)setValue:(NSString *)v forHTTPHeaderField:(NSString *)h;
@end
@interface NSURLSessionTask : NSObject
- (void)resume;
@end
@interface NSURLSessionConfiguration : NSObject
+ (instancetype)ephemeralSessionConfiguration;
@end
@interface NSURLSession : NSObject
+ (instancetype)sessionWithConfiguration:(NSURLSessionConfiguration *)cfg delegate:(id)d delegateQueue:(id)q;
- (NSURLSessionTask *)dataTaskWithRequest:(id)request completionHandler:(void (^)(NSData *, NSURLResponse *, NSError *))completion;
- (void)finishTasksAndInvalidate;
@end
@interface NSApplication : NSObject
+ (instancetype)sharedApplication;
- (BOOL)setActivationPolicy:(NSInteger)policy;
@property (weak) id delegate;
@property (strong) NSMenu *mainMenu;
- (void)run;
- (void)activateIgnoringOtherApps:(BOOL)b;
- (void)terminate:(id)sender;
@end
@interface NSView : NSObject
@property NSUInteger autoresizingMask;
@end
@interface NSScreen : NSObject
+ (instancetype)mainScreen;
- (NSRect)visibleFrame;
@end
@interface NSWindow : NSObject
- (instancetype)initWithContentRect:(NSRect)frame styleMask:(NSUInteger)mask backing:(NSUInteger)backing defer:(BOOL)defer;
@property (copy) NSString *title;
@property (strong) NSView *contentView;
@property BOOL releasedWhenClosed;
@property (weak) id delegate;
@property NSSize contentMinSize;
- (void)center;
- (void)makeKeyAndOrderFront:(id)sender;
- (BOOL)setFrameAutosaveName:(NSString *)s;
- (BOOL)makeFirstResponder:(id)target;
- (void)performClose:(id)sender;
@end
@interface NSMenu : NSObject
- (instancetype)initWithTitle:(NSString *)s;
- (NSMenuItem *)addItemWithTitle:(NSString *)s action:(SEL)a keyEquivalent:(NSString *)k;
- (void)addItem:(NSMenuItem *)i;
@end
@interface NSMenuItem : NSObject
@property (strong) NSMenu *submenu;
@property (weak) id target;
@property NSUInteger keyEquivalentModifierMask;
+ (instancetype)separatorItem;
@end
@interface NSWorkspace : NSObject
+ (instancetype)sharedWorkspace;
- (BOOL)openURL:(NSURL *)url;
@end
@interface NSPasteboard : NSObject
+ (instancetype)generalPasteboard;
- (NSInteger)clearContents;
- (BOOL)setString:(NSString *)s forType:(NSString *)t;
@end
@interface NSSavePanel : NSObject
+ (instancetype)savePanel;
@property (copy) NSString *nameFieldStringValue,*message,*prompt;
@property BOOL canCreateDirectories;
@property (copy) NSArray *allowedFileTypes;
- (NSInteger)runModal;
- (NSURL *)URL;
@end
@interface NSOpenPanel : NSSavePanel
+ (instancetype)openPanel;
@property BOOL canChooseFiles,canChooseDirectories,allowsMultipleSelection;
@end
@interface NSAlert : NSObject
@property (copy) NSString *messageText,*informativeText;
- (id)addButtonWithTitle:(NSString *)t;
- (NSInteger)runModal;
@end
@interface WKContentWorld : NSObject
+ (instancetype)pageWorld;
@end
@interface WKUserContentController : NSObject
- (void)addScriptMessageHandlerWithReply:(id)h contentWorld:(WKContentWorld *)w name:(NSString *)n;
@end
@interface WKWebViewConfiguration : NSObject
@property (strong) WKUserContentController *userContentController;
@end
@interface WKFrameInfo : NSObject
- (BOOL)isMainFrame;
@end
@interface WKScriptMessage : NSObject
- (id)body;
- (WKFrameInfo *)frameInfo;
@end
@interface WKNavigationAction : NSObject
- (id)request;
@end
@interface WKWebView : NSView
- (instancetype)initWithFrame:(NSRect)frame configuration:(WKWebViewConfiguration *)configuration;
@property (weak) id navigationDelegate;
- (id)loadHTMLString:(NSString *)s baseURL:(NSURL *)url;
- (void)evaluateJavaScript:(NSString *)s completionHandler:(void (^)(id, NSError *))handler;
@end
