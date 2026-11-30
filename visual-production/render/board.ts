/**
 * Render the direction board to a PNG for review outside the studio.
 *   npm run board
 * Output: out/board/direction-board.png (gitignored)
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const out = join(ROOT, 'out', 'board');
mkdirSync(out, { recursive: true });

const server = await createServer({ configFile: join(ROOT, 'vite.config.ts'), server: { port: 4491, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls?.local[0] ?? 'http://127.0.0.1:4491/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1680, height: 1200 }, deviceScaleFactor: Number(process.argv[2] ?? 1) });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}studio/board.html`, { waitUntil: 'networkidle' });
  const ok = await page.evaluate(() => window.__board.ready);
  if (!ok || errors.length) throw new Error(errors.join('\n') || 'board failed');
  await page.screenshot({ path: join(out, 'direction-board.png'), fullPage: true });
  console.log('Wrote out/board/direction-board.png');
} finally {
  await browser.close();
  await server.close();
}
