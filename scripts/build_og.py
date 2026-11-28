#!/usr/bin/env python3
"""
Render a post's artwork: the one image a post wears everywhere.

  holding/brand/og/og-blog-<slug>-1200x627.png    OG / link share (PNG, what the networks fetch)
  holding/brand/og/og-blog-<slug>-1200x627.webp   the same for the page: the post hero at 1x
  holding/brand/og/og-blog-<slug>-2400x1254.webp  the same at 2x: the post hero on sharp screens
  social/linkedin/<slug>-landscape.png            with --feed: the link share at 2x, to upload
  social/linkedin/<slug>-portrait.png             with --feed: LinkedIn's 4:5 feed post at 2x

The page copies are WebP because the grain makes a PNG of this canvas about
850 KB at 2x; WebP at q88 is about 55 KB and looks the same. social/ is not
deployed (Netlify publishes holding/ only).

THE DESIGN is the Instrument design system's social canvas (v1.5, section 12):
one idea per canvas, type is the image, set in Geist Mono at a measured size
(Ray, 28 Nov 2026: big display sans read as oversized and off-brand),
monochrome unless the card shows data,
an eyebrow that names the series, the wordmark at the foot, and the mark as
the only graphic element, scaled up. The link share is "title left, mark
right" and is the one canvas allowed the corner ticks. The ground and type
are the system's dark neutrals (paper-d, ink-d), the grid is ~5% ink with its
edges masked, and the mark is the 28-unit mark from favicon.svg.

Renders with headless Chrome because the card uses the site's own webfonts,
and because an HTML template is a thing anyone can open and adjust. The title
size is fitted in the page (largest size that fits its box and line cap), so
a short title is set big and a long one steps down instead of overflowing.

USAGE
  python3 scripts/build_og.py <slug> [<slug> ...]
  python3 scripts/build_og.py --feed <slug>         # also the LinkedIn 4:5 post
  python3 scripts/build_og.py author:<Name>         # an author page's card
  python3 scripts/build_og.py --keep-html <slug>    # leave the source to inspect
"""
import html
import os
import shutil
import subprocess
import sys
import tempfile

from build_post import ROOT, read_post

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT_DIR = os.path.join(ROOT, "holding", "brand", "og")
FEED_DIR = os.path.join(ROOT, "social", "linkedin")
FONTS = os.path.join(ROOT, "holding", "fonts")

# Instrument v1.4 dark neutrals.
GROUND = "#121113"                  # --paper-d
INK = "#F4F1EC"                     # --ink-d
FAINT = "rgba(244, 241, 236, .40)"  # --faint (dark)
TICK = "rgba(244, 241, 236, .34)"   # corner ticks: ink at ~34%
GRID = "rgba(244, 241, 236, .05)"   # coordinate grid: ink at ~5%

# The mark, exactly as favicon.svg and the site header draw it: a 28-unit
# grid, one 1.7 stroke, one bright node and one secondary point at 45%.
MARK = (
    '<svg viewBox="0 0 28 28" aria-hidden="true">'
    '<g stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none">'
    '<path d="M5 10 V5 H10"/><path d="M18 5 H23 V10"/>'
    '<path d="M23 18 V23 H18"/><path d="M10 23 H5 V18"/></g>'
    '<rect x="15" y="8" width="4.6" height="4.6" fill="currentColor"/>'
    '<rect x="8.6" y="15" width="2.6" height="2.6" fill="currentColor" opacity="0.45"/>'
    '</svg>'
)

# A faint grain keeps a large dark field from feeling dead (2 to 5%).
GRAIN = (
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E"
    "%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' "
    "stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
)

