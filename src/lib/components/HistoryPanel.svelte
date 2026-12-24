<script lang="ts">
	import { onMount } from 'svelte';
	import { history, clearHistory } from '#lib/stores/history.ts';
	import { copyWithToast } from '#lib/clipboard.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let { onrerun }: { onrerun: (query: string) => void } = $props();

	let panel: HTMLElement;
	let now = $state(Date.now());

	const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });
	function ago(ts: number): string {
		const s = Math.round((ts - now) / 1000);
		if (s > -60) return 'just now';
		if (s > -3600) return relative.format(Math.round(s / 60), 'minute');
		if (s > -86400) return relative.format(Math.round(s / 3600), 'hour');
		return relative.format(Math.round(s / 86400), 'day');
	}

	const closeSheet = () => {
		if (panel.matches(':popover-open')) panel.hidePopover();
	};

	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 30_000);
		const wide = matchMedia('(width >= 84rem)');
		wide.addEventListener('change', closeSheet);
		return () => {
			clearInterval(timer);
			wide.removeEventListener('change', closeSheet);
		};
	});

	$effect(() => {
		$history;
		now = Date.now();
	});
</script>

<!-- A side column on very wide screens, a drawer (popover) everywhere else. -->
<aside
	id="history-panel"
	class="history"
	popover="auto"
	aria-labelledby="history-title"
	bind:this={panel}
>
	<div class="head">
		<h2 id="history-title">History</h2>
		{#if $history.length}
			<button class="btn ghost clear" onclick={clearHistory}>
				<Icon name="trash" size={16} />
				Clear
			</button>
		{/if}
		<button
			class="btn ghost icon close"
			popovertarget="history-panel"
			popovertargetaction="hide"
			aria-label="Close history"
		>
			<Icon name="close" />
		</button>
	</div>

	{#if $history.length}
		<ul>
			{#each $history.slice(0, 30) as h, i (`${h.ts}-${i}`)}
				<li>
					<button
						class="entry"
						onclick={() => {
							closeSheet();
							onrerun(h.query);
						}}
						title="Run again"
					>
						<span class="query">{h.query}</span>
						<!-- multi-target results are stored newline-joined; render inline -->
						<span class="res">{h.result.replace(/\n/g, ' · ')}</span>
						{#if h.ts}<span class="time">{ago(h.ts)}</span>{/if}
					</button>
					<button
						class="btn ghost icon copy"
						title="Copy result"
						aria-label="Copy result of {h.query}"
						onclick={() => void copyWithToast(h.result)}
					>
						<Icon name="copy" size={16} />
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="none">
			Nothing yet. Press <kbd>Enter</kbd> or Copy on an answer and it is kept here, on this device only.
		</p>
	{/if}
</aside>

<style>
	aside {
		position: fixed;
		inset: 0 0 0 auto;
		width: min(22rem, 100%);
		height: 100%;
		max-height: none;
		margin: 0;
		padding: 0 var(--s-4) var(--s-5);
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 0;
		border-left: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
		translate: 100% 0;
		transition:
			translate 280ms var(--ease),
			overlay 280ms allow-discrete,
			display 280ms allow-discrete;
	}
	aside:popover-open {
		translate: 0 0;
		@starting-style {
			translate: 100% 0;
		}
	}
	aside::backdrop {
		background: oklch(0.12 0.02 265 / 55%);
	}
	.head {
		position: sticky;
		top: 0;
		display: flex;
		align-items: center;
		gap: var(--s-1);
		padding-block: var(--s-3);
		background: var(--surface);
	}
	h2 {
		margin-right: auto;
		font-size: var(--text-l);
		font-weight: 600;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--s-1);
		border-top: 1px solid var(--line);
	}
	.entry {
		display: grid;
		flex: 1;
		min-width: 0;
		gap: 0.125rem;
		padding: var(--s-3) var(--s-2);
		border: 0;
		border-radius: var(--r-1);
		background: none;
		text-align: left;
	}
	.entry:hover {
		background: var(--surface-2);
	}
	.query {
		color: var(--ink-2);
		font: 450 var(--text-xs) var(--mono);
		overflow-wrap: anywhere;
	}
	.res {
		font-size: var(--text-l);
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.time {
		color: var(--ink-2);
		font-size: var(--text-xs);
	}
	.none {
		color: var(--ink-2);
		font-size: var(--text-s);
		line-height: 1.7;
	}

	@media (width >= 84rem) {
		aside,
		aside:popover-open {
			position: sticky;
			top: 0;
			inset: auto;
			display: block;
			align-self: start;
			width: auto;
			height: auto;
			max-height: 100dvh;
			padding: var(--s-1) 0 var(--s-5) var(--s-5);
			border-left: 1px solid var(--line);
			background: transparent;
			translate: none;
			transition: none;
			scrollbar-width: thin;
		}
		.head {
			min-height: 4.5rem;
			padding-top: var(--s-4);
			background: var(--bg);
		}
		.close {
			display: none;
		}
	}
</style>
