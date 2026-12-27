import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { ageField, countFields, disabledForParty } from '../design/travel-party';
import {
  changeGroup,
  choiceKey,
  preferenceIssue,
  type PreferenceSection,
} from './preference-fields';
import type { Edit, Planner } from './planner';
import { SectionCard, SettingsOptions, SettingsRow } from './section-controls';
import { icons, labels, preferenceSteps } from './trip-steps';

import './preference-categories.scss';

type PreferenceField = (typeof preferenceSteps)[PreferenceSection][number]['fields'][number];

function PreferenceOptions({
  category,
  field: { label, choices, kind },
  selected,
  disabled,
  error,
  change,
}: {
  category: string;
  field: PreferenceField;
  selected: string[];
  disabled: boolean;
  error?: string;
  change: (values: string[]) => boolean;
}) {
  const [draft, setDraft] = useState('');
  const key = choiceKey(draft);
  const multiple = kind === 'multi';
  const numeric = countFields.includes(label);
  const time = label === 'Earliest start' || label === 'Latest start';
  const duplicate = selected.some((item) => choiceKey(item) === key);
  const custom = selected.filter((value) => !choices.includes(value));
  function select(value: string) {
    return change(multiple ? [...selected, value] : [value]);
  }
  function remove(value: string) {
    change(selected.filter((item) => item !== value));
  }
  return (
    <fieldset disabled={disabled}>
      <legend>
        {label} <small>{multiple ? 'Choose any' : 'Choose one'}</small>
      </legend>
      {label === 'Party type' && (
        <p>Choose Family to include children or infants. Solo sets one adult and one room.</p>
      )}
      <SettingsOptions
        labels={choices}
        selected={selected}
        choose={(value) => (selected.includes(value) ? remove(value) : select(value))}
      />
      {custom.length > 0 && (
        <div className="account-options custom-choices">
          {custom.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={'Remove ' + value}
              onClick={() => remove(value)}
            >
              {value} <Icon name="close" size={14} />
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!key || duplicate) return;
          const saved = select(
            choices.find((choice) => choiceKey(choice) === key) ??
              draft.trim().replace(/\s+/g, ' '),
          );
          if (saved) setDraft('');
          event.currentTarget.querySelector('input')?.focus();
        }}
      >
        <input
          aria-label={category + ' – ' + label + ': other choice'}
          type={numeric ? 'number' : time ? 'time' : 'text'}
          min={numeric ? (label === 'Adults' || label === 'Rooms' ? 1 : 0) : undefined}
          max={numeric ? 100 : undefined}
          placeholder={
            numeric
              ? 'Enter a number'
              : label === ageField
                ? 'Ages, e.g. 3, 6'
                : 'Add another choice'
          }
          maxLength={label === 'Party type' ? 60 : 100}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button className="tw-btn" type="submit" disabled={!key || duplicate}>
          <Icon name="plus" size={16} /> Add
        </button>
      </form>
      {duplicate && <small role="status">Already selected.</small>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}

export function PreferenceCategories({
  data,
  edit,
  section,
  editNote,
}: {
  data: Planner;
  edit: Edit;
  section: PreferenceSection;
  editNote?: (title: string) => ReactNode;
}) {
  const { preferences } = data;
  const selections = data[section];
  const previous =
    section === 'interests'
      ? [...new Set((preferences.interests || '').split('|').filter(Boolean))]
      : [];
  const [errors, setErrors] = useState<Record<string, { field: string; issue: string }>>({});
  return (
    <SectionCard title={section === 'tripBasics' ? 'Trip basics' : 'Interests'}>
      <p>Open a category to select your preferences or add your own choices.</p>
      <div className="preference-categories">
        {preferenceSteps[section].map(({ name, fields, title }) => {
          const group = selections[name] ?? {};
          const choices = Object.values(group).flat();
          return (
            <details key={name}>
              <summary>
                <span className="category-icon">
                  <Icon name={icons[labels.indexOf(name)]} size={19} />
                </span>
                <span>
                  <strong>{title}</strong>
                  {choices.length > 0 && <small>{choices.join(' · ')}</small>}
                </span>
                {choices.length > 0 && <b>{choices.length}</b>}
                <Icon name="chevron" size={16} />
              </summary>
              {editNote && preferences[title] && (
                <SettingsRow title="Saved note" info={preferences[title]}>
                  {editNote(title)}
                </SettingsRow>
              )}
              {fields.map((field) => (
                <PreferenceOptions
                  key={field.label}
                  category={title}
                  field={field}
                  error={errors[name]?.field === field.label ? errors[name].issue : undefined}
                  disabled={
                    name === 'Travel party' &&
                    disabledForParty(field.label, group['Party type']?.[0])
                  }
                  selected={group[field.label] ?? []}
                  change={(values) => {
                    const updated = changeGroup(group, field.label, values);
                    const issue = preferenceIssue(name, updated);
                    setErrors({ ...errors, [name]: { field: field.label, issue } });
                    if (issue) return false;
                    const next = { ...selections, [name]: updated };
                    if (!Object.keys(updated).length) delete next[name];
                    edit({ [section]: next });
                    return true;
                  }}
                />
              ))}
            </details>
          );
        })}
        {previous.length > 0 && (
          <details>
            <summary>
              Previously saved interests <Icon name="chevron" size={16} />
            </summary>
            <p>
              These older choices are not linked to a trip filter. Select a category above to reuse
              them.
            </p>
            <SettingsOptions
              labels={previous}
              selected={previous}
              choose={(value) =>
                edit({
                  preferences: {
                    ...preferences,
                    interests: previous.filter((item) => item !== value).join('|'),
                  },
                })
              }
            />
          </details>
        )}
      </div>
    </SectionCard>
  );
}
