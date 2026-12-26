import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Dashboard } from './dashboard';
import { currentSearch, saveSearch } from '../recommendations/search-result';
import { readTrips, savedPrefix, savedTrip, setTripSaved } from './saved-trips';
import { singleStay } from './trip-archive';
import { plannerKey } from './planner-storage';
import { clearHistory, historyEntry, readHistory, recordSearch } from './trip-history';

vi.mock('next/dynamic', () => ({ default: () => () => <div>Map</div> }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/account/trips',
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock('@/app/auth/actions', () => ({ signOut: vi.fn() }));
vi.mock('@/app/account/actions', () => ({ updateName: vi.fn() }));

const account = { id: 'traveler', scope: 'session', name: 'Traveler', email: 'test@example.org' };
const stay = {
  id: 'houston',
  destination: 'Houston, TX',
  country: 'US',
  latitude: 29.76,
  longitude: -95.37,
  accommodation: {
    name: 'Hotel ZaZa - Memorial City',
    address: 'Example address',
    booking_url: 'https://example.org/private-token',
  },
  itinerary: [
    { day: 1, date: '2027-03-02', stops: [{ label: 'Museum' }] },
    { day: 2, date: '2027-03-03', stops: [{ label: 'Park' }] },
  ],
  costs: { currency: 'USD' },
  fit: {
    missing_stay_fields: [],
    matched_interests: [],
    unmatched_interests: [],
    scheduled_stops: 2,
    lodging_quote_matched: false,
  },
};
const other = {
  ...stay,
  id: 'paris',
  destination: 'Paris/1st arrondissement',
  country: 'FR',
  accommodation: { name: 'Hôtel Ritz' },
};
const builder = { exact_matches_only: true as const };
const result = { builder, recommendations: [stay, other] };
const houston = 'Houston (USA) → Hotel ZaZa - Memorial City';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  history.replaceState({}, '', '/');
});

async function loadExplorer() {
  const frame = (await screen.findByTitle(/TravelWise Explorer/)) as HTMLIFrameElement;
  const doc = frame.contentDocument!;
  doc.open();
  doc.write('<body class="web"></body>');
  doc.close();
  fireEvent.load(frame);
  return doc;
}

