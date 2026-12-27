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
  const menu = page.getByRole('button', { name: 'Toggle navigation' });
  await expect(page.locator('.tw-top')).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'Guides', exact: true }).click();
  await expect(page.locator('[data-screen-id]')).toHaveAttribute('data-screen-id', '94:1');
  await expect(page.locator('[data-screen-id]')).not.toHaveAttribute('data-screen-id', '7:996');
  await page.goBack();
  await expect(page.locator('[data-screen-id]')).toHaveAttribute('data-screen-id', '7:996');
});

test('guest Search Trip accepts typed destinations and region details', async ({ page }) => {
  const queries: string[] = [];
  await page.route('**/api/v1/destinations/suggestions?*', (route) => {
    const q = new URL(route.request().url()).searchParams.get('q')!;
    queries.push(q);
    const places =
      q === 'Ho'
        ? [
            { code: 'US', region: 'Texas', city: 'Houston', label: 'Houston, TX (USA)' },
            {
              code: 'CA',
              region: 'British Columbia',
              city: 'Houston',
              label: 'Houston, British Columbia (CAN)',
            },
          ]
        : [{ code: 'CA', region: 'Ontario', city: '', label: 'Ontario (CAN)' }];
    return route.fulfill({ json: { places, more: false } });
  });
  await page.goto('/search');
  const going = page.locator('[data-design-name="Going to · Input"]');
  await going.click();
  const dialog = page.getByRole('dialog', { name: 'Going to' });
  await expect(dialog.getByText(/Barcelona|Lisbon|Mexico City/)).toHaveCount(0);
  const anywhere = page.getByRole('textbox', { name: 'Search anywhere' });
  await expect(anywhere).toBeFocused();
  const europe = dialog.getByRole('button', { name: 'Europe' });
  await anywhere.fill('H');
  await expect(dialog.getByRole('group', { name: 'Suggestions' })).toHaveCount(0);
  await anywhere.fill('Ho');
  await expect(dialog.getByText('Houston, British Columbia (CAN)')).toBeVisible();
  await expect(europe).toBeEnabled();
  await dialog.getByText('Houston, TX (USA)').click();
  await expect(europe).toBeDisabled();
  await expect(anywhere).toHaveValue('');
  await anywhere.fill('Ont');
  await dialog.getByText('Ontario (CAN)').click();
  expect(queries).toEqual(['Ho', 'Ont']);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(going).toHaveText('Houston, TX (USA) · Ontario (CAN)');
  await expect(page.locator('[data-design-name="Europe · Continent radio"]')).toHaveCount(0);
  await going.click();
  await dialog.getByRole('button', { name: /Remove Houston/ }).click();
  await expect(europe).toBeDisabled();
  await dialog.getByRole('button', { name: /Remove Ontario/ }).click();
  await expect(europe).toBeEnabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(going).toHaveText('Houston, TX (USA) · Ontario (CAN)');
  const origin = page.getByLabel('Leaving from', { exact: true });
  await origin.fill('DFW');
  await origin.press('Enter');
  await page.locator('[data-design-name="Continue"]').click();
  await expect(page.locator('.date-trigger').first()).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: /Remove Houston/ }).click();
  await page.getByRole('button', { name: /Remove Ontario/ }).click();
  await expect(page.locator('[data-design-name="Europe · Continent radio"]')).toBeVisible();
  await page.locator('[data-design-name^="Departure airports & region"]').first().click();
  const region = page.getByRole('textbox', { name: 'Region, city or neighborhood' });
  await region.fill('North Beach');
  await region.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove North Beach' })).toBeVisible();
  await expect(page).toHaveURL(/\/search$/);
});

