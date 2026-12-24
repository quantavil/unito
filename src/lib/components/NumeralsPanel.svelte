<script lang="ts">
	import { copyWithToast } from '#lib/clipboard.ts';
	import { toWordsEn, toWordsIn, toRoman, fromRoman } from '#lib/numerals/numerals.ts';
	import Icon from '#lib/ui/Icon.svelte';

	// a year stands in until something is typed
	let numStr = $state('2027');
	let romanStr = $state('MMXXVII');
	let sourceId = $state<string | null>(null);
	let sample = $state(true);

	// canonical integer behind both inputs; null when empty or invalid
	let n = $state<number | null>(2027);

	function onNum(raw: string) {
		sample = false;
		sourceId = 'num';
		// only a leading "-" is meaningful; strip any other non-digits so the shown
		// input can't disagree with the parsed value (e.g. "1-2" -> "12").
		const neg = raw.startsWith('-');
		const sanitized = (neg ? '-' : '') + (neg ? raw.slice(1) : raw).replace(/[^0-9]/g, '');
		numStr = sanitized;
		if (sanitized === '' || sanitized === '-') {
			n = null;
			romanStr = '';
			return;
		}
		const parsed = parseInt(sanitized, 10);
		n = Number.isSafeInteger(parsed) ? parsed : null;
		romanStr = n !== null ? (toRoman(n) ?? '') : '';
	}

	function onRoman(raw: string) {
		sample = false;
		sourceId = 'roman';
		const sanitized = raw.replace(/[^mdclxviMDCLXVI]/g, '').toUpperCase();
		romanStr = sanitized;
		if (sanitized === '') {
			n = null;
			numStr = '';
			return;
		}
		n = fromRoman(sanitized);
		numStr = n !== null ? String(n) : '';
	}

	let wordsEn = $derived(n !== null ? toWordsEn(n) : null);
	let wordsIn = $derived(n !== null ? toWordsIn(n) : null);

	const select = (e: FocusEvent) => {
		const el = e.currentTarget as HTMLInputElement;
		if (sample) requestAnimationFrame(() => el.select());
	};
</script>

{#snippet copy(label: string, text: string | null)}
	<button
		class="btn ghost icon reveal"
		aria-label="Copy {label}"
		title="Copy"
		onclick={() => {
			if (text) void copyWithToast(text);
		}}
	>
		<Icon name="copy" size={16} />
	</button>
{/snippet}

<div class="plate pairs">
	<div class={['cell', { source: sourceId === 'num' }]}>
		<div class="cell-head">
			<label class="cell-label" for="num-arabic">Number</label>
			{@render copy('number', numStr)}
		</div>
		<input
			id="num-arabic"
			class={['cell-value', { sample }]}
			inputmode="numeric"
			autocomplete="off"
			placeholder="–"
			value={numStr}
			onfocus={select}
			oninput={(e) => onNum(e.currentTarget.value)}
		/>
	</div>

	<div class={['cell', { source: sourceId === 'roman' }]}>
		<div class="cell-head">
			<label class="cell-label" for="num-roman">
				Roman <span class="cell-unit">1–3999</span>
			</label>
			{@render copy('Roman numeral', romanStr)}
		</div>
		<input
			id="num-roman"
			class={['cell-value', { sample }]}
			autocomplete="off"
			autocapitalize="characters"
			placeholder="–"
			value={romanStr}
			onfocus={select}
			oninput={(e) => onRoman(e.currentTarget.value)}
		/>
	</div>

	{#each [{ label: 'English words', text: wordsEn }, { label: 'Indian words', text: wordsIn }] as w (w.label)}
		<div class="cell words">
			<div class="cell-head">
				<span class="cell-label">{w.label}</span>
				{@render copy(w.label, w.text)}
			</div>
			<p class={['readout', { sample }]}>{w.text ?? '–'}</p>
		</div>
	{/each}
</div>

<style>
	.words {
		grid-column: 1 / -1;
	}
	.readout {
		font-size: var(--text-xl);
		font-weight: 500;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.readout::first-letter {
		text-transform: uppercase;
	}
	.readout.sample {
		color: var(--ink-2);
	}
</style>
