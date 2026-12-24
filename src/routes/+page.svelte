<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SmartBar from '#lib/components/SmartBar.svelte';
	import CategoryNav from '#lib/components/CategoryNav.svelte';
	import NotationToggle from '#lib/components/NotationToggle.svelte';
	import PrecisionStepper from '#lib/components/PrecisionStepper.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import UnitGrid from '#lib/components/UnitGrid.svelte';
	import DatePanel from '#lib/components/DatePanel.svelte';
	import BasesPanel from '#lib/components/BasesPanel.svelte';
	import NumeralsPanel from '#lib/components/NumeralsPanel.svelte';
	import EncodePanel from '#lib/components/EncodePanel.svelte';
	import MoneyPanel from '#lib/components/MoneyPanel.svelte';
	import BmiPanel from '#lib/components/BmiPanel.svelte';
	import HelpModal from '#lib/components/HelpModal.svelte';
	import HistoryPanel from '#lib/components/HistoryPanel.svelte';
	import InstallButton from '#lib/components/InstallButton.svelte';
	import UpdateBanner from '#lib/components/UpdateBanner.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { activeCategory } from '#lib/stores/settings.ts';
	import { ratesAsOf, ratesStale } from '#lib/stores/rates.ts';
	import { loadRates } from '#lib/currency/currency.ts';
	import { loadEngine, injectRates } from '#lib/engine/engine.ts';
	import { categories } from '#lib/registry/index.ts';
	import { navItems } from '#lib/ui/nav.ts';
	import { rates } from '#lib/ui/seed.svelte.ts';
	import { withTransition } from '#lib/ui/transition.ts';

	let smartBar = $state<SmartBar | null>(null);
	let showHelp = $state(false);

	let title = $derived(navItems.find((i) => i.id === $activeCategory)?.label ?? '');
	let category = $derived(categories[$activeCategory]);

	const blurbs: Record<string, string> = {
		bases: 'Decimal, hex, binary and octal. Edit any one.',
		numerals: 'Digits, Roman numerals and words, both ways.',
		encode: 'Text, Base64, URL and hex, Unicode safe.',
		date: 'Date and time differences and sums, age, time zones and timestamps.',
		money: 'Loan EMI, monthly investing and splitting a bill.',
		bmi: 'Body mass index from height and weight.'
	};

	function step(by: number) {
		const at = navItems.findIndex((i) => i.id === $activeCategory);
		const next = navItems[(at + by + navItems.length) % navItems.length];
		withTransition(() => activeCategory.set(next.id));
	}

	onMount(() => {
		// engine + rates load in parallel; neither blocks first paint
		const engineReady = loadEngine();
		loadRates(localStorage)
			.then(async (info) => {
				ratesStale.set(info.stale);
				ratesAsOf.set(info.asOf);
				await engineReady;
				injectRates(info.rates);
				rates.version++;
			})
			.catch(() => {
				// engine import failed (offline/CDN) — the smart bar surfaces its own
				// error on use; nothing to do here but avoid an unhandled rejection
			});

		// type-anywhere: printable keys (or "/") focus the bar and start a query
		function onWindowKey(e: KeyboardEvent) {
			// don't type into the bar behind an open dialog, or mid-IME-composition
			if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
			// an open sheet or drawer keeps its own keys
			if (document.querySelector('[popover]:popover-open')) return;
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
				e.preventDefault();
				smartBar?.focus();
				return;
			}
			if (e.altKey && !e.ctrlKey && !e.metaKey && /^Arrow(Up|Down)$/.test(e.key)) {
				e.preventDefault();
				step(e.key === 'ArrowDown' ? 1 : -1);
				return;
			}
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			const t = e.target as HTMLElement | null;
			const inField = !!t && /^(input|textarea|select)$/i.test(t.tagName);
			// "?" is help from anywhere but a field that holds text
			if (e.key === '?' && (!inField || (t as HTMLInputElement).value === '')) {
				e.preventDefault();
				showHelp = true;
				return;
			}
			if (inField) return;
			if (e.key === '/') {
				e.preventDefault();
				smartBar?.focus();
			} else if (e.key.length === 1 && /\S/.test(e.key)) {
				e.preventDefault();
				smartBar?.append(e.key);
			}
		}
		window.addEventListener('keydown', onWindowKey);
		return () => window.removeEventListener('keydown', onWindowKey);
	});

	function rerun(query: string) {
		smartBar?.setQuery(query);
		smartBar?.focus();
		scrollTo({ top: 0 });
	}
</script>

<a class="skip" href="#main">Skip to converter</a>

<header class="topbar">
	<a class="brand" href={resolve('/')} aria-label="Unito home">
		<Logo />
		<span>unito</span>
	</a>
	<div class="format">
		<NotationToggle />
		<PrecisionStepper />
	</div>
	<div class="actions">
		<InstallButton />
		<button
			class="btn ghost icon history-trigger"
			popovertarget="history-panel"
			aria-label="History"
			title="History"
		>
			<Icon name="history" size={20} />
		</button>
		<ThemeToggle />
		<button
			class="btn ghost icon"
			onclick={() => (showHelp = true)}
			aria-label="Show help guide"
			title="Help (?)"
		>
			<Icon name="help" size={20} />
		</button>
	</div>
