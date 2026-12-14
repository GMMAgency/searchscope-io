#!/usr/bin/env python3
"""
Build a product-update post page under holding/blog/<slug>/index.html.

WHY THIS EXISTS. The live blog pages are hand-coded static HTML with no build
step (netlify.toml publishes `holding/` with an empty command). The scripts
that originally generated them (build-blog.py, add-og-tags.py, blog_mocks.py)
were never committed and no longer exist, so the only way to add a post was to
copy a 1,500 line sibling and hand-edit the ~118 lines that differ. This puts
that back, committed this time.

HOW IT WORKS. A sibling page is the template. Only the slots listed in SLOTS
vary between siblings, and each is matched by content anchor rather than line
number, so the template can move underneath it. Everything else, including the
whole inline CSS block, is copied through byte for byte.

INPUTS
  posts/<slug>.md             frontmatter + body
  scripts/scenes/<slug>.html  the hero picture, built from the .u-* primitives
                              already in the shared CSS (add no new CSS rules,
                              or the CSS block stops being identical across
                              pages and the next person has to diff 15 files).
                              OPTIONAL once a page exists: leave it out and the
                              page keeps the picture it already has, which is
                              what makes a copy edit safe to run over the whole
                              blog.

TEMPLATE. A page that already exists is its own template, so rebuilding it
touches the copy and nothing else: its hero picture and its More posts grid
come through untouched. A brand new post uses a sibling instead.

USAGE
  python3 scripts/build_post.py <slug> [<slug> ...]
"""
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIBLING = os.path.join(ROOT, "holding", "blog", "search-operating-model", "index.html")
SITE = "https://searchscope.io"
WORDS_PER_MINUTE = 200

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]

# An author's page lives at a slug that must not move, whatever the display
# name becomes: /blog/author/ray/ is a live URL and is in the sitemap.
AUTHOR_SLUGS = {"ray olaibi": "ray", "ray": "ray", "stu": "stu"}

# The LinkedIn link under a byline is the person's, not the company's. An
# author with no entry here falls back to the company page.
AUTHOR_LINKEDIN = {
    "ray": "https://www.linkedin.com/in/ray-olaibi-540875121/",
}
COMPANY_LINKEDIN = "https://www.linkedin.com/company/searchscope-ai"


def author_slug(name):
    key = name.strip().lower()
    if key in AUTHOR_SLUGS:
        return AUTHOR_SLUGS[key]
    return re.sub(r"[^a-z0-9]+", "-", key.split()[0]).strip("-")


def author_linkedin(name):
    return AUTHOR_LINKEDIN.get(author_slug(name), COMPANY_LINKEDIN)


# ---------------------------------------------------------------- frontmatter

def read_post(slug):
    path = os.path.join(ROOT, "posts", slug + ".md")
    with open(path, encoding="utf-8") as fh:
        raw = fh.read()
    if not raw.startswith("---"):
        raise SystemExit("%s has no frontmatter" % path)
    _, front, body = raw.split("---", 2)
    meta = {}
    for line in front.strip().split("\n"):
        if ":" in line:
            key, value = line.split(":", 1)
            meta[key.strip()] = value.strip().strip("'\"")
    for required in ("title", "description", "pubDate", "author", "category"):
        if required not in meta:
            raise SystemExit("%s is missing %s" % (path, required))
    return meta, body.strip()


def tag_list(meta):
    """`tags: ['Search Systems']` in the frontmatter. They join the category in
    the JSON-LD keywords, but articleSection stays the single category."""
    raw = meta.get("tags", "").strip()
    if not raw.startswith("["):
        return []
    return [t.strip().strip("'\"") for t in raw[1:-1].split(",") if t.strip()]


def pretty_date(iso):
    year, month, day = iso.split("-")
    return "%s %d, %s" % (MONTHS[int(month) - 1], int(day), year)


# ------------------------------------------------------------------- markdown

def slugify(text):
    text = re.sub(r"<[^>]+>", "", text).lower()
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    return re.sub(r"[\s-]+", "-", text).strip("-")


def smarten(text):
    """Curly quotes, matching what the existing pages use."""
    text = re.sub(r'"([^"]*)"', lambda m: "&ldquo;" + m.group(1) + "&rdquo;", text)
    return text.replace("'", "&rsquo;")


