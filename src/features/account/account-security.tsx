import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useState } from 'react';
import { changePassword, disconnectProvider } from '@/app/account/actions';
import type { Traveler } from '@/features/auth/platform-session';
import { DeviceSettings } from '@/features/auth/passkey-button';
import { SectionCard, SettingsRow } from './section-controls';
import { type ProfileFeedback, FeedbackMessage } from './profile-feedback';

export function PasswordSettings({ account }: { account: Traveler }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [status, action, pending] = useActionState(
    async (previous: ProfileFeedback, data: FormData) => {
      const result = await changePassword(previous, data);
      setVisible(false);
      if (result.success) setOpen(false);
      return result;
    },
    {},
  );
  return (
    <>
      <SettingsRow
        icon="lock"
        title="Password"
        info={account.hasPassword ? 'Password set' : 'Not set'}
      >
        <button
          type="button"
          aria-expanded={open}
          className="account-control"
          disabled={pending}
          onClick={() => {
            setVisible(false);
            setOpen(!open);
          }}
        >
          {open ? 'Cancel' : account.hasPassword ? 'Change password' : 'Set password'}
        </button>
      </SettingsRow>
      {open ? (
        <div className="tw-panel password-fields">
          <form action={action}>
            <input type="hidden" name="owner" value={account.id} />
            <input autoComplete="username" type="email" value={account.email} hidden readOnly />
            {account.hasPassword && (
              <label>
                Current password
                <input
                  type={visible ? 'text' : 'password'}
                  name="current"
                  autoComplete="current-password"
                  maxLength={256}
                  required
                />
              </label>
            )}
            <label>
              New password
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                required
              />
            </label>
            <label>
              Confirm new password
              <input
                type={visible ? 'text' : 'password'}
                name="confirmation"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                required
              />
            </label>
            <button
              type="button"
              className="profile-toggle"
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? 'Hide passwords' : 'Show passwords'}
            </button>
            <small>Use 12–256 characters. Saving signs you out on other devices.</small>
            {status.error && !pending && <FeedbackMessage error={status.error} />}
            <button className="tw-btn" disabled={pending}>
              {pending ? 'Saving…' : 'Save password'}
            </button>
          </form>
        </div>
      ) : (
        <FeedbackMessage success={status.success} />
      )}
    </>
  );
}

function LinkedProviderRow({
  provider,
  account,
}: {
  provider: 'google' | 'apple';
  account: Traveler;
}) {
  const failed = useSearchParams().get('error') === provider;
  const [status, action, pending] = useActionState(disconnectProvider, {});
  const name = provider === 'google' ? 'Google' : 'Apple';
  const connected = account[`${provider}Linked`];
  const available = account[`${provider}Available`];
  return (
    <div>
      <SettingsRow
        icon="plug"
        title={name}
        info={connected ? 'Connected' : available ? 'Not connected' : 'Not configured'}
      >
        {connected ? (
          <form
            action={action}
            onSubmit={(e) => {
              if (!confirm('Remove ' + name + ' sign-in from your TravelWise account?'))
                e.preventDefault();
            }}
          >
            <input type="hidden" name="owner" value={account.id} />
            <input type="hidden" name="provider" value={provider} />
            <button
              className="account-control"
              disabled={pending}
              aria-label={'Disconnect ' + name}
            >
              {pending ? 'Disconnecting…' : 'Disconnect'}
            </button>
          </form>
        ) : (
          <form method="post" action={'/api/auth/' + provider}>
            <button className="account-control" disabled={!available}>
              Link {name}
            </button>
          </form>
        )}
      </SettingsRow>
      {failed && !connected && (
        <p role="alert">
          {name} was not linked. Sign in again and use your verified TravelWise email.
          {provider === 'apple' && ' Choose Share My Email instead of Hide My Email.'}
        </p>
      )}
      <FeedbackMessage {...status} />
    </div>
  );
}

export function LinkedAccounts({ account }: { account: Traveler }) {
  return (
    <section className="tw-card tw-panel linked-accounts">
      <h2>Linked accounts</h2>
      <p>
        Link Google or Apple to sign in to this account without changing your email or creating a
        new profile.
      </p>
      <LinkedProviderRow provider="google" account={account} />
      <LinkedProviderRow provider="apple" account={account} />
      {(!account.googleLinked || !account.appleLinked) && (
        <small>
          Link within 10 minutes of signing in. Use {account.email}.
          {!account.appleLinked && ' For Apple, choose Share My Email.'}
        </small>
      )}
    </section>
  );
}

export function SignInSettings({
  account,
  securityPage = false,
}: {
  account: Traveler;
  securityPage?: boolean;
}) {
  const recovered = useSearchParams().get('recovered') === '1';
  return (
    <SectionCard title="Sign-in & security">
      {recovered && !account.deviceVerification && (
        <p role="status">
          Account recovered. Set up two-step verification again on a trusted device.
        </p>
      )}
      <PasswordSettings account={account} />
      <DeviceSettings account={account} />
      {!securityPage && (
        <SettingsRow title="Devices & sessions" info="Manage where you’re signed in">
          <Link className="account-control" href="/account/security">
            Manage
          </Link>
        </SettingsRow>
      )}
    </SectionCard>
  );
}