it('reopens the full search or just the saved stay in the same Explorer, independently of the current tab result', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const id = saveSearch(result, account.scope);
  history.replaceState({}, '', '/account/trips?tab=searches&result=' + id);
  const dashboard = () => <Dashboard section="trips" account={account} />;
  const view = render(dashboard());
  const doc = await loadExplorer();
  const navigation = screen.getByRole('navigation', {
    name: 'Recommendation sections',
  }).textContent;
  expect(readHistory(account.id)).toHaveLength(1);
  expect(readTrips(account.id)).toHaveLength(0);
  expect(JSON.stringify(readHistory(account.id))).not.toContain('private-token');
  fireEvent.click(within(doc.body).getAllByRole('button', { name: 'Save stay' })[0]);
  expect(readTrips(account.id)).toHaveLength(1);

  // Mirror Next's useSearchParams refresh after pushState.
  function navigate(name: string | RegExp) {
    fireEvent.click(screen.getByRole('button', { name }));
    view.rerender(dashboard());
  }
  const tabs = screen.getByRole('button', { name: 'Search new trips' }).parentElement!;
  expect(Array.from(tabs.children, (tab) => tab.textContent)).toEqual([
    'Search new trips',
    'Current searches',
    'Search chat',
    'Current trips',
    'Saved',
    'Plan & booking',
    'Past trips',
  ]);
  navigate('Saved');
  const newer = saveSearch({ builder, recommendations: [] }, account.scope);
  expect(JSON.stringify(localStorage)).not.toContain('private-token');
  navigate(/Houston \(USA\) → Hotel ZaZa/);
  const saved = await loadExplorer();
  expect(saved.querySelector('#stay-name')).toHaveTextContent(stay.accommodation.name);
  expect(saved.querySelector('#gallery')).not.toBeNull();
  expect(saved.querySelector('#xatlas')).not.toBeNull();
  expect(saved.querySelector('#xother, a[href="#xother"]')).toBeNull();
  expect(saved.body).not.toHaveTextContent('Hôtel Ritz');
  expect(screen.getByRole('navigation', { name: 'Recommendation sections' })).not.toHaveTextContent(
    'destinations',
  );
  fireEvent.click(saved.querySelectorAll('#days button')[1]);
  expect(saved.querySelector('#dayTitle')).toHaveTextContent('Day 2');
  expect(saved.querySelector('#timeline')).toHaveTextContent('Park');
  navigate('Expand recommendation');
  navigate('Back to Saved');
  expect(location.search).toBe('?tab=saved');
  expect(screen.getByText(houston)).toBeVisible();
  navigate('Search chat');
  await vi.waitFor(() =>
    expect(readHistory(account.id).some((item) => item.id === newer)).toBe(true),
  );
  navigate(/Houston \(USA\) → Hotel ZaZa/);
  const chat = await loadExplorer();
  expect(screen.getByRole('navigation', { name: 'Recommendation sections' }).textContent).toBe(
    navigation,
  );
  expect(chat.querySelectorAll('#xother .xcard')).toHaveLength(2);
  fireEvent.change(chat.querySelector('#dest')!, { target: { value: '1' } });
  expect(chat.querySelector('#stay-name')).toHaveTextContent('Hôtel Ritz');
  fireEvent.click(within(chat.body).getAllByRole('button', { name: 'Save stay' })[0]);
  navigate('Back to Search chat');
  expect(location.search).toBe('?tab=chat');
  expect(screen.getByText(houston)).toBeVisible();
  navigate('Saved');
  expect(screen.getByText('Paris (FRA) → Hôtel Ritz')).toBeVisible();
  expect(screen.getByText(houston)).toBeVisible();
  navigate(/Paris \(FRA\)/);
  const paris = await loadExplorer();
  expect(paris.querySelector('#stay-name')).toHaveTextContent('Hôtel Ritz');
  expect(paris.body).not.toHaveTextContent(stay.accommodation.name);
  fireEvent.click(within(paris.body).getAllByRole('button', { name: 'Unsave stay' })[0]);
  expect(currentSearch(account.scope)?.id).toBe(newer);
  expect(readHistory(account.id).map((item) => item.id)).toEqual([newer, id]);
  expect(screen.queryByText('Paris (FRA) → Hôtel Ritz')).toBeNull();
  expect(screen.getByText(houston)).toBeVisible();
  expect(readHistory(account.id).find((item) => item.id === id)?.stays).toHaveLength(2);
});

it('lists only completed trips, reopens expired activities and returns to Past trips', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const past = {
    ...stay,
    itinerary: stay.itinerary.map((day) => ({ ...day, date: day.date.replace('2027', '2020') })),
  };
  setTripSaved(account.id, savedTrip(past), true, singleStay(past));
  localStorage.setItem(plannerKey(account.id), JSON.stringify({ featured: past.id }));
  const older = {
    ...savedTrip(past),
    id: 'older',
    name: 'Older stay',
    days: [{ date: '2019-01-01', stops: [] }],
  };
  localStorage.setItem(savedPrefix(account.id) + older.id, JSON.stringify(older));
  setTripSaved(
    account.id,
    savedTrip({ ...other, itinerary: [{ day: 1, date: '2099-01-01' }] }),
    true,
  );
  history.replaceState({}, '', '/account/trips');
  const dashboard = () => <Dashboard section="trips" account={account} />;
  const view = render(dashboard());
  function navigate(name: string | RegExp) {
    fireEvent.click(screen.getByRole('button', { name }));
    view.rerender(dashboard());
  }
  await screen.findByText('Active trips events');
  expect(screen.getByRole('region', { name: 'Hôtel Ritz' })).toBeVisible();
  expect(screen.queryByLabelText('Featured trip')).toBeNull();
  navigate('Past trips');
  expect(location.search).toBe('?tab=past');
  expect(screen.getByText('2020-03-02 – 2020-03-03')).toBeVisible();
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(houston);
  expect(screen.queryByText(/Hôtel Ritz/)).toBeNull();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Museum' } });
  fireEvent.submit(screen.getByRole('search'));
  expect(screen.queryByText(/Older stay/)).toBeNull();
  navigate(/Houston \(USA\) → Hotel ZaZa/);
  const doc = await loadExplorer();
  expect(doc.querySelector('#stay-name')).toHaveTextContent(stay.accommodation.name);
  expect(doc.querySelector('#timeline')).toHaveTextContent('Museum');
  fireEvent.click(doc.querySelectorAll('#days button')[1]);
  expect(doc.querySelector('#timeline')).toHaveTextContent('Park');
  navigate('Back to Past trips');
  expect(screen.getByText(houston)).toBeVisible();
  navigate('Saved');
  expect(screen.getByText(houston)).toBeVisible();
  expect(screen.getByText(/Hôtel Ritz/)).toBeVisible();
});

