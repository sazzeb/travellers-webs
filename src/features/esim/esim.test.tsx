import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EsimPage } from './esim-page';
import {
  getLineCoverage,
  currentBundles,
  getRemainingData,
  type EsimAccount,
  type EsimPlan,
  type EsimProfile,
} from './carrier';

const countries = {
  FR: 'France',
  PT: 'Portugal',
  ES: 'Spain',
  IT: 'Italy',
  DE: 'Germany',
  JP: 'Japan',
};
const route = ['FR', 'PT', 'ES', 'IT', 'DE'];
const plan: EsimPlan = {
  code: 'eu',
  name: 'Europe 5 GB',
  countries: route,
  days: 15,
  price: { amount: 12.0, currency: 'USD' },
  speeds: ['4G', '5G'],
  autostart: true,
  autorenew: false,
  networks: { ES: ['Example Mobile'] },
  allowances: [
    { type: 'DATA', unit: 'MB', amount: 5000 },
    { type: 'VOICE', unit: 'MINS', amount: 60 },
  ],
};

function profile(): EsimProfile {
  return {
    id: 'line',
    suffix: '4321',
    synced: new Date().toISOString(),
    audio_mb: 0,
    video_mb: 0,
    snapshot: {
      state: 'active',
      installation: 'Released',
      location: { country: 'FR', network: 'Example' },
      bundles: [
        {
          code: 'eu',
          state: 'active',
          meters: [
            { type: 'DATA', unit: 'MB', initialAmount: 5000, remainingAmount: 4000 },
            { type: 'VOICE', unit: 'MINS', initialAmount: 60, remainingAmount: 15 },
          ],
        },
      ],
    },
  };
}

function account(): EsimAccount {
  return {
    countries,
    connected: true,
    sales: true,
    profiles: [profile()],
    orders: [
      {
        id: '1',
        profile: 'line',
        plan,
        status: 'confirmed',
        amount: 1200,
        created: '2026-12-01',
        traceable: true,
      },
    ],
  };
}
afterEach(() => vi.restoreAllMocks());

function setup(
  data: EsimAccount,
  offers: (body: Record<string, unknown>) => EsimPlan[] = () => [plan],
  nearby: string[] = [],
) {
  const posts: { path: string; body: Record<string, unknown> }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const path = String(url).split('?')[0].split('/').at(-1)!;
    if (!init?.body) return Response.json(data);
    const body = JSON.parse(String(init.body));
    posts.push({ path, body });
    if (path === 'refresh') return Response.json(data.orders[0]);
    if (path === 'service')
      data.profiles[0].snapshot!.state = body.suspend ? 'suspended' : 'active';
    if (path === 'plans') {
      const plans = offers(body);
      return Response.json(
        String(url).endsWith('?fallback=true')
          ? { plans, nearby: plans.length ? [] : nearby }
          : plans,
      );
    }
    if (path === 'coverage')
      return Response.json({
        networks: { FR: ['Paris Mobile'] },
        networkSpeeds: { FR: { 'Paris Mobile': ['4G', '5G'] } },
      });
    if (path === 'install')
      return Response.json({ smdpAddress: 'rsp.example.org', matchingId: 'temporary-code' });
    if (path === 'quote')
      return Response.json({
        amount: 1200,
        id: 'quote',
        balance: 2000,
        expires: new Date(Date.now() + 60000).toISOString(),
      });
    if (path === 'purchase') {
      data.orders[0].id = 'quote';
      return Response.json({ status: 'confirmed' });
    }
    return new Response(null, { status: 204 });
  });
  render(<EsimPage trips={[]} hidden={false} />);
  return posts;
}

