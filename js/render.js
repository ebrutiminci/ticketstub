// Turns ticket data into the HTML of one of the ticket styles.

export const STYLES = {
  keytag: {
    kinds: ['stay'],
    name: 'Key Tag',
    desc: 'Vintage hotel key fob, gold on burgundy',
    swatch: 'radial-gradient(circle at 50% 22%, #c9a24a 0 5px, transparent 6px), radial-gradient(ellipse at 40% 30%, #a3283a, #4a0c17)',
    story: { bg: ['#2a0c12', '#6e1323'], ink: '#e8c77a' },
  },
  luggage: {
    kinds: ['stay'],
    name: 'Luggage Label',
    desc: 'Old hotel sticker for your suitcase',
    swatch: 'radial-gradient(ellipse, #f2c14e 0 38%, #f1e3c2 39% 50%, #1d3557 51%)',
    story: { bg: ['#f1e3c2', '#c9b48a'], ink: '#1d3557' },
  },
  transfer: {
    kinds: ['travel'],
    name: 'Transfer',
    desc: 'Old city transit slip, AM blue / PM orange',
    swatch: 'linear-gradient(90deg, #ecdfc0 0 55%, #2f5aa8 55% 78%, #e0702a 78%)',
    story: { bg: ['#f1e6cc', '#cdb98c'], ink: '#1c1a17' },
  },
  holo: {
    kinds: ['travel', 'stay'],
    name: 'Holo',
    desc: 'Holographic boarding pass',
    swatch: 'conic-gradient(from 210deg, #ff5fd2, #fff27a, #7af0d0, #6fc8ff, #8a7bff, #ff5fd2)',
    story: { bg: ['#140b2e', '#3b1d6e'], ink: '#ffffff' },
  },
  scenic: {
    kinds: ['travel'],
    name: 'Scenic',
    desc: 'Landscape card, sky follows your departure time',
    swatch: 'linear-gradient(#7cc8ff 0 45%, #a8dba0 45% 70%, #3f8f63 70%)',
    story: { bg: ['#bfe6ff', '#fffdf7'], ink: '#1f2a36' },
  },
  station: {
    kinds: ['travel', 'stay'],
    name: 'Station',
    desc: 'Pastel ticket, clock shows your departure',
    swatch: 'radial-gradient(circle at 50% 45%, #fff 0 28%, #f2b3c3 30%)',
    story: { bg: ['#f8d3dc', '#e98fa8'], ink: '#5a1e3a' },
  },
  railroad: {
    kinds: ['travel'],
    name: 'Railroad',
    desc: 'Victorian ticket with an engraved locomotive',
    swatch: 'repeating-linear-gradient(45deg, #3b2a1a 0 1px, transparent 1px 4px), #efe4c8',
    story: { bg: ['#efe4c8', '#b99c6a'], ink: '#3b2a1a' },
  },
  deco: {
    kinds: ['travel', 'stay'],
    name: 'Deco',
    desc: 'Art deco navy and gold',
    swatch: 'radial-gradient(circle at 50% 100%, #d4af6a 0 30%, #0f1b2d 31% 40%, #d4af6a 41% 44%, #0f1b2d 45%)',
    story: { bg: ['#0a1320', '#1d3050'], ink: '#d4af6a' },
  },
  mono: {
    kinds: ['travel'],
    name: 'Mono Pass',
    desc: 'Bold black-and-white boarding pass',
    swatch: 'linear-gradient(#111 0 32%, #fbfbf8 32% 82%, #111 82%)',
    story: { bg: ['#fbfbf8', '#d9d9d2'], ink: '#111111' },
  },
  editorial: {
    kinds: ['travel', 'stay'],
    name: 'Editorial',
    desc: 'Poster-style pass, big city name',
    swatch: 'linear-gradient(135deg, #ef8fa0 0 34%, #f6efe6 34%)',
    story: { bg: ['#f6efe6', '#f4c3cc'], ink: '#111111' },
  },
  relic: {
    kinds: ['travel', 'stay'],
    name: 'Relic',
    desc: 'Very old, yellowed and worn',
    swatch: 'radial-gradient(circle at 70% 30%, rgba(120,70,20,.4) 0 3px, transparent 6px), radial-gradient(#ecd795, #c89a50)',
    story: { bg: ['#3b2a1a', '#7a5a35'], ink: '#f1dfb0' },
  },
  riso: {
    kinds: ['travel'],
    name: 'Riso',
    desc: 'Two-colour risograph print',
    swatch: 'radial-gradient(circle at 70% 35%, #ff48b0 0 30%, transparent 31%), linear-gradient(#f5f0e4 0 60%, #0078bf 60%)',
    story: { bg: ['#f5f0e4', '#ffd0ea'], ink: '#0078bf' },
  },
};

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const pad = (n) => String(n).padStart(2, '0');

export function cityCode(city) {
  const s = String(city || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase();
  return s ? s.slice(0, 3).padEnd(3, s.slice(-1)) : '···';
}

function dateParts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dow = DAYS[new Date(y, mo - 1, d).getDay()];
  return { y, mo, d, dow };
}

export function duration(a, b) {
  if (!a || !b) return '';
  const [h1, m1] = a.split(':').map(Number);
  const [h2, m2] = b.split(':').map(Number);
  if ([h1, m1, h2, m2].some(Number.isNaN)) return '';
  let t = h2 * 60 + m2 - (h1 * 60 + m1);
  if (t < 0) t += 1440;
  return { h: Math.floor(t / 60), m: t % 60 };
}

// Size class for long city names: s1 (short) … s4 (very long)
function sizeClass(...names) {
  const n = Math.max(...names.map((s) => String(s || '').length));
  return n > 18 ? 's4' : n > 13 ? 's3' : n > 9 ? 's2' : 's1';
}

