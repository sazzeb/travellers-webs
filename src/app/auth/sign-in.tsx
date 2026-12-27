'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { DeviceChallenge } from '@/features/auth/passkey-button';
import { trackGoogleNavigation } from '@/lib/request-progress';
import { DesignPrototype } from '@/features/design/design-prototype';
import { authenticate } from './actions';

import './sign-in.scss';

type Step = 'options' | 'email' | 'code' | 'password' | 'signup';

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path
        fill="#4285f4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2l6.4 4.9c3.8-3.5 6.3-8.6 6.3-14.8Z"
      />
      <path
        fill="#34a853"
        d="M24 44c5.4 0 10-1.8 13.3-4.7l-6.4-4.9c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4l-6.5 5A20 20 0 0 0 24 44Z"
      />
      <path fill="#fbbc05" d="M12.6 27.9a12.5 12.5 0 0 1 0-7.8l-6.5-5a20 20 0 0 0 0 17.8Z" />
      <path
        fill="#ea4335"
        d="M24 11.7c3 0 5.5 1 7.5 2.9l5.6-5.5A19.2 19.2 0 0 0 24 4a20 20 0 0 0-17.9 11.1l6.5 5c1.6-4.8 6.1-8.4 11.4-8.4Z"
      />
    </svg>
  );
}

