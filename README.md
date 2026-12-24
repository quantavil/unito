# Unito

One input that converts units and live currency, does unit-aware arithmetic and
answers date, time-zone, percentage and GST questions. A statically prerendered,
installable, offline-capable PWA with no backend.

Live: <https://unito.pages.dev>

## What you can type

| Kind                    | Examples                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Conversions             | `12 km to mi`, `5 ft 10 in to cm`, `10 km to mi, ft, m`                                                          |
| Currency                | `100 usd to inr`, `2 lakh inr to usd`, `12*3411 inr to usd`                                                      |
| Unit maths              | `100 km / 2 h to mph`, `60 W * 3 h to kWh`, `2 cusec * 1 h to L`                                                 |
| Science and engineering | `100 Nm to lbf·ft`, `1 g/cc to lb/ft³`, `60 L/min to m3/h`, `10 kgf to N`                                        |
| Cooking                 | `2 cup to tbsp`, `1 metric cup to mL`, `1 UK gal to L`                                                           |
| Typography              | `16 px to pt`, `2 rem to px`, `72 pt to mm`                                                                      |
| Percentages             | `15% of 240`, `1500 + 18%`, `20% off 1500`, `what % of 80 is 20`, `20 of 80 as %`, `% change 80 to 100`          |
| GST                     | `18% gst on 1000`, `1000 + 18% gst`, `18% gst in 1180`, `remove 18% gst from 1180`                               |
| Time zones              | `now in tokyo`, `3pm ist to pst`, `15:00 to utc`, `noon london to new york`                                      |
| Dates                   | `today + 45 days`, `2026-07-18 to 2026-09-01`, `days until 1 jan`, `days between 2026-01-01 and 2026-03-01`      |
| Numbers                 | `255 to hex, bin, oct`, `0xff to dec`, `1234 to words`, `2026 to roman`, `2500000 to crore`, `0.375 to fraction` |
| Arithmetic              | `1250 * 1.08`, `sqrt(16)`, `sin(45 deg) + 2^3`                                                                   |
| Time difference         | `9am to 5:30pm`, `8:20pm + 5 hr`, `45 min before 9am`                                                            |
| Working days and age    | `working days between 1 jan and 31 jan`, `today + 10 working days`, `age 1995-03-12`                             |
| Loans and bills         | `emi 5 lakh at 9% for 5 years`, `sip 5000 at 12% for 10 years`, `1200 split 4`, `10% tip on 850`                 |
| Everyday phrases        | `half of 300`, `next friday`, `3pm tomorrow ist to pst`, `bmi 70 kg 175 cm`                                      |

Time-zone abbreviations follow the region, including daylight saving (`pst` in
July is Pacific Daylight Time). `ist` means India and `cst` means US Central.
GST results list the base amount, tax, CGST/SGST split and total. `pt` is a US
pint unless the other side of the conversion is a CSS or length unit.

## Features

- Smart bar with live results, unit autocomplete, swap, and shareable `?q=` URLs.
- A type-once-fill-all grid over 21 categories, including force, torque, density,
  flow rate, typography and Indian regional units (bigha, tola, ratti, maund, gaj).
- Live currency from keyless APIs with a 6 s timeout, two fallback endpoints, a
  24-hour cache and a bundled offline snapshot. Stale rates are flagged.
- Sections for dates and age, money (EMI, SIP, bill splitting), BMI, number
  bases, numerals and text encodings.
- Notation: auto, decimal, fraction, Indian, scientific, engineering; 2 to 10
  significant digits.
- Keyboard-first, with history, pinned units and light/dark themes.
- Strict Content-Security-Policy and long-lived caching on Cloudflare Pages.

## Tech

SvelteKit 3 (`adapter-static`), Svelte 5.63 runes, Vite 8, TypeScript 7
(`svelte-check --tsgo`), Vitest 5, Playwright, ESLint 10, Prettier 3, mathjs 15
(lazy-loaded), Bun 1.4.

## Develop

```sh
bun install
bun run dev          # dev server
bun run check        # type check
bun run lint         # ESLint (type-aware)
bun run test         # unit tests (Vitest)
bun run test:e2e     # end-to-end tests (Playwright)
bun run build        # static site and build/_headers
bun run preview      # serve the production build
bun run ci           # check, lint, format check, unit tests, build
```

`bun run preview` does not apply `_headers`. To test the CSP locally, run
`bunx wrangler@4 pages dev build`.

## Deploy to Cloudflare Pages

First time only:

```sh
bunx wrangler@4 login
bunx wrangler@4 pages project create unito --production-branch=main
```

Then `bun run deploy`. The project settings are in `wrangler.jsonc`.

Using Cloudflare's dashboard Git integration instead: set the build command to
`bun run build` (it also writes `_headers`) and the output directory to `build`.

GitHub Actions: `ci.yml` checks every push and pull request. `deploy.yml` is
manual (Actions tab → Deploy → Run workflow): it runs the same checks, then
deploys `main`. It needs two repository secrets:

- `CLOUDFLARE_API_TOKEN`: a token with the _Account, Cloudflare Pages, Edit_ permission
- `CLOUDFLARE_ACCOUNT_ID`

Use either these workflows or Cloudflare's Git integration, not both.

`build/_headers` is generated by `scripts/headers.ts`. It hashes the inline
scripts in the prerendered HTML into the CSP and allows `connect-src` only for
this origin and the rate APIs listed in `src/lib/currency/currency.ts`.

## License

[GPL-3.0-only](LICENSE). The bundled fonts in `static/fonts` keep their own licenses.
