/** Loan, savings and body-mass formulas behind the smart bar. */

/** Monthly instalment on a reducing-balance loan; `rate` is percent a year. */
export function emi(principal: number, rate: number, months: number): number {
	const i = rate / 1200;
	return i ? (principal * i) / (1 - (1 + i) ** -months) : principal / months;
}

/** Value of a monthly investment paid at the start of each month, compounded monthly. */
export function sipValue(monthly: number, rate: number, months: number): number {
	const i = rate / 1200;
	return i ? monthly * (((1 + i) ** months - 1) / i) * (1 + i) : monthly * months;
}

/** WHO adult bands. */
export function bmiBand(bmi: number): string {
	if (bmi < 18.5) return 'underweight';
	if (bmi < 25) return 'healthy weight';
	if (bmi < 30) return 'overweight';
	return 'obese';
}
