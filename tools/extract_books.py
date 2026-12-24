#!/usr/bin/env python3
"""Extract questions of « Résidanat en poche » (Tome I QCM/QCS, Tome II cas cliniques) from the PDFs.

    pip install pymupdf
    python3 tools/extract_books.py <tome1.pdf> <tome2.pdf> <out-dir>      -> out-dir/raw.json

Both books carry a real text layer (no OCR needed). The typography gives the structure (page scaled to 595 pt):
  10.1 pt  « 33 » / « Question à compléments multiples. »      (Tome I question header)
   9   pt  question stem and options « A - … »
   8   pt  « Bonne(s) réponse(s) : … », the commentary, and in Tome II the clinical vignette
A vignette is told from the end of a commentary by the blank gap that follows it: 28 pt before the
first question of a case, 37 pt or more between a commentary and the next question.
"""
import json, re, sys, os
from concurrent.futures import ProcessPoolExecutor

T1 = [(7, 'anapath'), (40, 'cardio'), (93, 'dermato'), (106, 'endocrino'), (170, 'hemato'), (253, 'gastro'),
      (287, 'infectieux'), (306, 'nephro'), (333, 'neuro'), (366, 'onco'), (450, 'pediatrie'), (478, 'pneumo'),
      (492, 'psychiatrie'), (509, 'orl'), (526, 'ophtalmo'), (555, 'traumato'), (608, 'urologie'),
      (648, 'gyneco'), (754, 'chirurgie'), (799, None)]
T2 = [(9, 'chirurgie'), (98, 'gyneco'), (99, 'traumato'), (168, 'uronephro'), (268, None), (270, 'pediatrie'), (378, 'cardio'),
      (531, 'endocrino'), (615, 'infectieux'), (616, 'hemato'), (787, 'neuro'), (866, 'pneumo'), (952, 'orl'),
      (996, 'ophtalmo'), (1034, 'dermato'), (1106, 'psychiatrie'), (1210, 'travail'), (1240, 'legale'),
      (1267, 'epidemio'), (1328, 'onco'), (1391, None), (1393, 'genetique'), (1431, 'microbio'), (1460, 'immuno'),
      (1475, 'nutrition'), (1500, None), (1503, 'concours1'), (1577, 'concours2'), (1617, 'concours3'),
      (1655, 'concours4'), (1679, 'concours5'), (1700, 'concours6'), (1718, None)]

ANS = re.compile(r'^\s*Bonne\s*\(?s?\)?\s*r[ée]ponse\s*\(?s?\)?\s*:?\s*(.*)$', re.I)
# option marks as printed: « A - x », « B,- x », « B _ x », « E'- x », « c - x », « D;- x »
OPT = re.compile(r"^\s*([A-Ea-e])\s*[,;'_]?\s*[-–_.:]\s*(.*)$")
OPT_BARE = re.compile(r'^\s*([D-E])\s+([A-ZÉ].*)$')
QTYPE = re.compile(r'^\s*Question\s+(à|a)\s+compl', re.I)


VIGN = re.compile(r"^(Une? |Mr|M\.|Mme|Monsieur|Madame|Ml+e|Mademoiselle|L'enfant|Le jeune|La jeune|Ce tracé|[A-ZÉ][a-zéèï]+, )")


def chapter(tbl, page):
    c = None
    for start, name in tbl:
        if page >= start: c = name
    return c


