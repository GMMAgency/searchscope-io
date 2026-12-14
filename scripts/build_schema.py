#!/usr/bin/env python3
"""
Write each page's structured data: one JSON-LD graph in the <head> of every
page under holding/.

WHY THIS EXISTS. Until December 2026 most pages carried a breadcrumb and
nothing else, a dozen carried nothing, and the blog pages each repeated an
unnamed Organization. This gives every page the same three things (the
organization, the website and the page itself, each with a stable @id) plus
the thing that page is about: the platform, a feature, a knowledge base
article, a video.

HOW IT WORKS. Everything is read off the page itself: its title, description,
canonical address, share image, headline, breadcrumb and video. Nothing is
typed in twice, so the markup can't drift from what a visitor sees. The graph
goes into one script tag marked data-schema="page", replaced on every run.
The tags the other builders write (BlogPosting, BreadcrumbList, Blog,
CollectionPage, ProfilePage) are left alone: build_post.py and
build_listings.py find them by their exact opening tag.

WHAT A PAGE GETS
  every page            Organization, WebSite, and a WebPage (AboutPage,
                        CollectionPage or ProfilePage where that fits)
  the home page         the platform (a Service, also typed as software)
  /platform/...         the platform, or the feature the page describes
  /knowledge-base/...   a TechArticle; the index lists every article
  a blog post           its WebPage, tied to the BlogPosting by address, and a
                        VideoObject with the transcript where it has a video

WHAT IT LEAVES OUT, ON PURPOSE. No prices or offers (there is no confirmed
price), no ratings or reviews (there are none), and no FAQPage (no page has
questions and answers on it). The platform is a Service that names
SoftwareApplication as an additional type: Google's software listing needs a
price and a rating, and a SoftwareApplication without them is reported as an
error.

USAGE
  python3 scripts/build_schema.py            # every page
  python3 scripts/build_schema.py --check    # say what would change, write nothing
  python3 scripts/build_schema.py <page> ... # just these files

build_post.py runs this on each page it builds.
"""
import html
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOLDING = os.path.join(ROOT, "holding")
SITE = "https://searchscope.io"

ORG = SITE + "/#organization"
WEBSITE = SITE + "/#website"
PLATFORM = SITE + "/#platform"

MARK = '<script type="application/ld+json" data-schema="page">'
OWN = re.compile(re.escape(MARK) + r".*?</script>\n?", re.S)
# The unnamed Organization the blog pages each carried. The graph's own
# Organization replaces it.
OLD_ORG = re.compile(
    r'<script type="application/ld\+json">\{"@context":"https://schema\.org","@type":"Organization",'
    r'"name":"Searchscope","url":"https://searchscope\.io/","description":"[^"<]*"\}</script>\n?')
OTHER = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)

ORG_DESCRIPTION = "The SEO and AI search intelligence platform."


def organization():
    return {
        "@type": "Organization", "@id": ORG, "name": "Searchscope", "url": SITE + "/",
        "description": ORG_DESCRIPTION,
        "logo": {"@type": "ImageObject", "url": SITE + "/apple-touch-icon.png", "width": 180, "height": 180},
        "sameAs": ["https://www.linkedin.com/company/searchscope-ai"],
        "founder": {"@type": "Person", "@id": SITE + "/blog/author/ray/#person", "name": "Ray Olaibi",
                    "url": SITE + "/blog/author/ray/", "jobTitle": "Founder and engineer"},
    }


def website():
    return {"@type": "WebSite", "@id": WEBSITE, "url": SITE + "/", "name": "Searchscope",
            "description": ORG_DESCRIPTION, "publisher": {"@id": ORG}, "inLanguage": "en"}


def platform(description):
    return {
        "@type": "Service", "@id": PLATFORM, "additionalType": "https://schema.org/SoftwareApplication",
        "name": "Searchscope", "serviceType": "SEO and AI search intelligence platform",
        "description": description, "url": SITE + "/platform/", "provider": {"@id": ORG},
        "audience": {"@type": "BusinessAudience", "audienceType": "Search teams"},
    }


# ------------------------------------------------------------ reading a page

def attrs(tag):
    return {k.lower(): html.unescape(v) for k, v in re.findall(r'([a-zA-Z:-]+)="([^"]*)"', tag)}


