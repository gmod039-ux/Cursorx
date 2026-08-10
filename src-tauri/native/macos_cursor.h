#ifndef CX_MACOS_CURSOR_H
#define CX_MACOS_CURSOR_H

#ifdef __cplusplus
extern "C" {
#endif

/*
 * CursorX macOS system-cursor overlay engine.
 *
 * macOS exposes no public API to replace the *image* of the global system
 * cursor, so CursorX implements the approach used by professional macOS
 * cursor tools: it hides the real system cursor and renders the selected
 * cursor PNG in a transparent, click-through overlay window that is kept at
 * the screen saver window level and follows the mouse across every space and
 * display. Because the overlay sits above normal application windows this
 * works in every application and never depends on CursorX being focused or
 * even visible — only the CursorX process needs to be running.
 *
 * All functions are thread-safe: they hop onto the AppKit main thread
 * internally when necessary.
 */

/*
 * Applies (or updates) the active cursor.
 *
 *   png_path - absolute path to a PNG cursor image with an alpha channel.
 *   hot_x    - cursor hotspot x in *image pixels*, or -1 to auto-detect the
 *              hotspot from the image content (the point on the shape
 *              farthest from its centre of mass).
 *   hot_y    - same, in image pixels, or -1 for auto-detect.
 *   size_pt  - display size in *points* for the longest image dimension.
 *              The shorter dimension is scaled proportionally so proportions
 *              and transparency are always preserved. Pass 0 to use a
 *              sensible default derived from the image size.
 *
 * Returns 0 on success; a nonzero value indicates a failure (missing file,
 * corrupt image, …).
 */
int cx_overlay_apply(const char *png_path, int hot_x, int hot_y, double size_pt);

/*
 * Stops the overlay and restores the real macOS system cursor.
 * Safe to call when the overlay is not active.
 */
int cx_overlay_restore(void);

/* Returns 1 while a cursor overlay is currently active, else 0. */
int cx_overlay_is_active(void);

#ifdef __cplusplus
}
#endif

#endif /* CX_MACOS_CURSOR_H */