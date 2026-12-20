'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { DesignLayer } from './design-layer';
import { canSearch } from './trip-brief';
import { submitTrip } from './trip-search-request';
import { saveSearch } from '../recommendations/search-result';
import { useDesignPrototype } from './use-design-prototype';
import type { DesignAction, DesignLayer as Layer, DesignVariables } from './types';
import './design-prototype.scss';

function useCanvasScale(width: number, inset = 0) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const update = () => setScale(Math.min(1, (window.innerWidth - inset) / width));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [width, inset]);
  return scale;
}

function PrototypeDialog({
  layer,
  variables,
  onAction,
  onClose,
  suppressTimers,
}: {
  layer: Layer;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
  onClose: () => void;
  suppressTimers?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scale = useCanvasScale(layer.style.width, 32);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="design-dialog"
      aria-label={layer.name}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && layer.overlay?.closeOutside) onClose();
      }}
      style={
        {
          width: layer.style.width * scale,
          height: layer.style.height * scale,
          '--design-overlay-background': layer.overlay?.background ?? 'transparent',
        } as CSSProperties
      }
    >
      <div
        className="design-canvas"
        style={{
          transform: `scale(${scale})`,
          width: layer.style.width,
          height: layer.style.height,
        }}
      >
        <DesignLayer
          layer={layer}
          variables={variables}
          onAction={onAction}
          suppressTimers={suppressTimers}
          root
        />
      </div>
    </dialog>
  );
}

export function DesignPrototype({
  initialScreen = '7:996',
  initialOverlay,
  accountForm,
  accountControl,
}: {
  initialScreen?: string;
  initialOverlay?: string;
  accountForm?: React.ReactNode;
  accountControl?: React.ReactNode;
}) {
  const prototype = useDesignPrototype(initialScreen);
  const pending = useRef<AbortController | null>(null);
  const [notice, setNotice] = useState('');
  const [searching, setSearching] = useState(false);
  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
    setSearching(false);
    setNotice('');
  }, [prototype.variables, prototype.screen]);
  const { screen: currentScreen, execute } = prototype;
  const scale = useCanvasScale(prototype.screen?.style.width ?? 1440);
  const opened = useRef(false);
  useEffect(() => {
    if (initialOverlay && currentScreen && !opened.current) {
      opened.current = true;
      execute([{ kind: 'INTERNAL_NODE', target: initialOverlay, navigation: 'OVERLAY' }]);
    }
  }, [initialOverlay, currentScreen, execute]);
  if (!prototype.screen)
    return (
      <div className="design-loading" role="status">
        {prototype.error || 'Loading TravelWise…'}
      </div>
    );
  const screen = prototype.screen;
  const search = async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSearching(true);
    setNotice('Searching for trips…');
    try {
      const result = await submitTrip(screen, prototype.variables, controller.signal);
      if (controller.signal.aborted) return;
      const id = saveSearch(result);
      history.replaceState({
        ...history.state,
        tripFilterSnapshot: { screen: screen.id, variables: prototype.variables },
      }, '');
      window.location.assign('/search/recommendations?result=' + id);
    } catch (error) {
      if (!controller.signal.aborted)
        setNotice(error instanceof Error ? error.message : 'Trip search failed.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setSearching(false);
      }
    }
  }
  const accountSlot = accountControl && screen.children?.find(child => child.name === 'Account access');
  const form = accountForm && screen.children?.find(child => child.name === 'Account form · Sign-in options');
  return (
    <>
      {notice && <div className="design-error trip-search-notice" role="status">
        {notice}
        <button type="button" onClick={() => {
          pending.current?.abort();
          setNotice('');
        }}>{searching ? 'Cancel' : 'Dismiss'}</button>
      </div>}
      {prototype.error && (
        <div className="design-error" role="alert">
          {prototype.error}
        </div>
      )}
      <div
        className="design-viewport"
        data-screen-id={screen.id}
        aria-busy={prototype.loading}
        style={{ width: screen.style.width * scale, height: screen.style.height * scale }}
      >
        <div
          className="design-canvas"
          style={{
            width: screen.style.width,
            height: screen.style.height,
            transform: `scale(${scale})`,
          }}
        >
          <DesignLayer
            layer={form ? { ...screen, children: screen.children?.filter(child => child !== form) } : screen}
            variables={prototype.variables}
            onAction={prototype.execute}
            onSearch={search}
            searchReady={!searching && canSearch(screen, prototype.variables)}
            suppressTimers={prototype.reviewMode}
            root
          />
          {form && <div className="design-layer" style={form.style}>{accountForm}</div>}
          {accountSlot && <div className="design-layer signed-in-control" style={accountSlot.style}>{accountControl}</div>}
        </div>
      </div>
      {prototype.overlays.map((layer, index) => (
        <PrototypeDialog
          key={`${index}-${layer.id}`}
          layer={layer}
          variables={prototype.variables}
          onAction={prototype.execute}
          onClose={prototype.closeOverlay}
          suppressTimers={prototype.reviewMode}
        />
      ))}
    </>
  );
}
