<script lang="ts">
	import { activeCategory } from '#lib/stores/settings.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let {
		isOpen = $bindable(false),
		onselect
	}: {
		isOpen: boolean;
		onselect?: (val: string) => void;
	} = $props();

	// Native <dialog>.showModal() gives us the focus trap, Esc-to-close, focus
	// restore, and inert background for free — none of it worth hand-rolling.
	let dialogEl = $state<HTMLDialogElement>();

	$effect(() => {
		if (!dialogEl) return;
		if (isOpen && !dialogEl.open) dialogEl.showModal();
		else if (!isOpen && dialogEl.open) dialogEl.close();
	});

	const examples: { title: string; items: [label: string, code: string][] }[] = [
		{
			title: 'Units',
			items: [
				['Length', '12 km to mi'],
				['Temperature', '72 f to c'],
				['Several targets', '10 km to mi, ft, m'],
				['Compound input', '5 ft 10 in to cm'],
				['Fuel economy', '10 l/100km to mpg']
			]
		},
		{
			title: 'Money',
			items: [
				['Live rates', '100 usd to eur'],
				['Lakh and crore', '2 lakh inr to usd'],
				['Uppercase for clashes', '500 ALL to USD'],
				['Loan instalment', 'emi 5 lakh at 9% for 5 years'],
				['Monthly investing', 'sip 5000 at 12% for 10 years'],
				['Split a bill', '1200 split 4'],
				['Tip', '10% tip on 850']
			]
		},
		{
			title: 'Percent',
			items: [
				['Percent of', '15% of 240'],
				['Discount', '20% off 1500'],
				['Share', 'what % of 80 is 20'],
				['Change', '% change 80 to 100']
			]
		},
		{
			title: 'GST',
			items: [
				['Add GST', '18% gst on 1000'],
				['Added with a plus', '1000 + 18% gst'],
				['Take GST out', 'remove 18% gst from 1180']
			]
		},
		{
			title: 'Time zones',
			items: [
				['Between zones', '3pm ist to pst'],
				['By city', 'noon london to new york'],
				['24-hour clock', '15:00 to utc'],
				['Time now', 'now in tokyo'],
				['Time difference', '9am to 5:30pm'],
				['Add hours', '8:20pm + 5 hr']
			]
		},
		{
			title: 'Dates',
			items: [
				['Add time', 'today + 90 days'],
				['Countdown', 'days until 1 jan'],
				['Days since', 'days since 25 dec'],
				['Weekday', '2027-01-26'],
				['Coming weekday', 'next friday'],
				['Working days', 'today + 10 working days'],
				['Age', 'age 1995-03-12']
			]
		},
		{
			title: 'Numbers',
			items: [
				['Hex, binary, octal', '255 to hex, bin, oct'],
				['Words', '1234 to words'],
				['Roman', '2027 to roman'],
				['Fraction', '0.375 to fraction']
			]
		},
		{
			title: 'Calculator',
			items: [
				['Arithmetic', '1200 * 1.15'],
				['Unit maths', '100 km / 2 h to mph'],
				['Functions', 'sin(45 deg) + 2^3'],
				['In words', 'half of 300'],
				['Body mass index', 'bmi 70 kg 175 cm']
			]
		}
	];

	const sections: [id: string, name: string, does: string][] = [
		['length', 'Unit categories', 'Type in any box and every other unit updates'],
		['date', 'Date', 'Difference and add or subtract (dates with time), age, time zones'],
		['money', 'Money', 'Loan EMI, SIP returns, split a bill with a tip'],
		['bmi', 'BMI', 'Body mass index and healthy weight range'],
		['numerals', 'Numerals', 'Indian and English words, Roman numerals'],
		['bases', 'Bases', 'Decimal, hex, binary, octal'],
		['encode', 'Encode', 'Text, Base64, URL and hex']
	];

	const keys: [keys: string[], action: string][] = [
		[['/'], 'Jump to the smart bar (also Ctrl or ⌘ + K)'],
		[['↑', '↓'], 'Move through unit suggestions'],
		[['Enter'], 'Copy the answer and keep it in history'],
		[['Esc'], 'Clear the bar'],
		[['Alt', '↑', '↓'], 'Previous or next category'],
		[['?'], 'Open this guide']
	];
</script>

<dialog
	class="help-dialog"
	bind:this={dialogEl}
	onclose={() => (isOpen = false)}
	onclick={(e) => {
		// a click landing on the dialog itself (not its content) is the backdrop
		if (e.target === dialogEl) isOpen = false;
	}}
	aria-labelledby="help-title"
