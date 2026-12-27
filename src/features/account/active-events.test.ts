import { describe, it, expect } from 'vitest';
import type { Recommendation } from '../recommendations/types';
import { activeEvents, tripStatus, tripTiming } from './active-events';

const theatre = { start: '17:48', end: '18:28', place: { name: 'Heights Theatre', id: 'theatre' } };
const dinner = { label: 'Dinner', start: '19:02', end: '20:02', place: { name: 'El Tiempo' } };
const stay: Recommendation = {
  id: 'houston',
  destination: 'Houston',
  country: 'US',
  latitude: 29.76,
  longitude: -95.37,
  itinerary: [
    {
      day: 1,
      date: '2027-01-01',
      stops: [],
      arrival_suggestion: theatre,
      meal_suggestions: [dinner],
    },
    { day: 2, date: '2027-01-02', stops: [{ label: 'Museum', start: '09:00', end: '10:00' }] },
  ],
};

describe('Houston trip events', () => {
  it('keeps the final night current through an overnight stop in destination time', () => {
    const timing = tripTiming({
      ...stay,
      itinerary: [{ day: 1, date: '2027-01-01', stops: [{ start: '23:00', end: '00:30 (+1d)' }] }],
    });
    const ended = (time: string) =>
      tripStatus('2027-01-01', timing, new Date('2027-01-02T' + time + 'Z')).ended;
    expect(ended('05:59')).toBe(false);
    expect(ended('06:30')).toBe(false);
    expect(ended('06:31')).toBe(true);
    expect(tripStatus('', timing, new Date('2027-02-01')).ended).toBe(false);
  });
  it.each([
    ['2026-12-25T23:00', 1, ['Heights Theatre', 'El Tiempo']],
    ['2027-01-01T18:28', 1, ['Heights Theatre', 'El Tiempo']],
    ['2027-01-01T18:29', 1, ['El Tiempo']],
    ['2027-01-01T20:03', 1, []],
    ['2027-01-02T00:00', 1, []],
    ['2027-01-02T00:01', 2, ['Museum']],
    ['2027-01-02T10:01', 2, []],
    ['2027-01-03T00:01', undefined, []],
  ])('shows the correct day and remaining visits at %s local time', (time, day, expected) => {
    const active = activeEvents(stay, new Date(time + ':59-06:00'));
    expect(active.day?.day).toBe(day);
    expect(active.events.map(({ stop }) => stop.place?.name ?? stop.label)).toEqual(expected);
  });
  it('does not repeat a scheduled suggestion or drop a visit that ends after midnight', () => {
    const late = { label: 'Music', start: '23:00', end: '00:30 (+1d)' };
    const trip = {
      ...stay,
      itinerary: [{ ...stay.itinerary![0], stops: [theatre, late] }, stay.itinerary![1]],
    };
    const at = (time: string) =>
      activeEvents(trip, new Date(time + '-06:00')).events.map((e) => e.stop);
    expect(at('2027-01-01T15:30')).toEqual([theatre, dinner, late]);
    expect(at('2027-01-02T00:30')).toEqual([late, stay.itinerary![1].stops![0]]);
    expect(at('2027-01-02T00:31')).toEqual([stay.itinerary![1].stops![0]]);
  });
  it('keeps untimed ideas visible and sorts after-midnight activities by their day offset', () => {
    const late = { label: 'Show', start: '00:10 (+1d)', end: '01:00 (+1d)' };
    const idea = { place: { name: 'Park' } };
    const trip = {
      ...stay,
      itinerary: [{ ...stay.itinerary![0], stops: [late], activity_ideas: [idea] }],
    };
    expect(
      activeEvents(trip, new Date('2027-01-01T18:29-06:00')).events.map((e) => e.stop),
    ).toEqual([dinner, late, idea]);
  });
});
