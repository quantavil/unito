<script lang="ts">
	import { categories, convert } from '#lib/registry/index.ts';
	import type { MultiRow } from '#lib/engine/engine.ts';
	import { formatNumber, parseLoose } from '#lib/format.ts';
	import { notation, precision } from '#lib/stores/settings.ts';
	import { copyWithToast } from '#lib/clipboard.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import ScaleRule from './ScaleRule.svelte';

	let {
		source,
		equation = true,
		value,
		unit,
		multi,
		fast,
		oncopy,
		onshare,
		onswap
	}: {
		/** the left-hand side of the equation, as the user typed it */
		source: string;
		/** false for whole-sentence questions, where "=" would read oddly */
		equation?: boolean;
		value: string;
		unit: string;
		multi?: MultiRow[];
		fast?: { categoryId: string; fromId: string; toId: string; raw: number };
		oncopy: () => void;
		onshare: () => void;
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
				id: u.id,
				name: u.name,
				symbol: u.symbol,
				value: formatNumber(
					convert(fast.raw, fast.categoryId, fast.toId, u.id),
					$notation,
					$precision
				)
			}));
	});

	let indianLabel = $derived.by(() => {
		if (unit !== 'INR') return '';
		const numValue = parseFloat(value.replace(/,/g, ''));
		if (!Number.isFinite(numValue)) return '';
		const absVal = Math.abs(numValue);
		if (absVal >= 1e7) return `(${formatNumber(numValue / 1e7, $notation, 4)} crore)`;
		if (absVal >= 1e5) return `(${formatNumber(numValue / 1e5, $notation, 4)} lakh)`;
		return '';
	});

	// breakdowns name one row as the answer; lists of targets don't
	let headline = $derived(multi?.find((m) => !m.error && m.value === value));
	// only plain figures belong on the scale; clock times and sentences don't
	let magnitude = $derived.by(() => {
		if (fast) return fast.raw;
		const text = multi ? ((headline ?? multi.find((m) => !m.error))?.value ?? '') : value;
		return text.includes(':') ? undefined : parseLoose(text);
	});

	// drives the readout size so the whole answer stays on one line where it can
	let chars = $derived(value.length + (unit ? unit.length * 0.7 + 0.5 : 0));
</script>

