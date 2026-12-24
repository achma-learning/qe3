#!/usr/bin/env python3
"""Turns the output of extract_colleges.py into one file the site can import: « Ajouter un pack » on the home page.

    python3 tools/pack_colleges.py prive/colleges prive/qe3-colleges.json.gz [https://address/of/the/books/]

The books belong to their publisher: the pack stays private (prive/ is git-ignored) and is never published with the site.
"""
import base64, collections, glob, gzip, json, os, re, sys

NAMES = {   # slug without the year -> name, icon
    'activite-physique-et-sportive': ('Médecine du sport', '🏃'), 'anatomie-pathologique': ('Anatomie pathologique', '🔬'), 'cardiologie': ('Cardiologie', '🫀'),
    'dermatologie': ('Dermatologie', '🧴'), 'endocrinologie': ('Endocrinologie', '🦋'), 'geriatrie': ('Gériatrie', '👵'), 'gyneco-obstetrique': ('Gynécologie-obstétrique', '🤰'),
    'hematologie': ('Hématologie', '🩸'), 'hge': ('Hépato-gastro-entérologie', '🍽️'), 'imagerie': ('Imagerie', '🩻'), 'immunopathologie': ('Immunopathologie', '🛡️'),
    'maxillo-faciale': ('Chirurgie maxillo-faciale', '🦷'), 'medecine-generale': ('Médecine générale', '🩺'), 'medecine-legale': ('Médecine légale', '⚖️'),
    'medecine-physique': ('Médecine physique et réadaptation', '🦽'), 'medecine-travail': ('Médecine du travail', '👷'), 'neurochirurgie': ('Neurochirurgie', '🧠'),
    'neurologie': ('Neurologie', '⚡'), 'nutrition': ('Nutrition', '🥗'), 'ophtalmologie': ('Ophtalmologie', '👁️'), 'orl': ('ORL', '👂'), 'parasitologie': ('Parasitologie', '🦟'),
    'pediatrie': ('Pédiatrie', '🧒'), 'rhumatologie': ('Rhumatologie', '🦴'), 'sante-publique': ('Santé publique', '📊'), 'urologie': ('Urologie', '💧')}
JUNK = re.compile(r'\s(?:[îijlIJ|]\s\d{3}|\d{3}\s[îijlIJ|])$')                    # page number glued to the last line
SINGLE = re.compile(r'QRU|QCU|QCS|\bune seule (?:réponse|proposition)|une réponse exacte|\(une réponse\)', re.I)


def contradiction(q):
    """« A : faux » in the comment while the key ticks A, or the other way round."""
    for m in re.finditer(r'(?:^|\n)([A-Z])\s?[:.,]?\s?(faux|vrai|exact|inexact)\b', q['e'], re.I):
        if (m[2].lower() in ('vrai', 'exact')) != (m[1] in q['a']):
            return True
    return False


def question(q, flags):
    """-> kind, options, key, comment. A question that can't be ticked becomes an open one: answer hidden, then shown."""
    o, a, e = q['o'], q['a'] or '', q['e'] or ''
    if len(o) > 1 and (not a or ord(max(a)) - 64 <= len(o)):
        if a and contradiction(dict(a=a, e=e)):
            flags.append('contredit')
        return ('QCS' if len(a) < 2 and SINGLE.search(q['kind'] + ' ' + q['x']) else 'QCM'), o, a, e
    if a:
        flags.append('options')
        e = f"Clé du livre : {' '.join(a)}.\n{e}".strip()
        q['x'] += ''.join(f'\n{chr(65 + i)}. {t}' for i, t in enumerate(o))
    return 'QROC', [], '', re.sub(r'^R[ée]ponses?(?: attendues?| exactes?)?\s*:\s*', '', e)


