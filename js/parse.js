// Reads a ticket file (PDF or image) and guesses the trip details.
// Everything runs locally; heuristics cover English, German, Turkish,
// Italian, French, Spanish and Slovenian labels.

import { findBarcode } from './barcode.js';

const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
if (globalThis.pdfjsLib) globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;

export async function readTicketFile(file) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (isPdf) return readPdf(file);
  if (file.type.startsWith('image/')) return readImage(file);
  throw new Error('Please use a PDF or an image file.');
}

async function readPdf(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await globalThis.pdfjsLib.getDocument({ data }).promise;
  const lines = [];
  const pages = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 3); p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    lines.push(...toLines(tc.items));
    pages.push(page);
  }
  const fields = parseFields(lines);
  let barcode = null;
  for (const page of pages) {
    barcode = await findBarcode(await renderPage(page), { ref: fields.ref });
    if (barcode) break;
  }
  return { fields, barcode, lines, kind: 'pdf' };
}

async function renderPage(page) {
  let vp = page.getViewport({ scale: 3 });
  if (vp.width > 2600) vp = page.getViewport({ scale: 3 * (2600 / vp.width) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return canvas;
}

async function readImage(file) {
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext('2d').drawImage(bmp, 0, 0);
  return { fields: {}, barcode: await findBarcode(canvas), lines: [], kind: 'image' };
}

/* ---------- PDF text items → reading-order lines ---------- */

// Groups pdf.js text items into rows by y, then splits a row into
// separate "lines" wherever there is a wide horizontal gap (table columns).
export function toLines(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const x = it.transform[4];
    const y = it.transform[5];
    const h = Math.abs(it.transform[3]) || it.height || 10;
    let row = rows.find((r) => Math.abs(r.y - y) < Math.max(2, h * 0.45));
    if (!row) rows.push((row = { y, h, items: [] }));
    row.items.push({ x, w: it.width || 0, str: it.str });
  }
  rows.sort((a, b) => b.y - a.y);
  const out = [];
  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
    let cur = '';
    let end = null;
    for (const it of row.items) {
      const gap = end === null ? 0 : it.x - end;
      if (end !== null && gap > Math.max(18, row.h * 2.2)) {
        out.push(cur);
        cur = '';
      } else if (end !== null && gap > 0.8 && !cur.endsWith(' ') && !it.str.startsWith(' ')) {
        cur += ' ';
      }
      cur += it.str;
      end = it.x + it.w;
    }
    out.push(cur);
  }
  return out.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/* ---------- field heuristics ---------- */

const CARRIERS = [
  'FlixBus', 'FlixTrain', 'BlaBlaCar Bus', 'BlaBlaCar', 'RegioJet', 'Arriva', 'Nomago', 'Eurolines', 'Megabus',
  'National Express', 'Greyhound', 'Ouigo', 'SNCF', 'TGV inOui', 'Eurostar', 'Deutsche Bahn', 'ÖBB', 'Nightjet',
  'Trenitalia', 'Frecciarossa', 'Italo', 'Renfe', 'Iryo', 'SBB', 'Slovenske železnice', 'HŽPP', 'PKP Intercity',
  'České dráhy', 'MÁV', 'Thalys', 'Ryanair', 'easyJet', 'Wizz Air', 'Pegasus', 'Turkish Airlines', 'AJet',
  'SunExpress', 'Lufthansa', 'Austrian Airlines', 'Swiss', 'KLM', 'Air France', 'British Airways', 'Vueling',
  'Transavia', 'ITA Airways', 'LOT', 'Croatia Airlines', 'Kamil Koç', 'Metro Turizm', 'Pamukkale Turizm',
];
const AGGREGATORS = ['Omio', 'Trainline', 'Booking.com', 'Rome2Rio', 'Kiwi.com', 'Busbud', 'Obilet', 'Enuygun'];

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function findOperator(text) {
  for (const list of [CARRIERS, AGGREGATORS]) {
    let best = null;
    for (const name of list) {
      const m = new RegExp(`(?<![\\p{L}])${reEsc(name)}(?![\\p{L}])`, 'iu').exec(text);
      if (m && (!best || m.index < best.i)) best = { i: m.index, name };
    }
    if (best) return best.name;
  }
  return '';
}

const MONTH_PREFIX = {
  jan: 1, ene: 1, gen: 1, oca: 1,
  feb: 2, fev: 2, sub: 2,
  mar: 3,
  apr: 4, avr: 4, abr: 4, nis: 4,
  may: 5, mai: 5, mag: 5, maj: 5,
  jun: 6, giu: 6, haz: 6,
  jul: 7, lug: 7, tem: 7,
  aug: 8, ago: 8, aou: 8, avg: 8, agu: 8,
  sep: 9, set: 9, eyl: 9,
  oct: 10, okt: 10, ott: 10, eki: 10,
  nov: 11, kas: 11,
  dec: 12, dez: 12, dic: 12, ara: 12,
};

function monthFromWord(w) {
  const n = w.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (n.startsWith('juin')) return 6;
  if (n.startsWith('juil')) return 7;
  return MONTH_PREFIX[n.slice(0, 3)] || 0;
}

const pad = (n) => String(n).padStart(2, '0');

function iso(y, m, d) {
  if (y < 100) y += 2000;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${y}-${pad(m)}-${pad(d)}`;
}

const NOT_TRAVEL_DATE = /(booked|booking date|issued|purchase|order date|invoice|printed|created|gebucht|ausgestellt|kaufdatum|bestelldatum|rechnungsdatum|satın alma|satin alma|düzenlenme|işlem tarihi|data acquisto|emesso|date d'achat|fecha de compra|datum nakupa)/i;

function dateInLine(line) {
  let m;
  if ((m = /(\d{4})-(\d{2})-(\d{2})/.exec(line))) return iso(+m[1], +m[2], +m[3]);
  if ((m = /(?<!\d)(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})(?!\d)/.exec(line))) {
    let d = +m[1], mo = +m[2];
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    return iso(+m[3], mo, d);
  }
  if ((m = /(?<!\d)(\d{1,2})\.?\s+(\p{L}{3,})\.?,?\s+(\d{4})/u.exec(line))) {
    const mo = monthFromWord(m[2]);
    if (mo) return iso(+m[3], mo, +m[1]);
  }
  if ((m = /(\p{L}{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/u.exec(line))) {
    const mo = monthFromWord(m[1]);
    if (mo) return iso(+m[3], mo, +m[2]);
  }
  return '';
}

function findDate(L, today = new Date()) {
  for (const line of L) {
    if (NOT_TRAVEL_DATE.test(line)) continue;
    const d = dateInLine(line);
    if (d) return d;
  }
  // Last resort: "19 Dec" with no year → next such date from today
  for (const line of L) {
    if (NOT_TRAVEL_DATE.test(line)) continue;
    const m = /(?<!\d)(\d{1,2})\.?\s+(\p{L}{3,})(?![\p{L}\d])/u.exec(line);
    const mo = m && monthFromWord(m[2]);
    if (mo) {
      let y = today.getFullYear();
      if (new Date(y, mo - 1, +m[1]) < new Date(today.getFullYear(), today.getMonth(), today.getDate())) y++;
      return iso(y, mo, +m[1]);
    }
  }
  return '';
}

const T = '(?:[01]?\\d|2[0-3])[:h][0-5]\\d';
const TIME_AT_START = new RegExp(`^(${T})\\s*(?:uhr|h)?\\b\\s*(.*)$`, 'i');
const TIME_RANGE = new RegExp(`(?<![\\d:])(${T})\\s*(?:-|–|—|→|>|to|bis)\\s*(${T})(?![\\d:])`, 'i');
const normTime = (t) => {
  const [h, m] = t.toLowerCase().split(/[:h]/);
  return `${pad(+h)}:${m}`;
};
const hasLetters = (s) => /\p{L}{2,}/u.test(s);

// Lines that start with a time are usually itinerary stops: "08:15 Ljubljana (bus station)"
function findStops(L) {
  const stops = [];
  for (let i = 0; i < L.length; i++) {
    const m = TIME_AT_START.exec(L[i]);
    if (!m) continue;
    let place = m[2];
    if (new RegExp(`^${T}`).test(place)) continue; // a time range, handled elsewhere
    if (!hasLetters(place) && L[i + 1] && hasLetters(L[i + 1]) && !TIME_AT_START.test(L[i + 1])) place = L[i + 1];
    stops.push({ time: normTime(m[1]), place: hasLetters(place) ? place : '' });
  }
  return stops;
}

const LABEL_FROM = 'departure station|departure|from|origin|abfahrt|von|nereden|kalkış yeri|kalkış|kalkis|partenza|départ|depart|odhod|salida|origen';
const LABEL_TO = 'arrival station|arrival|destination|to|ankunft|nach|nereye|varış yeri|varış|varis|arrivo|arrivée|arrivee|prihod|llegada|destino';

const LABEL_ONLY = new RegExp(`^(?:${LABEL_FROM}|${LABEL_TO})\\s*[:：]?$`, 'iu');

// Times next to a label: "Departure 07:05", "Kalkış saati: 23:30"
const DEP_TIME_LABEL = /(?<![\p{L}])(departure|departs|dep|abfahrt|ab|kalkış|kalkis|partenza|départ|odhod|salida)(?![\p{L}])/iu;
const ARR_TIME_LABEL = /(?<![\p{L}])(arrival|arrives|arr|ankunft|an|varış|varis|arrivo|arrivée|prihod|llegada)(?![\p{L}])/iu;
function labeledTime(L, labelRe) {
  for (const line of L) {
    if (!labelRe.test(line)) continue;
    const m = new RegExp(`(?<![\\d:])(${T})(?![\\d:])`, 'i').exec(line);
    if (m) return normTime(m[1]);
  }
  return '';
}

// "Label: value" on one line, or "Label" alone followed by the value on the next line
function findLabeledPlace(L, labels) {
  const re = new RegExp(`^(?:${labels})\\s*(?:[:：]\\s*(.+)|$)`, 'iu');
  for (let i = 0; i < L.length; i++) {
    const m = re.exec(L[i]);
    if (!m) continue;
    const v = m[1] ? m[1].trim() : L[i + 1] || '';
    // a header row like "Departure | Arrival": values sit in columns below, let the stops logic handle it
    if (!m[1] && (LABEL_ONLY.test(v) || LABEL_ONLY.test(L[i - 1] || ''))) continue;
    if (hasLetters(v.replace(new RegExp(T, 'g'), ''))) return v;
  }
  return '';
}

const CITY = "\\p{Lu}[\\p{L}.' ]{1,40}?";
function findArrow(L) {
  const arrow = new RegExp(`(${CITY})\\s*(?:→|⟶|➝|➔|->|—>|=>|»|›)\\s*(${CITY})(?=$|[^\\p{L}.' ])`, 'u');
  const dash = /^(\p{Lu}[\p{L}.' ]{1,30})\s+[–—-]\s+(\p{Lu}[\p{L}.' ]{1,30})$/u;
  for (const line of L) {
    const m = arrow.exec(line);
    if (m) return [m[1], m[2]];
  }
  for (const line of L) {
    const m = dash.exec(line);
    if (m && m[1].split(' ').length <= 3 && m[2].split(' ').length <= 3) return [m[1], m[2]];
  }
  return null;
}

export function cleanCity(s) {
  let c = String(s || '')
    .replace(new RegExp(T, 'g'), ' ')
    .replace(/\d{1,4}[./-]\d{1,2}[./-]\d{2,4}/g, ' ')
    .split(/\s*[(,|/]\s*|\s+[–—-]\s+/)[0]
    .replace(/\b(bus station|central station|main station|hbf|hauptbahnhof|otogar|otogarı|airport|stazione|gare|avtobusna postaja)\b.*$/iu, '')
    .replace(/[^\p{L}\p{N}.' -]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = c.split(' ');
  if (words.length > 3) c = words.slice(0, 3).join(' ');
  return c;
}

// Finds "Label: value", or the label with its value on one of the next lines.
// Tickets often put labels in one column and values a few text lines further down,
// so look-ahead lines must match `next` as a whole line.
function labelValue(L, labels, { same, next = same, ahead = 1, ok = () => true }) {
  const lab = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${labels})(?![\\p{L}])(?:\\s*(?:no\\.?|nr\\.?|number|nummer|numarası|code|kodu|id))?\\s*[:#：.]?\\s*`,
    'iu',
  );
  for (let i = 0; i < L.length; i++) {
    const m = lab.exec(L[i]);
    if (!m) continue;
    const after = L[i].slice(m.index + m[0].length).trim();
    if (after) {
      const v = same.exec(after);
      if (v && ok(v[1])) return v[1];
    }
    for (let j = 1; j <= ahead && i + j < L.length; j++) {
      const v = next.exec(L[i + j].trim());
      if (v && ok(v[1])) return v[1];
    }
  }
  return '';
}

const LABEL_SEAT = 'seat|sitzplatz|platz|koltuk|posto|place|sedež|sedez|asiento|sitz';
const LABEL_REF =
  'booking number|booking reference|booking code|booking id|booking no|reservation number|reservation code|confirmation number|confirmation code|order number|ticket number|buchungsnummer|buchungscode|auftragsnummer|rezervasyon|pnr|codice prenotazione|référence|reference|localizador|številka rezervacije|ref';
const LABEL_PAX =
  'passengers|passenger|travellers|traveller|traveler|fahrgast|reisender|reisende|yolcu adı|yolcu|passeggero|passager|potnik|pasajero|name|adults|adult|erwachsene|erwachsener|yetişkin|adulto|adulte|odrasli|odrasla oseba';
const NOT_A_NAME =
  /(direction|route|platform|seat|operated|station|terminal|gate|class|coach|wagon|economy|business|luggage|bag|ticket|booking|price|total|valid|richtung|linie|gleis|sitz|koltuk|peron|information|boarding)/i;
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

export function parseFields(lines, today) {
  const L = lines.map((s) => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const text = L.join('\n');
  const f = {};

  f.operator = findOperator(text);
  f.date = findDate(L, today);

  const stops = findStops(L);
  const placed = stops.filter((s) => s.place);
  const arrow = findArrow(L);
  f.from = cleanCity(findLabeledPlace(L, LABEL_FROM) || (arrow && arrow[0]) || (placed[0] && placed[0].place));
  f.to = cleanCity(
    findLabeledPlace(L, LABEL_TO) || (arrow && arrow[1]) || (placed.length > 1 && placed[placed.length - 1].place),
  );

  const range = L.map((l) => TIME_RANGE.exec(l)).find(Boolean);
  if (range) {
    f.dep = normTime(range[1]);
    f.arr = normTime(range[2]);
  } else if (stops.length) {
    f.dep = stops[0].time;
    if (stops.length > 1) f.arr = stops[stops.length - 1].time;
  }
  f.dep ||= labeledTime(L, DEP_TIME_LABEL);
  f.arr ||= labeledTime(L, ARR_TIME_LABEL);

  f.seat = labelValue(L, LABEL_SEAT, {
    same: /^(\d{1,3}\s?[A-Z]?)(?![\p{L}\d])/u,
    next: /^(\d{1,3}\s?[A-Z]?)$/,
    ahead: 5,
  });
  f.ref = labelValue(L, LABEL_REF, {
    same: /^#?\s*(\d[\d ]{4,22}\d|[A-Z0-9][A-Z0-9-]{4,24})(?![\w])/,
    ahead: 2,
    // must contain a digit, unless it is a 6-letter airline PNR
    ok: (v) => /\d/.test(v) || /^[A-Z]{6}$/.test(v),
  });
  const pax = labelValue(L, LABEL_PAX, {
    same: /^(?:\d+\s*[:.)]?\s*)?([\p{L}'’-]{2,}(?:\s+[\p{L}'’-]{2,}){1,3})$/u,
    ahead: 5,
    ok: (v) => !NOT_A_NAME.test(v),
  });

  if (f.seat) f.seat = f.seat.replace(/\s/g, '');
  if (f.ref) f.ref = f.ref.replace(/\s/g, '');
  if (pax) f.passenger = pax === pax.toLowerCase() || pax === pax.toUpperCase() ? titleCase(pax) : pax;
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v));
}
