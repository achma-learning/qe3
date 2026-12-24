#!/usr/bin/env python3
"""Reads the question chapters of the Collèges into prive/colleges/*.json.

  python3 -I tools/extract_colleges.py ../college/books prive/colleges [book ...]

The books are © Elsevier Masson, all rights reserved. prive/ is git-ignored: never publish what this writes.
Needs: pip install pymupdf numpy scipy
"""
import collections, glob, json, math, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import pymupdf
from scipy import ndimage

CHAPTER = re.compile(r'(question|dossier|cas-clin|qcm|qrm|entrainement|vignette|key-feature)[^/]*\.pdf$', re.I)
SKIP = re.compile(r'zones-a-pointer')                       # needs a click on a picture
LET = 'A-Z'
# ---------------------------------------------------------------- page -> lines in reading order

def page_lines(pg):
    W, H = pg.rect.width, pg.rect.height
    out = []
    for b in pg.get_text('dict', flags=pymupdf.TEXT_PRESERVE_WHITESPACE)['blocks']:
        for l in b.get('lines', []):
            if abs(l['dir'][1]) > .3:
                continue
            sp = [s for s in l['spans'] if s['text'].strip()]
            if not sp:
                continue
            n = max(sp, key=lambda s: len(s['text']))
            x0, x1 = min(s['bbox'][0] for s in sp), max(s['bbox'][2] for s in sp)
            t = ''.join(s['text'] for s in l['spans'])
            y0, y1 = l['bbox'][1], l['bbox'][3]
            if re.fullmatch(r'\s*\d{1,3}\s*', t) and (x1 < W * .11 or x0 > W * .89 or y0 > H * .93 or y1 < H * .07):
                continue                                    # page number in the margin
            if y1 < H * .062 or y0 > H * .955:
                continue                                    # running head and foot
            out.append(dict(x0=x0, x1=x1, y0=y0, y1=y1, t=t, sz=n['size'], p=pg.number + 1))
    return out, W, H


def rows(ls):
    out = []
    for l in sorted(ls, key=lambda l: (l['y0'] + l['y1']) / 2):
        m = (l['y0'] + l['y1']) / 2
        if out and abs(out[-1][0] - m) < max(2.5, .35 * (l['y1'] - l['y0'])):
            out[-1][1].append(l)
        else:
            out.append([m, [l]])
    res = []
    for _, r in out:
        r.sort(key=lambda l: l['x0'])
        t = r[0]['t']
        for a, b in zip(r, r[1:]):
            t += (' ' if b['x0'] - a['x1'] > .8 else '') + b['t']
        o = dict(max(r, key=lambda l: len(l['t'])))
        o.update(t=t, x0=r[0]['x0'], x1=max(l['x1'] for l in r), y0=min(l['y0'] for l in r), y1=max(l['y1'] for l in r))
        res.append(o)
    return res


def reading_order(ls, W, H):
    """Finds the gutter of a two-column page; lines that cross it cut the page into bands."""
    body = [l for l in ls if H * .06 < l['y0'] < H * .95]
    if not body:
        return [], None
    best = min(((sum(l['x0'] < x - 2 and l['x1'] > x + 2 for l in body),
                 -min(sum(l['x1'] <= x + 2 for l in body), sum(l['x0'] >= x - 2 for l in body)), abs(k - 50), x)
                for k in range(38, 63) for x in [W * k / 100]))
    cross, side, _, x = best
    if -side < 4 or cross > .25 * len(body):
        return rows(ls), None
    cuts = sorted((l for l in ls if l['x0'] < x - 2 and l['x1'] > x + 2), key=lambda l: l['y0'])
    rest, out, y = [l for l in ls if not (l['x0'] < x - 2 and l['x1'] > x + 2)], [], -1
    for c in cuts + [None]:
        yc = c['y0'] - .5 if c else 1e9
        band = [l for l in rest if y <= l['y0'] < yc]
        out += rows([l for l in band if l['x0'] < x - 2]) + rows([l for l in band if l['x0'] >= x - 2])
        if c:
            out.append(c)
            y = yc
    return out, x

# ---------------------------------------------------------------- figures

def unzip(ls):
    """An OCR page that reads « QCM 51 ____ QCM 65 / Réponse : A. Réponse : B. » straight across its two columns."""
    two = re.compile(r'^(.*?\S)[\s_]+((?:QCM|Question|QRM|Q[Il]) \d+.*|Réponse ?:.*)$')
    if sum(len(re.findall(r'Réponse ?:', l['t'])) == 2 for l in ls) < 3:
        return ls
    a, b, mid = [], [], max(l['x0'] for l in ls if re.match(r'^_', l['t'])) if any(re.match(r'^_', l['t']) for l in ls) else 1e9
    for l in ls:
        m = two.match(l['t'])
        if m and re.match(r'^(QCM|Question|QRM|Q[Il]|Réponse)', l['t']):
            a.append(dict(l, t=m[1]))
            b.append(dict(l, t=m[2]))
        else:
            (b if l['x0'] >= mid - 5 else a).append(dict(l, t=l['t'].strip('_ ')))
    return a + b


