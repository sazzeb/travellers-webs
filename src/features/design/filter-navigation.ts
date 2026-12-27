import type { DesignLayer } from './types';

/** Continue follows the same main-step links as the sidebar, not prototype subpages. */
export function linkNextFilterStep(screen: DesignLayer): DesignLayer {
  if (!screen.name.startsWith('Search Trip · ')) return screen;
  const form = screen.children?.find((layer) => layer.name.endsWith(' · Form'));
  const sidebar = screen.children?.find((layer) => layer.name.startsWith('Filter navigation · '));
  const steps = sidebar?.children
    ?.find((layer) => layer.name === 'Scrollable filter steps')
    ?.children?.filter((layer) =>
      layer.interactions?.some((action) => action.event === 'ON_CLICK'),
    );
  if (!form || !steps) return screen;
  const current = steps.findIndex((step) => form.name === step.name + ' · Form');
  const next = current >= 0 ? steps[current + 1] : undefined;
  if (!next) return screen; // Search rules keeps its Search now action.
  return {
    ...screen,
    children: screen.children?.map((layer) =>
      layer !== form
        ? layer
        : {
            ...form,
            children: form.children?.map((control) =>
              control.name === 'Continue'
                ? { ...control, interactions: next.interactions }
                : control,
            ),
          },
    ),
  };
}
