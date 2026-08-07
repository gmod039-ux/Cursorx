/**
 * Client-side `.cur` encoder.
 *
 * CursorX Originals are drawn as SVG in the browser, rasterized to PNG via a
 * canvas, and wrapped into the Windows Cursor file format (`ICONDIR` header +
 * PNG payload). The resulting bytes are sent to the Rust backend, which
 * installs them as a normal pack — so apply, preview, presets, and favorites
 * all work unchanged.
 *
 * The `.cur` container is intentionally tiny (6 + 16 bytes of header) and the
 * PNG payload is a single small raster, keeping generated packs light.
 */

export interface Hotspot {
  x: number;
  y: number;
}

/**
 * Rasterizes an SVG string to a PNG blob at `size`×`size` pixels.
 * Inline styles, gradients, and filters are supported; CSS/SMIL animations
 * are inert in an `<img>` context, so the base (static) frame is captured —
 * exactly what a system cursor needs.
 */
function rasterizeSvg(svg: string, size: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas is not available in this environment"));
        return;
      }
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Failed to rasterize SVG"))),
        "image/png",
      );
    };
    img.onerror = () => reject(new Error("Failed to load SVG art for rasterization"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/**
 * Wraps PNG payload bytes in the Windows Cursor container format
 * (`ICONDIR` + `ICONDIRENTRY` with type 2 = cursor).
 */
function encodeCur(png: Uint8Array, size: number, hotspot: Hotspot): Uint8Array {
  const HEADER = 22;
  const out = new Uint8Array(HEADER + png.length);
  const view = new DataView(out.buffer);

  // ICONDIR
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 2, true); // type: 2 = cursor
  view.setUint16(4, 1, true); // image count

  // ICONDIRENTRY
  view.setUint8(6, size >= 256 ? 0 : size); // width (0 means 256)
  view.setUint8(7, size >= 256 ? 0 : size); // height
  view.setUint8(8, 0); // color count
  view.setUint8(9, 0); // reserved
  view.setUint16(10, hotspot.x, true); // x hotspot
  view.setUint16(12, hotspot.y, true); // y hotspot
  view.setUint32(14, png.length, true); // bytes in resource
  view.setUint32(18, HEADER, true); // image offset

  out.set(png, HEADER);
  return out;
}

/**
 * Renders an SVG string to a `.cur` payload ready for the backend.
 * Returns the raw bytes as a plain number array (Tauri wire format).
 */
export async function svgToCurBytes(
  svg: string,
  size: number,
  hotspot: Hotspot,
): Promise<number[]> {
  const blob = await rasterizeSvg(svg, size);
  const png = new Uint8Array(await blob.arrayBuffer());
  return Array.from(encodeCur(png, size, hotspot));
}
