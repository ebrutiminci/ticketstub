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
  const rows = [];
  const pages = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 3); p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const r = toRowsAndLines(tc.items);
    lines.push(...r.lines);
    rows.push(...r.rows);
    pages.push(page);
  }
  const kind = detectKind(lines);
  const fields = kind === 'stay' ? parseStay(lines, undefined, rows) : parseFields(lines, undefined, rows);
  let barcode = null;
  for (const page of pages) {
    barcode = await findBarcode(await renderPage(page), { ref: fields.ref });
    if (barcode) break;
  }
  return { fields, barcode, lines, kind, source: 'pdf' };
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
  return { fields: {}, barcode: await findBarcode(canvas), lines: [], kind: null, source: 'image' };
}

/* ---------- PDF text items → reading-order lines ---------- */

// Groups pdf.js text items into rows by y. Each row is returned whole (`rows`)
// and also split wherever there is a wide horizontal gap (`lines`), because
// tickets are full of tables: label/value lookups work best on the cells,
// "LJUBLJANA -> BRATISLAVA 16.12 14:10" style patterns work best on whole rows.
export function toRowsAndLines(items) {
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
  const lines = [];
  const whole = [];
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
    let cur = '';
    let all = '';
    let end = null;
    for (const it of row.items) {
      const gap = end === null ? 0 : it.x - end;
      if (end !== null && gap > Math.max(18, row.h * 2.2)) {
        lines.push(cur);
        cur = '';
        all += ' ';
      } else if (end !== null && gap > 0.8 && !cur.endsWith(' ') && !it.str.startsWith(' ')) {
        cur += ' ';
        all += ' ';
      }
      cur += it.str;
      all += it.str;
      end = it.x + it.w;
    }
    lines.push(cur);
    whole.push(all);
  }
  return { lines: lines.map(clean).filter(Boolean), rows: whole.map(clean).filter(Boolean) };
}

export const toLines = (items) => toRowsAndLines(items).lines;

/* ---------- field heuristics ---------- */

