<script lang="ts">
	import { maxDenominator } from '#lib/format.ts';
	import { notation, precision } from '#lib/stores/settings.ts';
	import Icon from '#lib/ui/Icon.svelte';

	const MIN = 2;
	const MAX = 10;
	const clamp = (n: number) => Math.max(MIN, Math.min(MAX, n));

	// in fraction notation the same knob caps the denominator, so say so
	let isFraction = $derived($notation === 'fraction');
	let label = $derived(isFraction ? `1/${maxDenominator($precision)}` : `${$precision} digits`);
	let title = $derived(isFraction ? 'Smallest fraction shown' : 'Significant digits');
</script>

<div class="precision" role="group" aria-label={title} {title}>
	<button
		onclick={() => precision.update((p) => clamp(p - 1))}
		disabled={$precision <= MIN}
		aria-label={isFraction ? 'Larger fractions' : 'Fewer digits'}
	>
		<Icon name="minus" size={16} />
	</button>
	<output class="val">{label}</output>
	<button
		onclick={() => precision.update((p) => clamp(p + 1))}
		disabled={$precision >= MAX}
		aria-label={isFraction ? 'Smaller fractions' : 'More digits'}
	>
		<Icon name="plus" size={16} />
	</button>
</div>

<style>
	.precision {
		display: inline-flex;
		align-items: center;
		height: var(--control);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: var(--surface);
		overflow: clip;
	}
	button {
		display: grid;
		place-items: center;
		align-self: stretch;
		width: var(--control);
		padding: 0;
		border: 0;
		background: none;
	}
	button:hover:not(:disabled) {
		background: var(--surface-2);
	}
	button:disabled {
		opacity: 0.35;
	}
	button:focus-visible {
		outline-offset: -2px;
	}
	.val {
		min-width: 4.25em;
		font-size: var(--text-s);
		font-weight: 550;
		text-align: center;
		white-space: nowrap;
	}
</style>
