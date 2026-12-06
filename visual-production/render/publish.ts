/**
 * Copy rendered article graphics into the website, with a small manifest the
 * blog build reads (alt text, caption, label, sizes).
 *
 *   npm run publish-visuals -- <id> [<id> ...]           approved assets only
 *   npm run publish-visuals -- --draft <id> [<id> ...]   local preview of unapproved ones
 *
 * Writes holding/visuals/<id>/<id>.png (864px column, 2x), <id>-m.png (phone,
 * 2x) and visual.json. Render first with `npm run render -- <id> --variant article`
 * and `--variant article-mobile`.
 *
 * An asset that also lists `article-motion` gets <id>.mp4 and <id>.webm (the
 * looping video for the desktop column) and a `video` block in visual.json.
 * The still PNG stays: it is the video's poster, the phone image's partner,
 * and what a reader who has turned motion off sees.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { AssetSchema } from '../authoring/schema';

const ROOT = resolve(import.meta.dirname, '..');
const SITE = resolve(ROOT, '..');
const args = process.argv.slice(2);
const draft = args.includes('--draft');
const ids = args.filter((a) => !a.startsWith('--'));
if (!ids.length) {
  console.error('Usage: npm run publish-visuals -- [--draft] <id> [<id> ...]');
  process.exit(1);
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(path: string) {
  const b = readFileSync(path);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

for (const id of ids) {
  const cfg = AssetSchema.parse(parse(readFileSync(join(ROOT, 'assets', id, 'asset.yaml'), 'utf8')));
  const ok = cfg.review.status === 'approved' || cfg.review.status === 'published';
  if (!ok && !draft) {
    console.error(`${id}: review status is "${cfg.review.status}". Approve it first, or pass --draft for a local preview.`);
    process.exit(2);
  }
  const desk = join(ROOT, 'out', id, 'article', 'article.png');
  const phone = join(ROOT, 'out', id, 'article-mobile', 'article-mobile.png');
  if (!existsSync(desk) || !existsSync(phone)) {
    console.error(`${id}: render both variants first (article and article-mobile).`);
    process.exit(3);
  }
  const dir = join(SITE, 'holding', 'visuals', id);
  mkdirSync(dir, { recursive: true });
  copyFileSync(desk, join(dir, `${id}.png`));
  copyFileSync(phone, join(dir, `${id}-m.png`));
  const d = pngSize(desk);
  const m = pngSize(phone);
  let video: { mp4: string; webm: string; width: number; height: number } | undefined;
  if (cfg.variants.some((v) => v.preset === 'article-motion')) {
    const vdir = join(ROOT, 'out', id, 'article-motion');
    if (!existsSync(join(vdir, 'web.mp4')) || !existsSync(join(vdir, 'web.webm')) || !existsSync(join(vdir, 'poster.png'))) {
      console.error(`${id}: render the motion variant first (npm run render -- ${id} --variant article-motion).`);
      process.exit(3);
    }
    const p = pngSize(join(vdir, 'poster.png'));
    if (p.width !== d.width || p.height !== d.height) {
      console.error(`${id}: the video is ${p.width}x${p.height} but the still is ${d.width}x${d.height}; they must match so the still can be its poster.`);
      process.exit(3);
    }
    copyFileSync(join(vdir, 'web.mp4'), join(dir, `${id}.mp4`));
    copyFileSync(join(vdir, 'web.webm'), join(dir, `${id}.webm`));
    video = { mp4: `/visuals/${id}/${id}.mp4`, webm: `/visuals/${id}/${id}.webm`, width: p.width, height: p.height };
  }
  const manifest = {
    id,
    status: ok ? cfg.review.status : 'draft',
    alt: cfg.accessibility.alt.replace(/\s+/g, ' ').trim(),
    caption: cfg.caption ?? '',
    label: cfg.sampleData ? 'Illustrative' : '',
    src: `/visuals/${id}/${id}.png`,
    width: d.width,
    height: d.height,
    srcMobile: `/visuals/${id}/${id}-m.png`,
    widthMobile: m.width,
    heightMobile: m.height,
    ...(video ? { video } : {}),
  };
  writeFileSync(join(dir, 'visual.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${id} -> holding/visuals/${id}/ (${manifest.status}${video ? ', with video' : ''})`);
}
