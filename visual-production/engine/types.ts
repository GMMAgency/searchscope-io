/**
 * The contract between an asset and the studio / renderer / embed.
 * An asset's composition.ts default-exports a Composition. Keep compositions
 * free of CSS imports and module-level DOM access so Node can import them
 * for validation.
 */
import type { ZodTypeAny } from 'zod';
import type { AssetConfig, VariantConfig } from '../authoring/schema';
import type { Preset } from './presets';
import type { Timeline } from './timeline';

export interface BuildContext<D = unknown> {
  asset: AssetConfig;
  data: D;
  variant: VariantConfig;
  preset: Preset;
  mode: 'light' | 'dark';
  /** Scene durations from asset.yaml, by scene id, so timing stays editable in config. */
  sceneDur: (id: string, fallback: number) => number;
  /** Read a numeric token from the stage, e.g. px('--t-axis'). */
  px: (cssVar: string) => number;
}

export interface Built {
  /** The composed frame. The stage sizes it; a composition never sets its own outer size. */
  root: HTMLElement;
  /** For motion variants. */
  timeline?: Timeline;
  /** For carousels: one element per slide, each the full canvas size. */
  slides?: HTMLElement[];
  /** For interactives: release listeners. */
  destroy?: () => void;
}

export interface Composition<D = unknown> {
  /** Validates data.json. Real data and layout stay separate. */
  dataSchema?: ZodTypeAny;
  /** One builder per preset id this asset supports. */
  variants: Record<string, (ctx: BuildContext<D>) => Built>;
  /** Template/component ids this composition uses, checked against the registry. */
  uses: string[];
  /** Scene ids the composition times, checked against asset.yaml. */
  scenes?: string[];
}

export function defineComposition<D>(c: Composition<D>): Composition<D> {
  return c;
}
