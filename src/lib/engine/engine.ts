import { categories, convert, findUnit, findUnits } from '../registry/index.ts';
import { formatAmount, formatNumber, type Notation } from '../format.ts';
import type {
	BaseTarget,
	BmiParsed,
	ClockAddParsed,
	ClockDiffParsed,
	DateMathParsed,
	FastConvert,
	GstParsed,
	MoneyParsed,
	Parsed,
	PercentParsed,
	TimeParsed
} from '../parser/parse.ts';
import {
	addDuration,
	ageBetween,
	clockDiffMinutes,
	diffDaysLabel,
	diffWorkdaysLabel,
	durationLabel,
	formatLongDate,
	resolveDate,
	shiftClock
} from '../date/datemath.ts';
import { formatOffset, localZone, zonedParts, zonedToUtc, zoneOffset } from '../date/timezone.ts';
import { toWordsEn, toWordsIn, toRoman } from '../numerals/numerals.ts';
import { bmiBand, emi, sipValue } from './calculators.ts';
import { mathUnits } from './mathUnits.ts';

export interface MultiRow {
	value: string;
	unit?: string;
	error?: string;
}

export type EvalResult =
	| {
			ok: true;
			value: string;
			unit: string;
			multi?: MultiRow[];
			fast?: { categoryId: string; fromId: string; toId: string; raw: number };
	  }
	| { ok: false; error: string };

/** Wrap several conversion rows; `value` is the flat text used for copy/history. */
function multiResult(multi: MultiRow[]): EvalResult {
	const value = multi
		.filter((m) => !m.error)
		.map((m) => (m.unit ? `${m.value} ${m.unit}` : m.value))
		.join('\n');
	return { ok: true, value, unit: '', multi };
}

// mathjs is heavy — loaded lazily, cached.
let math: typeof import('mathjs') | null = null;
let loading: Promise<void> | null = null;

export function loadEngine(): Promise<void> {
	if (!loading) {
		loading = import('mathjs')
			.then((m) => {
				for (const { name, definition, aliases } of mathUnits()) {
					m.createUnit(name, { definition, aliases }, { override: true });
				}
				m.createUnit('USD', { aliases: ['usd'] }, { override: true });
				math = m;
			})
			.catch((e) => {
				// don't cache a rejected promise — a flaky CDN import would otherwise
				// wedge the engine permanently until a full reload
				loading = null;
				throw e;
			});
	}
	return loading;
}

/** rates: currency code -> units per USD. Also updates the registry factors. */
export function injectRates(rates: Record<string, number>): void {
	if (!math) throw new Error('engine not loaded');
	for (const [code, perUsd] of Object.entries(rates)) {
		if (code === 'USD' || !Number.isFinite(perUsd) || perUsd <= 0) continue;
		const lcode = code.toLowerCase();
		const isReserved = lcode in math || math.Unit.isValuelessUnit(lcode);
		math.createUnit(
			code,
			{ definition: `${1 / perUsd} USD`, aliases: isReserved ? [] : [lcode] },
			{ override: true }
		);
	}
	// keep the grid's registry in sync
	for (const unit of categories.currency.units) {
		const r = rates[unit.symbol];
		if (r) unit.toBase = 1 / r;
	}
}

