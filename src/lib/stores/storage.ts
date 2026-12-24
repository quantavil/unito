export interface StorageLike {
	getItem(k: string): string | null;
	setItem(k: string, v: string): void;
	removeItem?(k: string): void;
}

/**
 * Read and validate a JSON value. When `key` is absent and a valid value sits
 * under `legacyKey`, it is moved to `key`. Returns undefined when there is
 * nothing usable; never throws.
 */
export function readJson<T>(
	storage: StorageLike,
	key: string,
	valid: (v: unknown) => v is T,
	legacyKey?: string
): T | undefined {
	try {
		let raw = storage.getItem(key);
		const migrating = raw === null && legacyKey !== undefined;
		if (migrating) raw = storage.getItem(legacyKey);
		if (raw === null) return undefined;
		const parsed: unknown = JSON.parse(raw);
		if (!valid(parsed)) return undefined;
		if (migrating) {
			try {
				// write before remove, so a full quota cannot lose the value
				storage.setItem(key, raw);
				storage.removeItem?.(legacyKey);
			} catch {
				// keep the legacy entry for the next visit; the value is still usable
			}
		}
		return parsed;
	} catch {
		return undefined;
	}
}
