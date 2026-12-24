/**
 * Whole-sentence smart-bar idioms: percentages, GST, money sums, BMI, clock
 * differences and time zones. Each
 * detector returns null unless the entire query matches, so ordinary
 * conversions and arithmetic are never intercepted.
 */
import { findZone, type Zone } from '../date/timezone.ts';

export type PercentParsed =
	| { kind: 'percent'; op: 'off'; pct: number; base: number }
	| { kind: 'percent'; op: 'ratio'; part: number; whole: number }
	| { kind: 'percent'; op: 'change'; from: number; to: number };

export interface GstParsed {
	kind: 'gst';
	rate: number;
	amount: number;
	/** exclusive: tax is added to amount; inclusive: amount already contains it */
	mode: 'exclusive' | 'inclusive';
}

export interface TimeParsed {
	kind: 'time';
	/** null = now */
	time: { hour: number; minute: number } | null;
	/** null = the viewer's local zone */
	from: Zone | null;
	to: Zone | null;
	/** "tomorrow" / "yesterday" in the source zone */
	dayOffset?: 1 | -1;
}

/** Time from one clock time to the next, both "HH:MM". */
export interface ClockDiffParsed {
	kind: 'clock_diff';
	start: string;
	end: string;
}

/** A clock time moved forwards (or back, when `minutes` is negative). */
export interface ClockAddParsed {
	kind: 'clock_add';
	start: string;
	minutes: number;
}

export type MoneyParsed =
	| { kind: 'loan'; op: 'emi' | 'sip'; amount: number; rate: number; months: number }
	| { kind: 'split'; amount: number; people: number }
	| { kind: 'tip'; amount: number; rate: number };

export interface BmiParsed {
	kind: 'bmi';
	kg: number;
	metres: number;
}

const N = String.raw`(?:(?:₹|\$|€|£|rs\.?)\s*)?(-?(?:\d[\d,]*(?:\.\d+)?|\.\d+))`;
const PCT = String.raw`(?:%|percent(?:age)?|pct)`;
const RATE = String.raw`(\d+(?:\.\d+)?)\s*${PCT}`;

const num = (s: string) => parseFloat(s.replace(/,/g, ''));
const full = (body: string) => new RegExp(`^${body}$`, 'i');

/** Patterns mapped to the order of their two number captures. */
type Form = readonly [RegExp, swapped?: boolean];

const OFF = full(String.raw`(?:what(?:'s| is)\s+)?${RATE}\s+off(?:\s+of)?\s+${N}`);

// captures (part, whole); `swapped` means (whole, part)
const RATIO: readonly Form[] = [
	[full(String.raw`what\s+${PCT}\s+of\s+${N}\s+is\s+${N}`), true],
	[full(String.raw`${N}\s+is\s+what\s+${PCT}\s+of\s+${N}`)],
	[full(String.raw`${N}\s+as\s+(?:a\s+)?${PCT}\s+of\s+${N}`)],
	[full(String.raw`${N}\s+(?:out\s+)?of\s+${N}\s+(?:as|in|to)\s+(?:a\s+)?${PCT}`)]
];

const CHANGE: readonly Form[] = [
	[
		full(
			String.raw`${PCT}\s+(?:change|difference|increase|decrease)\s+(?:from\s+)?${N}\s+to\s+${N}`
		)
	],
	[full(String.raw`(?:from\s+)?${N}\s+to\s+${N}\s+(?:as\s+)?${PCT}\s+change`)]
];

export function detectPercent(q: string): PercentParsed | null {
	const off = q.match(OFF);
	if (off) return { kind: 'percent', op: 'off', pct: num(off[1]), base: num(off[2]) };
	for (const [re, swapped] of RATIO) {
		const m = q.match(re);
		if (!m) continue;
		const [a, b] = [num(m[1]), num(m[2])];
		return { kind: 'percent', op: 'ratio', part: swapped ? b : a, whole: swapped ? a : b };
	}
	for (const [re] of CHANGE) {
		const m = q.match(re);
		if (m) return { kind: 'percent', op: 'change', from: num(m[1]), to: num(m[2]) };
	}
	return null;
}

// captures (rate, amount); `swapped` means (amount, rate)
const GST_EXCLUSIVE: readonly Form[] = [
	[full(String.raw`(?:add\s+)?${RATE}\s+gst\s+(?:on|to)\s+${N}`)],
	[full(String.raw`(?:add\s+)?gst\s*(?:@\s*)?${RATE}\s+(?:on|to)\s+${N}`)],
	[full(String.raw`${N}\s*\+\s*${RATE}\s+gst`), true],
	[full(String.raw`${N}\s*\+\s*gst\s*(?:@\s*)?${RATE}`), true]
];
const GST_INCLUSIVE: readonly Form[] = [
	[full(String.raw`${RATE}\s+gst\s+(?:(?:included\s+)?in|inclusive(?:\s+of)?)\s+${N}`)],
	[full(String.raw`(?:remove|reverse)\s+${RATE}\s+gst\s+(?:from|on)\s+${N}`)],
	[full(String.raw`${N}\s+(?:incl\.?|including|inclusive\s+of)\s+${RATE}\s+gst`), true],
	[full(String.raw`${N}\s*-\s*${RATE}\s+gst`), true]
];

