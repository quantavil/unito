<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { parse, type Parsed } from '#lib/parser/parse.ts';
	import { evaluateParsed, type EvalResult } from '#lib/engine/engine.ts';
	import { recordHistory } from '#lib/stores/history.ts';
	import { activeCategory, notation, precision } from '#lib/stores/settings.ts';
	import { copyWithToast } from '#lib/clipboard.ts';
	import { categories } from '#lib/registry/index.ts';
	import { seed, rates } from '#lib/ui/seed.svelte.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import ResultCard from './ResultCard.svelte';
	import Suggestions from './Suggestions.svelte';
	import EmptyState from './EmptyState.svelte';

	let inputEl: HTMLInputElement;
	let query = $state('');
	let parsed = $state<Parsed>({ kind: 'empty' });
	let result = $state<EvalResult | null>(null);
	let selected = $state(0); // highlighted suggestion index
	let seq = 0; // stale-async guard
	let followedQuery = ''; // the query the unit grid last moved to
	let evalTimer: ReturnType<typeof setTimeout>;
	let urlTimer: ReturnType<typeof setTimeout>;

	// mirror the query into ?q= on success (debounced) so links are shareable
	// without pressing Enter; clear it when there's nothing to share.
	function shareUrl(q: string): URL {
		const url = new URL(location.href);
		if (q) url.searchParams.set('q', q);
		else url.searchParams.delete('q');
		return url;
	}
	function scheduleUrl(q: string, ok: boolean) {
		clearTimeout(urlTimer);
		urlTimer = setTimeout(
			() => history.replaceState(history.state, '', shareUrl(ok ? q : '')),
			400
		);
	}

	// The unit grid follows a plain conversion, so it shows every other unit too.
	// Only a changed query moves it: re-formatting the same answer (precision,
	// notation, fresh rates) must not drag someone back from another category.
	function follow(q: string, p: Parsed | null, r?: EvalResult) {
		if (!r?.ok || p?.kind !== 'convert' || !p.fast) {
			followedQuery = '';
			seed.current = null;
		} else if (q !== followedQuery) {
			followedQuery = q;
			const { categoryId, fromId, value } = p.fast;
			seed.current = { categoryId, unitId: fromId, value };
			activeCategory.set(categoryId);
		}
	}

	function run(q: string) {
		parsed = parse(q);
		clearTimeout(evalTimer);
		if (parsed.kind === 'lookup' || parsed.kind === 'lookup_target') selected = 0;
		if (parsed.kind === 'empty' || parsed.kind === 'lookup' || parsed.kind === 'lookup_target') {
			seq++; // a pending evaluation must not repaint a cleared bar
			result = null;
			if (parsed.kind === 'empty') follow(q, null);
			scheduleUrl(q, false);
			return;
		}
		const p = parsed;
		// light debounce: parsing/suggestions are instant above; only the mathjs
		// evaluation waits a beat so fast typing doesn't thrash the engine.
		evalTimer = setTimeout(() => {
			const my = ++seq;
			void evaluateParsed(p, $notation, $precision).then((r) => {
				if (my !== seq) return;
				result = r;
				scheduleUrl(q, r.ok);
				follow(q, p, r);
			});
		}, 90);
	}

	// re-render the current result when notation, precision or live rates change.
	// untrack: run() reads and writes parsed/result — tracking them would loop.
	$effect(() => {
		$notation;
		$precision;
		rates.version;
		untrack(() => {
			if (query) run(query);
		});
	});

	function onInput(e: Event) {
		query = (e.currentTarget as HTMLInputElement).value;
		run(query);
	}

	/** Log the current result to history (deduped by pushEntry). */
	function logResult() {
		if (result?.ok) recordHistory(query, `${result.value}${result.unit ? ' ' + result.unit : ''}`);
	}

	async function copyResult() {
		if (!result?.ok) return;
		const success = await copyWithToast(result.value);
		if (success) logResult();
	}

	async function share() {
		const url = shareUrl(query).href;
		logResult();
		// the system sheet is the natural share path on touch devices
		if (navigator.share && matchMedia('(pointer: coarse)').matches) {
			await navigator.share({ title: `${query} · Unito`, url }).catch(() => {});
		} else void copyWithToast(url);
	}

	let suggesting = $derived(
		(parsed.kind === 'lookup' || parsed.kind === 'lookup_target') && parsed.matches.length > 0
	);

	// "12 km to mi" reads back as "12 km ="
	let source = $derived(
		parsed.kind === 'convert' ||
			parsed.kind === 'convert_multi' ||
			parsed.kind === 'base' ||
			parsed.kind === 'numeral' ||
			parsed.kind === 'scale'
			? query.replace(/^(.*\S)\s*(?:→|\s(?:to|in|as)\s)\s*\S.*$/i, '$1').trim()
			: query.trim()
	);

	// whole-sentence questions, where "=" would read oddly
	const SENTENCES = [
		'percent',
		'gst',
		'time',
		'clock_diff',
		'clock_add',
		'date_math',
		'loan',
		'split',
		'tip',
		'bmi'
	];
	let equation = $derived(!SENTENCES.includes(parsed.kind));

	let announcement = $derived.by(() => {
		if (!result) return '';
		if (!result.ok) return result.error;
		const answer = result.multi
			? result.multi.map((m) => m.error ?? `${m.value} ${m.unit ?? ''}`).join(', ')
			: `${result.value} ${result.unit}`;
		return `${source}: ${answer}`;
	});

	function clear() {
		query = '';
		run('');
		inputEl?.focus();
	}

	function jumpTo(categoryId: string) {
		activeCategory.set(categoryId);
		clear();
	}

	function swap() {
		const p = parsed;
		// only fast-path conversions have a clean single from/to pair to flip;
		// compound sources like "5 ft 10 in" can't be reversed into one unit.
		if (p.kind !== 'convert' || !p.fast) return;
		const cat = categories[p.fast.categoryId];
		const fromUnit = cat.units.find((u) => u.id === p.fast!.fromId);
		const toUnit = cat.units.find((u) => u.id === p.fast!.toId);
		if (fromUnit && toUnit) {
			query = `${p.fast.value} ${toUnit.symbol} to ${fromUnit.symbol}`;
			run(query);
			inputEl?.focus();
		}
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.isComposing) return;
		const p = parsed;
		if ((p.kind === 'lookup' || p.kind === 'lookup_target') && p.matches.length) {
			const n = Math.min(p.matches.length, 5);
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				selected = (selected + 1) % n;
				return;
			}
			if (e.key === 'ArrowUp') {
				e.preventDefault();
				selected = (selected - 1 + n) % n;
				return;
			}
			if (e.key === 'Enter') {
				e.preventDefault();
				const m = p.matches[selected] ?? p.matches[0];
				if (m) {
					if (p.kind === 'lookup') {
						jumpTo(m.category.id);
					} else {
						query = `${p.expr} to ${m.unit.symbol}`;
						run(query);
						inputEl?.focus();
					}
				}
				return;
			}
		}
		if (e.key === 'Enter') {
			logResult(); // record even if the clipboard copy is blocked
			void copyResult();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			clear();
		}
	}

	export function setQuery(q: string) {
		query = q;
		run(q);
	}
	export function focus() {
		inputEl?.focus();
	}
	/** used by type-anywhere: focus the bar and append the pressed key */
	export function append(ch: string) {
		query += ch;
		run(query);
		inputEl?.focus();
	}

	onMount(() => {
		const q = new URLSearchParams(location.search).get('q');
		if (q) setQuery(q);
		// a keyboard user starts typing immediately; never pop up a phone keyboard
		if (matchMedia('(pointer: fine)').matches) inputEl.focus({ preventScroll: true });
	});