export async function evaluateParsed(
	parsed: Parsed,
	notation: Notation = 'auto',
	precision = 6,
	now: Date = new Date()
): Promise<EvalResult> {
	if (parsed.kind === 'empty' || parsed.kind === 'lookup') return { ok: false, error: '' };
	if (parsed.kind === 'error') return { ok: false, error: parsed.message };
	if (parsed.kind === 'date_math') return evaluateDateMath(parsed);
	if (parsed.kind === 'percent') return evaluatePercent(parsed, notation, precision);
	if (parsed.kind === 'gst') return evaluateGst(parsed, notation, precision);
	if (parsed.kind === 'time') return evaluateTime(parsed, now);
	if (parsed.kind === 'clock_diff') return evaluateClockDiff(parsed);
	if (parsed.kind === 'clock_add') return evaluateClockAdd(parsed);
	if (parsed.kind === 'loan' || parsed.kind === 'split' || parsed.kind === 'tip')
		return evaluateMoney(parsed, notation, precision);
	if (parsed.kind === 'bmi') return evaluateBmi(parsed);
	if (parsed.kind === 'number')
		return { ok: true, value: formatNumber(parsed.value, notation, precision), unit: '' };

	if (parsed.kind === 'base') return evaluateBase(parsed.value, parsed.targets);

	if (parsed.kind === 'numeral') return evaluateNumeral(parsed, precision);

	if (parsed.kind === 'scale') {
		const div = parsed.to === 'crore' ? 1e7 : 1e5;
		return { ok: true, value: formatNumber(parsed.n / div, notation, precision), unit: parsed.to };
	}

	if (parsed.kind === 'convert_multi') {
		const results: EvalResult[] = [];
		for (let i = 0; i < parsed.targets.length; i++) {
			results.push(
				await evalConvert(parsed.expr, parsed.targets[i], parsed.fasts[i], notation, precision)
			);
		}
		// every target failed (e.g. the source expression itself is broken):
		// surface one plain error instead of a card full of error rows.
		if (results.every((r) => !r.ok)) return results[0];
		return multiResult(
			results.map((r) => (r.ok ? { value: r.value, unit: r.unit } : { value: '', error: r.error }))
		);
	}

	if (parsed.kind === 'convert')
		return evalConvert(parsed.expr, parsed.target, parsed.fast, notation, precision);

	// bare expression
	return evalMath(parsed.expr, null, notation, precision);
}

/** Convert one source expression to one target, via the registry fast path or mathjs. */
async function evalConvert(
	expr: string,
	target: string,
	fast: FastConvert | undefined,
	notation: Notation,
	precision: number
): Promise<EvalResult> {
	// registry fast path — instant, no mathjs needed
	if (fast) {
		const { value, categoryId, fromId, toId } = fast;
		const raw = convert(value, categoryId, fromId, toId);
		const to = categories[categoryId].units.find((x) => x.id === toId)!;
		if (!Number.isFinite(raw)) return { ok: false, error: 'Undefined for this value' };
		return {
			ok: true,
			value: formatNumber(raw, notation, precision),
			unit: to.symbol,
			fast: { categoryId, fromId, toId, raw }
		};
	}
	// registryOnly targets (fuel economy: reciprocal/non-linear) can't be a mathjs
	// unit, so they're only reachable via the fast path above, never in expressions.
	const to = findUnit(target);
	if (to?.category.registryOnly)
		return { ok: false, error: `Can't use ${to.unit.symbol} in expressions yet` };
	// mathjs reads "pt" as a pint; beside CSS units it means a typographic point
	const css = /(?<![a-z])(?:px|rem|em|pc|picas?)(?![a-z])/i.test(`${expr} ${target}`);
	if (css && findUnits(target).some((r) => r.category.id === 'typography')) {
		const points = (t: string) => t.replace(/(?<![a-z])pt(?![a-z])/gi, 'point');
		const r = await evalMath(points(expr), points(target), notation, precision);
		return r.ok && r.unit === 'point' ? { ...r, unit: 'pt' } : r;
	}
	return evalMath(expr, target, notation, precision);
}

/** Evaluate an expression through mathjs, optionally converting to `target`. */
async function evalMath(
	expr: string,
	target: string | null,
	notation: Notation,
	precision: number
): Promise<EvalResult> {
	try {
		await loadEngine();
	} catch {
		return {
			ok: false,
			error: 'Calculator engine failed to load — check your connection and retry'
		};
	}
	const body = bridgeCompound(expr);
	const full = target ? `(${body}) to (${target})` : body;
	try {
		const r: unknown = math!.evaluate(normalizeForMath(full));
		if (typeof r === 'number')
			return { ok: true, value: formatNumber(r, notation, precision), unit: '' };
		const formatted: string = math!.format(r, { precision });
		const sp = formatted.indexOf(' ');
		const valStr = sp === -1 ? formatted : formatted.slice(0, sp);
		const unit = sp === -1 ? '' : formatted.slice(sp + 1);
		// re-render the numeric part in the chosen notation when it parses cleanly
		const num = Number(valStr);
		return {
			ok: true,
			value: Number.isFinite(num) ? formatNumber(num, notation, precision) : valStr,
			unit
		};
	} catch (e) {
		return { ok: false, error: friendly((e as Error).message) };
	}
}

