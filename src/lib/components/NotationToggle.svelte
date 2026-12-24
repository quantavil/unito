<script lang="ts">
	import { NOTATIONS, type Notation } from '#lib/format.ts';
	import { notation } from '#lib/stores/settings.ts';
	import Icon from '#lib/ui/Icon.svelte';
</script>

<label class="notation">
	<span class="sr-only">Number notation</span>
	<select
		class="notation-switch"
		title="Number notation"
		value={$notation}
		onchange={(e) => notation.set(e.currentTarget.value as Notation)}
	>
		{#each NOTATIONS as n (n.id)}
			<option value={n.id}>{n.id === 'auto' ? 'Auto format' : n.label}</option>
		{/each}
	</select>
	<Icon name="chevron" size={16} />
</label>

<style>
	.notation {
		position: relative;
		display: inline-flex;
		align-items: center;
	}
	select {
		appearance: none;
		height: var(--control);
		padding: 0 2rem 0 var(--s-3);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: var(--surface);
		font-size: var(--text-s);
		font-weight: 550;
		cursor: pointer;
	}
	select:hover {
		border-color: var(--line-strong);
	}
	option {
		background: var(--surface);
		color: var(--ink);
	}
	.notation :global(svg) {
		position: absolute;
		right: var(--s-2);
		color: var(--ink-2);
		pointer-events: none;
	}
</style>
