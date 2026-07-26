<script lang="ts">
	import { maxDenominator } from '$lib/format';
	import { notation, precision } from '$lib/stores/settings';

	const MIN = 2;
	const MAX = 10;
	const clamp = (n: number) => Math.max(MIN, Math.min(MAX, n));

	// in fraction notation the same knob caps the denominator, so say so
	let isFraction = $derived($notation === 'fraction');
	let label = $derived(isFraction ? `1/${maxDenominator($precision)}` : `${$precision} sig`);
	let title = $derived(isFraction ? 'Smallest fraction shown' : 'Significant digits');
</script>

<div class="precision" role="group" aria-label={title}>
	<button
		onclick={() => precision.update((p) => clamp(p - 1))}
		disabled={$precision <= MIN}
		aria-label={isFraction ? 'Larger fractions' : 'Fewer digits'}
	>−</button>
	<span class="val" {title}>{label}</span>
	<button
		onclick={() => precision.update((p) => clamp(p + 1))}
		disabled={$precision >= MAX}
		aria-label={isFraction ? 'Smaller fractions' : 'More digits'}
	>+</button>
</div>