const CARRIERS = [
  'FlixBus', 'FlixTrain', 'BlaBlaCar Bus', 'BlaBlaCar', 'RegioJet', 'Arriva', 'Nomago', 'Eurolines', 'Megabus',
  'National Express', 'Greyhound', 'Amtrak', 'Megabus US', 'Peter Pan', 'JetBlue', 'Delta Air Lines', 'United Airlines', 'American Airlines', 'Southwest Airlines', 'Ouigo', 'SNCF', 'TGV inOui', 'Eurostar', 'Deutsche Bahn', 'ÖBB', 'Nightjet',
  'Trenitalia', 'Frecciarossa', 'Italo', 'Renfe', 'Iryo', 'SBB', 'Slovenske železnice', 'HŽPP', 'PKP Intercity',
  'České dráhy', 'MÁV', 'Thalys', 'Ryanair', 'easyJet', 'Wizz Air', 'Pegasus', 'Turkish Airlines', 'AJet',
  'SunExpress', 'Lufthansa', 'Austrian Airlines', 'Swiss', 'KLM', 'Air France', 'British Airways', 'Vueling',
  'Transavia', 'ITA Airways', 'LOT', 'Croatia Airlines', 'Kamil Koç', 'Metro Turizm', 'Pamukkale Turizm',
];
const AGGREGATORS = ['Omio', 'Trainline', 'Booking.com', 'Rome2Rio', 'Kiwi.com', 'Busbud', 'Obilet', 'Enuygun'];
const STAY_PLATFORMS = ['Booking.com', 'Airbnb', 'Hotels.com', 'Expedia', 'Agoda', 'Hostelworld', 'Vrbo', 'Trip.com', 'HRS', 'Tatilsepeti', 'Etstur', 'Jolly Tur'];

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
  if ((m = /(?<![\d:])(\d{1,2})\s?[./]\s?(\d{1,2})\s?[./]\s?(\d{4}|\d{2})(?![\d:])/.exec(line))) {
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
// words that show up around arrows but are not places ("Zug -> IR 318")
const NOT_PLACE = /^(zug|train|tren|treno|bus|coach|ir|ic|ice|ec|en|rj|rjx|rex|re|tgv|via|über|uber|flight|line|route|linie|hinfahrt|rückfahrt|outbound|return|nach|von|to|from)$/i;
const placeOk = (s) => {
  const t = s.trim();
  return t.replace(/[^\p{L}]/gu, '').length >= 3 && !NOT_PLACE.test(t) && !NOT_PLACE.test(t.split(' ')[0]);
};

// returns { from, to, row } for the first believable "A → B" in the text
function findArrow(L) {
  const arrow = new RegExp(`(${CITY})\\s*(?:→|⟶|➝|➔|->|—>|=>|»|›)\\s*(${CITY})(?=$|[^\\p{L}.' ])`, 'gu');
  const dash = /^(\p{Lu}[\p{L}.' ]{1,30})\s+[–—-]\s+(\p{Lu}[\p{L}.' ]{1,30})$/u;
  for (const line of L) {
    for (const m of line.matchAll(arrow)) {
      if (placeOk(m[1]) && placeOk(m[2])) return { from: m[1].trim(), to: m[2].trim(), row: line, at: m.index, end: m.index + m[0].length };
    }
  }
  for (const line of L) {
    const m = dash.exec(line);
    if (m && m[1].split(' ').length <= 3 && m[2].split(' ').length <= 3 && placeOk(m[1]) && placeOk(m[2]))
      return { from: m[1].trim(), to: m[2].trim(), row: line, at: -1, end: -1 };
  }
  return null;
}

// an itinerary table with a header like "Date  Station/Transfer  Arrival  Departure  …".
// Each following row starts with a place, then a time. Beats an arrow, because the
// arrow is often the train's whole route (Žilina → Prague) and not the passenger's.
const ARR_WORD = /(arrival|arrives|ankunft|příjezd|prichod|príchod|varış|arrivo|arrivée|llegada|prihod)/i;
const DEP_WORD = /(departure|departs|abfahrt|odjezd|odchod|kalkış|partenza|départ|salida|odhod)/i;
function findStationTable(R) {
  const hdr = R.findIndex((r) => ARR_WORD.test(r) && DEP_WORD.test(r) && r.length < 160 && !/your/i.test(r));
  if (hdr < 0) return { stops: [], seat: '' };
  const re = new RegExp(`^(\\p{L}[\\p{L}\\p{N} .,()'/-]*?)\\s+(${T})`, 'u');
  const stops = [];
  let seat = '';
  for (let i = hdr + 1; i < Math.min(R.length, hdr + 12); i++) {
    const r = R[i]
      .replace(/^(mon|tue|wed|thu|fri|sat|sun|pon|úte|ute|stř|str|čtv|ctv|pát|pat|sob|ned|mo|di|mi|do|fr|sa|so)\p{L}*\.?,?\s+/iu, '')
      .replace(/^\d{1,2}\s?[./]\s?\d{1,2}\s?[./]\s?(\d{2,4})?\s*/, '');
    const m = re.exec(r);
    if (!m) {
      if (stops.length) break;
      continue;
    }
    if (!placeOk(m[1])) continue;
    stops.push({ place: m[1], time: normTime(m[2]) });
    // "… Coach/Seats" column: "1/14" at the end of the row
    if (!seat && /(coach|car|wagen|vůz|vuz|vagón|vagon)\s*\/\s*(seat|platz|místo|misto|miesto)/i.test(R[hdr])) {
      const s2 = /(\d{1,3})\s*\/\s*(\d{1,3}[A-Z]?)\s*$/.exec(R[i]);
      if (s2) seat = s2[2];
    }
  }
  return { stops, seat };
}

// a table row like "Ljubljana 16.12.2026 07:42 IR 318\"
function findTableStops(rows) {
  const re = new RegExp(`^(\\p{L}[\\p{L}\\p{N} .()'/-]*?)\\s+\\d{1,2}\\.\\d{1,2}\\.(?:\\d{2,4})?\\s+(${T})`, 'u');
  const stops = [];
  for (const r of rows) {
    const m = re.exec(r);
    if (m && placeOk(m[1])) stops.push({ place: m[1], time: normTime(m[2]) });
  }
  return stops;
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
  if (c.length > 3 && c === c.toUpperCase()) c = c.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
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
  const labAll = new RegExp(lab.source, 'giu');
  for (let i = 0; i < L.length; i++) {
    const hits = [...L[i].matchAll(labAll)];
    if (!hits.length) continue;
    for (const m of hits) {
      const after = L[i].slice(m.index + m[0].length).trim();
      if (!after) continue;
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
  'zur buchung|ticketcode|ticket code|electronic ticket|e-ticket|elektronická jízdenka|confirmation code|booking number|booking reference|booking code|booking id|booking no|reservation number|reservation code|confirmation number|confirmation code|order number|ticket number|buchungsnummer|buchungscode|auftragsnummer|rezervasyon|pnr|codice prenotazione|référence|reference|localizador|številka rezervacije|ref';
const LABEL_PAX =
  'passengers|passenger|travellers|traveller|traveler|fahrgast|reisender|reisende|yolcu adı|yolcu|passeggero|passager|potnik|pasajero|name|adults|adult|erwachsene|erwachsener|yetişkin|adulto|adulte|odrasli|odrasla oseba';
const NOT_A_NAME =
  /(direction|route|platform|seat|operated|station|terminal|gate|class|coach|wagon|economy|business|luggage|bag|ticket|booking|price|total|valid|richtung|linie|gleis|sitz|koltuk|peron|information|boarding|datum|zeit|von|nach|klasse|preis|fahrschein|zugbindung|hinfahrt|haltestelle|date|time|from|fare|sparschiene|komfort|tarif)/i;
const NAME_RE = /^(?:\d+\s*[:.)]?\s*)?([\p{L}'’-]{2,}(?:\s+[\p{L}'’-]{2,}){1,3})$/u;

// "TIMINCI EBRU" / "01 ERWACHSENER": the name sits just above a passenger count
function nameBeforeCount(L) {
  const count = /^\d{1,2}\s*(?:x\s*)?(adults?|erwachsene[r]?|yetişkin|adulti?|adultes?|odrasl\p{L}*|persons?|personen)\b/iu;
  for (let i = 1; i < L.length; i++) {
    if (!count.test(L[i])) continue;
    for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
      const m = NAME_RE.exec(L[j]);
      if (m && !NOT_A_NAME.test(m[1])) return m[1];
    }
  }
  return '';
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

// "8:40 AM" → "08:40", "1:15 p.m." → "13:15", so 12-hour times behave like 24-hour ones
// and "AM" never ends up glued to a city name
export function to24h(line) {
  return String(line).replace(/(?<![\d:])(\d{1,2}):(\d{2})\s*([ap])\.?\s?m\.?(?![\p{L}])/giu, (m, h, mi, ap) => {
    let H = +h % 12;
    if (ap.toLowerCase() === 'p') H += 12;
    return `${pad(H)}:${mi}`;
  });
}

export function parseFields(lines, today, rows = lines) {
  const L = lines.map((s) => to24h(String(s).replace(/\s+/g, ' ').trim())).filter(Boolean);
  const R = rows.map((s) => to24h(String(s).replace(/\s+/g, ' ').trim())).filter(Boolean);
  const text = L.join('\n');
  const f = {};

  f.operator = findOperator(text);
  f.date = findDate(L, today);

  const stops = findStops(L);
  const placed = stops.filter((s) => s.place);
  const table = findTableStops(R);
  const stations = findStationTable(R);
  const st = stations.stops.length > 1 ? stations.stops : null;
  const arrow = findArrow(R) || findArrow(L);
  f.from = cleanCity(
    findLabeledPlace(L, LABEL_FROM) || (st && st[0].place) || (arrow && arrow.from) || (placed[0] && placed[0].place) || (table[0] && table[0].place),
  );
  f.to = cleanCity(
    findLabeledPlace(L, LABEL_TO) ||
      (st && st[st.length - 1].place) ||
      (arrow && arrow.to) ||
      (placed.length > 1 && placed[placed.length - 1].place) ||
      (table.length > 1 && table[table.length - 1].place),
  );

  // times: explicit range, then times around the arrow in the same row, then itinerary stops
  const range = R.map((l) => TIME_RANGE.exec(l)).find(Boolean) || L.map((l) => TIME_RANGE.exec(l)).find(Boolean);
  const timeRe = new RegExp(`(?<![\\d:])(${T})(?![\\d:])`, 'g');
  let aDep = '', aArr = '';
  if (arrow && arrow.at >= 0) {
    const before = [...arrow.row.slice(0, arrow.at).matchAll(timeRe)].pop();
    const after = timeRe.exec(arrow.row.slice(arrow.end));
    if (before) aDep = normTime(before[1]);
    if (after) aArr = normTime(after[1]);
  }
  if (st) {
    f.dep = st[0].time;
    f.arr = st[st.length - 1].time;
  } else if (range) {
    f.dep = normTime(range[1]);
    f.arr = normTime(range[2]);
  } else if (aDep || aArr) {
    f.dep = aDep;
    f.arr = aArr;
  } else if (stops.length) {
    f.dep = stops[0].time;
    if (stops.length > 1) f.arr = stops[stops.length - 1].time;
  } else if (table.length) {
    f.dep = table[0].time;
    if (table.length > 1) f.arr = table[table.length - 1].time;
  }
  if (!f.arr && table.length > 1) f.arr = table[table.length - 1].time;
  f.dep ||= labeledTime(L, DEP_TIME_LABEL);
  f.arr ||= labeledTime(L, ARR_TIME_LABEL);

  f.seat = labelValue(L, LABEL_SEAT, {
    same: /^(\d{1,3}\s?[A-Z]?)(?![\p{L}\d])/u,
    next: /^(\d{1,3}\s?[A-Z]?)$/,
    ahead: 5,
  });
  f.ref = labelValue(L, LABEL_REF, {
    same: /^#?\s*(\d[\d .]{4,22}\d|[A-Z0-9][A-Z0-9-]{4,24})(?![\w])/,
    ahead: 2,
    // must contain a digit, unless it is a 6-letter airline PNR
    ok: (v) => /\d/.test(v) || /^[A-Z]{6}$/.test(v),
  });
  const pax = nameBeforeCount(L) || labelValue(L, LABEL_PAX, {
    same: /^(?:\d+\s*[:.)]?\s*)?([\p{L}'’-]{2,}(?:\s+[\p{L}'’-]{2,}){1,3})$/u,
    ahead: 5,
    ok: (v) => !NOT_A_NAME.test(v),
  });

  if (!f.seat && stations.seat) f.seat = stations.seat;
  if (f.seat) f.seat = f.seat.replace(/\s/g, '');
  if (f.ref) f.ref = f.ref.replace(/\s/g, '');
  if (pax) f.passenger = pax === pax.toLowerCase() || pax === pax.toUpperCase() ? titleCase(pax) : pax;
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v));
}


