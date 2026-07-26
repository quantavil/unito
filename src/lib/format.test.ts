import { describe, expect, it } from 'vitest';
import { formatNumber, formatSigFigs, maxDenominator, parseLoose } from './format';

describe('formatSigFigs', () => {
	it('formats to 6 significant digits by default', () => {
		expect(formatSigFigs(7.456454306)).toBe('7.45645');
		expect(formatSigFigs(16.40419948)).toBe('16.4042');
	});
	it('never renders a misleading zero for small values', () => {
		expect(formatSigFigs(0.0004)).toBe('0.0004');
		expect(formatSigFigs(0.000621371)).toBe('0.000621371');
	});
	it('strips trailing zeros', () => {
		expect(formatSigFigs(500)).toBe('500');
		expect(formatSigFigs(1.5)).toBe('1.5');
	});
	it('falls back to exponential for extreme magnitudes', () => {
		expect(formatSigFigs(1.23456789e13)).toBe('1.2346e+13');
		expect(formatSigFigs(0.0000001234)).toBe('1.2340e-7');
	});
	it('handles zero and non-finite', () => {
		expect(formatSigFigs(0)).toBe('0');
		expect(formatSigFigs(Infinity)).toBe('—');
		expect(formatSigFigs(NaN)).toBe('—');
	});
});

describe('formatNumber notations', () => {
	it('auto matches formatSigFigs', () => {
		expect(formatNumber(7.456454306)).toBe('7.45645');
		expect(formatNumber(1.23456789e13)).toBe('1.2346e+13');
	});
	it('decimal always expands, never an exponent', () => {
		expect(formatNumber(1234567890123, 'decimal')).toBe('1234570000000');
		expect(formatNumber(0.0000001234, 'decimal')).toBe('0.0000001234');
		expect(formatNumber(500, 'decimal')).toBe('500');
	});
	it('scientific normalizes mantissa to [1,10)', () => {
		expect(formatNumber(1609.344, 'scientific')).toBe('1.60934e+3');
		expect(formatNumber(0.5, 'scientific')).toBe('5e-1');
		expect(formatNumber(-1609.344, 'scientific')).toBe('-1.60934e+3');
	});
	it('engineering uses exponents in steps of 3', () => {
		expect(formatNumber(1609.344, 'engineering')).toBe('1.60934e+3');
		expect(formatNumber(0.5, 'engineering')).toBe('500e-3');
		expect(formatNumber(12345678, 'engineering')).toBe('12.3457e+6');
	});
	it('indian groups numbers using lakhs and crores', () => {
		expect(formatNumber(150000, 'indian')).toBe('1,50,000');
		expect(formatNumber(20000000, 'indian')).toBe('2,00,00,000');
	});
	it('all notations handle zero and non-finite', () => {
		for (const nt of ['auto', 'decimal', 'indian', 'scientific', 'engineering'] as const) {
			expect(formatNumber(0, nt)).toBe('0');
			expect(formatNumber(NaN, nt)).toBe('—');
			expect(formatNumber(Infinity, nt)).toBe('—');
		}
	});
});

describe('fraction notation', () => {
	const f = (n: number, sig = 6) => formatNumber(n, 'fraction', sig);

	it('gives exact fractions for binary denominators (the imperial case)', () => {
		expect(f(0.375)).toBe('3/8');
		expect(f(5.375)).toBe('5 3/8');
		expect(f(0.0625)).toBe('1/16');
		expect(f(-5.375)).toBe('-5 3/8');
		expect(f(10.5)).toBe('10 1/2');
	});
	it('gives exact fractions for other denominators under the cap', () => {
		expect(f(1 / 3)).toBe('1/3');
		expect(f(4 + 1 / 3)).toBe('4 1/3');
		expect(f(1 / 7)).toBe('1/7');
	});
	it('marks an inexact value and snaps it to the denominator cap', () => {
		// not 7 21/46: closer, but nobody owns a ruler in 46ths
		expect(f(7.4564)).toBe('≈ 7 29/64');
		expect(f(2070.0779)).toBe('≈ 2,070 5/64');
	});
	it('leaves integers and zero alone', () => {
		expect(f(7)).toBe('7');
		expect(f(-7)).toBe('-7');
		expect(f(0)).toBe('0');
	});
	it('falls back to a decimal rather than reporting a nonzero value as "0"', () => {
		expect(f(1e-9)).toBe(formatNumber(1e-9, 'auto'));
		expect(f(0.1, 2)).toBe('0.1');
		expect(f(0.004)).toBe('0.004');
	});
	it('treats a hand-typed decimal as the fraction it means', () => {
		expect(f(0.333333)).toBe('1/3');
		expect(f(0.666667)).toBe('2/3');
	});
	it('carries a remainder that rounds up to a whole unit', () => {
		expect(f(4.999999)).toBe('≈ 5');
		expect(f(-0.999999)).toBe('≈ -1');
	});
	it('tightens with the precision setting', () => {
		expect(f(0.375, 3)).toBe('3/8');
		expect(maxDenominator(6)).toBe(64);
	});
});

describe('parseLoose', () => {
	it('reads back everything formatNumber writes', () => {
		for (const [notation, n] of [
			['fraction', 5.375],
			['fraction', -5.375],
			['fraction', 0.375],
			['indian', 1234.5],
			['scientific', 1234.5],
			['engineering', 12345],
			['auto', 7.45645]
		] as const) {
			expect(parseLoose(formatNumber(n, notation, 6))).toBeCloseTo(n, 3);
		}
	});
	it('handles a bare or mixed fraction typed by hand', () => {
		expect(parseLoose('3/8')).toBe(0.375);
		expect(parseLoose('5 3/8')).toBe(5.375);
		expect(parseLoose('-5 3/8')).toBe(-5.375);
		expect(parseLoose('≈ 5 3/8')).toBe(5.375);
	});
});
