/**
 * IANA time zones by city and common abbreviation, plus DST-safe wall-clock
 * conversion built on Intl (no date library).
 */

export interface Zone {
	/** IANA identifier */
	readonly id: string;
	readonly label: string;
}

// label, IANA id, names. An abbreviation maps to its region rather than a fixed
// offset, so "pst" in July means Pacific time (PDT). "ist" is India and "cst"
// is US Central — both are ambiguous worldwide.
const TABLE: readonly (readonly [string, string, readonly string[]])[] = [
	['UTC', 'UTC', ['utc', 'gmt', 'zulu']],
	[
		'India',
		'Asia/Kolkata',
		[
			'ist',
			'india',
			'kolkata',
			'mumbai',
			'delhi',
			'new delhi',
			'bangalore',
			'bengaluru',
			'chennai',
			'hyderabad',
			'pune',
			'calcutta',
			'bombay'
		]
	],
	[
		'Los Angeles',
		'America/Los_Angeles',
		['pst', 'pdt', 'pacific', 'los angeles', 'la', 'san francisco', 'sf', 'seattle']
	],
	['Denver', 'America/Denver', ['mst', 'mdt', 'mountain', 'denver']],
	['Chicago', 'America/Chicago', ['cst', 'cdt', 'central', 'chicago', 'dallas', 'houston']],
	[
		'New York',
		'America/New_York',
		['est', 'edt', 'et', 'eastern', 'new york', 'nyc', 'boston', 'washington']
	],
	['Toronto', 'America/Toronto', ['toronto']],
	['Vancouver', 'America/Vancouver', ['vancouver']],
	['Anchorage', 'America/Anchorage', ['anchorage', 'alaska']],
	['Honolulu', 'Pacific/Honolulu', ['hst', 'honolulu', 'hawaii']],
	['Mexico City', 'America/Mexico_City', ['mexico city', 'mexico']],
	['São Paulo', 'America/Sao_Paulo', ['sao paulo', 'são paulo', 'rio']],
	['Buenos Aires', 'America/Argentina/Buenos_Aires', ['buenos aires', 'argentina']],
	['London', 'Europe/London', ['bst', 'london', 'uk']],
	['Dublin', 'Europe/Dublin', ['dublin']],
	['Lisbon', 'Europe/Lisbon', ['lisbon']],
	['Paris', 'Europe/Paris', ['cet', 'cest', 'paris']],
	['Berlin', 'Europe/Berlin', ['berlin', 'germany', 'frankfurt']],
	['Amsterdam', 'Europe/Amsterdam', ['amsterdam']],
	['Madrid', 'Europe/Madrid', ['madrid']],
	['Rome', 'Europe/Rome', ['rome']],
	['Zurich', 'Europe/Zurich', ['zurich']],
	['Stockholm', 'Europe/Stockholm', ['stockholm']],
	['Istanbul', 'Europe/Istanbul', ['istanbul']],
	['Moscow', 'Europe/Moscow', ['msk', 'moscow']],
	['Cairo', 'Africa/Cairo', ['cairo']],
	['Lagos', 'Africa/Lagos', ['lagos']],
	['Nairobi', 'Africa/Nairobi', ['nairobi']],
	['Johannesburg', 'Africa/Johannesburg', ['johannesburg']],
	['Riyadh', 'Asia/Riyadh', ['riyadh']],
	['Doha', 'Asia/Qatar', ['doha', 'qatar']],
	['Dubai', 'Asia/Dubai', ['gst', 'dubai', 'abu dhabi', 'uae']],
	['Tehran', 'Asia/Tehran', ['tehran']],
	['Kabul', 'Asia/Kabul', ['kabul']],
	['Karachi', 'Asia/Karachi', ['pkt', 'karachi', 'pakistan']],
	['Kathmandu', 'Asia/Kathmandu', ['kathmandu', 'nepal']],
	['Dhaka', 'Asia/Dhaka', ['dhaka']],
	['Colombo', 'Asia/Colombo', ['colombo']],
	['Bangkok', 'Asia/Bangkok', ['bangkok']],
	['Jakarta', 'Asia/Jakarta', ['jakarta']],
	['Singapore', 'Asia/Singapore', ['sgt', 'singapore']],
	['Kuala Lumpur', 'Asia/Kuala_Lumpur', ['kuala lumpur']],
	['Manila', 'Asia/Manila', ['manila']],
	['Hong Kong', 'Asia/Hong_Kong', ['hkt', 'hong kong']],
	['Shanghai', 'Asia/Shanghai', ['shanghai', 'beijing', 'china']],
	['Seoul', 'Asia/Seoul', ['kst', 'seoul']],
	['Tokyo', 'Asia/Tokyo', ['jst', 'tokyo', 'japan', 'osaka']],
	['Perth', 'Australia/Perth', ['perth']],
	['Sydney', 'Australia/Sydney', ['aest', 'aedt', 'sydney']],
	['Melbourne', 'Australia/Melbourne', ['melbourne']],
	['Auckland', 'Pacific/Auckland', ['nzst', 'nzdt', 'auckland']]
];

const BY_NAME = new Map<string, Zone>(
	TABLE.flatMap(([label, id, names]) => names.map((n) => [n, { id, label }] as const))
);

export function findZone(name: string): Zone | null {
	return BY_NAME.get(name.trim().toLowerCase()) ?? null;
}

export function localZone(): Zone {
	return { id: Intl.DateTimeFormat().resolvedOptions().timeZone, label: 'Local' };
}

/** Wall-clock fields of an instant as seen in a zone (month 1-12). */
export function zonedParts(date: Date, timeZone: string) {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		second: 'numeric',
		hourCycle: 'h23'
	}).formatToParts(date);
	const get = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((p) => p.type === type)?.value ?? 0);
	return {
		year: get('year'),
		month: get('month'),
		day: get('day'),
		hour: get('hour'),
		minute: get('minute'),
		second: get('second')
	};
}

/** Milliseconds the zone is ahead of UTC at this instant. Throws on a bad zone. */
export function zoneOffset(date: Date, timeZone: string): number {
	const p = zonedParts(date, timeZone);
	const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
	return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * The instant at which a zone's clocks read `wall` (a timestamp whose UTC fields
 * hold the wall-clock values). The offset has to be sampled at the real instant,
 * so a second pass corrects conversions that land near a DST change.
 */
export function zonedToUtc(wall: number, timeZone: string): Date {
	const guess = wall - zoneOffset(new Date(wall), timeZone);
	return new Date(wall - zoneOffset(new Date(guess), timeZone));
}

/** "UTC+5:30", "UTC-8", "UTC" */
export function formatOffset(ms: number): string {
	const total = Math.round(ms / 60000);
	if (total === 0) return 'UTC';
	const abs = Math.abs(total);
	const minutes = abs % 60;
	const tail = minutes ? `:${String(minutes).padStart(2, '0')}` : '';
	return `UTC${total < 0 ? '-' : '+'}${Math.floor(abs / 60)}${tail}`;
}
