'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { CSSProperties } from 'react';
import { DesignLayer } from './design-layer';
import {
  findBrief,
  locationStep,
  searchBlockReason,
  selectedGroups,
} from './trip-filter-selection';
import { destinationActions } from './destination-selection';
import { DestinationPicker } from './destination-picker';
import { DestinationSearch } from './destination-search';
import { submitTrip } from './trip-search-request';
import { stageGuestSearch } from './guest-search';
import { saveSearch } from '../recommendations/search-result';
import { currentSearchesPath } from '../account/sections';
import { useDesignPrototype } from './use-design-prototype';
import { useDiscover } from './use-discover';
import { EventContext, useEventPool } from './weekly-events';
import { StayContext, useStayFeed } from './weekly-stays';
import { bindPlannerDialog, bindPlannerHome, plannerPicks } from './planner-layout';
import type { DesignAction, DesignLayer as Layer, DesignVariables } from './types';

import './design-prototype.scss';

import { SiteHeader } from '@/components/layout/site-header';
import { useDisplayTheme } from '../account/use-display-theme';

const AuthFieldGuide = dynamic(() => import('../auth/auth-field-guide'));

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

export function PrototypeDialog({
  layer,
  originForm,
  dark,
  variables,
  onAction,
  onClose,
  suppressTimers,
}: {
  layer: Layer;
  originForm?: Layer;
  dark?: boolean;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
  onClose: () => void;
  suppressTimers?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const goingTo = layer.name.endsWith(' · Going to');
  const scale = useCanvasScale(layer.style.width, 32);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    if (goingTo) element?.querySelector('input')?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [goingTo]);
  return (
    <dialog
      ref={dialog}
      className={goingTo ? 'design-dialog place-dialog' : 'design-dialog'}
      data-dark={dark ?? layer.name.startsWith('Dark')}
      aria-label={goingTo ? 'Going to' : layer.name}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && layer.overlay?.closeOutside) onClose();
      }}
      style={
        {
          width: goingTo ? layer.style.width : layer.style.width * scale,
          height: goingTo ? 'fit-content' : layer.style.height * scale,
          '--design-overlay-background': layer.overlay?.background ?? 'transparent',
        } as CSSProperties
      }
    >
      {goingTo ? (
        <DestinationSearch
          form={originForm}
          variables={variables}
          onAction={onAction}
          onClose={onClose}
        />
      ) : (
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
      )}
    </dialog>
  );
}