</script>

<div class="dock">
	<div class="bar">
		<span class="lead"><Icon name="search" size={22} /></span>
		<input
			bind:this={inputEl}
			class="smartbar"
			value={query}
			oninput={onInput}
			onkeydown={onKeydown}
			placeholder="12 km to mi"
			aria-label="Smart converter input"
			role="combobox"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			enterkeyhint="done"
			aria-autocomplete="list"
			aria-controls={suggesting ? 'smartbar-suggestions' : undefined}
			aria-expanded={suggesting}
			aria-activedescendant={suggesting ? `suggestion-${selected}` : undefined}
		/>
		{#if query}
			<button
				class="btn ghost icon smartbar-clear"
				onclick={clear}
				aria-label="Clear input"
				title="Clear (Esc)"
			>
				<Icon name="close" />
			</button>
		{:else}
			<kbd class="hint" aria-hidden="true">/</kbd>
		{/if}
	</div>

	{#if parsed.kind === 'lookup'}
		<Suggestions matches={parsed.matches} {selected} onjump={jumpTo} />
	{:else if parsed.kind === 'lookup_target'}
		{const p = $derived(parsed)}
		<Suggestions
			matches={p.matches}
			{selected}
			mode="convert"
			onselect={(m) => {
				query = `${p.expr} to ${m.unit.symbol}`;
				run(query);
				inputEl?.focus();
			}}
		/>
	{/if}
</div>

<!-- only the answer is announced; re-reading the whole card or the suggestion
     list on every keystroke is unusable with a screen reader -->
<p class="sr-only" aria-live="polite">
	{announcement}
</p>

<div class="stage">
	{#if result?.ok}
		<ResultCard
			{source}
			{equation}
			value={result.value}
			unit={result.unit}
			multi={result.multi}
			fast={result.fast}
			oncopy={copyResult}
			onshare={share}
			onswap={parsed.kind === 'convert' && parsed.fast ? swap : undefined}
		/>
	{:else if result && !result.ok && result.error}
		<div class="result-error">
			<Icon name="alert" size={20} />
			<div>
				<p>{result.error}</p>
				<p class="help">
					Press <kbd>Esc</kbd> to start over, or <kbd>?</kbd> in an empty bar for examples.
				</p>
			</div>
		</div>
	{:else if query.trim()}
		<div class="pending">
			{#if suggesting}
				<p>Choose a unit with <kbd>↑</kbd> <kbd>↓</kbd> and <kbd>Enter</kbd>, or keep typing.</p>
			{:else}
				<p>Keep typing…</p>
			{/if}
		</div>
	{:else}
		<EmptyState
			onpick={(q) => {
				setQuery(q);
				inputEl.focus();
			}}
		/>
	{/if}
</div>

<style>
	.dock {
		position: sticky;
		top: 0;
		z-index: 20;
		margin-inline: -2px;
		padding: var(--s-4) 2px var(--s-3);
		background: var(--bg);
	}
	/* content scrolling under the pinned bar fades out instead of being cut mid-line */
	.dock::after {
		content: '';
		position: absolute;
		inset: 100% 0 auto;
		height: var(--s-4);
		background: linear-gradient(var(--bg), transparent);
		pointer-events: none;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		padding: 0 var(--s-3) 0 var(--s-4);
		border: 1px solid var(--line-strong);
		border-radius: var(--r-3);
		background: var(--surface);
		box-shadow: var(--lift);
		transition: border-color 150ms;
		cursor: text;
	}
	.bar:focus-within {
		border-color: var(--signal-ink);
		outline: 1px solid var(--signal-ink);
	}
	.lead {
		display: flex;
		color: var(--ink-2);
	}
	.bar:focus-within .lead {
		color: var(--signal-ink);
	}
	.smartbar {
		flex: 1;
		min-width: 0;
		height: 4rem;
		border: 0;
		background: transparent;
		font-size: clamp(1.25rem, 1rem + 1.2vw, 1.625rem);
		font-weight: 500;
		letter-spacing: -0.01em;
	}
	.smartbar:focus-visible {
		outline: none;
	}
	.smartbar::placeholder {
		font-weight: 400;
		opacity: 0.75;
	}
	.hint {
		margin-right: var(--s-2);
		font-size: var(--text-s);
	}
	@media (pointer: coarse) {
		.hint {
			display: none;
		}
	}
	@media (width < 30rem) {
		.smartbar {
			height: 3.5rem;
			font-size: 1.125rem;
		}
		.lead {
			display: none;
		}
	}

	.stage {
		margin-top: var(--s-1);
	}
	.result-error,
	.pending {
		display: flex;
		gap: var(--s-3);
		padding: var(--s-5);
		border: 1px solid var(--line);
		border-radius: var(--r-3);
		background: var(--surface);
	}
	.result-error {
		border-color: color-mix(in oklab, var(--danger) 55%, var(--line));
		font-weight: 550;
		font-size: var(--text-l);
		overflow-wrap: anywhere;
	}
	.result-error :global(svg) {
		color: var(--danger);
		margin-top: 0.2rem;
	}
	.help,
	.pending {
		color: var(--ink-2);
		font-size: var(--text-s);
		font-weight: 450;
	}
	.help {
		margin-top: var(--s-1);
	}
	.pending {
		align-items: center;
		min-height: 9rem;
		justify-content: center;
		border-style: dashed;
		text-align: center;
	}
</style>