export function viewModel(d) {
  const p = dateParts(d.date);
  const ci = dateParts(d.checkin);
  const co = dateParts(d.checkout);
  const nights = ci && co ? Math.round((Date.UTC(co.y, co.mo - 1, co.d) - Date.UTC(ci.y, ci.mo - 1, ci.d)) / 864e5) : 0;
  const short = (x) => (x ? `${pad(x.d)} ${MONTHS[x.mo - 1]}` : '— —');
  let range = '';
  if (ci && co) range = ci.mo === co.mo ? `${pad(ci.d)}–${pad(co.d)} ${MONTHS[co.mo - 1]}` : `${short(ci)} – ${short(co)}`;
  else if (ci) range = short(ci);
  const dur = duration(d.dep, d.arr);
  return {
    op: d.operator || '',
    from: d.from || 'Origin',
    to: d.to || 'Destination',
    fc: cityCode(d.from),
    tc: cityCode(d.to),
    dateLong: p ? `${pad(p.d)} ${MONTHS[p.mo - 1]} ${p.y}` : '— — —',
    dateShort: p ? `${pad(p.d)} ${MONTHS[p.mo - 1]}` : '— —',
    dateDot: p ? `${p.y}.${pad(p.mo)}.${pad(p.d)}` : '----.--.--',
    dateMD: p ? `${pad(p.mo)}.${pad(p.d)}` : '--.--',
    dateDash: p ? `${pad(p.d)}-${pad(p.mo)}-${p.y}` : '--------',
    dow: p ? p.dow : '',
    day: p ? pad(p.d) : '--',
    mon: p ? MONTHS[p.mo - 1] : '---',
    year: p ? String(p.y) : '',
    dep: d.dep || '--:--',
    arr: d.arr || '--:--',
    durText: dur ? `${dur.h}H ${pad(dur.m)}M` : '',
    durClock: dur ? `${pad(dur.h)}:${pad(dur.m)}` : '--:--',
    seat: d.seat || 'FREE',
    ref: d.ref || '—',
    pax: d.passenger || '',
    serial: d.serial || '000000',
    // stays
    kind: d.kind || 'travel',
    property: d.property || '',
    platform: d.platform || '',
    city: d.city || '',
    cc: cityCode(d.city || d.property),
    inShort: short(ci),
    outShort: short(co),
    inDay: ci ? pad(ci.d) : '--',
    inMon: ci ? MONTHS[ci.mo - 1] : '---',
    inDow: ci ? ci.dow : '',
    inYear: ci ? String(ci.y) : '',
    range: range || '— —',
    inTime: d.checkinTime || '--:--',
    outTime: d.checkoutTime || '--:--',
    nights,
    nightsText: nights > 0 ? `${nights} night${nights > 1 ? 's' : ''}` : '',
    room: d.room || '',
    roomNo: d.roomNo || '',
    guests: d.guests || '',
    guestsN: (/\d+/.exec(d.guests || '') || [''])[0],
  };
}

function barcode(bc, souvenirHtml) {
  if (!bc) return `<div class="souvenir">${souvenirHtml}</div>`;
  const wide = bc.ratio > 1.6 ? ' wide' : '';
  return `<div class="bc${wide}"><img src="${bc.url}" alt="Ticket barcode"></div>`;
}

/* ---------------- templates ---------------- */

function transfer(v, bc, raw) {
  const h = raw.dep ? parseInt(raw.dep, 10) : NaN;
  const pm = h >= 12;
  const acc = Number.isNaN(h) ? '#2f5aa8' : pm ? '#e0702a' : '#2f5aa8';
  const band = Number.isNaN(h) ? 'ANY TIME' : pm ? 'PM ONLY' : 'AM ONLY';
  const W = 380, H = 780;
  // torn top edge (zigzag) — ticket was torn off a pad
  const zz = [];
  for (let x = 0; x <= W; x += 10) zz.push(`${x}px ${x % 20 ? 0 : 7}px`);
  const clip = `polygon(${zz.join(',')}, ${W}px ${H}px, 0 ${H}px)`;
  // punched hole over the departure hour
  let mask = '';
  if (!Number.isNaN(h)) {
    const hr = ((h + 11) % 12) + 1;
    const cx = 34 + (hr - 1) * 26 + 13 - (hr - 1); // cells overlap by 1px
    const cy = H - 54 - 12;
    mask = `radial-gradient(circle at ${cx}px ${cy}px, #0000 8px, #000 8.5px)`;
  }
  const hours = Array.from({ length: 12 }, (_, i) => `<span>${i + 1}</span>`).join('');
  return `
  <div class="ticket t-transfer ${sizeClass(v.from + ' to ' + v.to)}" style="--acc:${acc};clip-path:${clip}${mask ? `;-webkit-mask:${mask};mask:${mask}` : ''}">
    <div class="tr-serial">${esc(v.serial)}</div>
    <div class="tr-top"><span>${esc(v.fc)}-${esc(v.tc)} ${esc(v.serial.slice(0, 3))}</span><span class="ellip">${esc(v.op || 'Transfer')}</span></div>
    <div class="tr-head">
      <small>One-way ride · transfer</small>
      <div class="tr-route ellip">${esc(v.from)} – ${esc(v.to)}</div>
      <small class="ellip">Good until ${esc(v.arr)} · date shown</small>
    </div>
    <div class="tr-date"><span class="tr-mon">${esc(v.mon)}.</span><span class="tr-day">${esc(v.day)}</span><span class="tr-yr">${esc(v.year)}<br>${esc(v.dow)}</span></div>
    <div class="tr-mid">
      <div class="tr-fine">
        DEP <b>${esc(v.dep)}</b> · ARR <b>${esc(v.arr)}</b><br>
        SEAT <b>${esc(v.seat)}</b><br>
        REF <b>${esc(v.ref)}</b>
        <p>Issued subject to the tariff. Hold until end of trip and show on request.</p>
      </div>
      ${barcode(bc, 'Souvenir<small>not valid for travel</small>')}
    </div>
    <div class="tr-big"><span>${esc(v.day)}</span></div>
    <div class="tr-hours">${hours}</div>
    <div class="tr-band">${band}</div>
  </div>`;
}

