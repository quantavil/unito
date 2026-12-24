<script lang="ts">
	import type { UnitRef } from '#lib/registry/index.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let {
		matches,
		selected = -1,
		mode = 'jump',
		onjump,
		onselect
	}: {
		matches: UnitRef[];
		selected?: number;
		mode?: 'jump' | 'convert';
		onjump?: (categoryId: string) => void;
		onselect?: (ref: UnitRef) => void;
	} = $props();
</script>

{#if matches.length}
	<div class="suggestions" id="smartbar-suggestions" role="listbox" aria-label="Unit suggestions">
		{#each matches.slice(0, 5) as m, i (`${m.category.id}.${m.unit.id}`)}
			<button
				id="suggestion-{i}"
				role="option"
				tabindex="-1"
				aria-selected={i === selected}
				class={{ sel: i === selected }}
				onclick={() => {
					if (mode === 'convert') onselect?.(m);
					else onjump?.(m.category.id);
				}}
			>
				<span class="icon"><Icon name={m.category.id} /></span>
				<span class="text">
					{mode === 'convert' ? 'Convert to' : 'Jump to'} <strong>{m.unit.name}</strong>
					<span class="symbol">{m.unit.symbol}</span>
				</span>
				<span class="cat">{m.category.label}</span>
			</button>
		{/each}
	</div>
{/if}

<style>
	.suggestions {
		position: absolute;
		inset-inline: 2px;
		top: calc(100% - var(--s-2));
		padding: var(--s-1);
		border: 1px solid var(--line-strong);
		border-radius: var(--r-3);
		background: var(--surface);
		box-shadow: var(--lift);
		transition:
			opacity 150ms var(--ease),
			translate 150ms var(--ease);
		@starting-style {
			opacity: 0;
			translate: 0 -4px;
		}
	}
	button {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: 2.75rem;
		padding: var(--s-2) var(--s-3);
		border: 0;
		border-radius: var(--r-2);
		background: none;
		text-align: left;
	}
	button:hover {
		background: var(--surface-2);
	}
	button.sel {
		background: var(--signal-wash);
	}
	.icon {
		display: flex;
		color: var(--ink-2);
	}
	.sel .icon {
		color: var(--signal-ink);
	}
	.text {
		flex: 1;
		min-width: 0;
	}
	.symbol,
	.cat {
		color: var(--ink-2);
		font-size: var(--text-s);
	}
	.symbol {
		margin-left: var(--s-1);
	}
</style>
