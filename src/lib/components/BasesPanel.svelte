<script lang="ts">
	import { copyWithToast } from '$lib/clipboard';

	const BASES: Record<string, { prefix: string; radix: number; junk: RegExp }> = {
		bin: { prefix: '0b', radix: 2, junk: /[^01]/g },
		oct: { prefix: '0o', radix: 8, junk: /[^0-7]/g },
		dec: { prefix: '', radix: 10, junk: /[^0-9]/g },
		hex: { prefix: '0x', radix: 16, junk: /[^0-9a-fA-F]/g }
	};

	const CELLS = [
		{ id: 'bin', label: 'Binary' },
		{ id: 'oct', label: 'Octal' },
		{ id: 'dec', label: 'Decimal' },
		{ id: 'hex', label: 'Hexadecimal' }
	];

	let values = $state<Record<string, string>>({ dec: '', hex: '', bin: '', oct: '' });
	let sourceId = $state<string | null>(null);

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
		copyWithToast((neg ? '-' : '') + BASES[id].prefix + (neg ? v.slice(1) : v));
	}
</script>

<div class="grid">
	{#each CELLS as c (c.id)}
		<div class="cell code-cell" class:source={sourceId === c.id}>
			<label>
				<span class="cell-label">{c.label}</span>
				<div class="input-with-prefix">
					{#if BASES[c.id].prefix}<span class="prefix-badge">{BASES[c.id].prefix}</span>{/if}
					<input
						type="text"
						inputmode={c.id === 'dec' ? 'numeric' : undefined}
						placeholder="0"
						value={values[c.id]}
						oninput={(e) => onInput(c.id, e.currentTarget.value)}
					/>
				</div>
			</label>
			<button class="copy" aria-label="Copy {c.label} value" title="Copy" onclick={() => copyCell(c.id)}>⧉</button>
		</div>
	{/each}
</div>

<style>
	.input-with-prefix {
		display: flex;
		align-items: center;
		gap: 2px;
		width: 100%;
	}
	.prefix-badge {
		font: 600 15px var(--mono);
		color: var(--ink-soft);
		user-select: none;
		margin-top: 1px;
	}
</style>
