<script lang="ts">
	import { categories, convert, type Unit } from '#lib/registry/index.ts';
	import { formatNumber, parseLoose } from '#lib/format.ts';
	import { notation, precision, pinned } from '#lib/stores/settings.ts';
	import { ratesAsOf, ratesStale } from '#lib/stores/rates.ts';
	import { copyWithToast } from '#lib/clipboard.ts';
	import { seed, rates } from '#lib/ui/seed.svelte.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let { categoryId }: { categoryId: string } = $props();
	let category = $derived(categories[categoryId]);

	/** what the user last typed into a cell; null = show the smart bar's value or a 1-unit sample */
	let typed = $state<{ unitId: string; raw: string } | null>(null);

	// a new smart-bar conversion takes the grid back from whatever was typed into it
	$effect(() => {
		seed.current;
		typed = null;
	});

	let followed = $derived(seed.current?.categoryId === categoryId ? seed.current : null);
	let sourceId = $derived(typed?.unitId ?? followed?.unitId ?? category.units[0].id);
	let sourceRaw = $derived(typed?.raw ?? String(followed?.value ?? 1));
	let isSample = $derived(!typed && !followed);
	let sourceUnit = $derived(category.units.find((u) => u.id === sourceId) ?? category.units[0]);

	// pinned units first, in registry order; rest after
	let orderedUnits = $derived.by<Unit[]>(() => {
		const pins = new Set($pinned[categoryId] ?? []);
		return [
			...category.units.filter((u) => pins.has(u.id)),
			...category.units.filter((u) => !pins.has(u.id))
		];
	});

	let values = $derived.by(() => {
		rates.version; // live currency factors are written into the registry
		// parseLoose, not parseFloat: the other cells hold formatted values, and a
		// user editing one of those would otherwise read "1,23,456" as 1
		const v = parseLoose(sourceRaw);
		const usable = sourceRaw.trim() !== '' && !Number.isNaN(v);
		return Object.fromEntries(
			category.units.map((u) => [
				u.id,
				u.id === sourceUnit.id
					? sourceRaw
					: usable
						? formatNumber(convert(v, categoryId, sourceUnit.id, u.id), $notation, $precision)
						: ''
			])
		);
	});

	function copyCell(unitId: string) {
		const v = values[unitId];
		if (v) void copyWithToast(v);
	}

	function togglePin(unitId: string) {
		pinned.update((p) => {
			const cur = p[categoryId] ?? [];
			const next = cur.includes(unitId) ? cur.filter((id) => id !== unitId) : [...cur, unitId];
			return { ...p, [categoryId]: next };
		});
	}

	// select on focus, spreadsheet-style, so the first keystroke replaces the value
	function selectAll(e: FocusEvent) {
		const input = e.currentTarget as HTMLInputElement;
		requestAnimationFrame(() => input.select());
	}

	let isPinned = $derived((id: string) => ($pinned[categoryId] ?? []).includes(id));

	let ratesTime = $derived.by(() => {
		if (!$ratesAsOf) return '';
		const d = new Date($ratesAsOf);
		return Number.isNaN(d.getTime())
			? $ratesAsOf
			: d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
	});
</script>

<p class="note">
	{#if followed && !typed}
		Following the smart bar: <strong>{sourceRaw} {sourceUnit.symbol}</strong> in every unit.
	{:else if isSample}
		What <strong>1 {sourceUnit.symbol}</strong> equals. Type in any box to convert your own number.
	{:else}
		Converting <strong>{sourceRaw || '…'} {sourceUnit.symbol}</strong>.
	{/if}
</p>

<div class="grid plate units">
	{#each orderedUnits as u (u.id)}
		{const value = $derived(values[u.id] ?? '')}
		<div class={['cell', { source: sourceUnit.id === u.id, pinned: isPinned(u.id) }]}>
			<div class="cell-head">
				<label class="cell-label" for="u-{categoryId}-{u.id}">
					{u.name}
					{#if u.symbol !== u.name}<span class="cell-unit">{u.symbol}</span>{/if}
				</label>
				<button
					class={['btn ghost icon pin', { reveal: !isPinned(u.id) }]}
					title={isPinned(u.id) ? 'Unpin' : 'Pin to top'}
					aria-label={isPinned(u.id) ? `Unpin ${u.name}` : `Pin ${u.name} to top`}
					aria-pressed={isPinned(u.id)}
					onclick={() => togglePin(u.id)}
				>
					<Icon name="pin" size={16} />
				</button>
				<button
					class="btn ghost icon copy reveal"
					aria-label="Copy {u.name} value"
					title="Copy"
					onclick={() => copyCell(u.id)}
				>
					<Icon name="copy" size={16} />
				</button>
			</div>
			<input
				id="u-{categoryId}-{u.id}"
				class={['cell-value', { sample: isSample }]}
				style:--n={Math.max(value.length, 9)}
				inputmode="decimal"
				autocomplete="off"
				placeholder="–"
				{value}
				onfocus={selectAll}
				oninput={(e) => (typed = { unitId: u.id, raw: e.currentTarget.value })}
			/>
		</div>
	{/each}
</div>

{#if categoryId === 'currency' && ratesTime}
	<p class={['rates-note', { stale: $ratesStale }]}>
		{#if $ratesStale}
			<Icon name="offline" size={16} />
			<span>Live rates are unreachable. Showing saved rates from {ratesTime}.</span>
		{:else}
			<span>
				Rates as of {ratesTime}, from
				<a href="https://www.exchangerate-api.com" rel="noreferrer" target="_blank">
					ExchangeRate-API
				</a>
				or
				<a href="https://github.com/fawazahmed0/exchange-api" rel="noreferrer" target="_blank">
					Currency API
				</a>. Indicative mid-market, not a dealing quote.
			</span>
		{/if}
	</p>
{/if}

<style>
	.note {
		margin-bottom: var(--s-3);
		color: var(--ink-2);
		font-size: var(--text-s);
	}
	.note strong {
		color: var(--ink);
		font-weight: 600;
	}
	.units {
		container: units / inline-size;
	}
	/* on a phone each unit is one row: name, figure, actions */
	@container units (width < 30rem) {
		.cell {
			flex-direction: row;
			align-items: center;
			gap: var(--s-2);
			padding: var(--s-1) var(--s-1) var(--s-1) var(--s-3);
		}
		.cell-head {
			display: contents;
		}
		.cell-label {
			flex: 0 0 6.25rem;
			flex-direction: column;
		}
		.cell-value {
			order: 1;
			flex: 1;
			padding-right: var(--s-1);
			text-align: right;
		}
		.cell .btn {
			order: 2;
		}
		.cell .cell-value {
			font-size: clamp(0.875rem, calc((100cqi - 13rem) / var(--n) / 0.56), 1.25rem);
		}
	}
	.cell-value {
		font-size: clamp(0.9375rem, calc((100cqi - 2rem) / var(--n) / 0.57), var(--text-xl));
	}
	.rates-note {
		display: flex;
		gap: var(--s-2);
		margin-top: var(--s-3);
		color: var(--ink-2);
		font-size: var(--text-xs);
	}
	.rates-note.stale {
		color: var(--signal-ink);
		font-size: var(--text-s);
		font-weight: 550;
	}
</style>
