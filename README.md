# ticketstub

Turn boring PDF bus, train and flight tickets, and hotel bookings, into keepsake tickets.

- **Trip styles:** Transfer, Holo, Scenic, Station, Deco, Relic, Riso
- **Stay styles:** Luggage Label, Holo, Station, Deco, Relic
- Trip or stay is detected automatically (check-in / check-out, nights, room…) and can be switched by hand.

- **Drop a PDF or screenshot.** Carrier, route, date, times, seat, booking ref and passenger are guessed from the PDF text (English, German, Turkish, Italian, French, Spanish, Slovenian labels). Everything stays editable.
- **The barcode is kept.** The QR / Aztec / PDF417 code is cut out of the original page pixel for pixel, so the new ticket should still scan. If a ticket has several codes (e.g. a "download our app" QR), the one containing the booking number wins. No barcode → souvenir version.
- **Export** a PNG, or a 9:16 story image. On phones there is a Share button.
- **Private.** Files are read in the browser; nothing is uploaded.

## Run it

It is a static site with no build step.

```sh
npx serve .        # or: python3 -m http.server
```

Then open the printed URL. (Opening `index.html` straight from disk won't work, because ES modules need a server.)

To publish: Settings → Pages → Deploy from branch → `main` / root.

## Tests

```sh
node tests/parse.test.mjs
```

The samples are made up. Never commit real tickets: they hold names, booking numbers and PIN codes.

## How it works

| File | What it does |
| --- | --- |
| `js/parse.js` | Reads the PDF with pdf.js, rebuilds text lines, guesses the fields |
| `js/barcode.js` | Finds the barcode (BarcodeDetector, falls back to jsQR) and crops it |
| `js/render.js` | The ticket templates |
| `js/app.js` | UI, live preview, PNG and story export (html-to-image) |
| `css/tickets.css` | Ticket styles, fixed size so exports are consistent |

Libraries load from cdnjs / jsDelivr: pdf.js, jsQR, qrcode-generator, html-to-image, Fontsource fonts.

## Ideas for next

- OCR for screenshots (tesseract.js) so image uploads fill the fields too
- Apple / Google Wallet passes
- Forward-by-email inbox
- A "passport" page that collects all your trips on a map, plus a yearly recap
- More styles: passport stamp, postcard, boarding pass

## Notes

Carrier names appear only as plain text; ticketstub is not affiliated with any carrier. Always keep the original ticket as well.
