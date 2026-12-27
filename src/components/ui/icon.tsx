import type { CSSProperties } from 'react';

const paths: Record<string, string> = {
  radar:
    'M19 5a10 10 0 0 0-13-1M3 8a10 10 0 1 0 18 0M16 8a6 6 0 1 0 2 4M12 12l8-8M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  expand: 'M15 3h6v6m-6 0 6-6M9 21H3v-6m6 0-6 6',
  shrink: 'M21 9h-6V3m0 6 6-6M3 15h6v6m0-6-6 6',
  train:
    'M5 15V6q0-4 7-4t7 4v9q0 3-3 3H8q-3 0-3-3ZM5 11h14M12 2v9M8 15h.01M16 15h.01M9 18l-4 4m10-4 4 4',
  landmark: 'M2 8l10-5 10 5H2ZM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20',
  bike: 'M5 14a4 4 0 1 0 0 8 4 4 0 1 0 0-8m14 0a4 4 0 1 0 0 8 4 4 0 1 0 0-8M12 18v-5l-4-2 4-5 3 4h4M16 2a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
  utensils: 'M3 2v6a4 4 0 0 0 8 0V2M7 2v20M20 2q-5 2-5 12h5m0 8V2',
  music: 'M9 18V5l12-3v13M9 18a3 3 0 1 0-6 0 3 3 0 0 0 6 0m12-3a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  trees: 'M7 16a4 4 0 0 1-3-7 4 4 0 1 1 7 0 4 4 0 0 1-4 7Zm0 6v-9M15 5l2-3 5 8h-2l3 6h-9m3 0v6',
  access: 'M12 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 8l9 2 9-2M12 10v4l-5 8m5-8 5 8',
  plane: 'm3 6 2-1 7 3 6-6a2.1 2.1 0 0 1 3 3l-6 6 3 8-2 2-5-7-4 4v3l-1 1-2-4-4-2 1-1h3l4-4Z',
  suitcase: 'M5 6h14q2 0 2 2v11q0 2-2 2H5q-2 0-2-2V8q0-2 2-2ZM9 6V3h6v3M8 6v15m8-15v15',
  friends:
    'M13 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M16 4a3.5 3.5 0 0 1 0 7m2 4q4 1 4 6',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM11 19h2',
  prefs: 'M3 5h4m0-2v4m0-2h14M3 12h13m0-2v4m0-2h5M3 19h7m0-2v4m0-2h11',
  bell: 'M4 17q2-2 2-7a6 6 0 1 1 12 0q0 5 2 7ZM10 21q2 2 4 0',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v1',
  plug: 'M4 3v4m4-4v4M2 7h8v1a4 4 0 0 1-8 0ZM6 12v4a3 3 0 0 0 6 0V8a3 3 0 0 1 6 0v4m-4 5v-1a4 4 0 0 1 8 0v1Zm2 0v4m4-4v4',
  help: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
  logout: 'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  eye: 'M2 12q10-16 20 0-10 16-20 0Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  fold: 'm11 6-6 6 6 6m7-12-6 6 6 6',
  share: 'M12 15V2m-4 4 4-4 4 4M5 11H3v10h18V11h-2',
  bed: 'M3 17v3m18-3v3M3 11V5h18v6M12 5v6M2 17v-4q0-2 2-2h16q2 0 2 2v4Z',
  map: 'm3 5 6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17m6-14v17',
  chart: 'M3 3v18h18M6 14l5-6 4 4 6-8M6 18v-1m5 1v-5m5 5v-2m5 2v-8',
  layers: 'm2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  grid: 'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  list: 'M3 5h.1M8 5h13M3 12h.1M8 12h13M3 19h.1M8 19h13',
  star: 'm12 2 3 6.5 7 .9-5.2 5 .9 7-5.7-3.3-5.7 3.3.9-7-5.2-5 7-.9Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  compass: 'm16 8-3 5-5 3 3-5 5-3M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  search: 'm21 21-5-5M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15',
  heart:
    'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 13a9 9 0 0 1-10-10A9 9 0 1 0 21 13Z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12 4 4L19 6',
  calendar: 'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20',
  wallet: 'M3 5h16v4H3V5Zm0 4v11h18V9ZM16 13h5v4h-5Z',
  user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21v-3a8 6 0 0 1 16 0v3',
  sparkles: 'm12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 6v6l4 2',
  chevron: 'm9 5 7 7-7 7',
  bag: 'M4 7h16v14H4ZM8 7V3h8v4',
  shield: 'm12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Zm-4 10 3 3 5-6',
  wifi: 'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.01',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
};

export function Icon({
  name,
  size = 20,
  style,
}: {
  name: string;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      <path d={paths[name] ?? paths.compass} />
    </svg>
  );
}
