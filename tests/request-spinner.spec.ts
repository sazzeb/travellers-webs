import { expect, test } from '@playwright/test';

test('one spinner follows a platform write through a full page load', async ({ page }) => {
  await page.goto('/auth');
  await expect(page.getByRole('button', { name: /Continue with email/ })).toBeVisible();
  const spinner = page.getByRole('status', { name: 'Processing request' });
  const endpoint = '/api/platform/api/v1/trips/search';
  let release!: () => void;
  const response = new Promise<void>((resolve) => (release = resolve));
  await page.route('**' + endpoint, async (route) => {
    if (route.request().method() === 'POST') await response;
    await route.fulfill({ json: {} });
  });
  await page.evaluate((url) => fetch(url).then((r) => r.json()), endpoint);
  await expect(spinner).toHaveCount(0);
  const asset = page.waitForResponse('**/travelwise-spinner.svg');
  const request = page.evaluate(
    (url) => fetch(url, { method: 'POST' }).then((r) => r.json()),
    endpoint,
  );
  await expect(spinner).toBeVisible();
  await expect(spinner).toHaveCSS('pointer-events', 'none');
  await expect(spinner).toHaveCSS('background-image', /travelwise-spinner\.svg/);
  const overlay = page.locator('[popover="manual"]').filter({ has: spinner });
  const viewport = page.viewportSize()!;
  expect(await overlay.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  const box = (await spinner.boundingBox())!;
  expect(box.x + box.width / 2).toBeCloseTo(viewport.width / 2, 0);
  expect(box.y + box.height / 2).toBeCloseTo(viewport.height / 2, 0);
  expect((await asset).ok()).toBe(true);
  release();
  await request;
  await page.goto('/about');
  await expect(spinner).toBeVisible();
  await expect(spinner).toBeHidden({ timeout: 6500 });
});

test('account submissions show the spinner without sending real email', async ({ page }) => {
  await page.goto('/auth');
  await page.getByRole('button', { name: /Continue with email/ }).click();
  await page.getByLabel('Email address').fill('test@example.org');
  await page.route('**/auth', (route) => route.fulfill({ status: 503 }));
  await page.getByRole('button', { name: /Send code/ }).click();
  await expect(page.getByRole('status', { name: 'Processing request' })).toBeVisible();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Could not reach TravelWise' }),
  ).toBeVisible();
});
