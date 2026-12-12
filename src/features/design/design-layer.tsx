'use client';

import { memo, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { evaluateExpression } from './expressions';
import { VisitorPostcardText } from './visitor-postcard';
import type { DesignAction, DesignLayer as Layer, DesignVariables } from './types';

interface LayerProps {
  layer: Layer;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
  root?: boolean;
  suppressTimers?: boolean;
}

export const DesignLayer = memo(function DesignLayer({
  layer,
  variables,
  onAction,
  root,
  suppressTimers,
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
