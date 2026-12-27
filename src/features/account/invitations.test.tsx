import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TripPrivacy, Invitations } from './invitation-access';
import { useInbox, type Invite, type Right } from './invitations';
import { SharedEntries } from './shared-trip';

afterEach(() => vi.restoreAllMocks());

const sample: Invite = {
  id: '1',
  space: 'space',
  contact: 'host@example.org',
  owner: false,
  destination: 'Houston',
  status: 'pending',
  permissions: ['suggest'],
};

function setup(invitations: Invite[]) {
  let defaults: Right[] = [];
  const updates: Record<string, unknown>[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (init?.method !== 'POST') return Response.json({ defaults, invitations, mode: 'test' });
    const data = JSON.parse(String(init.body));
    updates.push(data);
    if (String(url).endsWith('/defaults')) defaults = data.permissions;
    if (data.action === 'accept') invitations[0].status = 'accepted';
    if (data.action === 'approve') invitations[0].status = 'approved';
    if (data.action === 'revoke') invitations[0].status = 'revoked';
    if (data.action === 'edit') invitations[0].permissions = data.access.permissions;
    return new Response(null, { status: 204 });
  });
  return updates;
}

function Inbox() {
  return <Invitations sharing={useInbox()} scope="me" hidden={false} />;
}

it('shows incoming status filters and waits for organizer approval', async () => {
  const updates = setup([
    { ...sample },
    { ...sample, id: '2', status: 'rejected', destination: 'Paris' },
  ]);
  render(<Inbox />);
  fireEvent.click(await screen.findByRole('button', { name: /pending \(1\)/i }));
  expect(screen.queryByText('Paris')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
  fireEvent.click(await screen.findByRole('button', { name: /accepted \(1\)/i }));
  expect(screen.getByText('Waiting for organizer approval.')).toBeVisible();
  expect(screen.queryByText('Open shared trip')).toBeNull();
  expect(updates).toEqual([{ id: '1', action: 'accept' }]);
});

it('separates privacy defaults from approving, editing and revoking individual access', async () => {
  const updates = setup([{ ...sample, owner: true, status: 'accepted' }]);
  render(<TripPrivacy scope="me" hidden={false} />);
  fireEvent.change(await screen.findByLabelText('Access level'), {
    target: { value: 'Treasurer' },
  });
  expect(screen.getByLabelText('View group balance')).toBeChecked();
  fireEvent.click(screen.getByLabelText('View group balance'));
  expect(screen.getByLabelText(/Manage funds/)).not.toBeChecked();
  fireEvent.click(screen.getByText('Save defaults'));
  await screen.findByText('Permissions saved.');
  expect(updates[0]).toEqual({ permissions: ['fund'] });
  fireEvent.click(screen.getByText('Approve'));
  await screen.findByText('Open shared trip');
  fireEvent.click(screen.getByRole('button', { name: 'Edit access' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByLabelText('Add funds from own wallet')).not.toBeChecked();
  fireEvent.change(dialog.getByLabelText('Access level'), { target: { value: 'Viewer' } });
  fireEvent.click(dialog.getByText('Save permissions'));
  await dialog.findByText('Permissions saved.');
  expect(updates[2]).toMatchObject({
    action: 'edit',
    access: { permissions: ['itinerary', 'stay', 'saved'] },
  });
  fireEvent.click(dialog.getByLabelText('Close'));
  fireEvent.click(screen.getByText('Revoke access'));
  expect(await screen.findByText('revoked')).toBeVisible();
  expect(screen.queryByText('Open shared trip')).toBeNull();
});

it('only offers granted guest actions and shares a suggestion with the selected trip', async () => {
  const updates = setup([{ ...sample, status: 'approved' }]);
  render(<Inbox />);
  fireEvent.click(await screen.findByText('Open shared trip'));
  expect(screen.queryByText('Add funds')).toBeNull();
  expect(screen.queryByText('Add activity')).toBeNull();
  fireEvent.change(screen.getByLabelText('Suggestion'), { target: { value: 'Visit the park' } });
  fireEvent.click(screen.getByText('Make suggestion'));
  expect(await screen.findByText('Added to the shared trip.')).toBeVisible();
  expect(updates[0]).toEqual({ id: '1', entry: { kind: 'suggest', title: 'Visit the park' } });
});

it('shows shared search entries once per trip in the corresponding collection', async () => {
  const item: Invite = {
    ...sample,
    status: 'approved',
    owner: true,
    posts: [
      { kind: 'search', title: 'Hotel A' },
      { kind: 'save', title: 'Hotel B' },
    ],
  };
  setup([item, { ...item, id: '2' }]);
  const view = render(<SharedEntries query="" kind="search" />);
  expect(await screen.findByText('Hotel A')).toBeVisible();
  expect(screen.queryByText('Hotel B')).toBeNull();
  view.rerender(<SharedEntries query="" kind="save" />);
  expect(screen.getByText('Hotel B')).toBeVisible();
});
