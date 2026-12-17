import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AccommodationPhoto } from './accommodation-photo';

it('tries HTTP listings using the page protocol, then another listing photo, then the local illustration', () => {
  render(
    <AccommodationPhoto
      name="Example stay"
      photos={['http://example.com/a.jpg', '/photos/b.jpg']}
    />,
  );
  expect(screen.getAllByRole('img')[0]).toHaveAttribute('src', '//example.com/a.jpg');
  fireEvent.error(screen.getAllByRole('img')[0]);
  expect(screen.getAllByRole('img')[0]).toHaveAttribute('src', '/photos/b.jpg');
  fireEvent.error(screen.getAllByRole('img')[0]);
  expect(screen.getAllByRole('img')[0]).toHaveAttribute('src', '/images/stay.jpg');
  expect(screen.getByText(/not the listed property/)).toBeVisible();
});

it('renders the illustration immediately when the provider supplies no photos', () => {
  render(<AccommodationPhoto photos={[]} />);
  expect(screen.getAllByRole('img')[0]).toHaveAttribute('src', '/images/stay.jpg');
});
