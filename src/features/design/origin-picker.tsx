'use client';

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import { locate } from './visitor-conditions';
import type { DesignAction, DesignVariables } from './types';

function saveOrigin(value: string, onAction: (actions: DesignAction[]) => void) {
  const values = {
    '61:5': value,
    '7:206': value,
    '61:6': !!value,
    '61:7': value === 'Missouri City, Texas',
    '61:8': false,
    '61:9': false,
    originInitialized: true,
  };
  onAction(
    Object.entries(values).map(([variable, value]) => ({ kind: 'SET_VARIABLE', variable, value })),
  );
}

export function OriginPicker({
  style,
  variables,
  onAction,
}: {
  style: CSSProperties;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const version = useRef(0);
  const invalidate = () => ++version.current;
  const input = useRef<HTMLInputElement>(null);
  const initialized = !!variables.originInitialized;
  const applyDefault = useEffectEvent((value: string) => saveOrigin(value, onAction));
  useEffect(() => {
    const token = invalidate();
    if (!initialized) {
      locate()
        .then(({ city, region }) => {
          if (version.current === token) applyDefault([city, region].filter(Boolean).join(', '));
        })
        .catch(() => {});
    }
    return () => {
      invalidate();
    };
  }, [initialized]);
  async function useCurrent() {
    const token = invalidate();
    setEditing(false);
    setStatus('Finding your location…');
    try {
      const { city, region } = await locate();
      if (version.current !== token) return;
      saveOrigin([city, region].filter(Boolean).join(', '), onAction);
      setOpen(false);
      setStatus('');
    } catch {
      if (version.current === token)
        setStatus('Location unavailable. Choose another location or try again.');
    }
  }
  function close() {
    setEditing(false);
    setOpen(false);
    setStatus('');
  }
  function save() {
    saveOrigin(draft.trim(), onAction);
    close();
  }
  return (
    <div
      className="origin-picker"
      style={{ ...style, position: 'absolute', overflow: 'visible', zIndex: open ? 5 : 1 }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          if (editing) save();
          else close();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <input
        ref={input}
        aria-label="Leaving from"
        placeholder="Travel from city/state"
        value={editing ? draft : variables['61:6'] ? String(variables['61:5']) : ''}
        onFocus={() => {
          // A pending default must not change the selection while typing or pasting.
          invalidate();
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          invalidate();
          setEditing(true);
          setOpen(true);
          setStatus('');
          setDraft(e.target.value);
        }}
        onKeyDown={(e) => {
          if (editing && e.key === 'Enter') {
            e.preventDefault();
            save();
          }
        }}
      />
      {open && (
        <div className="origin-options">
          <button type="button" onClick={useCurrent}>
            From my current locations
          </button>
          <button
            type="button"
            onClick={() => {
              invalidate();
              setEditing(true);
              setDraft('');
              setStatus('');
              input.current?.focus();
            }}
          >
            Choose another location
          </button>
          {editing && (
            <button className="origin-save" type="button" disabled={!draft.trim()} onClick={save}>
              Save
            </button>
          )}
          {status && <p role="status">{status}</p>}
        </div>
      )}
    </div>
  );
}
