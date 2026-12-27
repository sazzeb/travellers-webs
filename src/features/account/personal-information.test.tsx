import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LinkedAccounts, PasswordSettings } from './account-security';
import { PersonalDetails } from './personal-information';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/platform-session', () => ({
  verifiedSession: vi.fn(async () => 'test-session'),
  accountRequest: vi.fn(),
}));
const account = { id: '1', name: 'Alex', email: 'alex@example.org', phone: '+12025550123' };
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('saves the contact number for the signed-in owner without resubmitting email or photo', async () => {
  vi.mocked(accountRequest).mockResolvedValueOnce(Response.json({ phone: '+442079460958' }));
  render(<PersonalDetails account={account} />);
  expect(screen.getByLabelText('Sign-in email')).toHaveAttribute('readonly');
  fireEvent.change(screen.getByLabelText('Phone number'), {
    target: { value: '+44 20 7946 0958' },
  });
  fireEvent.click(screen.getByText('Save changes'));
  expect(await screen.findByText('Profile saved.')).toBeVisible();
  expect(verifiedSession).toHaveBeenCalledWith(account.id);
  expect(screen.getByLabelText('Phone number')).toHaveValue('+442079460958');
  expect(JSON.parse(String(vi.mocked(accountRequest).mock.calls[0][1]?.body))).toEqual({
    display_name: 'Alex',
    phone: '+44 20 7946 0958',
  });
});

it('keeps invalid photos out of the submitted profile', async () => {
  render(<PersonalDetails account={account} />);
  fireEvent.change(screen.getByLabelText('Choose profile photo'), {
    target: { files: [new File(['not an image'], 'document.txt', { type: 'text/plain' })] },
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('JPG, PNG or WebP');
  expect(screen.getByText('Save changes')).toBeDisabled();
  fireEvent.click(screen.getByText('Reset'));
  expect(screen.queryByRole('alert')).toBeNull();
});

it('requires matching new passwords and reports incorrect current credentials', async () => {
  render(<PasswordSettings account={{ ...account, hasPassword: true }} />);
  fireEvent.click(screen.getByText('Change password'));
  const fill = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  for (const confirm of ['wrong confirmation', 'new test password']) {
    fill('Current password', 'old test password');
    fill('New password', 'new test password');
    fill('Confirm new password', confirm);
    if (confirm === 'new test password')
      vi.mocked(accountRequest).mockResolvedValueOnce(new Response(null, { status: 400 }));
    fireEvent.click(screen.getByText('Save password'));
    if (confirm === 'wrong confirmation') {
      expect(await screen.findByText('The new passwords do not match.')).toBeVisible();
      expect(accountRequest).not.toHaveBeenCalled();
    }
  }
  expect(await screen.findByText('Your current password is incorrect.')).toBeVisible();
  expect(accountRequest).toHaveBeenCalledTimes(1);
});

it('only offers a Google link when configured and uses the authenticated POST flow', () => {
  const { rerender } = render(<LinkedAccounts account={{ ...account, googleAvailable: false }} />);
  expect(screen.getByText('Link Google')).toBeDisabled();
  rerender(<LinkedAccounts account={{ ...account, googleAvailable: true }} />);
  const button = screen.getByText('Link Google');
  expect(button).toBeEnabled();
  expect(button.closest('form')).toHaveAttribute('method', 'post');
  expect(button.closest('form')).toHaveAttribute('action', '/api/auth/google');
});

it('offers Apple separately from Google and disconnects only the chosen account', async () => {
  const { rerender } = render(
    <LinkedAccounts account={{ ...account, appleAvailable: true, googleLinked: true }} />,
  );
  const apple = screen.getByText('Link Apple');
  expect(apple).toBeEnabled();
  expect(apple.closest('form')).toHaveAttribute('action', '/api/auth/apple');
  expect(apple.closest('form')).toHaveAttribute('method', 'post');
  rerender(<LinkedAccounts account={{ ...account, appleLinked: true, googleLinked: true }} />);
  expect(screen.getByLabelText('Disconnect Google')).toBeVisible();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.mocked(accountRequest).mockResolvedValueOnce(new Response(null, { status: 204 }));
  fireEvent.click(screen.getByLabelText('Disconnect Apple'));
  expect(await screen.findByText('Apple disconnected.')).toBeVisible();
  expect(accountRequest).toHaveBeenCalledWith('social/apple/unlink', expect.anything());
  confirm.mockRestore();
});
