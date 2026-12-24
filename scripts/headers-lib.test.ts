import { describe, expect, it } from 'vitest';
import {
	contentSecurityPolicy,
	headersFile,
	inlineScriptHashes,
	sha256Source
} from './headers-lib.ts';

describe('inlineScriptHashes', () => {
	it('matches the CSP sha256 test vector', () => {
		// echo -n "alert('Hello, world.');" | openssl sha256 -binary | base64
		expect(sha256Source("alert('Hello, world.');")).toBe(
			"'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='"
		);
	});
	it('hashes each executable inline script once, byte for byte', () => {
		const html = `<head><script>\n\ta();\n</script><script type="module">b()</script>
			<script>\n\ta();\n</script></head>`;
		expect(inlineScriptHashes(html)).toEqual([sha256Source('\n\ta();\n'), sha256Source('b()')]);
	});
	it('skips external scripts, data blocks and comments', () => {
		const html = `<!-- <script>no()</script> --><script src="/a.js"></script>
			<script type="application/ld+json">{}</script><script data-src="x">yes()</script>`;
		expect(inlineScriptHashes(html)).toEqual([sha256Source('yes()')]);
	});
	it('normalises CRLF like the HTML parser', () => {
		expect(inlineScriptHashes('<script>a\r\nb</script>')).toEqual([sha256Source('a\nb')]);
	});
});

describe('headersFile', () => {
	const csp = contentSecurityPolicy(["'sha256-x'"], ['https://api.example']);
	it('builds a strict policy', () => {
		expect(csp).toContain("script-src 'self' 'sha256-x';");
		expect(csp).toContain("connect-src 'self' https://api.example;");
		expect(csp).toContain("frame-ancestors 'none'");
		expect(csp.split(';')[1]).not.toContain('unsafe');
	});
	it('caches hashed assets forever and never overlaps Cache-Control', () => {
		const file = headersFile(csp);
		expect(file).toContain(
			'/_app/immutable/*\n  Cache-Control: public, max-age=31536000, immutable\n'
		);
		expect(file.split('/_app/immutable/*')[0]).not.toContain('Cache-Control');
	});
	it('refuses lines Cloudflare would ignore', () => {
		expect(() => headersFile('x'.repeat(2000))).toThrow(/2000/);
	});
});
