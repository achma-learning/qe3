#!/usr/bin/env python3
"""raw.json (from extract_books.py) -> data/src/<module>.txt, the editable source of the site.

    python3 tools/make_src.py <dir with raw.json>

One-off import: once the .txt files exist they are the truth, fix typos and keys there, then `node tools/build-data.js`.
"""
import collections, json, math, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))

# module -> book chapters it gathers, in display order: (tome, chapter)
MODULES = {
    'cardio': [(1, 'cardio'), (2, 'cardio')], 'pneumo': [(1, 'pneumo'), (2, 'pneumo')],
    'gastro': [(1, 'gastro'), (1, 'chirurgie'), (2, 'chirurgie')], 'endocrino': [(1, 'endocrino'), (2, 'endocrino')],
    'hemato': [(1, 'hemato'), (2, 'hemato')], 'infectieux': [(1, 'infectieux'), (1, 'infecto'), (2, 'infectieux')],
    'nephro': [(1, 'nephro'), (1, 'urologie'), (2, 'uronephro')], 'neuro': [(1, 'neuro'), (2, 'neuro')],
    'psychiatrie': [(1, 'psychiatrie'), (2, 'psychiatrie')], 'dermato': [(1, 'dermato'), (2, 'dermato')],
    'pediatrie': [(1, 'pediatrie'), (2, 'pediatrie')], 'gyneco': [(1, 'gyneco')], 'onco': [(2, 'onco')],
    'traumato': [(1, 'traumato'), (2, 'traumato')], 'orl': [(1, 'orl'), (2, 'orl')], 'ophtalmo': [(1, 'ophtalmo'), (2, 'ophtalmo')],
    'anapath': [(1, 'anapath')], 'genetique': [(2, 'genetique')], 'microbio': [(2, 'microbio')], 'immuno': [(2, 'immuno')],
    'nutrition': [(2, 'nutrition')], 'travail': [(2, 'travail')], 'legale': [(2, 'legale')], 'epidemio': [(2, 'epidemio')],
    **{f'concours{i}': [(2, f'concours{i}')] for i in range(1, 7)},
}
SECTION = {(1, 'gastro'): 'QCM · Hépato-gastro', (1, 'chirurgie'): 'QCM · Chirurgie générale', (1, 'nephro'): 'QCM · Néphrologie', (1, 'urologie'): 'QCM · Urologie',
           (1, 'infectieux'): 'QCM · Maladies infectieuses', (1, 'infecto'): 'QCM · Microbiologie & parasitologie'}
GROUPED = {'A': '1, 2 et 3', 'B': '1 et 3', 'C': '2 et 4', 'D': '4 seulement', 'E': '1, 2, 3 et 4'}
FIGURE = re.compile(r'Cliquez sur|\bicono\b|(schéma|graphique|tableau|arbre généalogique|tracé|cliché) (ci-dessous|ci-joint|ci-contre)|dans le tableau fourni', re.I)
CONTEXT = re.compile(r"\b(ce|cette|votre|du|le|la|au) (patient|patiente|malade|sujet|jeune (fille|femme|homme))\b|\bcet (enfant|homme|adulte)\b|\bcette (femme|insuffisance|observation|anémie|hyponatrémie)\b|dans ce (cas|contexte)|s'est avéré", re.I)
GENERIC = re.compile(r"\b(un|une|chez (un|une)|du) (patient|malade|sujet|homme|femme|enfant|adulte|nourrisson)\b|^(Un|Une) ", re.I)


