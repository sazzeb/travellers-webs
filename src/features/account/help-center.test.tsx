import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HelpCenter } from './help-center';
import { guides } from './help-guides';

const originalFetch = globalThis.fetch;
afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
});

it('lets guests search the full library and recover from an empty filter without loading personal data', () => {
  const api = vi.fn();
  vi.stubGlobal('fetch', api);
  render(<HelpCenter />);
  expect(screen.getByRole('link', { name: /Sign in to contact/ })).toHaveAttribute('href', '/auth');
  fireEvent.click(screen.getByText('Show all ' + guides.length + ' guides'));
  for (const guide of guides) expect(screen.getByText(guide.question)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'eSIM' }));
  const search = screen.getByLabelText('Search help');
  fireEvent.change(search, { target: { value: 'SMS' } });
  expect(screen.getByText('Does my data plan include calls or SMS?')).toBeInTheDocument();
  fireEvent.change(search, { target: { value: 'forgot password' } });
  fireEvent.click(screen.getByText('Clear filters'));
  expect(search).toHaveValue('');
  expect(screen.getByText(/I forgot my password/)).toBeInTheDocument();
  expect(api).not.toHaveBeenCalled();
});

const message = {
  id: 'first',
  author: 'traveler',
  body: 'My payment is pending.',
  sent_at: '2026-09-09T11:00:00Z',
};
const ticket = {
  id: 'ticket',
  topic: 'payments',
  subject: 'Pending payment',
  status: 'open',
  updated_at: message.sent_at,
  messages: [message],
};
const empty = { requests: [], next: null };

it('keeps an old draft unsent, retries with the same ID and clears only on confirmed delivery', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(empty))
    .mockRejectedValueOnce(new Error('network failure'))
    .mockResolvedValueOnce(Response.json(ticket));
  vi.stubGlobal('fetch', api);
  const clearDraft = vi.fn();
  const { rerender } = render(<HelpCenter owner="traveler" />);
  await screen.findByText(/No requests yet/);
  rerender(<HelpCenter owner="traveler" draft={message.body} clearDraft={clearDraft} />);
  expect(api).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('What happened?')).toHaveValue(message.body);
  const send = screen.getByText('Send request');
  expect(send).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'payments' } });
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: ticket.subject } });
  fireEvent.click(send);
  await screen.findByRole('alert');
  expect(clearDraft).not.toHaveBeenCalled();
  expect(screen.getByLabelText('What happened?')).toHaveValue(message.body);
  fireEvent.click(send);
  await screen.findByText(ticket.subject);
  expect(clearDraft).toHaveBeenCalledOnce();
  expect(api.mock.calls[1][1].body).toBe(api.mock.calls[2][1].body);
  expect(api.mock.calls[1][1].headers['x-traveler-id']).toBe('traveler');
  expect(JSON.parse(api.mock.calls[1][1].body)).toEqual({
    topic: ticket.topic,
    subject: ticket.subject,
    body: message.body,
    message_id: expect.any(String),
  });
  expect(screen.getByLabelText('What happened?')).toHaveValue('');
});

it('loads older requests without losing a reply in progress', async () => {
  const older = { ...ticket, id: 'older', subject: 'Older question', status: 'resolved' };
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ requests: [ticket], next: ticket.id }))
    .mockResolvedValueOnce(Response.json({ requests: [older], next: null }));
  vi.stubGlobal('fetch', api);
  render(<HelpCenter owner="traveler" />);
  fireEvent.click(await screen.findByText(ticket.subject));
  fireEvent.change(screen.getByLabelText('Add a reply'), { target: { value: 'In progress' } });
  fireEvent.click(screen.getByText('Load older requests'));
  await screen.findByText(older.subject);
  expect(api.mock.calls[1][0]).toContain('?before=' + ticket.id);
  expect(screen.getByLabelText('Add a reply')).toHaveValue('In progress');
  expect(screen.queryByText('Load older requests')).not.toBeInTheDocument();
});

it('recovers from a failed load, displays staff replies, accepts a follow-up and locks resolved conversations', async () => {
  const staff = { ...message, id: 'second', author: 'support', body: 'Please check your wallet.' };
  const answered = { ...ticket, status: 'answered', messages: [message, staff] };
  const updated = {
    ...ticket,
    messages: [message, staff, { ...message, id: 'third', body: 'Received' }],
  };
  const api = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ requests: [answered], next: null }))
    .mockResolvedValueOnce(Response.json(updated))
    .mockResolvedValueOnce(Response.json({ ...updated, status: 'resolved' }));
  vi.stubGlobal('fetch', api);
  render(<HelpCenter owner="traveler" />);
  fireEvent.click(await screen.findByText('Try again'));
  fireEvent.click(await screen.findByText(ticket.subject));
  expect(screen.getByText(staff.body)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Add a reply'), { target: { value: 'Received' } });
  expect(screen.getByText('Mark resolved')).toBeDisabled();
  fireEvent.click(screen.getByText('Send reply'));
  await screen.findByText('Reply sent.');
  fireEvent.click(screen.getByText('Mark resolved'));
  await waitFor(() => expect(screen.queryByLabelText('Add a reply')).not.toBeInTheDocument());
  expect(screen.getByText('resolved')).toBeInTheDocument();
  expect(api.mock.calls[2][0]).toMatch(/support\/reply$/);
  expect(api.mock.calls[3][0]).toMatch(/support\/resolve$/);
  expect(screen.getByText('Check my wallet')).toHaveAttribute('href', '/account/wallet');
});
