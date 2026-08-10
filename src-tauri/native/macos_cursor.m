#include "macos_cursor.h"

#import <Cocoa/Cocoa.h>
#import <CoreGraphics/CoreGraphics.h>
#import <dlfcn.h>

/*
 * CursorX macOS system-cursor overlay engine (implementation).
 *
 * macOS does not expose a public API to replace the image of the global
 * system cursor (unlike Windows' SetSystemCursor / cursors registry). The
 * approach used by professional macOS cursor tools — and the approach
 * implemented here — is a two-part native mechanism:
 *
 *   1. Hide the real system cursor with CGDisplayHideCursor. A private
 *      WindowServer connection property ("SetsCursorInBackground") is set so
 *      the hide state is honoured even while CursorX is NOT the foreground
 *      app, and the hide state is re-asserted on a timer plus whenever any
 *      application activates or the active space changes (the Dock, Mission
 *      Control and app activation force-show the cursor otherwise).
 *
 *   2. Draw the selected cursor PNG in a borderless, transparent,
 *      click-through NSPanel held at the screen saver window level. The panel
 *      covers the full display, joins all Spaces and rides along fullscreen
 *      apps, so the custom cursor is visible in every application regardless
 *      of focus. A 120 Hz timer follows the mouse and positions the cursor
 *      image so its hotspot sits exactly on the mouse position.
 *
 * The overlay only draws while cursorx is running; on restart the Rust side
 * re-applies the persisted scheme, so the cursor persists across launches.
 */

#pragma mark - Private WindowServer hooks (dlsym'd so we never hard-fail)

typedef int (*cx_fn_CGSSetConnectionProperty)(int, int, CFStringRef, CFTypeRef);
typedef int (*cx_fn_CGSDefaultConnection)(void);
typedef CGError (*cx_fn_CGCursorIsVisible)(void);

static cx_fn_CGSSetConnectionProperty g_setsCursorInBackground;
static cx_fn_CGSDefaultConnection g_defaultConnection;
static cx_fn_CGCursorIsVisible g_cursorIsVisible;

static void load_windowserver_symbols(void) {
    static BOOL loaded = NO;
    if (loaded) {
        return;
    }
    g_setsCursorInBackground =
        (cx_fn_CGSSetConnectionProperty)dlsym(RTLD_DEFAULT, "CGSSetConnectionProperty");
    g_defaultConnection =
        (cx_fn_CGSDefaultConnection)dlsym(RTLD_DEFAULT, "_CGSDefaultConnection");
    g_cursorIsVisible =
        (cx_fn_CGCursorIsVisible)dlsym(RTLD_DEFAULT, "CGCursorIsVisible");
    // Only "SetsCursorInBackground" gates background hides; the two remaining
    // symbols are optional at runtime (their absence only degrades behaviour).
    loaded = YES;
}

static BOOL cursor_is_visible(void) {
    if (g_cursorIsVisible == NULL) {
        return NO;
    }
    return g_cursorIsVisible() != (CGError)0 ? YES : NO;
}

static void allow_cursor_changes_in_background(void) {
    if (g_setsCursorInBackground == NULL || g_defaultConnection == NULL) {
        return;
    }
    int cid = g_defaultConnection();
    g_setsCursorInBackground(cid, cid, CFSTR("SetsCursorInBackground"),
                             kCFBooleanTrue);
}

#pragma mark - Auto hotspot detection

/*
 * Computes a content-based hotspot for cursor art that carries no hotspot
 * metadata. The chosen point is the opaque pixel farthest from the centre of
 * mass of the shape — for directional arrows/energies this is the tip; for
 * decorative shapes it is a prominent boundary point, which is the most
 * natural click anchor available.
 */