def page_lines(args):
    """Visual lines of pages a..b: (page, col, x, y, size, text), in reading order."""
    path, a, b = args
    import pymupdf
    d = pymupdf.open(path); out = []
    for p in range(a, min(b, len(d))):
        pg = d[p]; k = 595 / pg.rect.width; frags = []
        for bl in pg.get_text('dict', flags=pymupdf.TEXT_PRESERVE_WHITESPACE)['blocks']:
            for l in bl.get('lines', []):
                for s in l['spans']:
                    if not s['text'].strip() or s['color'] != 0 or not s['font'].startswith(('Arial', 'Gulim', 'PMing')): continue
                    size = s['size'] * k
                    if size > 11: continue
                    x0, y0, x1, y1 = [v * k for v in s['bbox']]
                    frags.append([x0, y0, x1, size, s['text']])
        right = [f for f in frags if f[0] > 300]
        # two-column page (Tome I): right column starts at 316 or 328 pt
        starts = sorted(f[0] for f in right if f[0] > 310)
        two = sum(1 for x in starts if 314 <= x <= 338) >= 5
        cols = [[f for f in frags if not two or f[0] < 312], [f for f in frags if two and f[0] >= 312]]
        for ci, col in enumerate(cols):
            col.sort(key=lambda f: (round(f[1]), f[0])); rows = []
            for f in col:
                if rows and abs(rows[-1][0][1] - f[1]) < 3.5: rows[-1].append(f)
                else: rows.append([f])
            for r in rows:
                r.sort(key=lambda f: f[0]); t = r[0][4]
                for u, v in zip(r, r[1:]):
                    gap = v[0] - u[2]
                    t += ('' if gap < 1 or t.endswith(' ') or v[4].startswith(' ') else ' ' if gap < 14 else '   ') + v[4]
                big = max(r, key=lambda f: len(f[4]))
                out.append((p + 1, ci, round(r[0][0], 1), round(r[0][1], 1), round(big[3], 1), t.replace('\t', ' ').rstrip()))
    return out


def lines_of(path, n):
    step = 100
    with ProcessPoolExecutor() as ex:
        return [l for part in ex.map(page_lines, [(path, a, a + step) for a in range(0, n, step)]) for l in part]


def fix(t):
    """Undo the text layer's systematic slips (capital I read for l, spaces before quotes)."""
    t = re.sub(r"\bI(?=(?:ymph|ombo|eucocyt|ithia|ipid|ésion|aryn|iquid|obaire|ocal)[a-zéèêà]*)", 'l', t)
    return re.sub(r"\bI'(?=[a-zéèêàâîôûùh])", "l'", t)


def kind(size): return 'H' if size > 9.6 else 'Q' if size > 8.5 else 'C'


