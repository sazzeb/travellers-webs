import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TravelProvider } from '@/components/providers/travel-provider';
import { AuthPage } from './auth-page';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
describe('demo authentication', () => {
  it('rejects a wrong verification code and accepts the documented demo code', async () => {
    render(
      <TravelProvider>
        <AuthPage />
      </TravelProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /continue with email/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continue$/i }));
    fireEvent.change(screen.getByLabelText('Six-digit demo code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /verify demo code/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('doesn’t match');
    fireEvent.change(screen.getByLabelText('Six-digit demo code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify demo code/i }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Good to have you here.' })).toBeVisible(),
    );
  });
  it('allows cancellation of the passkey preview', () => {
    render(
      <TravelProvider>
        <AuthPage />
      </TravelProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /continue with passkey/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { name: 'Your next trip starts here.' })).toBeVisible();
  });
});
