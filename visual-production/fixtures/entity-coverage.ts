/**
 * The entity coverage article (EC01) example, shared by all six graphics so
 * they agree with each other. Illustrative: no client, competitor or AI-answer
 * data. Every figure a reader sees is computed here, never typed into a
 * composition.
 */
import raw from './entity-coverage.json';

export const EC = raw;
export type EntityCoverage = typeof raw;
export type BrandId = 'client' | 'a' | 'b';

export const brandName = (id: string, d: EntityCoverage = raw) =>
  id === 'none' ? 'No brand' : (d.brands.find((b) => b.id === id)?.name ?? id);
export const entityName = (id: string, d: EntityCoverage = raw) => d.entities.find((e) => e.id === id)?.name ?? id;

/** Quadrant split: a score at or above this is "strong". */
export const SPLIT = 50;

export function quadrant(e: { ai: number; client: number }) {
  const cov = e.client >= SPLIT ? 'strong' : 'weak';
  const ai = e.ai >= SPLIT ? 'strong' : 'weak';
  return { cov, ai, key: `${cov}-${ai}` as const };
}

/** Heatmap: the gap between AI-answer prevalence and the client's coverage, largest first. */
export function gaps(d: EntityCoverage = raw) {
  return d.entities
    .map((e) => ({ id: e.id, name: e.name, gap: e.ai - e.client }))
    .sort((x, y) => y.gap - x.gap);
}

/** Association graph: each core entity's status, decided by the edges, not typed in. */
export function entityStatus(d: EntityCoverage = raw) {
  return d.entities
    .filter((e) => e.core)
    .map((e) => {
      const edges = d.associations.filter((a) => a.entity === e.id);
      const owner = edges.filter((a) => a.brand !== 'client' && a.answers >= d.ownedFloor).sort((x, y) => y.answers - x.answers)[0];
      const clientEdge = edges.find((a) => a.brand === 'client');
      const status = owner ? 'owned' : 'unowned';
      return { id: e.id, name: e.name, status, owner: owner?.brand ?? null, top: Math.max(0, ...edges.map((a) => a.answers)), clientEdge: clientEdge ?? null };
    });
}

/** Citation network totals. */
export function citationTotals(d: EntityCoverage = raw) {
  const bySource = d.sources.map((s) => ({ id: s.id, name: s.name, n: Object.values(s.toEntity).reduce((a, b) => a + b, 0) }));
  const byEntity = d.entities
    .filter((e) => e.core)
    .map((e) => ({ id: e.id, name: e.name, n: d.sources.reduce((a, s) => a + ((s.toEntity as Record<string, number>)[e.id] ?? 0), 0) }));
  const brandIds = ['a', 'b', 'client', 'none'];
  const byBrand = brandIds.map((id) => ({
    id,
    name: brandName(id, d),
    n: Object.values(d.entityToBrand).reduce((a, m) => a + ((m as Record<string, number>)[id] ?? 0), 0),
  }));
  const total = bySource.reduce((a, s) => a + s.n, 0);
  const own = (id: string) => bySource.find((s) => s.id === id)!.n;
  const thirdParty = total - own('client-site') - own('competitor-sites');
  return { bySource, byEntity, byBrand, total, thirdParty, thirdPartyPct: Math.round((thirdParty / total) * 100) };
}

export const fmt = (n: number) => n.toLocaleString('en-US');
