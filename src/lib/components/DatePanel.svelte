<script lang="ts">
	import {
		addDuration,
		clockDiffMinutes,
		diffDaysLabel,
		diffWorkdaysLabel,
		durationLabel,
		formatLongDate,
		resolveDate,
		type DurationUnit
	} from '#lib/date/datemath.ts';
	import { zonedToUtc, zoneOffset } from '#lib/date/timezone.ts';
	import { copyWithToast } from '#lib/clipboard.ts';
	import Icon from '#lib/ui/Icon.svelte';

	// local calendar date and time; toISOString alone would give the UTC day
	const localIso = (ms: number) =>
		new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

	// State for duration calculator
	let startStr = $state(localIso(Date.now()).slice(0, 10));
	let endStr = $state(localIso(Date.now() + 30 * 86400000).slice(0, 10));

	const durationResult = $derived.by(() => {
		const d1 = resolveDate(startStr);
		const d2 = resolveDate(endStr);
		if (!d1 || !d2) return { text: 'Pick two dates', detail: '' };
		const detail = `${diffWorkdaysLabel(d1, d2)}, Monday to Friday, both dates counted`;
		return { text: diffDaysLabel(d1, d2), detail };
	});

	// State for clock-time difference
	let fromTime = $state('09:00');
	let toTime = $state('17:30');

	const timeDiff = $derived.by(() => {
		const minutes = clockDiffMinutes(fromTime, toTime);
		if (minutes === null) return { text: 'Pick two times', detail: '' };
		const hours = +(minutes / 60).toFixed(2);
		const nextDay = toTime < fromTime ? ' · ends the next day' : '';
		return {
			text: durationLabel(minutes),
			detail: `${hours} hours · ${minutes} minutes${nextDay}`
		};
	});

	// State for arithmetic calculator
	let baseStr = $state(localIso(Date.now()).slice(0, 10));
	let offsetVal = $state(90);
	let offsetUnit = $state<DurationUnit>('day');
	let offsetOp = $state<'+' | '-'>('+');

	const arithmeticResult = $derived.by(() => {
		const base = resolveDate(baseStr);
		if (!base || !Number.isFinite(offsetVal)) return 'Pick a date and an amount';
		return formatLongDate(addDuration(base, offsetVal, offsetUnit, offsetOp));
	});

	// State for epoch converter. Both directions use UTC so the displayed string
	// round-trips back to the same timestamp regardless of the viewer's timezone.
	const toUtcString = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);

	let timestampStr = $state(Math.floor(Date.now() / 1000).toString());
	let calendarStr = $state(toUtcString(Date.now()));

	// Dual-binding sync
	function onTimestampInput(e: Event) {
		const val = (e.currentTarget as HTMLInputElement).value;
		timestampStr = val;
		const ms = parseInt(val) * 1000;
		if (!Number.isNaN(new Date(ms).getTime())) calendarStr = toUtcString(ms);
	}

	function onCalendarInput(e: Event) {
		const val = (e.currentTarget as HTMLInputElement).value;
		calendarStr = val;
		// interpret the "YYYY-MM-DD HH:MM:SS" text as UTC to match how it's rendered
		const iso = val.trim().replace(' ', 'T');
		const d = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : iso + 'Z');
		if (!isNaN(d.getTime())) {
			timestampStr = Math.floor(d.getTime() / 1000).toString();
		}
	}

	// State for timezone converter
	const MAJOR_TIMEZONES = [
		{ id: 'local', label: 'Your local time' },
		{ id: 'UTC', label: 'UTC / GMT' },
		{ id: 'America/New_York', label: 'New York (ET)' },
		{ id: 'America/Chicago', label: 'Chicago (CT)' },
		{ id: 'America/Denver', label: 'Denver (MT)' },
		{ id: 'America/Los_Angeles', label: 'Los Angeles (PT)' },
		{ id: 'Europe/London', label: 'London (GMT/BST)' },
		{ id: 'Europe/Paris', label: 'Paris (CET)' },
		{ id: 'Europe/Moscow', label: 'Moscow (MSK)' },
		{ id: 'Asia/Kolkata', label: 'India (IST)' },
		{ id: 'Asia/Dubai', label: 'Dubai (GST)' },
		{ id: 'Asia/Singapore', label: 'Singapore (SGT)' },
		{ id: 'Asia/Tokyo', label: 'Tokyo (JST)' },
		{ id: 'Australia/Sydney', label: 'Sydney (AET)' },
		{ id: 'Pacific/Auckland', label: 'Auckland (NZT)' }
	];

	let tzSourceStr = $state(localIso(Date.now()));
	let tzSource = $state('local');
	let tzTarget = $state('UTC');

	const zone = (id: string) =>
		id === 'local' ? Intl.DateTimeFormat().resolvedOptions().timeZone : id;

	const tzResult = $derived.by(() => {
		const wall = Date.parse(tzSourceStr + 'Z');
		if (Number.isNaN(wall)) return { text: 'Pick a date and time', detail: '' };
		const instant = zonedToUtc(wall, zone(tzSource));
		const text = instant.toLocaleString('en-US', {
			timeZone: zone(tzTarget),
			weekday: 'short',
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: 'numeric',
			minute: '2-digit',
			timeZoneName: 'short'
		});
		const gap = Math.round(
			(zoneOffset(instant, zone(tzTarget)) - zoneOffset(instant, zone(tzSource))) / 60000
		);
		const detail = gap
			? `Time difference: ${durationLabel(Math.abs(gap))} ${gap > 0 ? 'ahead' : 'behind'}`
			: 'No time difference';
		return { text, detail };
	});
