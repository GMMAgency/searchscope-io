/**
 * Validate every asset without a browser:
 *   npm run validate            all assets
 *   npm run validate -- <id>    one asset
 *
 * Checks the config schema, copy rules (no em dashes, none of the names in internal/copy-avoid.json), that
 * the id matches the folder, that every variant has a builder, that scene
 * ids match the composition, that every component exists in the registry,
 * and that data.json passes the composition's data schema.
 * Motion and layout checks need a browser; `npm run render` runs those.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { AssetSchema, lintAllCopy } from '../authoring/schema';
import { REGISTRY } from '../components/registry';
import { lintStyle } from '../authoring/style-lint';
import type { Composition } from '../engine/types';

// Names copy must never mention. Kept out of the public repo; see lintCopy.
const AVOID_FILE = resolve(import.meta.dirname, '../internal/copy-avoid.json');
const AVOID: string[] = existsSync(AVOID_FILE) ? JSON.parse(readFileSync(AVOID_FILE, 'utf8')) : [];

const ROOT = resolve(import.meta.dirname, '..');

const only = process.argv[2];
const dirs = readdirSync(join(ROOT, 'assets'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && (!only || d.name === only))
  .map((d) => d.name);

let failed = 0;
for (const id of dirs) {
  const dir = join(ROOT, 'assets', id);
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!existsSync(join(dir, 'asset.yaml'))) {
    console.log(`✗ ${id}: no asset.yaml`);
    failed++;
    continue;
  }
  const parsed = AssetSchema.safeParse(parse(readFileSync(join(dir, 'asset.yaml'), 'utf8')));
  if (!parsed.success) {
    parsed.error.issues.forEach((i) => errors.push(`asset.yaml ${i.path.join('.')}: ${i.message}`));
  } else {
    const cfg = parsed.data;
    if (cfg.id !== id) errors.push(`id "${cfg.id}" does not match the folder "${id}"`);
    errors.push(...lintAllCopy(cfg, 'asset.yaml', AVOID));
    for (const sc of cfg.scenes) if (!REGISTRY[sc.component]) errors.push(`scene ${sc.id}: component "${sc.component}" is not in components/registry.ts`);

    let data: unknown = null;
    if (existsSync(join(dir, 'data.json'))) {
      data = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'));
      errors.push(...lintAllCopy(data, 'data.json', AVOID));
    }
    if (!existsSync(join(dir, 'composition.ts'))) {
      errors.push('no composition.ts');
    } else {
      const comp = (await import(pathToFileURL(join(dir, 'composition.ts')).href)).default as Composition<unknown>;
      for (const v of cfg.variants) if (!comp.variants[v.preset]) errors.push(`variant ${v.preset} is in asset.yaml but composition.ts doesn't build it`);
      for (const p of Object.keys(comp.variants)) if (!cfg.variants.some((v) => v.preset === p)) warnings.push(`composition.ts builds ${p} but asset.yaml doesn't list it`);
      for (const u of comp.uses) if (!REGISTRY[u]) errors.push(`composition uses "${u}", which is not in components/registry.ts`);
      if (comp.scenes) {
        const cfgIds = cfg.scenes.map((s) => s.id).join(',');
        if (cfgIds !== comp.scenes.join(',')) errors.push(`scene ids differ. asset.yaml: ${cfgIds || '(none)'}; composition: ${comp.scenes.join(',')}`);
      }
      if (comp.dataSchema) {
        const res = comp.dataSchema.safeParse(data);
        if (!res.success) res.error.issues.forEach((i: { path: (string | number)[]; message: string }) => errors.push(`data.json ${i.path.join('.')}: ${i.message}`));
      }
    }
    if (cfg.review.status === 'published' && !cfg.review.reviewedBy) errors.push('published assets need review.reviewedBy');
    if (cfg.review.status !== 'rejected' && existsSync(join(dir, 'style.css'))) errors.push(...lintStyle(readFileSync(join(dir, 'style.css'), 'utf8'), `${id}/style.css`));
  }
  const mark = errors.length ? '✗' : '✓';
  console.log(`${mark} ${id}`);
  errors.forEach((e) => console.log(`    error: ${e}`));
  warnings.forEach((w) => console.log(`    warning: ${w}`));
  if (errors.length) failed++;
}
console.log(`\n${dirs.length - failed} of ${dirs.length} asset(s) valid.`);
process.exit(failed ? 1 : 0);
