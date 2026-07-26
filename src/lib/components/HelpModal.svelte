<script lang="ts">
	let { isOpen = $bindable(false), onselect } = $props<{
		isOpen: boolean;
		onselect?: (val: string) => void;
	}>();

	// Native <dialog>.showModal() gives us the focus trap, Esc-to-close, focus
	// restore, and inert background for free — none of it worth hand-rolling.
	let dialogEl = $state<HTMLDialogElement>();

	$effect(() => {
		if (!dialogEl) return;
		if (isOpen && !dialogEl.open) dialogEl.showModal();
		else if (!isOpen && dialogEl.open) dialogEl.close();
	});

	const examples = [
		{
			title: 'Unit Conversions',
			items: [
				{ label: 'Length', code: '12 km to mi' },
				{ label: 'Temperature', code: '32 c to f' },
				{ label: 'Mass / Weight', code: '5 kg to lbs' },
				{ label: 'Fuel Economy', code: '10 l/100km to mpg' }
			]
		},
		{
			title: 'Live Currency Exchange',
			items: [
				{ label: 'USD to Euro', code: '100 usd to eur' },
				{ label: 'Lek to Dollar (uppercase clash)', code: '500 ALL to USD' },
				{ label: 'Pound to Yen', code: '25 gbp to jpy' }
			]
		},
		{
			title: 'Date Math & Durations',
			items: [
				{ label: 'Date Arithmetic', code: 'today + 45 days' },
				{ label: 'Subtractions', code: '2026-07-18 - 3 weeks' },
				{ label: 'Time between Dates', code: 'today to 2026-12-25' },
				{ label: 'Weekday Lookup', code: '2026-12-25' }
			]
		},
		{
			title: 'Numerals',
			items: [
				{ label: 'Number to words', code: '1234 to words' },
				{ label: 'Number to Roman', code: '2026 to roman' },
				{ label: 'Roman to number', code: 'mcmxcix to number' },
				{ label: 'Indian scale', code: '2500000 to crore' },
				{ label: 'Decimal to fraction', code: '0.375 to fraction' }
			]
		},
		{
			title: 'Number Bases',
			items: [
				{ label: 'Decimal to hex', code: '255 to hex' },
				{ label: 'Several at once', code: '255 to hex, bin, oct' },
				{ label: 'Hex to decimal', code: '0xff to dec' },
				{ label: 'Binary in', code: '0b1010 to hex' }
			]
		},
		{
			title: 'Math Expressions & Units',
			items: [
				{ label: 'Combined Units', code: '5 ft + 10 in in cm' },
				{ label: 'Percentages', code: '15% of 240' },
				{ label: 'Calculations', code: '1200 * 1.15' },
				{ label: 'Complex Math', code: 'sin(45 deg) + 2^3' }
			]
		}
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
	aria-labelledby="modal-title"
>
	<div class="modal-content">
		<div class="modal-header">
			<h2 id="modal-title">How to use Almanac</h2>
			<button class="close-btn" onclick={() => (isOpen = false)} aria-label="Close guide">×</button>
		</div>

		<div class="modal-body">
			<p class="intro">
				Almanac is a keyboard-first converter and calculator. Type any expression below, and the app
				will instantly parse and compute the result. Click any example below to try it!
			</p>

			<div class="examples-grid">
				{#each examples as group}
					<div class="example-group">
						<h3>{group.title}</h3>
						<ul>
							{#each group.items as item}
								<li>
									<span class="ex-label">{item.label}:</span>
									<button
										class="ex-code"
										onclick={() => {
											if (onselect) onselect(item.code);
											isOpen = false;
										}}
									>
										<code>{item.code}</code>
									</button>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>

			<div class="example-group shortcuts">
				<h3>Keyboard</h3>
				<ul class="keys">
					<li><kbd>/</kbd> focus the smart bar</li>
					<li><kbd>↑</kbd> <kbd>↓</kbd> move through suggestions</li>
					<li><kbd>Enter</kbd> copy the result and save it to history</li>
					<li><kbd>Esc</kbd> clear the smart bar</li>
					<li>Any other key starts typing straight into the bar</li>
				</ul>
			</div>
		</div>
	</div>
</dialog>