export function SignIn({
  screen,
  googleError,
  verifyDevice,
  appleError,
  appleEnabled,
  revocationError,
  linkRequired,
}: {
  linkRequired?: boolean;
  revocationError?: boolean;
  screen: string;
  googleError: boolean;
  verifyDevice?: boolean;
  appleError?: boolean;
  appleEnabled?: boolean;
}) {
  const [step, setStep] = useState<Step>('options');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, start] = useTransition();
  const [signupFlow, setSignupFlow] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const validSignup = !!name.trim() && password.length >= 12 && password === confirmation;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 254;
  function show(next: Step) {
    setError('');
    setNotice('');
    setStep(next);
  }
  function send(mode: string, data = new FormData()) {
    if (pending) return;
    data.set('mode', mode);
    data.set('email', email.trim());
    data.set('screen', screen);
    data.set('challenge', challenge);
    data.set('code', code);
    if (mode === 'signup') {
      data.set('name', name.trim());
      data.set('password', password);
      data.set('confirmation', confirmation);
    }
    setError('');
    setNotice('');
    start(async () => {
      let result;
      try {
        result = await authenticate({ error: '', challenge }, data);
      } catch {
        setError('Could not reach TravelWise. Please try again.');
        return;
      }
      if (result.destination) {
        window.location.assign(result.destination);
        return;
      }
      if (result.verified) {
        setPassword('');
        setConfirmation('');
        setSignupFlow(false);
        setChallenge('');
        show('password');
        setNotice('Account verified. Sign in with your new password.');
        return;
      }
      if (result.error) {
        setError(result.error);
        return;
      }
      setChallenge(result.challenge);
      setCode('');
      setStep('code');
      if (step === 'code') setNotice('A new code was sent. Enter the latest code.');
    });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(
      step === 'code' ? (signupFlow ? 'verify-signup' : 'verify') : step,
      new FormData(event.currentTarget),
    );
  }
  const form = (
    <section className="tw-login">
      {verifyDevice ? (
        <DeviceChallenge />
      ) : step === 'options' ? (
        <>
          <p className="kicker">TRAVELWISE ACCOUNT</p>
          <h1>
            Your next trip
            <br />
            <em>starts here.</em>
          </h1>
          <p>Sign in to save your plans and pick up where you left off.</p>
          <button className="choice primary" onClick={() => show('email')}>
            <span aria-hidden="true">✉</span>Continue with email <b>→</b>
          </button>
          <div className="divider">or</div>
          <a
            className="choice provider"
            href={'/api/auth/google?screen=' + encodeURIComponent(screen)}
            onClick={(event) => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
                trackGoogleNavigation();
            }}
          >
            <GoogleIcon />
            Continue with Google
          </a>
          {revocationError && (
            <p role="alert">
              Signed out of this browser. Server revocation could not be confirmed. Sign in again to
              sign out of all devices.
            </p>
          )}
          {linkRequired && (
            <p role="alert">
              Sign in with your existing method first, then link Google or Apple in Personal
              information.
            </p>
          )}
          {googleError && (
            <p role="alert">Google sign-in is unavailable. Try again or continue with email.</p>
          )}
          <button
            className="choice apple"
            type="button"
            disabled={!appleEnabled}
            title={appleEnabled ? undefined : 'Apple sign-in is not configured'}
            onClick={() => window.location.assign('/api/auth/apple')}
          >
            <span aria-hidden="true" className="apple-mark" />
            Continue with Apple
          </button>
          {appleError && (
            <p role="alert">Apple sign-in was not completed. Try again or continue with email.</p>
          )}
          <button className="link" onClick={() => show('password')}>
            Sign in with a password
          </button>
          <hr />
          New to TravelWise?{' '}
          <button
            className="link"
            onClick={() => {
              setSignupFlow(true);
              show('signup');
            }}
          >
            Create an account
          </button>
        </>
      ) : (
        <form
          onSubmit={submit}
          aria-busy={pending}
          className={step === 'signup' ? 'signup-form' : undefined}
        >
          <fieldset disabled={pending}>
            <button
              type="button"
              className="back"
              disabled={pending}
              onClick={() => {
                if (step === 'code') show(signupFlow ? 'signup' : 'email');
                else {
                  setSignupFlow(false);
                  setPassword('');
                  setConfirmation('');
                  show('options');
                }
              }}
            >
              ←　Back
            </button>
            <p className="kicker">
              {step === 'code'
                ? 'EMAIL VERIFICATION  /  2 OF 2'
                : step === 'email'
                  ? 'EMAIL SIGN-IN  /  1 OF 2'
                  : step === 'signup'
                    ? 'TRAVELWISE ACCOUNT'
                    : 'PASSWORD SIGN-IN'}
            </p>
            <h2>
              {step === 'code'
                ? 'Check your email'
                : step === 'email'
                  ? 'What’s your email?'
                  : step === 'signup'
                    ? 'Create an account'
                    : 'Welcome back'}
            </h2>
            {step === 'code' ? (
              <>
                <p>Enter the eight-digit code sent to {email.trim()}.</p>
                <label className="code-boxes">
                  <span aria-hidden="true">
                    {Array.from({ length: 8 }, (_, i) => (
                      <i key={i}>{code[i] || '·'}</i>
                    ))}
                  </span>
                  <input
                    aria-label="Eight-digit verification code"
                    autoFocus
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    required
                  />
                </label>
              </>
            ) : (
              <>
                <p>
                  {step === 'email'
                    ? 'We’ll send an eight-digit code to this address.'
                    : step === 'signup'
                      ? 'Create your account, then verify your email.'
                      : 'Enter the email and password for your TravelWise account.'}
                </p>
                {step === 'signup' && (
                  <label>
                    Name
                    <input
                      autoComplete="name"
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </label>
                )}
                <label>
                  Email address
                  <input
                    type="email"
                    autoFocus
                    autoComplete="email"
                    value={email}
                    placeholder="you@example.com"
                    aria-invalid={!!email && !validEmail}
                    aria-describedby="email-hint"
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>
                <small id="email-hint" aria-live="polite">
                  {email && !validEmail
                    ? 'Enter a valid email address, like name@example.com.'
                    : ''}
                </small>
                {step === 'password' && (
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                )}
                {step === 'signup' && (
                  <>
                    <label>
                      Password
                      <input
                        type="password"
                        autoComplete="new-password"
                        minLength={12}
                        maxLength={256}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-describedby="password-hint"
                        required
                      />
                    </label>
                    <small id="password-hint" aria-live="polite">
                      {password.length < 12 ? 'Use at least 12 characters.' : ''}
                    </small>
                    <label>
                      Confirm password
                      <input
                        type="password"
                        autoComplete="new-password"
                        maxLength={256}
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        aria-invalid={!!confirmation && confirmation !== password}
                        aria-describedby="confirmation-hint"
                        required
                      />
                    </label>
                    <small id="confirmation-hint" aria-live="polite">
                      {confirmation && confirmation !== password ? 'Passwords do not match.' : ''}
                    </small>
                  </>
                )}
              </>
            )}
            <button
              className="choice primary submit"
              disabled={
                pending ||
                (step === 'code' ? code.length !== 8 : !validEmail) ||
                (step === 'signup' && !validSignup)
              }
            >
              {step === 'code'
                ? 'Verify code'
                : step === 'email'
                  ? 'Send code'
                  : step === 'signup'
                    ? 'Create account'
                    : 'Sign in'}{' '}
              <b>→</b>
            </button>
            {step === 'code' ? (
              <button
                type="button"
                className="link"
                disabled={pending}
                onClick={() => send(signupFlow ? 'signup' : 'email')}
              >
                Resend code
              </button>
            ) : (
              step === 'email' && (
                <button type="button" className="link" onClick={() => show('password')}>
                  Use a password instead
                </button>
              )
            )}
            {error && <p role="alert">{error}</p>}
            {step === 'password' && (
              <button type="button" className="link" onClick={() => show('email')}>
                Forgot your password? Sign in with an email code
              </button>
            )}
            {notice && <p role="status">{notice}</p>}
          </fieldset>
        </form>
      )}
    </section>
  );
  return <DesignPrototype initialScreen="7:1942" travelerName={null} accountForm={form} />;
}
