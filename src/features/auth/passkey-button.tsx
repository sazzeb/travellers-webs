'use client';

import { useState } from 'react';
import { beginPasskey, finishPasskey } from '@/app/auth/passkey-actions';
import { Icon } from '@/components/ui/icon';

export function PasskeyButton({ register = false }: { register?: boolean }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function run() {
    if (busy) return;
    if (
      !window.PublicKeyCredential?.parseRequestOptionsFromJSON ||
      !window.PublicKeyCredential?.parseCreationOptionsFromJSON
    ) {
      setMessage('Use a browser that supports passkeys over a secure connection.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const operation = register ? 'register' : 'login';
      const challenge = await beginPasskey(operation);
      if (!challenge) throw new Error();
      const credential = register
        ? await navigator.credentials.create({
            publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(challenge.publicKey),
          })
        : await navigator.credentials.get({
            publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(challenge.publicKey),
          });
      if (
        !(credential instanceof PublicKeyCredential) ||
        !(await finishPasskey(operation, challenge.token, credential.toJSON()))
      )
        throw new Error();
      if (register) setMessage('Passkey added.');
      else location.replace('/account');
    } catch {
      setMessage(
        register
          ? 'Passkey not added. Sign in again and retry within 10 minutes.'
          : 'Passkey sign-in was not completed. Try again or use another sign-in option.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className={register ? 'tw-btn' : 'choice provider'}
        disabled={busy}
        onClick={run}
      >
        <Icon name="shield" />
        {busy ? 'Waiting for passkey…' : register ? 'Add a passkey' : 'Continue with a passkey'}
      </button>
      {message && <p role="status">{message}</p>}
    </>
  );
}
