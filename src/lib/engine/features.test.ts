import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { parse } from '../parser/parse.ts';
import { findUnit, findUnitPair } from '../registry/index.ts';
import { evaluateParsed, injectRates, loadEngine } from './engine.ts';
import { FALLBACK_RATES } from '../currency/fallback.ts';
import { mathUnits } from './mathUnits.ts';

beforeAll(async () => {
	await loadEngine();
	// every real code, to catch clashes between currency codes and unit names
	injectRates(FALLBACK_RATES.rates);
});
afterEach(() => vi.useRealTimers());

const run = (q: string, now?: Date) => evaluateParsed(parse(q), 'auto', 6, now);
const value = async (q: string) => {
	const r = await run(q);
	if (!r.ok) throw new Error(`${q}: ${r.error}`);
	return parseFloat(r.value);
};

describe('new categories (registry fast path)', () => {
	it.each([
		['1 lbf to N', 4.44822],
		['10 kgf to N', 98.0665],
		['1 kN to dyn', 1e8],
		['100 Nm to lbf·ft', 73.7562],
		['1 lbf ft to n m', 1.35582],
		['1 kgf·m to N·m', 9.80665],
		['1 g/cm3 to kg/m³', 1000],
		['1 lb/ft^3 to kg/m3', 16.0185],
		['60 L/min to L/s', 1],
		['1 cusec to L/s', 28.3168],
		['1 gal/min to L/min', 3.78541],
		['16 px to pt', 12],
		['1 rem to px', 16],
		['1 pc to pt', 12],
		['72 pt to in', 1],
		['96 px to mm', 25.4],
		['1 cup to tbsp', 16],
		['1 tbsp to tsp', 3],
		['1 metric cup to mL', 250],
		['1 UK gal to L', 4.54609],
		['1 UK pt to UK fl oz', 20],
		['1 st to lb', 14],
		['1 tola to ratti', 96],
		['1 quintal to kg', 100]
	])('%s', async (q, expected) => {
		expect(parse(q)).toHaveProperty('fast');
		expect(await value(q)).toBeCloseTo(expected, expected > 1000 ? 0 : 3);
	});
});

describe('shared symbols resolve by category', () => {
	it('keeps the older meaning when the other side allows it', () => {
		expect(findUnit('pt')?.category.id).toBe('volume');
		expect(findUnit('in')?.category.id).toBe('length');
		expect(findUnitPair('pt', 'ml')?.from.category.id).toBe('volume');
		expect(findUnitPair('in', 'cm')?.from.category.id).toBe('length');
		expect(findUnitPair('pt', 'px')?.from.category.id).toBe('typography');
		expect(findUnitPair('pt', 'in')?.from.category.id).toBe('typography');
		expect(findUnitPair('pt', 'kg')).toBeNull();
	});
	it('suggests targets from both readings', () => {
		const p = parse('12 pt to p');
		expect(p.kind).toBe('lookup_target');
		if (p.kind === 'lookup_target')
			expect(p.matches.map((m) => m.category.id)).toContain('typography');
	});
	it('CUP stays a currency while cup stays a volume', async () => {
		expect(await value('2 cup + 1 tbsp to ml')).toBeCloseTo(487.964, 2);
		expect(await value('10 CUP to CUP')).toBe(10);
	});
});

describe('new units inside expressions', () => {
	it.each([
		['2*8 px to pt', 12],
		['1 rem + 8 px to px', 24],
		['10 lbf*ft + 0 Nm to Nm', 13.5582],
		['2 cusec * 1 h to L', 203881],
		['5 lbf·ft to N·m', 6.77909],
		['1 m³ + 0 L to L', 1000],
		['1 ton + 0 kg to kg', 1000],
		['2 tons to lb', 4409.25],
		['1 st + 1 lb to lb', 15],
		['10 knot + 0 kph to kph', 18.52],
		['1 kcal + 0 cal to J', 4184],
		['1 ha + 0 m2 to m2', 10000],
		['1 yr + 0 s to day', 365.25],
		['1 UK gal + 1 fl oz to ml', 4575.66],
		['3 * 1 tola to g', 34.9914],
		['1 g/cc * 2 to kg/m^3', 2000]
	])('%s', async (q, expected) => {
		expect(await value(q)).toBeCloseTo(expected, expected > 10000 ? -1 : 2);
	});
	it('every registered extra unit evaluates', async () => {
		for (const { name, aliases } of mathUnits()) {
			for (const n of [name, ...aliases]) {
				const r = await evaluateParsed({ kind: 'expression', expr: `2 ${n}` });
				expect(r.ok, n).toBe(true);
			}
		}
	});
});

describe('percentages and GST', () => {
	it('discount copies the price and lists the saving', async () => {
		expect(await run('20% off 1500')).toEqual({
			ok: true,
			value: '1200',
			unit: '',
			multi: [
				{ value: '1200', unit: 'after 20% off' },
				{ value: '300', unit: 'saved' }
			]
		});
	});
	it('ratio and change', async () => {
		expect(await run('20 of 80 as %')).toEqual({ ok: true, value: '25', unit: '%' });
		expect(await run('% change 80 to 100')).toEqual({ ok: true, value: '25', unit: '% increase' });
		expect(await run('% change 100 to 80')).toEqual({ ok: true, value: '20', unit: '% decrease' });
		expect((await run('% change 0 to 80')).ok).toBe(false);
		expect((await run('what % of 0 is 5')).ok).toBe(false);
	});
	it('GST exclusive shows tax, split and total', async () => {
		const r = await run('18% gst on 1000');
		expect(r).toMatchObject({ ok: true, value: '1180' });
		if (r.ok) expect(r.multi?.map((m) => m.value)).toEqual(['1000', '180', '90', '1180']);
	});
	it('GST inclusive back-calculates the base to the paisa', async () => {
		const r = await run('18% gst in 1000');
		expect(r).toMatchObject({ ok: true, value: '847.46' });
		if (r.ok) expect(r.multi?.[1].value).toBe('152.54');
	});
	it('keeps paise on large amounts', async () => {
		expect(await run('18% gst on 1234567.5')).toMatchObject({ value: '1456789.65' });
	});
});

describe('time zones', () => {
	// December: no DST in the north, so offsets are fixed and known
	const now = new Date('2026-12-24T08:00:00Z');
	it('converts a clock time across zones', async () => {
		const r = await run('3pm ist to pst', now);
		expect(r).toMatchObject({ ok: true, value: '1:30 AM' });
		if (r.ok)
			expect(r.multi?.map((m) => m.unit)).toEqual([
				'Los Angeles (UTC-8) · Thu, Dec 24',
				'India (UTC+5:30) · Thu, Dec 24'
			]);
	});
	it('now in tokyo', async () => {
		expect(await run('now in tokyo', now)).toMatchObject({ value: '5:00 PM' });
	});
	it('follows daylight saving', async () => {
		const july = new Date('2026-07-15T08:00:00Z');
		expect(await run('9am london to utc', july)).toMatchObject({ value: '8:00 AM' });
		expect(await run('9am london to utc', now)).toMatchObject({ value: '9:00 AM' });
	});
});

describe('day counts', () => {
	it('rolls a year-less date forward for "until"', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		expect(await run('days until 1 jan')).toMatchObject({ value: '8 days (1 week, 1 day)' });
		expect(await run('days since 25 dec')).toMatchObject({
			value: '364 days (52 weeks)'
		});
		expect(await run('days until 2027-01-01')).toMatchObject({
			value: '8 days (1 week, 1 day)'
		});
	});
});
