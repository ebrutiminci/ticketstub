import { readTicketFile } from './parse.js';
import { renderTicket, STYLES, viewModel, stylesFor } from './render.js';
import { sampleQr } from './barcode.js';

const $ = (s) => document.querySelector(s);
const KEYS = [
  'operator', 'from', 'to', 'date', 'dep', 'arr', 'seat', 'ref', 'passenger',
  'platform', 'property', 'city', 'checkin', 'checkinTime', 'checkout', 'checkoutTime', 'room', 'roomNo', 'guests',
];

const serial = String(Math.floor(100000 + Math.random() * 900000));

function isoInDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const SAMPLE = {
  operator: 'Amtrak',
  from: 'New York',
  to: 'Boston',
  date: isoInDays(12),
  dep: '08:05',
  arr: '11:52',
  seat: '14C',
  ref: '3141592653',
  passenger: 'Ada Traveller',
};

const SAMPLE_STAY = {
  platform: 'Booking.com',
  property: 'Hotel Juniper',
  city: 'Boston',
  checkin: isoInDays(12),
  checkinTime: '15:00',
  checkout: isoInDays(15),
  checkoutTime: '11:00',
  room: 'Queen Room with City View',
  roomNo: '1204',
  guests: '2 guests',
};

const state = {
  kind: 'travel',
  style: 'transfer',
  lastStyle: { travel: 'transfer', stay: 'luggage' },
  data: { ...SAMPLE, ...SAMPLE_STAY },
  barcode: globalThis.qrcode ? sampleQr('TICKETSTUB SAMPLE - NOT A REAL TICKET') : null,
  showBarcode: true,
  sample: true,
};

const host = $('#ticketHost');
const scaleBox = $('#scaleBox');
const stage = $('#stage');

/* ---------------- rendering ---------------- */

function currentBarcode() {
  if (!state.showBarcode) return null;
  if (state.sample && state.kind === 'stay') return null; // the sample QR is a bus ticket's
  return state.barcode;
}

function render() {
  host.innerHTML = renderTicket(state.style, { ...state.data, kind: state.kind, serial }, currentBarcode());
  fit();
}

function fit() {
  const t = host.firstElementChild;
  if (!t) return;
  const w = t.offsetWidth;
  const h = t.offsetHeight;
  const cs = getComputedStyle(stage);
  const avail = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  // on phones also keep tall (portrait) tickets within ~70% of the screen height
  const maxH = window.innerWidth < 880 ? window.innerHeight * 0.7 : Infinity;
  const s = Math.min(1, avail / w, maxH / h);
  host.style.transform = `scale(${s})`;
  scaleBox.style.width = `${w * s}px`;
  scaleBox.style.height = `${h * s}px`;
}

new ResizeObserver(fit).observe(stage);
document.fonts?.ready.then(fit);

/* ---------------- form ---------------- */

const inputs = [...document.querySelectorAll('#fields [data-key]')];

function fillForm() {
  for (const el of inputs) el.value = state.data[el.dataset.key] || '';
}

for (const el of inputs) {
  el.addEventListener('input', () => {
    state.data[el.dataset.key] = el.value.trim();
    render();
  });
}

/* ---------------- trip / stay ---------------- */

const kindBtns = [...document.querySelectorAll('.kind [data-kind]')];
const groups = [...document.querySelectorAll('#fields [data-for]')];

function setKind(kind) {
  state.lastStyle[state.kind] = state.style;
  state.kind = kind;
  for (const b of kindBtns) b.setAttribute('aria-pressed', String(b.dataset.kind === kind));
  for (const g of groups) g.hidden = g.dataset.for !== kind;
  const allowed = stylesFor(kind);
  buildStylePicker(allowed);
  setStyle(allowed.includes(state.style) ? state.style : state.lastStyle[kind] || allowed[0]);
}
for (const b of kindBtns) b.addEventListener('click', () => setKind(b.dataset.kind));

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