</header>

<div class="layout">
	<CategoryNav />

	<main id="main" tabindex="-1">
		<h1 class="sr-only">Unito: unit, currency and everyday converter</h1>
		<SmartBar bind:this={smartBar} />

		<section class="workbench" aria-labelledby="workbench-title">
			<div class="workbench-head">
				<span class="badge"><Icon name={$activeCategory} size={20} /></span>
				<div>
					<h2 id="workbench-title">{title}</h2>
					<p>
						{category ? `${category.units.length} units` : (blurbs[$activeCategory] ?? '')}
					</p>
				</div>
				<button class="btn picker" popovertarget="category-nav">
					Categories
					<Icon name="chevron" size={16} />
				</button>
			</div>

			{#if $activeCategory === 'date'}
				<DatePanel />
			{:else if $activeCategory === 'bases'}
				<BasesPanel />
			{:else if $activeCategory === 'numerals'}
				<NumeralsPanel />
			{:else if $activeCategory === 'encode'}
				<EncodePanel />
			{:else if $activeCategory === 'money'}
				<MoneyPanel />
			{:else if $activeCategory === 'bmi'}
				<BmiPanel />
			{:else if category}
				{#key $activeCategory}
					<UnitGrid categoryId={$activeCategory} />
				{/key}
			{/if}
		</section>
	</main>

	<HistoryPanel onrerun={rerun} />
</div>

<Toast />
<UpdateBanner />
<HelpModal bind:isOpen={showHelp} onselect={(code) => smartBar?.setQuery(code)} />

<style>
	.skip {
		position: absolute;
		left: var(--s-3);
		top: var(--s-3);
		z-index: 200;
		padding: var(--s-2) var(--s-3);
		border-radius: var(--r-2);
		background: var(--ink);
		color: var(--bg);
		translate: 0 -200%;
	}
	.skip:focus {
		translate: 0 0;
	}

	.topbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--s-2) var(--s-3);
		min-height: var(--topbar);
		/* the brand and buttons line up with the columns below, however wide the screen */
		padding: var(--s-2)
			max(var(--s-4), env(safe-area-inset-left), (100% - var(--shell)) / 2 + var(--s-4));
		border-bottom: 1px solid var(--line);
		background: var(--surface);
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.625rem;
		min-height: var(--control);
		margin-right: auto;
		font-size: 1.5rem;
		font-weight: 650;
		font-stretch: 88%;
		letter-spacing: -0.035em;
		text-decoration: none;
	}
	.format,
	.actions {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.actions {
		gap: var(--s-1);
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		width: 100%;
		max-width: var(--shell);
		margin-inline: auto;
		padding-inline: var(--s-4);
	}
	main {
		min-width: 0;
		padding-bottom: calc(var(--s-6) + env(safe-area-inset-bottom));
	}
	main:focus {
		outline: none;
	}
	.workbench {
		margin-top: var(--s-6);
		view-transition-name: workbench;
	}
	.workbench-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--s-2) var(--s-3);
		margin-bottom: var(--s-3);
	}
	.workbench-head > div {
		flex: 1;
		min-width: 0;
	}
	.badge {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border: 1px solid var(--line);
		border-radius: var(--r-2);
		background: var(--surface);
		color: var(--signal-ink);
	}
	h2 {
		font-size: var(--text-xl);
		font-weight: 600;
		font-stretch: 92%;
		letter-spacing: -0.01em;
	}
	.workbench-head p {
		color: var(--ink-2);
		font-size: var(--text-s);
	}
	.picker {
		margin-left: auto;
	}

	@media (width < 40rem) {
		/* format controls drop to their own row */
		.format {
			order: 3;
			width: 100%;
		}
		.format > :global(*) {
			flex: 1;
		}
		.format :global(select) {
			width: 100%;
		}
		.format :global(.val) {
			flex: 1;
		}
		.layout {
			padding-inline: var(--s-3);
		}
	}

	@media (width < 24rem) {
		.badge {
			display: none;
		}
	}

	@media (width >= 56rem) {
		.topbar {
			padding-right: max(var(--s-5), (100% - var(--shell)) / 2 + var(--s-5));
		}
		.layout {
			grid-template-columns: 13.5rem minmax(0, 1fr);
			column-gap: var(--s-5);
			padding-inline: var(--s-4) var(--s-5);
		}
		.picker {
			display: none;
		}
	}

	@media (width >= 84rem) {
		.layout {
			grid-template-columns: 13.5rem minmax(0, 1fr) 18.5rem;
		}
		.history-trigger {
			display: none;
		}
	}
</style>
