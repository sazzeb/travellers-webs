import { evaluateExpression } from './expressions';
import type { DesignAction, DesignLayer, DesignVariables } from './types';

// The field and its shortcut buttons share the same actions and trip-brief bindings.
export function FilterStepField({
  field,
  options,
  variables,
  disabled,
  onAction,
}: {
  field: DesignLayer;
  options: DesignLayer[];
  variables: DesignVariables;
  disabled: boolean;
  onAction: (actions: DesignAction[]) => void;
}) {
  const display = field.children?.find((child) => child.type === 'TEXT');
  const binding = display?.bindings?.find((item) => item.field === 'TEXT_DATA');
  const value = binding ? String(evaluateExpression(binding.value, variables)) : display?.text;
  const choices = options.map((option) => ({
    label: option.name.slice('Option · '.length),
    actions: option.interactions?.find((item) => item.event === 'ON_CLICK')?.actions,
  }));
  return (
    <select
      className="filter-step-field"
      style={field.style}
      aria-label={field.name.slice('Field · '.length)}
      disabled={disabled}
      value={value ?? ''}
      onChange={(event) => {
        const choice = choices.find((item) => item.label === event.target.value);
        if (choice?.actions) onAction(choice.actions);
      }}
    >
      {!choices.some((choice) => choice.label === value) && (
        <option disabled value={value ?? ''}>
          {value}
        </option>
      )}
      {choices.map((choice) => (
        <option key={choice.label} value={choice.label}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}
