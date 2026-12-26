import { readFile } from 'node:fs/promises';
import path from 'node:path';

async function explorerFrame() {
  'use cache';
  const mapCss = await readFile(
    path.join(process.cwd(), 'node_modules/maplibre-gl/dist/maplibre-gl.css'),
    'utf8',
  );
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <title>TravelWise | Trip recommendations</title>
    <link rel="stylesheet" href="/design/explorer-base.css">
    <style>${mapCss}</style>
    <link rel="stylesheet" href="/design/explorer-live.css">
    <link rel="stylesheet" href="/design/stop-details.css">
    </head><body class="web"></body></html>`;
}

export async function GET() {
  return new Response(await explorerFrame(), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "script-src 'none'; frame-ancestors 'self'",
    },
  });
}
