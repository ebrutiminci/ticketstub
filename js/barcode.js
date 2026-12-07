// Finds the barcode on a rendered ticket page and cuts it out unchanged,
// so the keepsake ticket still scans exactly like the original.

const FORMATS = ['qr_code', 'aztec', 'pdf417', 'data_matrix'];

export async function findBarcode(canvas, hint = {}) {
  let hits = await viaDetector(canvas);
  if (!hits.length) hits = await viaZxing(canvas);
  if (!hits.length) hits = viaJsQR(canvas);
  if (!hits.length) return null;
  return crop(canvas, pickBoarding(hits, canvas, hint));
}

// Tickets often carry a second code (e.g. "download our app"). Prefer the one
// that contains the booking number, avoid app/marketing links, then prefer
// bigger codes higher up on the page.
const PROMO = /onelink|app\.link|\/app\b|download|play\.google|apps\.apple|itunes|adj\.st|bit\.ly|qr\.flix|utm_/i;
export function pickBoarding(hits, canvas, { ref = '' } = {}) {
  const refDigits = String(ref).replace(/\s/g, '');
  const page = canvas.width * canvas.height;
  const score = (h) => {
    const raw = h.raw || '';
    let s = 0;
    if (refDigits.length >= 5 && raw.replace(/\s/g, '').includes(refDigits)) s += 100;
    if (PROMO.test(raw)) s -= 50;
    s += ((h.w * h.h) / page) * 200; // size
    s -= (h.y / canvas.height) * 10; // higher on the page
    return s;
  };
  return [...hits].sort((a, b) => score(b) - score(a))[0];
}

// Native BarcodeDetector (Chrome, Edge, Android): also reads Aztec and PDF417,
// which many train and flight tickets use.
async function viaDetector(canvas) {
  if (!('BarcodeDetector' in globalThis)) return [];
  try {
    const supported = await globalThis.BarcodeDetector.getSupportedFormats();
    const formats = FORMATS.filter((f) => supported.includes(f));
    if (!formats.length) return [];
    const found = await new globalThis.BarcodeDetector({ formats }).detect(canvas);
    return found.map((b) => {
      const r = b.boundingBox;
      return { x: r.x, y: r.y, w: r.width, h: r.height, format: b.format, raw: b.rawValue };
    });
  } catch {
    return [];
  }
}

// zxing-wasm: works in every browser and reads Aztec / PDF417 / Data Matrix too
// (rail tickets such as ÖBB, DB, SNCF use Aztec). The .wasm loads from jsDelivr on first use.
const ZX_FORMATS = { QRCode: 'qr_code', Aztec: 'aztec', PDF417: 'pdf417', DataMatrix: 'data_matrix' };
async function viaZxing(canvas) {
  const zx = globalThis.ZXingWASM;
  if (!zx?.readBarcodes) return [];
  try {
    const k = Math.min(1, 2200 / Math.max(canvas.width, canvas.height));
    const src = document.createElement('canvas');
    src.width = Math.round(canvas.width * k);
    src.height = Math.round(canvas.height * k);
    const ctx = src.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, src.width, src.height);
    const found = await zx.readBarcodes(ctx.getImageData(0, 0, src.width, src.height), {
      formats: Object.keys(ZX_FORMATS),
      tryHarder: true,
      maxNumberOfSymbols: 4,
    });
    return found
      .filter((b) => b.isValid)
      .map((b) => {
        const p = b.position;
        const pts = [p.topLeft, p.topRight, p.bottomLeft, p.bottomRight];
        const xs = pts.map((q) => q.x / k), ys = pts.map((q) => q.y / k);
        const x = Math.min(...xs), y = Math.min(...ys);
        return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, format: ZX_FORMATS[b.format] || 'barcode', raw: b.text };
      });
  } catch (err) {
    console.warn('[ticketstub] zxing failed', err);
    return [];
  }
}

// jsQR fallback (QR only) for browsers without BarcodeDetector, e.g. Firefox, desktop Safari.
// jsQR returns one code at a time, so blank out each hit and scan again.
function viaJsQR(canvas) {
  if (!globalThis.jsQR) return [];
  const max = 1600;
  const k = Math.min(1, max / Math.max(canvas.width, canvas.height));
  const src = document.createElement('canvas');
  src.width = Math.round(canvas.width * k);
  src.height = Math.round(canvas.height * k);
  const ctx = src.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, src.width, src.height);
  const hits = [];
  for (let n = 0; n < 4; n++) {
    const img = ctx.getImageData(0, 0, src.width, src.height);
    const code = globalThis.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
    if (!code) break;
    const pts = ['topLeftCorner', 'topRightCorner', 'bottomLeftCorner', 'bottomRightCorner'].map((p) => code.location[p]);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
    hits.push({ x: x / k, y: y / k, w: w / k, h: h / k, format: 'qr_code', raw: code.data });
    const pad = Math.max(w, h) * 0.15;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
  }
  return hits;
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