def norm(s): return re.sub(r'\s+', ' ', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
def tight(s): return re.sub(r'[^a-z0-9]+', '', norm(s))


def join(lines, width):
    """Re-flow printed lines; keep a break where the printed line stopped short or a list item starts."""
    out = ''
    for i, l in enumerate(lines):
        l = re.sub(r'\s{2,}', ' ', l.strip())
        if not l: continue
        if not out: out = l; continue
        item = re.match(r"([-*•·+]\s|[A-E]( ?[,.;/]? ?(et )?[A-E])* ?[-:.–=]\s|\d\s?[-.)]\s|N\.?B)", l)
        if item or (len(lines[i - 1].strip()) < width and re.match(r"[A-ZÉÈÀ\"(]", l)): out += '\n' + l
        elif out.endswith('-') and re.search(r'[a-zé]-$', out) and re.match('[a-zé]', l): out += l
        else: out += ' ' + l
    return out


def clean(q):
    """One raw question -> dict with final text fields."""
    stem = q['stem']; r = dict(tome=q['tome'], chap=q['chap'], page=q['page'], num=q['num'], case=q['case'], type='', flags=[])
    com = [c[1] for c in q['com']]; ctext = ' '.join(com)
    if q['type'] and re.search('simple', q['type'], re.I): r['type'] = 'QCS'
    elif q['type'] and re.search('group', q['type'], re.I) and not q['opts']:
        r['type'] = 'QCG'
        k = next((i for i, l in enumerate(stem) if re.match(r'\s*Compléments corrects', l)), None)
        if k is not None: stem = stem[:k]
        q['opts'] = [[a, b] for a, b in GROUPED.items()]
    elif q['type']: r['type'] = 'QCM'
    r['text'] = join(stem, 40 if q['tome'] == 1 else 75) if r['type'] == 'QCG' else join(stem, 0 if q['tome'] == 1 else 60)
    r['opts'] = [re.sub(r'\s{2,}', ' ', o[1].strip()) for o in q['opts']]
    r['vign'] = join(q['vign'].split('\n'), 48 if q['tome'] == 1 else 100) if q['vign'] else ''
    r['ans'] = None if q['ans'] is None else ''.join(sorted(set(re.findall('[A-E]', q['ans']))))
    if re.search(r'(question|qcm)\s+(annul|supprim)|^\W*(annul|supprim)|NNULEE', ctext + ' ' + (q['ans'] or ''), re.I): r['flags'].append('annulee')
    com = [c for c in com if not re.fullmatch(r'(QUESTION\s+)?(ANNUL|SUPPRIM)\w+\.?|Sans\s+commentaires?\.?', c.strip(), re.I)]
    r['com'] = join(com, 52 if q['tome'] == 1 else 95)
    for f in ('text', 'vign'):
        if FIGURE.search(r[f]):
            if 'figure' not in r['flags']: r['flags'].append('figure')
            r[f] = re.sub(r'\s*\(?Cliquez sur (le bouton )?["\']?Dessin["\']?[^.)\n]*[.)]*', '', r[f], flags=re.I).strip()
    return r


def patch(Q):
    """Misprints of the books that no rule can guess (checked against the page images)."""
    out = []
    for q in Q:
        p = (q['tome'], q['page']); s = ' '.join(q['stem'])
        if p == (1, 344) and not q['opts']: continue                                  # orphan « Question à… » line
        if p == (1, 550) and q['num'] == 100:                                                           # two columns glued by the printer
            q['opts'][3][1] = 'Décollement rétinien'; q['opts'].append(['E', 'Hémorragie du vitré']); glued = q
        if p == (1, 550) and 'E - Hémorragie du vitré' in q['stem']: q['stem'].pop(); glued['ans'], glued['com'], q['ans'], q['com'] = q['ans'], q['com'], None, []
        if p == (2, 428) and 'mort subite' in s: q['opts'] = [q['opts'][0], q['opts'][1], ['C', 'Amiodarone'], ['D', 'Bêta-bloqueurs'], ['E', 'Inhibiteurs calciques']]
        if p == (2, 1194) and len(q['opts']) == 4: q['opts'].append(['E', '(proposition E absente du livre)'])
        if p == (2, 1584) and q['opts'] and '70.-' in q['opts'][-1][1]: q['opts'][-1][1] = q['opts'][-1][1].split(' 70.-')[0]
        if p == (2, 981) and q['ans'] and len(q['ans']) > 20:                                           # comment printed on the answer line
            q['com'].append([None, 'bonne réponse ' + q['ans']]); q['ans'] = 'D'
        if q['tome'] == 1 and q['chap'] == 'onco': q['chap'] = 'infecto'                                # the divider says « Oncologie », the 82 pages are infectious diseases
        if q['tome'] == 2 and q['chap'] == 'hemato' and q['case'] and q['case'] >= 640: q['chap'] = 'infectieux'  # same thing at the end of « Hématologie »
        if p == (2, 1713) and not q['opts']: continue                                                   # start of the open-ended « Dossiers »
        out.append(q)
    return out


def themes():
    T = collections.defaultdict(list); cur = None
    for l in open(os.path.join(ROOT, 'tools/themes.txt'), encoding='utf-8'):
        l = l.strip()
        if not l or l[0] == '#': continue
        if l[0] == '[': cur = l[1:-1]; continue
        n, c, rx = [x.strip() for x in l.split('|', 2)]
        parts, depth = [''], 0
        for ch in rx:                                       # split on the top-level « | » only
            depth += (ch in '([') - (ch in ')]')
            if ch == '|' and not depth: parts.append('')
            else: parts[-1] += ch
        T[cur].append((n, re.compile('|'.join(r'\b' + x if re.fullmatch('[a-z]{1,5}', x) else x for x in parts))))   # « main » is not « semaine »
    return T


def pick_themes(cands, docs):
    """docs: {key: [(normalised text, weight), ...]} -> {key: theme}. A keyword counts more when it is rare in the
    module, so « obésité » beats « régime » in a nutrition case. Without that, common words win every time."""
    found = {k: [collections.Counter() for _ in cands] for k in docs}
    df = collections.Counter()
    for k, parts in docs.items():
        for text, weight in parts:
            for c, (_, rx) in zip(found[k], cands):
                for w, n in collections.Counter(rx.findall(text)).items(): c[w] += weight * min(n, 2)
        df.update({w for c in found[k] for w in c})
    out = {}
    for k in docs:
        scores = [sum(sorted((v * math.log(1 + len(docs) / df[w]) for w, v in c.items()), reverse=True)[:3]) for c in found[k]]   # top 3: a long keyword list is no advantage
        best = max(range(len(cands)), key=lambda i: scores[i])
        out[k] = cands[best][0] if scores[best] else 'Divers'
    return out


def main():
    Q = [clean(q) for q in patch(json.load(open(os.path.join(sys.argv[1], 'raw.json'))))]
    seen = collections.Counter()
    for q in Q:
        seen[(q['tome'], q['page'])] += 1; q['id'] = f"{q['tome']}-{q['page']}-{seen[(q['tome'], q['page'])]}"
        q['key'] = tight(q['text']) + '|' + '|'.join(sorted(tight(o) for o in q['opts']))
    stats = collections.Counter()
    by = collections.defaultdict(list)
    for q in Q: by[q['key']].append(q)
    as_text = lambda q: frozenset(tight(q['opts'][ord(c) - 65]) for c in q['ans'] if ord(c) - 65 < len(q['opts']))
    to_letters = lambda q, s: ''.join(sorted(chr(65 + i) for i, o in enumerate(q['opts']) if tight(o) in s))
    for g in by.values():
        keyed = [q for q in g if q['ans']]
        for q in g:
            if q['ans'] is None and keyed:                      # same question answered elsewhere in the books
                q['ans'] = to_letters(q, as_text(keyed[0])); q['com'] = q['com'] or keyed[0]['com']; q['flags'].append('cle:' + keyed[0]['id']); stats['key borrowed'] += 1
            others = {to_letters(q, as_text(k)) for k in keyed} - {q['ans'], ''}
            if q['ans'] and others: q['flags'].append('discorde:' + '/'.join(sorted(others))); stats['conflicting keys'] += 1
    # Tome I lost the vignettes of its clinical questions: take them back from Tome II when the same question is there
    keep = {(186, 'Un homme de 70 ans'), (312, 'Un homme de 70 ans'), (313, 'Un homme de 73 ans'), (313, 'Un sujet de 58 ans'), (575, 'Mademoiselle'), (576, 'Une jeune fille'),
            (590, 'Monsieur B.'), (605, 'Pierre'), (731, 'Mademoiselle')}
    for q in Q:
        if q['tome'] != 1: continue
        if q['vign'] and not any(q['page'] == p and q['vign'].startswith(s) for p, s in keep): q['vign'] = ''; q['case'] = None
        if CONTEXT.search(q['text']) and not GENERIC.search(q['text']) and not q['vign']:
            twin = next((x for x in by[q['key']] if x['tome'] == 2 and x['vign']), None)
            if twin: q['vign'] = twin['vign']; q['case'] = 'x' + q['id']; stats['vignette recovered'] += 1
            else: q['flags'].append('sanscas'); stats['vignette missing'] += 1
    # drop exact repeats: same question twice in a module (Tome I), or a whole case printed twice in a chapter (Tome II)
    drop = set()
    where = {ch: m for m, chs in MODULES.items() for ch in chs}
    first = {}
    for q in Q:
        if q['tome'] == 1 and q['chap']:
            k = (where[(1, q['chap'])], q['key'], tight(q['vign'])[:80])
            if k in first:
                a = first[k]
                if (not a['ans'] and q['ans']) or (a['ans'] == q['ans'] and len(q['com']) > len(a['com'])): drop.add(a['id']); first[k] = q
                else: drop.add(q['id'])
            else: first[k] = q
    cases = collections.defaultdict(list)
    for q in Q:
        if q['tome'] == 2: cases[(q['chap'], q['case'])].append(q)
    sig = {}
    for (chap, c), qs in cases.items():
        s = (chap, tight(qs[0]['vign'])[:120], frozenset(q['key'] for q in qs))
        for (ch2, v2, ks) in list(sig):
            if ch2 == chap and v2 == s[1] and s[2] <= ks: drop.update(q['id'] for q in qs); stats['repeated cases'] += 1; break
        else: sig[s] = 1
    stats['repeats dropped'] = len(drop); Q = [q for q in Q if q['id'] not in drop]
    # themes: a clinical case has one theme, found on the whole case
    T = themes(); every = [(n, r) for k, v in T.items() for n, r in v]; groups = collections.defaultdict(list)
    for q in Q: groups[(q['tome'], q['chap'], q['case']) if q['tome'] == 2 else q['id']].append(q)
    out = collections.defaultdict(list); miss = collections.Counter(); tot = collections.Counter()
    docs = collections.defaultdict(dict)
    for k, g in groups.items():
        N = lambda f: norm(' '.join(f(q) for q in g))
        docs[where[(g[0]['tome'], g[0]['chap'])]][k] = [(norm(g[0]['vign']), 2), (N(lambda q: q['text']), 4), (N(lambda q: ' '.join(q['opts'])), 1), (N(lambda q: q['com']), 1)]
    for m in [m for m in docs if m not in T]: docs['*'].update(docs.pop(m))          # mock exams: every subject, scored together
    for m, d in docs.items():
        for k, t in pick_themes(T.get(m) or every, d).items():
            for q in groups[k]: q['theme'] = t; tot[m] += 1; miss[m] += t == 'Divers'
    for q in Q: out[(q['tome'], q['chap'])].append(q)
    os.makedirs(os.path.join(ROOT, 'data/src'), exist_ok=True); n = 0
    for m, chapters in MODULES.items():
        L = []
        for ch in chapters:
            L += ['', f"== {SECTION.get(ch) or ('Cas cliniques' if ch[0] == 2 else 'QCM')} · Tome {'I' * ch[0]}" if not m.startswith('concours') else '== Concours blanc · Tome II']
            case = None
            for q in out[ch]:
                c = q['case'] if q['vign'] else None
                if c != case: L += ['', f'@ cas {q["tome"]}-{c}', q['vign'], '@'] if c is not None else ['', '@ fin']
                case = c
                L += ['', f"# {q['id']} | {q['theme']} | {q['type'] or '-'}" + ''.join(' | ' + f for f in q['flags']), q['text']]
                L += [f'{chr(65 + i)}] {o}' for i, o in enumerate(q['opts'])]
                L += ['= ' + (' '.join(q['ans']) if q['ans'] else '?')]
                if q['com']: L += ['> ' + x for x in q['com'].split('\n')]
                n += 1
            if case is not None: L += ['', '@ fin']
        open(os.path.join(ROOT, f'data/src/{m}.txt'), 'w', encoding='utf-8').write('\n'.join(L).strip() + '\n')
    print(n, 'questions', dict(stats)); print('Divers %', {m: round(100 * miss[m] / tot[m]) for m in tot})


if __name__ == '__main__': main()
