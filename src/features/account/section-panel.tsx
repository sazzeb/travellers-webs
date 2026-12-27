'use client';

import { useState, useTransition } from 'react';
import { updateTheme } from '@/app/account/actions';
import type { PanelProps } from './section-props';
import { SectionLayout } from './section-layout';
import { TripSidebar } from './trip-sidebar';
import { SectionInfo } from './section-info';

type SectionDisplayProps = PanelProps & { previewTheme: (dark: boolean) => void };

function ThemeSwitch({ account, data, previewTheme }: SectionDisplayProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  return (
    <>
      <label className="tw-check">
        Dark theme
        <input
          type="checkbox"
          role="switch"
          checked={data.dark}
          disabled={pending}
          onChange={(event) => {
            const dark = event.target.checked;
            setError('');
            startTransition(async () => {
              previewTheme(dark);
              try {
                const result = await updateTheme(account.id, dark);
                if (result.error) setError(result.error);
              } catch {
                setError('Could not save your theme. Please try again.');
              }
            });
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function SectionContent(props: SectionDisplayProps) {
  const { section, data, edit } = props;
  function toggle(key: 'hidden' | 'compact' | 'reminders', text: string) {
    return (
      <label className="tw-check">
        {text}
        <input
          type="checkbox"
          role="switch"
          checked={data[key]}
          onChange={() => edit({ [key]: !data[key] })}
        />
      </label>
    );
  }
  switch (section) {
    case 'profile':
      return null;
    case 'trips':
      return <TripSidebar {...props} />;
    case 'wallet':
    case 'friends':
    case 'esim':
      return null;
    case 'preferences':
      return (
        <>
          <h2>Display preferences</h2>
          <ThemeSwitch {...props} />
          {toggle('compact', 'Compact itinerary without thumbnails')}
        </>
      );
    case 'notifications':
      return (
        <>
          <h2>Notifications</h2>
          {toggle('reminders', 'Show payment reminders on the overview')}
          <p>Payment reminders appear on your overview.</p>
        </>
      );
    case 'privacy':
      return <>{toggle('hidden', 'Hide wallet amounts')}</>;
    case 'connections':
      return null;
    case 'security':
      return null;
    default:
      return null;
  }
}

export function SectionPanel(props: SectionDisplayProps) {
  return (
    <div className="account-sections">
      <SectionLayout
        key={props.section}
        {...props}
        content={<SectionContent {...props} />}
        side={<SectionInfo {...props} />}
      />
    </div>
  );
}
