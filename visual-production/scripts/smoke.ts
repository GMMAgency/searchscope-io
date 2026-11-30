/**
 * Drive the studio in a real browser and check the controls do what they say:
 *   npm run smoke
 * Opens the gallery and every asset's preview, jumps scenes, plays, pauses,
 * and fails on any page error or failed frame check.
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const server = await createServer({ configFile: join(ROOT, 'vite.config.ts'), server: { port: 4492, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls!.local[0];
const browser = await chromium.launch();
const problems: string[] = [];
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  await p.goto(`${base}studio/index.html`, { waitUntil: 'networkidle' });
  const links = await p.locator('.gallery-item__variants a').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!));
  console.log(`gallery: ${await p.locator('.gallery-item').count()} assets, ${links.length} variants`);
  for (const href of links) {
    await p.goto(new URL(href, `${base}studio/`).href, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => document.querySelector('.vp-stage') !== null);
    const motion = await p.locator('#transport').isVisible();
    if (motion) {
      const scenes = await p.locator('#scenes button').count();
      await p.locator('#scenes button').nth(Math.floor(scenes / 2)).click();
      const before = await p.locator('#time').textContent();
      await p.keyboard.press(']');
      const after = await p.locator('#time').textContent();
      if (before === after) problems.push(`${href}: ] did not move to the next scene`);
      await p.locator('#play').click();
      await p.waitForTimeout(700);
      await p.locator('#play').click();
      const played = await p.locator('#time').textContent();
      if (played === after) problems.push(`${href}: play did not advance time`);
      console.log(`${href}: ${scenes} scenes, ${before} -> ${after} -> ${played}`);
    } else console.log(`${href}: still`);
    const bad = await p.locator('#checks .is-bad, #lint .is-warn').allTextContents();
    bad.forEach((b) => problems.push(`${href}: ${b}`));
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  problems.forEach((x) => console.log(`  - ${x}`));
  process.exit(1);
}
console.log('Studio smoke test passed.');
