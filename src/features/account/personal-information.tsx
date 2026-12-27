'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useActionState, useRef, useState } from 'react';
import { updateProfile } from '@/app/account/actions';
import type { Traveler } from '@/features/auth/platform-session';
import { type ProfileFeedback, FeedbackMessage } from './profile-feedback';
import { cropProfilePhoto } from './profile-photo';

import './personal-information.scss';

export function PersonalDetails({ account }: { account: Traveler }) {
  const picker = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(account.phone ?? '');
  const [edited, setEdited] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [status, action, pending] = useActionState(
    async (previous: ProfileFeedback, data: FormData) => {
      const result = await updateProfile(previous, data);
      if (result.success) {
        setPreview(undefined);
        setName(name.trim());
        setPhone(result.phone ?? '');
        setEdited(false);
      }
      setShowResult(true);
      return result;
    },
    {},
  );
  const photo = preview === undefined ? account.photoUrl : preview;
  const busy = processing || pending;
  async function selectPhoto(file: File) {
    setProcessing(true);
    setEdited(true);
    setError('');
    try {
      setPreview(await cropProfilePhoto(file));
    } catch {
      setError('Choose a readable JPG, PNG or WebP image up to 5 MB.');
    } finally {
      setProcessing(false);
    }
  }
  return (
    <section className="tw-card tw-panel personal-details">
      <h2>Personal details</h2>
      <form
        action={action}
        onChange={() => {
          setEdited(true);
          setShowResult(false);
        }}
      >
        <input type="hidden" name="owner" value={account.id} />
        {preview !== undefined && (
          <input type="hidden" name="photo" value={preview?.split(',')[1] ?? ''} />
        )}
        <div className="profile-picture">
          <div className="profile-portrait">
            {photo ? (
              <Image unoptimized src={photo} width={88} height={88} alt="Profile photo" />
            ) : (
              account.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase()
            )}
          </div>
          <div>
            <strong>Profile photo</strong>
            <small>JPG, PNG or WebP · Up to 5 MB</small>
            <input
              hidden
              ref={picker}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose profile photo"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void selectPhoto(file);
              }}
            />
            <div className="profile-actions">
              <button
                className="account-control"
                disabled={busy}
                type="button"
                onClick={() => picker.current?.click()}
              >
                {processing ? 'Preparing…' : photo ? 'Change photo' : 'Upload photo'}
              </button>
              {photo && (
                <button
                  type="button"
                  className="tw-remove"
                  disabled={busy}
                  onClick={() => {
                    setPreview(null);
                    setShowResult(false);
                    setEdited(true);
                    setError('');
                  }}
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <label>
          Display name
          <input
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
            readOnly={pending}
          />
        </label>
        <label>
          Sign-in email
          <input type="email" value={account.email} readOnly />
        </label>
        <div>
          <label>
            Phone number
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 202 555 0123"
              maxLength={40}
              readOnly={pending}
              aria-describedby="contact-hint"
            />
          </label>
          <small id="contact-hint">
            Include your country code. Manage verified text reminders separately in{' '}
            <Link href="/account/notifications">Notifications</Link>.
          </small>
        </div>
        <div className="profile-actions">
          <button className="tw-btn" disabled={busy || !!error}>
            {pending ? 'Saving…' : 'Save changes'}
          </button>
          {edited && (
            <button
              type="button"
              className="account-control"
              disabled={busy}
              onClick={() => {
                setName(account.name);
                setPhone(account.phone ?? '');
                setPreview(undefined);
                setError('');
                setEdited(false);
                setShowResult(false);
              }}
            >
              Reset
            </button>
          )}
        </div>
        {showResult && !pending && <FeedbackMessage {...status} />}
      </form>
    </section>
  );
}
