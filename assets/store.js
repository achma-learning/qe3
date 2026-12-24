'use strict';
/* Shared base: saved progress, question loading, small helpers. Loaded first. */
window.QE3 = (() => {
  const KEY = 'qe3:v1', IDX = window.QE3_INDEX;
  // ans: id -> [module, letters, result, time] · result: 2 right, 1 incomplete, 0 wrong, -1 no key in the book
  const blank = () => ({ ans: {}, fav: {}, days: {}, last: {}, set: {}, plan: { start: '', done: {} }, exam: null });
  const X = { IDX, S: blank(), mods: new Map(IDX.modules.map(m => [m.slug, m])), loaded: {} };

  X.read = () => { try { X.S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { X.S = blank(); } };
  let warned = false;
  X.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(X.S)); }
    catch (e) { if (!warned) { warned = true; X.toast('Progression non enregistrée : le stockage du navigateur est plein ou bloqué.'); } }
  };
  addEventListener('storage', e => { if (e.key === KEY) X.read(); });   // another tab answered
  X.read();

  // ---- questions: one script per module, fetched when needed (works from file:// too)
  const waiting = {};
  X.data = (slug, d) => {
    d.q.forEach((q, n) => { q.n = n; q.m = slug; q.theme = d.themes[q.t]; q.sec = d.sections[q.s]; q.f = q.f || []; if (q.c != null) { q.vig = d.cases[q.c]; q.cid = slug + ':' + q.c; } });
    X.loaded[slug] = d;
  };
  X.load = slug => waiting[slug] || (waiting[slug] = new Promise((ok, no) => {
    if (!X.mods.has(slug)) return no(new Error('module inconnu'));
    const s = document.createElement('script');
    s.src = `data/baked/${slug}.js`;
    s.onload = () => ok(X.loaded[slug]);
    s.onerror = () => { delete waiting[slug]; s.remove(); no(new Error(`« ${X.mods.get(slug).name} » n'a pas pu être chargé.`)); };
    document.head.append(s);
  }));
  X.loadAll = async (slugs, tick) => { let n = 0; await Promise.all(slugs.map(s => X.load(s).then(() => tick && tick(++n, slugs.length)))); };

  // ---- answers
  X.grade = (q, l) => !q.a ? -1 : l === q.a ? 2 : l && [...l].every(c => q.a.includes(c)) ? 1 : 0;
  X.day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  X.record = (q, letters) => {
    const r = X.grade(q, letters), d = X.S.days[X.day()] || (X.S.days[X.day()] = [0, 0]);
    X.S.ans[q.id] = [q.m, letters, r, Date.now()]; d[0]++; if (r === 2) d[1]++;
    return r;
  };
  X.tally = (filter = () => true) => {
    const t = { n: 0, ok: 0, part: 0, bad: 0, none: 0 };
    for (const [id, a] of Object.entries(X.S.ans)) if (filter(a, id)) { t.n++; t[{ 2: 'ok', 1: 'part', 0: 'bad', '-1': 'none' }[a[2]]]++; }
    t.scored = t.n - t.none; t.pct = t.scored ? Math.round(100 * t.ok / t.scored) : null;
    return t;
  };
  X.streak = () => { let n = 0, t = Date.now(); if (!X.S.days[X.day(t)]) t -= 864e5; while (X.S.days[X.day(t)]) { n++; t -= 864e5; } return n; };

  // ---- helpers
  X.$ = (s, r = document) => r.querySelector(s);
  X.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  X.norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[’`]/g, "'");
  X.num = n => n.toLocaleString('fr-FR');
  X.pl = (n, one, many = one + 's') => `${X.num(n)} ${n > 1 ? many : one}`;
  X.shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  X.seeded = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  // a clinical case stays in one piece: [[q, q, q], [q], …]
  X.units = qs => { const out = []; let cid = null; for (const q of qs) { if (q.cid && q.cid === cid) out[out.length - 1].push(q); else out.push([q]); cid = q.cid || null; } return out; };
  X.meter = (v, max, cls = '') => `<span class="meter ${cls}" role="img" aria-label="${max ? Math.round(100 * v / max) : 0} %"><i style="width:${max ? 100 * v / max : 0}%"></i></span>`;
  let timer;
  X.toast = msg => { const t = X.$('#toast'); clearTimeout(timer); if (!msg) return void (t.className = ''); t.textContent = msg; t.className = 'on'; clearTimeout(timer); timer = setTimeout(() => (t.className = ''), 3200); };
  X.dialog = html => { const d = X.$('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); return d; };
  X.copy = async text => {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  };
  X.act = {};      // data-act="name" → function(element)
  return X;
})();
