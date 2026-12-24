import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { parse } from '../parser/parse.ts';
import { evaluateParsed, loadEngine } from './engine.ts';

beforeAll(async () => {
	await loadEngine();
});
afterEach(() => vi.useRealTimers());

const run = (q: string) => evaluateParsed(parse(q), 'auto', 6);
const value = async (q: string) => {
	const r = await run(q);
	if (!r.ok) throw new Error(`${q}: ${r.error}`);
	return r.value;
};
/** Thursday 24 December 2026, local noon. */
const onChristmasEve = () =>
	vi.useFakeTimers({ now: new Date(2026, 11, 24, 12), toFake: ['Date'] });

describe('clock differences', () => {
	it.each([
		['9am to 5:30pm', '8 hours, 30 minutes'],
		['9:30 - 18:15', '8 hours, 45 minutes'],
		['from 22:00 till 06:00', '8 hours'],
		['time between 9am and 5pm', '8 hours']
	])('%s', async (q, expected) => {
		expect(await value(q)).toBe(expected);
	});
	it('leaves zone conversions alone', () => {
		expect(parse('3pm to utc').kind).toBe('time');
		expect(parse('15:00 ist to pst').kind).toBe('time');
		expect(parse('3pm tomorrow ist to pst')).toMatchObject({ kind: 'time', dayOffset: 1 });
	});
});

describe('adding to a clock time', () => {
	it.each([
		['8:20pm + 5 hr', '1:20 AM'],
		['8:20 pm plus 5 hours and 15 minutes', '1:35 AM'],
		['9am - 45 min', '8:15 AM'],
		['23:30 + 1h 30m', '1:00 AM'],
		['noon + 1.5 hours', '1:30 PM'],
		['5 hours after 8:20pm', '1:20 AM'],
		['45 min before 12am', '11:15 PM']
	])('%s', async (q, expected) => {
		expect(await value(q)).toBe(expected);
	});
	it('says which day it lands on', async () => {
		const later = await run('8:20pm + 5 hr');
		expect(later.ok && later.multi?.[0].unit).toBe('next day');
		const earlier = await run('1am - 50 hr');
		expect(earlier.ok && earlier.multi?.[0].unit).toBe('3 days earlier');
	});
	it('needs a duration, not any number', () => {
		expect(parse('8:20pm + 5').kind).not.toBe('clock_add');
		expect(parse('9:30 - 18:15').kind).toBe('clock_diff');
		expect(parse('5 hr + 30 min').kind).not.toBe('clock_add');
	});
});

describe('money', () => {
	it.each([
		['emi 5 lakh at 9% for 5 years', '10379.18'],
		['emi 1200 at 0% for 12 months', '100'],
		['sip 5000 at 12% for 10 years', '1161695.38'],
		['1200 split 4', '300'],
		['split 1000 between 3', '333.33'],
		['10% tip on 850', '935'],
		['850 + 10% tip', '935']
	])('%s', async (q, expected) => {
		expect(await value(q)).toBe(expected);
	});
	it('refuses impossible sums', async () => {
		expect((await run('1200 split 0')).ok).toBe(false);
		expect((await run('emi 100 at 9% for 0 months')).ok).toBe(false);
	});
});

describe('dates', () => {
	it.each([
		['working days between 2026-01-01 and 2026-01-31', '22 working days'],
		['business days from 2026-12-26 to 2026-12-27', '0 working days'],
		['working days until 2026-12-31', '5 working days'],
		['today + 10 working days', 'Thursday, January 7, 2027'],
		['2026-12-26 + 1 working day', 'Monday, December 28, 2026'],
		['2026-12-28 - 1 business day', 'Friday, December 25, 2026'],
		['next friday', 'Friday, December 25, 2026'],
		['next thursday', 'Thursday, December 31, 2026'],
		['last thursday', 'Thursday, December 17, 2026'],
		['days until next monday', '4 days'],
		['age 1995-03-12', '31 years, 9 months, 12 days'],
		['born on 31 january 2026', '0 years, 10 months, 24 days']
	])('%s', async (q, expected) => {
		onChristmasEve();
		expect(await value(q)).toBe(expected);
	});
	it('asks for the birth year and rejects the future', async () => {
		onChristmasEve();
		expect((await run('age 12 march')).ok).toBe(false);
		expect((await run('age 2030-01-01')).ok).toBe(false);
	});
});

describe('words, fractions and BMI', () => {
	it.each([
		['12 lakh in words', 'twelve lakh'],
		['1234 to words', 'one thousand two hundred thirty-four'],
		['half of 300', '150'],
		['double 45', '90'],
		['a quarter of 10 kg to g', '2500'],
		['bmi 70 kg 175 cm', '22.9'],
		["bmi 154 lb 5'10", '22.1']
	])('%s', async (q, expected) => {
		expect(await value(q)).toBe(expected);
	});
});

describe('errors', () => {
	it('never shows engine internals', async () => {
		const r = await run('[1,2] + [1,2,3]');
		expect(r).toEqual({ ok: false, error: "Couldn't work that out. Check the expression." });
	});
});
