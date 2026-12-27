import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Dashboard } from './dashboard';
import { updateTheme } from '@/app/account/actions';
import { plannerKey } from './planner-storage';
import { interestSteps } from './trip-steps';
import filters from './trip-filters.json';
import { readTrips, savedPrefix, savedTrip, setTripSaved } from './saved-trips';
import { singleStay } from './trip-archive';
import { filterKey } from '../design/guest-search';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/account',
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock('@/app/auth/actions', () => ({ signOut: vi.fn() }));
vi.mock('@/app/account/actions', () => ({ updateName: vi.fn(), updateTheme: vi.fn() }));

const account = { id: 'traveler-one', name: 'Jordan Lee', email: 'jordan@example.org' };
const emptyWallet = { mode: 'test', funded: 0, reserved: 0, balance: 0, orders: [] };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
  router.replace.mockClear();
});

it('saves a companion and sends an invitation only after the traveler confirms the trip', async () => {
  const trip = savedTrip({
    id: 'stay',
    destination: 'Houston',
    country: 'United States',
    latitude: 29.76,
    longitude: -95.37,
    accommodation: { name: 'Hotel Zaza' },
    itinerary: [
      { day: 1, date: '2099-01-01', stops: [] },
      { day: 2, date: '2099-01-02', stops: [] },
    ],
  });
  localStorage.setItem(savedPrefix(account.id) + trip.id, JSON.stringify(trip));
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (_, init) =>
      init?.method === 'POST'
        ? new Response(null, { status: 204 })
        : Response.json({ defaults: ['stay'], invitations: [] }),
    );
  const view = render(<Dashboard account={account} section="friends" />);
  fireEvent.click(await screen.findByRole('button', { name: '+ Add' }));
  const editor = within(screen.getByRole('dialog', { name: 'Add companion' }));
  fireEvent.change(editor.getByLabelText('Companion name'), { target: { value: '  Jamie  ' } });
  const email = editor.getByLabelText('Companion email');
  fireEvent.change(email, { target: { value: 'invalid' } });
  expect(email).toBeInvalid();
  fireEvent.change(email, { target: { value: 'jamie@example.org' } });
  fireEvent.click(editor.getByRole('button', { name: 'Add companion' }));
  expect(await screen.findByText('jamie@example.org')).toBeVisible();
  view.unmount();
  render(<Dashboard account={account} section="friends" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Invite to trip' }));
  expect(await screen.findByRole('combobox', { name: 'Trip' })).toHaveValue(trip.id);
  expect(api.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  expect(screen.getByLabelText('View accommodation name')).toBeChecked();
  fireEvent.click(screen.getByLabelText('Add activities'));
  expect(screen.getByLabelText('View itinerary and shared activities')).toBeChecked();
  expect(screen.getByLabelText('Manage funds · release reservations')).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(await screen.findByText('Invitation sent to jamie@example.org.')).toBeVisible();
  expect(api).toHaveBeenCalledWith(
    '/api/platform/api/v1/trips/invitations',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        name: 'Jamie',
        email: 'jamie@example.org',
        trip: 'stay',
        permissions: ['stay', 'activity', 'itinerary'],
        stay: 'Hotel Zaza',
        itinerary: trip.days,
        destination: 'Houston',
        start: '2099-01-01',
        end: '2099-01-02',
      }),
    }),
  );
});

