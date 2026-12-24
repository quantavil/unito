<script lang="ts">
	import {
		addDuration,
		ageBetween,
		clockDiffMinutes,
		diffDaysLabel,
		diffWorkdaysLabel,
		durationLabel,
		formatLongDate,
		resolveDate,
		type DurationUnit
	} from '#lib/date/datemath.ts';
	import { zonedToUtc, zoneOffset } from '#lib/date/timezone.ts';
	import ToolCard from './ToolCard.svelte';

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

	// State for age calculator; no sample date, a made-up birthday reads as a real one
	let birthStr = $state('');

	const ageResult = $derived.by(() => {
		const birth = resolveDate(birthStr);
		if (!birth) return { text: 'Pick a birth date', detail: '' };
		const age = ageBetween(birth, resolveDate('today')!);
		if (!age) return { text: 'That birth date is in the future', detail: '' };
		return { text: age.label, detail: `${age.totalDays.toLocaleString('en-US')} days in total` };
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

<div class="date-panel">
	<ToolCard
		id="d-between"
		title="Time between dates"
		answer={durationResult.text}
		detail={durationResult.detail}
	>
		<label>
			<span>From</span>
			<input class="field" type="date" bind:value={startStr} />
		</label>
		<label>
			<span>To</span>
			<input class="field" type="date" bind:value={endStr} />
		</label>
	</ToolCard>

	<ToolCard id="d-diff" title="Time difference" answer={timeDiff.text} detail={timeDiff.detail}>
		<label>
			<span>Start time</span>
			<input class="field" type="time" bind:value={fromTime} />
		</label>
		<label>
			<span>End time</span>
			<input class="field" type="time" bind:value={toTime} />
		</label>
	</ToolCard>

	<ToolCard id="d-age" title="Age" answer={ageResult.text} detail={ageResult.detail}>
		<label>
			<span>Birth date</span>
			<input class="field" type="date" bind:value={birthStr} />
		</label>
	</ToolCard>

	<ToolCard id="d-add" title="Add or subtract time" answer={arithmeticResult}>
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
	</ToolCard>

	<ToolCard id="d-zone" title="Time zones" answer={tzResult.text} detail={tzResult.detail}>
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
	</ToolCard>

	<ToolCard id="d-epoch" title="Unix timestamp">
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
	</ToolCard>
</div>

<style>
	.date-panel {
		display: grid;
		gap: var(--s-3);
	}
	.mono {
		font-family: var(--mono);
	}
</style>
