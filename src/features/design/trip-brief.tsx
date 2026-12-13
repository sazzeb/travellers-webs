import { evaluateExpression } from './expressions';
import { partyFieldDisabled } from './travel-party';
import type { DesignAction, DesignLayer, DesignVariables } from './types';

type Choice = { row: DesignLayer; label: string; flag?: string };
type Subgroup = { continent?: Choice; choices: Choice[] };

export function TripBrief({ layer, variables, onAction }: {
  layer: DesignLayer; variables: DesignVariables; onAction: (actions: DesignAction[]) => void;
}) {
  const groups = new Map<string, Map<string, Subgroup>>();
  for (const row of layer.children ?? []) {
    const visible = row.bindings?.find(binding => binding.field === 'VISIBLE');
    if (visible && !evaluateExpression(visible.value, variables)) continue;
    const value = row.children?.find(child => child.type === 'TEXT' && child.name !== row.name && child.text !== '×');
    if (!value) continue;
    const bound = value.bindings?.find(binding => binding.field === 'TEXT_DATA');
    const label = bound ? String(evaluateExpression(bound.value, variables)) : value.text;
    if (!label) continue;
    const country = row.name.trim().match(/^(.+?)\s*›\s*Country$/);
    const isContinent = row.name === 'Continent';
    const [category, field = ''] = row.name.split(' · ');
    if (category === 'Travel party' && partyFieldDisabled(field, variables)) continue;
    const title = country || isContinent ? 'Destinations' : category;
    const subtitle = country ? country[1].trim() : isContinent ? label : field;
    const sections = groups.get(title) ?? new Map<string, Subgroup>();
    groups.set(title, sections);
    const group = sections.get(subtitle) ?? { choices: [] };
    sections.set(subtitle, group);
    const code = row.children?.find(child => child.name.startsWith('country-map-'))?.name.slice(-2);
    const flag = code && Array.from(code, letter => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join('');
    const choice = { row, label, flag };
    if (isContinent) group.continent = choice;
    else group.choices.push(choice);
  }

  function remove({row, label}: Choice) {
    const actions = row.children?.find(child => child.name.startsWith('Remove '))?.interactions?.find(action => action.event === 'ON_CLICK')?.actions;
    return actions && <button type="button" aria-label={'Remove ' + label} onClick={() => onAction(actions)}>×</button>;
  }

  return <div className="grouped-trip-brief">
    {Array.from(groups, ([title, sections]) => <section key={title}>
      <h3>{title}</h3>
      {Array.from(sections, ([subtitle, group]) => <div key={subtitle}>
        {subtitle && <div className="brief-line brief-subtitle"><h4>{subtitle}</h4>{group.continent && remove(group.continent)}</div>}
        {group.choices.length > 0 && <ul>{group.choices.map(choice => <li key={choice.row.key} className="brief-line">
          <span>{choice.flag && <span aria-hidden="true">{choice.flag} </span>}{choice.label}</span>{remove(choice)}
        </li>)}</ul>}
      </div>)}
    </section>)}
  </div>;
}
