export function Zoom({ zoom, setZoom }: { zoom: number; setZoom: (z: number) => void }) {
  return (
    <div className="xzoom">
      <button disabled={zoom <= 100} onClick={() => setZoom(zoom - 25)}>
        −
      </button>
      <button onClick={() => setZoom(100)}>{zoom}%</button>
      <button disabled={zoom >= 250} onClick={() => setZoom(zoom + 25)}>
        +
      </button>
    </div>
  );
}
