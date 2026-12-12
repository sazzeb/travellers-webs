import { DesignPrototype } from './design-prototype';
import { routeScreens, routeOverlays } from './route-screens';

export function DesignRoute({ path }: { path: string }) {
  return (
    <DesignPrototype
      initialScreen={routeScreens[path] ?? '7:996'}
      initialOverlay={routeOverlays[path]}
    />
  );
}
