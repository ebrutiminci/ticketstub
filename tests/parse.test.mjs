// Run with: node tests/parse.test.mjs
// Made-up ticket texts that mimic real layouts. Never put real bookings here: the repo is public.
import assert from 'node:assert/strict';
import { parseFields, parseStay, detectKind } from '../js/parse.js';

const today = new Date(2026, 11, 7);
let n = 0;
function check(name, got, want) {
  for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, `${name}: ${k} = ${got[k]}, expected ${v}`);
  n++;
}

check('bus, time-first stops', parseFields(['Booking number: #1000000001', 'Sat, 19 Dec 2026', '08:15 Ljubljana (Bus station)', '12:40 Venezia (Tronchetto)', 'Seat: 14C', 'FlixBus GmbH'], today), {
  operator: 'FlixBus', date: '2026-12-19', from: 'Ljubljana', to: 'Venezia', dep: '08:15', arr: '12:40', seat: '14C', ref: '1000000001',
});

check('labels and values in separate columns', parseFields(['BOOKING NUMBER BOARDING PASS', '100 200 3000 Valid in print', 'Praha - Ljubljana', 'Adult', 'Seat', 'Direction Trieste', 'ada example', '15A'], today), {
  from: 'Praha', to: 'Ljubljana', seat: '15A', ref: '1002003000', passenger: 'Ada Example',
});

check('rail table with arrow row', parseFields(
  ['EXAMPLE ADA', '01 ERWACHSENER', 'DATUM ZEIT VON', '-> NACH', '16.12 07:42 LJUBLJANA', '-> BRATISLAVA', 'Zug -> IR 318, RJX 636'],
  today,
  ['EXAMPLE ADA 01 ERWACHSENER', 'DATUM ZEIT VON -> NACH DATUM ZEIT KLASSE', '16.12 07:42 LJUBLJANA -> BRATISLAVA 16.12 14:10 2', 'Zug -> IR 318, RJX 636'],
), { from: 'Ljubljana', to: 'Bratislava', dep: '07:42', arr: '14:10', passenger: 'Example Ada' });

check('stations table beats the train route', parseFields(
  ['Electronic ticket 9000000009'],
  today,
  ['Electronic ticket 9000000009', 'Date Station/Transfer Arrival Departure Platf. Connection Coach/Seats', 'Fri 12/18/26 Bratislava, MS 8:40AM Žilina → Prague (RJ, RJ 1000) 1/14', 'Prague, MS 12:52PM', 'Price: 10.00 EUR'],
), { from: 'Bratislava', to: 'Prague', dep: '08:40', arr: '12:52', seat: '14', ref: '9000000009' });

check('12-hour times and spaced dates', parseFields(['RegioJet', 'Departure: 8:40 AM Žilina', 'Arrival: 3:52 PM Prague', 'Fri 18. 12. 2026'], today), {
  from: 'Žilina', to: 'Prague', dep: '08:40', arr: '15:52', date: '2026-12-18',
});

const columns = [
  'Booking Confirmation', 'CONFIRMATION NUMBER: 1111.222.333', 'PIN CODE: 0000', 'CHECK-IN', 'CHECK-OUT', 'UNITS', 'NIGHTS',
  'Example Hostel - virtual reception', 'Address: Example street 1, Prague, 110 00, Czech', '18', '20', '1 /2', 'DECEMBER', 'DECEMBER', 'Friday', 'Sunday',
  '15:00 - 00:00', '06:00 - 10:00', 'Refund schedule: before 11:59 PM on December 14, 2026', 'Bed in 6-Bed Mixed Dormitory Room',
  'Guest name: Ada Example', 'Number of guests: 1 adult', 'Booking.com',
];
assert.equal(detectKind(columns), 'stay');
n++;
check('hotel booking with column layout', parseStay(columns, today), {
  checkin: '2026-12-18', checkout: '2026-12-20', checkinTime: '15:00', checkoutTime: '10:00', property: 'Example Hostel', city: 'Prague',
  room: 'Bed in 6-Bed Mixed Dormitory Room', ref: '1111.222.333', passenger: 'Ada Example', platform: 'Booking.com',
});

check('address with a spaced postcode', parseStay(['Check-in: 16 Dec 2026', 'Check-out: 18 Dec 2026', 'Example Hostel', 'Address: Example street 2, 811 06 Bratislava, Slovakia'], today), {
  city: 'Bratislava',
});

check('apartment booking, 12-hour times, no year', parseStay(['Airbnb', 'Check-in Checkout', 'Thu, Jan 7 Sun, Jan 10', '3:00 PM 11:00 AM', '2 guests', 'Confirmation code', 'HMEXAMPLE1', 'Address: Example Str. 3, 1060 Wien, Austria'], today), {
  checkin: '2027-01-07', checkout: '2027-01-10', checkinTime: '15:00', checkoutTime: '11:00', city: 'Wien', ref: 'HMEXAMPLE1',
});

console.log(`ok: ${n} checks passed`);