def pictures(pg, ls, W, H, gut):
    """Rectangles of the figures on a page: its image blocks, or on a scan the grey areas that are not text."""
    big = [pymupdf.Rect(i['bbox']) & pg.rect for i in pg.get_image_info()]
    if any(r.width * r.height > .8 * W * H for r in big):
        if len(ls) < 8 and pg.number:
            return []
        pm = pg.get_pixmap(colorspace=pymupdf.csGRAY, alpha=False)
        a = np.frombuffer(pm.samples, np.uint8).reshape(pm.height, pm.stride)[:, :pm.width] < 215
        for l in ls:
            a[max(0, int(l['y0']) - 2):int(l['y1']) + 3, max(0, int(l['x0']) - 3):int(l['x1']) + 4] = False
        a[:int(H * .07)] = a[int(H * .94):] = False
        a[:, :int(W * .05)] = a[:, int(W * .93):] = False
        lab, n = ndimage.label(ndimage.binary_closing(a, np.ones((7, 7))))
        big = []
        for sl in ndimage.find_objects(lab):
            h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            if h > 50 and w > 60 and a[sl].mean() > .25:
                big.append(pymupdf.Rect(sl[1].start - 2, sl[0].start - 2, sl[1].stop + 2, sl[0].stop + 2))
    out = []
    for r in sorted(big, key=lambda r: (r.y0, r.x0)):
        if r.width < 55 or r.height < 45 or r.y1 < H * .07:
            continue
        if sum(l['x0'] > r.x0 - 3 and l['x1'] < r.x1 + 3 and l['y0'] > r.y0 and l['y1'] < r.y1 and len(l['t']) > 25 for l in ls) > 5:
            continue                                        # the background of the page, not a figure
        for o in out:                                       # panels A, B, C of one figure
            if (o + (-14, -14, 14, 14)).intersects(r):
                o |= r
                break
        else:
            out.append(pymupdf.Rect(r))
    return out


def shot(pg, r):
    pm = pg.get_pixmap(clip=r, matrix=pymupdf.Matrix(*[min(2.2, 760 / max(r.width, 1))] * 2), alpha=False)
    if pm.width < 40 or pm.height < 40:
        return None
    s = pm.samples[::97]
    m = sum(s) / len(s)
    if sum((c - m) ** 2 for c in s) / len(s) < 420:         # an empty patch of paper
        return None
    return pm.tobytes('jpg', jpg_quality=58)

# ---------------------------------------------------------------- text helpers

def clean(t):
    t = t.replace('ﬁ', 'fi').replace('ﬂ', 'fl').replace('ﬀ', 'ff').replace('ﬃ', 'ffi').replace('\u200b', '').replace('\ufeff', '')
    t = re.sub(r'[\ue000-\uf8ff]', '', t)
    return re.sub(r'\s+', ' ', t).strip()


class Joiner:
    """Glues lines back into sentences. « méniscecto-/mie » or « va-t-/il »: asks the book which spelling it uses."""
    def __init__(self, text):
        self.v = collections.Counter(re.findall(r"[\wœŒ]+(?:-[\wœŒ]+)*", text.lower()))

    def __call__(self, lines):
        out = ''
        for l in lines:
            l = clean(l)
            if not l:
                continue
            m = re.search(r"([\wœŒ]+(?:-[\wœŒ]+)*)[-\xad]$", out)
            n = re.match(r"[\wœŒ]+", l)
            if m and n and out.endswith('\xad'):
                out = out[:-1] + l
            elif m and n and not n[0].isdigit():
                a, b = m[1].lower().split('-')[-1], n[0].lower()
                keep = self.v[a + '-' + b] > self.v[a + b] or not l[0].islower()
                out = (out if keep else out[:-1]) + l
            else:
                out += (' ' if out else '') + l
        return out.replace('\xad', '')

# ---------------------------------------------------------------- lines -> questions, lines -> answers

