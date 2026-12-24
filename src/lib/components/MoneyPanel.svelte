<script lang="ts">
	import { emi, sipValue } from '#lib/engine/calculators.ts';
	import { formatAmount } from '#lib/format.ts';
	import { notation, precision } from '#lib/stores/settings.ts';
	import ToolCard from './ToolCard.svelte';

	// a number input binds null while it is empty
	type Field = number | null;

	let loan = $state<Field>(500000);
	let loanRate = $state<Field>(9);
	let loanYears = $state<Field>(5);

	let monthly = $state<Field>(5000);
	let sipRate = $state<Field>(12);
	let sipYears = $state<Field>(10);

	let bill = $state<Field>(1200);
	let tipRate = $state<Field>(0);
	let people = $state<Field>(4);

	// group thousands on screen: 1161695.38 is hard to read at a glance
	let amount = $derived((n: number) => {
		const text = formatAmount(n, $notation, $precision);
		if ($notation !== 'auto' && $notation !== 'decimal') return text;
		return Number(text).toLocaleString('en-US', { maximumFractionDigits: 2 });
	});

	const usable = (...values: Field[]) => values.every((v) => v !== null && v >= 0);
	/** whole months in a term of 1 month to 100 years, else 0 */
	const term = (years: number) => {
		const months = Math.round(years * 12);
		return months >= 1 && months <= 1200 ? months : 0;
	};

	let loanResult = $derived.by(() => {
		const inputs = [loan, loanRate, loanYears];
		const months = usable(...inputs) ? term(inputs[2]!) : 0;
		if (!months) return { answer: 'Enter the loan, rate and years', detail: '' };
		const each = emi(loan!, loanRate!, months);
		return {
			answer: `${amount(each)} a month`,
			detail: `${amount(each * months - loan!)} interest · ${amount(each * months)} repaid over ${months} months`
		};
	});

	let sipResult = $derived.by(() => {
		const inputs = [monthly, sipRate, sipYears];
		const months = usable(...inputs) ? term(inputs[2]!) : 0;
		if (!months) return { answer: 'Enter the amount, return and years', detail: '' };
		const final = sipValue(monthly!, sipRate!, months);
		const invested = monthly! * months;
		return {
			answer: amount(final),
			detail: `${amount(invested)} invested · ${amount(final - invested)} returns, if the rate holds`
		};
	});

	let splitResult = $derived.by(() => {
		if (!usable(bill, tipRate, people) || !Number.isInteger(people!) || !people)
			return { answer: 'Enter the bill and number of people', detail: '' };
		const tip = (bill! * tipRate!) / 100;
		return {
			answer: `${amount((bill! + tip) / people)} each`,
			detail: `${amount(bill! + tip)} in total${tip ? `, ${amount(tip)} of it tip` : ''}`
		};
	});
</script>

{#snippet field(label: string, value: Field, set: (v: Field) => void)}
	<label>
		<span>{label}</span>
		<input
			class="field"
			type="number"
			min="0"
			step="any"
			inputmode="decimal"
			{value}
			oninput={(e) => {
				const v = e.currentTarget.valueAsNumber;
				set(Number.isNaN(v) ? null : v);
			}}
		/>
	</label>
{/snippet}

<div class="toolgrid">
	<ToolCard id="m-emi" title="Loan EMI" {...loanResult}>
		{@render field('Loan amount', loan, (v) => (loan = v))}
		{@render field('Interest, % a year', loanRate, (v) => (loanRate = v))}
		{@render field('Years', loanYears, (v) => (loanYears = v))}
	</ToolCard>

	<ToolCard id="m-sip" title="SIP (monthly investment)" {...sipResult}>
		{@render field('Every month', monthly, (v) => (monthly = v))}
		{@render field('Expected return, % a year', sipRate, (v) => (sipRate = v))}
		{@render field('Years', sipYears, (v) => (sipYears = v))}
	</ToolCard>

	<ToolCard id="m-split" title="Split a bill" {...splitResult}>
		{@render field('Bill', bill, (v) => (bill = v))}
		{@render field('Tip, %', tipRate, (v) => (tipRate = v))}
		{@render field('People', people, (v) => (people = v))}
	</ToolCard>
</div>