<!-- Clicking anywhere on the card copies; the Copy button is the keyboard and
     screen-reader path, so the card itself needs no button role (which would
     have made the other buttons buttons inside a button). -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="result-card" onclick={oncopy}>
	<ScaleRule value={magnitude} />
	<div class="body">
		<div class="head">
			<p class="source">
				{source}
				{#if equation}<span aria-hidden="true">=</span>{/if}
			</p>
			<!-- stop the card's click-to-copy from also firing for these buttons -->
			<div class="actions" onclick={(e) => e.stopPropagation()}>
				{#if onswap}
					<button class="btn icon swap-btn" onclick={onswap} title="Swap" aria-label="Swap units">
						<Icon name="swap" />
					</button>
				{/if}
				<button
					class="btn icon"
					onclick={onshare}
					title="Copy link to this result"
					aria-label="Copy link to this result"
				>
					<Icon name="link" />
				</button>
				<button class="btn solid copy-btn" onclick={oncopy} aria-label="Copy result">
					<Icon name="copy" size={16} />
					<span class="copy-text">Copy</span>
					<kbd aria-hidden="true">↵</kbd>
				</button>
			</div>
		</div>

		{#if multi}
			<ul class="multi">
				{#each multi as row, i (i)}
					{#if row.error}
						<li class="multi-row multi-err">{row.error}</li>
					{:else}
						<li class={['multi-row', { headline: row === headline }]}>
							<span class="num">{row.value}</span>
							{#if row.unit}<span class="unit">{row.unit}</span>{/if}
						</li>
					{/if}
				{/each}
			</ul>
		{:else}
			<p class={['readout', { long: chars > 14 }]} style:--ch={Math.max(chars, 4)}>
				<span class="num">{value}</span>
				{#if unit}<span class="unit">{unit}</span>{/if}
				{#if indianLabel}<span class="indian">{indianLabel}</span>{/if}
			</p>
			{#if siblings.length}
				<ul class="siblings" aria-label="Also equals">
					{#each siblings as s (s.id)}
						<li>
							<button
								class="sib"
								title="Copy {s.name}"
								onclick={(e) => {
									e.stopPropagation();
									void copyWithToast(s.value);
								}}
							>
								{s.value} <span>{s.symbol}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</div>
</div>

<style>
	.result-card {
		padding-top: 0.375rem;
		border: 1px solid var(--line);
		border-radius: var(--r-3);
		background: var(--surface);
		box-shadow: var(--lift);
		overflow: clip;
		cursor: copy;
	}
	.body {
		container-type: inline-size;
		padding: var(--s-2) var(--s-5) var(--s-5);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: var(--s-2) var(--s-4);
	}
	.source {
		color: var(--ink-2);
		font-size: var(--text-l);
		overflow-wrap: anywhere;
		min-width: 0;
	}
	.actions {
		display: flex;
		gap: var(--s-2);
		margin-left: auto;
		cursor: auto;
	}
	.copy-btn kbd {
		border-color: color-mix(in oklab, var(--on-signal) 30%, transparent);
		background: transparent;
		color: var(--on-signal);
	}
	@media (pointer: coarse) {
		kbd {
			display: none;
		}
	}
	.readout {
		margin-top: var(--s-3);
		/* one line when the answer fits: ~0.56em per tabular character */
		font-size: clamp(2.25rem, calc(100cqi / var(--ch) / 0.56), 6rem);
		font-weight: 600;
		line-height: 1.02;
		letter-spacing: -0.03em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.readout.long {
		font-size: clamp(2rem, calc(100cqi / var(--ch) / 0.48), 4rem);
		font-stretch: 82%;
		line-height: 1.1;
		letter-spacing: -0.015em;
	}
	.unit {
		color: var(--ink-2);
		font-size: max(0.5em, var(--text-xl));
		font-weight: 500;
		letter-spacing: -0.01em;
	}
	.indian {
		color: var(--ink-2);
		font-size: var(--text-l);
		font-weight: 450;
		letter-spacing: 0;
		white-space: nowrap;
	}
	.multi {
		margin-top: var(--s-3);
	}
	/* breakdowns (GST, discount, time zones) carry long labels that wrap under the figure */
	.multi-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: var(--s-3);
		padding-block: var(--s-2);
		border-top: 1px solid var(--line);
		font-size: clamp(1.625rem, 6cqi, 2.5rem);
		font-weight: 600;
		line-height: 1.15;
		letter-spacing: -0.02em;
	}
	.multi-row .num {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.multi .unit {
		min-width: 0;
		font-size: var(--text-m);
		letter-spacing: 0;
		overflow-wrap: anywhere;
	}
	.headline .num {
		color: var(--signal-ink);
	}
	.multi-err {
		color: var(--danger);
		font-size: var(--text-s);
		font-weight: 500;
		letter-spacing: 0;
	}
	.siblings {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
		margin-top: var(--s-4);
		padding-top: var(--s-4);
		border-top: 1px solid var(--line);
	}
	.sib {
		min-height: var(--control);
		padding: 0 var(--s-3);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: transparent;
		font-size: var(--text-s);
		font-weight: 550;
		cursor: copy;
	}
	.sib span {
		color: var(--ink-2);
		font-weight: 450;
	}
	.sib:hover {
		border-color: var(--line-strong);
		background: var(--surface-2);
	}
	@media (width < 30rem) {
		.body {
			padding-inline: var(--s-4);
		}
		.copy-text {
			display: none;
		}
	}
</style>
