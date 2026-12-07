// Turns ticket data into the HTML of one of the ticket styles.

export const STYLES = {
  jetage: {
    name: 'Jet Age',
    desc: '70s airline ticket, typewriter ink',
    swatch: 'linear-gradient(#8c3b1a 0 33%, #e2711d 33% 66%, #f2b134 66%)',
    story: { bg: ['#f6c453', '#e2711d'], ink: '#2b2118' },
  },
  kippu: {
    name: 'Kippu',
    desc: 'Japanese rail card with a gate stamp',
    swatch: 'repeating-linear-gradient(45deg, #b9dcc4 0 3px, #dff0e3 3px 7px)',
    story: { bg: ['#e1f1e4', '#9fd0b0'], ink: '#16201a' },
  },
  admit: {
    name: 'Admit One',
    desc: 'Cinema stub, big and loud',
    swatch: 'radial-gradient(circle at 0 0, transparent 8px, #b3122e 8.5px)',
    story: { bg: ['#3a0612', '#b3122e'], ink: '#f8ecd4' },
  },
  transfer: {
    name: 'Transfer',
    desc: 'Old city transit slip, AM blue / PM orange',
    swatch: 'linear-gradient(90deg, #ecdfc0 0 55%, #2f5aa8 55% 78%, #e0702a 78%)',
    story: { bg: ['#f1e6cc', '#cdb98c'], ink: '#1c1a17' },
  },
  box: {
    name: 'Box Office',
    desc: '60s concert ticket, upside-down stub',
    swatch: 'linear-gradient(90deg, #eb9f98 0 70%, #d9867f 70%)',
    story: { bg: ['#f4c1b8', '#c9605a'], ink: '#26161a' },
  },
  holo: {
    name: 'Holo',
    desc: 'Holographic boarding pass',
    swatch: 'conic-gradient(from 210deg, #ff5fd2, #fff27a, #7af0d0, #6fc8ff, #8a7bff, #ff5fd2)',
    story: { bg: ['#140b2e', '#3b1d6e'], ink: '#ffffff' },
  },
  pixel: {
    name: '8-bit',
    desc: 'Arcade stage card',
    swatch: 'linear-gradient(135deg, #16153a 0 55%, #ff4fa3 55% 70%, #3cf0ff 70%)',
    story: { bg: ['#16153a', '#4a1d6e'], ink: '#ffd23f' },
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
  };
}

function barcode(bc, souvenirHtml) {
  if (!bc) return `<div class="souvenir">${souvenirHtml}</div>`;
  const wide = bc.ratio > 1.6 ? ' wide' : '';
  return `<div class="bc${wide}"><img src="${bc.url}" alt="Ticket barcode"></div>`;
}

// Small deterministic wobble so typed values look hand-fed into a typewriter
const WOBBLE = [
  [-0.6, 1, 0], [0.4, -1, 1], [-0.2, 2, 0], [0.7, 0, -1],
  [-0.4, 1, 1], [0.3, -2, 0], [-0.7, 0, 1], [0.5, 1, -1],
];
const typed = (text, i) => {
  const [r, dx, dy] = WOBBLE[i % WOBBLE.length];
  return `<span class="typed" style="--r:${r}deg;--dx:${dx}px;--dy:${dy}px">${esc(text)}</span>`;
};

/* ---------------- templates ---------------- */

