#!/usr/bin/env python3
"""Check every link in the site's HTML. Python standard library only.

Internal links (root-absolute /..., relative, and #anchors) must point to a
file in the repo, and an #anchor must match an id on the target page.
With --external, http(s) links are fetched too.

Run from anywhere:  python3 scripts/check-links.py [--external]
Exit code 1 if anything is broken.
"""
import sys, os, re, urllib.request, urllib.error
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {'.git', '.github', '.claude', 'scripts', 'node_modules'}
SKIP_SCHEMES = ('mailto:', 'tel:', 'javascript:', 'data:')
# hosts that refuse automated requests; links to them are only checked for syntax
EXTERNAL_SKIP = ('fonts.googleapis.com', 'fonts.gstatic.com', 'linkedin.com')


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.ids = [], set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids.add(a['id'])
        if tag == 'a' and a.get('name'):
            self.ids.add(a['name'])
        for attr in ('href', 'src', 'data-full'):
            if attr == 'href' and tag in ('link',) and a.get('rel') in ('preconnect', 'dns-prefetch'):
                continue
            if attr == 'href' and tag == 'link' and a.get('rel') == 'canonical':
                continue  # canonical points at the live site, not a file
            if a.get(attr):
                self.links.append((tag, attr, a[attr].strip(), self.getpos()[0]))


def html_files():
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            if f.endswith('.html'):
                yield os.path.join(d, f)


def parse(path, cache={}):
    if path not in cache:
        p = Page()
        with open(path, encoding='utf-8') as fh:
            p.feed(fh.read())
        cache[path] = p
    return cache[path]


def resolve(src_file, url_path):
    """Map a URL path to a file the way GitHub Pages serves it."""
    if url_path.startswith('/'):
        target = os.path.join(ROOT, unquote(url_path.lstrip('/')))
    else:
        target = os.path.normpath(os.path.join(os.path.dirname(src_file), unquote(url_path)))
    if url_path.endswith('/') or os.path.isdir(target):
        target = os.path.join(target, 'index.html')
    elif not os.path.exists(target) and os.path.exists(target + '.html'):
        target += '.html'
    return target


def main():
    check_external = '--external' in sys.argv
    problems, external = [], {}

    for f in sorted(html_files()):
        rel = os.path.relpath(f, ROOT)
        for tag, attr, url, line in parse(f).links:
            where = f'{rel}:{line} <{tag} {attr}="{url}">'
            if url.startswith(SKIP_SCHEMES) or url == '':
                continue
            parts = urlsplit(url)
            if parts.scheme in ('http', 'https'):
                if parts.netloc in ('devadmin.com', 'www.devadmin.com'):
                    parts = urlsplit(parts.path or '/' + ('#' + parts.fragment if parts.fragment else ''))
                else:
                    external.setdefault(url, []).append(where)
                    continue
            elif parts.scheme or url.startswith('//'):
                continue
            target = f if parts.path == '' else resolve(f, parts.path)
            if not os.path.exists(target):
                problems.append(f'{where}: no file at /{os.path.relpath(target, ROOT)}')
                continue
            if parts.fragment and target.endswith('.html') and parts.fragment not in parse(target).ids:
                problems.append(f'{where}: no id="{parts.fragment}" on /{os.path.relpath(target, ROOT)}')

    if check_external:
        for url, wheres in sorted(external.items()):
            host = urlsplit(url).netloc
            if any(host.endswith(h) for h in EXTERNAL_SKIP):
                continue
            try:
                req = urllib.request.Request(url, method='GET', headers={'User-Agent': 'Mozilla/5.0 (link checker)'})
                with urllib.request.urlopen(req, timeout=20) as r:
                    status = r.status
            except urllib.error.HTTPError as e:
                status = e.code
            except Exception as e:  # DNS, timeout, TLS
                status = type(e).__name__
            if status != 200 and not (isinstance(status, int) and status in (301, 302, 403, 429)):
                problems.append(f'{wheres[0]}: {url} returned {status}')

    checked = sum(len(parse(f).links) for f in html_files())
    if problems:
        print(f'{len(problems)} broken link(s):')
        for p in problems:
            print('  ' + p)
        return 1
    print(f'All links OK ({checked} links in {len(list(html_files()))} pages'
          + (f', {len(external)} external checked' if check_external else ', external not checked') + ').')
    return 0


if __name__ == '__main__':
    sys.exit(main())
