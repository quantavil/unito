<script lang="ts">
	import { copyWithToast } from '#lib/clipboard.ts';
	import Icon from '#lib/ui/Icon.svelte';

	const BASES: Record<string, { label: string; prefix: string; radix: number; junk: RegExp }> = {
		dec: { label: 'Decimal', prefix: '', radix: 10, junk: /[^0-9]/g },
		hex: { label: 'Hexadecimal', prefix: '0x', radix: 16, junk: /[^0-9a-fA-F]/g },
		bin: { label: 'Binary', prefix: '0b', radix: 2, junk: /[^01]/g },
		oct: { label: 'Octal', prefix: '0o', radix: 8, junk: /[^0-7]/g }
	};

	// 255 stands in until something is typed, so every base has something to show
	let values = $state<Record<string, string>>({
		dec: '255',
		hex: 'ff',
		bin: '11111111',
		oct: '377'
	});
	let sourceId = $state('dec');
	let sample = $state(true);

	/** Keep a single leading "-", drop an optional matching prefix, strip anything
	 *  outside the base's digit set. Guarantees the result parses (or is empty). */
	function sanitize(id: string, raw: string): string {
		const { prefix, junk } = BASES[id];
		const neg = raw.startsWith('-');
		let body = neg ? raw.slice(1) : raw;
		if (prefix && body.toLowerCase().startsWith(prefix)) body = body.slice(2);
		return (neg ? '-' : '') + body.replace(junk, '');
	}

	function onInput(id: string, raw: string) {
		sample = false;
		sourceId = id;
		const s = sanitize(id, raw);
		values[id] = s;

		if (s === '' || s === '-') {
			for (const k of Object.keys(values)) if (k !== id) values[k] = '';
			return;
		}

		// BigInt won't accept a sign in front of a "0x"/"0b"/"0o" prefix, so parse
		// the magnitude and re-apply the sign ourselves.
		const neg = s.startsWith('-');
		const abs = BigInt(BASES[id].prefix + (neg ? s.slice(1) : s));
		for (const k of Object.keys(BASES)) {
			if (k !== id) values[k] = (neg ? '-' : '') + abs.toString(BASES[k].radix);
		}
	}

	function copyCell(id: string) {
		const v = values[id];
		if (!v || v === '-') return;
		const neg = v.startsWith('-');
		void copyWithToast((neg ? '-' : '') + BASES[id].prefix + (neg ? v.slice(1) : v));
	}
</script>

<div class="plate pairs">
	{#each Object.entries(BASES) as [id, base] (id)}
		<div class={['cell', { source: sourceId === id }]}>
			<div class="cell-head">
				<label class="cell-label" for="base-{id}">
					{base.label}
					<span class="cell-unit">base {base.radix}</span>
				</label>
				<button
					class="btn ghost icon reveal"
					aria-label="Copy {base.label} value"
					title="Copy with prefix"
					onclick={() => copyCell(id)}
				>
					<Icon name="copy" size={16} />
				</button>
			</div>
			<div class="with-prefix">
				{#if base.prefix}<span aria-hidden="true">{base.prefix}</span>{/if}
				<textarea
					id="base-{id}"
					class={['cell-value code', { sample }]}
					rows="1"
					spellcheck="false"
					autocapitalize="off"
					inputmode={id === 'dec' ? 'numeric' : undefined}
					placeholder="–"
					value={values[id]}
					onfocus={(e) => {
						const el = e.currentTarget;
						if (sample) requestAnimationFrame(() => el.select());
					}}
					oninput={(e) => onInput(id, e.currentTarget.value)}></textarea>
			</div>
		</div>
	{/each}
</div>

<style>
	.with-prefix {
		display: flex;
		align-items: baseline;
		gap: 2px;
	}
	.with-prefix span {
		color: var(--ink-2);
		font: 450 var(--text-l) var(--mono);
		user-select: none;
	}
</style>
