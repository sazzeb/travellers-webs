import { useState } from 'react';
import { sendSetupCode, type SetupProof } from '@/app/auth/passkey-actions';
import type { Traveler } from './platform-session';

export function ConfirmPasskeySetup({
  account,
  busy,
  onConfirm,
  cancel,
}: {
  account: Traveler;
  busy: boolean;
  onConfirm: (proof: SetupProof) => void;
  cancel: () => void;
}) {
  const [challenge, setChallenge] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  async function send() {
    setSending(true);
    setError('');
    try {
      const result = await sendSetupCode();
      if (result.challenge) setChallenge(result.challenge);
      else setError(result.error || 'Could not send the code. Please try again.');
    } catch {
      setError('Could not send the code. Please try again.');
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="tw-panel">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (busy || sending) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          form.reset();
          setError('');
          if (account.hasPassword) onConfirm({ password: String(data.get('password')) });
          else if (challenge)
            onConfirm({ email_code: { challenge_id: challenge, code: String(data.get('code')) } });
        }}
      >
        {account.hasPassword ? (
          <>
            <input type="hidden" autoComplete="username" value={account.email} />
            <label>
              Confirm your password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                maxLength={256}
                required
                disabled={busy}
              />
            </label>
          </>
        ) : (
          <>
            <small>Confirm your identity with a code sent to {account.email}.</small>
            {challenge && (
              <label>
                Eight-digit confirmation code
                <input
                  key={challenge}
                  name="code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  disabled={busy || sending}
                />
              </label>
            )}
            <button
              className="account-control"
              type="button"
              onClick={send}
              disabled={sending || busy}
            >
              {sending ? 'Sending…' : challenge ? 'Resend code' : 'Send confirmation code'}
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="profile-actions">
          {(account.hasPassword || challenge) && (
            <button className="tw-btn" disabled={busy || sending}>
              Confirm and continue
            </button>
          )}
          <button
            className="account-control"
            type="button"
            disabled={busy || sending}
            onClick={cancel}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
