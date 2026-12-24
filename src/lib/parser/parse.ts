import {
	findUnit,
	findUnitPair,
	findUnits,
	searchUnits,
	type Category,
	type Unit,
	type UnitRef
} from '../registry/index.ts';
import { fromRoman } from '../numerals/numerals.ts';
import type { DurationUnit } from '../date/datemath.ts';
import {
	detectBmi,
	detectGst,
	detectMoney,
	detectPercent,
	detectTime,
	type BmiParsed,
	type ClockAddParsed,
	type ClockDiffParsed,
	type GstParsed,
	type MoneyParsed,
	type PercentParsed,
	type TimeParsed
} from './phrases.ts';

export type {
	BmiParsed,
	ClockAddParsed,
	ClockDiffParsed,
	GstParsed,
	MoneyParsed,
	PercentParsed,
	TimeParsed
};
export type BaseTarget = 'dec' | 'hex' | 'bin' | 'oct';

export interface FastConvert {
	value: number;
	categoryId: string;
	fromId: string;
	toId: string;
}

export type DateMathParsed = { kind: 'date_math' } & (
	| {
			subkind: 'arithmetic';
			baseDate: string;
			operator: '+' | '-';
			durationVal: number;
			durationUnit: DurationUnit;
	  }
	| {
			subkind: 'difference';
			startDate: string;
			endDate: string;
			/** "days until/since": a year-less date rolls to the next/previous year */
			roll?: 'forward' | 'back';
			/** count Monday to Friday only */
			working?: true;
	  }
	| { subkind: 'age'; birthDate: string }
	| { subkind: 'weekday'; targetDate: string }
);

export type Parsed =
	| { kind: 'empty' }
	| { kind: 'number'; value: number }
	| { kind: 'lookup'; query: string; matches: UnitRef[] }
	| { kind: 'lookup_target'; expr: string; target: string; matches: UnitRef[] }
	| { kind: 'convert'; expr: string; target: string; fast?: FastConvert }
	| { kind: 'convert_multi'; expr: string; targets: string[]; fasts: (FastConvert | undefined)[] }
	| { kind: 'base'; value: number; targets: BaseTarget[] }
	| { kind: 'numeral'; to: 'words' | 'roman' | 'number' | 'fraction'; n: number }
	| { kind: 'scale'; to: 'lakh' | 'crore'; n: number }
	| { kind: 'expression'; expr: string }
	/** the target is unambiguous but the input isn't usable — say so here rather
	 *  than letting it fall through to mathjs and surface as "Unknown symbol" */
	| { kind: 'error'; message: string }
	| DateMathParsed
	| PercentParsed
	| GstParsed
	| MoneyParsed
	| BmiParsed
	| TimeParsed
	| ClockDiffParsed
	| ClockAddParsed;

const NUMBER_RE = /^-?[\d,]*\.?\d+(e-?\d+)?$/i;
const ARITH_RE = /^[\d\s.,+\-*/^()eE%]+$/;
/** unit-ish: a token that is a known unit alias, or looks like a unit expression (m^2, km/h) */
function isUnitish(s: string): boolean {
	if (findUnit(s)) return true;
	return /^[a-z°µ$€£₹][a-z0-9^/°µ]*(\s*\/\s*[a-z0-9^]+)?$/i.test(s);
}

/** Split a conversion RHS on commas: "mi, ft, m" -> targets; "mi" -> one target.
 *  A trailing comma ("mi,") yields one target, so typing the separator doesn't
 *  break the live result. */
function splitTargets(s: string): string[] {
	return s
		.split(',')
		.map((t) => t.trim())
		.filter(Boolean);
}

/** Indian scale words: "2 lakh" -> 200000, "1.5 crore" -> 15000000. Runs until
 *  stable so compounds like "5 lakh crore" (5e12) fold one scale at a time. */
