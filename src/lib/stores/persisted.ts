import { writable, type Writable } from 'svelte/store';

const hasStorage = typeof localStorage !== 'undefined';

/**
 * A store backed by localStorage. `valid` rejects stored values the app can no
 * longer use — a renamed category id or a hand-edited key would otherwise reach
 * the components as-is and blank the page.
 */
export function persisted<T>(key: string, initial: T, valid?: (v: unknown) => boolean): Writable<T> {
	let start = initial;
	if (hasStorage) {
		try {
			const raw = localStorage.getItem(key);
			if (raw !== null) {
				const parsed = JSON.parse(raw);
				if (!valid || valid(parsed)) start = parsed;
			}
		} catch {
			/* corrupted value — use initial */
		}
	}
	const store = writable<T>(start);
	if (hasStorage) {
		store.subscribe((v) => {
			try {
				localStorage.setItem(key, JSON.stringify(v));
			} catch {
				/* storage full/blocked — non-fatal */
			}
		});
	}
	return store;
}
