#!/usr/bin/env node
'use strict';
// Bakes data/src/*.txt into data/baked/*.js (plain scripts, so the site also opens from file://).
//   node tools/build-data.js          write
//   node tools/build-data.js --check  only validate; exits 1 on a real error
const fs = require('fs'), path = require('path');
const { parse } = require('./parse');
const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data'), OUT = path.join(DATA, 'baked');
const check = process.argv.includes('--check');
const read = p => fs.readFileSync(p, 'utf8');
const errors = [], warnings = [], ids = new Map();

// themes.txt gives each theme its programme codes
const codes = {};
for (const l of read(path.join(__dirname, 'themes.txt')).split('\n')) {
  const p = l.split('|');
  if (p.length < 3 || l[0] === '#') continue;
  const n = p[0].trim(); codes[n] = [...new Set([...(codes[n] || []), ...p[1].trim().split(/\s+/).filter(Boolean)])];
}

const modules = JSON.parse(read(path.join(DATA, 'modules.json'))), baked = {}, byCode = {};
const total = { q: 0, keyed: 0, cases: 0 };
for (const m of modules) {
  const file = path.join(DATA, 'src', m.slug + '.txt');
  if (!fs.existsSync(file)) { errors.push(`${m.slug} : data/src/${m.slug}.txt introuvable`); continue; }
  const d = parse(read(file));
  d.errors.forEach(e => errors.push(`${m.slug}.txt, ${e}`));
  for (const q of d.q) {
    const where = `${m.slug}.txt, question ${q.id}`;
    if (ids.has(q.id)) errors.push(`${where} : identifiant déjà utilisé dans ${ids.get(q.id)}`); else ids.set(q.id, m.slug);
    if (!q.x) errors.push(`${where} : énoncé vide`);
    if (q.a === null) { errors.push(`${where} : ligne « = » manquante`); q.a = ''; }
    if (q.o.length < 2) errors.push(`${where} : ${q.o.length} proposition(s)`);
    else if (q.o.length !== 5) warnings.push(`${where} : ${q.o.length} propositions`);
    for (const c of q.a) if (c.charCodeAt(0) - 65 >= q.o.length) errors.push(`${where} : réponse ${c} sans proposition ${c}`);
    if (q.k === 'QCS' && q.a.length > 1) q.k = 'QCM';   // printed « complément simple » but the key has several letters
  }
  delete d.errors;
  baked[m.slug] = d;
  const keyed = d.q.filter(q => q.a).length;
  Object.assign(m, { n: d.q.length, keyed, cases: d.cases.length, themes: d.themes.map((name, i) => [name, d.q.filter(q => q.t === i).length]) });
  total.q += m.n; total.keyed += keyed; total.cases += m.cases;
  m.themes.forEach(([name], i) => (codes[name] || []).forEach(c => (byCode[c] = byCode[c] || []).push([m.slug, i])));
}

const programme = []; let sec;
for (const l of read(path.join(DATA, 'programme.txt')).split('\n')) {
  let m;
  if (l[0] === '#' || !l.trim()) continue;
  if ((m = /^\[(\w+)\]\s*(.*)$/.exec(l))) programme.push(sec = { code: m[1], name: m[2], items: [] });
  else if ((m = /^(\d+)\s*\|\s*(.*)$/.exec(l))) { const c = sec.code + m[1]; sec.items.push([c, m[2], byCode[c] || []]); }
}
const known = new Set(programme.flatMap(s => s.items.map(i => i[0])));
for (const [n, cs] of Object.entries(codes)) for (const c of cs) if (!known.has(c)) errors.push(`themes.txt, « ${n} » : code ${c} absent du programme`);

warnings.forEach(w => console.log('⚠ ' + w));
errors.forEach(e => console.error('✗ ' + e));
console.log(`${total.q} questions, ${total.keyed} avec corrigé, ${total.cases} cas cliniques, ${modules.length} modules, ${errors.length} erreur(s), ${warnings.length} avertissement(s)`);
if (check) process.exit(errors.length ? 1 : 0);

fs.mkdirSync(OUT, { recursive: true });
const write = (f, s) => { const p = path.join(OUT, f); if (!fs.existsSync(p) || read(p) !== s) { fs.writeFileSync(p, s); console.log('écrit ' + path.relative(ROOT, p)); } };
for (const [slug, d] of Object.entries(baked)) write(slug + '.js', `QE3.data(${JSON.stringify(slug)},${JSON.stringify(d)});\n`);
const plan = JSON.parse(read(path.join(DATA, 'plan.json')));
write('index.js', `window.QE3_INDEX=${JSON.stringify({ total, modules, programme, plan })};\n`);