test('guest Search Trip opens the public filters without the account workspace', async ({
  page,
}) => {
  const protectedRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/platform/api/v1/trips/'))
      protectedRequests.push(request.url());
  });
  await page.route('**/api/platform/api/v1/destinations/locations?country=FR', (route) =>
    route.fulfill({
      json: {
        country: 'FR',
        regions: [
          {
            name: 'Île-de-France',
            cities: [
              { name: 'Paris', listed: true },
              { name: 'Versailles', listed: true },
            ],
          },
        ],
      },
    }),
  );
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Toggle navigation' });
  await expect(page.locator('.tw-top')).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Search Trip' })
    .click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole('textbox', { name: 'Leaving from', exact: true })).toBeVisible();
  await expect(page.locator('.tw-workspace')).toHaveCount(0);
  const form = page.locator('[data-design-name="Origin & destination · Form"]');
  const origin = form.getByRole('textbox', { name: 'Leaving from', exact: true });
  await origin.fill('DFW');
  await origin.press('Enter');
  await form.locator('[data-design-name="Going to · Input"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Europe' }).click();
  await form.locator('[data-design-name="Country · France"]').click();
  await form.locator('[data-design-name="Continue"]').click();
  const picker = page.getByRole('dialog');
  await expect(picker.getByRole('button', { name: /Continue/ })).toBeDisabled();
  await picker.getByRole('button', { name: 'Île-de-France' }).click();
  await expect(picker.getByRole('button', { name: /Continue/ })).toBeDisabled();
  for (const name of ['Paris', 'Versailles']) await picker.getByText(name, { exact: true }).click();
  await picker.getByRole('button', { name: /Continue/ }).click();
  await expect(page.locator('.date-trigger').first()).toBeVisible();
  await expect(page).toHaveURL(/\/search\?screen=/);
  for (const [index, day] of ['12', '16'].entries()) {
    await page.locator('.date-trigger').nth(index).click();
    const calendar = page.locator('dialog.trip-date-dialog');
    if (!index) await calendar.getByLabel('Next month').click();
    await calendar
      .locator('button[aria-label]:not(:disabled)')
      .filter({ hasText: new RegExp('^' + day + '$') })
      .click();
    await calendar.getByText('OK', { exact: true }).click();
  }
  for (const [step, options] of [
    ['Travel party', ['Solo']],
    ['Budget & currency', []],
    ['Accommodation', ['Hotel', 'Resort']],
    ['Shopping', ['Local markets', 'Farmers markets']],
    ['Search rules', []],
  ] as const) {
    await page
      .locator('[data-design-name="Scrollable filter steps"]')
      .getByRole('button', { name: step, exact: true })
      .click();
    const active = page.locator('[data-design-name="' + step + ' · Form"]');
    await expect(active).toBeVisible();
    if (step === 'Budget & currency') await active.getByPlaceholder('Enter amount').fill('4500');
    for (const option of options)
      await active
        .locator('[data-design-name="Option · ' + option + '"]')
        .first()
        .click();
  }
  await page
    .locator('[data-design-name="Search rules · Form"]')
    .getByRole('button', { name: 'Search now', exact: true })
    .click();
  await expect(page).toHaveURL(/\/auth$/);
  await page.reload();
  const draft = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('travelwise:pending-search')!),
  );
  expect(draft.variables).toMatchObject({
    '61:5': 'DFW',
    '61:381': '4500',
    destinationRegion: 'Île-de-France',
  });
  expect(JSON.parse(draft.variables.destinationCities)).toMatchObject([
    { name: 'Paris' },
    { name: 'Versailles' },
  ]);
  expect(draft.fields.Accommodation['Stay type']).toEqual(['Hotel', 'Resort']);
  expect(protectedRequests).toEqual([]);
});

test('public screens and archived account prototypes remain reviewable', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [path, id] of Object.entries(routeScreens)) {
    const review =
      path.startsWith('/account') || path === '/saved' || path === '/esim'
        ? '/prototype?review=1&screen=' + encodeURIComponent(id)
        : path + '?review=1';
    await page.goto(review);
    await expect(page.locator('[data-screen-id]')).toHaveAttribute(
      'data-screen-id',
      path === '/auth' ? '7:1942' : id,
    );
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
