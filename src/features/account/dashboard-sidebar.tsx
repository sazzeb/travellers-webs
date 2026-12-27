import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { signOut } from '@/app/auth/actions';
import { Icon } from '@/components/ui/icon';
import { accountPath, sections } from './sections';
import { type Planner, type Section, type Edit } from './planner';

export function DashboardSidebar({
  section,
  data,
  edit,
}: {
  section: Section;
  data: Planner;
  edit: Edit;
}) {
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    const dialog = drawer.current!;
    dialog.showModal();
    const desktop = window.matchMedia('(min-width: 1021px)');
    const close = () => dialog.close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [open]);
  const links = (
    <>
      <nav aria-label="Workspace" id="account-links">
        {sections.map(([id, label, icon]) => (
          <div key={id} className={id === 'profile' ? 'settings-start' : undefined}>
            {id === 'profile' && <h2>Account settings</h2>}
            <Link
              href={accountPath(id)}
              title={label}
              aria-label={label}
              onClick={() => drawer.current?.close()}
              aria-current={id === section ? 'page' : undefined}
            >
              <Icon name={icon} size={19} />
              <span>{label}</span>
            </Link>
          </div>
        ))}
      </nav>
      <form action={signOut}>
        <button aria-label="Sign out" title="Sign out">
          <Icon name="logout" size={19} />
          <span>Sign out</span>
        </button>
      </form>
    </>
  );
  return (
    <>
      <aside className="tw-rail" aria-label="Account navigation">
        <div className="rail-head">
          <span>Workspace</span>
          <button
            className="desktop-rail"
            aria-controls="account-links"
            aria-expanded={!data.collapsed}
            onClick={() => edit({ collapsed: !data.collapsed })}
            aria-label={data.collapsed ? 'Expand workspace' : 'Collapse workspace'}
          >
            <Icon name={data.collapsed ? 'fold' : 'close'} />
          </button>
          <button
            className="mobile-rail"
            aria-controls="workspace-drawer"
            aria-expanded={open}
            aria-label="Show navigation labels"
            onClick={() => setOpen(true)}
          >
            <Icon name="fold" />
          </button>
        </div>
        {!open && links}
      </aside>
      <dialog
        id="workspace-drawer"
        className="tw-drawer"
        ref={drawer}
        aria-label="Workspace"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) drawer.current?.close();
        }}
      >
        {open && (
          <div className="tw-rail">
            <div className="rail-head">
              <span>Workspace</span>
              <button onClick={() => drawer.current?.close()} aria-label="Close workspace">
                <Icon name="close" />
              </button>
            </div>
            {links}
          </div>
        )}
      </dialog>
    </>
  );
}
