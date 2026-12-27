import { expect, test } from '@playwright/test';

test('Search now requires the four trip basics even when steps are skipped', async ({ page }) => {
  test.setTimeout(60000);
  await page.route('**/api/session', (route) => route.fulfill({ json: { signedIn: true } }));
  let requests = 0;
  await page.route('**/api/platform/api/v1/trips/search**', (route) => {
    requests++;
    return route.fulfill({ status: 503 });
  });
  // Use the same design layer and bindings as /search without a real account.
  await page.goto('/prototype?screen=61%3A58378');
  const form = page.locator('[data-design-name$=" · Form"]');
  const step = async (name: string) => {
    await page
      .locator('[data-design-name="Scrollable filter steps"]')
      .getByRole('button', { name, exact: true })
      .click();
    await expect(form).toHaveAttribute('data-design-name', name + ' · Form');
  };
  const option = (name: string) =>
    form.locator('[data-design-name="Option · ' + name + '"]').first();
  const search = form.getByRole('button', { name: 'Search now' });
  await expect(page.getByText(/Required: origin & destination/)).toBeVisible();
  const origin = page.getByLabel('Leaving from', { exact: true });
  await origin.fill('DFW');
  await origin.press('Enter');
  await form.locator('[data-design-name="Continue"]').click();
  await expect(page.getByText(/Select a destination country/)).toBeVisible();
  await form.locator('[data-design-name="Europe · Continent radio"]').click();
  await page
    .locator('[data-design-name="Scrollable filter steps"]')
    .getByRole('button', { name: 'Shopping', exact: true })
    .click();
  await expect(page.getByText(/Select a destination country/)).toBeVisible();
  await form.locator('[data-design-name="Country · France"]').click();
  await form.locator('[data-design-name="Country · Italy"]').click();
  await origin.fill('');
  await origin.press('Enter');
  await form.locator('[data-design-name="Continue"]').press('Enter');
  await expect(page.getByText(/Enter an origin/)).toBeVisible();
  await origin.fill('DFW');
  await origin.press('Enter');
  await step('Shopping');
  await option('Local markets').click();
  await option('Farmers markets').click();
  await step('Search rules');
  await expect(search).toBeDisabled();
  await expect(search).toHaveAccessibleDescription(
    /departure date.*return date.*party type.*stay type/,
  );
  await search.press('Enter');
  await search.click({ force: true });
  expect(requests).toBe(0);

  await step('Dates & duration');
  for (const [index, day] of ['12', '16'].entries()) {
    await page.locator('.date-trigger').nth(index).click();
    const dialog = page.locator('dialog.trip-date-dialog');
    await dialog.getByLabel('Next month').click();
    if (index) await dialog.getByLabel('Previous month').click();
    await dialog
      .locator('button[aria-label]:not(:disabled)')
      .filter({ hasText: new RegExp('^' + day + '$') })
      .click();
    await dialog.getByText('OK', { exact: true }).click();
  }
  await step('Travel party');
  await option('Solo').click();
  await step('Search rules');
  await expect(search).toHaveAccessibleDescription('Still needed: stay type.');
  await step('Accommodation');
  await option('Hotel').click();
  await step('Search rules');
  await expect(search).toBeEnabled();
  await page.getByRole('button', { name: 'Remove Hotel', exact: true }).click();
  await expect(search).toBeDisabled();
  await expect(search).toHaveAccessibleDescription('Still needed: stay type.');
  expect(requests).toBe(0);
});