def text(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", fragment))).strip()


def read(path):
    with open(path, encoding="utf-8") as fh:
        page = fh.read()
    rel = os.path.relpath(path, HOLDING).replace(os.sep, "/")
    url_path = "/" + (rel[:-len("index.html")] if rel.endswith("index.html") else rel)
    metas = [attrs(m) for m in re.findall(r"<meta\b[^>]*>", page)]
    meta = lambda key, value: next((m.get("content", "") for m in metas if m.get(key) == value), "")
    canonical = next((attrs(l).get("href", "") for l in re.findall(r"<link\b[^>]*>", page)
                      if attrs(l).get("rel") == "canonical"), "")
    title = text(re.search(r"<title>(.*?)</title>", page, re.S).group(1))
    h1 = re.search(r"<h1\b[^>]*>(.*?)</h1>", page, re.S)
    existing = []
    for block in OTHER.findall(OLD_ORG.sub("", page)):
        try:
            existing.append(json.loads(block))
        except ValueError:
            raise SystemExit("%s has structured data that isn't valid JSON" % rel)
    crumbs = next((b for b in existing if isinstance(b, dict) and b.get("@type") == "BreadcrumbList"), None)
    trail = [i.get("name", "") for i in (crumbs or {}).get("itemListElement", [])]
    return {
        "path": path, "rel": rel, "html": page, "url_path": url_path,
        "url": canonical or (SITE + url_path), "title": title,
        "description": meta("name", "description"), "image": meta("property", "og:image"),
        "h1": text(h1.group(1)) if h1 else "", "trail": trail,
        "noindex": "noindex" in meta("name", "robots").lower(),
        "types": {b.get("@type") for b in existing if isinstance(b, dict)},
        "article": next((b for b in existing if isinstance(b, dict) and b.get("@type") == "BlogPosting"), None),
    }


def short_name(info):
    """The page's own name, without the site's name after it."""
    return re.split(r"\s+[·|]\s+", info["title"])[0].strip() or info["title"]


def first_commit_date(path):
    """The day a file first went into the repository: a video's upload date."""
    out = subprocess.run(["git", "log", "--diff-filter=A", "--format=%cs", "--", path],
                         cwd=ROOT, capture_output=True, text=True).stdout.split()
    return out[-1] if out else None


def video(info):
    """The narrated video on a page (the ::video block build_post.py writes)."""
    m = re.search(r'<figure class="pshot pshot--visual"><video controls[^>]*>.*?</video>'
                  r'<figcaption class="pshot__cap"><span class="pshot__fig">([^<]*)</span><p>(.*?)</p>', info["html"], re.S)
    if not m:
        return None
    # The player is the plain form (build_post.video): the file on the tag itself, and the poster and
    # captions as data- attributes. An older page may still carry <source>, poster= and <track>.
    tag = attrs(re.search(r"<video controls[^>]*>", m.group(0)).group(0))
    source = re.search(r"<source\b[^>]*>", m.group(0))
    src = tag.get("src") or (attrs(source.group(0)).get("src", "") if source else "")
    track = re.search(r"<track\b[^>]*>", m.group(0))
    captions_src = tag.get("data-captions") or (attrs(track.group(0)).get("src", "") if track else "")
    node = {
        "@type": "VideoObject", "@id": info["url"] + "#video", "name": info["h1"] or short_name(info),
        "description": text(m.group(2)), "thumbnailUrl": SITE + (tag.get("data-poster") or tag.get("poster", "")),
        "contentUrl": SITE + src, "inLanguage": "en", "publisher": {"@id": ORG},
        "isPartOf": {"@id": info["url"]},
    }
    length = re.search(r"(\d+) min(?: (\d+))?", html.unescape(m.group(1)))
    if length:
        node["duration"] = "PT%sM%sS" % (length.group(1), length.group(2) or "0")
    uploaded = first_commit_date(os.path.join("holding", src.lstrip("/")))
    if uploaded or info["article"]:
        node["uploadDate"] = uploaded or info["article"].get("datePublished")
    if captions_src:
        captions = os.path.join(HOLDING, captions_src.lstrip("/"))
        if os.path.exists(captions):
            with open(captions, encoding="utf-8") as fh:
                lines = [l.strip() for l in fh.read().split("\n")]
            said = [l for l in lines if l and l != "WEBVTT" and "-->" not in l and not l.isdigit()]
            node["transcript"] = re.sub(r"\s+", " ", " ".join(said))
    return node


# ---------------------------------------------------------------- the graph

def graph(info, pages):
    url, path = info["url"], info["url_path"]
    page = {"@type": "WebPage", "@id": url, "url": url, "name": info["title"],
            "isPartOf": {"@id": WEBSITE}, "publisher": {"@id": ORG}, "inLanguage": "en"}
    if info["description"]:
        page["description"] = info["description"]
    if info["image"]:
        page["primaryImageOfPage"] = {"@type": "ImageObject", "url": info["image"]}
    nodes = [page, organization(), website()]

    if info["noindex"] or path == "/404.html":
        return nodes  # a thanks page, the 404: what it is, and nothing more

    if path == "/":
        page["about"] = {"@id": PLATFORM}
        page["mainEntity"] = {"@id": PLATFORM}
        nodes.append(platform(info["description"]))
    elif path == "/about/":
        page["@type"] = "AboutPage"
        page["mainEntity"] = {"@id": ORG}
    elif path == "/platform/":
        page["mainEntity"] = {"@id": PLATFORM}
        nodes.append(platform(info["description"]))
    elif path.startswith("/platform/"):
        feature = {"@type": "Service", "@id": url + "#feature", "name": info["trail"][-1] if info["trail"] else short_name(info),
                   "description": info["description"], "url": url, "provider": {"@id": ORG}}
        if len(info["trail"]) > 2:
            feature["category"] = info["trail"][-2]
        page["about"] = {"@id": PLATFORM}
        page["mainEntity"] = {"@id": feature["@id"]}
        nodes.append(feature)
    elif path == "/knowledge-base/":
        page["@type"] = "CollectionPage"
        page["about"] = {"@id": PLATFORM}
        page["hasPart"] = [{"@id": p["url"] + "#article"} for p in pages
                           if p["url_path"].startswith("/knowledge-base/") and p["url_path"] != path and not p["noindex"]]
    elif path.startswith("/knowledge-base/"):
        article = {"@type": "TechArticle", "@id": url + "#article", "headline": info["h1"] or short_name(info),
                   "description": info["description"], "url": url, "mainEntityOfPage": {"@id": url},
                   "isPartOf": {"@id": SITE + "/knowledge-base/"}, "about": {"@id": PLATFORM},
                   "author": {"@id": ORG}, "publisher": {"@id": ORG}, "inLanguage": "en"}
        if len(info["trail"]) > 3:
            article["articleSection"] = info["trail"][-2]
        if info["image"]:
            article["image"] = info["image"]
        page["mainEntity"] = {"@id": article["@id"]}
        nodes.append(article)
    elif path.startswith("/use-cases/"):
        page["about"] = {"@id": PLATFORM}
        page["audience"] = {"@type": "BusinessAudience", "audienceType": "SEO agencies" if "agencies" in path else "Search teams"}
    elif path.startswith("/blog/"):
        # the page types the blog builders already write stay as they are
        for kind in ("ProfilePage", "CollectionPage"):
            if kind in info["types"]:
                page["@type"] = kind
        if "Blog" in info["types"]:
            page["@type"] = "CollectionPage"
            page["mainEntity"] = {"@id": SITE + "/blog/"}
    else:
        page["about"] = {"@id": PLATFORM}

    clip = video(info)
    if clip:
        page["video"] = {"@id": clip["@id"]}
        nodes.append(clip)
    return nodes


def render(nodes):
    body = json.dumps({"@context": "https://schema.org", "@graph": nodes}, ensure_ascii=False, separators=(",", ":"))
    return MARK + body.replace("</", "<\\/") + "</script>\n"


def apply(info, pages):
    block = render(graph(info, pages))
    page = OLD_ORG.sub("", info["html"])
    if OWN.search(page):
        page = OWN.sub(lambda m: block, page, count=1)
    else:
        page, n = re.subn(r"</head>", lambda m: block + "</head>", page, count=1)
        if n != 1:
            raise SystemExit("%s has no </head>" % info["rel"])
    return page


def all_pages():
    found = []
    for folder, _dirs, files in os.walk(HOLDING):
        found.extend(os.path.join(folder, f) for f in files if f.endswith(".html"))
    return sorted(found)


def main(argv):
    check = "--check" in argv
    wanted = [os.path.abspath(a) for a in argv if not a.startswith("--")]
    pages = [read(p) for p in all_pages()]
    changed = 0
    for info in pages:
        if wanted and info["path"] not in wanted:
            continue
        new = apply(info, pages)
        if new == info["html"]:
            continue
        changed += 1
        if check:
            print("would edit holding/%s" % info["rel"])
        else:
            with open(info["path"], "w", encoding="utf-8") as fh:
                fh.write(new)
    print("%s %d of %d pages" % ("would edit" if check else "wrote", changed, len(pages) if not wanted else len(wanted)))
    return changed


if __name__ == "__main__":
    main(sys.argv[1:])
