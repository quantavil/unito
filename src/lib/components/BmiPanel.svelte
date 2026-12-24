<script lang="ts">
	import { bmiBand } from '#lib/engine/calculators.ts';
	import ToolCard from './ToolCard.svelte';

	let system = $state<'metric' | 'imperial'>('metric');
	let kg = $state<number | null>(70);
	let cm = $state<number | null>(175);
	let lb = $state<number | null>(154);
	let feet = $state<number | null>(5);
	let inches = $state<number | null>(9);

	const KG_PER_LB = 0.45359237;

	let result = $derived.by(() => {
		const metric = system === 'metric';
		const mass = metric ? (kg ?? 0) : (lb ?? 0) * KG_PER_LB;
		const metres = metric ? (cm ?? 0) / 100 : ((feet ?? 0) * 12 + (inches ?? 0)) * 0.0254;
		if (!(mass > 0 && metres > 0)) return { answer: 'Enter a weight and a height', detail: '' };
		const bmi = mass / metres ** 2;
		const weightAt = (b: number) => (b * metres ** 2) / (metric ? 1 : KG_PER_LB);
		return {
			answer: `${bmi.toFixed(1)}, ${bmiBand(bmi)}`,
			detail: `Healthy at this height: ${weightAt(18.5).toFixed(1)}–${weightAt(24.9).toFixed(1)} ${metric ? 'kg' : 'lb'} (WHO adult range)`
		};
	});
</script>

<div class="toolgrid">
	<ToolCard id="b-bmi" title="Body mass index" {...result}>
		<label>
			<span>Units</span>
			<select class="field" bind:value={system}>
				<option value="metric">kg and cm</option>
				<option value="imperial">lb, feet and inches</option>
			</select>
		</label>
		{#if system === 'metric'}
			<label>
				<span>Weight (kg)</span>
				<input class="field" type="number" min="0" step="any" inputmode="decimal" bind:value={kg} />
			</label>
			<label>
				<span>Height (cm)</span>
				<input class="field" type="number" min="0" step="any" inputmode="decimal" bind:value={cm} />
			</label>
		{:else}
			<label>
				<span>Weight (lb)</span>
				<input class="field" type="number" min="0" step="any" inputmode="decimal" bind:value={lb} />
			</label>
			<label>
				<span>Feet</span>
				<input class="field" type="number" min="0" inputmode="numeric" bind:value={feet} />
			</label>
			<label>
				<span>Inches</span>
				<input
					class="field"
					type="number"
					min="0"
					step="any"
					inputmode="decimal"
					bind:value={inches}
				/>
			</label>
		{/if}
	</ToolCard>
</div>
