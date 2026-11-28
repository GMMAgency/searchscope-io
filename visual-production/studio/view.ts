import './styles';
import { listAssets, loadAsset } from './assets';
import { mount, type Mounted } from '../engine/stage';
import { PRESETS } from '../engine/presets';
import { CLAIM_STATUS, SOURCE_KIND } from '../authoring/schema';
import { h } from '../engine/dom';

const q = new URLSearchParams(location.search);
const id = q.get('asset') ?? listAssets()[0]?.id ?? '';
const $ = <T extends HTMLElement>(sel: string) => document.getElementById(sel) as T;

let m: Mounted | null = null;
let t = 0;
let playing = false;
let last = 0;

async function boot() {
  const listed = listAssets().find((a) => a.id === id);
  if (!listed?.config) {
    $('title').textContent = id || 'No asset';
    $('meta').textContent = listed?.errors.join(' · ') ?? 'Not found';
    return;
  }
  const cfg = listed.config;
  document.title = `Studio · ${cfg.id}`;
  $('title').textContent = cfg.title;
  $('meta').textContent = [cfg.articleId, cfg.id, cfg.assetType, `review: ${cfg.review.status}`].filter(Boolean).join(' · ');

  const vs = $<HTMLSelectElement>('variant');
  for (const v of cfg.variants) vs.append(h('option', { value: v.preset }, `${PRESETS[v.preset].label} (${v.mode})`));
  vs.value = q.get('variant') ?? cfg.variants[0].preset;
  $<HTMLSelectElement>('mode').value = q.get('mode') ?? '';

  $('sources').replaceChildren(
    h('li', null, h('strong', null, 'Claim: '), CLAIM_STATUS[cfg.claimStatus].label),
    h('li', null, h('strong', null, 'Sample data: '), cfg.sampleData ? 'yes, labelled on every data frame' : 'no'),
    ...cfg.sources.map((s) => h('li', null, h('strong', null, `${SOURCE_KIND[s.kind].label}: `), `${s.label} (${s.period})${s.note ? `. ${s.note}` : ''}`)),
    ...listed.errors.map((e) => h('li', { class: 'is-bad' }, e)),
  );

  const entry = await loadAsset(id);
  const remount = async () => {
    const preset = vs.value;
    const mode = ($<HTMLSelectElement>('mode').value || undefined) as 'light' | 'dark' | undefined;
    m = await mount($('scaler'), entry, preset, { mode });
    const kind = m.preset.kind;
    $('transport').hidden = !m.built.timeline;
    $('cmd').textContent = renderCommand(cfg.id, preset, kind);
    const scenes = m.built.timeline?.scenes ?? [];
    $('scenes-panel').hidden = scenes.length === 0;
    $('scenes').replaceChildren(
      ...scenes.map((sc) =>
        h(
          'li',
          null,
          h('button', { type: 'button', 'data-start': sc.start, onclick: () => go(sc.start + 0.001) }, `${sc.id}`),
          h('span', null, ` ${sc.start.toFixed(1)}s, ${(sc.end - sc.start).toFixed(1)}s`),
        ),
      ),
    );
    const lint = m.built.timeline?.lint() ?? [];
    $('lint').replaceChildren(...(lint.length ? lint.map((l) => h('li', { class: 'is-warn' }, l)) : [h('li', { class: 'is-ok' }, m.built.timeline ? 'No problems found.' : 'Not a motion variant.')]));
    const scrub = $<HTMLInputElement>('scrub');
    scrub.max = String(m.duration || 1);
    fit();
    go(Math.min(t, m.duration));
  };
  vs.onchange = $<HTMLSelectElement>('mode').onchange = () => void remount();
  $<HTMLSelectElement>('zoom').onchange = fit;
  window.addEventListener('resize', fit);
  await remount();
}

function renderCommand(asset: string, preset: string, kind: string) {
  const base = `cd visual-production && npm run render -- ${asset} --variant ${preset}`;
  if (kind === 'video') return `${base}            # MP4 + WebM + poster + contact sheet\n${base} --stills   # one PNG per scene`;
  if (kind === 'carousel') return `${base}   # one PNG per slide + PDF`;
  return `${base}   # PNG`;
}

function fit() {
  if (!m) return;
  const vp = $('viewport');
  const z = $<HTMLSelectElement>('zoom').value;
  const avail = vp.clientWidth - 48;
  const availH = vp.clientHeight - 48;
  const scale = z === 'fit' ? Math.min(avail / m.preset.width, availH / m.preset.height, 1) : z === 'phone' ? 390 / m.preset.width : Number(z);
  const sc = $('scaler');
  sc.style.transform = `scale(${scale})`;
  sc.style.width = `${m.preset.width}px`;
  sc.style.height = `${m.preset.height}px`;
  sc.parentElement!.style.setProperty('--scaled-w', `${m.preset.width * scale}px`);
  sc.parentElement!.style.setProperty('--scaled-h', `${m.preset.height * scale}px`);
}

function go(time: number) {
  if (!m) return;
  t = Math.max(0, Math.min(time, m.duration));
  m.seek(t);
  $<HTMLInputElement>('scrub').value = String(t);
  const sc = m.built.timeline?.sceneAt(t);
  $('time').textContent = `${t.toFixed(2)}s / ${m.duration.toFixed(2)}s${sc ? ` · ${sc.id}` : ''}`;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#scenes button')) b.classList.toggle('is-on', sc?.id === b.textContent);
  const issues = m.issues();
  $('checks').replaceChildren(...(issues.length ? issues.map((i) => h('li', { class: 'is-bad' }, i)) : [h('li', { class: 'is-ok' }, 'Labels present, nothing clipped.')]));
}

function frame(now: number) {
  if (!playing || !m) return;
  const dt = (now - last) / 1000;
  last = now;
  if (t + dt >= m.duration) {
    go(m.duration);
    setPlaying(false);
    return;
  }
  go(t + dt);
  requestAnimationFrame(frame);
}
function setPlaying(p: boolean) {
  playing = p;
  $('play').textContent = p ? 'Pause' : 'Play';
  if (p) {
    if (m && t >= m.duration) t = 0;
    last = performance.now();
    requestAnimationFrame(frame);
  }
}
const step = (dir: number) => go(t + dir / (m?.preset.fps ?? 30));
const jump = (dir: number) => {
  const scenes = m?.built.timeline?.scenes ?? [];
  const cur = scenes.findIndex((s) => t >= s.start && t < s.end);
  const nxt = scenes[Math.max(0, Math.min(scenes.length - 1, cur + dir))];
  if (nxt) go(nxt.start + 0.001);
};

$('play').onclick = () => setPlaying(!playing);
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$<HTMLInputElement>('scrub').oninput = (e) => go(Number((e.target as HTMLInputElement).value));
$('copy').onclick = () => void navigator.clipboard.writeText($('cmd').textContent ?? '');
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest('select, input')) return;
  if (e.key === ' ') {
    e.preventDefault();
    setPlaying(!playing);
  } else if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === ']') jump(1);
  else if (e.key === '[') jump(-1);
});

boot().catch((e) => {
  $('meta').textContent = e instanceof Error ? e.message : String(e);
  $('meta').classList.add('is-bad');
});