Q = re.compile(r'^\W{0,3}(?:(?P<rank>A ?B?|B)\s+|[O0©Q]\s*|\S{1,3}\s+)?(?P<kind>Question|QUESTION|QRM|QRU|QCM|QCU|QCS|Q[Il1]|QROC)\s*(?:n°\s*)?(?P<n>\d{1,3}|[A-H](?![\w]))?\s*(?P<k2>\(?\[?(?:QRM|QRU|QCM|QCU|QROC|QROL|TCS)\]?\)?)?[\W_]*$')
VIG = re.compile(r'^(?:[O0□©Q]|[A-Za-z]{1,2}(?=\s))?\s?\W?\s?(\d{3})\s?-\s?(\d{1,2})$')   # dermatology: « 0111-1 »
G = re.compile(r'^\W{0,3}(?:(?:DP|DCP|DOSSIER|Mini|CAS CLINIQUE|KFP|Key.features?)\b|Dossi|Cas clinique|(?:Questions|Corrigés) du chapitre \d).{0,60}$')
SIDE = re.compile(r'^(?:(?P<a>Réponses?|Corrigés?)(?: commentées| et commentaires|\s*[-–]\s*Dossiers.*| du chapitre \d+)?|(?:Énoncés et questions|Questions)\b.{0,16})\W*$')
ITEM = re.compile(r'^\(?I(?:tem|TEM)s?S?\s*[\d, et/-]+\W*_*$')
HEADS = re.compile(r'^(?:\d+\s+)?(?:Questions? isolées?|Dossiers (?:cliniques )?progressifs|Dossiers cliniques|Cas cliniques|Mini-dossiers progressifs|Vignettes cliniques|Key-features? problems|Entraînement|Énoncés et questions|Questions|et key-features? problems|Dossiers? progressifs? et key.*)(?:\s+\d+)?$')
CAP = re.compile(r'^(?:FIG|Fig)(?:ure)?s?\W{0,3}(\d+(?:\.\d+)?)')
CITE = re.compile(r'(?i)\bfig(?:ure)?s?\W{0,3}(\d+(?:\.\d+)?)((?:\s*(?:,|et|à|-|–)\s*(?:fig\w*\W{0,2})?\d+(?:\.\d+)?)*)')
NOISE = re.compile(r'©|exclusivités rejoindre|Tous droits réservés|^FIG\. ?\d|^Fig\. ?\d|^Source ?:|^Entraînement$|^Coordination|^_+$')
LL = rf'[{LET}8](?:\s*(?:,|;|\.|et|\+)\s*[{LET}8]|\s+[{LET}](?![\w\'’°]|\s*:))*'          # the comma is sometimes missing: « B, C D, E »
ANS = re.compile(rf'^\W?\s*(?:R[ée]ponses?\s*(?:\(s\))?\s*(?:exactes?|correctes?|justes?|attendues?|vraies?)?(?:\s*\(s\))?|Vrai(?:e?s?))\s*[:;.]?\s*({LL})(?![\w\'’°])(.*)$')
NUMS = re.compile(r'^R[ée]ponses?\s*:?\s*(\d{1,2}(?:\s*,\s*\d{1,2})*)\s*\.?\s*$')
BARE = re.compile(rf'^({LL})\s*\.?$')
WORDS = re.compile(r'^(?:R[ée]ponses?\s*(?:attendues?|exactes?)?|Vrai)\s*:?\s*(.+)$')
OPT = re.compile(rf'^(?:\d{{1,2}}\.\s+)?([{LET}])\s?[.)\]]?(?:\s+|(?<=[.)\]]))(\S.*)$')
NOPT = re.compile(r'^(\d{1,2})\s?[.)]?\s+(\S.*)$')


