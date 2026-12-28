'use client';

import { memo, useEffect } from 'react';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { flagEmoji } from '@/components/ui/country-flag';
import { evaluateExpression } from './expressions';
import { TripDates } from './trip-dates';
import { TripBudget } from './trip-budget';
import { FilterStepField } from './filter-step-field';
import { TripBrief } from './trip-brief';
import { partyFieldDisabled } from './travel-party';
import { OriginPicker } from './origin-picker';
import { VisitorPostcardText } from './visitor-postcard';
import { PostcardPhoto } from './postcard-photo';
import { LandmarkBanner } from './landmark-banner';
import { WeeklyStays, WeeklyStayProvider } from './weekly-stays';
import { WeeklyStayMap } from './weekly-stay-map';
import { WeeklyEvents } from './weekly-events';
import { searchedPlaces } from './destination-selection';
import type { DesignAction, DesignLayer as Layer, DesignVariables } from './types';

interface LayerProps {
  layer: Layer;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
  root?: boolean;
  suppressTimers?: boolean;
  disabled?: boolean;
  filterOption?: boolean;
  onSearch?: () => void;
  onContinue?: (actions: DesignAction[]) => void;
  searchBlocked?: string;
}

export const DesignLayer = memo(function DesignLayer({
  layer,
  variables,
  onAction,
  root,
  suppressTimers,
  disabled,
  filterOption,
  onSearch,
  onContinue,
  searchBlocked,
}: LayerProps) {
  // The original photograph opened the Lisbon guide, unrelated to a visitor's country.
  const click =
    layer.name === 'Lisbon street photograph'
      ? undefined
      : layer.interactions?.find((item) => item.event === 'ON_CLICK');
  const timer = layer.interactions?.find((item) => item.event === 'AFTER_TIMEOUT');
  useEffect(() => {
    if (!timer || suppressTimers) return;
    const timeout = window.setTimeout(
      () => onAction(timer.actions),
      Math.max(0, (timer.timeout ?? 0.8) * 1000),
    );
    return () => window.clearTimeout(timeout);
  }, [timer, onAction, suppressTimers]);

  const visibility = layer.bindings?.find((binding) => binding.field === 'VISIBLE');
  if (visibility && !evaluateExpression(visibility.value, variables)) return null;
  const textBinding = layer.bindings?.find((binding) => binding.field === 'TEXT_DATA');
  let text = textBinding ? String(evaluateExpression(textBinding.value, variables)) : layer.text;
  if (onSearch && text === 'Start with the basics or jump to a preference. Every step is optional.')
    text =
      'Required: origin & destination, dates & duration, travel party, accommodation and at least two interests.';
  if (text === 'Choose departure and return dates, or continue if your dates are open.')
    text = 'Choose both departure and return dates before searching.';
  if (layer.key === '7:996/7:1001/7:497' || layer.key === '7:3221/7:3226/7:2722')
    text = 'Select a rate on the map to see the stay.';
  const changed = text !== layer.text;
  const searchButton =
    onSearch && layer.children?.some((child) => /^Review trip(?:\s*→)?$/i.test(child.text ?? ''));
  const style: CSSProperties = { ...layer.style };
  if (layer.key === '7:996/7:1001/7:498' || layer.key === '7:3221/7:3226/7:2723') {
    return <WeeklyStayMap layer={layer} />;
  }
  if (layer.key === '7:996/7:1003' || layer.key === '7:3221/7:3228') {
    return <WeeklyEvents style={style} layerId={layer.id} />;
  }
  if (layer.key === '7:996/7:1002' || layer.key === '7:3221/7:3227') {
    return <WeeklyStays style={style} layerId={layer.id} />;
  }
  const searchLocked = searchButton && !!searchBlocked;
  if (searchLocked)
    Object.assign(style, { filter: 'grayscale(1)', opacity: 0.5, cursor: 'not-allowed' });
  if (root) {
    style.position = 'relative';
    style.left = 0;
    style.top = 0;
  }
  if (
    layer.name === 'Scrollable Dates & duration controls' &&
    layer.children?.some((child) => child.name === 'Departure date · Input')
  ) {
    return <TripDates style={style} variables={variables} onAction={onAction} />;
  }

  if (layer.name === 'Leaving from · Input') {
    return <OriginPicker style={style} variables={variables} onAction={onAction} />;
  }

  if (layer.name === 'Field · Region, city or neighborhood') {
    const label = 'Region, city or neighborhood';
    const valueKey = '61:281';
    const visibleKey = '61:282';
    const active = variables[visibleKey];
    const update = (value: string) => {
      const presetKeys = ['61:283', '61:284', '61:285', '61:286', '61:287'];
      const selected = !!value.trim();
      const changes = {
        ...Object.fromEntries(presetKeys.map((key) => [key, false])),
        [valueKey]: selected ? value : 'Choose region, city or neighborhood',
        [visibleKey]: selected,
      };
      onAction(
        Object.entries(changes).map(([variable, value]) => ({
          kind: 'SET_VARIABLE',
          variable,
          value,
        })),
      );
    };
    return (
      <input
        type="text"
        className="filter-step-field"
        style={style}
        aria-label={label}
        placeholder={label}
        maxLength={120}
        value={active ? String(variables[valueKey]) : ''}
        onChange={(event) => update(event.target.value)}
        onBlur={(event) => {
          const value = event.target.value;
          if (value !== value.trim()) update(value.trim());
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.currentTarget.blur();
            onAction([{ kind: 'CLOSE' }]);
          }
        }}
      />
    );
  }

  if (layer.name === 'Selected choices · automatic vertical layout') {
    return <TripBrief layer={layer} variables={variables} onAction={onAction} />;
  }

  const countryCode = /^country-map-([A-Z]{2})$/.exec(layer.name)?.[1];
  if (countryCode) {
    const flag = flagEmoji(countryCode);
    return (
      <span
        aria-hidden="true"
        className="design-layer design-country-flag"
        style={{ ...style, fontSize: layer.style.height }}
      >
        {flag}
      </span>
    );
  }
  const partyControls = layer.name === 'Scrollable Travel party controls';
  const placesSelected =
    layer.name === 'Scrollable Origin & destination controls' &&
    searchedPlaces(variables).length > 0;
  const filterControls =
    /^Scrollable .+ controls$/.test(layer.name) &&
    !['Scrollable Origin & destination controls', 'Scrollable Dates & duration controls'].includes(
      layer.name,
    );
  const selection = filterOption
    ? layer.children
        ?.find((child) => child.name.startsWith('Selected · '))
        ?.bindings?.find((binding) => binding.field === 'VISIBLE')
    : undefined;
  let partyField = 'Party type';
  const content = (
    <>
      {layer.fills?.map((fill, index) => {
        const paperSurface =
          fill.color === 'rgba(251,250,247,1)' || fill.color === 'rgba(248,246,242,1)';
        return (
          <span
            key={index}
            aria-hidden="true"
            className={paperSurface ? 'design-fill design-paper' : 'design-fill'}
            style={{
              backgroundColor: paperSurface ? undefined : fill.color,
              backgroundImage: fill.image ? `url("${fill.image}")` : undefined,
              opacity: fill.opacity,
            }}
          />
        );
      })}
      {/* These SVG files contain the original vector geometry from the supplied archive. */}
      {layer.vector && (
        <span
          aria-hidden="true"
          className="design-vector"
          style={{ backgroundImage: `url("${layer.vector}")` }}
        />
      )}
      {onSearch && /^Review trip(?:\s*→)?$/i.test(text ?? '') ? (
        <span className="design-dynamic-text">Search now</span>
      ) : (
        text !== undefined &&
        (layer.lines?.length && !changed ? (
          layer.lines.map((line, index) => (
            <span
              key={index}
              className="design-text-line"
              style={{ left: line.x, top: line.y, lineHeight: `${line.height}px` }}
            >
              {line.text}
            </span>
          ))
        ) : (
          <span className="design-dynamic-text">{text}</span>
        ))
      )}
      {layer.children?.map((child, index, siblings) => {
        if (layer.key === '7:996/7:997/7:230' || layer.key === '7:3221/7:3222/7:2455') {
          if (child.name.startsWith('Eixample from above'))
            return <LandmarkBanner key={child.key} style={child.style} />;
          // The photo now owns its country badge, pin and both caption lines.
          if (
            ['Spain', 'map-pin', 'Eixample, Barcelona', '41.39° N   /   2.17° E'].includes(
              child.name,
            )
          )
            return null;
        }
        if (child.name === 'Need help signing in?' || child.name === 'Photography & map credits')
          return null;
        if (
          placesSelected &&
          !/^(Leaving from|Going to|Departure airports & region)/.test(child.name)
        )
          return null;
        if (layer.name === 'Budget & currency · Form') {
          if (child.name === 'Scrollable Budget & currency controls') {
            return <TripBudget key={child.key} variables={variables} onAction={onAction} />;
          }
          if (!['Actions divider', 'Back', 'Continue'].includes(child.name)) return null;
        }
        if (partyControls && child.type === 'TEXT') partyField = child.name;
        const fieldDisabled = partyControls && partyFieldDisabled(partyField, variables);
        if (filterControls && child.name.startsWith('Field · ')) {
          const options = [];
          for (let next = index + 1; siblings[next]?.name.startsWith('Option · '); next++) {
            options.push(siblings[next]);
          }
          if (options.length)
            return (
              <FilterStepField
                key={child.key}
                field={child}
                options={options}
                variables={variables}
                disabled={fieldDisabled}
                onAction={onAction}
              />
            );
        }
        if (
          layer.name === 'Destination postcard · Lisbon' &&
          child.name.startsWith('Ride a tram through Baixa')
        ) {
          return <VisitorPostcardText key={child.key} layer={child} field="culture" />;
        }
        if (layer.name === 'Portuguese azulejo postage stamp' && child.name === 'PORTUGAL') {
          return <VisitorPostcardText key={child.key} layer={child} field="country" postal />;
        }
        if (layer.name === 'Lisboa postmark' && child.name === 'LISBOA') {
          return <VisitorPostcardText key={child.key} layer={child} field="city" postal />;
        }
        if (layer.name === 'Destination postcard · Lisbon' && child.name === 'Lisbon.') {
          return <VisitorPostcardText key={child.key} layer={child} field="city" />;
        }
        if (layer.name === 'Destination postcard · Lisbon' && child.name === 'Open Lisbon guide') {
          return (
            <Link
              key={child.key}
              className="design-layer postcard-guides"
              style={child.style}
              href="/guides"
            >
              Explore city guides <span aria-hidden="true">↗</span>
            </Link>
          );
        }
        if (layer.name === 'Lisbon street photograph') {
          if (child.name === 'Lisbon tram · Unsplash') {
            return (
              <PostcardPhoto key={child.key} style={{ ...child.style, position: 'absolute' }} />
            );
          }
          if (child.name === 'Lisboa, Portugal') {
            return <VisitorPostcardText key={child.key} layer={child} field="region" />;
          }
          if (child.name === '38.72° N   9.14° W') {
            return <VisitorPostcardText key={child.key} layer={child} field="temperature" />;
          }
        }
        return (
          <DesignLayer
            key={child.key}
            layer={child}
            disabled={fieldDisabled}
            filterOption={filterControls && child.name.startsWith('Option · ')}
            variables={variables}
            onAction={
              onContinue &&
              ((layer.name.endsWith(' · Form') && child.name === 'Continue') ||
                (layer.name === 'Scrollable filter steps' && child.name !== 'Origin & destination'))
                ? onContinue
                : onAction
            }
            onContinue={onContinue}
            onSearch={onSearch}
            searchBlocked={searchBlocked}
            suppressTimers={suppressTimers}
          />
        );
      })}
      {layer.name === 'Search rules · Form' && searchBlocked && (
        <span id="trip-requirements" className="trip-requirements" role="status">
          {searchBlocked}
        </span>
      )}
    </>
  );
  return (
    <div
      className={`design-layer${click ? ' design-action' : ''}`}
      data-design-id={layer.id}
      data-design-name={layer.name}
      inert={disabled || undefined}
      aria-disabled={disabled || searchLocked || undefined}
      title={searchLocked ? searchBlocked : undefined}
      aria-describedby={searchLocked ? 'trip-requirements' : undefined}
      aria-pressed={selection ? Boolean(evaluateExpression(selection.value, variables)) : undefined}
      style={style}
      role={click ? 'button' : undefined}
      tabIndex={click ? 0 : undefined}
      aria-label={searchButton ? 'Search now' : click ? text || layer.name : undefined}
      onClick={
        click
          ? (event) => {
              event.stopPropagation();
              if (searchLocked) return;
              if (searchButton) onSearch();
              else onAction(click.actions);
            }
          : undefined
      }
      onKeyDown={
        click
          ? (event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                if (searchLocked) return;
                if (searchButton) onSearch();
                else onAction(click.actions);
              }
            }
          : undefined
      }
    >
      {root && (layer.id === '7:996' || layer.id === '7:3221') ? (
        <WeeklyStayProvider>{content}</WeeklyStayProvider>
      ) : (
        content
      )}
    </div>
  );
});