function jetage(v, bc) {
  const cells = [
    ['Date', v.dateLong], ['Departs', v.dep], ['Arrives', v.arr], ['Seat', v.seat],
    ['Carrier', v.op || '—'], ['Passenger', v.pax || '—'], ['Booking ref', v.ref], ['Ticket Nº', v.serial],
  ];
  return `
  <div class="ticket t-jetage">
    <div class="ja-main">
      <div class="ja-band"></div>
      <div class="ja-head"><span>Passenger ticket and baggage check</span><b class="ellip">${esc(v.op)}</b></div>
      <div class="ja-route">
        <div class="ja-city"><div class="ja-code">${esc(v.fc)}</div><div class="ja-name ellip">${esc(v.from)}</div></div>
        <div class="ja-path">${v.durText ? `<span class="ja-dur">${esc(v.durText)}</span>` : ''}</div>
        <div class="ja-city"><div class="ja-code">${esc(v.tc)}</div><div class="ja-name ellip">${esc(v.to)}</div></div>
      </div>
      <div class="ja-grid">
        ${cells.map(([l, val], i) => `<div class="ja-cell"><span class="lbl">${l}</span>${typed(val, i)}</div>`).join('')}
      </div>
      <div class="ja-foot"><span>Not transferable · good for passage on date shown</span><span>${esc(v.dow)}</span></div>
    </div>
    <div class="ja-stub">
      <div class="ja-band"></div>
      <div class="ja-stub-title">Passenger coupon</div>
      <div class="ja-stub-route">${esc(v.fc)} · ${esc(v.tc)}</div>
      ${barcode(bc, 'Souvenir<small>not valid for travel</small>')}
      <div class="ja-stub-meta">
        <div><span class="lbl">Date</span>${typed(v.dateShort, 2)}</div>
        <div><span class="lbl">Seat</span>${typed(v.seat, 5)}</div>
      </div>
    </div>
  </div>`;
}

function kippu(v, bc) {
  return `
  <div class="ticket t-kippu ${sizeClass(v.from, v.to)}">
    <div class="kp-top">
      <span class="kp-kind">乗車券</span>
      <span class="kp-op ellip">${esc(v.op || 'Ticket')}</span>
      <span class="kp-no">No.${esc(v.serial)}</span>
    </div>
    <div class="kp-body">
      <div class="kp-left">
        <div class="kp-route">
          <div class="kp-st">${esc(v.from)}<small>${esc(v.fc)}</small></div>
          <div class="kp-arrow">▶</div>
          <div class="kp-st">${esc(v.to)}<small>${esc(v.tc)}</small></div>
        </div>
        <div class="kp-info">
          <div><b>${esc(v.dateDot)}</b><small>当日限り有効</small></div>
          <div>${esc(v.dep)} 発 → ${esc(v.arr)} 着</div>
          <div>SEAT <b>${esc(v.seat)}</b> · REF ${esc(v.ref)}</div>
        </div>
      </div>
      <div class="kp-right">${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}</div>
    </div>
    <div class="kp-stamp"><span>${esc(v.fc)}</span><b>${esc(v.dateMD)}</b><span>CHECKED</span></div>
  </div>`;
}

function admit(v, bc) {
  const op = v.op ? ` ★ ${esc(v.op.toUpperCase())}` : '';
  return `
  <div class="ticket t-admit ${sizeClass(v.from, v.to)}">
    <div class="ad-stub">
      <span class="vert ad-big">Admit one</span>
      <span class="vert ad-serial">Nº ${esc(v.serial)}</span>
    </div>
    <div class="ad-main">
      <div class="ad-kicker ellip">★ ONE WAY${op} ★</div>
      <div class="ad-title">
        <span class="ellip">${esc(v.from)}</span>
        <span class="ellip"><span class="arr">→</span>${esc(v.to)}</span>
      </div>
      <div class="ad-row">
        <div><small>${esc(v.dow) || 'DATE'}</small><b>${esc(v.dateShort)}</b></div>
        <div><small>DOORS</small><b>${esc(v.dep)}</b></div>
        <div><small>SEAT</small><b>${esc(v.seat)}</b></div>
        <div><small>REF</small><b class="ellip">${esc(v.ref)}</b></div>
      </div>
    </div>
    <div class="ad-side">${barcode(bc, 'SOUVENIR<small>not valid for travel</small>')}</div>
  </div>`;
}

// 16×9 pixel bus, drawn with box-shadows (4px per pixel)
const BUS = [
  ' YYYYYYYYYYYYYY ',
  'YYYYYYYYYYYYYYYY',
  'YCCYCCYCCYCCYCCY',
  'YCCYCCYCCYCCYCCY',
  'YYYYYYYYYYYYYYYL',
  'YOOOOOOOOOOOOOOY',
  'YYYYYYYYYYYYYYYY',
  '  KK        KK  ',
  '  KK        KK  ',
];
const BUS_COLORS = { Y: '#ffd23f', C: '#3cf0ff', O: '#ff4fa3', K: '#c9c9e8', L: '#fff7c2' };
const PX = 4;
const busShadow = BUS.flatMap((row, y) =>
  [...row].map((ch, x) => (BUS_COLORS[ch] ? `${x * PX}px ${y * PX}px 0 ${BUS_COLORS[ch]}` : null)).filter(Boolean),
).join(',');