export function detectGst(q: string): GstParsed | null {
	for (const [mode, forms] of [
		['exclusive', GST_EXCLUSIVE],
		['inclusive', GST_INCLUSIVE]
	] as const) {
		for (const [re, swapped] of forms) {
			const m = q.match(re);
			if (!m) continue;
			const [a, b] = [num(m[1]), num(m[2])];
			return { kind: 'gst', mode, rate: swapped ? b : a, amount: swapped ? a : b };
		}
	}
	return null;
}

const LOAN = full(
	String.raw`(?:calculate\s+)?(emi|sip)(?:\s+(?:on|for|of))?\s+${N}\s+(?:(?:per|a)\s+month\s+|monthly\s+)?(?:at|@)\s*${RATE}(?:\s*(?:p\.?a\.?|per\s+(?:year|annum)))?\s+(?:for|over)\s+(\d+(?:\.\d+)?)\s*(years?|yrs?|y|months?|mos?)`
);
const SPLIT: readonly RegExp[] = [
	full(
		String.raw`${N}\s+split\s+(?:(?:between|among|by|into)\s+)?(\d+)(?:\s+(?:ways|people|persons))?`
	),
	full(String.raw`split\s+${N}\s+(?:between|among|by|into)\s+(\d+)(?:\s+(?:ways|people|persons))?`)
];
const TIP: readonly Form[] = [
	[full(String.raw`${RATE}\s+tip\s+(?:on|for)\s+${N}`)],
	[full(String.raw`tip\s+${RATE}\s+(?:on|for)\s+${N}`)],
	[full(String.raw`${N}\s*\+\s*${RATE}\s+tip`), true]
];

export function detectMoney(q: string): MoneyParsed | null {
	const loan = q.match(LOAN);
	if (loan) {
		const [, op, amount, rate, term, unit] = loan;
		return {
			kind: 'loan',
			op: op.toLowerCase() as 'emi' | 'sip',
			amount: num(amount),
			rate: num(rate),
			months: Math.round(Number(term) * (/^y/i.test(unit) ? 12 : 1))
		};
	}
	for (const re of SPLIT) {
		const m = q.match(re);
		if (m) return { kind: 'split', amount: num(m[1]), people: Number(m[2]) };
	}
	for (const [re, swapped] of TIP) {
		const m = q.match(re);
		if (!m) continue;
		const [a, b] = [num(m[1]), num(m[2])];
		return { kind: 'tip', rate: swapped ? b : a, amount: swapped ? a : b };
	}
	return null;
}

const WEIGHT = /(\d+(?:\.\d+)?)\s*(kgs?|lbs?)(?![a-z])/i;
const HEIGHT =
	/(\d+(?:\.\d+)?)\s*(cm|m|ft|feet|foot)(?![a-z])(?:\s*(\d+(?:\.\d+)?)\s*(?:in|inches)(?![a-z]))?/i;

/** "bmi 70 kg 175 cm", in either order; feet and inches must already be spelled "ft"/"in". */
export function detectBmi(q: string): BmiParsed | null {
	const body = q.match(/^bmi(?:\s+(?:of|for))?\s+(.+)$/i)?.[1];
	const weight = body?.match(WEIGHT);
	if (!body || !weight) return null;
	const rest = body.replace(weight[0], ' ');
	const height = rest.match(HEIGHT);
	// anything left over means this isn't the sentence it looks like
	if (!height || !/^(?:\s|,|and)*$/i.test(rest.replace(height[0], ''))) return null;

	const [, h, unit, inches] = height;
	const scale = unit.toLowerCase() === 'cm' ? 0.01 : unit.toLowerCase() === 'm' ? 1 : 0.3048;
	if (inches && scale !== 0.3048) return null;
	return {
		kind: 'bmi',
		kg: Number(weight[1]) * (/^lb/i.test(weight[2]) ? 0.45359237 : 1),
		metres: Number(h) * scale + Number(inches ?? 0) * 0.0254
	};
}

