import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DeviceSettings } from './passkey-button';
import { beginPasskey, sendSetupCode } from '@/app/auth/passkey-actions';

vi.mock('@/app/auth/passkey-actions', () => ({
  beginPasskey: vi.fn(async () => ({ error: 'Your current password is incorrect. Try again.' })),
  sendSetupCode: vi.fn(async () => ({ challenge: 'test-ticket' })),
  finishPasskey: vi.fn(),
}));
const account = {
  id: '1',
  email: 'sam@example.org',
  name: 'Sam',
  hasPassword: true,
  hasPasskey: true,
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it.each([
  ['Set up device verification', 'register'],
  ['Enable with saved passkey', 'enable'],
])('asks for the current password before %s', async (label, operation) => {
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('PublicKeyCredential', class {});
  const create = vi.fn();
  vi.stubGlobal('navigator', { credentials: { create } });
  render(<DeviceSettings account={account} />);
  fireEvent.click(screen.getByText(label));
  expect(beginPasskey).not.toHaveBeenCalled();
  expect(screen.queryByText(/10 minutes/)).toBeNull();
  const input = screen.getByLabelText('Confirm your password');
  expect(input).toHaveAttribute('type', 'password');
  fireEvent.change(input, { target: { value: 'wrong' } });
  fireEvent.click(screen.getByText('Confirm and continue'));
  expect(await screen.findByRole('alert')).toHaveTextContent('incorrect');
  expect(beginPasskey).toHaveBeenCalledWith(operation, { password: 'wrong' });
  expect(input).toHaveValue('');
  expect(create).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.queryByRole('alert')).toBeNull();
});
it('offers email confirmation only on passwordless accounts and waits for an explicit request', async () => {
  render(<DeviceSettings account={{ ...account, hasPassword: false }} />);
  fireEvent.click(screen.getByText('Set up device verification'));
  expect(screen.queryByLabelText('Confirm your password')).toBeNull();
  expect(sendSetupCode).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Send confirmation code'));
  expect(await screen.findByLabelText('Eight-digit confirmation code')).toBeVisible();
  expect(beginPasskey).not.toHaveBeenCalled();
});