>
	<div class="modal-content">
		<div class="modal-header">
			<h2 id="help-title">How to use Unito</h2>
			<button class="btn ghost icon" onclick={() => (isOpen = false)} aria-label="Close guide">
				<Icon name="close" size={20} />
			</button>
		</div>

		<div class="modal-body">
			<p class="intro">
				There are two ways to use Unito: open a section and fill in its boxes, or write what you
				want in the bar, the way you would say it.
			</p>

			<section class="sections">
				<h3>Sections</h3>
				<p class="intro">
					Pick one from the list on the left, or from the Categories button on a small screen.
				</p>
				<ul>
					{#each sections as [id, name, does] (id)}
						<li>
							<button
								class="ex-code"
								onclick={() => {
									activeCategory.set(id);
									isOpen = false;
								}}
							>
								<strong>{name}</strong>
								<span>{does}</span>
							</button>
						</li>
					{/each}
				</ul>
			</section>

			<h3 class="bar-title">Type it in the bar</h3>
			<p class="intro">
				Pick an example to try it. Typing anywhere on the page goes straight to the bar.
			</p>

			<div class="examples">
				{#each examples as group (group.title)}
					<section>
						<h3>{group.title}</h3>
						<ul>
							{#each group.items as [label, code] (code)}
								<li>
									<button
										class="ex-code"
										onclick={() => {
											onselect?.(code);
											isOpen = false;
										}}
									>
										<code>{code}</code>
										<span>{label}</span>
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</div>

			<section class="keys">
				<h3>Keyboard</h3>
				<dl>
					{#each keys as [combo, action] (action)}
						<div>
							<dt>
								{#each combo as k (k)}<kbd>{k}</kbd>{/each}
							</dt>
							<dd>{action}</dd>
						</div>
					{/each}
				</dl>
			</section>
		</div>
	</div>
</dialog>

<style>
	dialog {
		width: min(52rem, 100% - 1.5rem);
		max-width: none;
		max-height: min(46rem, 100dvh - 1.5rem);
		padding: 0;
		overflow: hidden;
		border: 1px solid var(--line-strong);
		border-radius: var(--r-3);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--lift);
		opacity: 0;
		translate: 0 12px;
		transition:
			opacity 200ms var(--ease),
			translate 200ms var(--ease),
			overlay 200ms allow-discrete,
			display 200ms allow-discrete;
	}
	dialog[open] {
		display: flex;
		opacity: 1;
		translate: 0 0;
		@starting-style {
			opacity: 0;
			translate: 0 12px;
		}
	}
	dialog::backdrop {
		background: oklch(0.12 0.02 265 / 55%);
	}
	.modal-content {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-height: 0;
	}
	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-4);
		padding: var(--s-3) var(--s-3) var(--s-3) var(--s-5);
		border-bottom: 1px solid var(--line);
	}
	h2 {
		font-size: var(--text-xl);
		font-weight: 600;
		font-stretch: 90%;
		letter-spacing: -0.01em;
	}
	.modal-body {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: var(--s-4) var(--s-5) var(--s-5);
	}
	.intro {
		color: var(--ink-2);
		max-width: 60ch;
	}
	.examples {
		columns: 2 18rem;
		column-gap: var(--s-6);
		margin-top: var(--s-4);
	}
	section {
		break-inside: avoid;
		margin-bottom: var(--s-4);
	}
	h3 {
		margin-bottom: var(--s-1);
		font-size: var(--text-s);
		font-weight: 650;
	}
	.ex-code {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-3);
		width: 100%;
		min-height: var(--control);
		padding: var(--s-1) var(--s-2);
		border: 0;
		border-top: 1px solid var(--line);
		background: none;
		text-align: left;
	}
	.ex-code:hover {
		background: var(--signal-wash);
	}
	code {
		font: 500 var(--text-s) var(--mono);
	}
	.ex-code span {
		color: var(--ink-2);
		font-size: var(--text-xs);
		text-align: right;
	}
	.keys {
		margin: var(--s-2) 0 0;
	}
	.sections {
		margin-top: var(--s-4);
	}
	.sections ul {
		margin-top: var(--s-2);
	}
	.sections strong {
		font-size: var(--text-s);
		font-weight: 600;
		white-space: nowrap;
	}
	.bar-title {
		margin-top: var(--s-2);
	}
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		column-gap: var(--s-6);
		margin: 0;
	}
	dl div {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding-block: var(--s-2);
		border-top: 1px solid var(--line);
		font-size: var(--text-s);
	}
	dt {
		display: flex;
		gap: 3px;
		min-width: 6.5rem;
	}
	dd {
		margin: 0;
		color: var(--ink-2);
	}
</style>
