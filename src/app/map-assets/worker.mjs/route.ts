import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Serve the installed worker unchanged: it runs as a browser module, not a Next.js chunk.
export async function GET() {
  const worker = await readFile(
    path.join(process.cwd(), 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'),
  );
  return new Response(worker, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
}
