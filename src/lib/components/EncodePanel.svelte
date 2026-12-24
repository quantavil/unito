<script lang="ts">
	import { copyWithToast } from '#lib/clipboard.ts';
	import {
		textToBase64,
		base64ToText,
		textToUrl,
		urlToText,
		textToHex,
		hexToText
	} from '#lib/encode/encode.ts';
	import Icon from '#lib/ui/Icon.svelte';

	const SAMPLE = 'Hello, Unito!';

	// each cell keeps its own editable string so mid-typing invalid states survive
	let text = $state(SAMPLE);
	let b64 = $state(textToBase64(SAMPLE));
	let url = $state(textToUrl(SAMPLE));
	let hex = $state(textToHex(SAMPLE));
	let sourceId = $state<string | null>(null);
	let invalidId = $state<string | null>(null);
	let sample = $state(true);

	// re-derive every cell except the one being edited from the current plaintext
	function derive(t: string, keep: string) {
		text = t;
		invalidId = null;
		if (keep !== 'b64') b64 = textToBase64(t);
		if (keep !== 'url') url = textToUrl(t);
		if (keep !== 'hex') hex = textToHex(t);
	}

	function edit(id: string, raw: string) {
		sample = false;
		sourceId = id;
		if (id === 'text') return derive(raw, 'text');
		if (id === 'b64') b64 = raw;
		else if (id === 'url') url = raw;
		else hex = raw;
		const decode = id === 'b64' ? base64ToText : id === 'url' ? urlToText : hexToText;
		const t = decode(raw);
		if (t !== null) derive(t, id);
		else invalidId = raw ? id : null;
	}

	let cells = $derived([
		{ id: 'text', label: 'Text', value: text },
		{ id: 'b64', label: 'Base64', value: b64 },
		{ id: 'url', label: 'URL-encoded', value: url },
		{ id: 'hex', label: 'Hex (UTF-8)', value: hex }
	]);
</script>

<div class="plate encode">
	{#each cells as c (c.id)}
		<div class={['cell', { source: sourceId === c.id, invalid: invalidId === c.id }]}>
			<div class="cell-head">
				<label class="cell-label" for="enc-{c.id}">
					{c.label}
					{#if invalidId === c.id}<span class="bad">not valid {c.label} yet</span>{/if}
				</label>
				<button
					class="btn ghost icon reveal"
					aria-label="Copy {c.label}"
					title="Copy"
					onclick={() => {
						if (c.value) void copyWithToast(c.value);
					}}
				>
					<Icon name="copy" size={16} />
				</button>
			</div>
			<textarea
				id="enc-{c.id}"
				class={['cell-value', { code: c.id !== 'text', sample }]}
				rows="1"
				spellcheck="false"
				autocapitalize="off"
				placeholder="–"
				aria-invalid={invalidId === c.id}
				value={c.value}
				onfocus={(e) => {
					const el = e.currentTarget;
					if (sample) requestAnimationFrame(() => el.select());
				}}
				oninput={(e) => edit(c.id, e.currentTarget.value)}></textarea>
		</div>
	{/each}
</div>

<style>
	.encode {
		grid-template-columns: 1fr;
	}
	.bad {
		color: var(--danger);
		font-weight: 500;
	}
</style>