const NOW_IN = [
	/^(?:what(?:'s| is)?\s+(?:the\s+)?)?(?:current\s+)?time\s+(?:is\s+it\s+)?(?:now\s+)?in\s+(.+)$/i,
	/^now\s+(?:in|to)\s+(.+)$/i,
	/^(.+?)\s+time(?:\s+now)?$/i
];
// a clock time needs am/pm or a colon, so bare numbers never read as times
const CLOCK =
	/^(?:(\d{1,2})(?::(\d{2}))?\s*(am|pm)|(\d{1,2}):(\d{2})|(noon|midnight))(?![a-z0-9])\s*(.*)$/i;

function parseClock(m: RegExpMatchArray): { hour: number; minute: number } | null {
	const [, h12, m12, half, h24, m24, word] = m;
	if (word) return { hour: word.toLowerCase() === 'noon' ? 12 : 0, minute: 0 };
	if (half) {
		const hour = Number(h12);
		const minute = Number(m12 ?? 0);
		if (hour < 1 || hour > 12 || minute > 59) return null;
		return { hour: (hour % 12) + (half.toLowerCase() === 'pm' ? 12 : 0), minute };
	}
	const hour = Number(h24);
	const minute = Number(m24);
	return hour > 23 || minute > 59 ? null : { hour, minute };
}

const hhmm = (t: { hour: number; minute: number }) =>
	[t.hour, t.minute].map((n) => String(n).padStart(2, '0')).join(':');

/** "9am to 5:30pm", "from 22:00 till 06:00", "time between 9am and 5pm". */
function detectClockDiff(q: string): ClockDiffParsed | null {
	const lead = q.match(/^(?:(?:time|hours)\s+)?(from|between)\s+/i);
	const first = q.slice(lead?.[0].length ?? 0).match(CLOCK);
	if (!first) return null;
	const joiner =
		lead?.[1].toLowerCase() === 'between'
			? /^and\s+(.+)$/i
			: /^(?:(?:to|till|until)\s+|[-–]\s*)(.+)$/i;
	const second = first[7].match(joiner)?.[1].match(CLOCK);
	if (!second || second[7]) return null;
	const [start, end] = [parseClock(first), parseClock(second)];
	return start && end ? { kind: 'clock_diff', start: hhmm(start), end: hhmm(end) } : null;
}

const DURATION_PART = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)(?![a-z])/gi;

/** "5 hr", "1h 30m", "2 hours and 15 minutes" in minutes; null if anything else is in there. */
function parseDuration(s: string): number | null {
	let minutes = 0;
	let parts = 0;
	const rest = s.replace(DURATION_PART, (_, n: string, unit: string) => {
		parts++;
		minutes += Number(n) * (/^h/i.test(unit) ? 60 : 1);
		return '';
	});
	return parts && /^(?:\s|,|and)*$/i.test(rest) ? minutes : null;
}

/** "8:20pm + 5 hr", "9am - 45 min", "5 hours after 8:20pm". */
function detectClockAdd(q: string): ClockAddParsed | null {
	const worded = q.match(/^(.+?)\s+(after|from|before)\s+(.+)$/i);
	let start: string;
	let amount: string;
	let sign: number;
	if (worded) {
		[, amount, , start] = worded;
		sign = worded[2].toLowerCase() === 'before' ? -1 : 1;
		const clock = start.match(CLOCK);
		if (!clock || clock[7]) return null;
	} else {
		const clock = q.match(CLOCK);
		const sum = clock?.[7].match(/^(\+|-|–|plus\s|minus\s)\s*(.+)$/i);
		if (!clock || !sum) return null;
		start = q.slice(0, q.length - clock[7].length);
		sign = /^(\+|plus)/i.test(sum[1]) ? 1 : -1;
		amount = sum[2];
	}
	const time = parseClock(start.trim().match(CLOCK)!);
	const minutes = parseDuration(amount);
	return time && minutes !== null
		? { kind: 'clock_add', start: hhmm(time), minutes: sign * minutes }
		: null;
}

export function detectTime(
	q: string
): TimeParsed | ClockDiffParsed | ClockAddParsed | { kind: 'error'; message: string } | null {
	for (const re of NOW_IN) {
		const zone = findZone(q.match(re)?.[1] ?? '');
		if (zone) return { kind: 'time', time: null, from: null, to: zone };
	}

	const sum = detectClockDiff(q) ?? detectClockAdd(q);
	if (sum) return sum;

	const day = q.match(/(?:^|\s)(today|tomorrow|yesterday)(?=\s|$)/i);
	const dayWord = day?.[1].toLowerCase();
	const dayOffset = dayWord === 'tomorrow' ? 1 : dayWord === 'yesterday' ? -1 : null;
	const clock = (day ? q.replace(day[0], '').trim() : q).match(CLOCK);
	if (!clock) return null;
	const time = parseClock(clock);
	if (!time) return null;

	// "[from] [to|in target]"
	const rest = /^(.*?)(?:(?:^|\s+)(?:to|in)\s+(.+))?$/i.exec(clock[7].trim())!;
	const [, fromName, toName] = rest;
	const from = fromName ? findZone(fromName) : null;
	if (fromName && !from) return null;
	const to = toName ? findZone(toName) : null;
	if (toName && !to)
		return from ? { kind: 'error', message: `Unknown time zone: ${toName}` } : null;
	if (!from && !to) return null;
	return { kind: 'time', time, from, to, ...(dayOffset ? { dayOffset } : {}) };
}