function holo(v, bc) {
  return `
  <div class="ticket t-holo">
    <div class="ho-top"><span class="ho-tag">${esc(v.fc)}·${esc(v.tc)}</span><span class="ho-op ellip">${esc(v.op)}</span></div>
    <div class="ho-kicker">BOARDING PASS*</div>
    <div class="ho-codes"><span>${esc(v.fc)}</span><span>${esc(v.tc)}</span></div>
    <div class="ho-cities ellip">${esc(v.from)} → ${esc(v.to)}</div>
    <div class="ho-grid">
      <div><small>DATE</small><b>${esc(v.dateShort)}</b></div>
      <div><small>DEP</small><b>${esc(v.dep)}</b></div>
      <div><small>ARR</small><b>${esc(v.arr)}</b></div>
      <div><small>SEAT</small><b>${esc(v.seat)}</b></div>
    </div>
    <div class="ho-perf"></div>
    <div class="ho-bottom">
      ${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}
      <div class="ho-ref">REF<b>${esc(v.ref)}</b>${v.pax ? `PASSENGER<b>${esc(v.pax)}</b>` : ''}Nº<b>${esc(v.serial)}</b></div>
    </div>
  </div>`;
}


/* ---------- Scenic ---------- */

const PERIODS = {
  dawn: { label: 'DAWN', sky: ['#ffb88c', '#ffe9d6'], sun: '#ff7a45', sunAt: [300, 214, 34], hills: ['#f6a68a', '#d98a7a', '#8c6a7d'], road: '#fff3e6' },
  day: { label: 'DAYTIME', sky: ['#7cc8ff', '#e3f5ff'], sun: '#ffd84d', sunAt: [292, 82, 30], hills: ['#a8dba0', '#6fbf7a', '#3f8f63'], road: '#f4f0e0' },
  dusk: { label: 'DUSK', sky: ['#6d4ea8', '#ff8a65'], sun: '#ffb24d', sunAt: [110, 236, 48], hills: ['#c76a8a', '#8e4f86', '#4a2f6b'], road: '#f6c9a8' },
  night: { label: 'NIGHT', sky: ['#0d1838', '#2c3f78'], sun: '#fff4cf', sunAt: [290, 84, 22], hills: ['#2a3f78', '#1c2c5a', '#0f1a3a'], road: '#3a4f88' },
};

function periodOf(dep) {
  const h = dep ? parseInt(dep, 10) : NaN;
  if (Number.isNaN(h)) return 'day';
  if (h >= 21 || h < 5) return 'night';
  if (h < 8) return 'dawn';
  if (h < 17) return 'day';
  return 'dusk';
}

const STARS = [[30, 40], [72, 22], [118, 58], [160, 30], [205, 70], [240, 26], [330, 40], [352, 120], [60, 110], [180, 120], [250, 140], [20, 170], [140, 160], [320, 170]];

function sceneSvg(key, id) {
  const p = PERIODS[key];
  const [sx, sy, sr] = p.sunAt;
  const sky = `<defs><linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient></defs>
    <rect width="380" height="340" fill="url(#sky${id})"/>`;
  let extras = '';
  if (key === 'night') {
    extras += STARS.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}" fill="#fff" opacity="${i % 2 ? .6 : .95}"/>`).join('');
    extras += `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="${p.sun}"/><circle cx="${sx + 9}" cy="${sy - 6}" r="${sr}" fill="${p.sky[0]}"/>`;
  } else {
    extras += `<circle cx="${sx}" cy="${sy}" r="${sr + 14}" fill="${p.sun}" opacity=".25"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="${p.sun}"/>`;
  }
  if (key === 'day') {
    extras += `<g fill="#fff" opacity=".9"><ellipse cx="90" cy="70" rx="34" ry="12"/><ellipse cx="112" cy="62" rx="22" ry="14"/><ellipse cx="200" cy="112" rx="26" ry="9"/><ellipse cx="216" cy="106" rx="16" ry="10"/></g>`;
  }
  if (key === 'dawn' || key === 'day') {
    extras += `<g fill="none" stroke="#3b3b4f" stroke-width="2" stroke-linecap="round" opacity=".55"><path d="M60 140 q6 -6 12 0 q6 -6 12 0"/><path d="M96 124 q5 -5 10 0 q5 -5 10 0"/></g>`;
  }
  const [h1, h2, h3] = p.hills;
  return `<svg viewBox="0 0 380 340" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    ${sky}${extras}
    <path d="M0 232 C 70 192, 140 202, 200 217 S 320 190, 380 206 L380 340 L0 340Z" fill="${h1}"/>
    <path d="M0 266 C 80 240, 170 250, 230 270 S 330 246, 380 256 L380 340 L0 340Z" fill="${h2}"/>
    <path d="M178 340 C 186 312, 236 300, 218 282 C 206 270, 186 264, 193 252 L198 252 C 194 264, 216 268, 226 280 C 246 302, 210 314, 222 340 Z" fill="${p.road}" opacity=".9"/>
    <path d="M0 302 C 90 282, 200 302, 260 312 S 350 296, 380 302 L380 340 L0 340Z" fill="${h3}"/>
  </svg>`;
}

function scenic(v, bc, raw) {
  const key = periodOf(raw.dep);
  return `
  <div class="ticket t-scenic ${sizeClass(v.from + ' > ' + v.to)}">
    <div class="sc-art">
      ${sceneSvg(key, `${key}-${v.serial}-${Math.random().toString(36).slice(2, 7)}`)}
      <div class="sc-badge"><small>${esc(v.mon)}</small><b>${esc(v.day)}</b></div>
      <div class="sc-period">${PERIODS[key].label} · ${esc(v.dep)}</div>
    </div>
    <div class="sc-body">
      <div class="sc-op ellip">${esc(v.op || 'Ticket')} · ${esc(v.dow)} ${esc(v.year)}</div>
      <div class="sc-route">${esc(v.from)}<i>→</i>${esc(v.to)}</div>
      <div class="sc-row">
        <div class="sc-grid">
          <div><small>DEPARTS</small><b>${esc(v.dep)}</b></div>
          <div><small>ARRIVES</small><b>${esc(v.arr)}</b></div>
          <div><small>SEAT</small><b>${esc(v.seat)}</b></div>
          <div><small>REF</small><b>${esc(v.ref)}</b></div>
        </div>
        ${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}
      </div>
    </div>
  </div>`;
}

