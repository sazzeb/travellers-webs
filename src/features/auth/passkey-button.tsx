'use client';

import { useState } from 'react';
import { recoverDevice } from '@/app/auth/passkey-actions';
import { Icon } from '@/components/ui/icon';
import type { Traveler } from './platform-session';
import { useDeviceVerification, verificationExplanation } from './use-device-verification';
import { ConfirmPasskeySetup } from './confirm-passkey-setup';

export function DeviceSettings({ account }: { account: Traveler }) {
  const { busy, error, verify, code, setCode, notice, reset } = useDeviceVerification();
  const [setup, setSetup] = useState<'enable' | 'register'>();
  function select(operation?: 'enable' | 'register') {
    reset();
    setSetup(operation);
  }
  const enabled = account.deviceVerification;
  return (
    <section className="device-settings" aria-label="Two-step verification">
      <div className="device-heading">
        <Icon name="shield" />
        <strong>Two-step verification</strong>
        <span>{enabled ? 'On' : 'Off'}</span>
      </div>
      <p>Confirm your identity after signing in with email, password, Google or Apple.</p>
      <small>{verificationExplanation} Your biometric data stays on your device.</small>
      {code ? (
        <div className="device-recovery" role="status">
          <strong>Save your one-time recovery code</strong>
          <code>{code}</code>
          <small>
            Keep it somewhere safe, separate from this device. It won’t be shown again. Previous
            codes no longer work.
          </small>
          <button className="account-control" onClick={() => setCode('')}>
            I’ve saved my code
          </button>
        </div>
      ) : setup ? (
        <ConfirmPasskeySetup
          account={account}
          busy={busy}
          cancel={() => select()}
          onConfirm={async (proof) => {
            if (await verify(setup, proof)) setSetup(undefined);
          }}
        />
      ) : (
        <>
          {!enabled && <small>Setup gives you a recovery code and signs out other sessions.</small>}
          <div className="profile-actions">
            {!enabled && account.hasPasskey && (
              <button className="tw-btn" disabled={busy} onClick={() => select('enable')}>
                Enable with saved passkey
              </button>
            )}
            <button
              className={enabled ? 'account-control' : 'tw-btn'}
              disabled={busy}
              onClick={() => {
                if (
                  !enabled ||
                  confirm(
                    'Adding a device replaces your recovery code and signs out other sessions. Continue?',
                  )
                )
                  select('register');
              }}
            >
              {enabled ? 'Add another device' : 'Set up device verification'}
            </button>
            {enabled && (
              <>
                <button
                  className="account-control"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Replace your recovery code and sign out other sessions?'))
                      void verify('renew');
                  }}
                >
                  New recovery code
                </button>
                <button
                  className="account-control"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        'Turn off two-step verification and remove all registered devices from TravelWise?',
                      )
                    )
                      void verify('disable');
                  }}
                >
                  Turn off
                </button>
              </>
            )}
          </div>
        </>
      )}
      {busy && <small role="status">Waiting for your device…</small>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

export function DeviceChallenge() {
  const { verify, busy, error } = useDeviceVerification();
  const [recover, setRecover] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <>
      <p className="kicker">TWO-STEP VERIFICATION</p>
      <h2>{recover ? 'Use a recovery code' : 'Verify your identity'}</h2>
      {recover ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get('code'));
            setWaiting(true);
            setMessage('');
            try {
              const result = await recoverDevice(code);
              if (result) setMessage(result);
              else location.replace('/account/security?recovered=1');
            } catch {
              setMessage('Could not verify the code. Try again.');
            } finally {
              setWaiting(false);
            }
          }}
        >
          <p>
            Using this code removes registered devices, signs out other sessions and turns off
            two-step verification. Set it up again after signing in.
          </p>
          <label>
            One-time recovery code
            <input name="code" required maxLength={64} autoComplete="off" spellCheck={false} />
          </label>
          <button className="choice primary" disabled={waiting}>
            Recover account
          </button>
          {message && <p role="alert">{message}</p>}
        </form>
      ) : (
        <>
          <p>{verificationExplanation}</p>
          <button className="choice primary" disabled={busy} onClick={() => verify('login')}>
            <Icon name="shield" />
            {busy ? 'Waiting for your device…' : 'Verify with your device'}
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      )}
      <button className="link" disabled={busy || waiting} onClick={() => setRecover(!recover)}>
        {recover ? 'Use my device' : 'Use a recovery code'}
      </button>
      <button className="link" disabled={busy || waiting} onClick={() => location.replace('/auth')}>
        Start sign-in again
      </button>
    </>
  );
}
