<script lang="ts">
	import { categories, convert } from '$lib/registry';
	import type { MultiRow } from '$lib/engine/engine';
	import { formatNumber } from '$lib/format';
	import { notation, precision } from '$lib/stores/settings';

	let {
		value,
		unit,
		multi,
		fast,
		oncopy,
		onswap
	}: {
		value: string;
		unit: string;
		multi?: MultiRow[];
		fast?: { categoryId: string; fromId: string; toId: string; raw: number };
		oncopy: () => void;
		onswap?: () => void;
	} = $props();

	// sibling conversions only when we know the registry category (fast path).
	// Both ends are skipped — restating the input or the answer as a chip is noise.
	let siblings = $derived.by(() => {
		if (!fast) return [];
		const cat = categories[fast.categoryId];
		return cat.units
			.filter((u) => u.id !== fast.toId && u.id !== fast.fromId)
			.slice(0, 4)
			.map((u) => ({
				symbol: u.symbol,
				value: formatNumber(convert(fast.raw, fast.categoryId, fast.toId, u.id), $notation, $precision)
			}));
	});

	let indianLabel = $derived.by(() => {
		if (unit !== 'INR') return '';
		const numValue = parseFloat(value.replace(/,/g, ''));
		if (!Number.isFinite(numValue)) return '';
		const absVal = Math.abs(numValue);
		if (absVal >= 1e7) {
			return `(${formatNumber(numValue / 1e7, $notation, 4)} crore)`;
		}
		if (absVal >= 1e5) {
			return `(${formatNumber(numValue / 1e5, $notation, 4)} lakh)`;
		}
		return '';
	});
</script>

<!-- Clicking anywhere on the card copies; the Copy button is the keyboard and
     screen-reader path, so the card itself needs no button role (which would
     have made the swap button a button inside a button). -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="result-card" class:multi-card={multi} onclick={oncopy}>
	{#if multi}
		{#each multi as row}
			{#if row.error}
				<div class="multi-row multi-err">{row.error}</div>
			{:else}
				<div class="multi-row big"><span class="num">{row.value}</span>{#if row.unit}&nbsp;{row.unit}{/if}</div>
			{/if}
		{/each}
	{:else}
		<div class="result-header">
			<div class="big"><span class="num">{value}</span>{#if unit}&nbsp;{unit}{/if}{#if indianLabel}&nbsp;<span class="indian-label">{indianLabel}</span>{/if}</div>
			<div class="card-actions">
				{#if onswap}
					<button
						class="swap-btn"
						onclick={(e) => {
							e.stopPropagation();
							onswap();
						}}
						title="Swap conversion direction"
						aria-label="Swap units"
					>
						⇄
					</button>
				{/if}
				<button
					class="copy-btn"
					onclick={(e) => { e.stopPropagation(); oncopy(); }}
					aria-label="Copy result"
				>⧉ Copy</button>
			</div>
		</div>
		{#if siblings.length}
			<div class="siblings">
				{#each siblings as s}
					<span class="sib">{s.value} {s.symbol}</span>
				{/each}
			</div>
		{/if}
	{/if}
</div>