it('rejects duplicate addresses and lets the traveler retry a failed invitation', async () => {
  const friend = { name: 'Jamie', email: 'jamie@example.org' };
  localStorage.setItem(plannerKey(account.id), JSON.stringify({ friends: [friend] }));
  const trip = savedTrip({
    id: 'kyoto',
    destination: 'Kyoto',
    country: 'Japan',
    latitude: 35,
    longitude: 135,
    accommodation: { name: 'Ryokan' },
    itinerary: [{ day: 1, date: '2099-02-01', stops: [] }],
  });
  localStorage.setItem(savedPrefix(account.id) + trip.id, JSON.stringify(trip));
  let attempts = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) =>
    init?.method === 'POST'
      ? new Response(null, { status: ++attempts === 1 ? 502 : 204 })
      : Response.json({ defaults: [], invitations: [] }),
  );
  render(<Dashboard account={account} section="friends" />);
  fireEvent.click(await screen.findByRole('button', { name: '+ Add' }));
  const editor = within(screen.getByRole('dialog', { name: 'Add companion' }));
  fireEvent.change(editor.getByLabelText('Companion name'), { target: { value: 'J' } });
  fireEvent.change(editor.getByLabelText('Companion email'), {
    target: { value: 'JAMIE@example.org' },
  });
  fireEvent.click(editor.getByRole('button', { name: 'Add companion' }));
  expect(editor.getByRole('alert')).toHaveTextContent(
    'A companion with this email already exists.',
  );
  fireEvent.click(editor.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Invite to trip' }));
  const send = await screen.findByRole('button', { name: 'Send invitation' });
  fireEvent.click(send);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not confirm delivery');
  fireEvent.click(send);
  expect(await screen.findByText('Invitation sent to jamie@example.org.')).toBeVisible();
  expect(attempts).toBe(2);
});

