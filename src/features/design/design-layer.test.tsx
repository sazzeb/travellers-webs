import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DesignLayer } from './design-layer';
import type { DesignLayer as Layer } from './types';

const layer: Layer = {
  id: '1:2',
  key: '1:2',
  name: 'Continue',
  type: 'TEXT',
  text: 'Continue',
  style: { left: 0, top: 0, width: 120, height: 40 },
  interactions: [{ event: 'ON_CLICK', actions: [{ kind: 'CLOSE' }] }],
};
describe('original Figma layer interactions', () => {
  it('replaces the postcard labels using a single visitor and weather lookup', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          city: 'Sugar Land',
          region: 'Texas',
          country_name: 'United States',
          country_code: 'US',
          latitude: 29.62,
          longitude: -95.63,
        }),
      )
      .mockResolvedValueOnce(Response.json({ current: { temperature_2m: 0 } }));
    vi.stubGlobal('fetch', fetcher);
    const node = (name: string, children?: Layer[]): Layer => ({
      ...layer,
      key: name,
      name,
      text: undefined,
      interactions: undefined,
      children,
    });
    try {
      const postcard = node('Destination postcard · Lisbon', [
        node('Lisbon.'),
        node('Lisbon street photograph', [
          node('Lisbon tram · Unsplash'),
          node('Lisboa, Portugal'),
          node('38.72° N   9.14° W'),
        ]),
      ]);
      render(<DesignLayer layer={postcard} variables={{}} onAction={vi.fn()} />);
      expect(await screen.findByText('Sugar Land')).toBeVisible();
      expect(screen.getByText('Texas, United States')).toBeVisible();
      const photo = screen.getByRole('img', {
        name: 'Mount Rushmore National Memorial in South Dakota, United States',
      });
      expect(screen.getByText('Chris Bischoff · Unsplash')).toHaveAttribute(
        'href',
        'https://unsplash.com/photos/-bYuTaYVe0M',
      );
      expect(photo).toHaveAttribute('src', expect.stringMatching(/\/images\/postcards\/US\.webp$/));
      expect(await screen.findByText('0 °F')).toBeVisible();
      fireEvent.error(photo);
      expect(screen.getByRole('img')).toHaveAttribute(
        'src',
        expect.stringMatching(/\/images\/coast\.jpg$/),
      );
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(String(fetcher.mock.calls[1][0])).toContain('temperature_unit=fahrenheit');
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('supports keyboard activation with the same actions as pointer activation', () => {
    const onAction = vi.fn();
    render(<DesignLayer layer={layer} variables={{}} onAction={onAction} />);
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.keyDown(button, { key: ' ' });
    expect(onAction).toHaveBeenCalledTimes(3);
    expect(onAction).toHaveBeenLastCalledWith([{ kind: 'CLOSE' }]);
  });
  it('does not bubble a child action into its interactive parent', () => {
    const onAction = vi.fn();
    const parent = {
      ...layer,
      id: '1:1',
      key: '1:1',
      name: 'Parent',
      text: undefined,
      children: [layer],
    };
    render(<DesignLayer layer={parent} variables={{}} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
  it('renders variable-bound content and visibility from the source state', () => {
    const bound = {
      ...layer,
      bindings: [
        { field: 'TEXT_DATA', value: { variable: 'label' } },
        { field: 'VISIBLE', value: { variable: 'shown' } },
      ],
    };
    const view = render(
      <DesignLayer
        layer={bound}
        variables={{ label: 'Welcome back', shown: true }}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Welcome back' })).toBeVisible();
    view.rerender(
      <DesignLayer
        layer={bound}
        variables={{ label: 'Welcome back', shown: false }}
        onAction={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('preserves authored timeout timing and cancels it on unmount', () => {
    vi.useFakeTimers();
    try {
      const onAction = vi.fn();
      const timed = {
        ...layer,
        interactions: [
          { event: 'AFTER_TIMEOUT' as const, timeout: 1.5, actions: [{ kind: 'CLOSE' as const }] },
        ],
      };
      const view = render(<DesignLayer layer={timed} variables={{}} onAction={onAction} />);
      act(() => vi.advanceTimersByTime(1499));
      expect(onAction).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onAction).toHaveBeenCalledOnce();
      view.unmount();
      act(() => vi.advanceTimersByTime(2000));
      expect(onAction).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
  it('holds timed states in explicit design-review mode', () => {
    vi.useFakeTimers();
    try {
      const onAction = vi.fn();
      render(
        <DesignLayer
          layer={{
            ...layer,
            interactions: [{ event: 'AFTER_TIMEOUT', timeout: 0.1, actions: [{ kind: 'CLOSE' }] }],
          }}
          variables={{}}
          onAction={onAction}
          suppressTimers
        />,
      );
      act(() => vi.advanceTimersByTime(1000));
      expect(onAction).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
