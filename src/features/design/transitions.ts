import { flushSync } from 'react-dom';
import type { DesignAction } from './types';

/** Use the authored dissolve duration, with a reduced-motion and browser fallback. */
export function commitDesignTransition(action: DesignAction, commit: () => void) {
  if (
    action.transition !== 'DISSOLVE' ||
    !document.startViewTransition ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    commit();
    return;
  }
  document.documentElement.style.setProperty(
    '--design-transition-duration',
    `${action.duration ?? 0}s`,
  );
  const transition = document.startViewTransition(() => flushSync(commit));
  // Rapid successive source transitions may skip a snapshot; the update still runs.
  void transition.ready.catch(() => undefined);
}
