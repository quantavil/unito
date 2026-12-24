import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { persisted } from './persisted.ts';
import { memoryStorage } from './testStorage.ts';

const isNumber = (v: unknown) => typeof v === 'number';
const stub = (entries: Record<string, string> = {}) => {
	const storage = memoryStorage(entries);
	vi.stubGlobal('localStorage', storage);
	return storage;
};

afterEach(() => vi.unstubAllGlobals());

describe('persisted', () => {
	it('migrates a valid legacy value and removes the old key', () => {
		const s = stub({ old: '7' });
		expect(get(persisted('new', 1, isNumber, 'old'))).toBe(7);
		expect(s.getItem('new')).toBe('7');
		expect(s.getItem('old')).toBeNull();
	});
	it('prefers the new key over the legacy one', () => {
		const s = stub({ old: '7', new: '3' });
		expect(get(persisted('new', 1, isNumber, 'old'))).toBe(3);
		expect(s.getItem('old')).toBe('7');
	});
	it('ignores an invalid or corrupt legacy value', () => {
		stub({ old: '"nope"' });
		expect(get(persisted('new', 1, isNumber, 'old'))).toBe(1);
		stub({ old: '{' });
		expect(get(persisted('new', 1, isNumber, 'old'))).toBe(1);
	});
	it('keeps the legacy value when the new key cannot be written', () => {
		const s = stub({ old: '7' });
		s.setItem = () => {
			throw new Error('quota');
		};
		expect(get(persisted('new', 1, isNumber, 'old'))).toBe(7);
		expect(s.getItem('old')).toBe('7');
	});
	it('writes updates through', () => {
		const s = stub();
		persisted('k', 1).set(5);
		expect(s.getItem('k')).toBe('5');
	});
	it('works without localStorage', () => {
		vi.stubGlobal('localStorage', undefined);
		expect(get(persisted('k', 2))).toBe(2);
	});
});

describe('app settings', () => {
	it('carries every almanac.*.v1 setting over to unito.*.v1', async () => {
		const s = stub({
			'almanac.category.v1': '"mass"',
			'almanac.notation.v1': '"indian"',
			'almanac.precision.v1': '4',
			'almanac.theme.v1': '"dark"',
			'almanac.pinned.v1': '{"mass":["tola"]}',
			'almanac.history.v1': '[{"query":"1 km to m","result":"1000 m","ts":1}]'
		});
		vi.resetModules();
		const settings = await import('./settings.ts');
		const { history } = await import('./history.ts');
		expect(get(settings.activeCategory)).toBe('mass');
		expect(get(settings.notation)).toBe('indian');
		expect(get(settings.precision)).toBe(4);
		expect(get(settings.theme)).toBe('dark');
		expect(get(settings.pinned)).toEqual({ mass: ['tola'] });
		expect(get(history)).toHaveLength(1);
		for (const k of ['category', 'notation', 'precision', 'theme', 'pinned', 'history']) {
			expect(s.getItem(`unito.${k}.v1`)).not.toBeNull();
			expect(s.getItem(`almanac.${k}.v1`)).toBeNull();
		}
	});
});
