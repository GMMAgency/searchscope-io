/**
 * Asset configuration schema. Every asset lives in assets/<id>/asset.yaml and
 * is checked against this before anything renders. It is a production spec,
 * not a Searchscope API contract.
 *
 * The parts that matter most are the honesty fields: claimStatus (per asset
 * and per scene), sampleData, and a typed source for every input, because the
 * labels they drive are printed on the asset itself.
 */
import { z } from 'zod';
import { PRESET_IDS } from '../engine/presets';

/** What a visual is allowed to claim about the product. */
export const CLAIM_STATUS = {
  live: { label: 'Live in Searchscope', short: 'Live' },
  internal: { label: 'GMM internal workflow', short: 'Internal workflow' },
  concept: { label: 'Concept, not live', short: 'Concept' },
} as const;
export type ClaimStatus = keyof typeof CLAIM_STATUS;

/** Where a number came from. Drives line style and the source note. */
export const SOURCE_KIND = {
  measured: { label: 'Measured', example: 'Search data from Google Search Console, GA4' },
  estimated: { label: 'Estimated', example: 'Search volume and market demand' },
  'third-party': { label: 'Third-party rankings', example: 'Tracked competitor positions' },
  observed: { label: 'Observed', example: 'Sampled AI answer runs' },
  crawl: { label: 'Site crawl', example: 'Pages, templates, changes found by the crawler' },
  internal: { label: 'Internal record', example: 'Tasks, notes, review decisions' },
  illustrative: { label: 'Illustrative', example: 'Fictional data made for explanation' },
} as const;
export type SourceKind = keyof typeof SOURCE_KIND;

export const ASSET_TYPES = [
  'editorial-graphic',
  'product-illustration',
  'living-graphic',
  'editorial-diagram',
  'workflow',
  'data-viz',
  'evidence-card',
  'motion',
  'carousel',
  'resource',
  'interactive',
  'board',
] as const;

const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use kebab-case');

export const SourceSchema = z.object({
  label: z.string().min(3),
  kind: z.enum(Object.keys(SOURCE_KIND) as [SourceKind, ...SourceKind[]]),
  period: z.string().min(2),
  note: z.string().optional(),
});

export const SceneSchema = z.object({
  id: kebab,
  /** The one thing this scene must get across. Written before any layout. */
  message: z.string().min(8),
  /** Template or component that carries it (must exist in the registry). */
  component: kebab,
  /** What the eye should land on first. */
  focus: z.string().optional(),
  /** Overrides the asset's claim status for this step (e.g. one concept step in a live flow). */
  claimStatus: z.enum(['live', 'internal', 'concept']).optional(),
  /** Seconds. Compositions read this, so timing is editable without touching components. */
  duration: z.number().positive().max(20).optional(),
});

export const VariantSchema = z.object({
  preset: z.enum(PRESET_IDS),
  mode: z.enum(['light', 'dark']).default('light'),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});

export const AssetSchema = z
  .object({
    id: kebab,
    articleId: z.string().regex(/^[A-Z]{1,3}\d{2}$/).optional(),
    title: z.string().min(3),
    /** One sentence: the relationship, change or decision the viewer needs to get. */
    purpose: z.string().min(12),
    assetType: z.enum(ASSET_TYPES),
    /** Where it sits: article id and section, e.g. "OS01 · Investigate the topic, not the dashboards". */
    placement: z.string().optional(),
    /** Composition family from the revised brief. */
    family: z.enum(['editorial-metaphor', 'product-moment', 'evidence-data', 'system-illustration', 'comparison']).optional(),
    /** Short rationale shown in review: the visual idea in one sentence. */
    idea: z.string().optional(),
    claimStatus: z.enum(['live', 'internal', 'concept']),
    sampleData: z.boolean(),
    sources: z.array(SourceSchema).min(1),
    variants: z.array(VariantSchema).min(1),
    scenes: z.array(SceneSchema).default([]),
    caption: z.string().optional(),
    accessibility: z.object({
      alt: z.string().min(20),
      description: z.string().optional(),
      reducedMotion: z.enum(['static-sequence', 'poster', 'static-diagram', 'not-applicable']),
    }),
    review: z
      .object({
        status: z.enum(['draft', 'in-review', 'approved', 'published', 'rejected']).default('draft'),
        note: z.string().optional(),
        reviewedBy: z.string().optional(),
        date: z.string().optional(),
      })
      .default({ status: 'draft' }),
  })
  .superRefine((a, ctx) => {
    if (a.sampleData && !a.sources.some((s) => s.kind === 'illustrative')) {
      ctx.addIssue({ code: 'custom', path: ['sources'], message: 'sampleData is true, so at least one source must be kind: illustrative' });
    }
    if (!a.sampleData && a.sources.some((s) => s.kind === 'illustrative')) {
      ctx.addIssue({ code: 'custom', path: ['sampleData'], message: 'a source is illustrative, so sampleData must be true' });
    }
    const presets = a.variants.map((v) => v.preset);
    const dup = presets.find((p, i) => presets.indexOf(p) !== i);
    if (dup) ctx.addIssue({ code: 'custom', path: ['variants'], message: `variant ${dup} is listed twice` });
    const ids = a.scenes.map((s) => s.id);
    const dupScene = ids.find((p, i) => ids.indexOf(p) !== i);
    if (dupScene) ctx.addIssue({ code: 'custom', path: ['scenes'], message: `scene ${dupScene} is listed twice` });
  });

export type AssetConfig = z.infer<typeof AssetSchema>;
export type SceneConfig = z.infer<typeof SceneSchema>;
export type VariantConfig = z.infer<typeof VariantSchema>;
export type SourceConfig = z.infer<typeof SourceSchema>;

/** Copy rules that apply to every string in an asset (CLAUDE.md, STYLE.md, house rules). */
/**
 * `avoid` is the list of names copy must never mention, such as data vendors.
 * The repo is public, so the list itself lives in internal/copy-avoid.json
 * (gitignored) and the callers load it.
 */
export function lintCopy(text: string, where: string, avoid: readonly string[] = []): string[] {
  const out: string[] = [];
  if (/\u2014/.test(text)) out.push(`${where}: em dash found. Use a comma, colon, semicolon or parentheses.`);
  const lower = text.toLowerCase();
  for (const name of avoid) {
    if (name && lower.includes(name.toLowerCase())) out.push(`${where}: names "${name}". Attribute data to Searchscope.`);
  }
  if (/!(\s|$)/.test(text)) out.push(`${where}: exclamation mark in copy.`);
  return out;
}

/** Walk any JSON-ish value and lint every string in it. */
export function lintAllCopy(value: unknown, where = 'asset', avoid: readonly string[] = []): string[] {
  if (typeof value === 'string') return lintCopy(value, where, avoid);
  if (Array.isArray(value)) return value.flatMap((v, i) => lintAllCopy(v, `${where}[${i}]`, avoid));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => lintAllCopy(v, `${where}.${k}`, avoid));
  return [];
}
