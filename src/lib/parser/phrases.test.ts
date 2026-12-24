import { describe, expect, it } from 'vitest';
import { parse } from './parse.ts';

describe('percentage sentences', () => {
	it.each([
		['20% off 1500', { op: 'off', pct: 20, base: 1500 }],
		['what is 12.5 percent off of ₹2,000?', { op: 'off', pct: 12.5, base: 2000 }],
		['what % of 80 is 20', { op: 'ratio', part: 20, whole: 80 }],
		['20 is what % of 80', { op: 'ratio', part: 20, whole: 80 }],
		['20 as % of 80', { op: 'ratio', part: 20, whole: 80 }],
		['20 of 80 as %', { op: 'ratio', part: 20, whole: 80 }],
		['20 out of 80 in percent', { op: 'ratio', part: 20, whole: 80 }],
		['% change 80 to 100', { op: 'change', from: 80, to: 100 }],
		['percent change from 100 to 80', { op: 'change', from: 100, to: 80 }],
		['80 to 100 % change', { op: 'change', from: 80, to: 100 }],
		['20% off 2 lakh', { op: 'off', pct: 20, base: 200000 }]
	])('%s', (q, expected) => {
		expect(parse(q)).toEqual({ kind: 'percent', ...expected });
	});

	it('leaves the older percentage arithmetic alone', () => {
		expect(parse('15% of 240').kind).toBe('expression');
		expect(parse('1500 + 18%').kind).toBe('expression');
		expect(parse('20 % 3').kind).toBe('expression');
		expect(parse('12 km to mi').kind).toBe('convert');
	});
});

describe('GST sentences', () => {
	it.each([
		['18% gst on 1000', 'exclusive', 1000],
		['gst 18% on 1000', 'exclusive', 1000],
		['add 18% GST to ₹1,000', 'exclusive', 1000],
		['1000 + 18% gst', 'exclusive', 1000],
		['1000 + gst @ 18%', 'exclusive', 1000],
		['18% gst in 1180', 'inclusive', 1180],
		['18% gst included in 1180', 'inclusive', 1180],
		['remove 18% gst from 1180', 'inclusive', 1180],
		['1180 incl. 18% gst', 'inclusive', 1180],
		['1180 - 18% gst', 'inclusive', 1180]
	])('%s', (q, mode, amount) => {
		expect(parse(q)).toEqual({ kind: 'gst', mode, rate: 18, amount });
	});
});

describe('time zone sentences', () => {
	it.each(['now in tokyo', 'time in Tokyo', 'what time is it in tokyo?', 'tokyo time'])(
		'%s',
		(q) => {
			expect(parse(q)).toMatchObject({ kind: 'time', time: null, to: { id: 'Asia/Tokyo' } });
		}
	);
	it('reads a clock time with source and target', () => {
		expect(parse('3pm ist to pst')).toMatchObject({
			kind: 'time',
			time: { hour: 15, minute: 0 },
			from: { id: 'Asia/Kolkata' },
			to: { id: 'America/Los_Angeles' }
		});
		expect(parse('12:30 am london in new york')).toMatchObject({
			time: { hour: 0, minute: 30 },
			from: { id: 'Europe/London' },
			to: { id: 'America/New_York' }
		});
		expect(parse('noon utc to india')).toMatchObject({ time: { hour: 12, minute: 0 } });
	});
	it('allows either side to be omitted (local)', () => {
		expect(parse('15:00 to utc')).toMatchObject({ from: null, to: { id: 'UTC' } });
		expect(parse('3pm jst')).toMatchObject({ from: { id: 'Asia/Tokyo' }, to: null });
	});
	it('names an unknown target zone', () => {
		expect(parse('3pm ist to atlantis')).toMatchObject({
			kind: 'error',
			message: 'Unknown time zone: atlantis'
		});
	});
	it('ignores input that is not about time', () => {
		for (const q of ['5 in to cm', '10 min to s', '13pm ist to pst', 'screen time', '3 to hex'])
			expect(parse(q).kind).not.toBe('time');
	});
});

describe('day counts', () => {
	it('days until / since / between', () => {
		expect(parse('days until 2027-01-01')).toMatchObject({
			subkind: 'difference',
			startDate: 'today',
			endDate: '2027-01-01',
			roll: 'forward'
		});
		expect(parse('how many days since 1 jan')).toMatchObject({ roll: 'back', endDate: 'today' });
		expect(parse('days between 2026-01-01 and 2026-02-01')).toMatchObject({
			startDate: '2026-01-01',
			endDate: '2026-02-01'
		});
	});
});
