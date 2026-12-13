import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TravelProvider } from '@/components/providers/travel-provider';
import { AuthPage } from './auth-page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

function renderAuthPage() {
  return render(<AuthPage />, { wrapper: TravelProvider });
}

function submitDemoCode(code: string) {
  fireEvent.change(screen.getByLabelText('Six-digit demo code'), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: /verify demo code/i }));
}

describe('demo authentication', () => {
  it('lets the user retry an incorrect email code and sign in with the demo code', async () => {
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: /continue with email/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continue$/i }));

    submitDemoCode('000000');
    expect(screen.getByRole('alert')).toHaveTextContent('doesn’t match');

    submitDemoCode('123456');
    expect(await screen.findByRole('heading', { name: 'Good to have you here.' })).toBeVisible();
  });

  it('allows cancellation of the passkey preview', () => {
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: /continue with passkey/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('heading', { name: 'Your next trip starts here.' })).toBeVisible();
  });
});