async function addCountry(value: string) {
  const input = await screen.findByLabelText('Add a country');
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

it('opens the country list, filters by name and adds only selected destinations', async () => {
  const posts = setup({ ...account(), profiles: [], orders: [] });
  const input = await screen.findByRole('combobox', { name: 'Add a country' });
  expect(screen.queryByRole('listbox')).toBeNull();
  fireEvent.focus(input);
  expect(screen.getAllByRole('option')).toHaveLength(Object.keys(countries).length);
  expect(screen.getByRole('option', { name: 'Japan' })).toHaveTextContent('🇯🇵');
  fireEvent.change(input, { target: { value: 'ranC' } });
  expect(screen.getByRole('option', { name: 'France' })).toHaveTextContent('🇫🇷');
  expect(screen.getByText('Find plans')).toBeDisabled();
  fireEvent.click(screen.getByRole('option'));
  expect(screen.getByLabelText('Remove France')).toHaveTextContent('🇫🇷');
  expect(input).toHaveValue('');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(input);
  expect(screen.queryByRole('option', { name: 'France' })).toBeNull();
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Germany');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByText('Find plans · 2 countries')).toBeEnabled();
  fireEvent.click(screen.getByLabelText('Remove France'));
  fireEvent.click(input);
  expect(screen.getByRole('option', { name: 'France' })).toBeVisible();
  fireEvent.change(input, { target: { value: 'zzz' } });
  expect(screen.getByText('No matching countries')).toBeVisible();
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(input).toHaveValue('');
  expect(posts).toEqual([]);
});

it('names skipped countries and only quotes the covered stops', async () => {
  const posts = setup({ ...account(), profiles: [], orders: [] });
  for (const value of ['FR', 'ES', 'IT', 'JP']) await addCountry(value);
  fireEvent.click(screen.getByText(/Find plans/));
  expect(await screen.findByText(/Partial coverage · 3 of 4/)).toBeVisible();
  expect(screen.getByText('Covered on your route: France, Spain, Italy')).toBeVisible();
  fireEvent.click(screen.getByText('Subscribe · USD 12.00'));
  expect(await screen.findByText('Pay USD 12.00 from wallet')).toBeVisible();
  expect(screen.getByText('Not covered: Japan')).toBeVisible();
  expect(posts.at(-1)?.body.countries).toEqual(['FR', 'ES', 'IT']);
  fireEvent.click(screen.getByLabelText('Remove Japan'));
  expect(screen.queryByText(/Partial coverage|Pay USD/)).toBeNull();
});

it('offers nearby destinations without switching the search until explicitly chosen', async () => {
  const data = {
    ...account(),
    countries: { ...countries, KR: 'South Korea' },
    profiles: [],
    orders: [],
  };
  const posts = setup(
    data,
    (body) => (String(body.countries) === 'KR' ? [{ ...plan, countries: ['KR'] }] : []),
    ['KR'],
  );
  await addCountry('JP');
  fireEvent.click(screen.getByText(/Find plans/));
  expect(await screen.findByText(/Japan is not covered by any matching plan/)).toBeVisible();
  expect(screen.queryByText(/^Subscribe/)).toBeNull();
  expect(screen.getByLabelText('Remove Japan')).toBeVisible();
  expect(posts).toHaveLength(1);
  fireEvent.click(screen.getByText('Search South Korea instead'));
  expect(await screen.findByText('Subscribe · USD 12.00')).toBeVisible();
  expect(screen.queryByLabelText('Remove Japan')).toBeNull();
  expect(posts.at(-1)?.body).toEqual({ countries: ['KR'], days: 14, voice: false });
});

it('includes total, unit costs, activation and roaming partners before sales are enabled', async () => {
  const posts = setup({ ...account(), sales: false, profiles: [], orders: [] });
  await addCountry('FR');
  fireEvent.click(screen.getByText('Find plans · 1 country'));
  expect(await screen.findByText('USD 12.00')).toBeVisible();
  expect(screen.getByText(/USD 0.80 per plan day · USD 2.40 per GB/)).toBeVisible();
  expect(screen.getByText(/Starts automatically on connection/)).toBeVisible();
  expect(screen.queryByText(/^Subscribe/)).toBeNull();
  expect(posts.map((p) => p.path)).toEqual(['plans']);
  fireEvent.click(screen.getByText('Plan details, coverage & networks'));
  expect(await screen.findByText('Paris Mobile')).toBeVisible();
  expect(screen.getByText('France · Your route')).toHaveTextContent('🇫🇷');
  expect(screen.getAllByText('Included in USD 12.00 total')).toHaveLength(5);
  expect(posts.at(-1)).toEqual({ path: 'coverage', body: { code: 'eu' } });
});

it('recovers an outdated result once and shows separate service allowances and verified prices', async () => {
  let attempts = 0;
  const posts = setup({ ...account(), profiles: [], orders: [] }, () => [
    {
      ...plan,
      price: attempts++ ? { currency: 'USD', amount: 2.3 } : null,
      allowances: [{ type: 'DATA', amount: 2_000_000_000, unit: 'BYTES' }],
    },
  ]);
  await addCountry('FR');
  fireEvent.click(screen.getByText(/Find plans/));
  expect(await screen.findByText('USD 2.30')).toBeVisible();
  expect(screen.getByText(/USD 1.15 per GB/)).toBeVisible();
  expect(screen.getByText('Cellular voice: not included')).toBeVisible();
  expect(screen.getByText('SMS: not included')).toBeVisible();
  expect(posts.map((p) => p.path)).toEqual(['plans', 'plans']);
  fireEvent.click(screen.getByText(/Refresh prices/));
  await screen.findByText('USD 2.30');
  expect(attempts).toBe(3);
});

it('does not present unverified prices or allow checkout when both attempts fail', async () => {
  const posts = setup({ ...account(), profiles: [], orders: [] }, () => [{ ...plan, price: null }]);
  await addCountry('FR');
  fireEvent.click(screen.getByText(/Find plans/));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not verify plan prices');
  expect(screen.queryByText(/^Subscribe/)).toBeNull();
  expect(posts).toHaveLength(2);
});

it('filters by SMS and voice and can return to all data plans without losing the route', async () => {
  const posts = setup({ ...account(), profiles: [], orders: [] }, (body) =>
    body.voice
      ? []
      : [{ ...plan, allowances: [plan.allowances[0], { type: 'SMS', unit: 'SMS', amount: 50 }] }],
  );
  await addCountry('FR');
  fireEvent.click(screen.getByLabelText('Include cellular voice minutes'));
  fireEvent.click(screen.getByLabelText('Include SMS texts'));
  fireEvent.click(screen.getByText(/Find plans/));
  fireEvent.click(await screen.findByText('Show all data plans'));
  expect(await screen.findByText('50 SMS')).toBeVisible();
  expect(posts.map((p) => p.body)).toEqual([
    { countries: ['FR'], days: 14, voice: true, sms: true },
    { countries: ['FR'], days: 14, voice: false },
  ]);
});

it('checks a five-country 14-day route and requires a priced confirmation to top up the existing line', async () => {
  const posts = setup(account());
  for (const value of route) await addCountry(value);
  fireEvent.click(screen.getByLabelText('Include cellular voice minutes'));
  expect(screen.getByText(/already lists all these countries/)).toBeVisible();
  fireEvent.click(screen.getByText('Find plans · 5 countries'));
  fireEvent.click(await screen.findByText('Subscribe · USD 12.00'));
  const pay = await screen.findByText('Pay USD 12.00 from wallet');
  expect(posts).toEqual([
    { path: 'plans', body: { countries: route, days: 14, voice: true } },
    {
      path: 'quote',
      body: { countries: route, days: 14, voice: true, profile: 'line', code: 'eu' },
    },
  ]);
  fireEvent.click(pay);
  await screen.findByText(/Plan purchased/);
  expect(posts.filter((p) => p.path === 'purchase')).toEqual([
    { path: 'purchase', body: { id: 'quote' } },
  ]);
});

it('shows carrier counters, checks roaming without a purchase and suspends/resumes', async () => {
  const posts = setup(account());
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  expect(await screen.findByText('1 GB used · 4 GB remaining')).toBeInTheDocument();
  expect(screen.getByText('45 min used · 15 min remaining')).toBeInTheDocument();
  const country = screen.getByLabelText('Check country');
  fireEvent.change(country, { target: { value: 'ES' } });
  expect(screen.getByText(/Covered by Europe 5 GB · Example Mobile/)).toBeVisible();
  fireEvent.change(country, { target: { value: 'JP' } });
  expect(screen.getByText(/No active or queued coverage/)).toBeVisible();
  expect(posts).toHaveLength(0);
  fireEvent.click(screen.getByText('Turn service off'));
  fireEvent.click(await screen.findByText('Turn service on'));
  await screen.findByText('Turn service off');
  expect(posts.filter((p) => p.path === 'service').map((p) => p.body.suspend)).toEqual([
    true,
    false,
  ]);
});

it('keeps install credentials out of storage and media readings separate from data usage', async () => {
  const posts = setup(account());
  fireEvent.click(await screen.findByText('Install eSIM'));
  await screen.findByText(/temporary-code/);
  expect(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).not.toContain(
    'temporary-code',
  );
  fireEvent.click(screen.getByText('Hide installation details'));
  expect(screen.queryByText(/temporary-code/)).toBeNull();
  fireEvent.click(screen.getByText('Audio & video usage'));
  fireEvent.change(screen.getByLabelText('Audio used (MB)'), { target: { value: '50' } });
  fireEvent.change(screen.getByLabelText('Video used (MB)'), { target: { value: '250' } });
  fireEvent.click(screen.getByText('Save device readings'));
  await waitFor(() =>
    expect(posts.at(-1)).toEqual({ path: 'media', body: { id: 'line', audio: 50, video: 250 } }),
  );
  expect(screen.getByText('1 GB used · 4 GB remaining')).toBeInTheDocument();
});

it('does not count expired or depleted data or offer demo purchases', async () => {
  const a = account(),
    p = a.profiles[0];
  p.snapshot!.bundles[0].ends = '2020-01-01';
  expect(currentBundles(p)).toHaveLength(0);
  expect(getLineCoverage(a, p)).toEqual([]);
  p.snapshot!.bundles = [{ state: 'depleted', code: 'eu', meters: [] }];
  expect(getRemainingData(p)).toBeUndefined();
  setup({ ...a, profiles: [], orders: [], sales: false, connected: false });
  await addCountry('ES');
  expect(screen.getByText('Find plans · 1 country')).toBeDisabled();
  expect(screen.queryByText(/^Subscribe/)).toBeNull();
});

it('reviews a test subscription with Stripe and wallet options before confirming', async () => {
  const data = { ...account(), test: true };
  const posts = setup(data, () => [
    {
      ...plan,
      test: true,
      allowances: [
        plan.allowances[0],
        { type: 'VOICE', amount: 60, unit: 'MINS', simulated: true },
        { type: 'SMS', amount: 100, unit: 'SMS', simulated: true },
      ],
    },
  ]);
  await addCountry('FR');
  fireEvent.click(screen.getByLabelText('Test cellular voice'));
  fireEvent.click(screen.getByLabelText('Test SMS'));
  fireEvent.click(screen.getByText(/Find plans/));
  fireEvent.click(await screen.findByText('Subscribe in test mode · USD 12.00'));
  expect(await screen.findByText('Pay USD 12.00 with Stripe · Test')).toBeEnabled();
  expect(screen.getByText('60 min voice (simulated)')).toBeVisible();
  expect(screen.getByText('100 SMS (simulated)')).toBeVisible();
  expect(posts.at(-1)?.body).toMatchObject({ test: true, voice: true, sms: true });
  fireEvent.click(screen.getByText('Pay USD 12.00 from test wallet'));
  expect(await screen.findByText(/Test subscription confirmed/)).toBeVisible();
  expect(posts.filter((p) => p.path === 'purchase')).toHaveLength(1);
});

it('verifies the Stripe return against an existing pending eSIM order before reporting success', async () => {
  const data = { ...account(), test: true };
  data.orders[0].status = 'checkout';
  data.orders[0].method = 'stripe';
  window.history.replaceState({}, '', '/account/esim?order=1');
  try {
    const posts = setup(data);
    expect(await screen.findByText(/Payment not confirmed/)).toBeVisible();
    expect(posts).toEqual([{ path: 'refresh', body: { id: '1', cancel: false } }]);
    expect(screen.queryByText(/Test subscription confirmed/)).toBeNull();
    expect(screen.getByText('Resume checkout')).toBeEnabled();
  } finally {
    window.history.replaceState({}, '', '/');
  }
});