def parse(lines, tbl, tome):
    """Block the lines on size changes, then run a small state machine over the blocks."""
    qs = []; cur = None; vign = None; case = 0; chap = None; pend_num = None; state = None; prev = None; log = []
    n = len(lines)

    def is_vignette(i):
        """At the top of a page, is this 8 pt run a new vignette (28 pt gap before the question) or the rest of a commentary?"""
        j = i
        while j + 1 < n and lines[j + 1][:2] == lines[i][:2]:
            g = lines[j + 1][3] - lines[j][3]; k2 = kind(lines[j + 1][4])
            if k2 != 'C': return g < 33
            if g > 30: return False                     # a commentary, then a vignette
            j += 1
        return bool(VIGN.match(lines[i][5]))             # runs to the foot of the page: decide on the wording

    def new(num=None, typ=None):
        nonlocal vign
        q = dict(tome=tome, chap=chap, page=page, num=num, type=typ, stem=[], opts=[], ans=None, com=[], case=case if vign else None, vign=vign)
        qs.append(q)
        if tome == 1: vign = None
        return q

    for i, (page, col, x, y, size, text) in enumerate(lines):
        c = chapter(tbl, page)
        if c is None: continue
        if c != chap: chap = c; cur = None; vign = None; state = None
        k = kind(size); t = fix(text.strip()); gap = y - prev[3] if prev and prev[:2] == (page, col) else None
        prev = (page, col, x, y)
        if tome == 1 and re.fullmatch(r'\d{1,4}(\s+\d{1,4})*', t) and (k == 'H' or (state == 'com' and gap and gap > 20)):
            num = int(t.split()[0])
            # some chapters print the number above the « Question à … » line, others below it
            if state == 'stem' and not cur['stem'] and cur['num'] is None: cur['num'] = num
            else: pend_num = num; state = 'num'
            continue
        if QTYPE.match(t) and k != 'C':
            cur = new(pend_num, t); pend_num = None; state = 'stem'; continue
        m = ANS.match(t)
        if m:
            if cur is None: log.append(('answer without question', page, t)); continue
            cur['ans'] = m.group(1).strip(); state = 'com'; continue
        if k == 'C' and cur and cur['ans'] is None and state in ('stem', 'opts') and not (tome == 2 and state == 'opts' and len(cur['opts']) == 5):
            # a few pages set the question itself in 8 pt
            nxt = OPT.match(t); done = len(cur['opts']) == 5
            if not cur['stem'] or (gap is not None and gap < 14) or (gap is None and not done) or (nxt and not done): k = 'Q'
        if k in 'QH':
            if state in ('com', 'vign', None, 'num') or cur is None:
                if tome == 1 and state == 'com' and gap is not None and gap < 14:   # 9pt line inside a commentary
                    cur['com'].append((gap, t)); continue
                cur = new(pend_num); pend_num = None; state = 'stem'
            elif state == 'opts' and tome == 2 and cur['opts'] and not OPT.match(t) and x < 90 and len(cur['opts']) >= 2:
                # no answer line printed: a new stem starts after a blank gap or at the top of a page
                if (gap is not None and gap > 22) or (gap is None and x < 78 and len(cur['opts']) >= 4):
                    cur = new(); state = 'stem'
            o = OPT.match(t) or (OPT_BARE.match(t) if x > 78 and len(cur['opts']) >= 3 else None)
            if not o and not cur['opts'] and tome == 2 and x > 78 and re.match(r'A\s+[A-ZÉ]', t) and i + 1 < n and re.match(r'\s*B\s*-', lines[i + 1][5]):
                o = re.match(r'(A)\s+(.*)$', t)         # « A Cancer du larynx » (dash missing)
            if o and (not cur['opts'] and o.group(1) == 'A' or cur['opts'] and ord(o.group(1).upper()) == ord(cur['opts'][-1][0]) + 1):
                cur['opts'].append([o.group(1).upper(), o.group(2)]); state = 'opts'
            elif state == 'opts': cur['opts'][-1][1] += ' ' + t
            else: cur['stem'].append(t)
            continue
        # 8 pt: commentary or vignette
        if tome == 1:
            if state == 'com' and not (gap and gap > 30) and not (cur['ans'] == '' and not cur['com'] and VIGN.match(t)):
                cur['com'].append((gap, t))
            elif state == 'vign': vign += '\n' + t
            else: case += 1; vign = t; state = 'vign'
            continue
        if state == 'vign':
            vign += '\n' + t if gap is None or gap < 30 else '\n\n' + t; continue
        if state != 'com': start = True                 # 8 pt text not preceded by an answer line
        elif gap is None: start = is_vignette(i)        # top of a page
        else: start = gap > 30                          # after a blank: next vignette
        if start: case += 1; vign = t; state = 'vign'
        else: cur['com'].append((gap, t))
    for q in qs:
        if not q['opts']:      # Concours 4 prints some options as « - x » without letters
            k = len(q['stem'])
            while k and q['stem'][k - 1].startswith('-'): k -= 1
            if 3 <= len(q['stem']) - k <= 5:
                q['opts'] = [[chr(65 + i), l.lstrip('- ')] for i, l in enumerate(q['stem'][k:])]; q['stem'] = q['stem'][:k]
    return qs, log


def main():
    p1, p2, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); res = []; logs = []
    for path, tbl, tome, n in ((p1, T1, 1, 801), (p2, T2, 2, 1719)):
        q, l = parse(lines_of(path, n), tbl, tome); res += q; logs += [(tome,) + x for x in l]
        print(f'Tome {tome}: {len(q)} questions, {len(l)} log')
    json.dump(res, open(os.path.join(out, 'raw.json'), 'w'), ensure_ascii=False)
    json.dump(logs, open(os.path.join(out, 'log.json'), 'w'), ensure_ascii=False, indent=0)


if __name__ == '__main__': main()