function evaluateNumeral(p: Extract<Parsed, { kind: 'numeral' }>, precision: number): EvalResult {
	if (p.to === 'number') return { ok: true, value: String(p.n), unit: '' };
	if (p.to === 'fraction')
		return { ok: true, value: formatNumber(p.n, 'fraction', precision), unit: '' };
	if (p.to === 'roman') {
		const r = toRoman(p.n);
		return r
			? { ok: true, value: r, unit: '' }
			: { ok: false, error: 'Roman numerals cover 1–3999' };
	}
	const en = toWordsEn(p.n);
	const indian = toWordsIn(p.n);
	// from one lakh up the two systems differ: lead with the Indian one, show both
	if (en && indian && en !== indian)
		return breakdown(indian, [
			{ value: indian, unit: 'Indian' },
			{ value: en, unit: 'international' }
		]);
	return en
		? { ok: true, value: en, unit: '' }
		: { ok: false, error: 'Number too large to spell out' };
}

function evaluateBase(value: number, targets: BaseTarget[]): EvalResult {
	const repr = (t: BaseTarget): string => {
		if (t === 'dec') return String(value);
		const prefix = t === 'hex' ? '0x' : t === 'bin' ? '0b' : '0o';
		const radix = t === 'hex' ? 16 : t === 'bin' ? 2 : 8;
		return (value < 0 ? '-' : '') + prefix + Math.abs(value).toString(radix);
	};
	return multiResult(targets.map((t) => ({ value: repr(t) })));
}

/**
 * Bridge compound units into additions so mathjs can evaluate them:
 * "5 ft 10 in" -> "5 ft + 10 in", "1 hr 30 min" -> "1 hr + 30 min".
 * Skips anything that already contains an operator (a real expression).
 */
function bridgeCompound(expr: string): string {
	if (/[+\-*/^()!%]/.test(expr)) return expr;
	// insert + between a unit token and a following number
	return expr.replace(/([a-zµ°′″][\w°′″/]*)\s+(-?\d)/gi, '$1 + $2');
}

