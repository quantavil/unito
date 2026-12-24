<script lang="ts">
	import type { Snippet } from 'svelte';
	import { copyWithToast } from '#lib/clipboard.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let {
		id,
		title,
		answer,
		detail = '',
		children
	}: {
		id: string;
		title: string;
		/** omit for a card whose fields are the answer */
		answer?: string;
		detail?: string;
		children: Snippet;
	} = $props();
</script>

<section aria-labelledby={id}>
	<h3 {id}>{title}</h3>
	<div class="row">{@render children()}</div>
	{#if answer !== undefined}
		<div class="answer">
			<output>
				{answer}
				{#if detail}<small>{detail}</small>{/if}
			</output>
			<button
				class="btn ghost icon"
				title="Copy"
				aria-label="Copy {answer}"
				onclick={() => void copyWithToast(answer)}
			>
				<Icon name="copy" size={16} />
			</button>
		</div>
	{/if}
</section>

<style>
	section {
		container-type: inline-size;
		padding: var(--s-4);
		border: 1px solid var(--line);
		border-radius: var(--r-3);
		background: var(--surface);
	}
	h3 {
		margin-bottom: var(--s-3);
		font-size: var(--text-m);
		font-weight: 600;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
		align-items: end;
		gap: var(--s-3);
	}
	.row :global(.wide) {
		grid-column: 1 / -1;
	}
	.row :global(label) {
		display: grid;
		gap: var(--s-1);
		min-width: 0;
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 550;
	}
	.row :global(.field) {
		color: var(--ink);
	}
	.answer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-3);
		margin-top: var(--s-4);
		padding-top: var(--s-3);
		border-top: 1px solid var(--line);
	}
	output {
		min-width: 0;
		font-size: var(--text-xl);
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	small {
		display: block;
		color: var(--ink-2);
		font-size: var(--text-s);
		font-weight: 450;
		letter-spacing: normal;
	}
	@media (width < 40rem) {
		section {
			padding: var(--s-3);
		}
		.answer {
			margin-top: var(--s-3);
		}
		output {
			font-size: var(--text-l);
		}
	}
</style>