/* =========================================================
   Stays (hotel / apartment bookings)
   ========================================================= */

const STAY_WORDS =
  /(check-?\s?in|check-?\s?out|checkout|\bnights?\b|\brooms?\b|\bhotel\b|hostel|apartment|accommodation|\bproperty\b|airbnb|hostelworld|giriş tarihi|çıkış tarihi|\bgece\b|\boda\b|\botel\b|anreise|abreise|übernachtung|\bzimmer\b|unterkunft|prijava|odjava|nočitev|soggiorno|\bcamera\b|chambre|séjour|alojamiento|habitación)/gi;
const TRAVEL_WORDS =
  /(departure|arrival|\bseat\b|platform|boarding|\bbus\b|\btrain\b|flight|\bgate\b|\bcoach\b|\broute\b|abfahrt|ankunft|gleis|fahrschein|\bsefer\b|kalkış|varış|peron|koltuk|binario|carrozza|vagon|wagen|haltestelle)/gi;
const CHECKIN_RE = /(check-?\s?in|giriş|anreise|ankunft am|prijava|arrivo|arrivée|llegada|einchecken)/i;
const CHECKOUT_RE = /(check-?\s?out|checkout|çıkış|abreise|odjava|partenza|départ|salida|auschecken)/i;

export function detectKind(lines) {
  const t = lines.join('\n');
  const stay = (t.match(STAY_WORDS) || []).length;
  const travel = (t.match(TRAVEL_WORDS) || []).length;
  if (CHECKIN_RE.test(t) && CHECKOUT_RE.test(t) && stay >= travel * 0.6) return 'stay';
  return stay >= travel * 2 + 3 ? 'stay' : 'travel';
}

