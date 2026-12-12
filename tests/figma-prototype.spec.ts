import { expect, test } from '@playwright/test';
import { routeScreens } from '../src/features/design/route-screens';

test('original landing layout, imagery, and destination overlay', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('[data-screen-id]')).toHaveAttribute('data-screen-id', '7:996');
  await expect(page.getByText('Find your', { exact: true })).toBeVisible();
  await expect(page.getByText('kind of trip.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Destination · Barcelona', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('original header navigation follows its Figma target and browser back works', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Guides', exact: true }).click();
  await expect(page.locator('[data-screen-id]')).toHaveAttribute('data-screen-id', '94:1');
  await expect(page.locator('[data-screen-id]')).not.toHaveAttribute('data-screen-id', '7:996');
  await page.goBack();
  await expect(page.locator('[data-screen-id]')).toHaveAttribute('data-screen-id', '7:996');
});

test('every primary and account route opens its original source screen', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [path, id] of Object.entries(routeScreens)) {
    await page.goto(`${path}?review=1`);
    await expect(page.locator('[data-screen-id]')).toHaveAttribute('data-screen-id', id);
    await expect(page.locator('.design-error')).toHaveCount(0);
    const width = await page.evaluate(() => ({
      body: document.documentElement.scrollWidth,
      viewport: innerWidth,
    }));
    expect(width.body, `${path} overflow`).toBeLessThanOrEqual(width.viewport + 1);
  }
  expect(errors).toEqual([]);
});

test('screen index filters original frame names and opens a selected state', async ({ page }) => {
  await page.goto('/prototype/screens');
  await page.getByLabel('Figma page').selectOption('199:2');
  await page.getByLabel('Find a screen').fill('Funds added');
  const link = page.getByRole('link', { name: /Light · Wallet · Funds added · Expanded/ });
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page.locator('[data-screen-id]')).toBeVisible();
  await expect(page.locator('.design-error')).toHaveCount(0);
});
