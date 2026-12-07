import { readTicketFile } from './parse.js';
import { renderTicket, STYLES, viewModel } from './render.js';
import { sampleQr } from './barcode.js';

const $ = (s) => document.querySelector(s);
const KEYS = ['operator', 'from', 'to', 'date', 'dep', 'arr', 'seat', 'ref', 'passenger'];

const serial = String(Math.floor(100000 + Math.random() * 900000));

function isoInDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const SAMPLE = {
  operator: 'FlixBus',
  from: 'Ljubljana',
  to: 'Venezia',
  date: isoInDays(12),
  dep: '08:15',
  arr: '12:40',
  seat: '14C',
  ref: '3141592653',
  passenger: 'Ada Traveller',
};

const state = {
  style: 'transfer',
  data: { ...SAMPLE },
  barcode: globalThis.qrcode ? sampleQr('TICKETSTUB SAMPLE - NOT A REAL TICKET') : null,
  showBarcode: true,
};

const host = $('#ticketHost');
const scaleBox = $('#scaleBox');
const stage = $('#stage');

/* ---------------- rendering ---------------- */

function render() {
  host.innerHTML = renderTicket(state.style, { ...state.data, serial }, state.showBarcode ? state.barcode : null);
  fit();
}

function fit() {
  const t = host.firstElementChild;
  if (!t) return;
  const w = t.offsetWidth;
  const h = t.offsetHeight;
  const cs = getComputedStyle(stage);
  const avail = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const s = Math.min(1, avail / w);
  host.style.transform = `scale(${s})`;
  scaleBox.style.width = `${w * s}px`;
  scaleBox.style.height = `${h * s}px`;
}

new ResizeObserver(fit).observe(stage);
document.fonts?.ready.then(fit);

/* ---------------- form ---------------- */

const inputs = Object.fromEntries([...document.querySelectorAll('[data-key]')].map((el) => [el.dataset.key, el]));

function fillForm() {
  for (const k of KEYS) inputs[k].value = state.data[k] || '';
}

for (const [k, el] of Object.entries(inputs)) {
  el.addEventListener('input', () => {
    state.data[k] = el.value.trim();
    render();
  });
}

const bcPreview = $('#bcPreview');
const bcNote = $('#bcNote');
const showBc = $('#showBc');

function updateBarcodeUi(sample = false) {
  if (state.barcode) {
    bcPreview.src = state.barcode.url;
    bcPreview.hidden = false;
    showBc.disabled = false;
    const kind = { qr_code: 'QR code', aztec: 'Aztec code', pdf417: 'PDF417 barcode', data_matrix: 'Data Matrix' }[state.barcode.format] || 'barcode';
    bcNote.textContent = sample ? 'Sample QR, not a real ticket.' : `Found a ${kind}. It is copied unchanged, so it should still scan.`;
  } else {
    bcPreview.hidden = true;
    showBc.disabled = true;
    bcNote.textContent = 'No barcode found, so the ticket becomes a souvenir version.';
  }
}

showBc.addEventListener('change', () => {
  state.showBarcode = showBc.checked;
  render();
});

/* ---------------- style picker ---------------- */

const stylesEl = $('#styles');
for (const [id, s] of Object.entries(STYLES)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'style-btn';
  b.dataset.style = id;
  b.innerHTML = `<i style="background:${s.swatch}"></i><span><b>${s.name}</b><small>${s.desc}</small></span>`;
  b.addEventListener('click', () => setStyle(id));
  stylesEl.append(b);
}

function setStyle(id) {
  state.style = id;
  for (const b of stylesEl.children) b.setAttribute('aria-pressed', String(b.dataset.style === id));
  render();
}

/* ---------------- file input ---------------- */

const statusEl = $('#status');
function status(msg, kind = '') {
  statusEl.textContent = msg;
  statusEl.className = `status ${kind}`;
}

const drop = $('#drop');
const fileInput = $('#file');

fileInput.addEventListener('change', () => fileInput.files[0] && handleFile(fileInput.files[0]));
for (const ev of ['dragenter', 'dragover']) {
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
}
for (const ev of ['dragleave', 'drop']) {
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.remove('over');
  });
}
drop.addEventListener('drop', (e) => {
  const f = e.dataTransfer.files[0];
  if (f) handleFile(f);
});
// Allow dropping anywhere on the page
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer?.files[0];
  if (f) handleFile(f);
});

