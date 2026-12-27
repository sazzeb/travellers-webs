import { describe, expect, it } from 'vitest';
import {
  addTripItem,
  createTrip,
  formatCurrency,
  initialState,
  restoreState,
  toggleId,
  tripNights,
} from './travel-state';

const draft = {
  title: '  Barcelona weekend  ',
  destination: 'Barcelona',
  startDate: '2027-05-01',
  endDate: '2027-05-04',
  travelers: 2,
};
describe('trip creation', () => {
  it('normalizes names and initializes an independent itinerary', () => {
    const trip = createTrip(draft, 'trip-1');
    expect(trip).toMatchObject({
      id: 'trip-1',
      title: 'Barcelona weekend',
      items: [],
      completedStops: [],
      notes: '',
    });
  });
  it('rejects missing destinations', () => {
    expect(() => createTrip({ ...draft, destination: ' ' }, 'id')).toThrow('destination');
  });
  it('rejects return dates before departure', () => {
    expect(() => createTrip({ ...draft, endDate: '2027-04-30' }, 'id')).toThrow('return date');
  });
  it.each([0, -2, 1.5, 21, NaN])('rejects invalid party size %s', (travelers) => {
    expect(() => createTrip({ ...draft, travelers }, 'id')).toThrow('travelers');
  });
  it('allows a flexible trip without dates', () => {
    expect(createTrip({ ...draft, startDate: '', endDate: '' }, 'id').startDate).toBe('');
  });
});
describe('itinerary updates', () => {
  it('adds an item once without mutating the existing trip', () => {
    const original = createTrip(draft, 'id');
    const next = addTripItem(original, 'guide');
    expect(original.items).toEqual([]);
    expect(addTripItem(next, 'guide').items).toEqual(['guide']);
  });
  it('toggles a saved item without mutating the original array', () => {
    const ids = ['one'];
    expect(toggleId(ids, 'two')).toEqual(['one', 'two']);
    expect(toggleId(ids, 'one')).toEqual([]);
    expect(ids).toEqual(['one']);
  });
});
describe('date and money presentation', () => {
  it('calculates nights across a month boundary', () =>
    expect(tripNights('2027-01-30', '2027-02-02')).toBe(3));
  it('handles flexible and invalid date ranges', () => {
    expect(tripNights('', '')).toBe(0);
    expect(tripNights('2027-02-02', '2027-01-30')).toBe(0);
  });
  it('formats demo amounts without fractional noise', () =>
    expect(formatCurrency(1250)).toBe('$1,250'));
});
describe('workspace recovery', () => {
  it('discards malformed records while keeping valid trips', () => {
    const trip = createTrip(draft, 'valid');
    const recovered = restoreState(
      JSON.stringify({
        ...initialState,
        trips: [trip, null, { id: 'bad' }],
        profile: { name: 123 },
        expenses: [{ amount: -50 }],
        brief: { Destination: 'Lisbon', Broken: {} },
      }),
    );
    expect(recovered.trips).toEqual([trip]);
    expect(recovered.profile).toBeNull();
    expect(recovered.expenses).toEqual([]);
    expect(recovered.brief).toEqual({ Destination: 'Lisbon' });
  });
  it.each([null, 'broken json', '{}', '{"version":2}', 'null'])(
    'recovers safely from invalid persisted data %s',
    (raw) => expect(restoreState(raw)).toEqual(initialState),
  );
  it('restores a versioned notebook', () => {
    const state = { ...initialState, trips: [createTrip(draft, 'id')] };
    expect(restoreState(JSON.stringify({ ...state, theme: 'dark' }))).toEqual(state);
  });
});
