import { useEffect, useRef, useState } from 'react';
import { DesignLayer } from '../design/design-layer';
import { useDesignPrototype } from '../design/use-design-prototype';
import type { DesignAction, DesignLayer as Layer } from '../design/types';

export function TripFilterForm({
  layer,
  variables,
  run,
}: {
  layer: Layer;
  variables: ReturnType<typeof useDesignPrototype>['variables'];
  run: (actions: DesignAction[]) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setScale(Math.min(1, entry.contentRect.width / layer.style.width)),
    );
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, [layer.style.width]);
  return (
    <div
      className="account-design-form"
      ref={container}
      style={{ height: layer.style.height * scale }}
    >
      <div
        className="design-canvas"
        style={{
          transform: 'scale(' + scale + ')',
          width: layer.style.width,
          height: layer.style.height,
        }}
      >
        <DesignLayer layer={layer} variables={variables} onAction={run} root />
      </div>
    </div>
  );
}
