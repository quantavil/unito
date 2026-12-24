import { writable, type Writable } from 'svelte/store';
import { readJson } from './storage.ts';

/**
 * A store backed by localStorage. `valid` rejects stored values the app can no
 * longer use — a renamed category id or a hand-edited key would otherwise reach
 * the components as-is and blank the page. A value found only under
 * `legacyKey` (a pre-rename name) is migrated to `key`.
 */
export function persisted<T>(
	key: string,
	initial: T,
	valid?: (v: unknown) => boolean,
	legacyKey?: string
): Writable<T> {
	const storage = typeof localStorage === 'undefined' ? null : localStorage;
	const guard = (v: unknown): v is T => !valid || valid(v);
	const stored = storage ? readJson(storage, key, guard, legacyKey) : undefined;
	const store = writable<T>(stored === undefined ? initial : stored);
	if (storage) {
		store.subscribe((v) => {
			try {
				storage.setItem(key, JSON.stringify(v));
			} catch {
				/* storage full/blocked — non-fatal */
			}
		});
	}
	return store;
}
