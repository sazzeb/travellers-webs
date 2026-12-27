import Link from 'next/link';
import type { ReactNode } from 'react';
import { SectionCard, SettingsRow, SectionColumns, createSettingsDialog } from './section-controls';
import { PreferenceCategories } from './preference-categories';
import type { TripFields } from '../design/trip-filter-selection';
import { TripsSection } from './trips-section';
import { WalletSection } from './wallet-section';
import { Companions } from './companions';
import { EsimPage } from '../esim/esim-page';
import { TripPrivacy } from './invitation-access';
import { PersonalDetails } from './personal-information';
import { SignInSettings, LinkedAccounts } from './account-security';
import { ActivityReminders } from './activity-reminders';
import { HelpCenter } from './help-center';
import type { PanelProps } from './section-props';

import './section-layout.scss';

import './invitations.scss';

export function SectionLayout(props: PanelProps & { content: ReactNode; side: ReactNode }) {
  const { section, data, edit, account, trip, content, side } = props;
  const prefs = data.preferences;
  const set = (key: string, value: string) => edit({ preferences: { ...prefs, [key]: value } });
  const field = (key: string, type = 'text', label = 'Edit') =>
    createSettingsDialog(
      label,
      key,
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set(key, String(new FormData(e.currentTarget).get('value')).trim());
        }}
      >
        <label>
          {key}
          <input name="value" type={type} defaultValue={prefs[key]} maxLength={100} />
        </label>
        <button className="tw-btn">Save</button>
      </form>,
    );
  function setting(title: string, info: string, enabled = false) {
    const payment = title === 'Payment reminders';
    return (
      <SettingsRow key={title} title={title} info={info}>
        <button
          role="switch"
          aria-label={title}
          aria-checked={payment ? data.reminders : prefs[title] === 'yes'}
          disabled={!enabled}
          title={enabled ? 'Saved on this device' : 'Not connected'}
          onClick={() =>
            payment
              ? edit({ reminders: !data.reminders })
              : set(title, prefs[title] === 'yes' ? '' : 'yes')
          }
        />
      </SettingsRow>
    );
  }
  const panel = <div className="tw-card tw-panel">{content}</div>;
  const secondary = <div className="tw-card tw-panel">{side}</div>;
  const tripLink = (
    <Link className="account-control" href="/account/trips">
      Open
    </Link>
  );
  if (section === 'trips') return <TripsSection {...props} panel={panel} />;
  if (section === 'wallet')
    return (
      <WalletSection {...props} goalEditor={field('Savings goal (USD)', 'number', 'Edit goal')} />
    );
  if (section === 'profile')
    return (
      <SectionColumns
        left={
          <>
            <PersonalDetails account={account} />
            <LinkedAccounts account={account} />
          </>
        }
        right={
          <>
            <SignInSettings account={account} />
            <SectionCard title="Privacy">
              <SettingsRow
                icon="lock"
                title="Profile visibility"
                info="Choose what your companions can see."
              >
                <Link className="account-control" href="/account/privacy">
                  Review
                </Link>
              </SettingsRow>
            </SectionCard>
          </>
        }
      />
    );
  if (section === 'preferences') {
    const summary = (fields: TripFields) => {
      const count = Object.values(fields)
        .flatMap((group) => Object.values(group))
        .flat().length;
      return count + (count === 1 ? ' selection' : ' selections');
    };
    return (
      <SectionColumns
        left={<PreferenceCategories data={data} edit={edit} section="interests" />}
        right={
          <>
            <SectionCard title="Travel needs">
              {setting('Step-free access', 'Prioritize accessible routes', true)}
              {setting('Quiet rooms', 'Prefer quieter accommodation', true)}
              <SettingsRow
                title="Food & allergies"
                info={prefs['Food & allergies'] || 'No preferences'}
              >
                {field('Food & allergies')}
              </SettingsRow>
              <p>Confirm accessibility and allergens with the venue before booking.</p>
            </SectionCard>
            <PreferenceCategories data={data} edit={edit} section="tripBasics" editNote={field} />
            {panel}
            <SectionCard title="Your selections">
              <p>
                Saved on this device. You can apply trip basics and interests separately when
                searching.
              </p>
              <SettingsRow title="Trip basics" icon="suitcase" info={summary(data.tripBasics)} />
              <SettingsRow title="Interests & needs" icon="heart" info={summary(data.interests)} />
            </SectionCard>
          </>
        }
      />
    );
  }
  if (section === 'notifications')
    return (
      <SectionColumns
        left={
          <>
            <ActivityReminders account={account} trips={props.currentTrips} trip={trip} />
            <SectionCard title="Other notifications">
              {setting('Booking changes', 'Schedule changes and cancellations')}
              {setting('Payment reminders', 'Show upcoming bills on the overview', true)}
              {setting('Travel check-ins', 'Reminders during your trip')}
              {setting('Weekend ideas', 'Suggestions based on your interests')}
              {setting('Push notifications', 'Device alerts')}
            </SectionCard>
          </>
        }
        right={
          <SectionCard title="Delivery schedule">
            <SettingsRow
              title="00:15"
              info="All activities for the day, with times and locations"
              icon="calendar"
            />
            <SettingsRow
              title="1 hour before"
              info="Next activity, location and directions"
              icon="clock"
            />
            <SettingsRow
              title="15 minutes before"
              info="Final reminder with directions"
              icon="bell"
            />
            <p>
              Times follow the destination. Activity reminders include overnight alerts and are not
              silenced by quiet hours.
            </p>
            <SettingsRow title="Quiet hours" info={prefs['Quiet hours'] || 'Off'} icon="moon">
              {field('Quiet hours')}
            </SettingsRow>
          </SectionCard>
        }
      />
    );
  if (section === 'privacy')
    return (
      <SectionColumns
        left={
          <>
            <TripPrivacy scope={account.scope ?? ''} hidden={data.hidden} />
            <SectionCard title="Privacy">
              {setting('Recap links', 'Allow link sharing for future recaps')}
              {setting('Use my preferences', 'Give the assistant access to travel preferences')}
              {content}
            </SectionCard>
          </>
        }
        right={secondary}
      />
    );
  if (section === 'security')
    return (
      <SectionColumns left={<SignInSettings account={account} securityPage />} right={secondary} />
    );
  if (section === 'connections')
    return (
      <SectionColumns
        left={
          <>
            <LinkedAccounts account={account} />
            <SectionCard title="Connected services">
              {setting('Calendar', 'Sync itinerary and booking dates')}
              {setting('Device wallet', 'Add tickets and passes')}
              {setting('Offline records', 'Keep a travel copy on this device')}
            </SectionCard>
          </>
        }
        right={secondary}
      />
    );
  if (section === 'friends')
    return (
      <SectionColumns
        left={
          <>
            <Companions {...props} />
            <SectionCard title="Group plans">
              <SettingsRow title={trip?.destination || 'Your trips'} icon="suitcase">
                {tripLink}
              </SettingsRow>
              {field('Suggested activity', 'text', '+ Suggest an activity')}
              {prefs['Suggested activity'] && <p>{prefs['Suggested activity']}</p>}
            </SectionCard>
          </>
        }
        right={
          <>
            <SectionCard title="Sharing">
              <p>
                Accept an invitation, then wait for the organizer to approve access. Open an
                approved trip to plan together or manage trip funds.
              </p>
              <p>Removing a contact does not revoke access. Use Revoke access on the invitation.</p>
              <Link href="/account/privacy" className="account-control">
                Review privacy
              </Link>
            </SectionCard>
          </>
        }
      />
    );
  if (section === 'esim') return <EsimPage trips={props.currentTrips} hidden={data.hidden} />;
  if (section === 'help')
    return (
      <HelpCenter
        owner={account.id}
        draft={prefs.Question}
        clearDraft={() => set('Question', '')}
      />
    );
  return <SectionColumns left={panel} right={secondary} />;
}
