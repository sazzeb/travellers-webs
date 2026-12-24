import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Dashboard } from './dashboard';
import { readTrips, savedPrefix, savedTrip } from './saved-trips';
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
      { day: 1, date: '2027-01-01', stops: [{ label: 'Alfama', start: '09:00', end: '10:00' }] },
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