it('opens a summary-only saved stay in the same viewer without inventing coordinates', async () => {
  const trip = savedTrip(stay);
  localStorage.setItem(savedPrefix(account.id) + trip.id, JSON.stringify(trip));
  history.replaceState({}, '', '/account/trips?tab=saved&entry=houston');
  render(<Dashboard section="trips" account={account} />);
  const legacy = await loadExplorer();
  expect(legacy.querySelector('#stay-name')).toHaveTextContent(stay.accommodation.name);
  expect(legacy.querySelector('#timeline')).toHaveTextContent('Museum');
  expect(legacy.querySelector('#xother')).toBeNull();
  expect(legacy.querySelector('#xatlas')).toHaveTextContent('No coordinates available.');
});

it('reads a stored stay on opening Saved even when the dashboard missed the change', async () => {
  history.replaceState({}, '', '/account/trips');
  const dashboard = () => <Dashboard section="trips" account={account} />;
  const view = render(dashboard());
  const tab = await screen.findByRole('button', { name: 'Saved' });
  const trip = savedTrip({ ...stay, id: 'wv:db2e3ffc9f635e60006c' });
  const key = savedPrefix(account.id) + trip.id;
  // A same-window localStorage write does not emit a native storage event.
  localStorage.setItem(key, JSON.stringify(trip));
  fireEvent.click(tab);
  view.rerender(dashboard());
  expect(screen.getByText(houston)).toBeVisible();
  localStorage.removeItem(key);
  fireEvent(window, new StorageEvent('storage', { key }));
  expect(screen.queryByText(houston)).toBeNull();
});

it('imports a current tab search into Search chat without requiring another search', async () => {
  const id = saveSearch(result, account.scope);
  history.replaceState({}, '', '/account/trips?tab=chat');
  const view = render(<Dashboard section="trips" account={account} />);
  expect(await screen.findByText(houston)).toBeVisible();
  await vi.waitFor(() => expect(readHistory(account.id)[0]?.id).toBe(id));
  view.unmount();
  sessionStorage.clear();
  render(<Dashboard section="trips" account={account} />);
  expect(await screen.findByText(houston)).toBeVisible();
});

it('keeps repeated searches, alternatives and empty results by account, without duplicating a refresh', () => {
  const first = historyEntry('a', result);
  recordSearch('one', { ...first, created: 1 });
  recordSearch('one', { ...first, id: 'b', created: 2 });
  recordSearch('one', historyEntry('a', { builder, recommendations: [], alternatives: [other] }));
  recordSearch(
    'one',
    historyEntry('c', {
      builder: { ...builder, countries: ['US'] },
      recommendations: [],
      no_match_reason: 'No results',
    }),
  );
  recordSearch('two', first);
  sessionStorage.clear();
  expect(readHistory('one').map((item) => item.id)).toEqual(['c', 'b', 'a']);
  expect(readHistory('one')[0]).toMatchObject({ destination: 'USA', reason: 'No results' });
  expect(readHistory('one')[2].stays[0].id).toBe('paris');
  clearHistory('one');
  expect(readHistory('one')).toEqual([]);
  expect(readHistory('two')).toHaveLength(1);
});
