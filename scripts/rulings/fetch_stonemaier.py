#!/usr/bin/env python3
"""Fetch the Finspan rules-question comment threads from stonemaiergames.com.

Stonemaier answers rules questions in the comments under its game pages. The
site runs WordPress with the public REST API open, so the threads are readable
without logging in or scraping HTML:

    /wp-json/wp/v2/comments?post=<page id>&per_page=100&page=<n>

Each comment has `author_name`, `date`, `parent` (so question -> answer
threading is explicit) and a permanent `#comment-<id>` link, which is what the
rulings cite.

Also reads the publisher's own answers in the rules boxes of the FAQ page and
of the Sharks & Reefs page into `stonemaier-faq.json`.

Writes `stonemaier-comments.json` next to this file: every comment, keyed by
id. Incremental: comments are fetched newest first and the walk stops at the
first page that holds nothing new, so a re-run costs one or two requests per
page. `--full` walks everything again (to pick up edited comments).

    python3 scripts/rulings/fetch_stonemaier.py            # pick up new comments
    python3 scripts/rulings/fetch_stonemaier.py --full     # re-read everything
    python3 scripts/rulings/fetch_stonemaier.py --stats    # summarise what is on disk
    python3 scripts/rulings/fetch_stonemaier.py --cache DIR  # also keep raw responses

Requests are spaced about a second apart. robots.txt does not disallow
/wp-json/ (checked 2026-12-03).
"""

import argparse
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_PATH = os.path.join(HERE, 'stonemaier-comments.json')
FAQ_PATH = os.path.join(HERE, 'stonemaier-faq.json')
# The publisher's own Q&A boxes: (page, box title). Checked 2026-12-03.
FAQ_BOXES = [
    ('https://stonemaiergames.com/games/finspan/rules-faq/', 'Rules Questions'),
    ('https://stonemaiergames.com/games/finspan/sharks-reefs-expansion/', 'FAQ - Rule Questions'),
]

BASE = 'https://stonemaiergames.com/wp-json/wp/v2'
UA = 'finsearch-rulings/1.0 (+https://github.com/navarog/finsearch)'
DELAY = 1.1

# The Finspan pages with comment threads (WordPress page ids), checked
# 2026-12-03. Other games' pages are not read here.
PAGES = {
    29525: 'Finspan Rules & FAQ',
    33589: 'Sharks & Reefs',
    29445: 'Finspan',
}

# Who wrote a comment decides whether it can become a ruling. Anyone can type
# any name into a WordPress comment form, so the role is decided by the site
# account (`author`, 0 for a guest) and not by the name alone. See README.md in
# this folder for the evidence behind each entry.
#
#   publisher  Jamey Stegmaier's account (user 1), and Joe Aubrey (user 9),
#              Stonemaier staff, as on Wingspan's pages.
#   publisher-guest  the name "Jamey Stegmaier" posted without the account.
#              Reads like him, but cannot be told apart from anyone else using
#              that name, so rulings from it are never shown without review.
#   automa     David Studley (also "studleygamer"), who designs the solo mode.
#              Authoritative on Automa only; not used for card rulings.
#   staff-unconfirmed  any other signed-in account.
#   player     everyone else.
PUBLISHER_ACCOUNTS = {1: 'Jamey Stegmaier', 9: 'Joe Aubrey'}
PUBLISHER_NAMES = {'Jamey Stegmaier', 'jameystegmaier'}
AUTOMA_NAMES = {'David Studley', 'studleygamer'}


def role(c):
    if PUBLISHER_ACCOUNTS.get(c['author']) == c['author_name']:
        return 'publisher'
    if c['author_name'] in AUTOMA_NAMES:
        return 'automa'
    if c['author_name'] in PUBLISHER_NAMES:
        return 'publisher-guest'
    if c['author']:
        return 'staff-unconfirmed'
    return 'player'


def get(path, cache=None, **params):
    url = f'{BASE}/{path}?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(req, timeout=60) as f:
                body = f.read()
                hdr = dict(f.headers)
            break
        except urllib.error.HTTPError as e:
            if e.code == 400:
                return None, {}          # past the last page
            err = e
        except (urllib.error.URLError, TimeoutError) as e:
            err = e
        if attempt == 4:
            raise err
        print(f'    ! {err}, retry {attempt}', flush=True)
        time.sleep(2 ** attempt)
    if cache:
        os.makedirs(cache, exist_ok=True)
        name = 'wpjson_' + re.sub(r'[^A-Za-z0-9]+', '_', f'{path}_{urllib.parse.urlencode(params)}') + '.json'
        with open(os.path.join(cache, name), 'wb') as f:
            f.write(body)
    time.sleep(DELAY)
    return json.loads(body), hdr


def clean(rendered):
    txt = re.sub(r'<br\s*/?>', '\n', rendered or '')
    txt = re.sub(r'</p>', '\n\n', txt)
    txt = re.sub(r'<[^>]+>', '', txt)
    txt = html.unescape(txt).replace(' ', ' ')
    txt = txt.replace('’', "'").replace('‘', "'")
    txt = txt.replace('“', '"').replace('”', '"')
    return re.sub(r'\n{3,}', '\n\n', txt).strip()