/* ---------- Station ---------- */

function stationSvg(dep) {
  const ink = '#5a1e3a';
  const win = '#e58aa3';
  let hands = '';
  const t = /^(\d{1,2}):(\d{2})$/.exec(dep || '');
  if (t) {
    const h = +t[1] % 12, m = +t[2];
    const ha = ((h + m / 60) * 30 * Math.PI) / 180;
    const ma = (m * 6 * Math.PI) / 180;
    const cx = 150, cy = 74;
    hands = `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.sin(ha) * 11).toFixed(1)}" y2="${(cy - Math.cos(ha) * 11).toFixed(1)}" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="${cx}" y1="${cy}" x2="${(cx + Math.sin(ma) * 16).toFixed(1)}" y2="${(cy - Math.cos(ma) * 16).toFixed(1)}" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    return `<line x1="${(150 + Math.sin(a) * 17).toFixed(1)}" y1="${(74 - Math.cos(a) * 17).toFixed(1)}" x2="${(150 + Math.sin(a) * 20).toFixed(1)}" y2="${(74 - Math.cos(a) * 20).toFixed(1)}" stroke="${ink}" stroke-width="${i % 3 ? 1 : 2}"/>`;
  }).join('');
  const arch = (x, y, w, h) => `<path d="M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z" fill="${win}"/>`;
  const wins = [];
  for (const x of [42, 66, 90, 194, 218, 242]) {
    wins.push(arch(x, 132, 16, 30));
    wins.push(arch(x, 180, 16, 30));
  }
  return `<svg viewBox="0 0 300 238" xmlns="http://www.w3.org/2000/svg">
    <g fill="#fffaf5">
      <rect x="28" y="112" width="244" height="118" rx="2"/>
      <polygon points="22,114 150,90 278,114"/>
      <rect x="116" y="42" width="68" height="188"/>
      <polygon points="112,44 150,12 188,44"/>
      <rect x="104" y="226" width="92" height="6"/>
      <rect x="96" y="232" width="108" height="6"/>
    </g>
    <line x1="150" y1="12" x2="150" y2="0" stroke="${ink}" stroke-width="1.5"/>
    <polygon points="150,0 164,4 150,8" fill="${win}"/>
    <rect x="28" y="120" width="244" height="4" fill="${ink}" opacity=".18"/>
    <rect x="116" y="104" width="68" height="4" fill="${ink}" opacity=".18"/>
    ${wins.join('')}
    ${arch(134, 168, 32, 58)}
    <circle cx="150" cy="74" r="23" fill="#fff" stroke="${ink}" stroke-width="2"/>
    ${ticks}${hands}
    <circle cx="150" cy="74" r="2" fill="${ink}"/>
  </svg>`;
}

function station(v, bc, raw) {
  return `
  <div class="ticket t-station ${sizeClass(v.to)}">
    <div class="st-kicker">GRAND DEPARTURE</div>
    <div class="st-title ellip">${esc(v.to)}</div>
    <div class="st-from ellip">from ${esc(v.from)} · ${esc(v.op || 'one way')}</div>
    <div class="st-art">${stationSvg(raw.dep)}</div>
    <div class="st-info">
      <div><small>DATE</small><b>${esc(v.dateShort)}</b></div>
      <div><small>DEPART</small><b>${esc(v.dep)}</b></div>
      <div><small>ARRIVE</small><b>${esc(v.arr)}</b></div>
      <div><small>SEAT</small><b>${esc(v.seat)}</b></div>
    </div>
    <div class="st-bottom">
      ${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}
      <div class="st-fine">Booking ref<b>${esc(v.ref)}</b>${v.pax ? `Passenger<b>${esc(v.pax)}</b>` : ''}Ticket Nº<b>${esc(v.serial)}</b></div>
    </div>
  </div>`;
}

/* ---------- Riso ---------- */

function riso(v, bc) {
  const codes = `<span>${esc(v.fc)}</span><span>${esc(v.tc)}</span>`;
  return `
  <div class="ticket t-riso ${sizeClass(v.from + ' → ' + v.to)}">
    <div class="ri-sun"></div>
    <div class="ri-stripe"></div>
    <div class="ri-top"><span class="ellip">${esc(v.op || 'One way')}</span><span>${esc(v.dateShort)} ${esc(v.year)}</span></div>
    <div class="ri-codes">${codes}<div class="ri-ghost">${codes}</div></div>
    <div class="ri-route">${esc(v.from)} → ${esc(v.to)}</div>
    <div class="ri-grid">
      <div><small>DEP</small><b>${esc(v.dep)}</b></div>
      <div><small>ARR</small><b>${esc(v.arr)}</b></div>
      <div><small>SEAT</small><b>${esc(v.seat)}</b></div>
      <div><small>DAY</small><b>${esc(v.dow)}</b></div>
    </div>
    <div class="ri-cut"></div>
    <div class="ri-bottom">
      ${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}
      <div class="ri-ref">REF<b>${esc(v.ref)}</b>${v.pax ? `RIDER<b>${esc(v.pax)}</b>` : ''}Nº<b>${esc(v.serial)}</b></div>
    </div>
  </div>`;
}

/* ---------- Relic ---------- */

// small seeded PRNG so a ticket's torn edges stay the same between renders
function rng(seed) {
  let a = [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ragged outline with a bite torn out of the top-right corner
function raggedEdge(W, H, seed) {
  const r = rng(seed);
  const j = (n) => (r() * n).toFixed(1);
  const pts = [];
  for (let x = 0; x < W - 74; x += 12) pts.push(`${x}px ${j(4)}px`);
  pts.push(`${W - 70}px ${j(3)}px`, `${W - 58}px 9px`, `${W - 50}px 6px`, `${W - 40}px 19px`, `${W - 31}px 17px`, `${W - 22}px 31px`, `${W - 12}px 36px`, `${W - 7}px 50px`, `${W}px 58px`);
  for (let y = 70; y < H; y += 12) pts.push(`${(W - r() * 4).toFixed(1)}px ${y}px`);
  for (let x = W; x > 0; x -= 12) pts.push(`${x}px ${(H - r() * 4).toFixed(1)}px`);
  for (let y = H; y > 0; y -= 12) pts.push(`${j(4)}px ${y}px`);
  return `polygon(${pts.join(',')})`;
}

function relic(v, bc) {
  const W = 720, H = 360;
  const clip = raggedEdge(W, H, v.serial);
  const hole = 'radial-gradient(circle at 34px 300px, #0000 7px, #000 7.5px)'; // ticket collector's punch
  const date = v.day !== '--' ? `${v.day} ${v.mon}` : '— —';
  return `
  <div class="ticket t-relic ${sizeClass(v.from, v.to)}" style="clip-path:${clip};-webkit-mask:${hole};mask:${hole}">
    <div class="re-frame"></div>
    <div class="re-serial">Nº ${esc(v.serial)}</div>
    <div class="re-main">
      <div class="re-kicker">Single journey · Third class</div>
      <div class="re-issued ellip">Issued by ${esc(v.op || 'the Company')}</div>
      <div class="re-city ellip">${esc(v.from)}</div>
      <div class="re-to">to</div>
      <div class="re-city ellip">${esc(v.to)}</div>
      <div class="re-details">Departs ${esc(v.dep)} · Arrives ${esc(v.arr)} · Seat ${esc(v.seat)}</div>
      <div class="re-fine">Available on day of issue only. Not transferable.</div>
    </div>
    <div class="re-side">
      <div class="re-stamp"><b>${esc(date)}</b><span>${esc(v.year)} · ${esc(v.fc)}</span></div>
      <div class="re-label${bc ? '' : ' none'}">${barcode(bc, 'Souvenir<small>not valid for travel</small>')}</div>
    </div>
    <div class="re-fade"></div>
    <div class="re-age"></div>
  </div>`;
}

/* =========================================================
   Stay templates
   ========================================================= */

const KEEPSAKE = 'KEEPSAKE<small>not a booking voucher</small>';

function keytag(v, bc) {
  const name = v.property || (v.city ? `Hotel ${v.city}` : 'Grand Hotel');
  const no = v.roomNo || v.serial.slice(-3);
  return `
  <div class="ticket t-keytag ${sizeClass(name)}">
    <div class="kt-tag">
      <div class="kt-hotel">${esc(name)}</div>
      <div class="kt-city ellip">${esc(v.city || v.platform)}</div>
      <div class="kt-no"><small>Nº</small>${esc(no)}</div>
      <div class="kt-dates">${esc(v.range)} ${esc(v.inYear)}</div>
      <div class="kt-meta">${esc([v.nightsText, v.guests].filter(Boolean).join(' · '))}</div>
      <div class="kt-bottom">
        ${bc ? `<div class="kt-bc">${barcode(bc, '')}</div>` : ''}
        <div class="kt-fine">If found, please drop in any letterbox.<br>Postage guaranteed.</div>
      </div>
    </div>
    <div class="kt-ring"></div>
  </div>`;
}

function luggage(v, bc) {
  const id = `lb${Math.random().toString(36).slice(2, 8)}`;
  const name = (v.property || (v.city ? `Hotel ${v.city}` : 'Grand Hotel')).toUpperCase();
  const city = (v.city || v.platform || '').toUpperCase();
  const fs = name.length > 22 ? 21 : name.length > 14 ? 26 : 33;
  const rays = Array.from({ length: 28 }, (_, i) => {
    const a1 = (i / 28) * Math.PI * 2, a2 = ((i + 0.5) / 28) * Math.PI * 2;
    return `<polygon points="280,200 ${280 + Math.cos(a1) * 300},${200 + Math.sin(a1) * 300} ${280 + Math.cos(a2) * 300},${200 + Math.sin(a2) * 300}"/>`;
  }).join('');
  return `
  <div class="ticket t-luggage">
    <svg viewBox="0 0 560 400" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <path id="${id}t" d="M 58 200 A 222 150 0 0 1 502 200"/>
        <path id="${id}b" d="M 38 200 A 242 170 0 0 0 522 200"/>
        <clipPath id="${id}c"><ellipse cx="280" cy="200" rx="190" ry="128"/></clipPath>
      </defs>
      <ellipse cx="280" cy="200" rx="272" ry="192" fill="#1d3557"/>
      <ellipse cx="280" cy="200" rx="262" ry="182" fill="none" stroke="#f1e3c2" stroke-width="2"/>
      <ellipse cx="280" cy="200" rx="198" ry="136" fill="#f1e3c2"/>
      <g clip-path="url(#${id}c)">
        <rect width="560" height="400" fill="#e9a23b"/>
        <g fill="#f2c14e">${rays}</g>
        <path d="M90 270 C 170 236, 230 250, 300 262 S 420 238, 480 252 L480 340 L90 340Z" fill="#c1121f" opacity=".9"/>
        <path d="M90 300 C 180 278, 260 290, 330 300 S 430 286, 480 292 L480 340 L90 340Z" fill="#1d3557" opacity=".85"/>
      </g>
      <ellipse cx="280" cy="200" rx="190" ry="128" fill="none" stroke="#1d3557" stroke-width="3"/>
      <text font-family="DM Serif Display, serif" font-size="${fs}" fill="#f1e3c2" letter-spacing="3"><textPath href="#${id}t" startOffset="50%" text-anchor="middle">${esc(name)}</textPath></text>
      <text font-family="Space Grotesk, sans-serif" font-weight="700" font-size="18" fill="#f1e3c2" letter-spacing="7"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${esc(city)}</textPath></text>
      <text x="34" y="207" font-size="20" fill="#f2c14e" text-anchor="middle">★</text>
      <text x="526" y="207" font-size="20" fill="#f2c14e" text-anchor="middle">★</text>
      <text x="280" y="150" text-anchor="middle" font-family="DM Serif Display, serif" font-size="40" fill="#1d3557">${esc(v.nightsText || 'Welcome')}</text>
      <polygon points="118,176 442,176 428,200 442,224 118,224 132,200" fill="#c1121f"/>
      <polygon points="118,176 132,200 118,224 104,224 116,200 104,176" fill="#8a0c16"/>
      <polygon points="442,176 428,200 442,224 456,224 444,200 456,176" fill="#8a0c16"/>
      <text x="280" y="209" text-anchor="middle" font-family="Bebas Neue, sans-serif" font-size="28" letter-spacing="3" fill="#f1e3c2">${esc(v.range)} ${esc(v.inYear)}</text>
      <text x="280" y="250" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="13" letter-spacing="2.5" fill="#1d3557">${esc((v.room || 'Room with a view').toUpperCase())}</text>
    </svg>
    <div class="lb-wear"></div>
    ${bc ? `<div class="lb-tag"><span>CLAIM CHECK</span>${barcode(bc, '')}<b>${esc(v.ref)}</b></div>` : ''}
  </div>`;
}

function stationStay(v, bc, raw) {
  const title = v.property || v.city || 'Your stay';
  return `
  <div class="ticket t-station ${sizeClass(title)}">
    <div class="st-kicker">YOUR STAY AT</div>
    <div class="st-title ellip">${esc(title)}</div>
    <div class="st-from ellip">${esc([v.property ? v.city : '', v.nightsText].filter(Boolean).join(' · ') || 'welcome')}</div>
    <div class="st-art">${stationSvg(raw.checkinTime)}</div>
    <div class="st-info">
      <div><small>CHECK-IN</small><b>${esc(v.inShort)}</b></div>
      <div><small>FROM</small><b>${esc(v.inTime)}</b></div>
      <div><small>CHECK-OUT</small><b>${esc(v.outShort)}</b></div>
      <div><small>GUESTS</small><b>${esc(v.guestsN || '—')}</b></div>
    </div>
    <div class="st-bottom">
      ${barcode(bc, KEEPSAKE)}
      <div class="st-fine">Booking ref<b>${esc(v.ref)}</b>${v.pax ? `Guest<b>${esc(v.pax)}</b>` : ''}${v.room ? `Room<b>${esc(v.room)}</b>` : `Nº<b>${esc(v.serial)}</b>`}</div>
    </div>
  </div>`;
}

function holoStay(v, bc) {
  const nightsCode = v.nights ? `${v.nights}N` : 'STAY';
  return `
  <div class="ticket t-holo">
    <div class="ho-top"><span class="ho-tag">${esc(v.cc)}·${esc(nightsCode)}</span><span class="ho-op ellip">${esc(v.platform)}</span></div>
    <div class="ho-kicker">ROOM PASS*</div>
    <div class="ho-codes"><span>${esc(v.cc)}</span><span>${esc(nightsCode)}</span></div>
    <div class="ho-cities ellip">${esc(v.property || v.city)}</div>
    <div class="ho-grid">
      <div><small>IN</small><b>${esc(v.inShort)}</b></div>
      <div><small>OUT</small><b>${esc(v.outShort)}</b></div>
      <div><small>FROM</small><b>${esc(v.inTime)}</b></div>
      <div><small>${v.roomNo ? 'ROOM' : 'GUESTS'}</small><b>${esc(v.roomNo || v.guestsN || '—')}</b></div>
    </div>
    <div class="ho-perf"></div>
    <div class="ho-bottom">
      ${barcode(bc, KEEPSAKE)}
      <div class="ho-ref">REF<b>${esc(v.ref)}</b>${v.pax ? `GUEST<b>${esc(v.pax)}</b>` : ''}Nº<b>${esc(v.serial)}</b></div>
    </div>
  </div>`;
}

function relicStay(v, bc) {
  const W = 720, H = 360;
  const clip = raggedEdge(W, H, v.serial);
  const hole = 'radial-gradient(circle at 34px 300px, #0000 7px, #000 7.5px)';
  const top = v.property || 'The Grand Hotel';
  return `
  <div class="ticket t-relic ${sizeClass(top, v.city)}" style="clip-path:${clip};-webkit-mask:${hole};mask:${hole}">
    <div class="re-frame"></div>
    <div class="re-serial">Nº ${esc(v.serial)}</div>
    <div class="re-main">
      <div class="re-kicker">Hotel voucher · One room</div>
      <div class="re-issued ellip">${v.platform ? `Booked via ${esc(v.platform)}` : 'Issued at the front desk'}</div>
      <div class="re-city ellip">${esc(top)}</div>
      <div class="re-to">in</div>
      <div class="re-city ellip">${esc(v.city || '—')}</div>
      <div class="re-details">Arrives ${esc(v.inShort)} · Departs ${esc(v.outShort)}${v.nights ? ` · ${v.nights} nights` : ''}</div>
      <div class="re-fine">Guests are kindly requested to return their keys at the desk.</div>
    </div>
    <div class="re-side">
      <div class="re-stamp"><b>${esc(v.inShort)}</b><span>${esc(v.inYear)} · ${esc(v.cc)}</span></div>
      <div class="re-label${bc ? '' : ' none'}">${barcode(bc, 'Keepsake<small>not a booking voucher</small>')}</div>
    </div>
    <div class="re-fade"></div>
    <div class="re-age"></div>
  </div>`;
}

/* =========================================================
   Pinterest round 2: Railroad, Deco, Mono Pass, Editorial
   ========================================================= */

const FLIGHT = /\b(ryanair|easyjet|wizz air|pegasus|ajet|sunexpress|lufthansa|swiss|klm|vueling|transavia|lot|\w+ airlines|\w+ airways|air \w+)\b/i;
const RAIL = /(bahn|öbb|sbb|sncf|tgv|ouigo|trenitalia|frecciarossa|italo|renfe|iryo|železnice|hžpp|pkp|české dráhy|máv|thalys|eurostar|nightjet|flixtrain|regiojet|train|rail)/i;
const modeOf = (op) => (FLIGHT.test(op || '') ? 'plane' : RAIL.test(op || '') ? 'train' : 'bus');

function icon(mode, color = 'currentColor') {
  if (mode === 'plane')
    return `<svg viewBox="0 0 48 48" fill="${color}"><path d="M44 27v-4L27 13V5.5a3 3 0 0 0-6 0V13L4 23v4l17-5v10l-5 3.5V38l8-2 8 2v-2.5L27 32V22z"/></svg>`;
  if (mode === 'train')
    return `<svg viewBox="0 0 48 48" fill="${color}"><path d="M24 4c-9 0-14 1.5-14 8v20a6 6 0 0 0 6 6l-4 4v2h4l5-6h6l5 6h4v-2l-4-4a6 6 0 0 0 6-6V12c0-6.5-5-8-14-8zm-10 8h20v10H14zm3 22a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm14 0a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>`;
  return `<svg viewBox="0 0 48 48" fill="${color}"><path d="M10 6h28a4 4 0 0 1 4 4v26a3 3 0 0 1-3 3h-1v3a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-3H16v3a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-3H9a3 3 0 0 1-3-3V10a4 4 0 0 1 4-4zm1 6v12h26V12zm3 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm20 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>`;
}

// engraving-style steam locomotive
function locomotiveSvg(id) {
  const ink = '#3b2a1a';
  const wheel = (cx, cy, r) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ink}" stroke-width="2.5"/>` +
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * r).toFixed(1)}" y2="${(cy + Math.sin(a) * r).toFixed(1)}" stroke="${ink}" stroke-width="1.2"/>`;
    }).join('') +
    `<circle cx="${cx}" cy="${cy}" r="3" fill="${ink}"/>`;
  return `<svg viewBox="0 0 340 160" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="h${id}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="${ink}" stroke-width="1.1"/></pattern></defs>
    <g fill="none" stroke="${ink}" stroke-width="1.4" opacity=".75">
      <circle cx="112" cy="26" r="10"/><circle cx="96" cy="16" r="13"/><circle cx="74" cy="12" r="16"/><circle cx="48" cy="14" r="18"/><circle cx="22" cy="20" r="14"/>
    </g>
    <line x1="0" y1="146" x2="340" y2="146" stroke="${ink}" stroke-width="2"/>
    <line x1="0" y1="152" x2="340" y2="152" stroke="${ink}" stroke-width="1" stroke-dasharray="10 6"/>
    <rect x="96" y="70" width="140" height="44" rx="20" fill="url(#h${id})" stroke="${ink}" stroke-width="2.5"/>
    <rect x="118" y="38" width="16" height="34" fill="${ink}"/><rect x="112" y="32" width="28" height="8" fill="${ink}"/>
    <path d="M160 70 q10 -18 20 0" fill="url(#h${id})" stroke="${ink}" stroke-width="2"/>
    <rect x="236" y="50" width="56" height="64" fill="url(#h${id})" stroke="${ink}" stroke-width="2.5"/>
    <rect x="230" y="44" width="68" height="8" fill="${ink}"/>
    <rect x="248" y="60" width="32" height="22" fill="#efe4c8" stroke="${ink}" stroke-width="2"/>
    <rect x="86" y="108" width="214" height="10" fill="${ink}"/>
    <path d="M96 118 L66 140 L96 140 Z" fill="url(#h${id})" stroke="${ink}" stroke-width="2"/>
    <rect x="300" y="88" width="34" height="30" fill="url(#h${id})" stroke="${ink}" stroke-width="2"/>
    ${wheel(132, 128, 18)}${wheel(176, 128, 18)}${wheel(220, 128, 18)}${wheel(272, 134, 11)}
    <line x1="132" y1="128" x2="220" y2="128" stroke="${ink}" stroke-width="4"/>
    <circle cx="96" cy="88" r="7" fill="#efe4c8" stroke="${ink}" stroke-width="2.5"/>
  </svg>`;
}

