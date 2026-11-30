import './styles';
import { listAssets } from './assets';
import { PRESETS } from '../engine/presets';
import { CLAIM_STATUS } from '../authoring/schema';
import { h } from '../engine/dom';

const items = listAssets();
const gallery = document.getElementById('gallery')!;
const search = document.getElementById('search') as HTMLInputElement;

function draw() {
  const term = search.value.trim().toLowerCase();
  gallery.replaceChildren(
    ...items
      .filter((a) => !term || [a.id, a.config?.title, a.config?.articleId, a.config?.assetType].join(' ').toLowerCase().includes(term))
      .map((a) =>
        h(
          'li',
          { class: ['gallery-item', a.errors.length ? 'has-errors' : ''] },
          h('p', { class: 'gallery-item__id' }, [a.config?.articleId, a.id].filter(Boolean).join(' · ')),
          h('h2', null, a.config?.title ?? a.id),
          a.config ? h('p', { class: 'gallery-item__purpose' }, a.config.purpose) : null,
          a.config
            ? h(
                'p',
                { class: 'gallery-item__meta' },
                `${a.config.assetType} · ${CLAIM_STATUS[a.config.claimStatus].short} · ${a.config.sampleData ? 'illustrative data' : 'real data'} · review: ${a.config.review.status}`,
              )
            : null,
          a.config
            ? h(
                'ul',
                { class: 'gallery-item__variants' },
                a.config.variants.map((v) => h('li', null, h('a', { href: `./view.html?asset=${a.id}&variant=${v.preset}` }, PRESETS[v.preset].label))),
              )
            : null,
          a.errors.length ? h('ul', { class: 'gallery-item__errors' }, a.errors.map((e) => h('li', null, e))) : null,
        ),
      ),
  );
}
search.oninput = draw;
draw();
