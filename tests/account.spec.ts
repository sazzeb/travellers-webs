import { expect, test } from '@playwright/test';
import { aliases, accountPath, sections } from '../src/features/account/sections';

test('public navigation and protected account routes use the signed-out state', async ({
  page,
}) => {
  await page.goto('/');
  const header = page.locator('.tw-top');
  await expect(header.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth');
  await expect(header.getByText('My trips')).toHaveCount(0);
  await header.getByRole('link', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: /Continue with email/ })).toBeVisible();
  test.setTimeout(90000);
  const paths = [
    '/esim',
    '/saved',
    '/trips',
    '/trips/example',
    '/planner',
    '/search/recommendations',
    ...sections.map(([id]) => accountPath(id)),
    ...Object.keys(aliases).map(accountPath),
  ];
  for (const path of paths) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth$/);
    await expect(page.locator('.tw-workspace')).toHaveCount(0);
  }
});

test('rejects an invalid session on private pages and endpoints', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    {
      name: '__Host-travelwise_session',
      value: 'invalid',
      url: baseURL!.replace('http:', 'https:'),
      secure: true,
      httpOnly: true,
    },
  ]);
  await page.goto('/account/security');
  await expect(page).toHaveURL(/\/auth$/);
  const response = await page.request.get('/api/session');
  expect(response.status()).toBe(401);
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(response.headers()['x-session-scope']).toBeUndefined();
});
