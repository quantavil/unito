<script lang="ts">
	import ScaleRule from './ScaleRule.svelte';

	let { onpick }: { onpick: (query: string) => void } = $props();

	const examples = [
		'12 km to mi',
		'5 ft 10 in to cm',
		'2 lakh inr to usd',
		'20% off 1500',
		'18% gst on 1000',
		'3pm ist to pst',
		'255 to hex, bin',
		'days until 1 jan'
	];
</script>

<section class="empty" aria-labelledby="empty-title">
	<ScaleRule />
	<div class="body">
		<div>
			<h2 id="empty-title">Type it the way you'd say it.</h2>
			<p>
				Units, money, GST, dates, time zones, number bases and plain sums, answered as you type.
			</p>
		</div>
		<ul>
			{#each examples as q (q)}
				<li><button class="example" onclick={() => onpick(q)}>{q}</button></li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.empty {
		container-type: inline-size;
		border: 1px solid var(--line);
		border-radius: var(--r-3);
		background: var(--surface);
		overflow: clip;
		padding-top: 0.375rem;
	}
	.body {
		padding: var(--s-4) var(--s-5) var(--s-5);
	}
	h2 {
		font-size: clamp(1.5rem, 1rem + 2vw, 2.125rem);
		font-weight: 600;
		font-stretch: 90%;
		letter-spacing: -0.02em;
	}
	p {
		margin-top: var(--s-2);
		color: var(--ink-2);
		max-width: 48ch;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
		margin-top: var(--s-4);
	}
	.example {
		min-height: var(--control);
		padding: 0 var(--s-3);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: var(--surface-2);
		font: 450 var(--text-s) var(--mono);
		transition:
			border-color 150ms var(--ease),
			transform 150ms var(--ease);
	}
	.example:hover {
		border-color: var(--signal);
		transform: translateY(-1px);
	}
	/* with room to spare, words and examples share a row so the tool below stays in view */
	@container (width >= 52rem) {
		.body {
			display: grid;
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
			align-items: center;
			gap: var(--s-6);
		}
		ul {
			margin-top: 0;
		}
	}
	@media (width < 30rem) {
		.body {
			padding-inline: var(--s-4);
		}
		/* six examples are plenty on a phone */
		li:nth-child(n + 7) {
			display: none;
		}
	}
</style>
