// Finds the barcode on a rendered ticket page and cuts it out unchanged,
// so the keepsake ticket still scans exactly like the original.

const FORMATS = ['qr_code', 'aztec', 'pdf417', 'data_matrix'];

export async function findBarcode(canvas) {
  const hit = (await viaDetector(canvas)) || viaJsQR(canvas);
  return hit ? crop(canvas, hit) : null;
}

// Native BarcodeDetector (Chrome, Edge, Android): also reads Aztec and PDF417,
// which many train and flight tickets use.
async function viaDetector(canvas) {
  if (!('BarcodeDetector' in globalThis)) return null;
  try {
    const supported = await globalThis.BarcodeDetector.getSupportedFormats();
    const formats = FORMATS.filter((f) => supported.includes(f));
    if (!formats.length) return null;
    const found = await new globalThis.BarcodeDetector({ formats }).detect(canvas);
    if (!found.length) return null;
    const best = found.sort((a, b) => area(b.boundingBox) - area(a.boundingBox))[0];
    const r = best.boundingBox;
    return { x: r.x, y: r.y, w: r.width, h: r.height, format: best.format };
  } catch {
    return null;
  }
}

const area = (r) => r.width * r.height;

// jsQR fallback (QR only) for browsers without BarcodeDetector, e.g. Firefox, desktop Safari.
function viaJsQR(canvas) {
  if (!globalThis.jsQR) return null;
  const max = 1600;
  const k = Math.min(1, max / Math.max(canvas.width, canvas.height));
  let src = canvas;
  if (k < 1) {
    src = document.createElement('canvas');
    src.width = Math.round(canvas.width * k);
    src.height = Math.round(canvas.height * k);
    src.getContext('2d').drawImage(canvas, 0, 0, src.width, src.height);
  }
  const ctx = src.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, src.width, src.height);
  const code = globalThis.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
  if (!code) return null;
  const pts = ['topLeftCorner', 'topRightCorner', 'bottomLeftCorner', 'bottomRightCorner'].map((p) => code.location[p]);
  const xs = pts.map((p) => p.x / k);
  const ys = pts.map((p) => p.y / k);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, format: 'qr_code' };
}

function crop(canvas, r) {
  const pad = Math.round(Math.max(r.w, r.h) * 0.08);
  const x = Math.max(0, Math.floor(r.x - pad));
  const y = Math.max(0, Math.floor(r.y - pad));
  const w = Math.min(canvas.width - x, Math.ceil(r.w + pad * 2));
  const h = Math.min(canvas.height - y, Math.ceil(r.h + pad * 2));
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
  return { url: out.toDataURL('image/png'), format: r.format, ratio: w / h };
}

// QR for the sample ticket
export function sampleQr(text) {
  const qr = globalThis.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return { url: qr.createDataURL(8, 2), format: 'qr_code', ratio: 1 };
}