export function DesignPrototype({
  initialScreen = '7:996',
  initialOverlay,
  accountForm,
  owner,
  dark: savedTheme,
  travelerName,
  photoUrl,
  scope = '',
}: {
  initialScreen?: string;
  initialOverlay?: string;
  accountForm?: React.ReactNode;
  owner?: string;
  dark?: boolean;
  travelerName?: string | null;
  photoUrl?: string;
  scope?: string;
}) {
  const dark = useDisplayTheme(owner, savedTheme);
  const prototype = useDesignPrototype(initialScreen, scope, false, owner ? dark : undefined);
  const discovery = useDiscover(prototype.screen);
  const home = prototype.screen?.id === '7:996' || prototype.screen?.id === '7:3221';
  const stays = useStayFeed(home);
  const events = useEventPool(home);
  const pending = useRef<AbortController | null>(null);
  const [notice, setNotice] = useState('');
  const [searching, setSearching] = useState(false);
  const [destinationStep, setDestinationStep] = useState<DesignAction[] | null>(null);
  useEffect(() => {
    const closePicker = () => setDestinationStep(null);
    window.addEventListener('popstate', closePicker);
    return () => window.removeEventListener('popstate', closePicker);
  }, []);
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
      setSearching(false);
      setNotice('');
    },
    [prototype.variables, prototype.screen],
  );
  const { screen: currentScreen, execute } = prototype;
  const scale = useCanvasScale(prototype.screen?.style.width ?? 1440);
  const opened = useRef(false);
  useEffect(() => {
    if (initialOverlay && currentScreen && !opened.current) {
      opened.current = true;
      execute([{ kind: 'INTERNAL_NODE', target: initialOverlay, navigation: 'OVERLAY' }]);
    }
  }, [initialOverlay, currentScreen, execute]);
  if (!prototype.screen && prototype.error && accountForm)
    return <div className="tw-login-fallback">{accountForm}</div>;
  if (!prototype.screen)
    return (
      <div className="design-loading" data-theme={dark ? 'dark' : 'light'} role="status">
        {prototype.error || 'Loading TravelWise…'}
      </div>
    );
  const picks = plannerPicks(events.cards ?? [], stays.cards ?? [], discovery.shopping ?? []);
  const screen = home
    ? bindPlannerHome(discovery.screen ?? prototype.screen, picks)
    : prototype.screen;
  const brief = findBrief(screen);
  const locations =
    brief && locationStep(selectedGroups(brief, prototype.variables), prototype.variables);
  const country = locations?.picker;
  function advance(actions: DesignAction[]) {
    if (country) setDestinationStep(actions);
    else if (locations) setNotice(locations.issue);
  }
  const search = async () => {
    if (travelerName === null && !scope) {
      try {
        stageGuestSearch(screen, prototype.variables);
        window.location.assign('/auth');
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Could not keep your trip filters.');
      }
      return;
    }
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSearching(true);
    setNotice('Searching for trips…');
    try {
      const result = await submitTrip(screen, prototype.variables, controller.signal);
      if (controller.signal.aborted) return;
      const id = saveSearch(result, scope);
      try {
        sessionStorage.setItem(
          'travelwise:trip-filters',
          JSON.stringify({
            scope,
            screen: screen.id,
            variables: prototype.variables,
          }),
        );
      } catch {
        /* Saving the filters is optional once results have been saved. */
      }
      window.location.assign(currentSearchesPath(id));
    } catch (error) {
      if (!controller.signal.aborted)
        setNotice(error instanceof Error ? error.message : 'Trip search failed.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setSearching(false);
      }
    }
  };
  const form =
    accountForm &&
    screen.children?.find((child) => child.name === 'Account form · Sign-in options');
  const guide = screen.children?.find((child) =>
    /^Auth \/ (Light|Dark) \/ Kyoto destination postcard$/.test(child.name),
  );
  const live = travelerName !== undefined;
  const hero = screen.children?.find((child) => child.name === 'Jumbotron');
  const navigation = hero?.children ?? screen.children ?? [];
  const activate = (label: string) => {
    const click = navigation
      .find((item) => item.name === label)
      ?.interactions?.find((i) => i.event === 'ON_CLICK');
    if (click) prototype.execute(click.actions);
  };
  // Some original navigation layers include a one-pixel bottom border.
  const content = (child: Layer) =>
    child !== form &&
    child !== guide &&
    (!live || child.style.top >= 85 || child.style.height > 86);
  const children = screen.children
    ?.filter(content)
    .map((child) =>
      live && child === hero ? { ...child, children: child.children?.filter(content) } : child,
    );
  return (
    <StayContext.Provider value={home ? stays : null}>
      <EventContext.Provider value={home ? events : null}>
        {live && (
          <SiteHeader
            name={travelerName}
            photoUrl={photoUrl}
            dark={dark}
            navigate={hero ? activate : undefined}
          />
        )}
        {notice && (
          <div className="design-error trip-search-notice" role="status">
            {notice}
            <button
              type="button"
              onClick={() => {
                pending.current?.abort();
                setNotice('');
              }}
            >
              {searching ? 'Cancel' : 'Dismiss'}
            </button>
          </div>
        )}
        {prototype.error && (
          <div className="design-error" role="alert">
            {prototype.error}
          </div>
        )}
        <div
          className={form ? 'design-viewport tw-access' : 'design-viewport'}
          data-theme={screen.name.includes('Dark') ? 'dark' : 'light'}
          data-screen-id={screen.id}
          aria-busy={prototype.loading}
          style={{
            width: screen.style.width * scale,
            height: screen.style.height * scale,
            marginTop: live ? -85 * scale : undefined,
          }}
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
              layer={live || form || guide ? { ...screen, children } : screen}
              variables={prototype.variables}
              onAction={prototype.execute}
              onSearch={search}
              onContinue={locations?.issue ? advance : undefined}
              searchBlocked={
                searching ? 'Searching for trips…' : searchBlockReason(screen, prototype.variables)
              }
              suppressTimers={prototype.reviewMode}
              root
            />
            {form && (
              <div className="design-layer tw-access-form" style={form.style}>
                {accountForm}
              </div>
            )}
            {guide && <AuthFieldGuide style={{ ...guide.style, position: 'absolute' }} />}
          </div>
        </div>
        {country && destinationStep && (
          <DestinationPicker
            guest={travelerName === null && !scope}
            key={country.code}
            country={country}
            variables={prototype.variables}
            dark={screen.name.includes(' · Dark · ')}
            onClose={() => setDestinationStep(null)}
            onConfirm={(region, cities, regionSymbol) => {
              setDestinationStep(null);
              execute([
                ...destinationActions(country.code, region, cities, regionSymbol),
                ...destinationStep,
              ]);
            }}
          />
        )}
        {prototype.overlays.map((layer, index) => (
          <PrototypeDialog
            key={`${index}-${layer.id}`}
            originForm={screen.children?.find(
              (child) => child.name === 'Origin & destination · Form',
            )}
            layer={
              home ? bindPlannerDialog(discovery.overlay(layer), picks) : discovery.overlay(layer)
            }
            variables={prototype.variables}
            onAction={prototype.execute}
            onClose={prototype.closeOverlay}
            suppressTimers={prototype.reviewMode}
          />
        ))}
      </EventContext.Provider>
    </StayContext.Provider>
  );
}
