/**
 * Render an asset variant from the same composition the studio previews.
 *
 *   npm run render -- <asset-id> --variant <preset> [options]
 *
 * Options
 *   --stills         one PNG per scene (motion variants)
 *   --at <seconds>   one PNG at that time
 *   --mode <m>       light | dark (review only; exports normally use asset.yaml)
 *   --scale <n>      device pixel ratio for stills (default 1)
 *   --force          write files even if a frame check fails
 *
 * Video: frames are captured one by one at exact times (no real-time
 * playback), piped to ffmpeg as PNG, encoded to an H.264 master, then a
 * VP9 WebM, a poster and a contact sheet are derived from it.
 * Output: visual-production/out/<asset>/<variant>/  (gitignored)
 */
import { createServer } from 'vite';
import { chromium, type Page } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const assetId = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1]?.startsWith('--') !== true);
const variant = opt('variant');
if (!assetId || !variant) {
  console.error('Usage: npm run render -- <asset-id> --variant <preset> [--stills] [--at <s>] [--mode light|dark] [--scale 2] [--force]');
  process.exit(1);
}

interface Api {
  error?: string;
  width: number;
  height: number;
  fps: number;
  kind: string;
  duration: number;
  scenes: { id: string; start: number; end: number; still: number }[];
  slides: number;
}

const outDir = join(ROOT, 'out', assetId, variant);
mkdirSync(outDir, { recursive: true });
const written: string[] = [];
const problems: string[] = [];

