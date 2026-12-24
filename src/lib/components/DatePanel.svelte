<script lang="ts">
	import {
		addSpan,
		ageBetween,
		diffWorkdaysLabel,
		durationLabel,
		gapLabel,
		resolveDate
	} from '#lib/date/datemath.ts';
	import { zonedToUtc, zoneOffset } from '#lib/date/timezone.ts';
	import ToolCard from './ToolCard.svelte';

	// local calendar date and time; toISOString alone would give the UTC day
	const localIso = (ms: number) =>
		new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

	const today = localIso(Date.now()).slice(0, 10);
	const now = localIso(Date.now()).slice(11, 16);

	// State for difference calculator
	let fromDate = $state(today);
	let fromTime = $state('09:00');
	let toDate = $state(today);
	let toTime = $state('17:30');

	const difference = $derived.by(() => {
		const d1 = resolveDate(fromDate);
		const d2 = resolveDate(toDate);
		// compared as wall-clock time, so a DST change doesn't add or drop an hour
		const a = Date.parse(`${fromDate}T${fromTime || '00:00'}Z`);
		const b = Date.parse(`${toDate}T${toTime || '00:00'}Z`);
		if (!d1 || !d2 || Number.isNaN(a) || Number.isNaN(b))
			return { text: 'Pick two dates', detail: '' };
		const minutes = Math.round((b - a) / 60000);
		const detail = [
			`${(+(minutes / 60).toFixed(2)).toLocaleString('en-US')} hours`,
			`${minutes.toLocaleString('en-US')} minutes`,
			...(fromDate === toDate ? [] : [`${diffWorkdaysLabel(d1, d2)} (Mon–Fri, both ends)`])
		]
			.map((part) => part.replaceAll(' ', '\u00a0'))
			.join(' · ');
		return { text: gapLabel(minutes), detail };
	});

	// State for add/subtract
	type Amount = 'years' | 'months' | 'weeks' | 'days' | 'workdays' | 'hours' | 'minutes';
	const AMOUNTS: [Amount, string][] = [
		['years', 'Years'],
		['months', 'Months'],
		['weeks', 'Weeks'],
		['days', 'Days'],
		['workdays', 'Work days'],
		['hours', 'Hours'],
		['minutes', 'Minutes']
	];

	let baseDate = $state(today);
	let baseTime = $state(now);
	let offsetOp = $state<'+' | '-'>('+');
	const OPS = [
		['+', 'Add'],
		['-', 'Subtract']
	] as const;
	// a number input binds null while it is empty
	let amounts = $state<Partial<Record<Amount, number | null>>>({ hours: 5 });

	const sum = $derived.by(() => {
		const day = resolveDate(baseDate);
		if (!day) return 'Pick a start date';
		const [hour, minute] = (baseTime || '00:00').split(':').map(Number);
		day.setHours(hour, minute);
		const span = Object.fromEntries(AMOUNTS.map(([key]) => [key, amounts[key] ?? 0]));
		const result = addSpan(day, span, offsetOp);
		if (Number.isNaN(result.getTime())) return 'That date is out of range';
		return result.toLocaleString('en-US', {
			weekday: 'short',
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: 'numeric',
			minute: '2-digit'
		});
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

<div class="toolgrid">
	<ToolCard id="d-diff" title="Difference" answer={difference.text} detail={difference.detail}>
		<div class="pair">
			<label>
				<span>From date</span>
				<input class="field" type="date" bind:value={fromDate} />
			</label>
			<label>
				<span>From time</span>
				<input class="field" type="time" bind:value={fromTime} />
			</label>
		</div>
		<div class="pair">
			<label>
				<span>To date</span>
				<input class="field" type="date" bind:value={toDate} />
			</label>
			<label>
				<span>To time</span>
				<input class="field" type="time" bind:value={toTime} />
			</label>
		</div>
	</ToolCard>

	<ToolCard id="d-add" title="Add or subtract" answer={sum}>
		<div class="pair">
			<label>
				<span>Start date</span>
				<input class="field" type="date" bind:value={baseDate} />
			</label>
			<label>
				<span>Start time</span>
				<input class="field" type="time" bind:value={baseTime} />
			</label>
		</div>
		<div class="ops" role="group" aria-label="Operation">
			{#each OPS as [op, label] (op)}
				<button class="btn" aria-pressed={offsetOp === op} onclick={() => (offsetOp = op)}>
					{label}
				</button>
			{/each}
		</div>
		<div class="amounts">
			{#each AMOUNTS as [key, label] (key)}
				<label>
					<span>{label}</span>
					<input
						class="field"
						type="number"
						min="0"
						inputmode="numeric"
						placeholder="0"
						bind:value={amounts[key]}
					/>
				</label>
			{/each}
		</div>
	</ToolCard>

	<ToolCard id="d-age" title="Age" answer={ageResult.text} detail={ageResult.detail}>
		<label>
			<span>Birth date</span>
			<input class="field" type="date" bind:value={birthStr} />
		</label>
	</ToolCard>

	<ToolCard id="d-zone" title="Time zones" answer={tzResult.text} detail={tzResult.detail}>
		<label class="wide">
			<span>Date and time</span>
			<input class="field" type="datetime-local" bind:value={tzSourceStr} />
		</label>
		<div class="pair even">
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
	</ToolCard>

	<ToolCard id="d-epoch" title="Unix timestamp">
		<label class="wide">
			<span>Seconds since 1970</span>
			<input
				class="field mono"
				inputmode="numeric"
				value={timestampStr}
				oninput={onTimestampInput}
			/>
		</label>
		<label class="wide">
			<span>Date and time (UTC)</span>
			<input class="field mono" value={calendarStr} oninput={onCalendarInput} />
		</label>
	</ToolCard>
</div>

<style>
	/* a date and its time stay together, the two ends side by side when there's room */
	.pair {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		gap: var(--s-3);
	}
	/* two zone names need the same room */
	.pair.even {
		grid-column: 1 / -1;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.amounts {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr));
		align-items: end;
		gap: var(--s-2);
	}
	.ops {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: 1fr 1fr;
		gap: var(--s-2);
	}
	.ops .btn {
		min-height: max(2.5rem, var(--control));
	}
	.ops .btn[aria-pressed='true'] {
		border-color: var(--signal);
		background: var(--signal-wash);
		font-weight: 650;
	}
	@container (width >= 46rem) {
		.pair,
		.ops {
			grid-column: span 2;
		}
	}
	.mono {
		font-family: var(--mono);
	}
</style>