</script>

{#snippet answer(text: string, detail = '')}
	<div class="answer">
		<output>
			{text}
			{#if detail}<small>{detail}</small>{/if}
		</output>
		<button
			class="btn ghost icon"
			title="Copy"
			aria-label="Copy {text}"
			onclick={() => void copyWithToast(text)}
		>
			<Icon name="copy" size={16} />
		</button>
	</div>
{/snippet}

<div class="date-panel">
	<section aria-labelledby="d-between">
		<h3 id="d-between">Time between dates</h3>
		<div class="row">
			<label>
				<span>From</span>
				<input class="field" type="date" bind:value={startStr} />
			</label>
			<label>
				<span>To</span>
				<input class="field" type="date" bind:value={endStr} />
			</label>
		</div>
		{@render answer(durationResult.text, durationResult.detail)}
	</section>

	<section aria-labelledby="d-diff">
		<h3 id="d-diff">Time difference</h3>
		<div class="row">
			<label>
				<span>Start time</span>
				<input class="field" type="time" bind:value={fromTime} />
			</label>
			<label>
				<span>End time</span>
				<input class="field" type="time" bind:value={toTime} />
			</label>
		</div>
		{@render answer(timeDiff.text, timeDiff.detail)}
	</section>

	<section aria-labelledby="d-add">
		<h3 id="d-add">Add or subtract time</h3>
		<div class="row">
			<label class="wide">
				<span>Start date</span>
				<input class="field" type="date" bind:value={baseStr} />
			</label>
			<label>
				<span>Operation</span>
				<select class="field" bind:value={offsetOp}>
					<option value="+">Add</option>
					<option value="-">Subtract</option>
				</select>
			</label>
			<label>
				<span>Amount</span>
				<input class="field" type="number" min="0" inputmode="numeric" bind:value={offsetVal} />
			</label>
			<label>
				<span>Unit</span>
				<select class="field" bind:value={offsetUnit}>
					<option value="day">Days</option>
					<option value="workday">Working days</option>
					<option value="week">Weeks</option>
					<option value="month">Months</option>
					<option value="year">Years</option>
				</select>
			</label>
		</div>
		{@render answer(arithmeticResult)}
	</section>

	<section aria-labelledby="d-zone">
		<h3 id="d-zone">Time zones</h3>
		<div class="row">
			<label class="wide">
				<span>Date and time</span>
				<input class="field" type="datetime-local" bind:value={tzSourceStr} />
			</label>
			<label>
				<span>From zone</span>
				<select class="field" bind:value={tzSource}>
					{#each MAJOR_TIMEZONES as tz (tz.id)}
						<option value={tz.id}>{tz.label}</option>
					{/each}
				</select>
			</label>
			<label>
				<span>To zone</span>
				<select class="field" bind:value={tzTarget}>
					{#each MAJOR_TIMEZONES as tz (tz.id)}
						<option value={tz.id}>{tz.label}</option>
					{/each}
				</select>
			</label>
		</div>
		{@render answer(tzResult.text, tzResult.detail)}
	</section>

	<section aria-labelledby="d-epoch">
		<h3 id="d-epoch">Unix timestamp</h3>
		<div class="row">
			<label>
				<span>Seconds since 1970</span>
				<input
					class="field mono"
					inputmode="numeric"
					value={timestampStr}
					oninput={onTimestampInput}
				/>
			</label>
			<label>
				<span>Date and time (UTC)</span>
				<input class="field mono" value={calendarStr} oninput={onCalendarInput} />
			</label>
		</div>
	</section>
</div>

<style>
	.date-panel {
		display: grid;
		gap: var(--s-3);
	}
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
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
		gap: var(--s-3);
	}
	@container (width >= 36rem) {
		.wide {
			grid-column: span 2;
		}
	}
	label {
		display: grid;
		gap: var(--s-1);
		min-width: 0;
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 550;
	}
	label .field {
		color: var(--ink);
	}
	.mono {
		font-family: var(--mono);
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
		text-wrap: balance;
	}
	small {
		display: block;
		color: var(--ink-2);
		font-size: var(--text-s);
		font-weight: 450;
		letter-spacing: normal;
	}
</style>
