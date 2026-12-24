/**
 * Whole-sentence smart-bar idioms: percentages, GST and time zones. Each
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

export function detectTime(q: string): TimeParsed | { kind: 'error'; message: string } | null {
	for (const re of NOW_IN) {
		const zone = findZone(q.match(re)?.[1] ?? '');
		if (zone) return { kind: 'time', time: null, from: null, to: zone };
	}

	const clock = q.match(CLOCK);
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
	return { kind: 'time', time, from, to };
}
