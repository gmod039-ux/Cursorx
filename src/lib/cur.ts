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
export function encodeCur(png: Uint8Array, size: number, hotspot: Hotspot): Uint8Array {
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

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load cursor PNG at ${url}`));
    img.src = url;
  });
}

/** Resolves a public asset path against the current document origin. */
function resolveAsset(url: string): string {
  if (typeof document === "undefined") return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
  return new URL(url, document.baseURI || document.location.href).href;
}

/**
 * Computes a hotspot for an arbitrary PNG cursor artwork.
 *
 * Game cursor art is icon-like and usually padded with transparency, so a
 * fixed corner hotspot would make clicks land off the artwork. Instead the
 * alpha channel is scanned and the hotspot is placed at the centre of the
 * opaque region, scaled to the rendered `.cur` size. This keeps the click
 * point on the artwork regardless of transparent padding or aspect ratio.
 */
export function computeHotspotForImage(
  img: HTMLImageElement,
  size: number,
): Hotspot {
  const fallback: Hotspot = {
    x: Math.min(size - 1, Math.max(0, Math.round(size / 2) - 1)),
    y: Math.min(size - 1, Math.max(0, Math.round(size / 2) - 1)),
  };
  const w = img.naturalWidth ?? img.width;
  const h = img.naturalHeight ?? img.height;
  if (!w || !h) return fallback;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return fallback;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  let data: ImageData;
  try {
    data = ctx.getImageData(0, 0, w, h);
  } catch {
    return fallback;
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data.data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0 || maxY < 0) return fallback;

  const sx = size / w;
  const sy = size / h;
  const cx = Math.round((minX + maxX) / 2 * sx);
  const cy = Math.round((minY + maxY) / 2 * sy);
  return {
    x: Math.min(size - 1, Math.max(0, cx)),
    y: Math.min(size - 1, Math.max(0, cy)),
  };
}

/**
 * Rasterizes a PNG image onto a `size`×`size` canvas (transparent background,
 * alpha preserved, high-quality smoothing) and wraps the result in the `.cur`
 * container. Returns the bytes as a plain number array for the Tauri bridge.
 */
export async function imageToCurBytes(
  img: HTMLImageElement,
  size: number,
  hotspot: Hotspot,
): Promise<number[]> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this environment");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to rasterize cursor PNG"))),
      "image/png",
    );
  });
  const png = new Uint8Array(await blob.arrayBuffer());
  return Array.from(encodeCur(png, size, hotspot));
}

/**
 * Resolves a cursor PNG asset (from a public `/cursors/...` path), computes an
 * alpha-aware hotspot for its artwork, and converts it to a `.cur` payload.
 */
export async function pngToCurBytes(
  url: string,
  size: number,
): Promise<{ bytes: number[]; hotspot: Hotspot }> {
  const resolved = resolveAsset(url);
  const img = await loadImage(resolved);
  const hotspot = computeHotspotForImage(img, size);
  const bytes = await imageToCurBytes(img, size, hotspot);
  return { bytes, hotspot };
}
