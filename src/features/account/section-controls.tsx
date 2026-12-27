import { useState, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';

export function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="tw-card">
      <div className="tw-between">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SettingsRow({
  title,
  info,
  icon,
  children,
}: {
  title: string;
  info?: string;
  icon?: string;
  children?: ReactNode;
}) {
  return (
    <div className="account-row">
      {icon && (
        <span>
          <Icon name={icon} />
        </span>
      )}
      <div>
        <strong>{title}</strong>
        {info && <small>{info}</small>}
      </div>
      {children}
    </div>
  );
}

function EditDialog({
  closeOnSubmit,
  label,
  title,
  children,
}: {
  label: string;
  closeOnSubmit: boolean;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="account-control"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {label}
      </button>
      <dialog className="account-edit" aria-label={title} ref={ref} onClose={() => setOpen(false)}>
        <div className="tw-between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        <div
          className="tw-panel"
          onSubmit={(e) => {
            if (e.defaultPrevented && closeOnSubmit) ref.current?.close();
          }}
        >
          {open && children}
        </div>
      </dialog>
    </>
  );
}

export function SettingsOptions({
  labels,
  selected,
  choose,
}: {
  labels: string[];
  selected: string[];
  choose: (value: string) => void;
}) {
  return (
    <div className="account-options">
      {labels.map((label) => (
        <button key={label} aria-pressed={selected.includes(label)} onClick={() => choose(label)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function SectionColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="tw-summary">
      <div className="tw-stack">{left}</div>
      <div className="tw-stack">{right}</div>
    </div>
  );
}
export const createSettingsDialog = (
  label: string,
  title: string,
  body: ReactNode,
  closeOnSubmit = true,
) => <EditDialog {...{ label, title, closeOnSubmit }}>{body}</EditDialog>;
