'use strict';
// data/src/<module>.txt -> { sections, themes, cases, q }. Format: see data/README.md.
const HEAD = /^#\s+(\S+)\s*\|\s*(.*?)\s*\|\s*(QCM|QCS|QCG|-)\s*((?:\|.*)?)$/;

function parse(text) {
  const out = { sections: [], themes: [], cases: [], q: [] }, errors = [];
  let sec = -1, cas = -1, q = null, inCase = false;
  text.replace(/\r/g, '').split('\n').forEach((line, i) => {
    const err = m => errors.push(`ligne ${i + 1} : ${m} → ${line.slice(0, 80)}`);
    if (inCase) {
      if (line.trim() === '@') inCase = false;
      else out.cases[cas] += (out.cases[cas] ? '\n' : '') + line;
      return;
    }
    if (line.startsWith('== ')) { out.sections.push(line.slice(3).trim()); sec++; cas = -1; q = null; return; }
    if (line.startsWith('@ cas')) { out.cases.push(''); cas = out.cases.length - 1; inCase = true; q = null; return; }
    if (line.startsWith('@ fin')) { cas = -1; q = null; return; }
    if (line.startsWith('# ')) {
      const m = HEAD.exec(line);
      if (!m) return err('en-tête illisible');
      if (sec < 0) err('question avant la première section « == »');
      let t = out.themes.indexOf(m[2]);
      if (t < 0) t = out.themes.push(m[2]) - 1;
      q = { id: m[1], t, k: m[3] === '-' ? '' : m[3], s: sec, x: '', o: [], a: null };
      if (cas >= 0) q.c = cas;
      const flags = m[4].split('|').map(s => s.trim()).filter(Boolean);
      if (flags.length) q.f = flags;
      out.q.push(q);
      return;
    }
    if (!q) { if (line.trim()) err('texte hors question'); return; }
    let m;
    if (q.a === null && (m = /^([A-H])\]\s?(.*)$/.exec(line))) {
      if (m[1] !== String.fromCharCode(65 + q.o.length)) err('propositions pas dans l’ordre');
      q.o.push(m[2].trim());
    } else if (q.a === null && (m = /^=\s*(\?|[A-H](?:\s*[A-H])*)\s*$/.exec(line))) q.a = m[1] === '?' ? '' : m[1].replace(/\s/g, '');
    else if (q.a !== null && line.startsWith('>')) q.e = (q.e ? q.e + '\n' : '') + line.slice(1).trim();
    else if (!line.trim()) return;
    else if (q.a === null) { if (q.o.length) q.o[q.o.length - 1] += ' ' + line.trim(); else q.x += (q.x ? '\n' : '') + line.trim(); }
    else err('texte après la réponse (un commentaire commence par « > »)');
  });
  return { ...out, errors };
}
module.exports = { parse };
