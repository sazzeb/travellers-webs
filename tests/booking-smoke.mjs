// Run with a fresh local test account and BOOKING_MODE=demo. No external payments.
import { chromium, expect } from '@playwright/test';
const url = 'http://localhost:3000';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page
    .context()
    .addCookies([
      { name: 'travelwise_session', value: process.env.TRAVEL_TEST_SESSION, url, httpOnly: true },
    ]);
  const api = await page.request.get(url + '/api/platform/api/v1/trips/bookings');
  expect(api.status()).toBe(200);
  const initial = await api.json();
  expect(initial.mode).toBe('demo');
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
    ({ scope, trip }) =>
      sessionStorage.setItem(
        'travelwise:trip-result',
        JSON.stringify({
          id: 'smoke',
          scope,
          result: { builder: { exact_matches_only: true }, recommendations: [trip] },
        }),
      ),
    { scope, trip },
  );
  await page.goto(url + '/account/wallet', { waitUntil: 'domcontentloaded' });
  const click = (name) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const dialog = page.getByRole('dialog');
  await click('Add card');
  await click('Review card setup');
  await click('Add test card');
  await expect(dialog).toContainText('Card added.');
  await click('Close checkout');
  await click('Add funds');
  await dialog.getByLabel('Amount (USD)').fill('200');
  await click('Review deposit');
  await dialog.getByLabel('Google Pay').check();
  await click(/Simulate payment/);
  await expect(dialog).toContainText('added to your booking balance');
  await click('Close checkout');
  await expect(page.locator('.credit')).toHaveText('$200.00');
  await page.goto(url + '/account/trips?tab=searches&result=smoke', {
    waitUntil: 'domcontentloaded',
  });
  const frame = page.frameLocator('iframe[title*="Explorer"]');
  await expect(frame.getByRole('button', { name: 'Save stay' }).first()).toBeAttached();
  await frame.getByRole('button', { name: 'Book Show', exact: true }).click();
  await expect(dialog.locator(':checked')).toHaveCount(1);
  await click('Review booking');
  await dialog.getByLabel('Apple Pay').check();
  await click(/Simulate payment/);
  await expect(dialog).toContainText('Your recommendation is in Saved.');
  await click('Close checkout');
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
  await click(/Simulate payment/);
  await expect(dialog).toContainText('Booking confirmed');
  await click('Close checkout');
  await click('Plan & booking');
  await expect(page.locator('.booking-history details')).toHaveCount(2);
  const final = await (await page.request.get(url + '/api/platform/api/v1/trips/bookings')).json();
  expect(final.balance).toBe(7277);
  expect(final.orders.every((o) => o.status === 'confirmed')).toBe(true);
  expect(errors).toEqual([]);
  console.log(
    'Passed: card setup, deposit, direct event booking, auto-save, mobile group checkout, history and balance.',
  );
} finally {
  await browser.close();
}