// 14:00, 2:00 PM, 2 PM, 14.00 Uhr
function timesIn(line) {
  const out = [];
  const re = /(?<![\d:.])(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|uhr|h\b)?(?![\d:])/gi;
  for (const m of line.matchAll(re)) {
    const hasMin = m[2] !== undefined;
    const ap = (m[3] || '').toLowerCase().replace(/\./g, '');
    if (!hasMin && !(ap === 'am' || ap === 'pm')) continue; // a bare number is not a time
    if (hasMin && m[0].includes('.') && !ap) continue; // 18.12 is a date, not a time
    let h = +m[1];
    const min = hasMin ? +m[2] : 0;
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || min > 59) continue;
    out.push({ t: `${pad(h)}:${pad(min)}`, i: m.index, line });
  }
  return out;
}

// every date in a line, with or without a year ("Thu, Jan 7  Sun, Jan 10")
function datesInLine(line, today = new Date()) {
  const out = [];
  const push = (m, v) => {
    const i = m.index, len = m[0].length;
    if (v && !out.some((o) => i < o.i + o.len && o.i < i + len)) out.push({ i, len, v });
  };
  const next = (day, mo) => {
    let y = today.getFullYear();
    if (new Date(y, mo - 1, day) < new Date(y, today.getMonth(), today.getDate() - 1)) y++;
    return iso(y, mo, day);
  };
  for (const m of line.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) push(m, iso(+m[1], +m[2], +m[3]));
  for (const m of line.matchAll(/(?<![\d:])(\d{1,2})\s?[./]\s?(\d{1,2})\s?[./]\s?(\d{4}|\d{2})(?![\d:])/g)) {
    let d = +m[1], mo = +m[2];
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    push(m, iso(+m[3], mo, d));
  }
  for (const m of line.matchAll(/(?<!\d)(\d{1,2})\.?\s+(\p{L}{3,})\.?,?\s+(\d{4})/gu)) {
    const mo = monthFromWord(m[2]);
    if (mo) push(m, iso(+m[3], mo, +m[1]));
  }
  for (const m of line.matchAll(/(\p{L}{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/gu)) {
    const mo = monthFromWord(m[1]);
    if (mo) push(m, iso(+m[3], mo, +m[2]));
  }
  for (const m of line.matchAll(/(?<![\d.])(\d{1,2})\.?\s+(\p{L}{3,})\.?(?![\p{L}])/gu)) {
    const mo = monthFromWord(m[2]);
    if (mo) push(m, next(+m[1], mo));
  }
  for (const m of line.matchAll(/(\p{L}{3,})\.?\s+(\d{1,2})(?![\d:.])/gu)) {
    const mo = monthFromWord(m[1]);
    if (mo) push(m, next(+m[2], mo));
  }
  for (const m of line.matchAll(/(?<![\d.:])(\d{1,2})\.(\d{1,2})\.(?!\d)/g)) push(m, next(+m[1], +m[2]));
  return out.sort((x, y) => x.i - y.i).map((o) => o.v);
}

function windowAfter(L, re, size = 10) {
  const i = L.findIndex((l) => re.test(l));
  return i < 0 ? [] : L.slice(i, i + size);
}

const PROPERTY_RE =
  /\b(hotel|hostel|hostal|inn|resort|suites?|apartments?|apartman|apartma|residence|residenz|villa|guest ?house|pension|pansiyon|otel|b&b|bed and breakfast|lodge|motel|boutique|garni|camping|aparthotel|rooms)\b/i;
const NOT_PROPERTY =
  /(booking|confirmation|check|cancel|polic|contact|address|price|payment|tax|www|http|@|reservation|room type|your|thank|questions|message|directions|parking|breakfast|included|guest|night|total|nights|rezervasyon|onay|bestätigung|buchung|potrditev|rezervacij|conferma|prenotazione|réservation|reserva)/i;

function findProperty(L) {
  const lab = /^(property|hotel|accommodation|unterkunft|tesis|otel adı|nastanitev|struttura|hébergement|alojamiento)\s*[:：]\s*(.+)$/i;
  for (const l of L) {
    const m = lab.exec(l);
    if (m && m[2].length < 60) return m[2].trim();
  }
  for (const l of L) {
    if (l.length < 4 || l.length > 60 || /^\d/.test(l)) continue;
    if (PROPERTY_RE.test(l) && !NOT_PROPERTY.test(l)) return l.replace(/[★☆*]+/g, '').split(/\s[-–—|]\s/)[0].trim();
  }
  return '';
}

const WEEKDAY_OR_MONTH = /^(mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|pzt|sal|çar|per|cum|cmt|paz|mo|di|mi|do|fr|sa|so)/i;
function findStayCity(L) {
  const POST = /(?:\b[A-Z]{1,2}-?)?\b\d{3}\s?\d{2}\b|\b\d{4,5}\b/;
  for (const l of L) {
    const m = /^(?:address|adresa|adresse|indirizzo|adres|dirección|naslov)\s*[:：]\s*(.+)$/i.exec(l);
    if (!m) continue;
    const parts = m[1].split(',').map((x) => x.trim()).filter(Boolean);
    // skip the street (first part) and the country (last part, when there are 3+ parts)
    const body = parts.length > 2 ? parts.slice(1, -1) : parts.slice(1);
    const withPost = body.filter((x) => POST.test(x) && /\p{L}{3,}/u.test(x.replace(POST, '')));
    const plain = body.filter((x) => /\p{L}{3,}/u.test(x) && !/\d/.test(x));
    const pick = withPost.at(-1) || plain.at(-1) || parts.at(-1);
    const city = cleanCity(pick.replace(POST, ' ').replace(/\d+/g, ' '));
    if (city) return city;
  }
  for (const l of L) {
    if (dateInLine(l)) continue;
    const m = /(?<![\d-])\d{4,5}\s+(\p{Lu}[\p{L}'’-]+(?:[ -]\p{Lu}[\p{L}'’-]+)?)/u.exec(l);
    if (m && !WEEKDAY_OR_MONTH.test(m[1])) return cleanCity(m[1]);
  }
  return '';
}

function findRoom(L) {
  const kind = /\b(single|double|twin|triple|quad(ruple)?|queen|king|superior|deluxe|standard|economy|comfort|classic|family|executive|junior|budget|basic|private|shared|entire)\b/i;
  const noun = /\b(room|suite|studio|apartment|dorm|dormitory|bed|loft|home|zimmer|oda|camera|chambre|habitación|soba)\b/i;
  for (const l of L) {
    const t = l.replace(/^\d+\s*[x×]\s*/i, '').trim();
    if (t.length > 60 || NOT_PROPERTY.test(t.replace(/room/i, ''))) continue;
    if (noun.test(t) && (kind.test(t) || /\bbed in\b|\d+-bed|dormitor/i.test(t))) return t;
  }
  return '';
}

function findGuests(text) {
  const m = /(\d{1,2})\s*(adults?|guests?|persons?|people|yetişkin|kişi|misafir|erwachsene|gäste|personen|odrasl\p{L}*|adulti|adultes|osebi?)/iu.exec(text);
  if (!m) return '';
  const n = +m[1];
  return `${n} guest${n === 1 ? '' : 's'}`;
}

const LABEL_GUEST = 'guest name|lead guest|main guest|booked by|guest|misafir adı|misafir|gast|ospite|client|huésped|gost|name';

function bookingColumns(L, today) {
  const h = L.findIndex((l, i) => CHECKIN_RE.test(l) && L.slice(i, i + 3).some((x) => CHECKOUT_RE.test(x)));
  if (h < 0) return null;
  const win = L.slice(h, h + 24);
  const days = [], months = [], ranges = [];
  const rangeRe = new RegExp(`^(${T})\\s*[-–]\\s*(${T})$`);
  for (const l of win) {
    if (/^\d{1,2}$/.test(l) && +l >= 1 && +l <= 31) days.push(+l);
    else if (/^\p{L}{3,}$/u.test(l) && monthFromWord(l)) months.push(monthFromWord(l));
    else if (rangeRe.test(l)) ranges.push(rangeRe.exec(l));
  }
  if (days.length < 2 || !months.length) return null;
  const next = (day, mo) => {
    let y = today.getFullYear();
    if (new Date(y, mo - 1, day) < new Date(y, today.getMonth(), today.getDate() - 1)) y++;
    return iso(y, mo, day);
  };
  const out = { checkin: next(days[0], months[0]), checkout: next(days[1], months[1] || months[0]) };
  if (out.checkout < out.checkin) out.checkout = iso(+out.checkout.slice(0, 4) + 1, +out.checkout.slice(5, 7), +out.checkout.slice(8, 10));
  if (ranges[0]) out.checkinTime = normTime(ranges[0][1]); // check-in from
  if (ranges[1]) out.checkoutTime = normTime(ranges[1][2]); // check-out until
  return out;
}

export function parseStay(lines, today = new Date(), rows = lines) {
  const L = lines.map((s) => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const R = rows.map((s) => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const text = L.join('\n');
  const f = { kind: 'stay' };

  // platform it was booked on (shown as "Booked via")
  for (const name of STAY_PLATFORMS) if (new RegExp(reEsc(name), 'i').test(text)) { f.platform = name; break; }

  // Booking.com layout: CHECK-IN | CHECK-OUT header, then day numbers, month names,
  // weekdays and "15:00 - 22:00" ranges stacked in columns underneath
  const col = bookingColumns(L, today);
  if (col) Object.assign(f, col);

  // dates: first two dates after the check-in label are check-in and check-out
  // (works for "Check-in: Fri 18 Dec" lines and for side-by-side columns)
  const win = windowAfter(L, CHECKIN_RE, 12);
  let dates = win.flatMap((l) => datesInLine(l, today));
  if (dates.length < 2) dates = L.filter((l) => !NOT_TRAVEL_DATE.test(l)).flatMap((l) => datesInLine(l, today));
  dates = [...new Set(dates)];
  if (dates[0] && !f.checkin) f.checkin = dates[0];
  if (dates[1] && !f.checkout) f.checkout = dates[1];
  if (f.checkin && f.checkout && f.checkout < f.checkin) [f.checkin, f.checkout] = [f.checkout, f.checkin];

  // times: "from 14:00" for check-in, "until 11:00" for check-out
  const FROM = /(from|after|ab|itibaren|dalle|od|desde|à partir|starting)/i;
  const UNTIL = /(until|before|by|bis|kadar|entro|do|hasta|jusqu)/i;
  const ciWin = windowAfter(R, CHECKIN_RE, 6).concat(win);
  const coWin = windowAfter(L, CHECKOUT_RE, 8);
  const ciTimes = ciWin.flatMap(timesIn);
  const coTimes = coWin.flatMap(timesIn);
  const before = (t, re) => re.test(t.line.slice(Math.max(0, t.i - 14), t.i));
  f.checkinTime ||= (ciTimes.find((t) => before(t, FROM)) || ciTimes.find((t) => !before(t, UNTIL)) || {}).t;
  f.checkoutTime ||= (coTimes.find((t) => before(t, UNTIL)) || coTimes.find((t) => !before(t, FROM) && t.t !== f.checkinTime) || {}).t;

  f.property = findProperty(L);
  f.city = findStayCity(L);
  f.room = findRoom(L);
  f.guests = findGuests(text);
  f.ref = labelValue(L, LABEL_REF, {
    same: /^#?\s*(\d[\d .]{4,22}\d|[A-Z0-9][A-Z0-9-]{4,24})(?![\w])/,
    ahead: 2,
    ok: (v) => /\d/.test(v) || /^[A-Z]{6}$/.test(v),
  });
  if (f.ref) f.ref = f.ref.replace(/\s/g, '');
  const guest = labelValue(L, LABEL_GUEST, { same: NAME_RE, ahead: 3, ok: (v) => !NOT_A_NAME.test(v) && !/(room|night|adult|check)/i.test(v) });
  if (guest) f.passenger = guest === guest.toLowerCase() || guest === guest.toUpperCase() ? titleCase(guest) : guest;

  return Object.fromEntries(Object.entries(f).filter(([, v]) => v));
}
