/**
 * Shared date-math helpers used by both the smart bar (engine.ts) and the
 * Date panel (DatePanel.svelte) so the two can never drift apart.
 */

export type DurationUnit = 'day' | 'workday' | 'week' | 'month' | 'year';

const LONG_DATE: Intl.DateTimeFormatOptions = {
	weekday: 'long',
	year: 'numeric',
	month: 'long',
	day: 'numeric'
};

/** Local midnight today. */
function startOfToday(): Date {
	const d = new Date();
	d.setHours(0, 0, 0, 0);
	return d;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const RELATIVE_DAY = new RegExp(`^(next|last) (${WEEKDAYS.join('|')})$`);

/**
 * Parse a user date string to a local-midnight Date, or null if unparseable.
 * - today/tomorrow/yesterday and next/last <weekday> relative to local time
 * - ISO YYYY-MM-DD is built in local time (avoids the UTC-midnight day shift
 *   that `new Date("2026-07-18")` causes in negative-offset timezones)
 * - year-less strings like "may 5" default to the current year rather than the
 *   V8 fallback of 2001
 */
export function resolveDate(str: string): Date | null {
	const clean = str.trim().toLowerCase();
	if (!clean) return null;

	if (clean === 'today') return startOfToday();
	if (clean === 'tomorrow') {
		const d = startOfToday();
		d.setDate(d.getDate() + 1);
		return d;
	}
	if (clean === 'yesterday') {
		const d = startOfToday();
		d.setDate(d.getDate() - 1);
		return d;
	}

	const relative = clean.match(RELATIVE_DAY);
	if (relative) {
		const d = startOfToday();
		const back = relative[1] === 'last';
		const gap = (WEEKDAYS.indexOf(relative[2]) - d.getDay()) * (back ? -1 : 1);
		// always a different day: "next friday" on a Friday is a week away
		d.setDate(d.getDate() + ((gap + 7) % 7 || 7) * (back ? -1 : 1));
		return d;
	}

	const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (iso) {
		const d = new Date(+iso[1], +iso[2] - 1, +iso[3]);
		// Date rolls overflow forward, so "2026-02-30" would silently become
		// March 2. A day that didn't survive the round trip never existed.
		return d.getMonth() === +iso[2] - 1 && d.getDate() === +iso[3] ? d : null;
	}

	// validate against the raw string first so garbage ("not a date") is rejected;
	// V8 would happily read a year out of "not a date 2026" otherwise.
	const d = new Date(str);
	if (isNaN(d.getTime())) return null;

	// year-less strings ("may 5"): re-parse with the current year appended so
	// "feb 29" lands on Feb 29 in a leap year rather than defaulting to V8's 2001
	// and rolling over to March 1.
	if (!/\d{4}/.test(str)) {
		const withYear = new Date(`${str} ${new Date().getFullYear()}`);
		if (!isNaN(withYear.getTime())) {
			withYear.setHours(0, 0, 0, 0);
			return sameDayAsWritten(str, withYear) ? withYear : null;
		}
		d.setFullYear(new Date().getFullYear());
	}
	d.setHours(0, 0, 0, 0);
	return sameDayAsWritten(str, d) ? d : null;
}

/** Reject word dates that Date rolled over ("feb 30 2026" -> Mar 2). */
function sameDayAsWritten(str: string, d: Date): boolean {
	const day = str.match(/\b(\d{1,2})\b(?!:)/);
	return !day || d.getDate() === +day[1];
}

/** e.g. "Friday, December 25, 2026" */
export function formatLongDate(d: Date): string {
	return d.toLocaleDateString('en-US', LONG_DATE);
}

/** base ± (val × unit), returned as a new Date. */
export function addDuration(base: Date, val: number, unit: DurationUnit, op: '+' | '-'): Date {
	const mult = op === '-' ? -1 : 1;
	const n = (Number(val) || 0) * mult;
	const d = new Date(base);
	if (unit === 'day') d.setDate(d.getDate() + n);
	else if (unit === 'workday') return addWorkdays(base, n);
	else if (unit === 'week') d.setDate(d.getDate() + n * 7);
	else {
		// 31 Jan + 1 month is the end of February, not early March
		const day = d.getDate();
		d.setDate(1);
		d.setMonth(d.getMonth() + (unit === 'year' ? n * 12 : n));
		d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
	}
	return d;
}

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : word + 's'}`;

/** Signed span between two dates, e.g. "45 days (6 weeks, 3 days)" or "-2 days". */
export function diffDaysLabel(start: Date, end: Date): string {
	const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
	const absDays = Math.abs(diffDays);

	let label = plural(absDays, 'day');
	if (absDays >= 7) {
		const weeks = Math.floor(absDays / 7);
		const remDays = absDays % 7;
		label += ` (${plural(weeks, 'week')}${remDays > 0 ? `, ${plural(remDays, 'day')}` : ''})`;
	}
	return diffDays < 0 ? `-${label}` : label;
}

/** A "HH:MM" clock time moved by some minutes, with the day it lands on. */
export function shiftClock(start: string, minutes: number) {
	const m = start.match(/^(\d{2}):(\d{2})/);
	if (!m || !Number.isFinite(minutes)) return null;
	const total = +m[1] * 60 + +m[2] + Math.round(minutes);
	const days = Math.floor(total / 1440);
	const [hour, minute] = [Math.floor((total - days * 1440) / 60), ((total % 60) + 60) % 60];
	const mm = String(minute).padStart(2, '0');
	const note =
		days === 0
			? ''
			: days === 1
				? 'next day'
				: days === -1
					? 'previous day'
					: `${Math.abs(days)} days ${days > 0 ? 'later' : 'earlier'}`;
	return {
		time: `${hour % 12 || 12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`,
		time24: `${String(hour).padStart(2, '0')}:${mm}`,
		note
	};
}

/** Minutes from one "HH:MM" clock time to the next; an earlier end is the following day. */
export function clockDiffMinutes(start: string, end: string): number | null {
	const toMinutes = (s: string) => {
		const m = s.match(/^(\d{2}):(\d{2})/);
		return m ? +m[1] * 60 + +m[2] : null;
	};
	const a = toMinutes(start);
	const b = toMinutes(end);
	return a === null || b === null ? null : (b - a + 1440) % 1440;
}

/** e.g. "8 hours, 45 minutes" */
export function durationLabel(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	const parts = [];
	if (h) parts.push(plural(h, 'hour'));
	if (m || !h) parts.push(plural(m, 'minute'));
	return parts.join(', ');
}

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** Step `n` Monday-to-Friday days from `base`; holidays are not known. */
function addWorkdays(base: Date, n: number): Date {
	const d = new Date(base);
	const step = n < 0 ? -1 : 1;
	let left = Math.abs(Math.trunc(n));
	if (!left) return d;
	// a weekend start counts from the working day behind it
	while (isWeekend(d)) d.setDate(d.getDate() - step);
	// whole weeks first, so a huge amount can't stall the page
	d.setDate(d.getDate() + step * Math.floor(left / 5) * 7);
	left %= 5;
	while (left) {
		d.setDate(d.getDate() + step);
		if (!isWeekend(d)) left--;
	}
	return d;
}

/** Monday-to-Friday days from `first` through `last`, both counted. */
function countWorkdays(first: Date, last: Date): number {
	const days = Math.round((last.getTime() - first.getTime()) / 86400000) + 1;
	let count = Math.floor(days / 7) * 5;
	for (let i = 0; i < days % 7; i++) {
		const d = new Date(first);
		d.setDate(d.getDate() + i);
		if (!isWeekend(d)) count++;
	}
	return count;
}

/**
 * Signed working days between two dates. By default both ends count (as in a
 * spreadsheet's NETWORKDAYS); "until" and "since" leave the start date out.
 */
export function diffWorkdaysLabel(start: Date, end: Date, skipStart = false): string {
	const reversed = start > end;
	const [first, last] = reversed ? [end, start] : [start, end];
	let count = countWorkdays(first, last);
	if (skipStart && !isWeekend(start)) count--;
	return `${reversed && count ? '-' : ''}${plural(count, 'working day')}`;
}

/** Completed years, months and days from a birth date, or null if it's ahead. */
export function ageBetween(birth: Date, on: Date) {
	if (birth > on) return null;
	// counted from the birth date each time, so end-of-month clamping never accumulates
	const after = (months: number) => addDuration(birth, months, 'month', '+');
	let months = (on.getFullYear() - birth.getFullYear()) * 12 + on.getMonth() - birth.getMonth();
	if (after(months) > on) months--;
	const days = Math.round((on.getTime() - after(months).getTime()) / 86400000);
	const years = Math.floor(months / 12);
	return {
		label: [plural(years, 'year'), plural(months % 12, 'month'), plural(days, 'day')].join(', '),
		totalDays: Math.round((on.getTime() - birth.getTime()) / 86400000)
	};
}

export interface Span {
	years?: number;
	months?: number;
	weeks?: number;
	days?: number;
	workdays?: number;
	hours?: number;
	minutes?: number;
}

/** Move a date and time by a mixed amount, largest unit first. */
export function addSpan(base: Date, span: Span, op: '+' | '-'): Date {
	const units = [
		['year', span.years],
		['month', span.months],
		['week', span.weeks],
		['day', span.days],
		['workday', span.workdays]
	] as const;
	const d = units.reduce((at, [unit, n]) => (n ? addDuration(at, n, unit, op) : at), base);
	const clock = Math.round((span.hours ?? 0) * 60 + (span.minutes ?? 0));
	const moved = new Date(d);
	moved.setMinutes(moved.getMinutes() + (op === '-' ? -clock : clock));
	return moved;
}

/**
 * Signed gap between two wall-clock timestamps in minutes: whole days read like
 * diffDaysLabel, anything else as "2 days, 5 hours, 30 minutes".
 */
export function gapLabel(minutes: number): string {
	const abs = Math.abs(minutes);
	const days = Math.floor(abs / 1440);
	const rest = abs % 1440;
	const label = !rest
		? diffDaysLabel(new Date(0), new Date(days * 86400000))
		: [days ? plural(days, 'day') : '', durationLabel(rest)].filter(Boolean).join(', ');
	return minutes < 0 ? `-${label}` : label;
}