function railroad(v, bc) {
  return `
  <div class="ticket t-railroad ${sizeClass(v.from, v.to)}">
    <div class="rr-frame"><i class="c1">✺</i><i class="c2">✺</i><i class="c3">✺</i><i class="c4">✺</i></div>
    <div class="rr-kicker">Good for one passage</div>
    <div class="rr-company ellip">${esc(v.op || 'Grand Trunk')} &amp; Co.</div>
    <div class="rr-art">${locomotiveSvg(v.serial + Math.random().toString(36).slice(2, 6))}</div>
    <div class="rr-title">TICKET</div>
    <div class="rr-route">
      <div><span>From</span><b class="ellip">${esc(v.from)}</b></div>
      <div><span>To</span><b class="ellip">${esc(v.to)}</b></div>
    </div>
    <div class="rr-grid">
      <div><small>Date</small><b>${esc(v.dateShort)}</b></div>
      <div><small>Departs</small><b>${esc(v.dep)}</b></div>
      <div><small>Arrives</small><b>${esc(v.arr)}</b></div>
      <div><small>Seat</small><b>${esc(v.seat)}</b></div>
    </div>
    <div class="rr-band">First class · Admit one</div>
    <div class="rr-bottom">
      <div class="rr-serial">Nº ${esc(v.serial)}<br><small>${esc(v.ref)}</small></div>
      ${barcode(bc, 'Souvenir<small>not valid for travel</small>')}
    </div>
  </div>`;
}