// Each style is a train on the departure board: a time, its name in split flaps, a status
const boardTime = (i) => {
  const m = 6 * 60 + 5 + i * 37;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const flapsFor = (name) =>
  [...name.toUpperCase()]
    .map((ch, i) => (ch === ' ' ? '<span class="flap sp"></span>' : `<span class="flap" style="--i:${i}">${ch}</span>`))
    .join('');

function buildStylePicker(ids) {
  stylesEl.replaceChildren();
  ids.forEach((id, i) => {
    const s = STYLES[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'style-btn';
    b.dataset.style = id;
    b.innerHTML = `<span class="b-time">${boardTime(i)}</span>
      <span class="b-name"><span class="flaps" aria-label="${s.name}">${flapsFor(s.name)}</span><span class="b-desc">${s.desc}</span></span>
      <span class="b-status">ON TIME</span>`;
    b.addEventListener('click', () => setStyle(id));
    stylesEl.append(b);
  });
}

function setStyle(id) {
  const changed = state.style !== id;
  state.style = id;
  for (const b of stylesEl.children) {
    const on = b.dataset.style === id;
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('.b-status').textContent = on ? 'BOARDING' : 'ON TIME';
    if (on && changed) {
      b.classList.remove('flip');
      void b.offsetWidth; // restart the flap animation
      b.classList.add('flip');
    }
  }
  render();
}

/* ---------------- station clock ---------------- */

const clock = $('#clock');
if (clock) {
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i * 6 * Math.PI) / 180;
    const r1 = i % 5 ? 41 : 36;
    return `<line x1="${50 + Math.sin(a) * r1}" y1="${50 - Math.cos(a) * r1}" x2="${50 + Math.sin(a) * 44}" y2="${50 - Math.cos(a) * 44}" stroke="#1d1a16" stroke-width="${i % 5 ? 1 : 3}"/>`;
  }).join('');
  clock.innerHTML = `<circle cx="50" cy="50" r="49" fill="#1d1a16"/><circle cx="50" cy="50" r="46" fill="#f8f4ea"/>${ticks}
    <line id="hh" x1="50" y1="56" x2="50" y2="27" stroke="#1d1a16" stroke-width="5" stroke-linecap="square"/>
    <line id="mh" x1="50" y1="58" x2="50" y2="12" stroke="#1d1a16" stroke-width="3.4" stroke-linecap="square"/>
    <line id="sh" x1="50" y1="62" x2="50" y2="14" stroke="#1d1a16" stroke-width="1.2"/>
    <circle cx="50" cy="50" r="2.6" fill="#1d1a16"/>`;
  const set = (el, deg) => el.setAttribute('transform', `rotate(${deg} 50 50)`);
  const hh = clock.querySelector('#hh'), mh = clock.querySelector('#mh'), sh = clock.querySelector('#sh');
  const tick = () => {
    const d = new Date();
    const s = d.getSeconds(), m = d.getMinutes(), h = d.getHours() % 12;
    set(sh, s * 6);
    set(mh, m * 6 + s * 0.1);
    set(hh, h * 30 + m * 0.5);
  };
  tick();
  setInterval(tick, 1000);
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
    state.sample = false;
    state.showBarcode = !!res.barcode;
    showBc.checked = state.showBarcode;
    fillForm();
    updateBarcodeUi();
    setKind(res.kind || state.kind);

    const found = Object.keys(res.fields).filter((k) => k !== 'kind').length;
    const what = res.kind === 'stay' ? 'Looks like a stay. ' : '';
    if (res.source === 'image') {
      status(
        res.barcode
          ? 'Got the barcode from your screenshot. Type the trip details in below.'
          : 'Could not read anything from the image. Type the details in below.',
        'warn',
      );
    } else if (found >= 4) {
      status(`${what}Found ${found} details. Give them a quick check below.`, 'ok');
    } else if (found > 0) {
      status(`${what}Found ${found} details. Fill in the rest below.`, 'warn');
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

const safeShare = $('#safeShare');

// safe = no barcode and no booking ref, for anything that may be posted publicly
async function ticketPng({ safe = false } = {}) {
  let node = host.firstElementChild;
  let temp = null;
  if (safe) {
    temp = document.createElement('div');
    temp.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none';
    temp.innerHTML = renderTicket(state.style, { ...state.data, ref: '', kind: state.kind, serial }, null);
    document.body.append(temp);
    node = temp.firstElementChild;
  }
  try {
    fontCss[state.style] ??= await globalThis.htmlToImage.getFontEmbedCSS(node);
    return await globalThis.htmlToImage.toPng(node, { pixelRatio: 3, fontEmbedCSS: fontCss[state.style] });
  } finally {
    temp?.remove();
  }
}

const loadImg = (src) =>
  new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

async function storyBlob() {
  const img = await loadImg(await ticketPng({ safe: safeShare.checked }));
  const theme = STYLES[state.style].story;
  const v = viewModel({ ...state.data, kind: state.kind });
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
  const stay = state.kind === 'stay';
  g.font = `${stay ? 150 : 170}px "Bebas Neue", sans-serif`;
  g.fillText(stay ? [v.cc, v.nights ? `${v.nights} NIGHTS` : 'STAY'].join('  ✦  ') : `${v.fc}  ✦  ${v.tc}`, W / 2, 430);
  g.font = '500 42px "Space Grotesk", sans-serif';
  g.fillText(stay ? [v.range, v.inYear].filter(Boolean).join(' ') : [v.dow, v.dateLong].filter(Boolean).join(' · '), W / 2, 505);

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
  const v = viewModel({ ...state.data, kind: state.kind });
  const what = state.kind === 'stay' ? `stay-${v.cc}` : `${v.fc}-${v.tc}`;
  return `ticketstub-${what}-${state.style}`.toLowerCase().replace(/[^a-z0-9-]/g, '');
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
setKind('travel');
