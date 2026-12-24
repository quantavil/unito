<script lang="ts">
	// A slide-rule C scale: logarithmic 1…10. The hairline parks on the mantissa of
	// the value in hand, so 7.45 mi and 745 m sit at the same mark.
	let { value }: { value?: number } = $props();

	const at = (x: number) => Math.log10(x) * 100;

	// real slide rules subdivide finer where the scale is wide
	const ticks = (
		[
			[1, 2, 0.1],
			[2, 5, 0.2],
			[5, 10, 0.5]
		] as const
	).flatMap(([from, to, step]) =>
		Array.from({ length: Math.round((to - from) / step) }, (_, i) => {
			const x = +(from + i * step).toFixed(1);
			return { x, major: Number.isInteger(x), half: Number.isInteger(x * 2) };
		})
	);
	ticks.push({ x: 10, major: true, half: true });

	let position = $derived.by(() => {
		if (value === undefined || !Number.isFinite(value) || value === 0) return null;
		const abs = Math.abs(value);
		const mantissa = abs / 10 ** Math.floor(Math.log10(abs));
		return at(mantissa);
	});
</script>

<div class="rule" aria-hidden="true">
	<div class="track">
		{#each ticks as t (t.x)}
			<i class={{ major: t.major, half: t.half && !t.major }} style:left="{at(t.x)}%"></i>
			{#if t.major}
				<b class={{ minorLabel: t.x === 7 || t.x === 9 }} style:left="{at(t.x)}%">{t.x}</b>
			{/if}
		{/each}
		<span class={['cursor', { parked: position === null }]} style:left="{position ?? 0}%"></span>
	</div>
</div>

<style>
	.rule {
		container-type: inline-size;
		padding-inline: var(--s-5);
		user-select: none;
	}
	.track {
		position: relative;
		height: 2.125rem;
		border-top: 1px solid var(--line-strong);
	}
	i {
		position: absolute;
		top: 0;
		width: 1px;
		height: 0.3125rem;
		background: var(--line-strong);
		translate: -50% 0;
	}
	i.half {
		height: 0.5rem;
	}
	i.major {
		height: 0.75rem;
		background: var(--ink-2);
	}
	b {
		position: absolute;
		top: 0.875rem;
		color: var(--ink-2);
		font: 500 0.6875rem/1 var(--mono);
		translate: -50% 0;
	}
	@media (width < 30rem) {
		.rule {
			padding-inline: var(--s-4);
		}
	}
	@container (width < 24rem) {
		b.minorLabel {
			display: none;
		}
	}
	.cursor {
		position: absolute;
		top: -0.375rem;
		bottom: 0;
		width: 2px;
		background: var(--signal);
		translate: -50% 0;
		transition:
			left 600ms var(--ease),
			opacity 200ms;
	}
	.cursor::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.625rem;
		height: 0.375rem;
		border-radius: 1px 1px 3px 3px;
		background: var(--signal);
		translate: -50% 0;
	}
	.cursor.parked {
		opacity: 0;
	}
</style>
