<script lang="ts">
	import { untrack } from 'svelte';
	import { categories, convert, type Unit } from '$lib/registry';
	import { formatNumber, parseLoose } from '$lib/format';
	import { notation, precision, pinned } from '$lib/stores/settings';
	import { ratesAsOf, ratesStale } from '$lib/stores/rates';
	import { copyWithToast } from '$lib/clipboard';

	let { categoryId }: { categoryId: string } = $props();
	let category = $derived(categories[categoryId]);
	let values = $state<Record<string, string>>({});
	let sourceId = $state<string | null>(null);
	let sourceRaw = ''; // last typed text, for notation/precision re-renders

	// pinned units first, in registry order; rest after
	let orderedUnits = $derived.by<Unit[]>(() => {
		const pins = new Set($pinned[categoryId] ?? []);
		const pinnedUnits = category.units.filter((u) => pins.has(u.id));
		const rest = category.units.filter((u) => !pins.has(u.id));
		return [...pinnedUnits, ...rest];
	});

	$effect(() => {
		categoryId; // reset when category changes
		values = {};
		sourceId = null;
		sourceRaw = '';
	});

	// re-render computed cells when notation or precision changes
	$effect(() => {
		$notation;
		$precision;
		untrack(() => {
			if (sourceId && sourceRaw) onInput(sourceId, sourceRaw);
		});
	});

	function onInput(unitId: string, raw: string) {
		sourceId = unitId;
		sourceRaw = raw;
		// parseLoose, not parseFloat: the other cells hold formatted values, and a
		// user editing one of those would otherwise read "1,23,456" as 1
		const v = parseLoose(raw);
		const next: Record<string, string> = { [unitId]: raw };
		if (raw.trim() !== '' && !Number.isNaN(v)) {
			for (const u of category.units) {
				if (u.id !== unitId)
					next[u.id] = formatNumber(convert(v, categoryId, unitId, u.id), $notation, $precision);
			}
		}
		values = next;
	}

	function copyCell(unitId: string) {
		const v = values[unitId];
		if (v) copyWithToast(v);
	}

	function togglePin(unitId: string) {
		pinned.update((p) => {
			const cur = new Set(p[categoryId] ?? []);
			if (cur.has(unitId)) cur.delete(unitId);
			else cur.add(unitId);
			return { ...p, [categoryId]: [...cur] };
		});
	}

	let isPinned = $derived((id: string) => ($pinned[categoryId] ?? []).includes(id));
</script>

{#if categoryId === 'currency' && $ratesAsOf}
	<p class="rates-note" class:stale={$ratesStale}>
		{#if $ratesStale}
			<span class="stale-dot"></span>Offline — rates last updated {$ratesAsOf}
		{:else}
			Rates as of {$ratesAsOf}
		{/if}
	</p>
{/if}

<div class="grid">
	{#each orderedUnits as u (u.id)}
		<!-- the buttons sit outside the <label> so they aren't nested interactive
		     controls that need their label activation cancelled -->
		<div class="cell" class:source={sourceId === u.id} class:pinned={isPinned(u.id)}>
			<label>
				<span class="cell-label">{u.name}</span>
				<input
					inputmode="decimal"
					placeholder="0"
					value={values[u.id] ?? ''}
					oninput={(e) => onInput(u.id, e.currentTarget.value)}
				/>
			</label>
			<button
				class="pin"
				title={isPinned(u.id) ? 'Unpin' : 'Pin to top'}
				aria-label={isPinned(u.id) ? `Unpin ${u.name}` : `Pin ${u.name} to top`}
				aria-pressed={isPinned(u.id)}
				onclick={() => togglePin(u.id)}
			>{isPinned(u.id) ? '★' : '☆'}</button>
			<button class="copy" aria-label="Copy {u.name} value" title="Copy" onclick={() => copyCell(u.id)}>⧉</button>
		</div>
	{/each}
</div>