static void compute_auto_hotspot(CGImageRef image, int *outX, int *outY) {
    size_t w = CGImageGetWidth(image);
    size_t h = CGImageGetHeight(image);
    if (w == 0 || h == 0) {
        *outX = 0;
        *outY = 0;
        return;
    }
    CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
    size_t stride = w * 4;
    CGContextRef ctx =
        CGBitmapContextCreate(NULL, w, h, 8, stride, cs,
                              kCGImageAlphaPremultipliedLast |
                                  kCGBitmapByteOrder32Big);
    CGColorSpaceRelease(cs);
    if (ctx == NULL) {
        *outX = (int)(w / 2);
        *outY = (int)(h / 2);
        return;
    }
    CGContextDrawImage(ctx, CGRectMake(0, 0, w, h), image);
    const uint8_t *px = CGBitmapContextGetData(ctx);

    long n = 0;
    double cx = 0, cy = 0;
    for (size_t y = 0; y < h; y++) {
        const uint8_t *row = px + y * stride;
        for (size_t x = 0; x < w; x++) {
            if (row[x * 4 + 3] > 32) {
                n++;
                cx += (double)x;
                cy += (double)y;
            }
        }
    }
    if (n == 0) {
        CGContextRelease(ctx);
        *outX = 0;
        *outY = 0;
        return;
    }
    cx /= n;
    cy /= n;

    double best = -1.0;
    double bx = (double)(w / 2);
    double by = (double)(h / 2);
    for (size_t y = 0; y < h; y++) {
        const uint8_t *row = px + y * stride;
        for (size_t x = 0; x < w; x++) {
            if (row[x * 4 + 3] <= 32) {
                continue;
            }
            double dx = (double)x - cx;
            double dy = (double)y - cy;
            double d2 = dx * dx + dy * dy;
            if (d2 > best) {
                best = d2;
                bx = (double)x;
                by = (double)y;
            }
        }
    }
    CGContextRelease(ctx);
    *outX = (int)bx;
    *outY = (int)by;
}

#pragma mark - Overlay controller

@interface CXOverlayController : NSObject
- (BOOL)applyCursorToPath:(NSString *)path
                     hotX:(int)hotX
                     hotY:(int)hotY
                   sizePt:(double)sizePt;
- (void)restoreCursor;
- (BOOL)isOverlayRunning;
@end

@implementation CXOverlayController {
    NSMutableArray<NSPanel *> *_panels;
    NSTimer *_timer;
    NSImage *_image;
    NSSize _viewPt;    // display size of the image in points (aspect preserved)
    NSPoint _hotPt;    // hotspot in points, in the view's (unflipped) space
    NSInteger _hideCount;
    BOOL _running;
    BOOL _observersInstalled;
}

+ (CXOverlayController *)sharedInstance {
    static CXOverlayController *instance = nil;
    static dispatch_once_t onceToken;
    dispatch_once(&onceToken, ^{
      instance = [[CXOverlayController alloc] init];
    });
    return instance;
}

- (instancetype)init {
    self = [super init];
    if (self) {
        _panels = [NSMutableArray array];
    }
    return self;
}

- (void)installObservers {
    if (_observersInstalled) {
        return;
    }
    _observersInstalled = YES;
    NSNotificationCenter *nc = [NSWorkspace sharedWorkspace].notificationCenter;

    // App activation and Space changes force-show the real cursor; re-hide it
    // and re-raise the overlay (Mission Control can also disturb ordering).
    __weak CXOverlayController *weakSelf = self;
    [nc addObserverForName:NSWorkspaceDidActivateApplicationNotification
                    object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(NSNotification *_Nonnull note) {
                  CXOverlayController *s = weakSelf;
                  if (s && s->_running) {
                      [s hideSystemCursor];
                      for (NSPanel *p in s->_panels) {
                          [p orderFrontRegardless];
                      }
                  }
                }];
    [nc addObserverForName:NSWorkspaceActiveSpaceDidChangeNotification
                    object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(NSNotification *_Nonnull note) {
                  CXOverlayController *s = weakSelf;
                  if (s && s->_running) {
                      [s hideSystemCursor];
                      for (NSPanel *p in s->_panels) {
                          [p orderFrontRegardless];
                      }
                  }
                }];

    // Rebuild panels when the display arrangement changes.
    [NSNotificationCenter.defaultCenter
        addObserverForName:NSApplicationDidChangeScreenParametersNotification
                    object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(NSNotification *_Nonnull note) {
                  CXOverlayController *s = weakSelf;
                  if (s && s->_running) {
                      [s rebuildPanels];
                  }
                }];
}

