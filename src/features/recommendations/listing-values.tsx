import type { ReactNode } from 'react';

export function display(value: unknown): ReactNode {
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return null;
    return /^https?:\/\//i.test(text) ? (
      <a href={text} target="_blank" rel="noopener noreferrer">
        {text}
      </a>
    ) : (
      text
    );
  }
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    const items = value.map(display).filter((item) => item !== null);
    return items.length ? (
      <ul>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    ) : null;
  }
  if (value && typeof value === 'object') {
    const rows = Object.entries(value).map(([key, item]) => detail(key.replaceAll('_', ' '), item));
    return rows.some(Boolean) ? <dl>{rows}</dl> : null;
  }
  return null;
}

export function detail(label: string, value: unknown) {
  const content = display(value);
  return content === null ? null : (
    <div key={label}>
      <dt>{label}</dt>
      <dd>{content}</dd>
    </div>
  );
}