def record(c):
    return {
        'id': c['id'],
        'post': c['post'],
        'parent': c['parent'] or None,
        'author': c['author_name'],
        'account': c['author'],
        'role': role(c),
        'date': c['date'],
        'link': c['link'],
        'text': clean(c['content']['rendered']),
    }


def fetch_page(db, pid, label, full, cache):
    page, new, seen = 1, 0, 0
    while True:
        batch, hdr = get('comments', cache=cache, post=pid, per_page=100,
                         page=page, orderby='date', order='desc')
        if not batch:
            break
        fresh = 0
        for c in batch:
            key = str(c['id'])
            if key not in db['comments']:
                fresh += 1
            db['comments'][key] = record(c)
        new += fresh
        seen += len(batch)
        total = int(hdr.get('X-WP-Total', 0))
        print(f'  {label:<22} page {page:>2}  {seen:>5}/{total}  ({fresh} new)', flush=True)
        if seen >= total or (fresh == 0 and not full):
            break
        page += 1
    return new


def fetch_faq(cache=None):
    """The publisher's own Q&A in the rules boxes of the FAQ pages."""
    entries = []
    for url, title in FAQ_BOXES:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=60) as f:
            page = f.read().decode('utf-8')
        if cache:
            os.makedirs(cache, exist_ok=True)
            name = re.sub(r'[^A-Za-z0-9]+', '_', urllib.parse.urlparse(url).path).strip('_')
            with open(os.path.join(cache, name + '.html'), 'w', encoding='utf-8') as f:
                f.write(page)
        time.sleep(DELAY)
        start = page.find('>' + title + '<')
        if start < 0:
            sys.exit(f'FAQ page layout changed: no "{title}" box on {url}')
        end = page.find('</div></div>', start)
        box = page[start:end if end > 0 else None]
        for part in re.split(r'<p><strong>', box)[1:]:
            q, _, a = part.partition('</strong>')
            entries.append({'question': clean(q), 'answer': clean(a), 'url': url})
    return entries


def load():
    if os.path.exists(OUT_PATH):
        with open(OUT_PATH, encoding='utf-8') as f:
            return json.load(f)
    return {'pages': {}, 'comments': {}}


def threads(db):
    """Top-level comment id -> list of comments in the thread, oldest first."""
    cs = db['comments']

    def top(c):
        while c['parent'] and str(c['parent']) in cs:
            c = cs[str(c['parent'])]
        return c['id']

    out = {}
    for c in sorted(cs.values(), key=lambda c: c['date']):
        out.setdefault(top(c), []).append(c)
    return out


def stats(db):
    from collections import Counter
    cs = db['comments']
    print(f'{len(cs)} comments across {len(db["pages"])} pages')
    for pid, meta in db['pages'].items():
        n = sum(1 for c in cs.values() if str(c['post']) == pid)
        print(f'  {n:>5}  {meta["title"]}   (fetched {meta["fetched"]})')
    roles = Counter(c['role'] for c in cs.values())
    print(f'roles: {dict(roles)}')
    ts = threads(db)
    answered = sum(1 for t in ts.values()
                   if any(c['role'] == 'publisher' and c['parent'] for c in t))
    guest = sum(1 for t in ts.values()
                if any(c['role'] == 'publisher-guest' and c['parent'] for c in t))
    print(f'{len(ts)} threads, {answered} with a publisher reply, '
          f'{guest} with a publisher-guest reply')
    authors = Counter(c['author'] for c in cs.values() if c['parent'])
    print('top repliers: ' + ', '.join(f'{a} ({n})' for a, n in authors.most_common(8)))
    dates = sorted(c['date'] for c in cs.values())
    print(f'date range {dates[0][:10]} .. {dates[-1][:10]}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stats', action='store_true')
    ap.add_argument('--full', action='store_true')
    ap.add_argument('--cache', help='directory to keep the raw API responses in')
    args = ap.parse_args()

    db = load()
    if args.stats:
        if not db['comments']:
            sys.exit('nothing fetched yet')
        stats(db)
        return

    new = 0
    for pid, label in PAGES.items():
        new += fetch_page(db, pid, label, args.full, args.cache)
        db['pages'][str(pid)] = {'title': label, 'fetched': time.strftime('%Y-%m-%d')}

    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(db, f, indent=1, ensure_ascii=False, sort_keys=True)
        f.write('\n')
    faq = fetch_faq(args.cache)
    with open(FAQ_PATH, 'w', encoding='utf-8') as f:
        json.dump({'fetched': time.strftime('%Y-%m-%d'), 'entries': faq}, f,
                  indent=1, ensure_ascii=False)
        f.write('\n')
    print(f'{len(faq)} FAQ entries -> {os.path.relpath(FAQ_PATH)}')
    print(f'\n{len(db["comments"])} comments ({new} new) -> {os.path.relpath(OUT_PATH)}')
    stats(db)


if __name__ == '__main__':
    main()
