import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { resolve } from '$app/paths';
import { self } from '$app/service-worker';
import type { Path } from '$app/types';

const CACHE = `unito-cache-${version}`;
// manifest paths are relative to the base path; `resolve` turns them into pathnames
const ASSETS = [...immutable, ...assets, ...prerendered].map(({ path }) => resolve(path as Path));

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key !== CACHE) await caches.delete(key);
			}
			await self.clients.claim();
		})()
	);
});

// same-origin static files: a `Vary: Origin` from the host must not miss the precache
const MATCH = { ignoreSearch: true, ignoreVary: true };

/** Pages go to the network first so a new deploy shows up on the next visit. */
async function page(request: Request): Promise<Response> {
	try {
		return await fetch(request);
	} catch {
		const cached =
			(await caches.match(request, MATCH)) ?? (await caches.match(resolve('/'), MATCH));
		return cached ?? Response.error();
	}
}

/** Everything else in the precache is versioned with the build: cache first. */
async function asset(request: Request): Promise<Response> {
	const cached = await caches.match(request, MATCH);
	if (cached) return cached;
	try {
		return await fetch(request);
	} catch {
		return Response.error();
	}
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	// only the app shell is handled — cross-origin (the live rates APIs) always
	// goes to the network so currency stays fresh.
	if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
	event.respondWith(request.mode === 'navigate' ? page(request) : asset(request));
});
