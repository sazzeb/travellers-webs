import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TravelProvider, useTravel } from '@/components/providers/travel-provider';
import { TripDialog } from './trip-dialog';

function Notebook() {
  const { state } = useTravel();
  return <output data-testid="trips">{JSON.stringify(state.trips)}</output>;
}
describe('TripDialog', () => {
  it('creates a trip with a selected guide and persists it', async () => {
    const close = vi.fn();
    render(
      <TravelProvider>
        <TripDialog itemId="guide-1" destination="Barcelona" onClose={close} />
        <Notebook />
      </TravelProvider>,
    );
    await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible());
    fireEvent.change(screen.getByLabelText('Trip name'), { target: { value: 'Spring escape' } });
    fireEvent.click(screen.getByRole('button', { name: /create trip/i }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(screen.getByTestId('trips')).toHaveTextContent('Spring escape');
    expect(screen.getByTestId('trips')).toHaveTextContent('guide-1');
  });
  it('keeps the dialog open and explains invalid date order', async () => {
    const close = vi.fn();
    render(
      <TravelProvider>
        <TripDialog destination="Lisbon" onClose={close} />
      </TravelProvider>,
    );
    fireEvent.change(screen.getByLabelText('Departure'), { target: { value: '2027-07-10' } });
    fireEvent.change(screen.getByLabelText('Return'), { target: { value: '2027-07-01' } });
    fireEvent.click(screen.getByRole('button', { name: /create trip/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('return date');
    expect(close).not.toHaveBeenCalled();
  });
  it('restores body scrolling when dismissed', () => {
    const { unmount } = render(
      <TravelProvider>
        <TripDialog onClose={vi.fn()} />
      </TravelProvider>,
    );
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