const DECO_FAN = `<svg viewBox="0 0 300 120" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#d4af6a">
  ${[110, 90, 70, 50].map((r, i) => `<path d="M${150 - r} 120 A${r} ${r} 0 0 1 ${150 + r} 120" stroke-width="${i === 0 ? 2.5 : 1.5}"/>`).join('')}
  ${Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI - (i * Math.PI) / 12;
    return `<line x1="${(150 + Math.cos(a) * 30).toFixed(1)}" y1="${(120 - Math.sin(a) * 30).toFixed(1)}" x2="${(150 + Math.cos(a) * 110).toFixed(1)}" y2="${(120 - Math.sin(a) * 110).toFixed(1)}" stroke-width="1"/>`;
  }).join('')}
  <path d="M120 120 A30 30 0 0 1 180 120 Z" fill="#d4af6a"/>
</svg>`;

function deco(v, bc) {
  const stay = v.kind === 'stay';
  const top = stay ? v.property || v.city || 'Grand Hotel' : v.from;
  const bottom = stay ? (v.property ? v.city : '') : v.to;
  const rows = stay
    ? [['Check-in', v.inShort], ['From', v.inTime], ['Check-out', v.outShort], [v.roomNo ? 'Room' : 'Nights', v.roomNo || v.nights || '—']]
    : [['Date', v.dateShort], ['Departs', v.dep], ['Arrives', v.arr], ['Seat', v.seat]];
  return `
  <div class="ticket t-deco ${sizeClass(top, bottom)}">
    <div class="dc-frame"></div>
    <div class="dc-fan">${DECO_FAN}</div>
    <div class="dc-kicker ellip">${esc(stay ? v.platform || 'Hotel reservation' : v.op || 'Grand express')}</div>
    <div class="dc-title">${stay ? 'Hotel' : 'Express'}</div>
    <div class="dc-names">
      <div class="ellip">${esc(top)}</div>
      ${bottom ? `<span>${stay ? 'in' : 'to'}</span><div class="ellip">${esc(bottom)}</div>` : ''}
    </div>
    <div class="dc-grid">${rows.map(([k, val]) => `<div><small>${k}</small><b>${esc(val)}</b></div>`).join('')}</div>
    <div class="dc-bottom">
      ${barcode(bc, stay ? KEEPSAKE : 'SOUVENIR<small>not valid for travel</small>')}
      <div class="dc-ref">Ref<b>${esc(v.ref)}</b>${v.pax ? `${stay ? 'Guest' : 'Passenger'}<b>${esc(v.pax)}</b>` : ''}Nº<b>${esc(v.serial)}</b></div>
    </div>
  </div>`;
}