# Each canvas: its size and where things sit. Sizes in CSS px at 1x.
CANVASES = {
    # Link share 1200x627: title left, mark right.
    "link": dict(w=1200, h=627, pad=80, tick_in=32, tick_arm=28,
                 eyebrow_top=78, eyebrow_size=17,
                 tbox_top=124, tbox_bottom=136, tbox_w=660,
                 t_max=52, t_min=36, t_lines=4, t_align="center",
                 mark_size=148, mark_right=120, mark_y="50%",
                 foot_bottom=70, word_size=26, meta_size=17,
                 mask="radial-gradient(ellipse 62% 78% at 74% 50%, #000 18%, transparent 78%)"),
    # LinkedIn feed 1080x1350 (4:5): 80px safe margin all round.
    "feed": dict(w=1080, h=1350, pad=88, tick_in=40, tick_arm=36,
                 eyebrow_top=104, eyebrow_size=26,
                 tbox_top=196, tbox_bottom=520, tbox_w=904,
                 t_max=76, t_min=52, t_lines=6, t_align="start",
                 mark_size=200, mark_right=104, mark_y="calc(100% - 250px - 200px)",
                 foot_bottom=96, word_size=36, meta_size=26,
                 mask="radial-gradient(ellipse 80% 70% at 70% 66%, #000 16%, transparent 76%)"),
}

PAGE = """<!doctype html><meta charset="utf-8">
<style>
  @font-face {{ font-family: Geist; src: url("{fonts}/geist-variable.woff2") format("woff2-variations");
    font-weight: 100 900; font-display: block; }}
  @font-face {{ font-family: GeistMono; src: url("{fonts}/geist-mono-400.woff2") format("woff2");
    font-weight: 400; font-display: block; }}
  @font-face {{ font-family: GeistMono; src: url("{fonts}/geist-mono-500.woff2") format("woff2");
    font-weight: 500; font-display: block; }}
  * {{ margin: 0; box-sizing: border-box; }}
  html, body {{ width: {w}px; height: {h}px; }}
  body {{ background: {ground}; color: {ink}; overflow: hidden;
    font-family: Geist, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }}
  .card {{ position: relative; width: {w}px; height: {h}px; overflow: hidden; }}
  .grid {{ position: absolute; inset: 0;
    background-image: linear-gradient(to right, {grid} 1px, transparent 1px),
                      linear-gradient(to bottom, {grid} 1px, transparent 1px);
    background-size: 30px 30px; -webkit-mask-image: {mask}; mask-image: {mask}; }}
  .grain {{ position: absolute; inset: 0; opacity: .035; background-image: {grain};
    mix-blend-mode: screen; }}
  .t {{ position: absolute; width: {tick_arm}px; height: {tick_arm}px; border: 1.5px solid {tick}; }}
  .tl {{ top: {tick_in}px; left: {tick_in}px; border-right: 0; border-bottom: 0; }}
  .tr {{ top: {tick_in}px; right: {tick_in}px; border-left: 0; border-bottom: 0; }}
  .bl {{ bottom: {tick_in}px; left: {tick_in}px; border-right: 0; border-top: 0; }}
  .br {{ bottom: {tick_in}px; right: {tick_in}px; border-left: 0; border-top: 0; }}
  .eyebrow {{ position: absolute; left: {pad}px; top: {eyebrow_top}px;
    font: 500 {eyebrow_size}px/1 GeistMono, monospace; letter-spacing: .08em;
    text-transform: uppercase; color: {faint}; }}
  .tbox {{ position: absolute; left: {pad}px; top: {tbox_top}px; bottom: {tbox_bottom}px;
    width: {tbox_w}px; display: flex; flex-direction: column; justify-content: {t_align}; }}
  h1 {{ font: 500 {t_max}px/1.14 GeistMono, monospace; letter-spacing: -.03em;
    text-wrap: balance; }}
  .mark {{ position: absolute; right: {mark_right}px; top: {mark_y};
    width: {mark_size}px; height: {mark_size}px; color: {ink}; }}
  .mark.mid {{ transform: translateY(-50%); }}
  .mark svg {{ width: 100%; height: 100%; display: block; }}
  .foot {{ position: absolute; left: {pad}px; right: {pad}px; bottom: {foot_bottom}px;
    display: flex; justify-content: space-between; align-items: baseline; }}
  .word {{ font: 500 {word_size}px/1 GeistMono, monospace; letter-spacing: -.04em; }}
  .meta {{ font: 400 {meta_size}px/1 GeistMono, monospace; color: {faint}; }}
</style>
<div class="card">
  <div class="grid"></div><div class="grain"></div>
  <span class="t tl"></span><span class="t tr"></span><span class="t bl"></span><span class="t br"></span>
  <p class="eyebrow">{eyebrow}</p>
  <div class="tbox"><h1>{title}</h1></div>
  <span class="mark{mid}">{mark}</span>
  <div class="foot"><span class="word">searchscope</span><span class="meta">{meta}</span></div>
</div>
<script>
  // The largest size that fits the box in at most N lines, in 2px steps.
  document.fonts.ready.then(function () {{
    var h = document.querySelector('h1'), box = document.querySelector('.tbox');
    var s = {t_max}, lh = 1.14;
    function fits() {{
      var lines = Math.round(h.getBoundingClientRect().height / (s * lh));
      return h.scrollHeight <= box.clientHeight && lines <= {t_lines};
    }}
    while (!fits() && s > {t_min}) {{ s -= 2; h.style.fontSize = s + 'px'; }}
  }});
</script>
"""