async function main() {
  const server = await createServer({ configFile: join(ROOT, 'vite.config.ts'), server: { port: 4490, strictPort: false }, logLevel: 'error' });
  await server.listen();
  const base = server.resolvedUrls?.local[0] ?? 'http://127.0.0.1:4490/';
  const browser = await chromium.launch();
  try {
    const scale = Number(opt('scale') ?? (variant!.startsWith('article') ? 2 : 1));
    const page = await browser.newPage({ viewport: { width: 1920, height: 4000 }, deviceScaleFactor: scale });
    page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
    const url = `${base}studio/capture.html?asset=${assetId}&variant=${variant}${opt('mode') ? `&mode=${opt('mode')}` : ''}`;
    await page.goto(url, { waitUntil: 'networkidle' });
    const ok = await page.evaluate(() => window.__vp.ready);
    const api = (await page.evaluate(() => {
      const a = window.__vp;
      return { error: a.error, width: a.width, height: a.height, fps: a.fps, kind: a.kind, duration: a.duration, scenes: a.scenes, slides: a.slides };
    })) as Api;
    if (!ok) throw new Error(api.error);
    await page.setViewportSize({ width: api.width, height: api.height });
    const clip = { x: 0, y: 0, width: api.width, height: api.height };

    if (api.kind === 'video') {
      const lint = await page.evaluate(() => window.__vp.lint!());
      lint.forEach((l) => problems.push(`motion: ${l}`));
      // Check every scene at its still frame before spending time on a full render
      for (const sc of api.scenes) {
        await seek(page, sc.still);
        const issues = await page.evaluate(() => window.__vp.issues!());
        issues.forEach((i) => problems.push(`${sc.id} @ ${sc.still.toFixed(2)}s: ${i}`));
      }
      if (opt('at') !== undefined) {
        await seek(page, Number(opt('at')));
        await shot(page, clip, `frame-${Number(opt('at')).toFixed(2)}s.png`);
      } else if (flag('stills')) {
        for (const [i, sc] of api.scenes.entries()) {
          await seek(page, sc.still);
          await shot(page, clip, `${String(i + 1).padStart(2, '0')}-${sc.id}.png`);
        }
      } else {
        gate();
        await video(page, api, clip);
      }
    } else if (api.kind === 'carousel') {
      for (let i = 0; i < api.slides; i++) {
        await page.evaluate((n) => window.__vp.slide!(n), i);
        const issues = await page.evaluate(() => window.__vp.issues!());
        issues.forEach((x) => problems.push(`slide ${i + 1}: ${x}`));
        await shot(page, clip, `slide-${String(i + 1).padStart(2, '0')}.png`);
      }
      await carouselPdf(browser, api);
    } else {
      const issues = await page.evaluate(() => window.__vp.issues!());
      issues.forEach((x) => problems.push(x));
      gate();
      await shot(page, clip, `${variant}.png`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
  writeManifest();
  if (problems.length) {
    console.log(`\n${problems.length} check(s) need attention:`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  console.log(`\nWrote ${written.length} file(s) to ${outDir.replace(ROOT + '/', '')}`);
  written.forEach((f) => console.log(`  ${f}  ${kb(join(outDir, f))}`));
}

function gate() {
  if (problems.length && !flag('force')) {
    console.error('Not rendering: fix these first (or pass --force for a draft):');
    problems.forEach((p) => console.error(`  - ${p}`));
    process.exit(2);
  }
}

async function seek(page: Page, t: number) {
  await page.evaluate((time) => window.__vp.seek!(time), t);
}

async function shot(page: Page, clip: { x: number; y: number; width: number; height: number }, name: string) {
  await page.screenshot({ path: join(outDir, name), clip, type: 'png', animations: 'disabled' });
  written.push(name);
}

async function video(page: Page, api: Api, clip: { x: number; y: number; width: number; height: number }) {
  const fps = api.fps;
  const frames = Math.round(api.duration * fps);
  const master = join(outDir, 'master.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-r', String(fps), master], { stdio: ['pipe', 'inherit', 'inherit'] });
  const started = Date.now();
  for (let i = 0; i < frames; i++) {
    await seek(page, i / fps);
    const buf = await page.screenshot({ clip, type: 'png', animations: 'disabled' });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % (fps * 5) === 0) process.stdout.write(`\r  frame ${i}/${frames}`);
  }
  ff.stdin.end();
  await new Promise<void>((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
  process.stdout.write(`\r  ${frames} frames in ${((Date.now() - started) / 1000).toFixed(0)}s\n`);
  written.push('master.mp4');

  // Web derivatives: smaller H.264 for articles, VP9 WebM, poster, contact sheet
  ffmpeg(['-i', master, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(outDir, 'web.mp4')]);
  written.push('web.mp4');
  ffmpeg(['-i', master, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-deadline', 'good', '-an', join(outDir, 'web.webm')]);
  written.push('web.webm');
  const posterT = api.scenes[0]?.still ?? 1;
  ffmpeg(['-ss', String(posterT), '-i', master, '-frames:v', '1', join(outDir, 'poster.png')]);
  ffmpeg(['-ss', String(posterT), '-i', master, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '3', join(outDir, 'poster-1280.jpg')]);
  written.push('poster.png', 'poster-1280.jpg');
  // Contact sheet: every scene at its still, for review
  const n = api.scenes.length;
  const cols = 4;
  const rows = Math.ceil(n / cols);
  const sel = api.scenes.map((s) => `between(n\\,${Math.round(s.still * fps)}\\,${Math.round(s.still * fps)})`).join('+');
  ffmpeg(['-i', master, '-vf', `select='${sel}',scale=480:-2,tile=${cols}x${rows}:padding=8:margin=8:color=0x888888`, '-frames:v', '1', '-vsync', 'vfr', join(outDir, 'contact-sheet.png')]);
  written.push('contact-sheet.png');
}

async function carouselPdf(browser: import('playwright').Browser, api: Api) {
  const pngs = readdirSync(outDir).filter((f) => /^slide-\d+\.png$/.test(f)).sort();
  const html = `<!doctype html><html><head><style>@page{size:${api.width}px ${api.height}px;margin:0}html,body{margin:0}img{display:block;width:${api.width}px;height:${api.height}px;page-break-after:always}</style></head><body>${pngs.map((p) => `<img src="data:image/png;base64,${readFileSync(join(outDir, p)).toString('base64')}">`).join('')}</body></html>`;
  const page = await browser.newPage();
  await page.setContent(html);
  await page.pdf({ path: join(outDir, 'carousel.pdf'), width: `${api.width}px`, height: `${api.height}px`, printBackground: true });
  written.push('carousel.pdf');
}

function ffmpeg(a: string[]) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
}

function kb(p: string) {
  const b = statSync(p).size;
  return b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`;
}

function writeManifest() {
  const dir = join(ROOT, 'assets', assetId!);
  const hash = createHash('sha256');
  for (const f of ['asset.yaml', 'data.json', 'composition.ts', 'style.css']) if (existsSync(join(dir, f))) hash.update(readFileSync(join(dir, f)));
  let commit = 'uncommitted';
  try {
    commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim();
  } catch {}
  const manifest = {
    asset: assetId,
    variant,
    renderedAt: new Date().toISOString(),
    sourceHash: hash.digest('hex').slice(0, 16),
    commit,
    files: written.map((f) => ({ file: f, bytes: statSync(join(outDir, f)).size })),
    checks: problems,
  };
  writeFileSync(join(outDir, 'render.json'), JSON.stringify(manifest, null, 2));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
