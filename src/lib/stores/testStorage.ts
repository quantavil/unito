/** In-memory Storage stand-in for unit tests. */
export function memoryStorage(entries: Record<string, string> = {}) {
	const m = new Map(Object.entries(entries));
	return {
		getItem: (k: string): string | null => m.get(k) ?? null,
		setItem: (k: string, v: string): void => void m.set(k, v),
		removeItem: (k: string): void => void m.delete(k)
	};
}