def inline(text):
    """Escape, then apply links, bold and italic. Order matters: escaping
    first means a literal < in copy survives, and the markup we add after is
    the only markup that reaches the page."""
    text = html.escape(text, quote=False)
    text = smarten(text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", text)
    return text


def render(body):
    """Markdown to the prose HTML these pages use. Returns (html, headings)."""
    fences = []

    def stash(m):
        fences.append(m.group(1))
        return "\n\n\x00%d\x00\n\n" % (len(fences) - 1)

    body = re.sub(r"```[^\n]*\n(.*?)```[ \t]*", stash, body, flags=re.S)

    out, headings, bullets = [], [], []
    ordered = [False]
    figs = [0]

    def flush():
        if bullets:
            tag = "ol" if ordered[0] else "ul"
            out.append("<%s>" % tag)
            out.extend("<li>%s</li>" % b for b in bullets)
            out.append("</%s>" % tag)
            bullets.clear()

    for block in re.split(r"\n\s*\n", body):
        block = block.strip()
        if not block:
            continue
        fenced = re.fullmatch(r"\x00(\d+)\x00", block)
        if fenced:
            flush()
            out.append("<pre><code>%s</code></pre>"
                       % html.escape(fences[int(fenced.group(1))], quote=True))
        elif block.startswith("::figure "):
            flush()
            out.append(figure(block[len("::figure "):].strip(), figs))
        elif block.startswith("::screenshot "):
            flush()
            out.append(screenshot(block, figs))
        elif block.startswith("::video "):
            flush()
            out.append(video(block))
        elif all(line.strip().startswith("|") for line in block.split("\n")):
            flush()
            out.append(table(block, headings[-1][1] if headings else "Table"))
        elif block.startswith("### "):
            flush()
            sub = block[4:].strip()
            out.append('<h3 id="%s">%s</h3>' % (slugify(sub), inline(sub)))
        elif block.startswith("## "):
            flush()
            heading = block[3:].strip()
            anchor = slugify(heading)
            headings.append((anchor, inline(heading)))
            out.append('<h2 id="%s">%s</h2>' % (anchor, inline(heading)))
        elif block.startswith(("- ", "* ")) or re.match(r"^\d+\. ", block):
            numbered = bool(re.match(r"^\d+\. ", block))
            if bullets and numbered != ordered[0]:
                flush()
            ordered[0] = numbered
            for line in block.split("\n"):
                item = line.strip()
                item = re.sub(r"^(?:[-*]|\d+\.)\s+", "", item)
                bullets.append(inline(item))
        else:
            flush()
            out.append("<p>%s</p>" % inline(" ".join(block.split("\n"))))
    flush()
    if any("pshot--motion" in o for o in out):
        out.append(MOTION_SCRIPT)
    if any("data-vplay" in o for o in out):
        out.append(VIDEO_SCRIPT)
    return "\n".join(out), headings


def figure(visual_id, counter):
    """A graphic published from visual-production into holding/visuals/<id>/.
    Its manifest supplies the alt text, caption, label and both sizes, so the
    figure in the post always matches what was reviewed. The phone version is
    a separate layout, not a shrunk copy, so it is swapped in below 640px."""
    path = os.path.join(ROOT, "holding", "visuals", visual_id, "visual.json")
    if not os.path.exists(path):
        raise SystemExit("figure %s: no %s (run npm run publish-visuals in visual-production)"
                         % (visual_id, os.path.relpath(path, ROOT)))
    with open(path, encoding="utf-8") as fh:
        v = json.load(fh)
    counter[0] += 1
    n = counter[0]
    label = ('<span class="pshot__demo">%s</span>' % html.escape(v["label"])) if v.get("label") else ""
    if v.get("video"):
        return motion_figure(v, n, label)
    return (
        '<figure class="pshot pshot--visual" id="fig-%d">'
        '<picture><source media="(max-width: 640px)" srcset="%s" width="%d" height="%d">'
        '<img src="%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async"></picture>'
        '<figcaption class="pshot__cap"><span class="pshot__fig">Fig %d</span><p>%s</p>%s</figcaption>'
        '</figure>'
    ) % (n, v["srcMobile"], v["widthMobile"], v["heightMobile"], v["src"], v["width"], v["height"],
         html.escape(v["alt"], quote=True), n, inline(v["caption"]), label)


def table(block, label):
    """A markdown table (header row, |---| row, body rows). The first cell of
    each body row is its row header. It sits in a box that scrolls sideways on
    a phone, so the page itself never does; the box is focusable and named
    after its section so a keyboard can scroll it too."""
    rows = [[c.strip() for c in line.strip().strip("|").split("|")] for line in block.split("\n")]
    if len(rows) < 3 or not all(re.fullmatch(r":?-{3,}:?", c) for c in rows[1]):
        raise SystemExit("table needs a header row and a |---| row: %s" % block.split("\n")[0])
    head, body = rows[0], rows[2:]
    name = re.sub(r"<[^>]+>", "", label)
    thead = "".join('<th scope="col">%s</th>' % inline(c) for c in head)
    tbody = "".join(
        "<tr>" + '<th scope="row">%s</th>' % inline(r[0]) + "".join("<td>%s</td>" % inline(c) for c in r[1:]) + "</tr>"
        for r in body)
    return ('<div class="ptable" role="region" aria-label="%s" tabindex="0"><table>'
            '<thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>') % (name, thead, tbody)


def motion_figure(v, n, label):
    """A graphic with a looping video (visual.json has a `video` block). On a
    desktop column the video plays while it's on screen, silent and looped
    like a GIF, with the still PNG as its poster. It waits for MOTION_SCRIPT,
    so without script, on a phone, or with reduced motion turned on, readers
    see the still (the phone gets its own layout as an image). The toggle
    lets anyone stop it: pausing reloads the video, so it shows its poster,
    the finished picture, and Play builds it again from the start."""
    vid = v["video"]
    alt = html.escape(v["alt"], quote=True)
    return (
        '<figure class="pshot pshot--visual pshot--motion" id="fig-%d">'
        '<div class="pshot__play">'
        '<video class="pshot__vid" data-motion width="%d" height="%d" poster="%s" muted loop playsinline preload="none" aria-label="%s">'
        '<source src="%s" type="video/webm"><source src="%s" type="video/mp4"></video>'
        '<button type="button" class="pshot__toggle" hidden>Pause</button></div>'
        '<img class="pshot__still" src="%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async">'
        '<figcaption class="pshot__cap"><span class="pshot__fig">Fig %d</span><p>%s</p>%s</figcaption>'
        '</figure>'
    ) % (n, vid["width"], vid["height"], v["src"], alt, vid["webm"], vid["mp4"],
         v["srcMobile"], v["widthMobile"], v["heightMobile"], alt, n, inline(v["caption"]), label)


# A big play button over the middle of a narrated video. Phones show only a small play control in the corner,
# and on some a tap on the picture only shows the controls, so the video seemed not to work (Ray, 14 Dec 2026:
# "video on this blog post and the prior don't work on mobile view"). One tap on the button plays it; the button
# goes once the video plays and comes back if it is stopped at the start. Styled inline: the shared CSS block has
# to stay identical across post pages.
PLAY_BUTTON = (
    '<button type="button" data-vplay aria-label="Play the video" style="position:absolute;left:50%;top:50%;'
    'transform:translate(-50%,-50%);width:60px;height:60px;padding:0;border:0;border-radius:50%;'
    'background:rgba(255,255,255,0.94);color:#121110;display:flex;align-items:center;justify-content:center;'
    'cursor:pointer;-webkit-tap-highlight-color:transparent">'
    '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg></button>'
)
VIDEO_SCRIPT = (
    "<script>(function(){Array.prototype.forEach.call(document.querySelectorAll('button[data-vplay]'),function(b){"
    "var v=b.parentNode.querySelector('video');if(!v)return;"
    "function hide(){b.style.display='none';}"
    "function back(){if(v.paused&&v.currentTime<0.1)b.style.display='flex';}"
    "b.addEventListener('click',function(){var p=v.play();if(p&&p.catch)p.catch(function(){b.style.display='flex';});hide();});"
    "v.addEventListener('play',hide);v.addEventListener('playing',hide);v.addEventListener('emptied',back);});})();</script>"
)


# Plays a motion figure only while it is on screen, never on a phone or with
# reduced motion on (those readers can still press Play), and lets anyone
# pause it. Added once, after the prose, on pages that have a motion figure.
MOTION_SCRIPT = (
    "<script>(function(){var vs=document.querySelectorAll('video[data-motion]');if(!vs.length||!('IntersectionObserver' in window))return;"
    "var calm=matchMedia('(prefers-reduced-motion: reduce)'),narrow=matchMedia('(max-width: 640px)');"
    "Array.prototype.forEach.call(vs,function(v){var b=v.parentNode.querySelector('.pshot__toggle'),stop=calm.matches,seen=false;"
    "function sync(){if(seen&&!stop&&!narrow.matches){var p=v.play();if(p&&p.catch)p.catch(function(){});}else{v.pause();}"
    "b.textContent=stop?'Play':'Pause';b.setAttribute('aria-label',(stop?'Play':'Pause')+' the animation');}"
    "new IntersectionObserver(function(es){es.forEach(function(e){seen=e.isIntersecting;sync();});},{threshold:0.35}).observe(v);"
    "b.addEventListener('click',function(){stop=!stop;if(stop){v.pause();v.load();}sync();});"
    "b.hidden=false;sync();});})();</script>"
)


SCREENSHOT_FIELDS = {"url", "caption", "label", "max-width", "alt"}


def screenshot(block, counter):
    """An app screenshot in the browser frame the product updates use (.pshot):

        ::screenshot /brand/screens/adv-brief.webp 846x704
        url: app.searchscope.io/intelligence/strategic-advisor
        caption: The same conversation turned into a Content Studio brief.
        label: Demo data
        max-width: 948px     (optional)
        alt: ...             (optional: the caption by default)

    These were pasted into the pages by hand, so rebuilding a product update
    from posts/<slug>.md dropped them (found 29 Nov 2026). The markup matches
    the hand-written figures attribute for attribute."""
    lines = block.split("\n")
    head = lines[0][len("::screenshot "):].split()
    if len(head) != 2 or not re.fullmatch(r"\d+x\d+", head[1]):
        raise SystemExit("::screenshot needs an image path and WIDTHxHEIGHT: %s" % lines[0])
    src, (width, height) = head[0], head[1].split("x")
    if not os.path.exists(os.path.join(ROOT, "holding", src.lstrip("/"))):
        raise SystemExit("::screenshot: no image at holding%s" % src)
    fields = {}
    for line in lines[1:]:
        key, sep, value = line.partition(":")
        key = key.strip()
        if not sep or key not in SCREENSHOT_FIELDS:
            raise SystemExit("::screenshot %s: can't read %r (fields: %s)"
                             % (src, line, ", ".join(sorted(SCREENSHOT_FIELDS))))
        fields[key] = value.strip()
    missing = {"url", "caption", "label"} - set(fields)
    if missing:
        raise SystemExit("::screenshot %s is missing %s" % (src, ", ".join(sorted(missing))))
    counter[0] += 1
    text = lambda t: html.escape(t, quote=False)
    attr = lambda t: text(t).replace('"', "&quot;")
    style = ' style="max-width:%s"' % attr(fields["max-width"]) if "max-width" in fields else ""
    return (
        '<figure class="pshot"%s><div class="pshot__frame"><span aria-hidden="true" class="pshot__ticks">'
        '<i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>'
        '<div class="pshot__win"><div class="pshot__bar"><span aria-hidden="true" class="pshot__dots">'
        '<i></i><i></i><i></i></span><span class="pshot__url">%s</span></div>'
        '<img alt="%s" decoding="async" height="%s" loading="lazy" src="%s" width="%s"/></div></div>'
        '<figcaption class="pshot__cap"><span class="pshot__fig">Fig %d</span><p>%s</p>'
        '<span class="pshot__demo">%s</span></figcaption></figure>'
    ) % (style, text(fields["url"]), attr(fields.get("alt", fields["caption"])), height, attr(src), width,
         counter[0], text(fields["caption"]), text(fields["label"]))


VIDEO_FIELDS = {"poster", "captions", "caption", "label", "length"}


def video(block):
    """A narrated video with its own controls (the demonstration in a how-to
    post):

        ::video /blog/<slug>/demo.mp4 1920x1080
        poster: /blog/<slug>/demo.jpg
        captions: /blog/<slug>/demo.vtt     (optional)
        caption: What the video shows.
        label: Real data
        length: 5 min 22                     (optional)

    Unlike a motion figure it has sound, so it never plays by itself: the
    reader presses play. It isn't numbered as a figure. The video is styled
    inline (the same rule .pshot img has), because the shared CSS block has to
    stay identical across post pages."""
    lines = block.split("\n")
    head = lines[0][len("::video "):].split()
    if len(head) != 2 or not re.fullmatch(r"\d+x\d+", head[1]):
        raise SystemExit("::video needs a file path and WIDTHxHEIGHT: %s" % lines[0])
    src, (width, height) = head[0], head[1].split("x")
    fields = {}
    for line in lines[1:]:
        key, sep, value = line.partition(":")
        key = key.strip()
        if not sep or key not in VIDEO_FIELDS:
            raise SystemExit("::video %s: can't read %r (fields: %s)" % (src, line, ", ".join(sorted(VIDEO_FIELDS))))
        fields[key] = value.strip()
    missing = {"poster", "caption", "label"} - set(fields)
    if missing:
        raise SystemExit("::video %s is missing %s" % (src, ", ".join(sorted(missing))))
    for path in [src, fields["poster"]] + ([fields["captions"]] if "captions" in fields else []):
        if not os.path.exists(os.path.join(ROOT, "holding", path.lstrip("/"))):
            raise SystemExit("::video: no file at holding%s" % path)
    attr = lambda t: html.escape(t, quote=True)
    track = ('<track kind="captions" src="%s" srclang="en" label="English">' % attr(fields["captions"])) if "captions" in fields else ""
    tag = "Video" + ((" · " + html.escape(fields["length"])) if "length" in fields else "")
    return (
        '<figure class="pshot pshot--visual"><div style="position:relative">'
        '<video controls playsinline preload="metadata" width="%s" height="%s" poster="%s" aria-label="%s" '
        'style="display:block;width:100%%;height:auto;background:#121110">'
        '<source src="%s" type="video/mp4">%s</video>' + PLAY_BUTTON.replace("%", "%%") + '</div>'
        '<figcaption class="pshot__cap"><span class="pshot__fig">%s</span><p>%s</p>'
        '<span class="pshot__demo">%s</span></figcaption></figure>'
    ) % (width, height, attr(fields["poster"]), attr(fields["caption"]), attr(src), track, tag,
         inline(fields["caption"]), html.escape(fields["label"]))


def word_count(body):
    """Whitespace-split the markdown body, which is what the original
    generator did. Verified against the wordCount in all eight existing
    product-update pages, so a rebuild never silently reprices a read time.
    A ::screenshot block isn't counted: it was never in the body the pages
    were counted from."""
    blocks = [b for b in re.split(r"\n\s*\n", body) if not b.strip().startswith(("::screenshot ", "::video "))]
    # A table's pipes and |---| row aren't words (no post had a table when
    # the counts above were checked, so this moves none of them).
    text = "\n\n".join(blocks)
    text = re.sub(r"^\|(?:\s*:?-{3,}:?\s*\|)+\s*$", "", text, flags=re.M).replace("|", " ")
    return len(text.split())


# ----------------------------------------------------------------- the slots

def scene_figure(scene):
    """A product update's header picture: the scene, framed by the ticks."""
    return (
        '      <figure class="uhero reveal">\n'
        '        <div class="ticked">\n'
        '          <span class="ticks" aria-hidden="true">\n'
        '            <span class="ticks__c ticks__tl"></span><span class="ticks__c ticks__tr"></span>\n'
        '            <span class="ticks__c ticks__br"></span><span class="ticks__c ticks__bl"></span>\n'
        '          </span>\n'
        '          %s\n'
        '        </div>\n'
        '      </figure>' % scene)


# The picture in a page's head, whichever kind it is. An essay's is removed;
# a product update's is its scene.
HEAD_FIGURE = r'      <figure class="(?:uhero|posthero)[^"]*"[^>]*>.*?</figure>'


# Kept between markers and replaced whole on every build, so a change here
# reaches every page the next time the scripts run. (The marker still says
# "artwork": it is how existing pages find the block, so it stays.)
ART_CSS_START = "/* post artwork: start (build_post.py) */"
ART_CSS_END = "/* post artwork: end */"
ART_CSS = ART_CSS_START + """
  /* An essay's head: one column, the site's near-black with white type (Ray,
     29 Nov 2026). It used to carry the post's artwork under the title, a card
     that repeated the title right above it. The share image is made
     separately (build_og.py). The tokens flip inside the band, so
     the breadcrumb, byline, gridlines and hairlines follow without rules of
     their own; --accent flips only inside the container, so the band keeps
     its colour and the focus ring shows on it. */
  @media (min-width: 1001px) {
    .posthead__grid.posthead__grid--essay { grid-template-columns:minmax(0,1fr); }
  }
  .posthead--dark { background:var(--accent); isolation:isolate; border-bottom-color:transparent;
    --ink:var(--accent-ink);
    --ink-dim:color-mix(in oklab, var(--accent-ink) 72%, transparent);
    --ink-faint:color-mix(in oklab, var(--accent-ink) 45%, transparent);
    --hairline:color-mix(in oklab, var(--accent-ink) 18%, transparent);
    color:var(--ink); }
  .posthead--dark .container { --accent:var(--accent-ink); }
  /* In the dark band --accent is white, so the global ::selection (accent
     background, accent-ink text) would be white on white. Invert it here. */
  .posthead--dark ::selection { background:var(--accent-ink); color:var(--accent-deep); }
  /* A table in an essay (a markdown table in posts/<slug>.md). Hairlines,
     mono column heads, row heads in ink. On a phone it scrolls inside its
     own box, so the page never scrolls sideways. */
  .prose .ptable { margin:2rem 0 2.25rem; overflow-x:auto; border:1px solid var(--hairline); border-radius:var(--radius-m); background:var(--surface-panel); }
  .prose .ptable:focus-visible { outline:2px solid var(--ink); outline-offset:3px; }
  .prose .ptable table { width:100%; min-width:760px; border-collapse:collapse; }
  .prose .ptable th, .prose .ptable td { padding:.85rem 1rem; text-align:left; vertical-align:top; font-size:var(--step--1); line-height:1.5; border-top:1px solid var(--hairline); }
  .prose .ptable thead th { border-top:0; background:var(--surface-panel-2); font:500 .68rem/1.35 var(--font-mono); letter-spacing:.12em; text-transform:uppercase; color:var(--ink-faint); }
  .prose .ptable tbody th { color:var(--ink); font-weight:600; min-width:9.5rem; }
  .prose .ptable td { color:var(--ink-dim); }
  /* A graphic with a looping video (visual.json "video"). The desktop column
     shows the video with the still as its poster; a phone shows its own still
     layout. The toggle sits in the corner and is hidden until the script runs. */
  .pshot--motion .pshot__play { position:relative; }
  .pshot--motion video { display:block; width:100%; height:auto; background:var(--surface); }
  .pshot--motion .pshot__still { display:none; }
  .pshot__toggle { position:absolute; top:.75rem; right:.75rem; padding:.35rem .7rem; border:1px solid var(--hairline); border-radius:var(--radius-pill); background:var(--surface-panel); color:var(--ink-dim); font:500 .68rem/1.2 var(--font-mono); letter-spacing:.1em; text-transform:uppercase; cursor:pointer; }
  .pshot__toggle:hover { color:var(--ink); border-color:var(--ink-faint); }
  .pshot__toggle:focus-visible { outline:2px solid var(--ink); outline-offset:2px; }
  @media (max-width:640px) {
    .pshot--motion .pshot__play { display:none; }
    .pshot--motion .pshot__still { display:block; }
  }
  /* A card's art: the post's share image across the top, out to the card's
     edges. The card has no overflow clip (its pills and overlay link need
     none), so the image rounds its own top corners, one pixel inside the
     card's border. */
  .mcard__art { display:block; width:calc(100% + 2 * var(--space-l)); max-width:none; height:auto; aspect-ratio:1200 / 627; margin:calc(-1 * var(--space-l)) calc(-1 * var(--space-l)) var(--space-l); border-radius:calc(var(--radius-m) - 1px) calc(var(--radius-m) - 1px) 0 0; border-bottom:1px solid var(--hairline); background:var(--accent); object-fit:cover; }
  """ + ART_CSS_END


def ensure_art_css(page):
    pattern = re.escape(ART_CSS_START) + r".*?" + re.escape(ART_CSS_END)
    if re.search(pattern, page, re.S):
        return re.sub(pattern, lambda m: ART_CSS, page, count=1, flags=re.S)
    i = page.find("</style>")
    if i < 0:
        raise SystemExit("no <style> block to add the artwork CSS to")
    return page[:i] + "  " + ART_CSS + "\n" + page[i:]


def build(slug):
    meta, body = read_post(slug)
    prose, headings = render(body)
    words = word_count(body)

    existing = os.path.join(ROOT, "holding", "blog", slug, "index.html")
    template = existing if os.path.exists(existing) else SIBLING

    scene_path = os.path.join(ROOT, "scripts", "scenes", slug + ".html")
    scene = None
    if os.path.exists(scene_path):
        with open(scene_path, encoding="utf-8") as fh:
            scene = fh.read().rstrip("\n")
        if not scene.lstrip().startswith('<div class="uscene"'):
            raise SystemExit("%s must start with the .uscene div" % scene_path)
        if 'aria-label="' not in scene.split(">", 1)[0] + ">":
            raise SystemExit("%s needs an aria-label: it is the picture's alt text" % scene_path)
    # Essays have a dark head and no picture. Product updates keep a product
    # sketch: from scripts/scenes/<slug>.html when there is one, otherwise the
    # one already in the page.
    essay = meta["category"] != "Product Updates"
    if not essay and scene is None and template is SIBLING:
        raise SystemExit("%s is a new product update and needs a hero picture at %s"
                         % (slug, os.path.relpath(scene_path, ROOT)))
    share = os.path.join(ROOT, "holding", "brand", "og", "og-blog-%s-1200x627.png" % slug)
    if not os.path.exists(share):
        print("note: no share image yet; run  python3 scripts/build_og.py %s" % slug)

    minutes = max(1, round(words / WORDS_PER_MINUTE))
    url = "%s/blog/%s/" % (SITE, slug)
    title = meta["title"]
    desc = meta["description"]
    esc_title = html.escape(title, quote=True)
    esc_desc = html.escape(desc, quote=True)
    date = meta["pubDate"]

    cat_slug = re.sub(r"[^a-z0-9]+", "-", meta["category"].lower()).strip("-")
    a_slug = author_slug(meta["author"])
    a_link = author_linkedin(meta["author"])
    esc_author = html.escape(meta["author"], quote=True)
    hide = "" if headings else " hidden"
    toc = "".join('<li><a href="#%s">%s</a></li>' % h for h in headings)
    toc_ul_m = '<ul class="toc">%s</ul>' % toc
    toc_ul_r = '<ul class="toc" data-toc data-count="%d">%s</ul>' % (len(headings), toc)

    def j(value):
        """A JSON string body. The block is inside a <script>, so it is JSON
        rather than HTML and an apostrophe must stay an apostrophe."""
        return json.dumps(value, ensure_ascii=False)[1:-1]

    ld = (
        '{"@context":"https://schema.org","@type":"BlogPosting",'
        '"headline":"%s","description":"%s","datePublished":"%s","dateModified":"%s",'
        '"author":{"@type":"Person","name":"%s","url":"%s/blog/author/%s/"},'
        '"publisher":{"@type":"Organization","name":"Searchscope","url":"%s/"},'
        '"keywords":"%s","articleSection":"%s","wordCount":%d,"timeRequired":"PT%dM",'
        '"inLanguage":"en","mainEntityOfPage":{"@type":"WebPage","@id":"%s"},"url":"%s"%s}'
    ) % (j(title), j(desc), date, date, j(meta["author"]), SITE,
         author_slug(meta["author"]), SITE,
         j(", ".join([meta["category"]] + tag_list(meta))), j(meta["category"]),
         words, minutes, url, url,
         # the share card is the article's image (build_og.py makes it)
         ',"image":"%s/brand/og/og-blog-%s-1200x627.png"' % (SITE, slug)
         if os.path.exists(os.path.join(ROOT, "holding", "brand", "og", "og-blog-%s-1200x627.png" % slug)) else "")

    share_title = esc_title  # the live pages leave the spaces alone
    share = (
        '<div class="share">'
        '<a href="https://www.linkedin.com/sharing/share-offsite/?url={url}" target="_blank" rel="noopener" aria-label="Share on LinkedIn" title="Share on LinkedIn">{li}</a>'
        '<a href="https://twitter.com/intent/tweet?url={url}&text={st}" target="_blank" rel="noopener" aria-label="Share on X" title="Share on X">{x}</a>'
        '<a href="https://www.facebook.com/sharer/sharer.php?u={url}" target="_blank" rel="noopener" aria-label="Share on Facebook" title="Share on Facebook">{fb}</a>'
        '<a href="mailto:?subject={st}&body={url}" aria-label="Share by email" title="Share by email">{em}</a>'
        "</div>"
    )

    with open(template, encoding="utf-8") as fh:
        page = fh.read()

    # The share block's four SVGs are template furniture; lift them rather than
    # restate them, so a brand icon change only has to happen in one place.
    share_src = re.search(r'<div class="share">.*?</div>', page, re.S).group(0)
    svgs = re.findall(r"<svg .*?</svg>", share_src, re.S)
    share = share.format(url=url, st=share_title,
                         li=svgs[0], x=svgs[1], fb=svgs[2], em=svgs[3])

    slots = [
        (r"page_name:'[^']*'", "page_name:'%s'" % slug.replace("-", "_")),
        (r"<title>[^<]*</title>", "<title>%s · Searchscope</title>" % esc_title),
        (r'<meta name="description" content="[^"]*">',
         '<meta name="description" content="%s">' % esc_desc),
        (r'<meta property="og:title" content="[^"]*">',
         '<meta property="og:title" content="%s · Searchscope">' % esc_title),
        (r'<meta property="og:description" content="[^"]*">',
         '<meta property="og:description" content="%s">' % esc_desc),
        (r'<meta property="og:url" content="[^"]*">',
         '<meta property="og:url" content="%s">' % url),
        (r'<meta property="og:image" content="[^"]*">',
         '<meta property="og:image" content="%s/brand/og/og-blog-%s-1200x627.png">' % (SITE, slug)),
        (r'<meta property="og:image:alt" content="[^"]*">',
         '<meta property="og:image:alt" content="%s">' % esc_title),
        (r'<link rel="canonical" href="[^"]*">',
         '<link rel="canonical" href="%s">' % url),
        (r'<script type="application/ld\+json">\{"@context"[^<]*?"BlogPosting".*?</script>',
         '<script type="application/ld+json">%s</script>' % ld),
        (r'(<h1 class="post__title reveal"[^>]*>)[^<]*(</h1>)', esc_title),
        (r'<span>\d+ min read</span>', "<span>%d min read</span>" % minutes),
        (r'(<time datetime=")[^"]*("[^>]*>)[^<]*(</time>)', None),
        (r'(<p class="posthead__sub reveal"[^>]*>).*?(</p>)', esc_desc),
        # A short update has nothing worth a contents list. Both blocks stay
        # in the page and are hidden, so a post that later grows headings gets
        # them back without the markup having to be restored by hand.
        (r'<details class="mtoc"[^>]*>', '<details class="mtoc"%s>' % hide),
        (r'(<summary>.*?</summary>\s*)<ul class="toc">.*?</ul>', toc_ul_m),
        (r'<div class="rail__b" data-tocblock[^>]*>',
         '<div class="rail__b" data-tocblock%s>' % hide),
        (r'<ul class="toc" data-toc data-count="\d+">.*?</ul>', toc_ul_r),
        # The body ends at the </div> that closes the prose right before
        # </article>. Stopping at the first line-start </div> instead ate the
        # rail's contents block whenever the template's prose closed inline.
        (r'(<div class="prose">).*?(</div>\s*</article>)',
         "\n" + prose + "\n"),
        (r'<div class="share">.*?</div>', share),
        # The breadcrumb's category, shown and in the BreadcrumbList. It was
        # template furniture, so a new post inherited the sibling's category.
        (r'(<nav class="crumbs[^"]*" aria-label="Breadcrumb">.*?<a href="/blog/category/)[a-z0-9-]+(/">)[^<]*(</a>)',
         lambda m: "%s%s%s%s%s" % (m.group(1), cat_slug, m.group(2), html.escape(meta["category"]), m.group(3))),
        (r'("position":3,"name":")[^"]*(","item":"https://searchscope\.io/blog/category/)[a-z0-9-]+(/")',
         lambda m: "%s%s%s%s%s" % (m.group(1), j(meta["category"]), m.group(2), cat_slug, m.group(3))),
        # The byline, the rail's "Written by" name, and the LinkedIn icon
        # beside it. All three were template furniture until now, which is why
        # every page carried one author's name and the company's LinkedIn.
        (r'(<span>Author: <a href=")[^"]*(">)[^<]*(</a></span>)',
         lambda m: "%s/blog/author/%s/%s%s%s" % (m.group(1), a_slug, m.group(2), esc_author, m.group(3))),
        (r'(<p class="rail__name">\s*<a href=")[^"]*(">)[^<]*(</a>)',
         lambda m: "%s/blog/author/%s/%s%s%s" % (m.group(1), a_slug, m.group(2), esc_author, m.group(3))),
        (r'(<a class="lin" href=")[^"]*("[^>]*aria-label=")[^"]*(")',
         lambda m: "%s%s%s%s on LinkedIn%s" % (m.group(1), a_link, m.group(2), esc_author, m.group(3))),
    ]

    def fill(match, body):
        """Rebuild the match from its own delimiters, so nothing in the copy
        is ever read back as a replacement escape."""
        groups = [g for g in match.groups() if g is not None]
        if not groups:
            return body
        if len(groups) == 1:
            return groups[0] + body
        return groups[0] + body + "".join(groups[1:])

    slots.append((r'<section class="posthead bg-grid(?: posthead--dark)?">',
                  '<section class="posthead bg-grid%s">' % (" posthead--dark" if essay else "")))
    if essay or scene is not None:
        slots.append((r'<div class="posthead__grid(?: posthead__grid--(?:art|essay))?">',
                      '<div class="posthead__grid%s">' % (" posthead__grid--essay" if essay else "")))

    for pattern, body in slots:
        if body is None:  # the date is built from two parts
            page, n = re.subn(
                pattern,
                lambda m: m.group(1) + date + m.group(2) + pretty_date(date) + m.group(3),
                page, count=1, flags=re.S)
        elif callable(body):
            page, n = re.subn(pattern, body, page, count=1, flags=re.S)
        else:
            page, n = re.subn(pattern, lambda m, b=body: fill(m, b),
                              page, count=1, flags=re.S)
        if n != 1:
            raise SystemExit("slot matched %d times, wanted 1: %s" % (n, pattern[:70]))

    # The head's picture. Not a slot, because it may or may not be there: an
    # essay's is removed (it's already gone on a rebuild), and a new product
    # update built from an essay sibling has none to replace.
    if essay:
        page = re.sub(r"\n" + HEAD_FIGURE, "", page, count=1, flags=re.S)
    elif scene is not None:
        page, n = re.subn(HEAD_FIGURE, lambda m: scene_figure(scene), page, count=1, flags=re.S)
        if n == 0:
            page, n = re.subn(r'(<div class="posthead__text">.*?</p>\n      </div>)',
                              lambda m: m.group(1) + "\n" + scene_figure(scene), page, count=1, flags=re.S)
        if n != 1:
            raise SystemExit("no place for the hero picture in the head of %s" % slug)

    page = ensure_art_css(page)

    out_dir = os.path.join(ROOT, "holding", "blog", slug)
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(page)
    # the page's structured data is read off the page, so it follows every build
    import build_schema
    build_schema.main([os.path.join(out_dir, "index.html")])

    return {"slug": slug, "title": title, "description": desc, "date": date,
            "author": meta["author"], "category": meta["category"],
            "words": words, "minutes": minutes}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    for s in sys.argv[1:]:
        info = build(s)
        print("built holding/blog/%(slug)s/index.html  %(words)d words, %(minutes)d min" % info)