def split_groups(ls):
    """[{head, intro, qs: [{n, head, kind, lines}]}] for the questions, and the same for the answers."""
    sides, cur, g, q = ([], []), 0, None, None
    has_q = any(re.match(r'^\W{0,3}(?:\S{1,3} )?(Question|QUESTION)\s*(\d|[A-H]\b)', clean(l['t'])) for l in ls)
    body = sorted(l['sz'] for l in ls)[len(ls) // 2]
    pend = []                                               # lines since the last heading, not yet anybody's
    item = None
    vigs = not has_q and sum(bool(VIG.match(clean(l['t']))) for l in ls) > 9
    for l in ls:
        num = re.search(r'\d{3}', item or '')
        if vigs and g and q is None and num and (l.get('img') or len(clean(l['t'])) > 30):       # its heading « 112-1 » was not read
            q = dict(n=int(num[0]) * 100 + 1, kind='', rank='', lines=[], p=l['p'], item=item)
            g['qs'].append(q)
        if l.get('img'):
            (q['lines'] if q else g['intro'] if g else pend).append(l)
            continue
        t = clean(l['t'])
        if not t:
            continue
        ms = SIDE.match(t)
        if ms and l['sz'] > body * 1.2 and (not ms['a'] or sides[0] or pend):
            if cur != bool(ms['a']):
                cur, g, q, pend, item = int(bool(ms['a'])), None, None, [], None
            if 'chapitre' not in t:
                continue
        if NOISE.search(t) and len(t) < 90 or HEADS.match(t):
            continue
        if ITEM.match(t):
            item = t
            if q and l['sz'] > body * 1.2:                  # dermatology sorts its vignettes by item
                q = None
            elif q and not q['lines']:
                q['item'] = t
            continue
        mq, mv = Q.match(t), VIG.match(t)
        if mq and not mq['n'] and t[0] in '([':             # « (QRM) ? » is the end of a question, not a heading
            continue
        if mv and l['sz'] < body * 1.6 and not has_q:
            mq = None
        else:
            mv = None
        if G.match(t) and not mq and (l['sz'] > body * 1.2 or re.search(r'\d\W*$|_{3}', t)) and not re.search(r'[a-z] (est|a|sont|avec) ', t):
            g, q, item = dict(head=t, intro=[], qs=[], p=l['p']), None, None
            sides[cur].append(g)
            continue
        if mq or mv:
            n = int(mv[1]) * 100 + int(mv[2]) if mv else mq['n']
            if not mv:
                n = int(n) if n and n.isdigit() else ord(n) - 64 if n else None
            last = g['qs'][-1]['n'] if g and g['qs'] else 0
            if g is None or (has_q and n == 1 and last >= 1) :
                g = dict(head='', intro=pend, qs=[], p=l['p'])
                sides[cur].append(g)
            pend = []
            if vigs and q and q['n'] == n and all(l0.get('img') for l0 in q['lines']):
                continue                                    # started by its picture, printed above its heading
            if n is None:
                n = last + 1
            q = dict(n=n, kind=(mq['k2'] or mq['kind']) if mq else '', rank=(mq['rank'] or '').replace(' ', '') if mq else '', lines=[], p=l['p'], item=item)
            g['qs'].append(q)
            if not has_q:
                item = None
            continue
        (q['lines'] if q else g['intro'] if g else pend).append(l)
    return repair([g for g in sides[0] if g['qs']]), repair([split_answers(g) for g in sides[1] if g['qs'] or grid(g)])


def repair(gs):
    """A page read in the wrong order puts the last questions of a case under the next heading: gives them back."""
    out = []
    for g in gs:
        p = out[-1] if out else None
        if p and not g['head'] and p['qs'][0]['n'] > 1 and len(out) > 1:
            out[-2]['qs'] += p['qs']
            p['qs'] = g['qs']
            p['intro'] = p.get('intro', []) + g.get('intro', [])
        else:
            out.append(g)
    return out


def split_answers(g):
    """« Question 7 » lost by the OCR: a second « Réponse : » under question 6 is the answer to 7."""
    have, out = {q['n'] for q in g['qs']}, []
    for q in g['qs']:
        out.append(q)
        at = [i for i, l in enumerate(q['lines']) if ANS.match(clean(l['t']))]
        for k, i in enumerate(at[1:], 1):
            if q['n'] + k in have:
                break
            out.append(dict(q, n=q['n'] + k, lines=q['lines'][i:at[k + 1] if k + 1 < len(at) else None]))
            if k == 1:
                q['lines'] = q['lines'][:i]
    g['qs'] = out
    return g


def align(en, an):
    """Pairs the cases with their answers when a heading was lost on one side (edit distance on the question numbers)."""
    S = lambda g: {q['n'] for q in g['qs']}
    n, m, gap = len(en), len(an), 3
    D = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        for j in range(m + 1):
            if i or j:
                D[i][j] = min(([D[i - 1][j] + gap] if i else []) + ([D[i][j - 1] + gap] if j else []) + ([D[i - 1][j - 1] + min(len(S(en[i - 1]) - S(an[j - 1])) * 2 + abs(max(S(en[i - 1])) - max(S(an[j - 1]))), 6)] if i and j else []))
    res, i, j = [None] * n, n, m
    while i and j:
        c = min(len(S(en[i - 1]) - S(an[j - 1])) * 2 + abs(max(S(en[i - 1])) - max(S(an[j - 1]))), 6)
        if D[i][j] == D[i - 1][j - 1] + c:
            i, j = i - 1, j - 1
            res[i] = an[j]
        elif D[i][j] == D[i - 1][j] + gap:
            i -= 1
        else:
            j -= 1
    return res

def grid(g):
    """HGE: the answers of a whole case are one table « N° | Réponses | Points ». Cuts it at 1, 2, 3…"""
    T = [l for l in g['intro'] if not l.get('img')]
    at = next((i for i, l in enumerate(T) if re.match(r'^N°\s*Réponses', clean(l['t']))), None)
    if at is None:
        return False
    for l in T[at + 1:]:
        t = clean(l['t'])
        m = re.match(r'^(\d{1,2})\s+(\S.*)$', t)
        if m and int(m[1]) == len(g['qs']) + 1:
            g['qs'].append(dict(n=int(m[1]), kind='QROC', lines=[dict(l, t='• ' + m[2])], p=l['p'], item=None, rank=''))
        elif g['qs'] and not re.match(r'^(N° |Total|Maximum|Grille)', t):
            g['qs'][-1]['lines'].append(dict(l, t=t if re.match(r'^[a-zà-ÿ(]', t) else '• ' + t))
    return bool(g['qs'])


def split_question(ls, J):
    """lines -> stem, options, pictures. The options are the longest run A, B, C… (or 1, 2, 3…) that ends the text."""
    pics = [l['img'] for l in ls if l.get('img')]
    ls = [l for l in ls if not l.get('img')]
    T = [clean(l['t']) for l in ls]
    best = []
    for rx, first in ((OPT, lambda i: chr(65 + i)), (NOPT, lambda i: str(i + 1))):
        for s, t in enumerate(T):
            m = rx.match(t)
            if not m or m[1] != first(0):
                continue
            run = [s]
            for k in range(s + 1, len(T)):
                m = rx.match(T[k])
                if m and m[1] == first(len(run)):
                    run.append(k)
            if len(run) >= max(2, len(best)) and (rx is OPT or len(run) >= max(5, len(best) + 1)):
                best, used = run, rx
    if not best:
        return J(T), [], pics
    opts = []
    for a, b in zip(best, best[1:] + [len(T)]):
        o = J([used.match(T[a])[2]] + T[a + 1:b])
        opts.append(re.sub(r'(?<=.)\s(?:Tableau|Fig\.|FIG\.) ?\d+\.\d.*$', '', o))
    return J(T[:best[0]]), opts, pics


def inline(text, first=0):
    """Options the OCR left on one line: « Syphilis D, Dermatophytie E. Candidose », first = index of the next letter."""
    parts, i = [], first
    while i < 26:
        c = chr(65 + i)
        m = re.search(rf'(?:^|\s){c}(?:\s?[.,)\]]\s*|\s+(?=[A-ZÀ-Ý0-9]))(?=\S)', text)
        if not m and (parts or first):
            m = re.search(rf'\s{c}\s+(?=\S)', text)
        if not m and c == 'I':
            m = re.search(r'\s1\s+(?=\S)', text)
        if not m:
            break
        parts.append(text[:m.start()].strip())
        text = text[m.end():].strip()
        i += 1
    return parts + [text]


def complete(x, opts, key):
    """The key names a letter that was not read as an option: look for it inside the text."""
    need = ord(max(key)) - 64
    if len(opts) >= max(2, need):
        return x, opts
    if opts:
        more = inline(opts[-1], len(opts))
        return (x, opts[:-1] + more) if len(opts) - 1 + len(more) >= need and all(more) else (x, opts)
    more = inline(x)
    return (more[0], more[1:]) if len(more) - 1 >= max(3, need) and all(more[1:]) else (x, opts)


def letters(s):
    return ''.join(sorted(set(re.findall(rf'[{LET}]', s.replace('8', 'B').replace('et', ',')))))


def comment(T, J):
    """One paragraph per « A : faux… », « Commentaire », bullet; the rest is glued."""
    par = []
    for t in T:
        t = clean(t)
        if not par or re.match(rf'^(?:[{LET}]\s?(?::|\.|,|=|(?=(?:faux|vrai|exact|inexact)))|R[ée]ponses? (?:in|obl)|Commentaires?\b|Points? cl|Pondération|•\s|[–-]\s|[PS]MZ|[PS]CZ)', t, re.I if t[:1] in 'cCrRpP' else 0):
            par.append([t])
        else:
            par[-1].append(t)
    out = [re.sub(r'^Commentaires?\s*:?\s*', '', J(p)) for p in par]
    return '\n'.join(p for p in out if p and not re.match(r'Pondération', p))


def read_answer(ls, J):
    """lines -> (letters or None, comment)"""
    T = [clean(l['t']) for l in ls if not l.get('img')]
    T = [t for t in T if t]
    zeros = collections.OrderedDict()
    for i, t in enumerate(T[:4]):
        if re.match(r'^\W?\s*(?:R[ée]ponse|Vrai)', t):       # « A (PCZ), B, C »: PCZ = must be ticked, SCZ = must not
            while t.count('(') > t.count(')') and i + 1 < len(T):
                t += ' ' + T.pop(i + 1)
            for m in re.finditer(r'([A-Z])\s*\((PCZ|SCZ|PMZ|SMZ)\)', t):
                zeros.setdefault('Indispensable' if m[2][0] == 'P' else 'Inacceptable', []).append(m[1])
            t = re.sub(r'\s*\((?:PCZ|SCZ|PMZ|SMZ)\)', '', t)
            T[i] = t
        while i + 1 < len(T) and re.search(r'(?:,|:)\s*$', t) and re.match(rf'^(?:{LL}|\d+(?:, ?\d+)*)\W*$', T[i + 1]):
            t += ' ' + T.pop(i + 1)
        m = NUMS.match(t)
        if m:
            return ''.join(chr(64 + int(x)) for x in re.findall(r'\d+', m[1]) if 0 < int(x) < 27), comment(T[:i] + T[i + 1:], J)
        m = ANS.match(t) or (BARE.match(t) if i == 0 else None)
        if m:
            tail = m[2].strip(' .') if m.re is ANS else ''
            e = comment(T[:i] + ([tail] if len(tail) > 2 else []) + T[i + 1:], J)
            return letters(m[1]), '\n'.join(x for x in [e] + [f"{k} : {', '.join(v)}." for k, v in zeros.items()] if x)
    return None, comment(T, J)

# ---------------------------------------------------------------- answers printed as a table: N° | Réponses | OK | PCZ | SCZ | Commentaires

def read_tables(doc, start, J):
    """The same groups as split_groups, for the tables: a tick in the OK column gives the key, its height gives the row."""
    groups, g, q, cols = [], None, None, None
    for pg in list(doc)[start:]:
        W, H = pg.rect.width, pg.rect.height
        words = [w for w in pg.get_text('words') if H * .06 < w[1] < H * .955 and not (re.fullmatch(r'\d{1,3}', w[4]) and (w[2] < W * .1 or w[0] > W * .9))]
        words = [w for w in words if not (w[0] > W * .9 and w[4] in ('Entraînement', 'Connaissances')) and w[4] not in '▼▲►◄']   # « continued »
        span = collections.Counter()                        # a ruled line is often drawn cell by cell
        for y, a, b in {(round(r['rect'].y0), round(r['rect'].x0), round(r['rect'].x1)) for r in pg.get_drawings() if r['rect'].height < 3}:
            span[y] += b - a
        ys = sorted(y for y, w in span.items() if w > W * .3)
        rs = []
        for w in sorted(words, key=lambda w: (w[1] + w[3]) / 2):
            m = (w[1] + w[3]) / 2
            if rs and m - rs[-1][0] < 2.6:
                rs[-1][1].append(w)
            else:
                rs.append([m, [w]])
        line, top = [], 0
        if pg.number == start:                              # the answers begin in the middle of this page
            top = max((w[1] for w in words if re.fullmatch(r'Réponses?|Corrigés?', w[4]) and w[3] - w[1] > 18), default=0)
        for m, r in rs:
            r.sort()
            t = clean(' '.join(w[4] for w in r))
            if m < top + 20 and top:
                continue
            if G.match(t) and not Q.match(t):
                g, q, cols = dict(head=t, qs=[]), None, None
                groups.append(g)
            elif Q.match(t) and g is not None or (Q.match(t) and not groups):
                if g is None:
                    g = dict(head='', qs=[])
                    groups.append(g)
                n = int(re.search(r'\d+', t)[0])
                if g['qs'] and n <= g['qs'][-1]['n']:
                    g = dict(head='', qs=[])
                    groups.append(g)
                q = dict(n=n, rows=[], free=[], key='', table=False)
                g['qs'].append(q)
                cols = None
            elif q is not None and any(w[4] == 'OK' for w in r):
                cols = {w[4]: w for w in r if w[4] in ('OK', 'PCZ', 'SCZ', 'Commentaires')}
                q['table'] = True
                q['okx'] = cols['OK'][0]
                q['cx'] = {k: (w[0] + w[2]) / 2 for k, w in cols.items() if k != 'Commentaires'}
                q['comx'] = cols['Commentaires'][0] if 'Commentaires' in cols else None
            elif q is not None:
                for w in r:
                    line.append((q, m, w))
        # rows of this page
        byq = collections.OrderedDict()
        for qq, m, w in line:
            byq.setdefault(id(qq), (qq, []))[1].append((m, w))
        for qq, ws in byq.values():
            if not qq['table']:
                qq['free'] += [w[4] for _, w in ws]
                continue
            okx, cx = qq['okx'], qq['cx']
            tick = [(m, min(cx, key=lambda k: abs(cx[k] - (w[0] + w[2]) / 2))) for m, w in ws
                    if w[4] in ('✓', '✔', 'X', 'x', '✗', '×', '\uf0fc') and min(abs(v - (w[0] + w[2]) / 2) for v in cx.values()) < 16]
            nx = min((w[0] for _, w in ws if re.fullmatch(r'[A-O]', w[4]) and w[0] < okx - 40), default=0)   # letters column
            let = [(m, w[4]) for m, w in ws if re.fullmatch(r'[A-O]', w[4]) and w[0] < nx + 14 and w[0] < okx - 40]
            want = len(qq['rows'])
            keep = []
            for m, c in let:                                # letters in order only: skips a stray « A » in the text
                if ord(c) - 65 == want + len(keep):
                    keep.append((m, c))

            def band(m):
                """The letter of the ruled row at height m, if the rules isolate one letter."""
                lo, hi = max((y for y in ys if y < m), default=None), min((y for y in ys if y > m), default=None)
                inside = [c for y, c in keep if lo is not None and hi is not None and lo < y < hi]
                return inside[0] if len(inside) == 1 else None

            for m, k in tick:
                if not keep:
                    continue
                row = band(m) or min(keep, key=lambda r: abs(r[0] - m))[1]
                if k == 'OK':
                    qq['key'] += row
                else:
                    qq.setdefault(k, []).append(row)
            com = collections.OrderedDict((c, []) for _, c in keep)
            right = max(cx.values()) + 14 if qq['comx'] is None else qq['comx'] - (4 if qq['comx'] < W * .75 else 150)
            by, last = collections.OrderedDict(), keep[-1][0] if keep else -1
            for m, w in ws:
                by.setdefault(m, []).append(w)
            free = False
            for m, r in by.items():
                r.sort()
                free = free or (m > last + 4 and r[0][0] < nx + 14 and not re.fullmatch(r'[A-O]', r[0][4]))
                if free or not keep:                        # a remark printed right across, under the table
                    qq['free'] += [w[4] for w in r]
                    continue
                r = [w[4] for w in r if w[0] >= right and w[4] not in ('✓', '✔', '✗')]
                if r:
                    com[band(m) or next((c for y, c in reversed(keep) if y <= m + 6), keep[0][1])] += r
            qq['rows'] += [(c, ' '.join(com[c])) for _, c in keep]
    for g in groups:
        for q in g['qs']:
            q['key'] = ''.join(sorted(set(q['key'])))
            notes = [f"{c} : {clean(t)}" for c, t in q['rows'] if len(t) > 2]
            for k, n in (('PCZ', 'Indispensable'), ('SCZ', 'Inacceptable')):
                if q.get(k):
                    notes.append(f"{n} : {', '.join(sorted(set(q[k])))}.")
            if q['table'] and q['free']:
                notes.append(clean(' '.join(q['free'])))
            q['e'] = '\n'.join(notes)
    return [g for g in groups if g['qs']]

# ---------------------------------------------------------------- which chapter is a question about? (tf-idf against the book's own chapters)

STOP = set("quel quelle quels quelles est sont une des les dans pour par sur avec chez vous patient patiente proposition propositions suivante suivantes suivants exacte exactes concernant parmi cette cet peut peuvent plus elle être avoir fait ans que qui aux son ses leur pas réponse réponses vraie faux vrai question commentaire item".split())
TOK = re.compile(r"[a-zà-ÿœ]{3,}|\b[A-Z][A-Za-z0-9]{1,6}\b")


def toks(t):
    return [w.lower()[:9] for w in TOK.findall(t) if w.lower() not in STOP]


class Chapters:
    def __init__(self, texts):                              # {title: text}
        self.names = list(texts)
        tf = [collections.Counter(toks(t)) for t in texts.values()]
        df = collections.Counter(w for c in tf for w in c)
        n = len(tf)
        self.idf = {w: math.log((n + 1) / d) for w, d in df.items()}
        self.vec = []
        for name, c in zip(self.names, tf):
            for w in toks(name):
                c[w] += 25                                  # the title says best what a chapter is about
            v = {w: (1 + math.log(k)) * self.idf.get(w, 0) for w, k in c.items() if k > 1}
            z = math.sqrt(sum(x * x for x in v.values())) or 1
            self.vec.append({w: x / z for w, x in v.items()})

    def of(self, n):
        return [t for t in self.names if re.search(rf'\bItems? (?:\d+, )*0*{int(n)}\b', t)]

    def best(self, text, among=None):
        c = collections.Counter(toks(text))
        s = [sum((1 + math.log(k)) * self.idf.get(w, 0) * v.get(w, 0) for w, k in c.items()) for v in self.vec]
        ok = [i for i, t in enumerate(self.names) if not among or t in among]
        return self.names[max(ok, key=s.__getitem__)] if ok else None

# ---------------------------------------------------------------- one book

def book(args):
    root, mod, out = args
    paths = [(f['f'] if isinstance(f, dict) else f, f.get('t', '')) for f in mod['chapters']]
    paths = [(p[6:] if p.startswith('books/') else p, t) for p, t in paths]
    qfiles = [(p, t) for p, t in paths if (CHAPTER.search(p) or '/entrainement/' in p) and not SKIP.search(p)]
    texts, byn = {}, {}
    for p, t in paths:
        if CHAPTER.search(p) or '/entrainement/' in p or re.search(r'sommaire|abrevia|table-des|couverture|preambule', p):
            continue
        t = re.sub(r'\s*\(\d+/\d+\)$', '', t)
        byn[re.match(r'\d*', p.split('/')[-1])[0]] = t
        d = pymupdf.open(os.path.join(root, p))
        texts[t] = texts.get(t, '') + '\n'.join(pg.get_text() for pg in d)
    J = Joiner('\n'.join(texts.values()))
    chap = Chapters(texts)
    done = {}
    res, pics, log = dict(slug=mod['id'], title=mod['title'], year=mod['year'], secs=[]), {}, []
    for p, t in sorted(qfiles):
        doc = pymupdf.open(os.path.join(root, p))
        ls, start, tables = [], None, 0
        for pg in doc:
            raw, W, H = page_lines(pg)
            o, gut = reading_order(raw, W, H)
            o = unzip(o)
            for r in pictures(pg, raw, W, H, gut):          # a figure goes after the line printed above it, in its column
                mid = (r.x0 + r.x1) / 2
                col = [i for i, l in enumerate(o) if not l.get('img') and l['y0'] < r.y0 + 4 and (gut is None or r.width > W * .55 or (l['x0'] < gut) == (mid < gut) or l['x1'] - l['x0'] > W * .5)]
                at = max(col) + 1 if col else 0
                if gut and not col and mid > gut:
                    at = sum(l['x0'] < gut for l in o if not l.get('img'))
                cap = [(abs(l['y0'] - r.y1), m[1]) for l in raw for m in [CAP.match(clean(l['t']))] if m and l['x0'] < r.x1 and l['x1'] > r.x0 and -30 < l['y0'] - r.y1 < 60]
                cap = cap or [(min(abs(l['y0'] - r.y0), abs(l['y1'] - r.y1)), m[1]) for l in raw for m in [CAP.match(clean(l['t']))] if m and r.y0 - 12 < l['y0'] < r.y1 + 12 and min(abs(l['x0'] - r.x1), abs(l['x1'] - r.x0)) < 40]
                o.insert(at, dict(img=(pg.number, tuple(r), min(cap)[1] if cap else ''), t='', sz=9, p=pg.number + 1))
            if start is None and any(re.fullmatch(r'(?:Réponses?|Corrigés?|Réponses commentées)\W*', clean(l['t'])) and l['sz'] > 12.5 for l in o):
                start = pg.number
            ls += o
            tables += sum(bool(re.search(r'\bOK\b', l['t'])) for l in o)
        en, an = split_groups(ls)
        if tables > 5 and start is not None:
            an = read_tables(doc, start, J)
        # answers by group order, then by question number
        sec = dict(name=re.sub(r'\s*\(\d+/\d+\)$', '', t), file=p, groups=[])
        pair = an if len(en) == len(an) else align(en, an)
        for gi, g in enumerate(en):
            ag, seen = {}, collections.Counter()
            for q in pair[gi]['qs'] if pair[gi] else []:
                if q.get('lines') != []:
                    ag.setdefault(q['n'], []).append(q)
            intro = [l for l in g['intro'] if not l.get('img')]
            ipics = [l['img'] for l in g['intro'] if l.get('img')]
            heads = ' '.join(clean(l['t']) for l in (pair[gi] or {}).get('intro', [])[:14] if re.match(r'^Items? \d', clean(l['t'])))
            G2 = dict(items=re.findall(r'\bItems? (\d{1,3})', heads), lost=sorted({q['n'] for q in (pair[gi] or {}).get('qs', [])} - {q['n'] for q in g['qs']}), head=clean(re.sub(r'[_\W]+$', '', g['head'])), intro=J([l['t'] for l in intro]), qs=[], pics=ipics)
            for q in g['qs']:
                x, opts, im = split_question(q['lines'], J)
                if not x and not opts and not im:           # a heading printed twice
                    continue
                a = ag.get(q['n'])                          # two questions with the same number: their answers come in the same order
                a = a and a[min(seen[q['n']], len(a) - 1)]
                seen[q['n']] += 1
                if a is None:
                    key, e = None, ''
                elif 'rows' in a:
                    key, e = (a['key'] if a['table'] else None), a['e'] or clean(' '.join(a['free']))
                else:
                    key, e = read_answer(a['lines'], J)
                if key:
                    x, opts = complete(x, opts, key)
                G2['qs'].append(dict(n=q['n'], kind=q['kind'], x=x, o=opts, a=key, e=e, p=q['p'], item=q.get('item'), rank=q['rank'], pics=im, ans=a is not None))
            sec['groups'].append(G2)
        # the text says « figure 30.45 »: that picture goes there, wherever the page printed it
        fig, holders = {}, [h for g in sec['groups'] for h in [g] + g['qs']]
        for h in holders:
            for pic in h['pics']:
                if pic[2]:
                    fig.setdefault(pic[2], []).append(pic)
        cited = set()
        for h in holders:
            h['cite'] = [n for m in CITE.finditer(h.get('intro', '') + ' ' + h.get('x', '') + ' ' + ' '.join(h.get('o', []))) for n in [m[1]] + re.findall(r'\d+(?:\.\d+)?', m[2])]
            cited |= set(h['cite']) & set(fig)
        for h in holders:
            h['pics'] = [p for n in dict.fromkeys(h['cite']) for p in fig.get(n, [])] + [p for p in h['pics'] if p[2] not in cited]
            del h['cite']
        for g in sec['groups']:
            for holder in [g] + g['qs']:
                ids = []
                for n, r, _ in holder['pics']:
                    b = shot(doc[n], pymupdf.Rect(r))
                    if b:
                        k = done.setdefault((p, n, r), f"{mod['id']}-{len(pics)}")
                        pics[k] = b
                        ids.append(k)
                holder['pics'] = ids
            about = g['intro'] + ' ' + ' '.join(' '.join([q['x']] + q['o'] + [q['e']]) for q in g['qs'])
            m = re.search(r'du chapitre (\d+)', g['head'])
            named = [byn[m[1].zfill(2)]] if m and m[1].zfill(2) in byn else [t for n in g['items'] for t in chap.of(n)]
            whole = named[0] if len(set(named)) == 1 else chap.best(about, among=named) if g['head'] else None
            g['sure'] = bool(named)
            for q in g['qs']:
                said = q['item'] or (re.search(r'\(Items? ([\d, et]+)\)', q['x']) or [''])[0]
                full = ' '.join([q['x'], q['x']] + q['o'] + [q['e']])
                named = [t for n in re.findall(r'\d{1,3}', said) for t in chap.of(n)]
                q['theme'] = chap.best(full, named) if named else whole or chap.best(full)
                q['sure'] = bool(named or g['sure'])
        res['secs'].append(sec)
        qs = [q for g in sec['groups'] for q in g['qs']]
        log.append((mod['id'], p.split('/')[-1][:34], len(en), len(an), len(qs), sum(len(q['o']) > 1 for q in qs), sum(bool(q['a']) for q in qs),
                    sum(bool(q['a']) and len(q['o']) > 1 and ord(max(q['a'])) - 64 > len(q['o']) for q in qs), sum(bool(q['e']) for q in qs), sum(len(q['pics']) for q in qs) + sum(len(g['pics']) for g in sec['groups'])))
    os.makedirs(os.path.join(out, 'img'), exist_ok=True)
    for f in glob.glob(os.path.join(out, 'img', mod['id'] + '-*.jpg')):
        os.remove(f)                                        # from the last run
    for k, b in pics.items():
        open(os.path.join(out, 'img', k + '.jpg'), 'wb').write(b)
    json.dump(res, open(os.path.join(out, mod['id'] + '.json'), 'w'), ensure_ascii=False, indent=1)
    return log


if __name__ == '__main__':
    root, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]
    mods = json.load(open(os.path.join(root, 'manifest.json')))
    mods = mods['modules'] if isinstance(mods, dict) else mods
    mods = [m for m in mods if (not only or m['id'] in only) and any(CHAPTER.search(c['f']) or '/entrainement/' in c['f'] for c in m['chapters'])]
    print(f"{'livre':36}{'chapitre':36}{'dos.':>5}{'dos.R':>6}{'quest.':>7}{'options':>8}{'clé':>6}{'clé>opt':>8}{'comm.':>6}{'fig.':>5}")
    tot = collections.Counter()
    with ProcessPoolExecutor(4) as ex:
        for log in ex.map(book, [(root, m, out) for m in mods]):
            for r in log:
                print(f"{r[0]:36}{r[1]:36}{r[2]:5}{r[3]:6}{r[4]:7}{r[5]:8}{r[6]:6}{r[7]:8}{r[8]:6}{r[9]:5}")
                for i in range(2, 10):
                    tot[i] += r[i]
    print(f"{'total':72}{tot[2]:5}{tot[3]:6}{tot[4]:7}{tot[5]:8}{tot[6]:6}{tot[7]:8}{tot[8]:6}{tot[9]:5}")