it('lets a traveler add an email to an existing name-only companion', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({ defaults: [], invitations: [] }),
  );
  localStorage.setItem(plannerKey(account.id), JSON.stringify({ friends: ['Taylor'] }));
  render(<Dashboard account={account} section="friends" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add email' }));
  expect(screen.getByLabelText('Companion name')).toHaveValue('Taylor');
  fireEvent.change(screen.getByLabelText('Companion email'), {
    target: { value: 'taylor@example.org' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Invite to trip' }));
  expect(await screen.findByText('Save an upcoming trip to invite Taylor.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Send invitation' })).toBeNull();
});

it('resumes a guest search with a single in-app navigation after sign-in', () => {
  const variables = { '61:5': 'DFW', departureISO: '2027-06-12' };
  const fields = { Accommodation: { 'Stay type': ['Hotel', 'Resort'] } };
  sessionStorage.setItem(
    'travelwise:pending-search',
    JSON.stringify({ created: Date.now(), variables, fields }),
  );
  const verified = { ...account, scope: 'verified' };
  const view = render(<Dashboard account={verified} section="overview" />);
  expect(router.replace).toHaveBeenCalledWith('/account/trips?tab=search');
  expect(JSON.parse(sessionStorage.getItem(filterKey)!)).toMatchObject({
    scope: verified.scope,
    resume: true,
    variables,
    fields,
  });
  view.unmount();
  render(<Dashboard account={verified} section="overview" />);
  expect(router.replace).toHaveBeenCalledTimes(1);
});

it('opens the original trip sections and searches saved stays', async () => {
  render(<Dashboard account={account} section="trips" />);
  const search = await screen.findByRole('searchbox');
  expect(screen.getByRole('button', { name: 'Current trips' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  fireEvent.change(search, { target: { value: 'Kyoto' } });
  fireEvent.submit(screen.getByRole('search'));
  expect(screen.getByText('No matching saved trips.')).toBeVisible();
});

it('only changes themes from Display preferences and rolls back failed saves', async () => {
  localStorage.setItem(plannerKey(account.id), JSON.stringify({ dark: true }));
  const view = render(<Dashboard account={{ ...account, dark: false }} section="preferences" />);
  const toggle = await screen.findByRole('switch', { name: 'Dark theme' });
  const header = screen.getByRole('banner');
  expect(within(header).queryByRole('button', { name: /theme|appearance/i })).toBeNull();
  expect(header).toHaveAttribute('data-theme', 'light');
  vi.mocked(updateTheme).mockResolvedValueOnce({ error: 'Could not save theme.' });
  fireEvent.click(toggle);
  expect(updateTheme).toHaveBeenCalledWith(account.id, true);
  expect(await screen.findByText('Could not save theme.')).toBeVisible();
  await waitFor(() => expect(toggle).toBeEnabled());
  expect(toggle).not.toBeChecked();
  expect(header).toHaveAttribute('data-theme', 'light');
  view.rerender(<Dashboard account={{ ...account, dark: true }} section="overview" />);
  expect(header).toHaveAttribute('data-theme', 'dark');
  expect(screen.queryByRole('switch', { name: 'Dark theme' })).toBeNull();
});

it('lists only the four existing trip basics with their corresponding filters and custom inputs', async () => {
  localStorage.setItem(
    plannerKey(account.id),
    JSON.stringify({ preferences: { Accommodations: 'Near the station' } }),
  );
  render(<Dashboard account={account} section="preferences" />);
  const basics = (await screen.findByRole('heading', { name: 'Trip basics' })).closest('section')!;
  const mapping = {
    Accommodations: 'Accommodation',
    'Travel party': 'Travel party',
    Activities: 'Activities',
    'Getting around': 'Transportation',
  };
  expect([...basics.querySelectorAll('summary strong')].map((node) => node.textContent)).toEqual(
    Object.keys(mapping),
  );
  for (const [title, name] of Object.entries(mapping)) {
    fireEvent.click(within(basics).getByText(title, { selector: 'summary strong' }));
    for (const { label, choices } of filters.find((step) => step.name === name)!.fields) {
      const input = within(basics).getByLabelText(title + ' – ' + label + ': other choice');
      const group = within(input.closest('fieldset')!);
      expect(group.getByText('Add')).toBeVisible();
      for (const choice of choices) expect(group.getByText(choice)).toBeVisible();
    }
  }
  expect(within(basics).getByText('Near the station')).toBeVisible();
});

it('saves custom trip basics, validates activity times and clears family fields for solo trips', async () => {
  const view = render(<Dashboard account={account} section="preferences" />);
  const open = async (title: string) => {
    const summary = await screen.findByText(title, { selector: 'summary strong' });
    fireEvent.click(summary);
    return within(summary.closest('details')!);
  };
  const stays = await open('Accommodations');
  fireEvent.click(stays.getByText('Hotel'));
  const input = stays.getByLabelText('Accommodations – Stay type: other choice');
  fireEvent.change(input, { target: { value: 'Houseboat' } });
  fireEvent.submit(input.closest('form')!);
  const party = await open('Travel party');
  const children = party.getByLabelText('Travel party – Children: other choice');
  expect(children).toBeDisabled();
  fireEvent.click(party.getByText('Family'));
  expect(children).toBeEnabled();
  fireEvent.click(within(children.closest('fieldset')!).getByText('2'));
  fireEvent.click(party.getByText('Solo'));
  expect(children).toBeDisabled();
  const activities = await open('Activities');
  fireEvent.click(activities.getByText('09:00'));
  fireEvent.click(activities.getByText('21:00'));
  const start = activities.getByLabelText('Activities – Earliest start: other choice');
  fireEvent.change(start, { target: { value: '22:30' } });
  fireEvent.submit(start.closest('form')!);
  expect(activities.getByRole('alert')).toHaveTextContent(
    'Latest start cannot be before earliest start',
  );
  expect(JSON.parse(localStorage.getItem(plannerKey(account.id))!).tripBasics).toEqual({
    Accommodation: { 'Stay type': ['Hotel', 'Houseboat'] },
    'Travel party': { 'Party type': ['Solo'], Adults: ['1'], Rooms: ['1'] },
    Activities: { 'Earliest start': ['09:00'], 'Latest start': ['21:00'] },
  });
  view.unmount();
  render(<Dashboard account={account} section="preferences" />);
  const restored = await open('Accommodations');
  expect(restored.getByText('Hotel')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(restored.getByLabelText('Remove Houseboat'));
  expect(restored.queryByLabelText('Remove Houseboat')).toBeNull();
});

it('offers the trip filter categories and a custom input for every interest group', async () => {
  render(<Dashboard account={account} section="preferences" />);
  await screen.findByRole('heading', { name: 'Interests' });
  expect(screen.queryByText('Your travel pace')).toBeNull();
  expect(interestSteps).toHaveLength(12);
  for (const { name, fields } of interestSteps) {
    const summary = screen.getByText(name, { selector: 'summary strong' });
    fireEvent.click(summary);
    const category = within(summary.closest('details')!);
    for (const { label, choices } of fields) {
      const input = category.getByLabelText(name + ' – ' + label + ': other choice');
      const group = within(input.closest('fieldset')!);
      expect(group.getByRole('button', { name: 'Add' })).toBeDisabled();
      for (const choice of choices) expect(group.getByText(choice)).toBeVisible();
    }
    fireEvent.click(summary);
  }
});

it('saves grouped choices per traveler, rejects duplicates and lets users remove custom choices', async () => {
  const { unmount } = render(<Dashboard account={account} section="preferences" />);
  const shopping = async () => {
    const summary = await screen.findByText('Shopping', { selector: 'summary strong' });
    fireEvent.click(summary);
    return within(summary.closest('details')!);
  };
  const category = await shopping();
  fireEvent.click(category.getByText('Local markets'));
  fireEvent.click(category.getByText('Under $25'));
  fireEvent.click(category.getByText('Under $50'));
  expect(category.getByText('Under $25')).toHaveAttribute('aria-pressed', 'false');
  const input = category.getByLabelText('Shopping – Store or market: other choice');
  const add = within(input.closest('form')!).getByRole('button', { name: 'Add' });
  for (const value of ['  Record  shops ', 'Tea | spices']) {
    fireEvent.change(input, { target: { value } });
    fireEvent.click(add);
    expect(input).toHaveValue('');
  }
  fireEvent.change(input, { target: { value: 'record shops' } });
  expect(add).toBeDisabled();
  expect(screen.getByText('4 selections')).toBeVisible();
  unmount();
  const restored = render(<Dashboard account={account} section="preferences" />);
  const saved = await shopping();
  expect(saved.getByText('Local markets')).toHaveAttribute('aria-pressed', 'true');
  expect(saved.getByText('Under $50')).toHaveAttribute('aria-pressed', 'true');
  expect(saved.getByLabelText('Remove Tea | spices')).toBeVisible();
  fireEvent.click(saved.getByLabelText('Remove Record shops'));
  expect(screen.getByText('3 selections')).toBeVisible();
  restored.unmount();
  render(<Dashboard account={{ ...account, id: 'another-traveler' }} section="preferences" />);
  const other = await shopping();
  expect(other.getByText('Local markets')).toHaveAttribute('aria-pressed', 'false');
  expect(other.queryByLabelText('Remove Tea | spices')).toBeNull();
});

it('uses the signed-in identity and never presents the sample as a booking or a balance', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(emptyWallet));
  render(<Dashboard account={account} section="overview" />);
  expect(await screen.findByText('Trip inspiration')).toBeVisible();
  expect(screen.getByText('Welcome back, Jordan')).toBeVisible();
  expect(
    within(screen.getByRole('banner')).getByRole('link', { name: 'Search Trip' }),
  ).toHaveAttribute('href', '/account/trips?tab=search');
  expect(screen.getByText('Sample itinerary')).toBeVisible();
  expect(screen.queryByText(/journal/i)).toBeNull();
  expect(screen.getByRole('link', { name: 'Help & support' })).toHaveAttribute(
    'href',
    '/account/help',
  );
  expect(await screen.findByText('$0.00 budget')).toBeVisible();
  const profile = screen.getByRole('button', { name: 'Account for Jordan Lee' });
  fireEvent.click(profile);
  expect(within(screen.getByRole('banner')).getByText('Sign out')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Sign-in & devices' })).toHaveAttribute(
    'href',
    '/account/security',
  );
  expect(screen.getByRole('link', { name: 'Updates' })).toHaveAttribute(
    'href',
    '/account/notifications',
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(profile).toHaveAttribute('aria-expanded', 'false');
});

it('keeps section links available when the workspace rail is collapsed', async () => {
  render(<Dashboard account={account} section="overview" />);
  await screen.findByText('Sample itinerary');
  const rail = within(screen.getByRole('navigation', { name: 'Workspace' }));
  fireEvent.click(screen.getByRole('button', { name: 'Collapse workspace' }));
  expect(screen.getByRole('button', { name: 'Expand workspace' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(rail.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  expect(rail.getByRole('link', { name: 'Your trips' })).toHaveAttribute('href', '/account/trips');
  expect(rail.getByRole('link', { name: 'Wallets' })).toHaveAttribute('href', '/account/wallet');
  expect(rail.getByRole('link', { name: 'Friends' })).toHaveAttribute('href', '/account/friends');
  expect(screen.getByRole('button', { name: 'Show navigation labels' })).toHaveAttribute(
    'aria-controls',
    'workspace-drawer',
  );
  expect(screen.getByRole('link', { name: 'Open Lisbon guide' })).toHaveAttribute(
    'href',
    '/destinations/lisbon',
  );
  expect(screen.getByRole('link', { name: 'Back to top' })).toHaveAttribute('href', '#top');
});

it('renders only the current traveler’s saved trip, without retaining booking secrets', async () => {
  const trip = savedTrip({
    id: 'r1',
    destination: 'Lisbon',
    country: 'Portugal',
    latitude: 38,
    longitude: -9,
    accommodation: { name: 'My stay', booking_url: 'https://example.org/private' },
    itinerary: [
      { day: 1, date: '2099-01-01', stops: [{ label: 'Alfama', start: '09:00', end: '10:00' }] },
    ],
  });
  expect(JSON.stringify(trip)).not.toContain('private');
  localStorage.setItem(savedPrefix(account.id) + trip.id, JSON.stringify(trip));
  expect(readTrips('traveler-two')).toEqual([]);
  render(<Dashboard account={account} section="overview" />);
  expect(await screen.findByText('Alfama')).toBeVisible();
  const hero = within(screen.getByRole('region', { name: 'Featured trip' }));
  expect(hero.getByRole('heading', { name: 'Lisbon' })).toBeVisible();
  expect(screen.queryByText('Barcelona')).not.toBeInTheDocument();
});

it('previews the full arrival day on Overview and follows the destination clock without reloading', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-29T15:00:00Z'));
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(emptyWallet));
  const stay = {
    id: 'houston',
    destination: 'Houston',
    country: 'US',
    latitude: 29.76,
    longitude: -95.37,
    accommodation: { name: 'Hotel ZaZa' },
    costs: { currency: 'USD' },
    fit: {
      missing_stay_fields: [],
      matched_interests: [],
      unmatched_interests: [],
      scheduled_stops: 1,
      lodging_quote_matched: false,
    },
    itinerary: [
      {
        day: 1,
        date: '2027-01-01',
        stops: [],
        arrival_suggestion: { label: 'Heights Theatre', start: '17:48', end: '18:28' },
        meal_suggestions: [{ label: 'Dinner', start: '19:02', end: '20:02' }],
        activity_ideas: [
          { label: 'Music', start: '21:00', end: '22:00' },
          { label: 'Park', start: '18:35', end: '18:55' },
        ],
      },
      { day: 2, date: '2027-01-02', stops: [{ label: 'Museum', start: '10:00', end: '11:00' }] },
    ],
  };
  setTripSaved(account.id, savedTrip(stay), true, singleStay(stay));
  localStorage.setItem(plannerKey(account.id), JSON.stringify({ compact: true }));
  render(<Dashboard account={account} section="overview" />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText('Trip itinerary')).toBeVisible();
  expect(screen.getByText('Day 1 · Fri, Jan 1')).toBeVisible();
  expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/account/trips');
  expect(screen.getAllByRole('heading', { level: 4 }).map((node) => node.textContent)).toEqual([
    'Heights Theatre',
    'Park',
    'Dinner',
    'Music',
  ]);
  expect(screen.queryByRole('button', { name: 'View Heights Theatre' })).toBeNull();
  expect(screen.queryByText('Museum')).toBeNull();
  function sync(time: string) {
    vi.setSystemTime(new Date(time + '-06:00'));
    fireEvent(document, new Event('visibilitychange'));
  }
  sync('2027-01-01T18:28:59');
  expect(screen.getByText('Today’s itinerary')).toBeVisible();
  expect(screen.getByText('Heights Theatre')).toBeVisible();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.queryByText('Heights Theatre')).toBeNull();
  expect(screen.getByText('Dinner')).toBeVisible();
  sync('2027-01-02T00:00:59');
  expect(screen.getByText('No more events for this day.')).toBeVisible();
  expect(screen.getByText('Day 1 of 2')).toBeVisible();
  expect(screen.queryByText('Museum')).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.getByText('Day 2 · Sat, Jan 2')).toBeVisible();
  expect(screen.getByText('Day 2 of 2')).toBeVisible();
  expect(screen.getByText('Museum')).toBeVisible();
});

it('shows the saved photo gallery and refreshes active events without reloading', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-01T18:28:59-06:00'));
  const stay = {
    id: 'houston',
    destination: 'Houston',
    country: 'US',
    latitude: 29.76,
    longitude: -95.37,
    accommodation: { name: 'Hotel ZaZa', photos: ['/images/stay.jpg', '/images/cabin.jpg'] },
    itinerary: [
      {
        day: 1,
        date: '2027-01-01',
        stops: [],
        arrival_suggestion: {
          place: { name: 'Heights Theatre' },
          start: '17:48',
          end: '18:28',
        },
      },
      { day: 2, date: '2027-01-02', stops: [{ label: 'Museum', start: '10:00', end: '11:00' }] },
    ],
    costs: { currency: 'USD' },
    fit: {
      missing_stay_fields: [],
      matched_interests: [],
      unmatched_interests: [],
      scheduled_stops: 1,
      lodging_quote_matched: false,
    },
  };
  setTripSaved(account.id, savedTrip(stay), true, singleStay(stay, undefined, true));
  render(<Dashboard account={account} section="trips" />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText('All 2 photos')).toBeVisible();
  expect(screen.getByText('Day 1 · Fri, Jan 1')).toBeVisible();
  expect(screen.getByText('Heights Theatre')).toBeVisible();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.queryByText('Heights Theatre')).toBeNull();
  expect(screen.queryByText('Museum')).toBeNull();
  vi.setSystemTime(new Date('2027-01-02T00:00:59-06:00'));
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.queryByText('Museum')).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.getByText('Day 2 · Sat, Jan 2')).toBeVisible();
  expect(screen.getByText('Museum')).toBeVisible();
  expect(screen.getByText('ACTIVITY · 60 min')).toBeVisible();
  expect(screen.getByText('10:00')).toBeVisible();
  expect(screen.getByText('Until 11:00')).toBeVisible();
  const venue = screen.getByRole('button', { name: 'Venue and booking details' });
  venue.scrollIntoView = vi.fn();
  fireEvent.click(screen.getByRole('button', { name: 'View details' }));
  expect(venue).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Travel & schedule' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit time' }));
  const editor = within(screen.getByRole('dialog', { name: 'Edit stop' }));
  fireEvent.change(editor.getByLabelText('Start'), { target: { value: '10:15' } });
  fireEvent.click(editor.getByRole('button', { name: 'Save stop' }));
  expect(screen.getByText('ACTIVITY · 45 min')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Reset plan' }));
  expect(screen.getByText('ACTIVITY · 60 min')).toBeVisible();
  vi.setSystemTime(new Date('2027-01-03T00:00:59-06:00'));
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.getByText('Day 2 · Sat, Jan 2')).toBeVisible();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.queryByText('Day 2 · Sat, Jan 2')).toBeNull();
  expect(screen.getByRole('link', { name: 'Past trips' })).toHaveAttribute(
    'href',
    '/account/trips?tab=past',
  );
  expect(readTrips(account.id)).toHaveLength(1);
});

