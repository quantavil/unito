export type Notation = 'auto' | 'decimal' | 'fraction' | 'scientific' | 'engineering' | 'indian';

export const NOTATIONS: { id: Notation; label: string }[] = [
	{ id: 'auto', label: 'Auto' },
	{ id: 'decimal', label: 'Decimal' },
	{ id: 'fraction', label: 'Fraction' },
	{ id: 'indian', label: 'Indian' },
	{ id: 'scientific', label: 'Scientific' },
	{ id: 'engineering', label: 'Engineering' }
];

/** Largest denominator allowed at a given precision setting: 2..10 -> 4..1024. */
export const maxDenominator = (sig: number) => 2 ** sig;

/**
 * Format a number to `sig` significant digits in the requested notation.
 * auto: plain decimal inside 1e-6..1e12, exponential outside.
 * decimal: always expanded, never an exponent.
 * fraction: mixed number with denominator up to 2^sig; see toFraction.
 * indian: grouped using Indian format (lakh/crore).
 * scientific: mantissa in [1,10) × 10^e.
 * engineering: like scientific but exponent is a multiple of 3.
 */
export function formatNumber(n: number, notation: Notation = 'auto', sig = 6): string {
	if (!Number.isFinite(n)) return '—';
	if (n === 0) return '0';
	switch (notation) {
		case 'decimal':
			return n.toLocaleString('en-US', { useGrouping: false, maximumSignificantDigits: sig });
		case 'fraction':
			return toFraction(n, maxDenominator(sig));
		case 'indian':
			return n.toLocaleString('en-IN', { maximumSignificantDigits: sig });
		case 'scientific': {
			const [mantissa, exp] = n.toExponential(sig - 1).split('e');
			return `${parseFloat(mantissa)}e${exp}`;
		}
		case 'engineering': {
			const exp = Math.floor(Math.log10(Math.abs(n)) / 3) * 3;
			const mantissa = parseFloat((n / 10 ** exp).toPrecision(sig));
			return `${mantissa}e${exp >= 0 ? '+' : ''}${exp}`;
		}
		default: {
			const abs = Math.abs(n);
			if (abs >= 1e12 || abs < 1e-6) return n.toExponential(4);
			return String(parseFloat(n.toPrecision(sig)));
		}
	}
}

/** Money-style rounding: two decimals, without the significant-digit cut. */
export function formatAmount(n: number, notation: Notation, precision: number): string {
	if (notation === 'scientific' || notation === 'engineering')
		return formatNumber(n, notation, precision);
	const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
	return formatNumber(rounded, notation === 'fraction' ? 'auto' : notation, 15);
}

/**
 * Closest fraction to `x` (0 <= x < 1) with denominator <= maxDen, from the
 * convergents of its continued-fraction expansion.
 */
function bestFraction(x: number, maxDen: number): [number, number] {
	let [pPrev, p] = [0, 1];
	let [qPrev, q] = [1, 0];
	let b = x;
	for (let i = 0; i < 32; i++) {
		const a = Math.floor(b);
		const pNext = a * p + pPrev;
		const qNext = a * q + qPrev;
		if (qNext > maxDen) break;
		[pPrev, p] = [p, pNext];
		[qPrev, q] = [q, qNext];
		const rest = b - a;
		if (rest < 1e-12) break;
		b = 1 / rest;
	}
	return [p, q];
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/**
 * Mixed number, e.g. 5.375 -> "5 3/8" and 0.375 -> "3/8".
 *
 * An exact fraction is used whenever one exists under the cap, which covers
 * both the binary denominators imperial measurements need and friendly ones
 * like 1/3. Otherwise the value is snapped to the nearest 1/maxDen and marked
 * "≈": 7.45645 becomes "≈ 7 29/64", not the mathematically closer but useless
 * "7 21/46", and never a fraction pretending to be exact.
 */
export function toFraction(n: number, maxDen = 64): string {
	let whole = Math.trunc(n);
	const rest = Math.abs(n - whole);

	// "exact" to the resolution the app actually displays (6 significant digits),
	// so a hand-typed 0.333333 reads as 1/3 rather than as a snapped 21/64
	let [p, q] = bestFraction(rest, maxDen);
	const exact = Math.abs(rest - p / q) < 1e-6;
	if (!exact) {
		// snap to the ruler: nearest 1/maxDen, reduced
		p = Math.round(rest * maxDen);
		q = maxDen;
		const g = gcd(p, q) || 1;
		p /= g;
		q /= g;
	}
	if (p === q) {
		// the remainder rounded up to a whole unit (0.9999… at this cap)
		whole += n < 0 ? -1 : 1;
		p = 0;
	}
	// n === 0 returned earlier, so landing on 0/1 here means a real value too
	// small to register as a fraction — show the decimal rather than "0"
	if (p === 0 && whole === 0) return formatNumber(n, 'auto');

	const wholeStr = whole === 0 ? '' : whole.toLocaleString('en-US');
	const sign = !wholeStr && n < 0 ? '-' : '';
	let out: string;
	if (p === 0) out = wholeStr || '0';
	else if (wholeStr) out = `${wholeStr} ${p}/${q}`;
	else out = `${sign}${p}/${q}`;
	return exact ? out : `≈ ${out}`;
}

/**
 * Read back anything formatNumber can produce — grouped digits, an exponent, or
 * a mixed fraction — so a formatted cell stays editable in every notation.
 */
export function parseLoose(raw: string): number {
	const s = raw.replace(/[≈,\s]+/g, ' ').trim();
	if (!s) return NaN;
	const mixed = s.match(/^(-?\d+)?\s*(-?\d+)\/(\d+)$/);
	if (mixed) {
		const [, w, num, den] = mixed;
		const whole = w ? parseInt(w, 10) : 0;
		const frac = parseInt(num, 10) / parseInt(den, 10);
		return whole < 0 || w?.startsWith('-') ? whole - frac : whole + frac;
	}
	return parseFloat(s.replace(/\s/g, ''));
}

/** Auto-notation shorthand; the historical default formatter. */
export function formatSigFigs(n: number, sig = 6): string {
	return formatNumber(n, 'auto', sig);
}