- (void)rebuildPanels {
    for (NSPanel *p in _panels) {
        [p orderOut:nil];
    }
    [_panels removeAllObjects];

    for (NSScreen *screen in NSScreen.screens) {
        NSRect frame = screen.frame;
        NSPanel *panel = [[NSPanel alloc]
            initWithContentRect:frame
                      styleMask:NSWindowStyleMaskBorderless |
                                NSWindowStyleMaskNonactivatingPanel
                        backing:NSBackingStoreBuffered
                          defer:NO];
        panel.level = NSScreenSaverWindowLevel;
        panel.backgroundColor = NSColor.clearColor;
        panel.opaque = NO;
        panel.hasShadow = NO;
        panel.ignoresMouseEvents = YES;
        panel.hidesOnDeactivate = NO;
        panel.releasedWhenClosed = NO;
        panel.collectionBehavior =
            NSWindowCollectionBehaviorCanJoinAllSpaces |
            NSWindowCollectionBehaviorFullScreenAuxiliary |
            NSWindowCollectionBehaviorStationary |
            NSWindowCollectionBehaviorIgnoresCycle;

        NSImageView *view =
            [[NSImageView alloc] initWithFrame:NSMakeRect(0, 0, 1, 1)];
        view.imageScaling = NSImageScaleProportionallyUpOrDown;
        view.hidden = YES;
        panel.contentView = view;
        [_panels addObject:panel];
        [panel orderFrontRegardless];
    }
    [self updateAllViews];
}

- (void)updateAllViews {
    for (NSPanel *panel in _panels) {
        NSImageView *view = (NSImageView *)panel.contentView;
        view.image = _image;
        view.frameSize = _viewPt;
    }
}

- (void)hideSystemCursor {
    if (!_running) {
        return;
    }
    NSInteger guard = 0;
    while (cursor_is_visible() && guard < 8) {
        CGDisplayHideCursor(CGMainDisplayID());
        _hideCount++;
        guard++;
    }
    if (_hideCount == 0) {
        // Cursor already hidden outside our counter; keep one hide in reserve
        // so a later restore still thinks it owns the state. Without this a
        // hidden cursor could be left hidden forever when we restore later.
        if (cursor_is_visible()) {
            CGDisplayHideCursor(CGMainDisplayID());
            _hideCount = 1;
        }
    }
}

- (void)tick:(NSTimer *_Nullable)timer {
    if (!_running) {
        return;
    }
    [self hideSystemCursor];

    NSPoint loc = NSEvent.mouseLocation;
    for (NSPanel *panel in _panels) {
        NSImageView *view = (NSImageView *)panel.contentView;
        NSRect screenFrame = panel.screen.frame;
        if (NSEqualRects(NSZeroRect, screenFrame)) {
            view.hidden = YES;
            continue;
        }
        if (NSPointInRect(loc, screenFrame)) {
            // Window frames and NSEvent.mouseLocation share the global
            // bottom-left screen space, so subtracting the window origin maps
            // the mouse into the panel's (unflipped) coordinate system.
            CGFloat localX = loc.x - panel.frame.origin.x;
            CGFloat localY = loc.y - panel.frame.origin.y;
            view.frame =
                NSMakeRect(localX - _hotPt.x, localY - _hotPt.y,
                           _viewPt.width, _viewPt.height);
            view.hidden = NO;
        } else {
            view.hidden = YES;
        }
    }
}

- (void)startTimer {
    if (_timer != nil) {
        return;
    }
    _timer = [NSTimer timerWithTimeInterval:1.0 / 120.0
                                     target:self
                                   selector:@selector(tick:)
                                   userInfo:nil
                                    repeats:YES];
    [[NSRunLoop mainRunLoop] addTimer:_timer forMode:NSRunLoopCommonModes];
}