def main(src, out, books=''):
    pack = dict(qe3pack=1, id='colleges', name='Collèges des enseignants', modules=[], data={}, img={},
                note='Questions des référentiels des Collèges (Elsevier Masson). Usage personnel : ne pas publier.')
    n = collections.Counter()
    for f in sorted(glob.glob(os.path.join(src, '*.json'))):
        d = json.load(open(f))
        slug, year = d['slug'], str(d['year'])
        name, icon = NAMES[re.sub(r'-\d{4}$', '', slug)]
        themes, cases, cpics, qs, count = {}, [], {}, [], collections.Counter()
        secs, urls = [], []
        for s in d['secs']:
            fno = re.match(r'\d*', s['file'].split('/')[-1])[0] or str(len(secs))
            secs.append(s['name'].replace('isoléés', 'isolées'))
            urls.append(books and books + s['file'])
            for gi, g in enumerate(s['groups'], 1):
                case = None
                if g['head'] and (g['intro'] or g['pics']):      # without a heading it is only the title of the chapter
                    case = len(cases)
                    cases.append(g['intro'])
                    if g['pics']:
                        cpics[case] = g['pics']
                elif g['head'] and len(g['qs']) > 1 and 'chapitre' not in g['head']:
                    case = len(cases)
                    cases.append('')
                seen = collections.Counter()
                for q in g['qs']:
                    if not q['x'] and not q['pics'] and not q['o']:
                        continue
                    seen[q['n']] += 1
                    fl = []
                    q['x'], q['o'] = JUNK.sub('', q['x']), [JUNK.sub('', t) for t in q['o']]
                    k, o, a, e = question(q, fl)
                    if k == 'QROC' and not e:
                        fl.append('sanscle')
                    r = dict(id=f"{slug}_{fno}_{gi}_{q['n']}" + 'abc'[seen[q['n']] - 1] * (seen[q['n']] > 1), t=themes.setdefault(q['theme'], len(themes)), s=len(secs) - 1, k=k, x=q['x'], o=o, a=a, p=q['p'])
                    count[q['theme']] += 1
                    for key, v in (('e', e), ('f', fl), ('i', q['pics']), ('c', case), ('r', q['rank']), ('g', 0 if q['sure'] else 1)):
                        if v or key == 'c' and v is not None:
                            r[key] = v
                    qs.append(r)
        assert len({q['id'] for q in qs}) == len(qs), slug
        pack['modules'].append(dict(group='Collèges des enseignants', slug=slug, name=name, icon=icon, n=len(qs), keyed=sum(bool(q['a']) for q in qs), cases=len({q['c'] for q in qs if 'c' in q}), single=sum(bool(q['a']) and 'c' not in q and 'f' not in q for q in qs),
                                    themes=[[t, count[t]] for t in themes], source=f"Collège, {d['title']}, {year}"))
        pack['data'][slug] = dict(sections=secs, urls=urls, themes=list(themes), cases=cases, cpics=cpics, q=qs)
        n['questions'] += len(qs); n['clés'] += sum(bool(q['a']) for q in qs); n['ouvertes'] += sum(q['k'] == 'QROC' for q in qs); n['cas'] += pack['modules'][-1]['cases']; n['commentées'] += sum('e' in q for q in qs)
        for q in qs:
            for x in q.get('f', []):
                n['! ' + x] += 1
        for k in {k for q in qs for k in q.get('i', [])} | {k for v in cpics.values() for k in v}:
            pack['img'][k] = base64.b64encode(open(os.path.join(src, 'img', k + '.jpg'), 'rb').read()).decode()
    n['figures'] = len(pack['img'])
    raw = json.dumps(pack, ensure_ascii=False, separators=(',', ':')).encode()
    with gzip.GzipFile(out, 'wb', mtime=0) as z:
        z.write(raw)
    print(f"{out} : {os.path.getsize(out) / 1e6:.1f} Mo ({len(raw) / 1e6:.1f} Mo décompressé)", dict(n))


if __name__ == '__main__':
    main(*sys.argv[1:4])
