/**
 * Asset discovery for the studio and capture pages. Every folder in assets/
 * with an asset.yaml shows up; configs are validated on load so a broken one
 * is listed with its errors instead of failing silently.
 */
import { parse } from 'yaml';
import { AssetSchema, lintAllCopy, type AssetConfig } from '../authoring/schema';
import type { AssetEntry } from '../engine/stage';
import type { Composition } from '../engine/types';

// Names copy must never mention. The file is gitignored, so on a fresh clone
// the glob finds nothing and the list is empty.
const AVOID: string[] = Object.values(
  import.meta.glob<string[]>('../internal/copy-avoid.json', { eager: true, import: 'default' }),
).flat();

const configs = import.meta.glob('../assets/*/asset.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const datas = import.meta.glob('../assets/*/data.json', { import: 'default', eager: true }) as Record<string, unknown>;
const comps = import.meta.glob('../assets/*/composition.ts') as Record<string, () => Promise<{ default: Composition<any> }>>;

const folder = (path: string) => path.split('/')[2];

export interface Listed {
  id: string;
  config?: AssetConfig;
  errors: string[];
}

export function listAssets(): Listed[] {
  return Object.entries(configs)
    .map(([path, raw]) => {
      const id = folder(path);
      const parsed = AssetSchema.safeParse(parse(raw));
      if (!parsed.success) return { id, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
      const errors = lintAllCopy(parsed.data, 'asset', AVOID);
      if (parsed.data.id !== id) errors.push(`id "${parsed.data.id}" does not match the folder name "${id}"`);
      return { id, config: parsed.data, errors };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

export async function loadAsset(id: string): Promise<AssetEntry> {
  const listed = listAssets().find((a) => a.id === id);
  if (!listed?.config) throw new Error(`Asset ${id}: ${listed?.errors.join('; ') ?? 'not found'}`);
  const load = comps[`../assets/${id}/composition.ts`];
  if (!load) throw new Error(`Asset ${id} has no composition.ts`);
  const composition = (await load()).default;
  let data = datas[`../assets/${id}/data.json`] ?? null;
  if (composition.dataSchema) {
    const res = composition.dataSchema.safeParse(data);
    if (!res.success) throw new Error(`Asset ${id} data.json: ${res.error.issues.map((i: { path: (string | number)[]; message: string }) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    data = res.data;
  }
  return { config: listed.config, data, composition };
}
