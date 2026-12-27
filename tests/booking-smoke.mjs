// Interactive integration test: sign in with a fresh local account and complete
// Stripe sandbox Checkout in the browser. Never enter live payment details here.
import { chromium, expect } from '@playwright/test';
const url = 'http://localhost:3000';
const browser = await chromium.launch({ headless: false });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => {
    if (page.url().startsWith(url + '/')) errors.push(e.message);
  });
  console.log('Sign in with a fresh TravelWise sandbox account and open the dashboard.');
  await page.goto(url + '/account');
  await page.locator('.tw-wallet:visible').waitFor({ timeout: 300000 });
  const api = await page.request.get(url + '/api/platform/api/v1/trips/bookings');
  expect(api.status()).toBe(200);
  const initial = await api.json();
  expect(initial.mode).toBe('test');
  expect(initial.orders.length).toBe(0);
  const scope = (await page.request.get(url + '/api/session')).headers()['x-session-scope'];
  const trip = {
    id: 'smoke-houston',
    destination: 'Houston',
    country: 'US',
    latitude: 29.76,
    longitude: -95.37,
    accommodation: { name: 'Test Hotel' },
    lodging_price_basis: 'published guide estimate',
    costs: {
      currency: 'USD',
      lodging: 115.23,
      rooms: 1,
      routes: [{ from: 'Dallas', to: 'Houston', mode: 'drive', travelers: 2 }],
    },
    fit: {
      missing_stay_fields: [],
      matched_interests: [],
      unmatched_interests: [],
      scheduled_stops: 2,
      lodging_quote_matched: false,
    },
    itinerary: [
      {
        day: 1,
        date: '2099-01-01',
        stops: [
          {
            place: { id: 'event', name: 'Show', kind: 'event' },
            estimated_party_price_usd: 30,
            start: '11:25',
            end: '12:15',
          },
          {
            place: { id: 'gallery', name: 'Gallery', kind: 'see' },
            estimated_party_price_usd: 12,
            start: '14:00',
            end: '15:00',
          },
        ],
      },
      { day: 2, date: '2099-01-02', stops: [] },
    ],
  };
  await page.addInitScript(
    ({ scope, trip, url }) => {
      if (location.origin !== url || window !== window.top) return;
      sessionStorage.setItem(
        'travelwise:trip-result',
        JSON.stringify({
          id: 'smoke',
          scope,
          result: { builder: { exact_matches_only: true }, recommendations: [trip] },
        }),
      );
    },
    { scope, trip, url },
  );
  await page.goto(url + '/account/wallet', { waitUntil: 'domcontentloaded' });
  const click = (name) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const dialog = page.getByRole('dialog');
  const cart = page.getByRole('region', { name: 'Holding cart' });
  const wallet = page.locator('.tw-wallet:visible');
  async function hostedPayment(button, route) {
    await click(button);
    await page.waitForURL('https://checkout.stripe.com/**', { timeout: 30000 });
    console.log('Complete Stripe test checkout in the browser. Confirm it is in test mode.');
    await page.waitForURL(
      (u) => u.origin === url && u.pathname === route && u.searchParams.has('order'),
      { timeout: 300000 },
    );
    const id = new URL(page.url()).searchParams.get('order');
    await expect
      .poll(
        async () => {
          const history = await (
            await page.request.get(url + '/api/platform/api/v1/trips/bookings')
          ).json();
          return history.mode === 'test' && history.orders.find((o) => o.id === id)?.status;
        },
        { timeout: 30000 },
      )
      .toBe('confirmed');
  }
  await click('Add a budget');
  await dialog.getByLabel('Amount (USD)').fill('17.50');
  await click('Add to holding cart');
  await expect(dialog).toContainText('Holding cart');
  await click('Close checkout');
  await expect(cart).toContainText('$17.50 pending');
  await click('Remove');
  await expect(cart).toHaveCount(0);
  await expect(wallet).toContainText('$0.00 budget');
  await click('Add a budget');
  await dialog.getByLabel('Amount (USD)').fill('100');
  await click('Add to holding cart');
  await expect(dialog).toContainText('Holding cart');
  await click('Close checkout');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(cart).toContainText('$100.00 pending');
  await expect(wallet).toContainText('$0.00 budget');
  await expect(page.locator('.credit')).toHaveText('$0.00');
  await click('Continue payment');
  await hostedPayment('Make payment now', '/account/wallet');
  await expect(wallet).toContainText('$100.00 budget');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '/account', { waitUntil: 'domcontentloaded' });
  await wallet.getByRole('button', { name: 'Add a budget' }).click();
  await expect(dialog).toHaveAccessibleName('Add a budget');
  await expect(page).toHaveURL(url + '/account');
  await click('$100');
  await expect(dialog.getByLabel('Amount (USD)')).toHaveValue('100');
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await hostedPayment('Make payment now', '/account/wallet');
  await expect(wallet).toContainText('$200.00 budget');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.locator('.credit')).toHaveText('$200.00');
  await expect(wallet).toContainText('$200.00 budget');
  await expect(cart).toHaveCount(0);
  await page.goto(url + '/account/trips?tab=searches&result=smoke', {
    waitUntil: 'domcontentloaded',
  });
  const frame = page.frameLocator('iframe[title*="Explorer"]');
  await expect(frame.getByRole('button', { name: 'Save stay' }).first()).toBeAttached();
  await frame.getByRole('button', { name: 'Book Show', exact: true }).click();
  await expect(dialog.locator(':checked')).toHaveCount(1);
  await click('Review booking');
  await hostedPayment('Continue to Stripe', '/account/trips');
  await click('Saved');
  await page.getByRole('button', { name: /Houston .*Test Hotel/ }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await frame.getByRole('button', { name: 'Book trip', exact: true }).click();
  await click(/Select all/);
  await expect(dialog.locator(':checked')).toHaveCount(2);
  await click('Review booking');
  await dialog.getByLabel(/Wallet ·/).check();
  await expect(dialog).toContainText('$127.23');
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await click(/Pay from wallet/);
  await expect(dialog).toContainText('Booking confirmed');
  await click('Close checkout');
  await click('Plan & booking');
  await expect(page.locator('.booking-history details')).toHaveCount(2);
  const final = await (await page.request.get(url + '/api/platform/api/v1/trips/bookings')).json();
  expect(final.balance).toBe(7277);
  expect(final.funded).toBe(20000);
  await page.goto(url + '/account', { waitUntil: 'domcontentloaded' });
  await expect(wallet).toContainText('$200.00 budget');
  await expect(wallet).toContainText('$127.23 spent');
  await expect(wallet.locator('h2')).toHaveText('$72.77');
  expect(final.orders.every((o) => o.status === 'confirmed')).toBe(true);
  expect(errors).toEqual([]);
  console.log(
    'Passed: Stripe sandbox deposits, direct event booking, auto-save, mobile wallet checkout, history and balance.',
  );
} finally {
  await browser.close();
}