function expandScaleWords(s: string): string {
	const re = /(-?\d[\d,]*\.?\d*)\s*(lakhs?|lacs?|crores?|cr)\b/gi;
	let prev: string;
	let out = s;
	do {
		prev = out;
		out = out.replace(re, (_, num: string, word: string) => {
			const scale = /^cr/i.test(word) ? 1e7 : 1e5;
			return String(parseFloat(num.replace(/,/g, '')) * scale);
		});
	} while (out !== prev);
	return out;
}

/** "5'10\"" / "5 ft 10 in" / "5 feet 10" -> "5 ft 10 in" for the engine to bridge. */
function expandFeetInches(s: string): string {
	return (
		s
			// symbol form: 5'10", 5′10″ — the inch mark is optional
			.replace(/(\d+(?:\.\d+)?)\s*['′’]\s*(\d+(?:\.\d+)?)\s*["″”]?/g, '$1 ft $2 in')
			// word form: require a space before the inches number so unit-with-digit
			// tokens like "ft2" (square foot) aren't split into "ft 2 in". The trailing
			// inch word (and its space) stays optional so "5 ft 10 to cm" keeps its space.
			.replace(
				/\b(\d+(?:\.\d+)?)\s*(?:ft|feet|foot)\s+(\d+(?:\.\d+)?)(?:\s*(?:inches|inch|in))?\b/gi,
				'$1 ft $2 in'
			)
	);
}

function expandPercentages(s: string): string {
	let res = s;
	res = res.replace(
		/(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s+of\s+(.+?)(?=\s+(?:to|in|as)\b|$)/gi,
		'($2) * ($1 / 100)'
	);
	const addSubRe =
		/([a-z0-9\s.,+\-*/^()!]+?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%(?=\s+(?:to|in|as)\b|\s*[+-]|\s*\)|$)/i;
	while (addSubRe.test(res)) {
		res = res.replace(addSubRe, '($1) * (1 $2 ($3 / 100))');
	}
	// bare "N%" -> "(N / 100)", but leave "N % M" alone: there it's the modulo
	// operator, which mathjs evaluates natively.
	res = res.replace(/(\d+(?:\.\d+)?)\s*%(?!\s*[\d(])/g, '($1 / 100)');
	return res;
}

/** "half of 300", "double 45 kg" -> plain arithmetic, leaving any "to X" target alone. */
function expandFractionWords(s: string): string {
	const factors: Record<string, string> = {
		half: '/ 2',
		third: '/ 3',
		quarter: '/ 4',
		double: '* 2',
		twice: '* 2',
		triple: '* 3'
	};
	return s.replace(
		/^\s*(?:(?:a\s+|one\s+)?(half|third|quarter)\s+of|(double|twice|triple))\s+(\d.*?)(?=\s+(?:to|in|as)\b|$)/i,
		(_, part: string | undefined, times: string | undefined, rest: string) =>
			`(${rest}) ${factors[(part ?? times)!.toLowerCase()]}`
	);
}

/** Every reading of the unit at the end of `expr` ("12 pt" is a pint or a point). */
function findSourceUnits(expr: string): UnitRef[] {
	const lastWord = expr.trim().split(/\s+/).at(-1);
	return lastWord ? findUnits(lastWord) : [];
}

/** Units within one category whose name/symbol/alias contains the partial target,
 *  excluding `exclude` (the source unit — converting it to itself is a no-op). */
function searchCategoryUnits(category: Category, target: string, exclude: Unit): UnitRef[] {
	const q = target.trim().toLowerCase();
	return category.units
		.filter((unit) => {
			if (unit === exclude) return false;
			if (!q) return true;
			const hay = [unit.name, unit.symbol, unit.id, ...unit.aliases];
			return hay.some((h) => h.toLowerCase().includes(q));
		})
		.map((unit) => ({ category, unit }));
}

/** a1, b1, a2, b2…: every reading of an ambiguous unit stays visible */
function interleave<T>(lists: T[][]): T[] {
	const longest = Math.max(0, ...lists.map((l) => l.length));
	return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat();
}

export function parse(raw: string): Parsed {
	const arrows = raw.replace(/→/g, ' to ');

	// sentence idioms first: the percentage expansion below would rewrite them
	const sentence = expandScaleWords(arrows)
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/\s*[?=]+$/, '');
	const idiom =
		detectTime(sentence) ??
		detectGst(sentence) ??
		detectPercent(sentence) ??
		detectMoney(sentence) ??
		detectBmi(expandFeetInches(sentence));
	if (idiom) return idiom;

	let q = expandFeetInches(arrows);
	q = expandPercentages(q);
	q = expandScaleWords(q).replace(/\s+/g, ' ').trim();
	q = expandFractionWords(q);

	if (!q) return { kind: 'empty' };

	const dateMath = detectAge(q) ?? detectDateMath(q);
	if (dateMath) return dateMath;

	const base = detectBase(q);
	if (base) return base;

	const numeral = detectNumeral(q);
	if (numeral) return numeral;

	if (NUMBER_RE.test(q)) return { kind: 'number', value: parseFloat(q.replace(/,/g, '')) };

	// Target Autocomplete check: trailing "to/in/as" optionally followed by partial RHS.
	const kwMatch = q.match(/\b(to|in|as)(?:\s+(.*))?$/i);
	if (kwMatch && kwMatch.index !== undefined) {
		const expr = q.slice(0, kwMatch.index).trim();
		const target = (kwMatch[2] || '').trim();
		const exactTarget = findUnit(target);

		if (!exactTarget || target === '') {
			const sources = findSourceUnits(expr);
			let matches: UnitRef[] = [];
			if (sources.length) {
				// capped so the dropdown and its keyboard nav see the same list
				matches = interleave(
					sources.map((s) => searchCategoryUnits(s.category, target, s.unit))
				).slice(0, 5);
			} else if (target) {
				matches = searchUnits(target);
			}
			if (matches.length || (target === '' && sources.length)) {
				return { kind: 'lookup_target', expr, target, matches };
			}
		}
	}

	// find LAST occurrence of a conversion keyword whose RHS is one unit-ish
	// token or a comma-separated list of them (multi-target conversions).
	const kw = /\s(to|in|as)(?=\s)/gi;
	let match: RegExpExecArray | null;
	let split: { index: number; length: number } | null = null;
	while ((match = kw.exec(q))) {
		const parts = splitTargets(q.slice(match.index + match[0].length));
		if (parts.length && parts.every(isUnitish))
			split = { index: match.index, length: match[0].length };
	}

	if (split) {
		const expr = q.slice(0, split.index).trim();
		const targets = splitTargets(q.slice(split.index + split.length));
		if (targets.length > 1) {
			return {
				kind: 'convert_multi',
				expr,
				targets,
				fasts: targets.map((t) => detectFast(expr, t))
			};
		}
		const target = targets[0];
		const fast = detectFast(expr, target);
		return { kind: 'convert', expr, target, ...(fast ? { fast } : {}) };
	}

	if (ARITH_RE.test(q)) return { kind: 'expression', expr: q };

	const exact = findUnit(q);
	const matches = exact
		? [exact, ...searchUnits(q).filter((m) => m.unit !== exact.unit)]
		: searchUnits(q);
	if (matches.length && !/\d/.test(q)) return { kind: 'lookup', query: q, matches };

	return { kind: 'expression', expr: q };
}

function detectFast(expr: string, target: string): FastConvert | undefined {
	const m = expr.match(/^(-?[\d,]*\.?\d+)\s*(.+)$/);
	if (!m) return undefined;
	const pair = findUnitPair(m[2], target);
	if (!pair) return undefined;
	const { from, to } = pair;
	return {
		value: parseFloat(m[1].replace(/,/g, '')),
		categoryId: from.category.id,
		fromId: from.unit.id,
		toId: to.unit.id
	};
}

const BASE_ALIASES: Record<string, BaseTarget> = {
	dec: 'dec',
	decimal: 'dec',
	hex: 'hex',
	hexadecimal: 'hex',
	bin: 'bin',
	binary: 'bin',
	oct: 'oct',
	octal: 'oct'
};

/** Number-base conversions: "0xff to dec", "255 to hex, bin", "0b1010 to hex/dec". */
function detectBase(q: string): Parsed | null {
	const m = q.match(/^(.+?)\s+(?:to|in|as)\s+(.+)$/i);
	if (!m) return null;
	const targets: BaseTarget[] = [];
	for (const part of m[2].split(/[,/]/)) {
		const b = BASE_ALIASES[part.trim().toLowerCase()];
		if (!b) return null; // any non-base target -> not a base conversion
		if (!targets.includes(b)) targets.push(b);
	}
	if (!targets.length) return null;

	// past this point the target is definitely a base, so any problem with the
	// left side is a base-conversion error, not an unknown unit
	const lhs = m[1].toLowerCase().replace(/,/g, '');
	if (!/^(0x[0-9a-f]+|0b[01]+|0o[0-7]+|-?\d+)$/.test(lhs))
		return {
			kind: 'error',
			message: 'Base conversion needs a whole number, e.g. 255, 0xff or 0b1010'
		};

	// Number() handles the 0x/0b/0o prefixes natively; beyond 2^53 the digits
	// would silently round, so refuse rather than lie.
	const value = Number(lhs);
	if (!Number.isSafeInteger(value))
		return {
			kind: 'error',
			message: 'Number too large to convert exactly (max 9,007,199,254,740,991)'
		};
	return { kind: 'base', value, targets };
}

const INTEGER_RE = /^-?\d[\d,]*$/;
const DECIMAL_RE = /^-?[\d,]*\.?\d+$/;
const ROMAN_RE = /^[mdclxvi]+$/i;

function toStrictInt(s: string): number | null {
	if (!INTEGER_RE.test(s)) return null;
	const n = parseInt(s.replace(/,/g, ''), 10);
	return Number.isSafeInteger(n) ? n : null;
}

/** Numeral conversions: "1234 to words", "2026 to roman", "mcmxcix to number".
 *  The left side may be digits or a Roman numeral; the target picks the output. */
function detectNumeral(q: string): Parsed | null {
	const m = q.match(
		/^(.+?)\s+(?:to|in|as)\s+(words?|roman|numbers?|arabic|lakhs?|crores?|fractions?)$/i
	);
	if (!m) return null;
	const lhs = m[1].trim();
	const tgt = m[2].toLowerCase();

	// "0.375 to fraction" — a one-off of what the Fraction notation does globally
	if (tgt.startsWith('fraction')) {
		if (!DECIMAL_RE.test(lhs))
			return { kind: 'error', message: 'Fractions need a number, e.g. 0.375 to fraction' };
		return { kind: 'numeral', to: 'fraction', n: parseFloat(lhs.replace(/,/g, '')) };
	}

	// "N to lakh/crore" — the Indian scale words work as targets too, not just
	// as input ("2 lakh"). The value is already expanded by then.
	if (tgt.startsWith('lakh') || tgt.startsWith('crore')) {
		const v = parseFloat(lhs.replace(/,/g, ''));
		if (!Number.isFinite(v) || !/^-?[\d,]*\.?\d+$/.test(lhs)) return null;
		return { kind: 'scale', to: tgt.startsWith('lakh') ? 'lakh' : 'crore', n: v };
	}

	const to = tgt.startsWith('word') ? 'words' : tgt === 'roman' ? 'roman' : 'number';
	const n = toStrictInt(lhs) ?? (ROMAN_RE.test(lhs) ? fromRoman(lhs) : null);
	if (n !== null) return { kind: 'numeral', to, n };
	// the target is unambiguous, so this is a numeral problem — not a unit lookup
	return {
		kind: 'error',
		message:
			to === 'roman'
				? 'Roman numerals need a whole number from 1 to 3999'
				: 'That needs a whole number (or a Roman numeral)'
	};
}

const DATE_KEYWORD_RE =
	/^(today|tomorrow|yesterday|(next|last) (mon|tues|wednes|thurs|fri|satur|sun)day)$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WORD_DATE_RE = /^(?:\d{1,2}\s+[a-z]{3,9}(?:\s+\d{4})?|[a-z]{3,9}\s+\d{1,2}(?:,?\s+\d{4})?)$/i;
const DURATION_RE = /^(\d+)\s*((?:(?:working|business) )?days?|weeks?|wks?|months?|years?|yrs?)$/i;

function isDateString(s: string): boolean {
	const clean = s.trim().toLowerCase();
	if (DATE_KEYWORD_RE.test(clean)) return true;
	if (ISO_DATE_RE.test(clean) || WORD_DATE_RE.test(clean)) return !isNaN(new Date(clean).getTime());
	return false;
}

function normalizeDurationUnit(u: string): DurationUnit {
	const clean = u.toLowerCase();
	if (/^(working|business)/.test(clean)) return 'workday';
	if (clean.startsWith('day')) return 'day';
	if (clean.startsWith('week') || clean.startsWith('wk')) return 'week';
	if (clean.startsWith('month')) return 'month';
	return 'year';
}

/** "days until 25 dec", "days since 2026-01-01", "working days between A and B". */
function detectDayCount(q: string): DateMathParsed | null {
	const head = String.raw`^(?:how many )?((?:working|business) )?days `;
	const between = q.match(new RegExp(`${head}(?:between (.+?) and (.+)|from (.+?) to (.+))$`, 'i'));
	if (between) {
		const [, work, a, b, c, d] = between;
		const [startDate, endDate] = [a ?? c, b ?? d];
		if (isDateString(startDate) && isDateString(endDate))
			return {
				kind: 'date_math',
				subkind: 'difference',
				startDate,
				endDate,
				...(work ? { working: true } : {})
			};
	}
	const m = q.match(new RegExp(`${head}(until|till|since) (.+)$`, 'i'));
	if (!m || !isDateString(m[3])) return null;
	const since = m[2].toLowerCase() === 'since';
	return {
		kind: 'date_math',
		subkind: 'difference',
		startDate: since ? m[3] : 'today',
		endDate: since ? 'today' : m[3],
		roll: since ? 'back' : 'forward',
		...(m[1] ? { working: true } : {})
	};
}

/** "age 1995-03-12", "born on 12 march 1995". */
function detectAge(q: string): Parsed | null {
	const birthDate = q.match(/^(?:age(?: of)?|born(?: on)?|dob) (.+)$/i)?.[1];
	if (!birthDate || !isDateString(birthDate)) return null;
	return /\d{4}/.test(birthDate)
		? { kind: 'date_math', subkind: 'age', birthDate }
		: { kind: 'error', message: 'Age needs a birth date with its year, e.g. age 1995-03-12' };
}

function detectDateMath(q: string): DateMathParsed | null {
	const dayCount = detectDayCount(q);
	if (dayCount) return dayCount;

	// 1. Date Diff: <date1> to <date2>
	const toSplit = q.split(/\s+to\s+/i);
	if (toSplit.length === 2) {
		const lhs = toSplit[0].trim();
		const rhs = toSplit[1].trim();
		if (isDateString(lhs) && isDateString(rhs)) {
			return {
				kind: 'date_math',
				subkind: 'difference',
				startDate: lhs,
				endDate: rhs
			};
		}
	}

	// 2. Date Arithmetic: <date1> (+|-) <duration>
	const opMatch = q.match(/\s+([+-])\s+/);
	if (opMatch && opMatch.index !== undefined) {
		const lhs = q.slice(0, opMatch.index).trim();
		const rhs = q.slice(opMatch.index + opMatch[0].length).trim();
		if (isDateString(lhs) && DURATION_RE.test(rhs)) {
			const durMatch = rhs.match(DURATION_RE)!;
			return {
				kind: 'date_math',
				subkind: 'arithmetic',
				baseDate: lhs,
				operator: opMatch[1] as '+' | '-',
				durationVal: parseInt(durMatch[1]),
				durationUnit: normalizeDurationUnit(durMatch[2])
			};
		}
	}

	// 3. Standalone Date
	if (isDateString(q)) {
		return {
			kind: 'date_math',
			subkind: 'weekday',
			targetDate: q
		};
	}

	return null;
}
