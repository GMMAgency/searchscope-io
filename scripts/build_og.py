#!/usr/bin/env python3
"""
Render a post's share image: the picture LinkedIn, Slack, X and the rest show
when someone shares the post's link.

  holding/brand/og/og-blog-<slug>-1200x627.png   the link share (og:image)
  social/linkedin/<slug>-landscape.png           with --feed: the same at 2x, to upload
  social/linkedin/<slug>-portrait.png            with --feed: LinkedIn's 4:5 feed post at 2x

social/ is not deployed (Netlify publishes holding/ only).

THE LINK SHARE is the share card every other page on the site already has
(og-platform-analyzers, og-knowledge-base-*, og-blog): the dark grid with the
corner ticks, the mark on the left, the title in Geist beside it with the
byline under it in Geist Mono, and the mark and wordmark on the right. A long
title wraps at the same size, up to three lines, so a long card reads as the
same card. Ray, 30 Nov 2026: the blog's cards had become a different design
from the rest of the site and should match it.

Stu made that set in September 2026 (#76) with a tool that was never
committed, so every number in LINK_PAGE was measured back off his images.
Rendered against og-knowledge-base-workspace-cannibalization,
og-platform-analyzers and the September product update cards, each element
lands within 1 to 3px of his. Change a number and you leave his set behind.

THE LINKEDIN PORTRAIT (--feed) is not a page's share image. It keeps the
Instrument social canvas (v1.5, section 12): Geist Mono title, an eyebrow
naming the series, the wordmark at the foot and the mark scaled up.

Renders with headless Chrome because the cards use the site's own webfonts,
and because an HTML template is a thing anyone can open and adjust. The
wordmark is Geist Mono 600, a weight the site doesn't serve, so the link
share takes its mono weights from @fontsource/geist-mono (npm install).

USAGE
  python3 scripts/build_og.py <slug> [<slug> ...]
  python3 scripts/build_og.py --feed <slug>         # also the LinkedIn images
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
MONO = os.path.join(ROOT, "node_modules", "@fontsource", "geist-mono", "files")

# Instrument dark neutrals.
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

# --- The link share: the site's share card, 1200x627 ----------------------

# Measured off Stu's cards. The grid is 30px at ~5.4% ink, faded towards the
# edges by an ellipse centred a little above the middle. The text block is
# centred on the canvas whatever its height; the two marks stay put.
LINK_PAGE = """<!doctype html><meta charset="utf-8">
<style>
  @font-face {{ font-family: Geist; src: url("{fonts}/geist-variable.woff2") format("woff2-variations");
    font-weight: 100 900; font-display: block; }}
  @font-face {{ font-family: GeistMono; src: url("{mono}/geist-mono-latin-500-normal.woff2") format("woff2");
    font-weight: 500; font-display: block; }}
  @font-face {{ font-family: GeistMono; src: url("{mono}/geist-mono-latin-600-normal.woff2") format("woff2");
    font-weight: 600; font-display: block; }}
  * {{ margin: 0; box-sizing: border-box; }}
  html, body {{ width: 1200px; height: 627px; }}
  body {{ background: {ground}; color: {ink}; overflow: hidden;
    font-family: Geist, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }}
  .card {{ position: relative; width: 1200px; height: 627px; overflow: hidden; }}
  .grid {{ position: absolute; inset: 0;
    background-image: linear-gradient(to right, rgba(244, 241, 236, .054) 1px, transparent 1px),
                      linear-gradient(to bottom, rgba(244, 241, 236, .054) 1px, transparent 1px);
    background-size: 30px 30px;
    -webkit-mask-image: radial-gradient(ellipse 900px 376px at 50% 44%, #000 50%, transparent 120%);
    mask-image: radial-gradient(ellipse 900px 376px at 50% 44%, #000 50%, transparent 120%); }}
  .t {{ position: absolute; width: 55px; height: 55px; border: 2px solid rgba(244, 241, 236, .30); }}
  .tl {{ top: 35px; left: 35px; border-right: 0; border-bottom: 0; }}
  .tr {{ top: 35px; right: 35px; border-left: 0; border-bottom: 0; }}
  .bl {{ bottom: 35px; left: 35px; border-right: 0; border-top: 0; }}
  .br {{ bottom: 35px; right: 35px; border-left: 0; border-top: 0; }}
  svg {{ display: block; width: 100%; height: 100%; }}
  .mark {{ position: absolute; left: 63px; top: 287px; width: 54px; height: 54px; opacity: .85; }}
  .wmark {{ position: absolute; left: 904px; top: 298px; width: 31.5px; height: 31.5px; }}
  .word {{ position: absolute; right: 64px; top: 0; height: 627px; display: flex; align-items: center;
    font: 600 28px/1 GeistMono, monospace; }}
  .text {{ position: absolute; left: 155px; top: -7px; width: 720px; height: 627px;
    display: flex; flex-direction: column; justify-content: center; }}
  h1 {{ font-weight: 600; font-size: 72px; line-height: 72.5px; letter-spacing: -.062em;
    word-spacing: .055em; text-wrap: pretty; }}
  .meta {{ margin-top: 24px; font: 500 25px/30px GeistMono, monospace; letter-spacing: .04em;
    color: #ABA8A6; }}
</style>
<div class="card">
  <div class="grid"></div>
  <span class="t tl"></span><span class="t tr"></span><span class="t bl"></span><span class="t br"></span>
  <span class="mark">{mark}</span>
  <div class="text"><h1>{title}</h1>{meta}</div>
  <span class="wmark">{mark}</span><span class="word">searchscope</span>
</div>
<script>
  // Stu's cards hold one size for up to three lines. A title that needs a
  // fourth steps down instead, so it stays clear of the corner ticks.
  document.fonts.ready.then(function () {{
    var h = document.querySelector('h1'), s = 72;
    function lines() {{ return Math.round(h.getBoundingClientRect().height / (s * 72.5 / 72)); }}
    while (lines() > 3 && s > 48) {{
      s -= 4; h.style.fontSize = s + 'px'; h.style.lineHeight = (s * 72.5 / 72) + 'px';
    }}
  }});
</script>
"""

# --- The LinkedIn portrait: the Instrument social canvas, 1080x1350 --------

FEED = dict(w=1080, h=1350, pad=88, tick_in=40, tick_arm=36,
            eyebrow_top=104, eyebrow_size=26,
            tbox_top=196, tbox_bottom=520, tbox_w=904,
            t_max=76, t_min=52, t_lines=6,
            mark_size=200, mark_right=104, mark_top="calc(100% - 250px - 200px)",
            foot_bottom=96, word_size=36, meta_size=26,
            mask="radial-gradient(ellipse 80% 70% at 70% 66%, #000 16%, transparent 76%)")

# A faint grain keeps a large dark field from feeling dead (2 to 5%).
GRAIN = (
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E"
    "%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' "
    "stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
)

FEED_PAGE = """<!doctype html><meta charset="utf-8">
<style>
  @font-face {{ font-family: GeistMono; src: url("{fonts}/geist-mono-400.woff2") format("woff2");
    font-weight: 400; font-display: block; }}
  @font-face {{ font-family: GeistMono; src: url("{fonts}/geist-mono-500.woff2") format("woff2");
    font-weight: 500; font-display: block; }}
  * {{ margin: 0; box-sizing: border-box; }}
  html, body {{ width: {w}px; height: {h}px; }}
  body {{ background: {ground}; color: {ink}; overflow: hidden; -webkit-font-smoothing: antialiased; }}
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
    width: {tbox_w}px; display: flex; flex-direction: column; justify-content: start; }}
  h1 {{ font: 500 {t_max}px/1.14 GeistMono, monospace; letter-spacing: -.03em;
    text-wrap: balance; }}
  .mark {{ position: absolute; right: {mark_right}px; top: {mark_top};
    width: {mark_size}px; height: {mark_size}px; color: {ink}; }}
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
  <span class="mark">{mark}</span>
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


def link_page(title, lines):
    if not os.path.isdir(MONO):
        raise SystemExit("%s is missing: run  npm install" % os.path.relpath(MONO, ROOT))
    meta = ""
    if lines:
        meta = '<p class="meta">%s</p>' % "<br>".join(html.escape(l) for l in lines)
    return LINK_PAGE.format(
        fonts="file://" + FONTS, mono="file://" + MONO, ground=GROUND, ink=INK, mark=MARK,
        title=no_orphan(html.escape(title)), meta=meta)


def feed_page(title, eyebrow, meta):
    return FEED_PAGE.format(
        fonts="file://" + FONTS, ground=GROUND, ink=INK, faint=FAINT, tick=TICK,
        grid=GRID, grain=GRAIN, mark=MARK, eyebrow=html.escape(eyebrow),
        title=no_orphan(html.escape(title)), meta=html.escape(meta), **FEED)


def shoot(page, w, h, out, scale, keep_html=False, tag="og"):
    tmp = os.path.join(tempfile.gettempdir(), "%s-%dx%d.html" % (tag, w, h))
    with open(tmp, "w", encoding="utf-8") as fh:
        fh.write(page)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run([
        CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        "--allow-file-access-from-files", "--force-device-scale-factor=%d" % scale,
        "--virtual-time-budget=4000",
        "--window-size=%d,%d" % (w, h), "--screenshot=" + out, "file://" + tmp,
    ], check=True, capture_output=True)
    if keep_html:
        print("source: %s" % tmp)
    else:
        os.remove(tmp)
    return out


def build(slug, keep_html=False, name=None, out_name=None, feed=False):
    """A post's share card, or an author's when `name` is given: the name
    alone, as on Stu's author card."""
    if name:
        title, lines = name, []
    else:
        post, _ = read_post(slug)
        title = post["title"]
        update = post["category"] == "Product Updates"
        lines = ["By " + post["author"]] + (["Product update"] if update else [])
    tag = slug or "author"
    page = link_page(title, lines)
    out = os.path.join(OUT_DIR, "og-blog-%s-1200x627.png" % (out_name or slug))
    wrote = [shoot(page, 1200, 627, out, 1, keep_html, tag)]
    if feed and not name:
        os.makedirs(FEED_DIR, exist_ok=True)
        wrote.append(shoot(page, 1200, 627,
                           os.path.join(FEED_DIR, "%s-landscape.png" % slug), 2, False, tag))
        eyebrow = "Product update" if update else "Field notes"
        wrote.append(shoot(feed_page(title, eyebrow, "By " + post["author"]),
                           FEED["w"], FEED["h"],
                           os.path.join(FEED_DIR, "%s-portrait.png" % slug), 2, keep_html, tag))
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
