import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { RecommendationPage } from './recommendation-page';

vi.mock('next/dynamic', () => ({ default: () => () => <div>Map canvas</div> }));

it('shows the selected property between its flights and map and updates when another stay is chosen', () => {
  const first = {
    id: 'a',
    destination: 'Funchal',
    country: 'Portugal',
    latitude: 32.65,
    longitude: -16.9,
    accommodation: {
      name: 'Terrace Inn',
      room_types: ['Balcony double'],
      amenities: ['Breakfast'],
      booking_url: 'https://example.com/stay',
    },
    costs: { currency: 'EUR', nightly_allowance_per_unit: 120 },
  };
  render(
    <RecommendationPage
      matches={[
        first,
        { ...first, id: 'b', accommodation: { name: 'Garden House' }, costs: undefined },
      ]}
      close={() => {}}
    />,
  );
  const property = screen.getByRole('region', { name: 'Terrace Inn' });
  const map = screen.getByRole('region', { name: 'Recommendation map' });
  expect(
    screen.getByRole('region', { name: 'Flight information' }).compareDocumentPosition(property) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(property.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('link', { name: /View location/ })).toHaveAttribute('href', '#' + map.id);
  expect(screen.getByText('Balcony double')).toBeVisible();
  expect(screen.getByText('EUR 120')).toBeVisible();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
  expect(screen.getByRole('heading', { name: 'Garden House' })).toBeVisible();
  expect(screen.queryByText('Balcony double')).not.toBeInTheDocument();
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
});

it('keeps the full daily plan and venue booking data for every ranked result', () => {
  const matches = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    destination: 'City ' + i,
    country: 'France',
    latitude: 45,
    longitude: 2,
    itinerary: [
      {
        day: 1,
        morning: 'Walk',
        stops: [
          {
            label: 'Visit',
            travel_minutes: 0,
            end_time_estimated: false,
            place: { name: 'Museum ' + i, booking_url: 'https://example.com/book/' + i },
          },
        ],
        return_to_stay: { arrive: '19:30' },
        extra_day_note: 'Bring your pass',
      },
    ],
    group_activity_idea: 'Cooking class',
    rainy_day_idea: 'Gallery tour',
  }));
  render(<RecommendationPage matches={matches} close={() => {}} />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '9' } });
  expect(screen.getByRole('heading', { name: 'Visit · Museum 9' })).toBeVisible();
  fireEvent.click(screen.getByText('Venue and booking details'));
  expect(screen.getByRole('link', { name: 'https://example.com/book/9' })).toBeVisible();
  for (const value of ['0', 'No', '19:30', 'Bring your pass', 'Cooking class', 'Gallery tour']) {
    expect(screen.getByText(value)).toBeVisible();
  }
  expect(
    screen.getByRole('button', { name: 'Download all 10 recommendations (JSON)' }),
  ).toBeVisible();
});
