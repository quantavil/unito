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
	await page.addInitScript(() =>
		localStorage.setItem('unito.category.v1', '"removed-in-a-later-version"')
	);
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
	await page.addInitScript(() => localStorage.setItem('unito.notation.v1', '"fraction"'));
	await page.goto('/');
	await expect(page.getByLabel('Number notation')).toHaveValue('fraction');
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

test('the grid starts from a 1-unit sample and follows the smart bar', async ({ page }) => {
	await page.goto('/');
	const meter = page.getByRole('textbox', { name: 'Meter m', exact: true });
	await expect(meter).toHaveValue('1');

	// a conversion in another category brings its grid into view, filled in
	await page.getByLabel('Smart converter input').fill('5 kg to lb');
	await expect(page.getByRole('heading', { level: 2, name: 'Mass' })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Gram g', exact: true })).toHaveValue('5000');
});

test('every registry category is reachable from the rail', async ({ page }) => {
	await page.goto('/');
	const rail = page.getByRole('navigation', { name: 'Unit categories' });
	for (const name of ['Force', 'Torque', 'Density', 'Flow rate', 'Typography']) {
		await rail.getByRole('button', { name }).click();
		await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
		await expect(page.locator('.units .cell').first()).toBeVisible();
	}
});

test('pinning a unit moves it to the front and survives a reload', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Pin Mile to top' }).click();
	await page.reload();
	await expect(page.locator('.units .cell').first()).toContainText('Mile');
	await expect(page.getByRole('button', { name: 'Unpin Mile' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
});

test('an example on the empty screen runs it', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: '18% gst on 1000' }).click();
	await expect(page.getByLabel('Smart converter input')).toHaveValue('18% gst on 1000');
	await expect(page.locator('.multi-row.headline')).toContainText('1180');
	await expect(page.locator('.result-card')).toContainText('CGST and SGST @ 9% each');
});

test('history keeps an answer and runs it again', async ({ page }) => {
	await page.goto('/');
	const bar = page.getByLabel('Smart converter input');
	await bar.fill('12 km to mi');
	await expect(page.locator('.result-card .num')).toHaveText('7.45645');
	await bar.press('Enter');
	await bar.press('Escape');
	await expect(bar).toHaveValue('');

	await page.getByRole('button', { name: 'History', exact: true }).click();
	await page.locator('.history .entry').first().click();
	await expect(bar).toHaveValue('12 km to mi');
	await expect(page.locator('.history')).toBeHidden();
});

test('keyboard reaches the bar and steps through categories', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Theme: system. Click to change.' }).focus();
	await page.keyboard.press('Control+k');
	await expect(page.getByLabel('Smart converter input')).toBeFocused();
	await page.keyboard.press('Alt+ArrowDown');
	await expect(page.getByRole('heading', { level: 2, name: 'Area' })).toBeVisible();
	await page.keyboard.press('Alt+ArrowUp');
	await expect(page.getByRole('heading', { level: 2, name: 'Length' })).toBeVisible();
});

test('a theme saved before the rename is applied before first paint', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('almanac.theme.v1', '"dark"'));
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('phones pick a category from a sheet and never scroll sideways', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto('/?q=remove+18%25+gst+from+1180');
	await expect(page.locator('.result-card')).toContainText('base amount');

	const rail = page.getByRole('navigation', { name: 'Unit categories' });
	await expect(rail).toBeHidden();
	await page.getByRole('button', { name: 'Categories', exact: true }).click();
	await rail.getByRole('button', { name: 'Temperature' }).click();
	await expect(rail).toBeHidden();
	await expect(page.getByRole('heading', { level: 2, name: 'Temperature' })).toBeVisible();

	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

test('re-formatting an answer does not drag the grid back from another category', async ({
	page
}) => {
	await page.goto('/');
	await page.getByLabel('Smart converter input').fill('12 km to mi');
	await expect(page.locator('.result-card .num')).toHaveText('7.45645');
	await page.getByRole('button', { name: 'Mass' }).click();
	await page.getByRole('button', { name: 'Fewer digits' }).click();
	await expect(page.locator('.result-card .num')).toHaveText('7.4565');
	await expect(page.getByRole('heading', { level: 2, name: 'Mass' })).toBeVisible();
});