async function handleFile(file) {
  status(`Reading ${file.name}…`);
  try {
    const res = await readTicketFile(file);
    state.data = Object.fromEntries(KEYS.map((k) => [k, res.fields[k] || '']));
    state.barcode = res.barcode;
    state.showBarcode = !!res.barcode;
    showBc.checked = state.showBarcode;
    fillForm();
    updateBarcodeUi();
    render();

    const found = Object.keys(res.fields).length;
    if (res.kind === 'image') {
      status(
        res.barcode
          ? 'Got the barcode from your screenshot. Type the trip details in below.'
          : 'Could not read anything from the image. Type the details in below.',
        'warn',
      );
    } else if (found >= 4) {
      status(`Found ${found} details. Give them a quick check below.`, 'ok');
    } else if (found > 0) {
      status(`Found ${found} details. Fill in the rest below.`, 'warn');
    } else {
      status('This PDF has no readable text (maybe a scan). Type the details in below.', 'warn');
    }
    console.debug('[ticketstub] text lines', res.lines);
  } catch (err) {
    console.error(err);
    status(
      /password/i.test(err?.message || err?.name || '')
        ? 'This PDF is password protected. Open it, save a copy without a password, and try again.'
        : `Could not read that file: ${err?.message || err}`,
      'err',
    );
  } finally {
    fileInput.value = '';
  }
}

/* ---------------- export ---------------- */

const fontCss = {};

async function ticketPng() {
  const node = host.firstElementChild;
  fontCss[state.style] ??= await globalThis.htmlToImage.getFontEmbedCSS(node);
  return globalThis.htmlToImage.toPng(node, { pixelRatio: 3, fontEmbedCSS: fontCss[state.style] });
}

const loadImg = (src) =>
  new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

async function storyBlob() {
  const img = await loadImg(await ticketPng());
  const theme = STYLES[state.style].story;
  const v = viewModel(state.data);
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  const grad = g.createLinearGradient(0, 0, W * 0.4, H);
  grad.addColorStop(0, theme.bg[0]);
  grad.addColorStop(1, theme.bg[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.08)';
  for (let y = 12; y < H; y += 36) for (let x = 12; x < W; x += 36) g.fillRect(x, y, 3, 3);

  await Promise.all([
    document.fonts.load('150px "Bebas Neue"'),
    document.fonts.load('500 40px "Space Grotesk"'),
  ]);
  g.fillStyle = theme.ink;
  g.textAlign = 'center';
  g.font = '170px "Bebas Neue", sans-serif';
  g.fillText(`${v.fc}  ✦  ${v.tc}`, W / 2, 430);
  g.font = '500 42px "Space Grotesk", sans-serif';
  g.fillText([v.dow, v.dateLong].filter(Boolean).join(' · '), W / 2, 505);

  // fit landscape and portrait tickets into the area under the headline
  const k = Math.min(960 / img.width, 1180 / img.height);
  const tw = img.width * k;
  const th = img.height * k;
  g.save();
  g.translate(W / 2, th > 700 ? 1170 : 1000);
  g.rotate((-4 * Math.PI) / 180);
  g.shadowColor = 'rgba(0,0,0,.35)';
  g.shadowBlur = 60;
  g.shadowOffsetY = 30;
  g.drawImage(img, -tw / 2, -th / 2, tw, th);
  g.restore();

  g.globalAlpha = 0.65;
  g.font = '500 30px "Space Grotesk", sans-serif';
  g.fillText('made with ticketstub', W / 2, H - 90);

  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

function download(href, name) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}

const fileBase = () => {
  const v = viewModel(state.data);
  return `ticketstub-${v.fc}-${v.tc}-${state.style}`.toLowerCase();
};

async function busy(btn, label, fn) {
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = label;
  try {
    await fn();
  } catch (err) {
    if (err?.name === 'AbortError') return; // share sheet closed
    console.error(err);
    status(`Export failed: ${err?.message || err}`, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

$('#dlPng').addEventListener('click', (e) =>
  busy(e.currentTarget, 'Rendering…', async () => download(await ticketPng(), `${fileBase()}.png`)),
);

$('#dlStory').addEventListener('click', (e) =>
  busy(e.currentTarget, 'Rendering…', async () => {
    const url = URL.createObjectURL(await storyBlob());
    download(url, `${fileBase()}-story.png`);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }),
);

const shareBtn = $('#share');
const probe = new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' });
if (navigator.canShare?.({ files: [probe] })) {
  shareBtn.hidden = false;
  shareBtn.addEventListener('click', (e) =>
    busy(e.currentTarget, 'Rendering…', async () => {
      const file = new File([await storyBlob()], `${fileBase()}-story.png`, { type: 'image/png' });
      await navigator.share({ files: [file], title: 'My ticket' });
    }),
  );
}

/* ---------------- start ---------------- */

fillForm();
updateBarcodeUi(true);
setStyle(state.style);