function mono(v, bc) {
  const mode = modeOf(v.op);
  const label = mode === 'plane' ? 'BOARDING PASS' : mode === 'train' ? 'TRAIN TICKET' : 'BUS TICKET';
  return `
  <div class="ticket t-mono">
    <div class="mo-main">
      <div class="mo-head"><span>${label}</span><span class="mo-op ellip">${esc(v.op)}</span></div>
      <div class="mo-route">
        <div><b>${esc(v.fc)}</b><small class="ellip">${esc(v.from)}</small></div>
        <div class="mo-icon ${mode}">${icon(mode)}</div>
        <div><b>${esc(v.tc)}</b><small class="ellip">${esc(v.to)}</small></div>
      </div>
      <div class="mo-grid">
        <div><small>DATE</small><b>${esc(v.dateShort)}</b></div>
        <div><small>DEPARTS</small><b>${esc(v.dep)}</b></div>
        <div><small>ARRIVES</small><b>${esc(v.arr)}</b></div>
        <div class="inv"><small>SEAT</small><b>${esc(v.seat)}</b></div>
      </div>
      <div class="mo-foot"><span class="ellip">${esc(v.pax ? v.pax.toUpperCase() : 'PASSENGER')}</span><span>REF ${esc(v.ref)}</span></div>
    </div>
    <div class="mo-stub">
      <div class="mo-head"><span>${esc(v.fc)} → ${esc(v.tc)}</span></div>
      ${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}
      <div class="mo-stub-meta"><div><small>DATE</small><b>${esc(v.dateShort)}</b></div><div><small>SEAT</small><b>${esc(v.seat)}</b></div></div>
    </div>
  </div>`;
}

