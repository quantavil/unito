<script lang="ts">
	import { onMount } from 'svelte';
	import { activeCategory } from '#lib/stores/settings.ts';
	import { ratesStale } from '#lib/stores/rates.ts';
	import { navGroups } from '#lib/ui/nav.ts';
	import { withTransition } from '#lib/ui/transition.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let nav: HTMLElement;

	const closeSheet = () => {
		if (nav.matches(':popover-open')) nav.hidePopover();
	};

	function pick(id: string) {
		const fromSheet = nav.matches(':popover-open');
		closeSheet();
		if (id !== $activeCategory) withTransition(() => activeCategory.set(id));
		// on a phone the picked section sits below the fold; bring it up
		if (fromSheet)
			requestAnimationFrame(() => document.querySelector('.workbench')?.scrollIntoView());
	}

	onMount(() => {
		// the rail takes over from the sheet on wide screens; don't leave it in the top layer
		const wide = matchMedia('(width >= 56rem)');
		wide.addEventListener('change', closeSheet);
		return () => wide.removeEventListener('change', closeSheet);
	});
</script>

<!-- One list, two shapes: a persistent rail on wide screens, a bottom sheet (popover) on narrow ones. -->
<nav id="category-nav" class="catnav" popover="auto" aria-label="Unit categories" bind:this={nav}>
	<div class="sheet-head">
		<p>Categories</p>
		<button
			class="btn ghost icon"
			popovertarget="category-nav"
			popovertargetaction="hide"
			aria-label="Close categories"
		>
			<Icon name="close" />
		</button>
	</div>
	{#each navGroups as group (group.label)}
		<section aria-labelledby="group-{group.label}">
			<h2 id="group-{group.label}">{group.label}</h2>
			<ul>
				{#each group.items as item (item.id)}
					<li>
						<button
							class={{ active: $activeCategory === item.id }}
							aria-current={$activeCategory === item.id ? 'true' : undefined}
							onclick={() => pick(item.id)}
						>
							<Icon name={item.id} />
							<span>{item.label}</span>
							{#if item.id === 'currency' && $ratesStale}
								<span
									class="stale-dot"
									role="img"
									title="Exchange rates are offline — showing cached values"
									aria-label="rates offline"
								></span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</nav>

<style>
	nav {
		position: fixed;
		inset: auto 0 0;
		width: 100%;
		max-width: none;
		max-height: 82dvh;
		margin: 0;
		padding: 0 var(--s-4) calc(var(--s-5) + env(safe-area-inset-bottom));
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 0;
		border-top: 1px solid var(--line-strong);
		border-radius: var(--r-3) var(--r-3) 0 0;
		background: var(--surface);
		color: var(--ink);
		translate: 0 100%;
		transition:
			translate 280ms var(--ease),
			overlay 280ms allow-discrete,
			display 280ms allow-discrete;
	}
	nav:popover-open {
		translate: 0 0;
		@starting-style {
			translate: 0 100%;
		}
	}
	nav::backdrop {
		background: oklch(0.12 0.02 265 / 55%);
	}
	.sheet-head {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-block: var(--s-3);
		background: var(--surface);
		font-size: var(--text-l);
		font-weight: 600;
	}
	h2 {
		margin: var(--s-3) 0 var(--s-2);
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 600;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8.75rem, 1fr));
		gap: var(--s-2);
	}
	ul button {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		width: 100%;
		min-height: 2.75rem;
		padding: 0 var(--s-3);
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: transparent;
		font-size: var(--text-s);
		font-weight: 500;
		text-align: left;
	}
	ul button :global(svg) {
		color: var(--ink-2);
	}
	ul button.active {
		border-color: var(--signal);
		background: var(--signal-wash);
		font-weight: 650;
	}
	ul button.active :global(svg) {
		color: var(--signal-ink);
	}
	.stale-dot {
		width: 0.4375rem;
		height: 0.4375rem;
		margin-left: auto;
		border-radius: 50%;
		background: var(--signal);
	}

	@media (width >= 56rem) {
		nav,
		nav:popover-open {
			position: sticky;
			top: 0;
			inset-inline: auto;
			display: block;
			align-self: start;
			width: auto;
			max-height: calc(100dvh - var(--topbar));
			padding: var(--s-2) var(--s-1) var(--s-4) 0;
			border: 0;
			background: transparent;
			translate: none;
			transition: none;
			scrollbar-width: thin;
		}
		.sheet-head {
			display: none;
		}
		section + section {
			margin-top: var(--s-2);
		}
		h2 {
			margin: var(--s-1) 0;
			padding-inline: var(--s-3);
		}
		ul {
			display: block;
		}
		ul button {
			min-height: 1.75rem;
			border-color: transparent;
			transition: background-color 120ms;
		}
		ul button:hover {
			background: color-mix(in oklab, var(--ink) 6%, transparent);
		}
		ul button.active {
			border-color: transparent;
			background: var(--surface);
			box-shadow: 0 0 0 1px var(--line);
		}
	}
	@media (width >= 56rem) and (pointer: coarse) {
		ul button {
			min-height: 2.75rem;
		}
	}
</style>
