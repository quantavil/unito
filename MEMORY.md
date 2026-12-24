# Project: Unito (formerly Almanac Converter)

## Overview
Smart unit and currency converter and unit-aware calculator. SvelteKit 3, TypeScript 7, mathjs. Static PWA on Cloudflare Pages (project `unito`, https://unito.pages.dev).

## Structure
```
src/lib/
  components/, ui/  Svelte UI
  registry/         categories and units (data.ts), findUnit/findUnits/findUnitPair/convert
  parser/           parse.ts classifies input; phrases.ts holds percent, GST, money, BMI and time sentences
  engine/           evaluateParsed; calculators.ts (EMI, SIP, BMI); mathUnits.ts derives extra mathjs units from the registry
  date/             datemath.ts (dates), timezone.ts (zone table, DST-safe conversion)
  currency/         rate sources, cache, bundled fallback snapshot
  stores/           persisted stores; storage.ts reads and migrates JSON keys
  numerals/, encode/, format.ts, clipboard.ts
src/service-worker/ precache; pages network-first, assets cache-first, APIs untouched
scripts/            headers.ts writes build/_headers; headers-lib.ts is the tested logic
```

## Conventions
- Lib imports use `#lib/...` with file extensions (package.json `imports`); relative imports carry extensions too.
- No `svelte.config.js`: Kit config is `sveltekit({...})` in `vite.config.ts`.
- Svelte 5 runes. Tabs, single quotes, no trailing commas.

## Critical information
- Storage keys are `unito.<name>.v1`. `persisted(key, initial, valid, legacyKey)` moves `almanac.*.v1` values over; rates do the same in `currency.ts`. The pre-paint script in `app.html` reads the theme key itself.
- Rate source origins go into the CSP `connect-src` automatically from `RATE_SOURCES`.
- A new inline script in the HTML is hashed by the build. Inline event-handler attributes would be blocked by the CSP.
- Registry unit symbols may repeat across categories (`pt`, `in`, `mm`); the parser picks the category both ends share, so category order sets the default meaning.
- A unit mathjs lacks must be added to `engine/mathUnits.ts` to work inside expressions.
- All currency codes are injected into mathjs; names that clash (CUP) are uppercase only.
- `parse()` tries sentence idioms (time, GST, percent) before any rewriting.

## Blunders
- Hallucinated `setInterval` polling leak and mathjs `h` parsing conflict in initial audit draft. Rectified by testing behaviour directly in node/bun before finalising plans.
