/** Pure logic behind scripts/headers.ts: CSP hashes and the Cloudflare `_headers` file. */
import { createHash } from 'node:crypto';

// `<script type=...>` values the browser executes; anything else is a data block
const EXECUTABLE = new Set(['', 'module', 'text/javascript', 'importmap', 'speculationrules']);
const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

export const sha256Source = (body: string): string =>
	`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;

/** CSP hash sources for every inline, executable script in an HTML document. */
export function inlineScriptHashes(html: string): string[] {
	const hashes = new Set<string>();
	// comments may mention <script>; they are not elements
	for (const [, attrs, body] of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(SCRIPT_RE)) {
		if (/\ssrc\s*=/i.test(attrs)) continue;
		const type = /\stype\s*=\s*["']?([^"'\s>]*)/i.exec(attrs)?.[1] ?? '';
		// the hash covers the text exactly as the HTML parser sees it (LF newlines)
		if (EXECUTABLE.has(type.toLowerCase())) hashes.add(sha256Source(body.replace(/\r\n?/g, '\n')));
	}
	return [...hashes];
}

export function contentSecurityPolicy(
	scriptHashes: readonly string[],
	connectOrigins: readonly string[]
): string {
	const directives: Record<string, readonly string[]> = {
		'default-src': ["'self'"],
		'script-src': ["'self'", ...scriptHashes],
		// Svelte writes inline style attributes
		'style-src': ["'self'", "'unsafe-inline'"],
		'img-src': ["'self'", 'data:'],
		'font-src': ["'self'"],
		'connect-src': ["'self'", ...connectOrigins],
		'manifest-src': ["'self'"],
		'worker-src': ["'self'"],
		'object-src': ["'none'"],
		'base-uri': ["'none'"],
		'form-action': ["'self'"],
		'frame-ancestors': ["'none'"]
	};
	return Object.entries(directives)
		.map(([name, values]) => [name, ...values].join(' '))
		.join('; ');
}

/** Cloudflare Pages ignores longer lines. */
const MAX_LINE = 2000;

export function headersFile(csp: string): string {
	// Cloudflare joins a header set by two matching rules with a comma, so
	// Cache-Control is only ever declared on paths that do not overlap.
	const rules: Record<string, readonly string[]> = {
		'/*': [
			`Content-Security-Policy: ${csp}`,
			'X-Content-Type-Options: nosniff',
			'Referrer-Policy: strict-origin-when-cross-origin',
			'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
			'Cross-Origin-Opener-Policy: same-origin'
		],
		'/_app/immutable/*': ['Cache-Control: public, max-age=31536000, immutable'],
		'/': ['Cache-Control: no-cache'],
		'/index.html': ['Cache-Control: no-cache'],
		'/service-worker.js': ['Cache-Control: no-cache'],
		'/manifest.webmanifest': ['Cache-Control: no-cache'],
		'/_app/version.json': ['Cache-Control: no-cache']
	};
	const lines = Object.entries(rules).flatMap(([path, headers]) => [
		path,
		...headers.map((h) => `  ${h}`)
	]);
	const long = lines.find((l) => l.length > MAX_LINE);
	if (long) throw new Error(`_headers line exceeds ${MAX_LINE} characters: ${long.slice(0, 60)}…`);
	return lines.join('\n') + '\n';
}
