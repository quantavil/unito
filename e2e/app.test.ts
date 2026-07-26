import { expect, test } from '@playwright/test';

test('smart bar converts live', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Smart converter input').fill('12 km to mi');
	await expect(page.locator('.result-card .num')).toHaveText('7.45645');
	await expect(page.locator('.result-card')).toContainText('mi');
});

test('unit math works', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Smart converter input').fill('3 ft + 12 in in cm');
	await expect(page.locator('.result-card .num')).toHaveText('121.92');
});

test('grid fills all siblings from one input', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Length' }).click();
	const meterInput = page.locator('.cell', { hasText: 'Meter' }).first().locator('input');
	await meterInput.fill('5');
	const footInput = page.locator('.cell', { hasText: 'Foot' }).locator('input');
	await expect(footInput).toHaveValue('16.4042');
});

test('share URL restores a query', async ({ page }) => {
	await page.goto('/?q=2+km+to+mi');
	await expect(page.locator('.result-card .num')).toHaveText('1.24274');
});

test('suggestions jump to a category', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Smart converter input').fill('tola');
	await page.getByRole('option', { name: /Jump to Tola/ }).click();
	await expect(page.locator('.cell', { hasText: 'Tola' })).toBeVisible();
});

test('a stale saved category falls back instead of blanking the page', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('almanac.category.v1', '"removed-in-a-later-version"'));
	await page.goto('/');
	await expect(page.locator('.grid .cell').first()).toBeVisible();
});

test('help dialog traps focus and restores it on close', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Show help guide').click();
	await expect(page.locator('.modal-content')).toBeVisible();
	expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);

	// keys must not leak into the smart bar sitting behind the dialog
	await page.keyboard.type('hello');
	await expect(page.getByLabel('Smart converter input')).toHaveValue('');

	await page.keyboard.press('Escape');
	await expect(page.locator('.modal-content')).toBeHidden();
	await expect(page.getByLabel('Show help guide')).toBeFocused();
});

test('reports what is actually wrong instead of a unit error', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Smart converter input').fill('1.5 to roman');
	await expect(page.locator('.result-error')).toContainText('1 to 3999');
});

test('rejects a date that never existed', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Smart converter input').fill('2026-02-30');
	await expect(page.locator('.result-error')).toContainText('Invalid date');
});

test('fraction notation applies everywhere and survives a round trip', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('almanac.notation.v1', '"fraction"'));
	await page.goto('/');
	await expect(page.locator('.notation-switch')).toHaveText('Fraction');
	await expect(page.locator('.precision .val')).toHaveText('1/64');

	await page.getByLabel('Smart converter input').fill('5.375 in to in');
	await expect(page.locator('.result-card .num')).toHaveText('5 3/8');

	// a formatted fraction must be readable back when the user edits that cell
	const cm = page.locator('.cell', { hasText: 'Centimeter' }).first().locator('input');
	await cm.fill('13 21/32');
	await expect(page.locator('.cell', { hasText: 'Inch' }).first().locator('input')).toHaveValue(
		'≈ 5 3/8'
	);
});
