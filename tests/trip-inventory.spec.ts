import { expect, test } from '@playwright/test';

// Opt in on an authenticated test host backed by the real Travel Server inventory.
const host = process.env.TRAVEL_TEST_URL;
const session = process.env.TRAVEL_TEST_SESSION;
test.skip(!host || !session, 'Requires a local authenticated inventory test host');
test.use({ reducedMotion: 'reduce', actionTimeout: 4500, navigationTimeout: 15000 });

for (const scenario of ['domestic', 'Europe', 'strict']) {
  const strict = scenario === 'strict';
  test('search all trip steps · ' + scenario, async ({ page }) => {
    test.setTimeout(115000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (/same key|hydration failed/i.test(message.text())) errors.push(message.text());
    });
    await page
      .context()
      .addCookies([{ name: 'travelwise_session', value: session!, url: host!, httpOnly: true }]);
    await page.goto(host + '/search', { waitUntil: 'domcontentloaded' });
    const form = page.locator('[data-design-name$=" · Form"]');
    const origin = page.getByLabel('Leaving from', { exact: true });
    await origin.fill(strict ? 'IAH' : 'DFW');
    await origin.press('Enter');
    if (scenario === 'domestic') {
      await form.locator('[data-design-name="North America · Continent radio"]').click();
      await form.locator('[data-design-name^="Country · United States"]').first().click();
    } else {
      await form.locator('[data-design-name="Europe · Continent radio"]').click();
      for (const country of ['France', 'Italy']) {
        await form.locator('[data-design-name="Country · ' + country + '"]').click();
      }
    }
    const next = async () => {
      const name = await form.getAttribute('data-design-name');
      await form.locator('[data-design-name="Continue"]').click();
      if (scenario === 'domestic' && name === 'Origin & destination · Form') {
        await page.getByRole('button', { name: /Any region/ }).click();
      }
      await expect(form).not.toHaveAttribute('data-design-name', name!);
    };
    await next();
    for (let i = 0; i < 2; i++) {
      await page.locator('.date-trigger').nth(i).click();
      const dialog = page.locator('dialog.trip-date-dialog');
      await dialog.getByLabel('Next month').click();
      if (i) await dialog.getByLabel('Previous month').click();
      await dialog
        .locator('button[aria-label]:not(:disabled)')
        .filter({ hasText: i ? /^16$/ : /^12$/ })
        .click();
      await dialog.getByText('OK', { exact: true }).click();
    }
    await next();
    await form.locator('[data-design-name="Option · Family"]').click();
    for (const [label, value] of Object.entries({
      Adults: '2',
      Children: '1',
      Infants: '0',
      Rooms: '1',
      'Rooms & beds': strict ? 'Twin beds' : 'Private room',
      'Children’s ages at time of travel': strict ? '3 years' : '6 years',
    }))
      await form.getByLabel(label, { exact: true }).selectOption(value);
    for (const label of ['Pets', 'Service animals'])
      await form.locator('[data-design-name="Option · ' + label + '"]').click();
    await next();
    await page.getByPlaceholder('Enter amount').fill('15000');
    await page.getByRole('button', { name: 'Travel budget', exact: true }).click();
    await next();
    const options = await page.request.get(host + '/api/platform/api/v1/trips/search/options');
    expect(options.ok()).toBeTruthy();
    const catalog = (await options.json()).filters as Record<string, Record<string, string[]>>;
    for (let step = 5; step <= 19; step++) {
      const title = (await form.getAttribute('data-design-name'))!.split(' · ')[0];
      const key =
        title === 'Activities' ? 'ACTIVITY_TIMES' : title.toUpperCase().replace(/[^A-Z]+/g, '_');
      expect(catalog[key], title).toBeDefined();
      for (const [section, labels] of Object.entries(catalog[key])) {
        if (key === 'SEARCH_RULES' && ['Must have', 'Preferred', 'Exclude'].includes(section))
          continue;
        const buttons = form.locator('[data-design-name^="Option · "]');
        const available = await buttons.evaluateAll((nodes) =>
          nodes.map((n) => n.getAttribute('data-design-name')!.slice(9)),
        );
        const choices = labels.filter((label) => available.includes(label));
        if (!choices.length) continue;
        const offset = strict ? 1 : 0;
        const pick: Record<string, string[]> = {
          'Suggested windows': ['Morning · 09–12', 'Afternoon · 12–17'],
          'Getting to the destination': ['Flight', 'Train'],
          'Purchase budget': [strict ? 'Under $50' : 'Under $25'],
          'Must have': [strict ? 'Step-free entrance' : 'Within total trip budget'],
          Evidence: strict
            ? ['Verified details only']
            : ['Show unverified separately', 'Ask provider'],
          'If a field is missing': [labels[offset]],
          'Accessibility evidence': [labels[offset]],
          'Unknown starting times': [labels[offset]],
          'Earliest start': [choices[0]],
          'Latest start': [choices.at(-1)!],
          'Days of week': choices,
        };
        for (const value of pick[section] ??
          choices.slice(offset, offset + 2).concat(choices.length <= offset ? [choices[0]] : [])) {
          const option = form.locator('[data-design-name="Option · ' + value + '"]').first();
          if (await option.count()) await option.click();
        }
      }
      console.log(title, await page.locator('.grouped-trip-brief li').count());
      if (step < 19) await next();
    }
    // Capture the upstream body before navigation releases the browser's network resource.
    let payload = '';
    await page.route('**/api/platform/api/v1/trips/search', async (route) => {
      const upstream = await route.fetch({ timeout: 63000 });
      payload = await upstream.text();
      await route.fulfill({ response: upstream });
    });
    const responsePromise = page.waitForResponse((r) => r.url().endsWith('/trips/search'), {
      timeout: 65000,
    });
    await form.getByRole('button', { name: 'Search now' }).click();
    const response = await responsePromise;
    const sent = response.request().postDataJSON().builder;
    console.log(
      'Submitted',
      Object.keys(sent.selections).length,
      'groups',
      Object.values(sent.selections)
        .flatMap((group) => Object.values(group as Record<string, string[]>))
        .flat().length,
      'choices',
    );
    expect(response.status()).toBe(200);
    const result = JSON.parse(payload);
    expect(Object.keys(sent.selections)).toHaveLength(16);
    expect(
      Object.values(sent.selections).flatMap((group) => Object.keys(group as object)).length,
    ).toBeGreaterThanOrEqual(48);
    console.log(result.notes.slice(6));
    expect(result.builder.selections).toEqual(sent.selections);
    expect(result.builder.departure_from).toBe(sent.departure_from);
    if (scenario !== 'domestic') expect(result.builder.countries.sort()).toEqual(['FR', 'IT']);
    expect(result.interpreted.travelers).toBe(3);
    expect(result.interpreted.child_ages).toEqual([strict ? 3 : 6]);
    expect(result.interpreted.nights).toBe(4);
    const stays = result.recommendations.length ? result.recommendations : result.alternatives;
    console.log(
      stays.map(
        (s: {
          accommodation: { name: string; photos: string[] };
          fit: { scheduled_stops: number; missing_stay_fields: string[] };
        }) => [
          s.accommodation.name,
          s.accommodation.photos.length,
          s.fit.scheduled_stops,
          s.fit.missing_stay_fields.length,
        ],
      ),
    );
    console.log('Exact', result.recommendations.length, 'alternatives', result.alternatives.length);
    await expect(page).toHaveURL(/search\/recommendations\?result=/, { timeout: 15000 });
    if (strict) expect(result.alternatives).toHaveLength(0);
    else expect(stays.length).toBeGreaterThan(0);
    if (!stays.length) await expect(page.getByText('No matching stays')).toBeVisible();
    const explorer = page.frameLocator('iframe[title^="TravelWise Explorer"]');
    async function checkExplorerLayout() {
      const { width, height } = await explorer.locator('body').evaluate((body) => ({
        width: body.ownerDocument.defaultView!.innerWidth,
        height: body.ownerDocument.defaultView!.innerHeight,
      }));
      const mobile = width < 1160;
      const content = mobile ? Math.min(width, 600) - 36 : Math.min(width * 0.88, 1296);
      const galleryHeight = mobile
        ? height <= 750
          ? height * 0.27
          : Math.min(300, Math.max(190, width * 0.53))
        : Math.min(460, Math.max(355, width * 0.31));

      // Assert the original layout directly, without loading a second, demo-only page.
      const panels: [string, number, string, string][] = [
        ['#gallery', content, mobile ? 'flex' : 'grid', '22px'],
        ['#tabs', mobile ? content : content * 0.61, 'flex', '0px'],
        ['#stayQuote', mobile ? content : content * 0.34, 'block', '21px'],
        ['#xgeo', content, mobile ? 'block' : 'grid', mobile ? '18px' : '24px'],
      ];
      if (mobile) panels.push(['#dock', content + 36, 'flex', '0px'], ['#hub', content, 'block', '0px']);
      for (const [selector, expectedWidth, display, radius] of panels) {
        const panel = explorer.locator(selector);
        await expect(panel).toHaveCSS('display', display);
        await expect(panel).toHaveCSS('border-radius', radius);
        await expect(panel).toHaveCSS('font-family', 'DM');
        await expect(panel).toHaveCSS('font-size', mobile ? '15px' : '16px');
        const actual = await panel.evaluate((el) => el.getBoundingClientRect().width);
        expect(actual, selector).toBeCloseTo(expectedWidth, 0);
      }
      const gallery = explorer.locator('#gallery');
      expect(await gallery.evaluate((el) => el.getBoundingClientRect().height)).toBeCloseTo(
        galleryHeight,
        0,
      );
      const heading = explorer.locator('#stay-name');
      await expect(heading).toHaveCSS('font-family', 'DM');
      const headingSize = mobile ? Math.min(37, Math.max(28, width * 0.075)) : 46;
      await expect(heading).toHaveCSS('font-size', headingSize + 'px');
    }
    if (stays.length) {
      await expect(page.locator('.site-header')).toBeVisible();
      await expect(page.locator('.site-footer')).toBeVisible();
      await expect(explorer.locator('#tabs')).toHaveText(
        'OverviewAmenitiesRoomsPoliciesLocationReviewsExtras',
      );
      await expect(explorer.locator('body')).not.toContainText('Cala Maris');
      await expect(explorer.locator('#stayQuote')).toBeVisible();
      if (scenario === 'domestic') await checkExplorerLayout();
    }
    for (const [index, stay] of stays.entries()) {
      if (scenario !== 'domestic') expect(['FR', 'IT']).toContain(stay.country);
      await explorer.locator('#dest').selectOption(String(index));
      await expect(explorer.locator('#stay-name')).toHaveText(stay.accommodation.name);
      if (index === 0) {
        const photo = explorer.locator('.stay-gallery button img').first();
        if (await photo.count()) {
          await photo
            .evaluate((img: HTMLImageElement) => img.decode().catch(() => {}), undefined, {
              timeout: 8000,
            })
            .catch(() => {});
          if (await photo.count()) {
            await photo.click();
            await expect(explorer.locator('.stay-lightbox')).toBeVisible();
            await page.keyboard.press('Escape');
            console.log('Opened property photo');
          } else console.log('Photo unavailable from image host');
        }
        await explorer
          .locator('#dock')
          .evaluate((n) => n.ownerDocument.defaultView!.scrollTo(0, 0));
        await page.screenshot({ path: test.info().outputPath('stay.png'), timeout: 4000 });
        await explorer.getByRole('button', { name: 'List', exact: true }).click();
        await expect(explorer.locator('#xgrid.xlist .xcard')).toHaveCount(stays.length);
        await explorer.getByRole('button', { name: 'Grid', exact: true }).click();
        await expect(explorer.locator('#xgrid:not(.xlist) .xcard')).toHaveCount(stays.length);
        await expect(explorer.locator('#xrplot button.xrank')).toHaveCount(stays.length);
        await expect(explorer.locator('#spot')).toContainText(stay.accommodation.name);
        await explorer.locator('#xgeo').scrollIntoViewIfNeeded();
        await page.screenshot({ path: test.info().outputPath('map.png'), timeout: 4000 });
        await expect(explorer.locator('.rec-pin')).toHaveCount(stays.length);
        await explorer.locator('.rec-pin').last().press('Enter');
        await expect(explorer.locator('#spot')).toContainText(stays.at(-1).accommodation.name);
        await explorer.locator('#dest').selectOption('0');
        await explorer.locator('#xgrid .xcard').last().click();
        await expect(explorer.getByRole('dialog')).toHaveCount(0);
        await expect(explorer.locator('#stay-name')).toHaveText(stays.at(-1).accommodation.name);
        await explorer.getByRole('button', { name: 'List', exact: true }).click();
        await explorer.locator('#xgrid.xlist .xcard').first().click();
        await expect(explorer.locator('#stay-name')).toHaveText(stays[0].accommodation.name);
        await expect(explorer.locator('#dest')).toHaveValue('0');
      }
      expect(stay.itinerary).toHaveLength(5);
      expect(stay.fit.scheduled_stops).toBeGreaterThan(0);
      expect(stay.costs.over_by).toBeFalsy();
      for (const [i, day] of stay.itinerary.entries()) {
        await explorer.locator('#days button').nth(i).click();
        const names = await explorer.locator('#timeline h4').allTextContents();
        for (const stop of day.stops)
          expect(names.some((n) => n.includes(stop.place.name))).toBe(true);
      }
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    if (stays.length)
      await expect(explorer.locator('#stay-name')).toHaveText(stays[0].accommodation.name);
    else await expect(page.locator('h1')).toHaveText('No matching stays');
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      391,
    );
    if (stays.length) {
      await expect(explorer.locator('#dock')).toBeVisible();
      await expect(explorer.locator('#hub')).toBeVisible();
      if (scenario === 'domestic') await checkExplorerLayout();
      await expect
        .poll(
          () =>
            explorer
              .locator('#gallery img')
              .first()
              .evaluate((img: HTMLImageElement) => img.naturalWidth),
          { timeout: 9000 },
        )
        .toBeGreaterThan(0);
      expect(await explorer.locator('html').evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(
        391,
      );
      await explorer
        .locator('#gallery img')
        .first()
        .evaluate(
          async (img: HTMLImageElement) => {
            await img.decode();
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
          },
          undefined,
          { timeout: 9000 },
        );
      await page.screenshot({ path: test.info().outputPath('mobile.png'), timeout: 4000 });
      await explorer.locator('#dock').getByText('Planner').click();
      await expect(explorer.locator('#days')).toBeInViewport();
      await page.screenshot({ path: test.info().outputPath('planner.png'), timeout: 4000 });
      await explorer.locator('#dock').getByText('Stay').click();
      await explorer.getByRole('button', { name: 'Back to filters' }).click();
    } else await page.getByRole('button', { name: 'Back to filters' }).click();
    await expect(page.locator('.grouped-trip-brief li').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
