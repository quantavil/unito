<script lang="ts">
	import { categoryList } from '$lib/registry';
	import { activeCategory, PANEL_TABS } from '$lib/stores/settings';
	import { ratesStale } from '$lib/stores/rates';

	const tabs = [...categoryList.map((c) => ({ id: c.id, label: c.label })), ...PANEL_TABS];
</script>

<nav class="catnav" aria-label="Unit categories">
	<div class="tabs">
		{#each tabs as t (t.id)}
			<button
				class:active={$activeCategory === t.id}
				aria-current={$activeCategory === t.id ? 'true' : undefined}
				onclick={() => activeCategory.set(t.id)}
			>
				{t.label}{#if t.id === 'currency' && $ratesStale}<span
						class="stale-dot"
						title="Exchange rates are offline — showing cached/bundled values"
						aria-label="rates offline"
					></span>{/if}
			</button>
		{/each}
	</div>
</nav>