/** mathjs quirks: it knows 'in' as inch and most symbols; map a few common aliases. */
function normalizeForMath(expr: string): string {
	return (
		expr
			.replace(/·/g, ' ')
			.replace(/²/g, '^2')
			.replace(/³/g, '^3')
			.replace(/\b(?:uk|imp) fl oz\b/gi, 'ukfloz')
			.replace(/\bfl oz\b/gi, 'floz')
			.replace(/\b(?:uk|imp) gal\b/gi, 'ukgal')
			.replace(/\bus gal\b/gi, 'gal')
			.replace(/\b(?:uk|imp) pt\b/gi, 'ukpt')
			.replace(/\bmetric cup\b/gi, 'cupm')
			.replace(/\bkmph\b/gi, 'km/h')
			.replace(/\bmph\b/gi, 'mi/h')
			// mathjs reserves min() and mis-parses bare h/hr; spell time units out.
			// keep the bare h in km/h · mi/h untouched, and min( ) as the function.
			.replace(/\b(hours?|hrs?)\b/gi, 'hour')
			.replace(/\b(minutes?|mins?)\b(?!\s*\()/gi, 'minute')
			.replace(/°c\b/gi, 'degC')
			.replace(/°f\b/gi, 'degF')
			.replace(/\bcelsius\b/gi, 'degC')
			.replace(/\bfahrenheit\b/gi, 'degF')
	);
}

function friendly(msg: string): string {
	const sym = msg.match(/Undefined symbol (\w+)/);
	if (sym) return `Unknown unit or symbol: ${sym[1]}`;
	if (/Units do not match/i.test(msg)) return `Can't convert between those dimensions`;
	if (/Unexpected|expected/i.test(msg)) return 'Incomplete expression';
	// whatever else mathjs says is about its own internals
	return "Couldn't work that out. Check the expression.";
}

function evaluateDateMath(parsed: DateMathParsed): EvalResult {
	const invalid = (text: string): EvalResult => ({ ok: false, error: `Invalid date: "${text}"` });
	const done = (value: string): EvalResult => ({ ok: true, value, unit: '' });

	switch (parsed.subkind) {
		case 'weekday': {
			const d = resolveDate(parsed.targetDate);
			return d ? done(formatLongDate(d)) : invalid(parsed.targetDate);
		}
		case 'age': {
			const birth = resolveDate(parsed.birthDate);
			if (!birth) return invalid(parsed.birthDate);
			const age = ageBetween(birth, resolveDate('today')!);
			if (!age) return { ok: false, error: 'That birth date is in the future' };
			return breakdown(age.label, [
				{ value: age.label, unit: 'old' },
				{ value: age.totalDays.toLocaleString('en-US'), unit: 'days in total' }
			]);
		}
		case 'arithmetic': {
			const base = resolveDate(parsed.baseDate);
			if (!base) return invalid(parsed.baseDate);
			const { durationVal, durationUnit, operator } = parsed;
			const date = addDuration(base, durationVal, durationUnit, operator);
			if (Number.isNaN(date.getTime())) return { ok: false, error: 'That date is out of range' };
			return done(formatLongDate(date));
		}
		case 'difference': {
			const start = resolveDate(parsed.startDate);
			const end = resolveDate(parsed.endDate);
			if (!start) return invalid(parsed.startDate);
			if (!end) return invalid(parsed.endDate);
			// "days until 1 jan" means the coming one, not the one already past
			if (parsed.roll && start > end) {
				const [date, text, step] =
					parsed.roll === 'forward' ? [end, parsed.endDate, 1] : [start, parsed.startDate, -1];
				if (!/\d{4}|today|tomorrow|yesterday|next|last/i.test(text))
					date.setFullYear(date.getFullYear() + step);
			}
			if (!parsed.working) return done(diffDaysLabel(start, end));
			const label = diffWorkdaysLabel(start, end, !!parsed.roll);
			return breakdown(label, [{ value: label, unit: 'Monday to Friday, holidays not excluded' }]);
		}
	}
}

/** A headline value (what gets copied) with a labelled breakdown below it. */
function breakdown(value: string, multi: MultiRow[]): EvalResult {
	return { ok: true, value, unit: '', multi };
}

function evaluatePercent(p: PercentParsed, notation: Notation, precision: number): EvalResult {
	const amount = (n: number) => formatAmount(n, notation, precision);
	if (p.op === 'off') {
		const saved = (p.base * p.pct) / 100;
		const price = amount(p.base - saved);
		return breakdown(price, [
			{ value: price, unit: `after ${p.pct}% off` },
			{ value: amount(saved), unit: 'saved' }
		]);
	}
	if (p.op === 'ratio') {
		if (p.whole === 0) return { ok: false, error: "Can't take a percentage of zero" };
		return {
			ok: true,
			value: formatNumber((p.part / p.whole) * 100, notation, precision),
			unit: '%'
		};
	}
	if (p.from === 0) return { ok: false, error: 'Percentage change from zero is undefined' };
	const change = ((p.to - p.from) / Math.abs(p.from)) * 100;
	const direction = change > 0 ? '% increase' : change < 0 ? '% decrease' : '% change';
	return { ok: true, value: formatNumber(Math.abs(change), notation, precision), unit: direction };
}

function evaluateGst(p: GstParsed, notation: Notation, precision: number): EvalResult {
	const amount = (n: number) => formatAmount(n, notation, precision);
	const inclusive = p.mode === 'inclusive';
	const base = inclusive ? p.amount / (1 + p.rate / 100) : p.amount;
	const total = inclusive ? p.amount : base * (1 + p.rate / 100);
	const tax = total - base;
	return breakdown(amount(inclusive ? base : total), [
		{ value: amount(base), unit: 'base amount' },
		{ value: amount(tax), unit: `GST @ ${p.rate}%` },
		// intra-state supplies split the tax equally between centre and state
		{ value: amount(tax / 2), unit: `CGST and SGST @ ${p.rate / 2}% each` },
		{ value: amount(total), unit: 'total' }
	]);
}

function evaluateClockDiff(p: ClockDiffParsed): EvalResult {
	const minutes = clockDiffMinutes(p.start, p.end)!;
	const label = durationLabel(minutes);
	return breakdown(label, [
		{ value: label, ...(p.end < p.start ? { unit: 'ends the next day' } : {}) },
		{ value: String(+(minutes / 60).toFixed(2)), unit: 'hours' },
		{ value: String(minutes), unit: 'minutes' }
	]);
}

function evaluateClockAdd(p: ClockAddParsed): EvalResult {
	const at = shiftClock(p.start, p.minutes);
	if (!at) return { ok: false, error: 'That amount of time is out of range' };
	return breakdown(at.time, [
		{ value: at.time, ...(at.note ? { unit: at.note } : {}) },
		{ value: at.time24, unit: '24-hour' }
	]);
}

function evaluateMoney(p: MoneyParsed, notation: Notation, precision: number): EvalResult {
	const amount = (n: number) => formatAmount(n, notation, precision);
	if (p.kind === 'split') {
		if (!p.people) return { ok: false, error: "Can't split between nobody" };
		const share = amount(p.amount / p.people);
		return breakdown(share, [
			{ value: share, unit: `each, between ${p.people}` },
			{ value: amount(p.amount), unit: 'total' }
		]);
	}
	if (p.kind === 'tip') {
		const tip = (p.amount * p.rate) / 100;
		const total = amount(p.amount + tip);
		return breakdown(total, [
			{ value: total, unit: 'total' },
			{ value: amount(tip), unit: `${p.rate}% tip` }
		]);
	}
	if (p.months < 1 || p.months > 1200)
		return { ok: false, error: 'The term must be from 1 month to 100 years' };
	const term = `${p.months} months at ${p.rate}% a year`;
	if (p.op === 'emi') {
		const monthly = emi(p.amount, p.rate, p.months);
		const value = amount(monthly);
		return breakdown(value, [
			{ value, unit: `a month, ${term}` },
			{ value: amount(monthly * p.months - p.amount), unit: 'interest' },
			{ value: amount(monthly * p.months), unit: 'total repaid' }
		]);
	}
	const final = sipValue(p.amount, p.rate, p.months);
	const value = amount(final);
	return breakdown(value, [
		{ value, unit: `after ${term}, if the return holds` },
		{ value: amount(p.amount * p.months), unit: 'invested' },
		{ value: amount(final - p.amount * p.months), unit: 'returns' }
	]);
}

function evaluateBmi({ kg, metres }: BmiParsed): EvalResult {
	if (!kg || !metres) return { ok: false, error: 'BMI needs a weight and a height above zero' };
	const bmi = kg / metres ** 2;
	const value = bmi.toFixed(1);
	const weightAt = (b: number) => (b * metres ** 2).toFixed(1);
	return breakdown(value, [
		{ value, unit: `BMI, ${bmiBand(bmi)} (WHO adult range)` },
		{ value: `${weightAt(18.5)}–${weightAt(24.9)}`, unit: 'kg is healthy at this height' }
	]);
}

function evaluateTime(p: TimeParsed, now: Date): EvalResult {
	const from = p.from ?? localZone();
	const to = p.to ?? localZone();
	let instant = now;
	if (p.time) {
		// the given clock time on today's date in the source zone
		const today = zonedParts(now, from.id);
		const wall = Date.UTC(
			today.year,
			today.month - 1,
			today.day + (p.dayOffset ?? 0),
			p.time.hour,
			p.time.minute
		);
		instant = zonedToUtc(wall, from.id);
	}
	const rows = [to, from].map(({ id, label }) => {
		const format = (options: Intl.DateTimeFormatOptions) =>
			new Intl.DateTimeFormat('en-US', { timeZone: id, ...options })
				.format(instant)
				.replace(/\u202f/g, ' ');
		const date = format({ weekday: 'short', month: 'short', day: 'numeric' });
		return {
			value: format({ hour: 'numeric', minute: '2-digit' }),
			unit: `${label} (${formatOffset(zoneOffset(instant, id))}) · ${date}`
		};
	});
	return breakdown(rows[0].value, rows);
}