function pixel(v, bc) {
  const stats = [
    ['DATE', v.dateDash], ['SEAT', v.seat],
    ['START', v.dep], ['GOAL', v.arr],
    ['TIME', v.durClock], ['P1', v.pax ? v.pax.toUpperCase() : 'YOU'],
  ];
  return `
  <div class="ticket t-pixel ${sizeClass(v.from, v.to)}">
    <div class="px-left">
      <div class="px-top"><span class="pink">★ STAGE 1-1</span><span class="cyan ellip">1UP ${esc(v.op.toUpperCase())}</span></div>
      <div class="px-route">
        <div class="px-city yel">${esc(v.from)}</div>
        <div class="px-road"><div class="px-bus" style="width:${16 * PX}px;height:${9 * PX}px"><i style="box-shadow:${busShadow}"></i></div></div>
        <div class="px-city grn">${esc(v.to)}</div>
      </div>
      <div class="px-stats">
        ${stats.map(([k, val]) => `<span class="dim">${k}</span><span class="v">${esc(val)}</span>`).join('')}
      </div>
      <div class="px-foot"><span class="yel">▶ PRESS START TO BOARD</span><span class="dim">CODE ${esc(v.ref)}</span></div>
    </div>
    <div class="px-right">${barcode(bc, 'SOUVENIR<small>NOT VALID<br>FOR TRAVEL</small>')}</div>
  </div>`;
}

function seatParts(seat) {
  const m = /^(\d{1,3})\s*([A-Z])$/i.exec(seat || '');
  if (m) return { row: m[2].toUpperCase(), num: m[1] };
  if (/^\d{1,3}$/.test(seat || '')) return { row: '—', num: seat };
  return { row: 'GA', num: seat && seat !== 'FREE' ? seat : 'ANY' };
}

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
      <small class="ellip">Good until ${esc(v.arr)} on date shown</small>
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

function box(v, bc) {
  const s = seatParts(v.seat);
  return `
  <div class="ticket t-box ${sizeClass(v.from, v.to)}">
    <div class="bo-main">
      <div class="bo-daycol">
        <div class="bo-row">Row<b>${esc(s.row)}</b></div>
        <div class="bo-day">${esc(v.day)}</div>
        <div class="bo-mon">${esc(v.mon)}</div>
      </div>
      <div class="bo-center">
        <div class="bo-head"><small class="ellip">${esc(v.op || 'Box office')} presents</small><div class="bo-seat">Seat<b>${esc(s.num)}</b></div></div>
        <div class="bo-route">${esc(v.from)}<i>to</i>${esc(v.to)}</div>
        <div class="bo-lines">
          <div>${esc(v.dow)} ${esc(v.dateLong)}</div>
          <div>Departs ${esc(v.dep)} · Arrives ${esc(v.arr)}</div>
          <div>Ref ${esc(v.ref)}</div>
        </div>
      </div>
      <div class="bo-side">No refunds · Nº ${esc(v.serial)}</div>
    </div>
    <div class="bo-stub">
      <div class="bo-stub-in">
        <div class="bo-stub-top"><div>Row<b>${esc(s.row)}</b></div><div>Seat<b>${esc(s.num)}</b></div></div>
        ${barcode(bc, 'Souvenir<small>not valid for travel</small>')}
        <div class="bo-stub-date">${esc(v.dateShort)} · ${esc(v.fc)}→${esc(v.tc)}</div>
      </div>
    </div>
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

const TEMPLATES = { jetage, kippu, admit, transfer, box, holo, pixel };

export function renderTicket(style, data, bc) {
  const t = TEMPLATES[style] || jetage;
  return t(viewModel(data), bc, data).trim();
}