- (BOOL)applyCursorToPath:(NSString *)path
                     hotX:(int)hotX
                     hotY:(int)hotY
                   sizePt:(double)sizePt {
    load_windowserver_symbols();
    allow_cursor_changes_in_background();
    [self installObservers];

    NSURL *url = [NSURL fileURLWithPath:path];
    CGImageSourceRef src =
        CGImageSourceCreateWithURL((__bridge CFURLRef)url, NULL);
    if (src == NULL) {
        return NO;
    }
    CGImageRef cg = CGImageSourceCreateImageAtIndex(src, 0, NULL);
    CFRelease(src);
    if (cg == NULL) {
        return NO;
    }
    size_t w = CGImageGetWidth(cg);
    size_t h = CGImageGetHeight(cg);
    if (w == 0 || h == 0) {
        CGImageRelease(cg);
        return NO;
    }
    NSImage *image = [[NSImage alloc] initWithCGImage:cg size:NSZeroSize];

    // Resolve hotspot.
    int hotPxX = hotX, hotPxY = hotY;
    if (hotPxX < 0 || hotPxY < 0) {
        compute_auto_hotspot(cg, &hotPxX, &hotPxY);
    }
    CGImageRelease(cg);

    // Display size: scale the longest dimension into a sane on-screen size
    // while keeping the aspect ratio and transparency intact.
    double longest = (double)fmax((double)w, (double)h);
    double sizePtFinal = (sizePt > 0.0) ? sizePt : MIN(longest, 48.0);
    double scale = sizePtFinal / longest;
    _viewPt = NSMakeSize((CGFloat)w * scale, (CGFloat)h * scale);
    // Hotspot in view space, remembering the image is drawn upright inside an
    // unflipped view: the image's top row sits at the top of the view.
    _hotPt = NSMakePoint((CGFloat)hotPxX * scale,
                         _viewPt.height - (CGFloat)hotPxY * scale);

    _image = image;
    _running = YES;

    if (_panels.count == 0) {
        [self rebuildPanels];
    } else {
        [self updateAllViews];
    }
    [self startTimer];
    [self hideSystemCursor];
    return YES;
}

- (void)restoreCursor {
    _running = NO;
    if (_timer != nil) {
        [_timer invalidate];
        _timer = nil;
    }
    for (NSPanel *p in _panels) {
        [p orderOut:nil];
    }
    [_panels removeAllObjects];

    while (_hideCount > 0) {
        CGDisplayShowCursor(CGMainDisplayID());
        _hideCount--;
    }
    _image = nil;
    _viewPt = NSZeroSize;
    _hotPt = NSZeroPoint;
}

- (BOOL)isOverlayRunning {
    return _running;
}

@end

#pragma mark - C API

/*
 * The C functions are pure wrappers that hop onto the main thread (AppKit is
 * main-thread-only). dispatch_sync to the main queue is safe because the Tauri
 * event loop keeps the main run loop processing; when already on the main
 * thread the block runs inline.
 */
static int cx_with_controller(int (^run)(CXOverlayController *)) {
    __block int result = -1;
    if ([NSThread isMainThread]) {
        result = run([CXOverlayController sharedInstance]);
    } else {
        dispatch_sync(dispatch_get_main_queue(), ^{
          result = run([CXOverlayController sharedInstance]);
        });
    }
    return result;
}

int cx_overlay_apply(const char *png_path, int hot_x, int hot_y, double size_pt) {
    if (png_path == NULL || png_path[0] == '\0') {
        return -1;
    }
    @autoreleasepool {
        NSString *path = [NSString stringWithUTF8String:png_path];
        return cx_with_controller(^int(CXOverlayController *ctrl) {
          if (![[NSFileManager defaultManager] fileExistsAtPath:path]) {
              return -1;
          }
          return [ctrl applyCursorToPath:path
                                    hotX:hot_x
                                    hotY:hot_y
                                  sizePt:size_pt]
                     ? 0
                     : -1;
        });
    }
}

int cx_overlay_restore(void) {
    @autoreleasepool {
        return cx_with_controller(^int(CXOverlayController *ctrl) {
          [ctrl restoreCursor];
          return 0;
        });
    }
}

int cx_overlay_is_active(void) {
    @autoreleasepool {
        return cx_with_controller(^int(CXOverlayController *ctrl) {
          return [ctrl isOverlayRunning] ? 1 : 0;
        });
    }
}