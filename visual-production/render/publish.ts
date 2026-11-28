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
  };
  writeFileSync(join(dir, 'visual.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${id} -> holding/visuals/${id}/ (${manifest.status})`);
}
