import { expect, test } from '@playwright/test';

test('service worker precaches the shell and serves it offline', async ({ page, context }) => {
	await page.goto('/');
	const info = await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		const keys = await caches.keys();
		const cache = await caches.open(keys[0]);
		return { keys, urls: (await cache.keys()).map((r) => new URL(r.url).pathname) };
	});
	expect(info.urls).toContain('/');
	await page.waitForFunction(() => !!navigator.serviceWorker.controller);
	await context.setOffline(true);
	await page.reload();
	await page.getByLabel('Smart converter input').fill('12 km to mi');
	await expect(page.locator('.result-card .num')).toHaveText('7.45645');
});
