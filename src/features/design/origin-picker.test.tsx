import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OriginPicker } from './origin-picker';
import { locate } from './visitor-conditions';

vi.mock('./visitor-conditions', () => ({ locate: vi.fn() }));
afterEach(cleanup);

it('does not insert a late default location into a focused origin field', async () => {
  const location = Promise.withResolvers<Awaited<ReturnType<typeof locate>>>();
  vi.mocked(locate).mockReturnValueOnce(location.promise);
  const onAction = vi.fn();
  render(<OriginPicker style={{}} variables={{}} onAction={onAction} />);
  const field = screen.getByLabelText('Leaving from');
  fireEvent.focus(field);
  await act(async () => {
    location.resolve({
      city: 'Wylie',
      region: 'Texas',
      country: 'US',
      countryCode: 'US',
      lat: 33,
      lon: -96,
    });
    await location.promise;
  });
  expect(onAction).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: 'Argyle, Texas' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(onAction).toHaveBeenCalledWith(
    expect.arrayContaining([expect.objectContaining({ variable: '61:5', value: 'Argyle, Texas' })]),
  );
});
