/**
 * Capture reference pages for a design study (desktop and phone), plus a
 * summary of the CSS/Web animations running on each page.
 *   npm run references
 * Output goes to internal/references/ (gitignored: third-party screenshots
 * never go in the public repo).
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const out = join(ROOT, 'internal', 'references');
mkdirSync(out, { recursive: true });

const PAGES: [string, string][] = [
  ['linear-home', 'https://linear.app/'],
  ['linear-plan', 'https://linear.app/plan'],
  ['linear-refresh', 'https://linear.app/now/behind-the-latest-design-refresh'],
  ['linear-output', 'https://linear.app/now/output-isn-t-design'],
  ['notion-enterprise-search', 'https://www.notion.com/product/enterprise-search'],
  ['notion-ai', 'https://www.notion.com/product/ai'],
  ['stripe-connect-blog', 'https://stripe.com/blog/connect-front-end-experience'],
  ['stripe-globe', 'https://stripe.com/blog/globe'],
  ['stripe-connect', 'https://stripe.com/connect'],
  ['vercel-home', 'https://vercel.com/'],
];

const browser = await chromium.launch();
const summary: Record<string, unknown> = {};
for (const [id, url] of PAGES) {
  for (const [label, viewport, maxH] of [['desktop', { width: 1440, height: 900 }, 6000], ['mobile', { width: 390, height: 844 }, 3600]] as const) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, userAgent: label === 'mobile' ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined });
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(3500);
      // Scroll through so lazy content and scroll-triggered motion appear
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < Math.min(h, maxH); y += viewport.height * 0.8) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y);
        await page.waitForTimeout(350);
      }
      const anims = await page.evaluate(() =>
        document.getAnimations().slice(0, 60).map((a) => {
          const t = (a.effect as KeyframeEffect | null)?.getTiming?.();
          const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
          return { type: a.constructor.name, name: (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? '', duration: t?.duration, easing: t?.easing, iterations: t?.iterations, el: target ? `${target.tagName.toLowerCase()}.${String(target.className).slice(0, 40)}` : '' };
        }),
      );
      const reduced = await page.evaluate(() => [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => r.cssText.includes('prefers-reduced-motion')); } catch { return false; } }));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(800);
      await page.screenshot({ path: join(out, `${id}-${label}.png`), fullPage: true, clip: { x: 0, y: 0, width: viewport.width, height: Math.min(h, maxH) } });
      summary[`${id}-${label}`] = { url, height: h, animations: anims.length, reducedMotionRules: reduced, sample: anims.slice(0, 12) };
      console.log(`ok ${id} ${label} (${h}px, ${anims.length} animations, reduced-motion rules: ${reduced})`);
    } catch (e) {
      console.log(`fail ${id} ${label}: ${(e as Error).message.split('\n')[0]}`);
    }
    await ctx.close();
  }
}
writeFileSync(join(out, 'animations.json'), JSON.stringify(summary, null, 2));
await browser.close();