def no_orphan(escaped_title):
    """Tie a short last word to the one before it, so a wrapped title never
    drops a single three-letter word onto a line of its own."""
    words = escaped_title.split(" ")
    if len(words) > 2 and len(words[-1]) <= 4:
        words[-2:] = ["&nbsp;".join(words[-2:])]
    return " ".join(words)


def render(canvas, title, eyebrow, meta, out, scale, keep_html=False, tag="og"):
    c = CANVASES[canvas]
    page = PAGE.format(
        fonts="file://" + FONTS, ground=GROUND, ink=INK, faint=FAINT, tick=TICK,
        grid=GRID, grain=GRAIN, mark=MARK, mid=" mid" if c["mark_y"] == "50%" else "",
        eyebrow=html.escape(eyebrow), title=no_orphan(html.escape(title)),
        meta=html.escape(meta), **c)
    tmp = os.path.join(tempfile.gettempdir(), "%s-%s.html" % (tag, canvas))
    with open(tmp, "w", encoding="utf-8") as fh:
        fh.write(page)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run([
        CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        "--allow-file-access-from-files", "--force-device-scale-factor=%d" % scale,
        "--virtual-time-budget=4000",
        "--window-size=%d,%d" % (c["w"], c["h"]), "--screenshot=" + out, "file://" + tmp,
    ], check=True, capture_output=True)
    if keep_html:
        print("source: %s" % tmp)
    else:
        os.remove(tmp)
    return out


def webp(png, out):
    cwebp = shutil.which("cwebp")
    if not cwebp:
        raise SystemExit("cwebp not found: brew install webp")
    subprocess.run([cwebp, "-quiet", "-q", "88", png, "-o", out], check=True)
    return out


def build(slug, keep_html=False, name=None, out_name=None, feed=False):
    """A post's artwork, or an author's card when `name` is given."""
    if name:
        title, eyebrow, meta = name, "Author", ""
    else:
        post, _ = read_post(slug)
        title = post["title"]
        eyebrow = "Product update" if post["category"] == "Product Updates" else "Field notes"
        meta = "By " + post["author"]
    base = os.path.join(OUT_DIR, "og-blog-%s" % (out_name or slug))
    og = render("link", title, eyebrow, meta, base + "-1200x627.png", 1, keep_html, slug or "author")
    wrote = [og]
    if name:
        return wrote
    wrote.append(webp(og, base + "-1200x627.webp"))
    big = os.path.join(tempfile.gettempdir(), "og-%s-2x.png" % slug)
    render("link", title, eyebrow, meta, big, 2, False, slug)
    wrote.append(webp(big, base + "-2400x1254.webp"))
    if feed:
        os.makedirs(FEED_DIR, exist_ok=True)
        land = os.path.join(FEED_DIR, "%s-landscape.png" % slug)
        shutil.copyfile(big, land)
        wrote.append(land)
        wrote.append(render("feed", title, eyebrow, meta,
                            os.path.join(FEED_DIR, "%s-portrait.png" % slug), 2, keep_html, slug))
    os.remove(big)
    return wrote


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    keep = "--keep-html" in sys.argv
    feed = "--feed" in sys.argv
    if not args:
        raise SystemExit(__doc__)
    for slug in args:
        if slug.startswith("author:"):
            who = slug.split(":", 1)[1]
            from build_post import author_slug
            paths = build(None, keep, name=who, out_name="author-" + author_slug(who))
        else:
            paths = build(slug, keep, feed=feed)
        for p in paths:
            print("wrote %s" % os.path.relpath(p, ROOT))
