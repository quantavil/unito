<script lang="ts">
	import { copyWithToast } from '$lib/clipboard';
	import { toWordsEn, toWordsIn, toRoman, fromRoman } from '$lib/numerals/numerals';

	let numStr = $state('');
	let romanStr = $state('');
	let sourceId = $state<string | null>(null);

	// canonical integer behind both inputs; null when empty or invalid
	let n = $state<number | null>(null);

	function onNum(raw: string) {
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
</script>

<div class="grid">
	<div class="cell" class:source={sourceId === 'num'}>
		<label>
			<span class="cell-label">Number</span>
			<input
				type="text"
				inputmode="numeric"
				placeholder="0"
				value={numStr}
				oninput={(e) => onNum(e.currentTarget.value)}
			/>
		</label>
		<button class="copy" aria-label="Copy number" title="Copy" onclick={() => { if (numStr) copyWithToast(numStr); }}>⧉</button>
	</div>

	<div class="cell" class:source={sourceId === 'roman'}>
		<label>
			<span class="cell-label">Roman (1–3999)</span>
			<input
				type="text"
				placeholder="—"
				value={romanStr}
				oninput={(e) => onRoman(e.currentTarget.value)}
			/>
		</label>
		<button class="copy" aria-label="Copy Roman numeral" title="Copy" onclick={() => { if (romanStr) copyWithToast(romanStr); }}>⧉</button>
	</div>

	<div class="cell">
		<span class="cell-label">English words</span>
		<div class="readout">{wordsEn ?? '—'}</div>
		<button class="copy" aria-label="Copy English words" title="Copy" onclick={() => { if (wordsEn) copyWithToast(wordsEn); }}>⧉</button>
	</div>

	<div class="cell">
		<span class="cell-label">Indian words</span>
		<div class="readout">{wordsIn ?? '—'}</div>
		<button class="copy" aria-label="Copy Indian words" title="Copy" onclick={() => { if (wordsIn) copyWithToast(wordsIn); }}>⧉</button>
	</div>
</div>

<style>
	.readout {
		min-height: 1.4em;
		padding-right: 34px;
		font: 600 19px var(--sans);
		color: var(--ink);
		word-break: break-word;
		text-transform: capitalize;
	}
</style>