function editorial(v, bc) {
  const stay = v.kind === 'stay';
  const big = stay ? v.city || v.property || 'Somewhere' : v.to;
  const code = stay ? v.cc : v.tc;
  const words = String(big).toUpperCase().split(/\s+/).slice(0, 3);
  const longest = Math.max(...words.map((w) => w.length));
  const fs = longest > 10 ? 54 : longest > 8 ? 66 : longest > 6 ? 80 : 96;
  const rows = stay
    ? [['Stay', v.property || v.city], ['Booked via', v.platform || '—'], ['Dates', `${v.range} ${v.inYear}`], ['Check-in', `${v.inTime} → ${v.outTime}`]]
    : [['From', v.from], [modeOf(v.op) === 'plane' ? 'Flight' : 'Carrier', v.op || '—'], ['Date', `${v.dow} ${v.dateLong}`], ['Time', `${v.dep} → ${v.arr}`]];
  return `
  <div class="ticket t-editorial">
    <div class="ed-top">
      <span class="ed-code">${esc(code)}</span>
      <span class="ed-icons">${stay ? '<b>★</b>' : icon(modeOf(v.op))}<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3"><circle cx="24" cy="24" r="19"/><ellipse cx="24" cy="24" rx="8" ry="19"/><line x1="5" y1="24" x2="43" y2="24"/></svg></span>
    </div>
    <div class="ed-big" style="font-size:${fs}px">${words.map((w) => `<span>${esc(w)}</span>`).join('')}</div>
    <div class="ed-rows">${rows.map(([k, val]) => `<div><small>${k}</small><b class="ellip">${esc(val)}</b></div>`).join('')}</div>
    <div class="ed-bottom">
      ${barcode(bc, stay ? KEEPSAKE : 'SOUVENIR<small>not valid for travel</small>')}
      <div class="ed-ref">${esc(v.seat && !stay ? `Seat ${v.seat}` : v.room || '')}<br>Ref ${esc(v.ref)}<br>Nº ${esc(v.serial)}</div>
    </div>
  </div>`;
}

const TEMPLATES = {
  travel: { transfer, holo, scenic, station, railroad, deco, mono, editorial, relic, riso },
  stay: { keytag, luggage, station: stationStay, holo: holoStay, deco, editorial, relic: relicStay },
};

export const stylesFor = (kind) => Object.keys(STYLES).filter((k) => STYLES[k].kinds.includes(kind));

export function renderTicket(style, data, bc) {
  const kind = data.kind === 'stay' ? 'stay' : 'travel';
  const set = TEMPLATES[kind];
  const t = set[style] || set[stylesFor(kind)[0]];
  return t(viewModel(data), bc, data).trim();
}
