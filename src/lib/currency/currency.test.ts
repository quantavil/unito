import { describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../stores/testStorage.ts';
import { loadRates, RATE_SOURCES, RATES_KEY } from './currency.ts';
import { FALLBACK_RATES } from './fallback.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const okFetch = (rates: Record<string, number>) => async () =>
	json({ result: 'success', rates, time_last_update_utc: 'Fri, 18 Jul 2026' });

const failFetch = async () => {
	throw new Error('offline');
};

const stale = JSON.stringify({
	rates: { USD: 1, INR: 80 },
	ts: Date.now() - 48 * 3600e3,
	asOf: 'old'
});

describe('loadRates', () => {
	it('fetches, caches, and reports fresh', async () => {
		const storage = memoryStorage();
		const r = await loadRates(storage, okFetch({ USD: 1, INR: 84.5 }));
		expect(r.stale).toBe(false);
		expect(r.rates.INR).toBe(84.5);
		expect(storage.getItem(RATES_KEY)).toContain('84.5');
	});
	it('uses cache when fresh (no fetch)', async () => {
		const storage = memoryStorage({
			[RATES_KEY]: JSON.stringify({ rates: { USD: 1, INR: 80 }, ts: Date.now(), asOf: 'x' })
		});
		const fetcher = vi.fn(failFetch);
		const r = await loadRates(storage, fetcher);
		expect(r.rates.INR).toBe(80);
		expect(r.stale).toBe(false);
		expect(fetcher).not.toHaveBeenCalled();
	});
	it('falls back to stale cache when fetch fails', async () => {
		const r = await loadRates(memoryStorage({ [RATES_KEY]: stale }), failFetch);
		expect(r.rates.INR).toBe(80);
		expect(r.stale).toBe(true);
	});
	it('falls back to bundled rates with empty cache + no network', async () => {
		const r = await loadRates(memoryStorage(), failFetch);
		expect(r.rates).toEqual(FALLBACK_RATES.rates);
		expect(r.stale).toBe(true);
	});
	it('ignores a corrupt cache entry', async () => {
		const r = await loadRates(memoryStorage({ [RATES_KEY]: '{"rates":{"INR":"x"}}' }), failFetch);
		expect(r.rates).toEqual(FALLBACK_RATES.rates);
	});
	it('migrates the pre-rename cache', async () => {
		const storage = memoryStorage({ 'almanac.rates.v1': stale });
		const r = await loadRates(storage, failFetch);
		expect(r.rates.INR).toBe(80);
		expect(storage.getItem(RATES_KEY)).toBe(stale);
		expect(storage.getItem('almanac.rates.v1')).toBeNull();
	});
	it('passes an abort signal so a hung endpoint times out', async () => {
		const fetcher = vi.fn<typeof fetch>(okFetch({ USD: 1 }));
		await loadRates(memoryStorage(), fetcher);
		expect(fetcher.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
	});
	it('falls through to the secondary source on HTTP errors and bad payloads', async () => {
		for (const primary of [() => json({}, 500), () => json({ result: 'error' })]) {
			const fetcher = vi.fn<typeof fetch>(async (url) =>
				url === RATE_SOURCES[0].url
					? primary()
					: json({ date: '2026-12-23', usd: { inr: 91, eur: 0.9, btc: 0.00001 } })
			);
			const r = await loadRates(memoryStorage(), fetcher);
			expect(r).toMatchObject({ stale: false, asOf: '2026-12-23' });
			expect(r.rates.INR).toBe(91);
			// crypto tickers are dropped; missing codes keep the bundled value
			expect(r.rates.BTC).toBeUndefined();
			expect(r.rates.GBP).toBe(FALLBACK_RATES.rates.GBP);
		}
	});
	it('tries the third source when the first two are down', async () => {
		const fetcher = vi.fn<typeof fetch>(async (url) => {
			if (url !== RATE_SOURCES[2].url) throw new Error('down');
			return json({ date: 'd', usd: { inr: 90, eur: 0.9 } });
		});
		expect((await loadRates(memoryStorage(), fetcher)).rates.INR).toBe(90);
		expect(fetcher).toHaveBeenCalledTimes(3);
	});
});
