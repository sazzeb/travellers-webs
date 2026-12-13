import type { ReactNode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SignIn } from './sign-in';
import { authenticate } from './actions';

vi.mock('@/features/design/design-prototype', () => ({
  DesignPrototype: ({ accountForm }: { accountForm: ReactNode }) => accountForm,
}));
vi.mock('./actions', () => ({ authenticate: vi.fn() }));
afterEach(() => vi.useRealTimers());
const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

it('validates email, resends to the same address, and verifies eight digits with the latest challenge', async () => {
  vi.useFakeTimers();
  vi.mocked(authenticate)
    .mockResolvedValueOnce({ challenge: 'first', error: '' })
    .mockResolvedValueOnce({ challenge: 'second', error: '' })
    .mockResolvedValueOnce({ challenge: 'second', error: 'Check your code' });
  render(<SignIn screen="61:775" googleError={false} />);
  fireEvent.click(screen.getByRole('button', { name: /Continue with email/ }));
  const email = screen.getByLabelText('Email address');
  fireEvent.change(email, { target: { value: 'invalid' } });
  expect(screen.getByRole('button', { name: /Send code/ })).toBeDisabled();
  fireEvent.change(email, { target: { value: 'a@example.org' } });
  fireEvent.click(screen.getByRole('button', { name: /Send code/ }));
  await advance(5999);
  expect(screen.getByLabelText('Processing request')).toBeVisible();
  await advance(1);
  const code = screen.getByLabelText('Eight-digit verification code');
  fireEvent.change(code, { target: { value: '01xy234' } });
  expect(code).toHaveValue('01234');
  expect(screen.getByRole('button', { name: /Verify code/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
  await advance(6000);
  expect(code).toHaveValue('');
  expect(vi.mocked(authenticate).mock.calls[1][1].get('email')).toBe('a@example.org');
  fireEvent.change(code, { target: { value: '01234567' } });
  fireEvent.click(screen.getByRole('button', { name: /Verify code/ }));
  await advance(6000);
  expect(authenticate).toHaveBeenCalledTimes(3);
  const payload = vi.mocked(authenticate).mock.calls[2][1];
  expect([payload.get('code'), payload.get('challenge'), payload.get('screen')]).toEqual([
    '01234567',
    'second',
    '61:775',
  ]);
});
