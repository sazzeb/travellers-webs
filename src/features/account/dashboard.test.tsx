import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Dashboard } from './dashboard';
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
vi.mock('@/app/account/actions', () => ({ updateName: vi.fn() }));

const account = { id: 'traveler-one', name: 'Jordan Lee', email: 'jordan@example.org' };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
  router.replace.mockClear();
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

it('keeps selected travel pace and interests for the current traveler', async () => {
  const { unmount } = render(<Dashboard account={account} section="preferences" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Slow' }));
  fireEvent.click(screen.getByRole('button', { name: 'Markets' }));
  unmount();
  render(<Dashboard account={account} section="preferences" />);
  expect(await screen.findByRole('button', { name: 'Slow' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('button', { name: 'Markets' })).toHaveAttribute('aria-pressed', 'true');
});

it('uses the signed-in identity and never presents the sample as a booking or a balance', async () => {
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
  expect(screen.getByText('$0.00 budget')).toBeVisible();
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

it('tracks wallet entries independently for each account', async () => {
  const { unmount } = render(<Dashboard account={account} section="wallet" />);
  fireEvent.change(await screen.findByLabelText('Amount (USD)'), { target: { value: '34.75' } });
  fireEvent.click(screen.getByText('Save entry'));
  expect(screen.getByRole('heading', { name: '$34.75' })).toBeVisible();
  expect(screen.getByText('$34.75 budget')).toBeVisible();
  unmount();
  render(<Dashboard account={{ ...account, id: 'traveler-two' }} section="overview" />);
  expect(await screen.findByText('$0.00 budget')).toBeVisible();
});
