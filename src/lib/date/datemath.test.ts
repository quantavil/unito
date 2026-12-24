import { describe, expect, it } from 'vitest';
import {
	addDuration,
	addSpan,
	gapLabel,
	clockDiffMinutes,
	diffDaysLabel,
	durationLabel,
	formatLongDate,
	resolveDate
} from './datemath';

describe('resolveDate', () => {
	it('parses ISO dates in local time (no UTC day shift)', () => {
		const d = resolveDate('2026-07-18')!;
		expect(d.getFullYear()).toBe(2026);
		expect(d.getMonth()).toBe(6); // July
		expect(d.getDate()).toBe(18);
	});

	it('defaults year-less dates to the current year, not 2001', () => {
		const d = resolveDate('may 5')!;
		expect(d).not.toBeNull();
		expect(d.getFullYear()).toBe(new Date().getFullYear());
		expect(d.getMonth()).toBe(4); // May
		expect(d.getDate()).toBe(5);
	});

	it('handles today/tomorrow/yesterday at local midnight', () => {
		const today = resolveDate('today')!;
		expect(today.getHours()).toBe(0);
		const tomorrow = resolveDate('tomorrow')!;
		expect(Math.round((tomorrow.getTime() - today.getTime()) / 86400000)).toBe(1);
		const yesterday = resolveDate('yesterday')!;
		expect(Math.round((yesterday.getTime() - today.getTime()) / 86400000)).toBe(-1);
	});

	it('returns null for garbage', () => {
		expect(resolveDate('not a date')).toBeNull();
		expect(resolveDate('')).toBeNull();
	});
});

describe('diffDaysLabel', () => {
	it('formats spans with weeks + days', () => {
		expect(diffDaysLabel(resolveDate('2026-07-18')!, resolveDate('2026-09-01')!)).toBe(
			'45 days (6 weeks, 3 days)'
		);
	});
	it('singularizes one day', () => {
		expect(diffDaysLabel(resolveDate('2026-07-18')!, resolveDate('2026-07-19')!)).toBe('1 day');
	});
	it('signs negative spans', () => {
		expect(diffDaysLabel(resolveDate('2026-07-19')!, resolveDate('2026-07-18')!)).toBe('-1 day');
	});
	it('omits the days remainder on exact weeks', () => {
		expect(diffDaysLabel(resolveDate('2026-07-18')!, resolveDate('2026-08-01')!)).toBe(
			'14 days (2 weeks)'
		);
	});
});

describe('addDuration', () => {
	it('adds and subtracts across unit kinds', () => {
		const base = resolveDate('2026-07-18')!;
		expect(formatLongDate(addDuration(base, 45, 'day', '+'))).toContain('September 1, 2026');
		expect(formatLongDate(addDuration(base, 3, 'week', '-'))).toContain('June 27, 2026');
		expect(formatLongDate(addDuration(base, 1, 'month', '+'))).toContain('August 18, 2026');
		expect(formatLongDate(addDuration(base, 1, 'year', '-'))).toContain('July 18, 2025');
	});
});

describe('invalid dates', () => {
	it('rejects days that do not exist rather than rolling them forward', () => {
		expect(resolveDate('2026-02-30')).toBeNull();
		expect(resolveDate('feb 30 2026')).toBeNull();
		expect(resolveDate('2026-02-29')).toBeNull(); // 2026 is not a leap year
		expect(resolveDate('2026-04-31')).toBeNull();
	});
	it('still accepts the real ones', () => {
		expect(resolveDate('2026-02-28')).not.toBeNull();
		expect(resolveDate('2028-02-29')).not.toBeNull();
		expect(resolveDate('feb 29 2028')).not.toBeNull();
	});
});

describe('time difference', () => {
	it('measures clock times, wrapping past midnight', () => {
		expect(clockDiffMinutes('09:30', '18:15')).toBe(525);
		expect(clockDiffMinutes('22:00', '06:00')).toBe(480);
		expect(clockDiffMinutes('09:00', '09:00')).toBe(0);
		expect(clockDiffMinutes('', '09:00')).toBeNull();
	});
	it('spells out hours and minutes', () => {
		expect(durationLabel(525)).toBe('8 hours, 45 minutes');
		expect(durationLabel(60)).toBe('1 hour');
		expect(durationLabel(1)).toBe('1 minute');
		expect(durationLabel(0)).toBe('0 minutes');
	});
});

describe('date and time together', () => {
	const at = (d: Date) => [d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()];

	it('adds a mixed amount and rolls over midnight', () => {
		const start = new Date(2026, 11, 24, 20, 20);
		expect(at(addSpan(start, { hours: 5 }, '+'))).toEqual([12, 25, 1, 20]);
		expect(at(addSpan(start, { days: 1, hours: 1.5, minutes: 10 }, '+'))).toEqual([12, 25, 22, 0]);
		expect(at(addSpan(start, { weeks: 1, minutes: 30 }, '-'))).toEqual([12, 17, 19, 50]);
	});
	it('stays inside a shorter month', () => {
		const jan31 = new Date(2026, 0, 31);
		expect(at(addSpan(jan31, { months: 1 }, '+'))).toEqual([2, 28, 0, 0]);
		expect(at(addDuration(new Date(2028, 1, 29), 1, 'year', '+'))).toEqual([2, 28, 0, 0]);
	});
	it('labels gaps with and without a time part', () => {
		expect(gapLabel(510)).toBe('8 hours, 30 minutes');
		expect(gapLabel(1440 + 90)).toBe('1 day, 1 hour, 30 minutes');
		expect(gapLabel(30 * 1440)).toBe('30 days (4 weeks, 2 days)');
		expect(gapLabel(-60)).toBe('-1 hour');
		expect(gapLabel(0)).toBe('0 days');
	});
});
