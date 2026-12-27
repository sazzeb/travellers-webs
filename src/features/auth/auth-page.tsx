'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTravel } from '@/components/providers/travel-provider';
import { Icon } from '@/components/ui/icon';
import { photos } from '@/data/catalog';
import { Modal } from '@/components/ui/primitives';

type AuthScreen =
  | 'options'
  | 'email'
  | 'code'
  | 'password'
  | 'forgot'
  | 'reset-sent'
  | 'new-password'
  | 'create'
  | 'welcome'
  | 'apple'
  | 'passkey';

export function AuthPage() {
  const { update, notify } = useTravel();
  const router = useRouter();
  const [screen, setScreen] = useState<AuthScreen>('options');
  const [email, setEmail] = useState('traveler@example.com');
  const [name, setName] = useState('Sample Traveler');
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const [help, setHelp] = useState(false);
  const [codeCreated, setCodeCreated] = useState(0);
  const go = (next: AuthScreen) => {
    setScreen(next);
    setError('');
  };
  const signIn = () => {
    update((s) => ({
      ...s,
      profile: {
        name: name.trim() || 'Sample Traveler',
        email,
        notifications: false,
        pace: 'Unhurried',
      },
    }));
    go('welcome');
  };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    if (screen === 'email' || screen === 'create') {
      setCodeCreated(Date.now());
      go('code');
    }
    if (screen === 'code') {
      if (Date.now() - codeCreated > 300000) {
        setError('This demo code has expired. Request another below.');
        return;
      }
      if (data.get('code') !== '123456') {
        setError('That code doesn’t match. Use the demo code 123456.');
        return;
      }
      signIn();
    }
    if (screen === 'password') {
      if (data.get('password') !== 'travelwise-demo')
        setError('Use the demo password: travelwise-demo');
      else signIn();
    }
    if (screen === 'forgot') go('reset-sent');
    if (screen === 'new-password') {
      if (data.get('password') !== data.get('confirmation')) {
        setError('The passwords don’t match. Please try again.');
        return;
      }
      notify('Demo reset complete. No password was stored or changed.');
      go('options');
    }
  }
  const titles: Record<AuthScreen, string> = {
    options: 'Your next trip starts here.',
    email: 'A little closer to your next adventure.',
    code: 'Check your demo code.',
    password: 'Welcome back.',
    forgot: 'Let’s get you back in.',
    'reset-sent': 'Your next step is ready.',
    'new-password': 'A fresh start.',
    create: 'Make room for possibility.',
    welcome: 'Good to have you here.',
    apple: 'Continue with Apple.',
    passkey: 'A simpler way to sign in.',
  };
  return (
    <div className="container">
      <div className="auth-layout">
        <div className="auth-photo" style={{ backgroundImage: `url(${photos.kyoto})` }}>
          <span className="destination-tag">KYOTO, JAPAN</span>
          <div>
            <p className="eyebrow">A little further from ordinary</p>
            <h2>
              Somewhere new.
              <br />
              <em>Something you.</em>
            </h2>
            <p>Keep your next adventure close.</p>
          </div>
        </div>
        <section className="auth-form">
          <p className="eyebrow">Your travel story, continued</p>
          <h1>{titles[screen]}</h1>
          <p className="muted mt-5 mb-7">
            Interactive demo sign-in. No real credentials, email, Apple account, or passkey is used.
          </p>
          {screen === 'options' ? (
            <div className="form-stack">
              <button className="button w-full" onClick={() => go('email')}>
                Continue with email <Icon name="arrow" />
              </button>
              <button className="button apple-button" onClick={() => go('apple')}>
                Continue with Apple
              </button>
              <button className="button secondary" onClick={() => go('passkey')}>
                <Icon name="shield" /> Continue with passkey
              </button>
              <div className="auth-divider">or</div>
              <button className="text-link justify-center" onClick={() => go('password')}>
                Sign in with a password
              </button>
              <p className="muted text-center text-xs">
                New around here?{' '}
                <button className="text-link" onClick={() => go('create')}>
                  Create a demo account
                </button>
              </p>
            </div>
          ) : screen === 'welcome' ? (
            <div className="form-stack">
              <div className="panel lilac">
                <Icon name="check" size={30} />
                <h3 className="mt-4">Your notebook is waiting.</h3>
                <p className="muted mt-3">Let’s turn some good ideas into good plans.</p>
              </div>
              <button className="button" onClick={() => router.push('/account')}>
                Open my workspace <Icon name="arrow" />
              </button>
            </div>
          ) : screen === 'apple' || screen === 'passkey' ? (
            <div className="form-stack">
              <div className="panel">
                <Icon name={screen === 'apple' ? 'user' : 'shield'} size={30} />
                <p className="muted mt-4">
                  {screen === 'apple'
                    ? 'Apple sign-in requires a configured identity provider. Try the local demo account to preview the next screen.'
                    : 'Real passkeys require a server challenge and verified credentials. This preview opens a local demo profile only.'}
                </p>
              </div>
              <button className="button" onClick={signIn}>
                Use demo profile
              </button>
              <button
                className="button secondary"
                onClick={() => {
                  go('options');
                  notify('Sign-in canceled.');
                }}
              >
                Cancel
              </button>
            </div>
          ) : screen === 'reset-sent' ? (
            <div className="form-stack">
              <p>
                No email was sent. In a connected application, a secure reset link would go to{' '}
                {email}.
              </p>
              <button className="button" onClick={() => go('new-password')}>
                Preview reset form
              </button>
            </div>
          ) : (
            <form className="form-stack" onSubmit={submit}>
              {screen === 'create' && (
                <label>
                  Your name
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </label>
              )}
              {['email', 'password', 'forgot', 'create'].includes(screen) && (
                <label>
                  Email address
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </label>
              )}
              {screen === 'code' && (
                <>
                  <p className="muted">
                    No message was sent to {email}. Enter <strong>123456</strong> to explore the
                    demo.
                  </p>
                  <label>
                    Six-digit demo code
                    <input
                      name="code"
                      required
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      autoComplete="one-time-code"
                      placeholder="123456"
                    />
                  </label>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setCodeCreated(Date.now());
                      setError('');
                      notify('Demo code renewed: 123456');
                    }}
                  >
                    Request another demo code
                  </button>
                </>
              )}
              {['password', 'new-password'].includes(screen) && (
                <>
                  <label>
                    {screen === 'password' ? 'Demo password' : 'Example new password'}
                    <input
                      name="password"
                      required
                      type={visible ? 'text' : 'password'}
                      minLength={8}
                      autoComplete="off"
                      placeholder={
                        screen === 'password' ? 'travelwise-demo' : 'Use a fictional password'
                      }
                    />
                  </label>
                  <label className="flex-row items-center">
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={(e) => setVisible(e.target.checked)}
                    />
                    Show password
                  </label>
                  {screen === 'password' && (
                    <button type="button" className="text-link" onClick={() => go('forgot')}>
                      Forgot your password?
                    </button>
                  )}
                </>
              )}
              {screen === 'new-password' && (
                <label>
                  Confirm example password
                  <input
                    name="confirmation"
                    required
                    minLength={8}
                    type={visible ? 'text' : 'password'}
                    autoComplete="off"
                  />
                </label>
              )}
              {error && (
                <p role="alert" className="error-text">
                  {error}
                </p>
              )}
              <button className="button" type="submit">
                {screen === 'forgot'
                  ? 'Preview reset request'
                  : screen === 'code'
                    ? 'Verify demo code'
                    : 'Continue'}{' '}
                <Icon name="arrow" />
              </button>
            </form>
          )}
          {screen !== 'options' && screen !== 'welcome' && (
            <button className="text-link mt-7" onClick={() => go('options')}>
              ← All sign-in options
            </button>
          )}
          <div className="auth-help">
            <span>Your plans. Your pace. Your privacy.</span>
            <button className="text-link" onClick={() => setHelp(true)}>
              Need help?
            </button>
          </div>
        </section>
      </div>
      {help && (
        <Modal title="A little help getting started" onClose={() => setHelp(false)}>
          <p className="muted">
            This is a frontend demo. Use any fictional email with code <strong>123456</strong>, or
            the password <strong>travelwise-demo</strong>. A demo profile is stored in this browser.
            No real authentication or password storage occurs.
          </p>
        </Modal>
      )}
    </div>
  );
}
