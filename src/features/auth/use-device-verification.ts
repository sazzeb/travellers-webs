import { useState } from 'react';
import {
  beginPasskey,
  finishPasskey,
  type Operation,
  type SetupProof,
} from '@/app/auth/passkey-actions';
import {
  decodeBase64Url,
  credentialDescriptor,
  serializeCredential,
} from './passkey-serialization';

export const verificationExplanation =
  'Use Face ID or Touch ID on Apple devices, Windows Hello, or Android face or fingerprint unlock. Your device may offer its PIN or screen lock instead.';

export function useDeviceVerification() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  async function verify(operation: Operation, proof?: SetupProof) {
    if (busy) return;
    setError('');
    setNotice('');
    if (!window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials) {
      setError('Use a browser that supports device verification over HTTPS.');
      return;
    }
    setBusy(true);
    try {
      const register = operation === 'register';
      if (
        register &&
        PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable &&
        !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
      ) {
        setError('Set up a screen lock, fingerprint or face recognition on this device first.');
        return;
      }
      const { publicKey, token, error } = await beginPasskey(operation, proof);
      if (error || !publicKey) {
        setError(error || 'Start sign-in again.');
        return;
      }
      const key = register
        ? await navigator.credentials.create({
            publicKey: PublicKeyCredential.parseCreationOptionsFromJSON?.(publicKey) ?? {
              ...publicKey,
              challenge: decodeBase64Url(publicKey.challenge),
              user: { ...publicKey.user, id: decodeBase64Url(publicKey.user.id) },
              excludeCredentials: publicKey.excludeCredentials?.map(credentialDescriptor),
            },
          })
        : await navigator.credentials.get({
            publicKey: PublicKeyCredential.parseRequestOptionsFromJSON?.(publicKey) ?? {
              ...publicKey,
              challenge: decodeBase64Url(publicKey.challenge),
              allowCredentials: publicKey.allowCredentials?.map(credentialDescriptor),
            },
          });
      if (!(key instanceof PublicKeyCredential)) throw new Error();
      const result = await finishPasskey(operation, token, serializeCredential(key));
      if (result.error) setError(result.error);
      else if (result.signedIn) location.replace('/account');
      else if (result.disabled) {
        setCode('');
        setNotice('Two-step verification is off.');
      } else if (result.recovery) {
        setCode(result.recovery);
        return true;
      }
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Device verification was cancelled or timed out. Try again.'
          : e instanceof DOMException && e.name === 'InvalidStateError'
            ? 'This device is already registered. Use the saved passkey instead.'
            : 'Device verification failed. Check your screen lock and browser settings, then try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    error,
    verify,
    code,
    setCode,
    notice,
    reset: () => {
      setError('');
      setNotice('');
    },
  };
}
