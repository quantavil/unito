import { readJson, type StorageLike } from '../stores/storage.ts';
import { FALLBACK_RATES } from './fallback.ts';

export const RATES_KEY = 'unito.rates.v1';
const LEGACY_KEY = 'almanac.rates.v1';
const TTL_MS = 24 * 3600e3;
const TIMEOUT_MS = 6000;

type Rates = Record<string, number>;

export interface RatesInfo {
	rates: Rates;
	asOf: string;
	stale: boolean;
}

interface CachedRates {
	rates: Rates;
	ts: number;
	asOf: string;
}

function isRates(v: unknown): v is Rates {
	return (
		!!v &&
		typeof v === 'object' &&
		Object.values(v).every((r) => typeof r === 'number' && Number.isFinite(r) && r > 0)
	);
}

function isCached(v: unknown): v is CachedRates {
	const c = v as Partial<CachedRates> | null;
	return !!c && isRates(c.rates) && typeof c.ts === 'number' && typeof c.asOf === 'string';
}

interface Source {
	url: string;
	parse: (payload: unknown) => { rates: Rates; asOf: string };
}

function parseErApi(payload: unknown): { rates: Rates; asOf: string } {
	const data = payload as {
		result?: string;
		rates?: unknown;
		time_last_update_utc?: string;
	} | null;
	if (data?.result !== 'success' || !isRates(data.rates)) throw new Error('bad payload');
	return { rates: data.rates, asOf: data.time_last_update_utc ?? new Date().toUTCString() };
}

/**
 * fawazahmed0/exchange-api: lower-case codes, mixed with crypto tickers. Only
 * codes in the bundled ISO list are taken; anything it lacks keeps its bundled value.
 */
function parseFawaz(payload: unknown): { rates: Rates; asOf: string } {
	const data = payload as { date?: string; usd?: Record<string, unknown> } | null;
	const usd = data?.usd;
	if (!usd || typeof usd.inr !== 'number' || typeof usd.eur !== 'number')
		throw new Error('bad payload');
	const rates: Rates = { ...FALLBACK_RATES.rates };
	for (const code of Object.keys(rates)) {
		const r = usd[code.toLowerCase()];
		if (typeof r === 'number' && Number.isFinite(r) && r > 0) rates[code] = r;
	}
	return { rates, asOf: data.date ?? new Date().toUTCString() };
}

/** Keyless endpoints, tried in order. Their origins must be allowed by the CSP. */
export const RATE_SOURCES: readonly Source[] = [
	{ url: 'https://open.er-api.com/v6/latest/USD', parse: parseErApi },
	{
		url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
		parse: parseFawaz
	},
	{ url: 'https://latest.currency-api.pages.dev/v1/currencies/usd.json', parse: parseFawaz }
];

async function fetchRates(fetcher: typeof fetch): Promise<{ rates: Rates; asOf: string }> {
	let failure: unknown;
	for (const { url, parse } of RATE_SOURCES) {
		try {
			const res = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
			if (res.ok === false) throw new Error(`HTTP ${res.status}`);
			return parse(await res.json());
		} catch (e) {
			failure = e;
		}
	}
	throw new Error('all rate sources failed', { cause: failure });
}

export async function loadRates(
	storage: StorageLike,
	fetcher: typeof fetch = fetch
): Promise<RatesInfo> {
	const cached = readJson(storage, RATES_KEY, isCached, LEGACY_KEY) ?? null;

	if (cached && Date.now() - cached.ts < TTL_MS)
		return { rates: cached.rates, asOf: cached.asOf, stale: false };

	try {
		const { rates, asOf } = await fetchRates(fetcher);
		try {
			storage.setItem(RATES_KEY, JSON.stringify({ rates, ts: Date.now(), asOf }));
		} catch {
			// storage full/blocked — caching is best-effort, still use the fresh rates
		}
		return { rates, asOf, stale: false };
	} catch {
		if (cached) return { rates: cached.rates, asOf: cached.asOf, stale: true };
		return { rates: FALLBACK_RATES.rates, asOf: FALLBACK_RATES.asOf, stale: true };
	}
}
