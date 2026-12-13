'use client';

import { memo, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { evaluateExpression } from './expressions';
import { TripDates } from './trip-dates';
import { TripBrief } from './trip-brief';
import { partyFieldDisabled } from './travel-party';
import { OriginPicker } from './origin-picker';
import { VisitorPostcardText } from './visitor-postcard';
import type { DesignAction, DesignLayer as Layer, DesignVariables } from './types';

interface LayerProps {
  layer: Layer;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
  root?: boolean;
  suppressTimers?: boolean;
  disabled?: boolean;
}

export const DesignLayer = memo(function DesignLayer({
  layer,
  variables,
  onAction,
  root,
  suppressTimers,
  disabled,
}: LayerProps) {
  const click = layer.interactions?.find((item) => item.event === 'ON_CLICK');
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
  const text = textBinding ? String(evaluateExpression(textBinding.value, variables)) : layer.text;
  const changed = text !== layer.text;
  const style: CSSProperties = { ...layer.style };
  if (root) {
    style.position = 'relative';
    style.left = 0;
    style.top = 0;
  }
  if (layer.name === 'Scrollable Dates & duration controls' &&
      layer.children?.some(child => child.name === 'Departure date · Input')) {
    return <TripDates style={style} variables={variables} onAction={onAction} />;
  }

  if (layer.name === "Leaving from · Input") {
    return <OriginPicker style={style} variables={variables} onAction={onAction} />;
  }

  if (layer.name === "Selected choices · automatic vertical layout") {
    return <TripBrief layer={layer} variables={variables} onAction={onAction} />;
  }

  const countryCode = /^country-map-([A-Z]{2})$/.exec(layer.name)?.[1];
  if (countryCode) {
    const flag = Array.from(countryCode, letter =>
      String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65),
    ).join('');
    return (
      <span aria-hidden="true" className="design-layer design-country-flag"
        style={{ ...style, fontSize: layer.style.height }}>
        {flag}
      </span>
    );
  }
  const partyControls = layer.name === 'Scrollable Travel party controls';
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
      {text !== undefined &&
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
        ))}
      {layer.children?.map((child) => {
        if (partyControls && child.type === 'TEXT') partyField = child.name;
        if (layer.name === 'Destination postcard · Lisbon' && child.name.startsWith('Ride a tram through Baixa')) {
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
        if (layer.name === 'Lisbon street photograph') {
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
              disabled={partyControls && partyFieldDisabled(partyField, variables)}
            variables={variables}
            onAction={onAction}
            suppressTimers={suppressTimers}
          />
        );
      })}
    </>
  );
  return (
    <div
      className={`design-layer${click ? ' design-action' : ''}`}
      data-design-id={layer.id}
      data-design-name={layer.name}
      inert={disabled || undefined}
      aria-disabled={disabled || undefined}
      style={style}
      role={click ? 'button' : undefined}
      tabIndex={click ? 0 : undefined}
      aria-label={click ? text || layer.name : undefined}
      onClick={
        click
          ? (event) => {
              event.stopPropagation();
              onAction(click.actions);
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
                onAction(click.actions);
              }
            }
          : undefined
      }
    >
      {content}
    </div>
  );
});