it('preserves existing expenses without showing a manual spending form', async () => {
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () =>
      Response.json({ ...emptyWallet, funded: 10000, reserved: 1000, balance: 8000 }),
    );
  localStorage.setItem(
    'travelwise:planner:' + account.id,
    JSON.stringify({ budget: 99999, spent: 3475 }),
  );
  const { unmount } = render(<Dashboard account={account} section="wallet" />);
  expect(await screen.findByText('$100.00 budget')).toBeVisible();
  expect(screen.getByText('$10.00 reserved')).toBeVisible();
  expect(screen.queryByText('Increase planned budget')).toBeNull();
  expect(screen.queryByText(/manual spending/i)).toBeNull();
  expect(screen.queryByText('Save entry')).toBeNull();
  expect(screen.getByRole('button', { name: 'Add a budget' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '$45.25' })).toBeVisible();
  expect(screen.getByText('$44.75 spent')).toBeVisible();
  expect(screen.getByText('$100.00 budget')).toBeVisible();
  unmount();
  api.mockImplementation(async () => Response.json(emptyWallet));
  render(<Dashboard account={{ ...account, id: 'traveler-two' }} section="overview" />);
  expect(await screen.findByText('$0.00 budget')).toBeVisible();
});

it('only marks Stripe methods verified for captured, unreversed sandbox deposits', async () => {
  const deposit = {
    kind: 'fund',
    amount: 1000,
    items: [],
    status: 'confirmed',
    method: 'stripe',
    created: '2026-12-25',
  };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      ...emptyWallet,
      funded: 1000,
      balance: 1000,
      orders: [
        { ...deposit, id: '1', reference: 'Card', status: 'processing' },
        { ...deposit, id: '2', reference: 'Apple Pay' },
        { ...deposit, id: '3', reference: 'Google Pay', reversed_cents: 1000 },
      ],
    }),
  );
  render(<Dashboard account={account} section="wallet" />);
  fireEvent.click(await screen.findByText('Stripe sandbox checks'));
  expect(screen.getByText('Card · Not verified')).toBeVisible();
  expect(screen.getByText('Apple Pay · Verified')).toBeVisible();
  expect(screen.getByText('Google Pay · Not verified')).toBeVisible();
});

it('keeps processing deposits in the holding cart until the server credits them', async () => {
  const deposit = {
    id: 'dep',
    kind: 'fund',
    amount: 3475,
    items: [],
    status: 'processing',
    created: '2026-12-25',
  };
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json({ ...emptyWallet, orders: [deposit] }));
  render(<Dashboard account={account} section="wallet" />);
  const cart = within(await screen.findByRole('region', { name: 'Holding cart' }));
  expect(cart.getByText('$34.75 pending')).toBeVisible();
  expect(cart.queryByText('Continue payment')).toBeNull();
  expect(screen.getByText('$0.00 budget')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Hide balance' }));
  expect(screen.queryByText(/34\.75/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Show balance' }));
  api.mockImplementation(async () =>
    Response.json({
      ...emptyWallet,
      funded: 3475,
      balance: 3475,
      orders: [{ ...deposit, status: 'confirmed' }],
    }),
  );
  fireEvent(window, new Event('focus'));
  expect(await screen.findByText('$34.75 budget')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Holding cart' })).toBeNull();
});
