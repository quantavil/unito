/** Post-build step: write build/_headers (CSP with inline-script hashes, caching). */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RATE_SOURCES } from '../src/lib/currency/currency.ts';
import { contentSecurityPolicy, headersFile, inlineScriptHashes } from './headers-lib.ts';

const OUT = join(import.meta.dirname, '..', 'build');

const pages = readdirSync(OUT, { recursive: true, encoding: 'utf8' }).filter((f) =>
	f.endsWith('.html')
);
if (!pages.length) throw new Error(`no HTML found in ${OUT} — run vite build first`);

const hashes = new Set(
	pages.flatMap((f) => inlineScriptHashes(readFileSync(join(OUT, f), 'utf8')))
);
const origins = new Set(RATE_SOURCES.map((s) => new URL(s.url).origin));

writeFileSync(join(OUT, '_headers'), headersFile(contentSecurityPolicy([...hashes], [...origins])));
console.log(`_headers: ${pages.length} page(s), ${hashes.size} inline script hash(es)`);
