import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ActivityReminders } from './activity-reminders';
import { savedTrip, setTripSaved } from './saved-trips';
import { singleStay } from './trip-archive';
import { reminderPlan } from './reminder-api';

const account = { id: 'traveler', email: 'traveler@example.org', name: 'Traveler' };
const stay = {
  id: 'houston',
  destination: 'Houston',
  country: 'US',
  latitude: 29.76,
  longitude: -95.37,
  accommodation: { name: 'Hotel ZaZa', booking_url: 'https://example.org/secret' },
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
      date: '2031-01-02',
      stops: [
        {
          label: 'Museum',
          start: '11:25',
          end: '12:00',
          place: { address: '1515 Sul Ross', lat: 29.7, lon: -95.3 },
          activity_lookup: 'private',
        },
      ],
      arrival_suggestion: { place: { name: 'Heights Theatre' }, start: '17:48', end: '18:28' },
      meal_suggestions: [
        { label: 'Dinner', place: { name: 'Cafe' }, start: '19:02', end: '20:02' },
      ],
      activity_ideas: [{ place: { name: 'Park' } }],
    },
  ],
};
const trip = savedTrip(stay);
const status = { available: { email: true, sms: true }, last4: null, trips: [] };
afterEach(() => vi.unstubAllGlobals());

it('uses the destination zone and includes scheduled and optional visits without private booking data', () => {
  const plan = reminderPlan(stay, { email: true, sms: false });
  expect(plan.zone).toBe('America/Chicago');
  expect(plan.events).toHaveLength(4);
  expect(plan.events[0]).toMatchObject({
    start: '11:25',
    end: '12:00',
    address: '1515 Sul Ross, Houston, US',
    lat: 29.7,
    lon: -95.3,
  });
  expect(plan.events[3].start).toBeNull();
  expect(JSON.stringify(plan)).not.toMatch(/secret|private|traveler@example/);
});

it('requires SMS verification, schedules the saved stay and lets the traveler cancel', async () => {
  setTripSaved(account.id, trip, true, singleStay(stay, undefined, true));
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(status))
    .mockResolvedValueOnce(Response.json({ challenge: 'challenge' }))
    .mockResolvedValueOnce(Response.json({ ...status, last4: '0101' }))
    .mockResolvedValueOnce(
      Response.json({
        ...status,
        last4: '0101',
        trips: [
          {
            trip_id: 'houston',
            title: 'Houston',
            next_at: '2031-01-02T06:15:00Z',
            email: true,
            sms: true,
          },
        ],
      }),
    )
    .mockResolvedValueOnce(Response.json({ ...status, last4: '0101' }));
  vi.stubGlobal('fetch', api);
  render(<ActivityReminders account={account} trip={trip} trips={[trip]} />);
  const click = async (name: string) =>
    fireEvent.click(await screen.findByRole('button', { name }));
  fireEvent.click(await screen.findByLabelText(/Email ·/));
  fireEvent.click(screen.getByLabelText(/Text messages/));
  expect(screen.getByText('Schedule reminders')).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Mobile number/), {
    target: { value: '+1 (555) 010-0101' },
  });
  await click('Send verification code');
  fireEvent.change(await screen.findByLabelText('Verification code'), {
    target: { value: '123456' },
  });
  await click('Verify phone');
  await screen.findByText(/Phone verified/);
  await click('Schedule reminders');
  await screen.findByText(/Activity reminders scheduled/);
  expect(JSON.parse(api.mock.calls[3][1].body)).toEqual(
    reminderPlan(stay, { sms: true, email: true }),
  );
  expect(JSON.stringify(localStorage)).not.toContain('+15550100101');
  await click('Cancel reminders');
  expect(await screen.findByText(/Reminders canceled/)).toBeVisible();
  expect(JSON.parse(api.mock.calls[4][1].body)).toEqual({ trip_id: 'houston' });
});

it('allows email independently if the SMS provider is not configured', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ ...status, available: { email: true, sms: false } })),
  );
  render(<ActivityReminders account={account} trip={trip} trips={[trip]} />);
  expect(await screen.findByLabelText(/Text messages/)).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/Email ·/));
  expect(screen.getByText('Schedule reminders')).toBeEnabled();
});
