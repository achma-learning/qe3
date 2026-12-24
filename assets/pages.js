'use strict';
/* Every page except the question card itself. One function per route: (arg, query, stillHere). */
(X => {
  const { $, esc, act, V, IDX } = X;
  const P = X.pages = {};
  const main = html => { $('#main').innerHTML = `<div class="page">${html}</div>`; };
  const doneIn = slug => X.tally(a => a[0] === slug);
  const link = (href, text, cls = 'btn') => `<a class="${cls}" href="${esc(href)}">${text}</a>`;
  const MODS = IDX.modules, CLINIC = MODS.filter(m => !m.slug.startsWith('concours'));   // the site's own modules: packs arrive later
  const packed = () => MODS.filter(m => m.pack);

  const card = m => {
    const d = doneIn(m.slug);
    return `<a class="mod" href="#/m/${m.slug}"><span class="ico" aria-hidden="true">${esc(m.icon)}</span><h3>${esc(m.short || m.name)}</h3>
      <p>${X.pl(m.n, 'question')}${m.cases ? ` · ${X.num(m.cases)} cas` : ''}</p>${X.meter(d.n, m.n)}<small>${d.n ? `${X.num(d.n)} faites${d.pct !== null ? ` · ${d.pct} % justes` : ''}` : 'à commencer'}</small></a>`;
  };

  // ============ home
  P.accueil = () => {
    const t = X.tally(), S = X.S;
    const recent = Object.values(S.ans).sort((a, b) => b[3] - a[3])[0];
    const own = MODS.filter(m => !m.pack), groups = [...new Set(own.map(m => m.group))];
    main(`<section class="hero"><h1>${X.num(IDX.total.q)} QCM et cas cliniques</h1>
      <p>Pour s’entraîner à la clinique, préparer le résidanat ou garder la main en médecine générale.</p>
      <form class="search" data-submit="search"><input type="search" name="q" placeholder="Chercher : angor, purpura, nourrisson…" aria-label="Chercher dans toutes les questions"><button class="btn main">Chercher</button></form>
      <div class="starts">
        <a href="#/serie/cas"><b>🩺 Un cas clinique</b><span>Au hasard parmi ${X.num(IDX.total.cases)} dossiers, question par question.</span></a>
        <a href="#/serie/jour"><b>📅 10 questions du jour</b><span>Trois spécialités tirées au sort. ${S.days[X.day()] ? `${S.days[X.day()][0]} réponses aujourd’hui.` : 'Cinq minutes suffisent.'}</span></a>
        <a href="#/examen"><b>⏱️ Examen blanc</b><span>Chronométré, noté sur 20, corrigé à la fin.</span></a>
        <a href="#/colleges"><b>🎓 Collèges</b><span>Les questions des référentiels français, sur leur propre page.</span></a>
      </div></section>
      ${t.n ? `<div class="tiles">
        <div><b>${X.num(t.n)}</b><span>répondues</span></div><div><b>${t.pct === null ? '–' : t.pct + ' %'}</b><span>de réussite</span></div>
        <div><b class="c-ok">✓ ${X.num(t.ok)}</b><span>justes</span></div><div><b class="c-part">◐ ${X.num(t.part)}</b><span>incomplètes</span></div><div><b class="c-bad">✗ ${X.num(t.bad)}</b><span>fausses</span></div>
        <div><b>${X.streak()}</b><span>${X.streak() > 1 ? 'jours de suite' : 'jour de suite'}</span></div></div>
        <div class="row">${recent && X.mods.has(recent[0]) ? link('#/m/' + recent[0], `Reprendre : ${esc(X.mods.get(recent[0]).name)}`, 'btn main') : ''}${t.bad + t.part ? link('#/serie/erreurs', `Revoir mes erreurs (${X.num(t.bad + t.part)})`) : ''}${Object.keys(S.fav).length ? link('#/serie/favoris', `Mes favoris (${Object.keys(S.fav).length})`) : ''}${link('#/progres', 'Mes points faibles')}</div>` : ''}
      <p class="warn"><b>Questions d’époque.</b> Elles datent surtout des années 1980-1990. Le raisonnement clinique reste utile, mais beaucoup de traitements ont changé : ne soigne personne avec ces corrigés. Sur chaque question, « Demander à une IA » copie un prompt qui fait vérifier la réponse.</p>
      ${groups.map(g => `<h2>${esc(g)}</h2><div class="mods">${own.filter(m => m.group === g).map(card).join('')}</div>`).join('')}
      <footer>Contenu : <i>Résidanat en poche</i>, tomes I et II (Nadji 85). Progression enregistrée dans ce navigateur, sans compte. <button class="link" data-act="offline">Tout télécharger pour le hors-ligne</button></footer>`);
  };
  act.search = f => { const q = new FormData(f).get('q').trim(); if (q) location.hash = X.href('recherche', { q }); };
  act.offline = async b => { b.disabled = true; try { await X.loadAll(MODS.filter(m => !m.pack).map(m => m.slug), (n, all) => (b.textContent = `Téléchargement ${n} / ${all}`)); b.textContent = 'Prêt : le site marche sans connexion'; } catch (e) { b.disabled = false; b.textContent = 'Échec, réessayer'; } };

  // ============ Collèges: a page of its own, its questions come in an encrypted file (see README)
  const SAFE = 'data/colleges.pack';
  P.colleges = (_, { cle = '' } = {}) => {   // #/colleges?cle=… : a personal link, nothing to type. The part after # never leaves the browser.
    const p = X.packs[0];
    if (cle) history.replaceState(null, '', '#/colleges');   // so the key isn't in a screenshot or a copied address
    if (!p) {
      const local = location.protocol === 'file:';
      main(`<h1>🎓 Collèges</h1><p>6 807 questions tirées de 26 référentiels des Collèges des enseignants (2018 à 2024), avec leurs corrigés, 523 dossiers et 384 figures.</p>
        <p>Ces livres sont sous droits, donc cette page s’ouvre avec un lien personnel ou un mot de passe. Une seule fois par appareil : ensuite, elle marche aussi hors ligne.</p>
        <form class="form" data-submit="unlock">${local ? '<label>Fichier <code>data/colleges.pack</code> du dossier<input type="file" name="file" required></label>' : ''}
          <label>Mot de passe<input type="password" name="key" required autocomplete="current-password" autocapitalize="off" spellcheck="false"></label><button class="btn main">Ouvrir</button></form>
        <p id="lock" role="status"></p><p><small>${local ? '' : 'Téléchargement de 11 Mo. '}Rien n’est envoyé : tout se passe dans ce navigateur.</small></p>`);
      if (cle) { const f = $('[data-submit=unlock]'); $('[name=key]').value = cle; if (!local) act.unlock(f); }
      return;
    }
    const ms = packed(), n = ms.reduce((s, m) => s + m.n, 0), d = X.tally(a => X.mods.has(a[0]) && X.mods.get(a[0]).pack);
    main(`<section class="hero"><h1>🎓 ${esc(p.name)}</h1><p>${X.pl(n, 'question')} de ${ms.length} livres, avec leurs corrigés.</p>
      <div class="starts">
        <a href="#/serie/cas?g=1"><b>🩺 Un dossier</b><span>Au hasard parmi ${X.num(ms.reduce((s, m) => s + m.cases, 0))}, question par question.</span></a>
        <a href="#/serie/jour?g=1"><b>📅 10 questions du jour</b><span>Trois livres tirés au sort.</span></a>
        <a href="#/examen?m=*"><b>⏱️ Examen blanc</b><span>Chronométré, sur tous les livres ou un seul.</span></a>
      </div></section>
      ${d.n ? `<div class="line">${X.meter(d.n, n)}<span>${X.num(d.n)} faites${d.pct !== null ? ` · ${d.pct} % justes` : ''}</span></div>` : ''}
      <h2>Choisir un livre</h2><div class="mods">${ms.map(card).join('')}</div>
      <footer>Textes extraits automatiquement des référentiels des Collèges : en cas de doute, le livre fait foi. Le signe ≈ marque un chapitre deviné. <button class="link" data-act="packDrop" data-id="${esc(p.id)}">Retirer de cet appareil</button></footer>`);
  };
  act.unlock = async f => {
    const say = t => { const l = $('#lock'); if (l) l.textContent = t; }, o = new FormData(f), b = $('button', f); b.disabled = true;
    try {
      let file = o.get('file');
      if (!file) { say('Téléchargement…'); const r = await fetch(SAFE); if (!r.ok) throw new Error('net'); file = await r.blob(); }
      say('Ouverture…'); await X.addPack(file, o.get('key').trim());
      location.reload();   // the address is kept: a link to a book opens that book
    } catch (e) {
      b.disabled = false;
      say(e.message === 'password' ? 'Mot de passe incorrect.' : e.message === 'crypto' ? 'Ce navigateur ne sait pas ouvrir ce fichier ici. Utilise l’adresse https du site.' : e.message === 'net' || e.name === 'TypeError' ? 'Téléchargement impossible. Vérifie ta connexion.'
        : e.name === 'QuotaExceededError' ? 'Il n’y a plus assez de place dans ce navigateur.' : e.name === 'InvalidStateError' || e.name === 'SecurityError' ? 'Ce navigateur bloque le stockage (navigation privée ?).' : 'Ce n’est pas le bon fichier.');
    }
  };
  act.packDrop = b => X.dialog(`<h2>Retirer les Collèges de cet appareil ?</h2><p>Tes réponses sont gardées. Pour retrouver les questions, il faudra le mot de passe.</p><div class="row"><button class="btn danger" data-act="packDropYes" data-id="${esc(b.dataset.id)}">Retirer</button><button class="btn main" data-act="close">Garder</button></div>`);
  act.packDropYes = async b => { await X.dropPack(b.dataset.id); location.reload(); };

  // ============ one module, with filters kept in the address
  const STATUS = [['', 'Toutes'], ['todo', 'À faire'], ['bad', 'Fausses ou incomplètes'], ['fav', 'Favoris'], ['cas', 'Cas cliniques'], ['nokey', 'Sans corrigé']], MORE = [['pic', 'Avec figure'], ['open', 'Questions ouvertes']];
  const keep = { todo: q => !X.S.ans[q.id], bad: q => [0, 1].includes((X.S.ans[q.id] || [])[2]), fav: q => X.S.fav[q.id], cas: q => q.cid, nokey: q => !q.a && q.k !== 'QROC', pic: q => q.i || q.vpics, open: q => q.k === 'QROC' };
  P.m = async (slug, { t = '', f = '', q = '' }, here) => {
    const m = X.mods.get(slug); if (!m) return /-20\d\d$/.test(slug) ? P.colleges() : P.accueil();
    const d = await X.load(slug); if (!here()) return;
    let list = d.q.filter(x => t === '' || x.t === +t);
    if (f === 'todo' || f === 'bad') { const ids = new Set(list.filter(keep[f]).map(x => x.cid || x.id)); list = list.filter(x => ids.has(x.cid || x.id)); }   // whole cases
    else if (keep[f]) list = list.filter(keep[f]);
    const filters = `<label>Thème<select id="f-theme" data-change="filter"><option value="">Tous (${m.n})</option>${m.themes.map(([n, c], i) => [n, c, i]).sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([n, c, i]) => `<option value="${i}"${t !== '' && i === +t ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select></label>
      <label>Afficher<select id="f-status" data-change="filter">${(m.pack ? [...STATUS, ...MORE] : STATUS).map(([v, n]) => `<option value="${v}"${v === f ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    if (!list.length) return main(`<h1>${esc(m.name)}</h1><p>Aucune question avec ces filtres.</p><div class="row">${link('#/m/' + slug, 'Voir toutes les questions', 'btn main')}</div>`);
    V.open({ list, id: q || (t === '' && !f ? X.S.last[slug] : ''), title: m.name, sub: `${X.pl(list.length, 'question')}`, filters,
      onMove: x => { X.S.last[slug] = x.id; X.save(); history.replaceState(null, '', X.href('m/' + slug, { t, f, q: x.id })); }, again: m.pack ? ['Autre livre', '#/colleges'] : ['Autre module', '#/'] });
    X.slug = slug;
  };
  act.filter = () => { location.hash = X.href('m/' + X.slug, { t: $('#f-theme').value, f: $('#f-status').value }); };

  // ============ series made of questions from several modules
  const byIds = async (ids, here) => {   // ids: [[slug, id]]
    ids = ids.filter(([s]) => X.mods.has(s));
    await X.loadAll([...new Set(ids.map(i => i[0]))]); if (!here()) return null;
    const maps = {}; return ids.map(([s, id]) => (maps[s] = maps[s] || new Map(X.loaded[s].q.map(q => [q.id, q]))).get(id)).filter(Boolean);
  };
  const empty = (title, text) => main(`<h1>${title}</h1><p>${text}</p><div class="row">${link('#/', 'Choisir un module', 'btn main')}</div>`);
  const order = (a, b) => MODS.findIndex(m => m.slug === a.m) - MODS.findIndex(m => m.slug === b.m) || a.n - b.n;
  P.serie = async (kind, { m = '', c = '', n = '', g = '' }, here) => {
    let list, title, sub = '', again = null;
    if (g && !X.packs.length) return P.colleges();
    const from = g ? packed() : CLINIC;
    if (kind === 'cas') {
      const pool = from.filter(x => x.cases && (!m || x.slug === m));
      let r = Math.random() * pool.reduce((s, x) => s + x.cases, 0), mod = pool[0];
      for (const x of pool) { mod = x; if ((r -= x.cases) < 0) break; }
      if (!mod) return P.accueil();
      const d = await X.load(mod.slug); if (!here()) return;
      const cases = X.units(d.q).filter(u => u[0].cid && u.some(q => q.a || q.k === 'QROC')), fresh = cases.filter(u => u.some(q => !X.S.ans[q.id]));
      list = X.shuffle(fresh.length ? fresh : cases)[0];
      title = 'Cas clinique'; sub = `${mod.icon} ${esc(mod.name)}`; again = ['Un autre cas', X.href('serie/cas', { m, g, n: Date.now() })];
    } else if (kind === 'jour') {
      const rnd = X.seeded(X.day()), three = X.shuffle(from.filter(x => !('single' in x) || x.single > 9), rnd).slice(0, 3); list = [];
      await X.loadAll(three.map(x => x.slug)); if (!here()) return;
      three.forEach((x, i) => { const max = [4, 7, 10][i]; for (const u of X.shuffle(X.units(X.loaded[x.slug].q), rnd)) { if (list.length >= max) break; if (u.length <= max - list.length && u.every(q => q.a && !q.f.length)) list.push(...u); } });
      title = 'Questions du jour'; sub = three.map(x => esc(x.name)).join(', '); again = ['Un cas clinique', X.href('serie/cas', { g })];
    } else if (kind === 'erreurs') {
      list = await byIds(Object.entries(X.S.ans).filter(([, a]) => (a[2] === 0 || a[2] === 1) && (!m || a[0] === m)).sort((a, b) => a[1][3] - b[1][3]).map(([id, a]) => [a[0], id]), here);
      if (!list) return; list.sort(order); title = 'Mes erreurs'; sub = 'Appuie sur « Refaire » pour rejouer une question.';
      if (!list.length) return empty(title, 'Aucune erreur enregistrée. Réponds à quelques questions, elles arriveront ici.');
    } else if (kind === 'favoris') {
      list = await byIds(Object.entries(X.S.fav).map(([id, s]) => [s, id]), here); if (!list) return; list.sort(order); title = 'Mes favoris';
      if (!list.length) return empty(title, 'Aucun favori. L’étoile en haut d’une question (touche F) l’ajoute ici.');
    } else if (kind === 'item') {
      const sec = IDX.programme.find(s => s.items.some(i => i[0] === c)), item = sec && sec.items.find(i => i[0] === c);
      if (!item) return P.programme();
      await X.loadAll([...new Set(item[2].map(x => x[0]))]); if (!here()) return;
      list = item[2].flatMap(([s, t]) => X.loaded[s].q.filter(q => q.t === t)); title = item[1]; sub = `Programme · ${esc(sec.name)}`; again = ['Retour au programme', '#/programme'];
      if (!list.length) return empty(esc(title), 'Aucune question sur cet item.');
    } else return P.accueil();
    V.open({ list, title, sub, again, multi: new Set(list.map(q => q.m)).size > 1 });
  };

  // ============ search
  P.recherche = async (_, { q = '' }, here) => {
    const form = `<h1>Chercher dans les questions</h1><form class="search" data-submit="search"><input type="search" name="q" value="${esc(q)}" placeholder="angor, purpura, nourrisson…" aria-label="Mots à chercher"><button class="btn main">Chercher</button></form>`;
    main(form + (q ? '<p id="found" class="loading">Chargement des questions…</p>' : '<p>Tape un ou plusieurs mots. La recherche ignore les accents et regarde l’énoncé, le cas et les propositions.</p>'));
    if (!q) return $('.search input').focus();
    const words = X.norm(q).split(/\s+/).filter(Boolean);
    await X.loadAll(MODS.map(m => m.slug), (n, all) => { if (here() && $('#found')) $('#found').textContent = `Chargement des questions… ${n} / ${all}`; });
    if (!here()) return;
    const res = [];
    for (const m of MODS) for (const x of X.loaded[m.slug].q) {
      x.idx = x.idx || X.norm(`${x.x} ${x.o.join(' ')} ${x.theme} ${x.vig || ''}`);
      if (words.every(w => x.idx.includes(w))) res.push(x);
    }
    const count = {}; res.forEach(x => (count[x.m] = (count[x.m] || 0) + 1));
    const hl = s => { const n = X.norm(s); if (n.length !== s.length) return esc(s); let out = '', i = 0; while (i < s.length) { const w = words.find(w => n.startsWith(w, i)); if (w) { out += `<mark>${esc(s.slice(i, i + w.length))}</mark>`; i += w.length; } else out += esc(s[i++]); } return out; };
    main(form + `<p id="found">${res.length ? X.pl(res.length, 'question') : 'Aucune question trouvée. Essaie un mot plus court.'}${res.length > 80 ? ', les 80 premières sont affichées. Ajoute un mot pour préciser.' : ''}</p>
      <p class="chips">${Object.entries(count).map(([s, n]) => `<span>${esc(X.mods.get(s).name)} ${n}</span>`).join('')}</p>
      <ul class="hits">${res.slice(0, 80).map(x => `<li><a href="${X.href('m/' + x.m, { q: x.id })}"><small>${esc(X.mods.get(x.m).name)} · ${esc(x.theme)}</small><span>${hl(x.x)}</span>${x.vig ? `<i>${hl(x.vig.slice(0, 150))}…</i>` : ''}</a></li>`).join('')}</ul>`);
  };

  // ============ timed exam
  const note = (n, max) => (max ? (20 * n / max).toFixed(1).replace('.', ',') : '–');
  const exam = {
    list: () => byIds(X.S.exam.ids, () => true),
    left: () => X.S.exam.end - Date.now()
  };
  P.examen = async (arg, { m: want = '' }, here) => {
    const E = X.S.exam;
    if (E && !E.over && arg !== 'nouveau') {
      const list = await exam.list(); if (!here()) return;
      V.open({ list, exam: true, id: E.at, title: E.title, sub: `${X.pl(list.length, 'question')} · corrigé à la fin`, multi: new Set(list.map(q => q.m)).size > 1, onMove: q => { E.at = q.id; X.save(); } });
      V.tick = () => {
        const c = $('#clock'), s = Math.max(0, Math.round(exam.left() / 1000)); if (!c) return;
        c.textContent = `⏱ ${Math.floor(s / 3600) ? Math.floor(s / 3600) + ' h ' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
        c.className = s < 300 ? 'late' : ''; if (!s) grade(list);
      };
      V.tick(); const iv = setInterval(V.tick, 1000); X.stop = () => clearInterval(iv);
      exam.now = list; return;
    }
    if (E && E.over && arg !== 'nouveau') return result(await exam.list(), here);
    const time = n => (n < 60 ? `${Math.round(n)} min` : `${Math.floor(n / 60)} h ${String(Math.round(n % 60)).padStart(2, '0')}`);
    const blancs = MODS.filter(m => m.slug.startsWith('concours'));
    main(`<h1>Examen blanc</h1><p>Pas de corrigé pendant l’épreuve. La note sur 20 et la correction arrivent à la fin. Si tu fermes la page, l’examen reprend où tu l’as laissé, mais le temps continue.</p>
      <h2>Composer un examen</h2><form class="form" data-submit="start">
        <label>Matière<select name="m"><option value="">Toutes les matières</option>${CLINIC.map(m => `<option value="${m.slug}">${esc(m.name)}</option>`).join('')}${X.packs.length ? `<optgroup label="Collèges"><option value="*"${want === '*' ? ' selected' : ''}>Tous les Collèges</option>${packed().map(m => `<option value="${m.slug}">${esc(m.short)}</option>`).join('')}</optgroup>` : ''}</select></label>
        <label>Questions<select name="n"><option>20</option><option selected>40</option><option>100</option></select></label>
        <label>Temps<select name="t"><option value="60">1 min par question</option><option value="108" selected>1 min 48 (résidanat : 100 en 3 h)</option><option value="180">3 min par question</option></select></label>
        <button class="btn main">Commencer</button></form>
      <h2>Concours blancs du livre</h2><div class="mods">${blancs.map(m => `<div class="mod"><h3>${m.icon} ${esc(m.name)}</h3><p>${X.pl(m.keyed, 'question corrigée', 'questions corrigées')}${m.keyed < m.n / 2 ? ` sur ${m.n}` : ''}</p>${m.keyed > 20 ? `<button class="btn" data-act="start" data-m="${m.slug}">Commencer (${time(m.keyed * 1.8)})</button>` : link('#/m/' + m.slug, 'Lire sans note')}</div>`).join('')}</div>`);
  };
  act.start = async f => {
    const o = f.dataset.m ? { m: f.dataset.m, n: 999, t: 108 } : Object.fromEntries(new FormData(f)), n = +o.n;
    let slugs = (o.m === '*' ? packed() : o.m ? [X.mods.get(o.m)] : CLINIC).map(m => m.slug), list = [];
    X.toast('Préparation de l’examen…');
    try { await X.loadAll(slugs); X.toast(''); } catch (e) { return X.toast(e.message); }
    let units = slugs.flatMap(s => X.units(X.loaded[s].q.filter(q => q.a && !q.f.includes('annulee') && !q.f.includes('sanscas'))));
    if (!f.dataset.m) units = X.shuffle(units);
    for (const u of units) if (u.length <= n - list.length) { list.push(...u); if (list.length === n) break; }
    if (!f.dataset.m) list.sort(order);
    X.S.exam = { title: X.mods.has(o.m) ? X.mods.get(o.m).name : o.m ? 'Examen blanc, Collèges' : 'Examen blanc', ids: list.map(q => [q.m, q.id]), ans: {}, start: Date.now(), end: Date.now() + list.length * o.t * 1000, at: '' };
    X.save(); if (location.hash === '#/examen') X.reload(); else location.hash = '#/examen';
  };
  act.finish = () => {
    const left = exam.now.filter(q => !X.S.exam.ans[q.id]).length;
    X.dialog(`<h2>Terminer l’examen ?</h2><p>${left ? `${X.pl(left, 'question sans réponse', 'questions sans réponse')}.` : 'Tu as répondu à tout.'}</p><div class="row"><button class="btn main" data-act="grade">Terminer et corriger</button><button class="btn" data-act="close">Continuer</button></div>`);
  };
  act.grade = () => { $('#dlg').close(); grade(exam.now); };
  function grade(list) {
    const E = X.S.exam; if (E.over) return;
    E.over = Date.now(); X.stop && X.stop();
    list.forEach(q => { if (E.ans[q.id]) X.record(q, E.ans[q.id]); });   // a blank is not a mistake in the statistics
     X.save(); result(list, () => true); scrollTo(0, 0);
  }
  // tolerant mark, per question: 0 wrong tick or miss = 1, 1 = 0.5, 2 = 0.2, more = 0
  const partial = (q, l) => { let d = 0; for (let i = 0; i < q.o.length; i++) { const c = String.fromCharCode(65 + i); if (q.a.includes(c) !== l.includes(c)) d++; } return l ? [1, .5, .2][d] || 0 : 0; };
  function result(list, here) {
    if (!here()) return;
    const E = X.S.exam, of = q => E.ans[q.id] || '', r = list.map(q => (of(q) ? X.grade(q, of(q)) : 'x')), ok = r.filter(x => x === 2).length, soft = list.reduce((s, q) => s + partial(q, of(q)), 0);
    const mins = Math.max(1, Math.round((Math.min(E.over, E.end) - E.start) / 60000)), themes = {};
    list.forEach((q, i) => { const k = X.mods.get(q.m).name; const t = themes[k] = themes[k] || [0, 0]; t[1]++; if (r[i] === 2) t[0]++; });
    exam.now = list;
    main(`<h1>${esc(E.title)} : ${note(ok, list.length)} / 20</h1>
      <p>${ok} juste${ok > 1 ? 's' : ''} sur ${list.length}, en ${mins} min. Barème strict : 1 point si toutes les cases sont bonnes, sinon 0. Avec un barème tolérant (1 erreur = 0,5 ; 2 erreurs = 0,2) : <b>${note(soft, list.length)} / 20</b>.</p>
      <div class="row"><button class="btn main" data-act="review">Voir la correction</button>${link('#/examen/nouveau', 'Nouvel examen')}</div>
      ${Object.keys(themes).length > 1 ? `<h2>Par matière</h2><table class="stat"><tbody>${Object.entries(themes).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([k, [a, b]]) => `<tr><td>${esc(k)}</td><td>${X.meter(a, b)}</td><td>${a} / ${b}</td></tr>`).join('')}</tbody></table>` : ''}
      <h2>Question par question</h2><div class="grid wide">${list.map((q, i) => `<button data-act="review" data-i="${i}" class="${{ 2: 'ok', 1: 'part', 0: 'bad', x: 'none' }[r[i]]}" aria-label="Question ${i + 1} : ${{ 2: 'juste', 1: 'incomplète', 0: 'fausse', x: 'sans réponse' }[r[i]]}">${{ 2: '✓', 1: '◐', 0: '✗', x: '–' }[r[i]]} ${i + 1}</button>`).join('')}</div>`);
  }
  act.review = b => { const list = exam.now; V.open({ list, review: X.S.exam.ans, id: b.dataset.i ? list[+b.dataset.i].id : '', title: 'Correction', sub: esc(X.S.exam.title), multi: new Set(list.map(q => q.m)).size > 1, again: ['Nouvel examen', '#/examen/nouveau'] }); scrollTo(0, 0); };

  // ============ official programme
  const itemCount = links => links.reduce((s, [m, t]) => s + X.mods.get(m).themes[t][1], 0);
  P.programme = () => {
    main(`<h1>Programme des concours</h1><p>Les ${IDX.programme.reduce((s, x) => s + x.items.length, 0)} items du programme d’internat et de résidanat de la FMPC (2021). Clique sur un item pour t’entraîner sur les thèmes qui s’en rapprochent.</p>
      <input id="pf" class="filter" type="search" placeholder="Filtrer : diabète, fracture, choc…" aria-label="Filtrer le programme">
      ${IDX.programme.map((s, i) => `<details class="prog"${i === 2 ? ' open' : ''}><summary>${esc(s.name)} <small>${s.items.length} items</small></summary><ol>${s.items.map(([c, t, l]) => `<li data-t="${esc(X.norm(t))}">${l.length ? `<a href="#/serie/item?c=${c}"><span>${esc(t)}</span><small>${itemCount(l)} questions</small></a>` : `<div><span>${esc(t)}</span><small>pas de question</small></div>`}</li>`).join('')}</ol></details>`).join('')}
      <p>Source : <a href="docs/guides/concours-internat-residanat-fmpc-2021.pdf" target="_blank" rel="noopener">guide des concours FMPC 2021 (PDF)</a>, avec les épreuves et les coefficients.</p>`);
    $('#pf').oninput = e => {
      const n = X.norm(e.target.value.trim());
      document.querySelectorAll('.prog').forEach((d, i) => { let k = 0; d.querySelectorAll('li').forEach(li => { const on = li.dataset.t.includes(n); li.hidden = !on; k += on; }); d.hidden = !k; d.open = n ? true : i === 2; });
    };
  };

  // ============ 4-month plan
  const fmt = d => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  P.plan = () => {
    const plan = X.S.plan, start = plan.start ? new Date(plan.start + 'T12:00') : null; let day = 0;
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const pass = (k, len) => {
      const rows = IDX.plan.modules.map((m, i) => {
        const from = day, d = len(m.d); day += d;
        const a = start && addDays(start, Math.floor(from)), b = start && addDays(start, Math.ceil(from + d) - 1), id = k + i, on = plan.done[id];
        const now = start && a <= today && today <= b && !on, late = start && b < today && !on;
        return `<tr class="${on ? 'on' : now ? 'now' : ''}"><td><label><input type="checkbox" data-change="planDone" data-id="${id}"${on ? ' checked' : ''}> ${esc(m.name)}</label></td><td>${d === .5 ? '½ j' : d + ' j'}</td><td>${start ? (+a === +b ? fmt(a) : `${fmt(a)} → ${fmt(b)}`) : `J${Math.floor(from) + 1}`}${late ? ' <b class="c-bad">en retard</b>' : now ? ' <b class="c-ok">maintenant</b>' : ''}</td><td>${m.m ? link('#/m/' + m.m, 'QCM') : '<small>cours seul</small>'}</td></tr>`;
      });
      return `<table class="plan"><thead><tr><th>Module</th><th>Durée</th><th>${start ? 'Dates' : 'Jour'}</th><th>Banque</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    };
    const one = pass('a', d => d), d1 = day, two = pass('b', d => (d === 1 ? .5 : d - 1)), d2 = Math.ceil(day);
    const n = Object.values(plan.done).filter(Boolean).length, all = IDX.plan.modules.length * 2;
    main(`<h1>Plan en 4 mois</h1><p>Deux passages sur tout le programme, puis les annales. Repris du guide « Comment préparer le test de résidanat en 4 mois » (2014).</p>
      <form class="form"><label>Premier jour<input type="date" data-change="planStart" value="${esc(plan.start)}"></label>${start ? `<p>Fin prévue : <b>${fmt(addDays(start, IDX.plan.days - 1))}</b></p>` : '<p>Choisis une date pour voir le calendrier.</p>'}</form>
      <div class="line">${X.meter(n, all)}<span>${n} / ${all} étapes</span></div>
      <h2>1er passage <small>${d1} jours</small></h2><p>Le matin le cours, l’après-midi les QCM du module. Pour les modules de 4 jours, le dernier jour ne sert qu’aux QCM.</p>${one}
      <h2>2e passage <small>${d2 - d1} jours</small></h2><p>Un jour de moins par module, en insistant sur les points faibles du premier passage.</p>${two}
      <h2>Annales <small>${IDX.plan.days - d2} jours</small></h2><p>Des sujets complets, dans les conditions du concours.</p><div class="row">${link('#/examen', 'Faire un examen blanc', 'btn main')}${link('#/progres', 'Voir mes points faibles')}</div>
      <h2>Les conseils du guide</h2><ul class="text">
        <li><b>Des QCM dès le premier jour.</b> Ne pas attendre d’avoir fini le cours.</li>
        <li><b>La clinique avant la biologie.</b> Les grands modules (cardio, gastro, hémato, pédiatrie, gynéco, traumato) d’abord.</li>
        <li><b>Un module trop long ?</b> Garder les leçons qui tombent (endocardite, RAA) et laisser les raretés.</li>
        <li><b>En retard ?</b> Associer un module de biologie et un module de clinique dans la même journée.</li>
        <li><b>Les annales après le 2e passage</b>, des plus récentes aux plus anciennes.</li></ul>
      <p><a href="docs/guides/preparer-le-residanat-en-4-mois.pdf" target="_blank" rel="noopener">Le guide original (PDF)</a>. Le guide oublie l’ORL dans son tableau d’ordre : elle est placée ici après la néphrologie.</p>`);
  };
  act.planStart = i => { X.S.plan.start = i.value; X.save(); P.plan(); };
  act.planDone = i => { if (i.checked) X.S.plan.done[i.dataset.id] = 1; else delete X.S.plan.done[i.dataset.id]; X.save(); const y = scrollY; P.plan(); scrollTo(0, y); };

  // ============ progress and weak points
  P.progres = async (_, __, here) => {
    const t = X.tally();
    const tools = `<h2>Sauvegarde</h2><p>Ta progression reste dans ce navigateur. Exporte-la pour changer d’appareil.</p><div class="row"><button class="btn" data-act="export">Exporter</button><label class="btn">Importer<input type="file" accept=".json" data-change="import" hidden></label><button class="btn" data-act="wipe">Tout effacer</button></div>`;
    if (!t.n) return main(`<h1>Mes progrès</h1><p>Rien encore. Réponds à quelques questions, tes points faibles s’afficheront ici.</p><div class="row">${link('#/serie/jour', '10 questions du jour', 'btn main')}</div>${tools}`);
    const qs = await byIds(Object.entries(X.S.ans).map(([id, a]) => [a[0], id]), here); if (!qs) return;
    const th = {};
    qs.forEach(q => { const r = X.S.ans[q.id][2]; if (r < 0) return; const k = q.m + '|' + q.t, x = th[k] = th[k] || { q, n: 0, ok: 0 }; x.n++; if (r === 2) x.ok++; });
    const weak = Object.values(th).filter(x => x.n >= 3 && x.ok / x.n < .8).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n).slice(0, 12);
    main(`<h1>Mes progrès</h1><div class="tiles"><div><b>${X.num(t.n)}</b><span>répondues sur ${X.num(MODS.reduce((s, m) => s + m.n, 0))}</span></div><div><b>${t.pct === null ? '–' : t.pct + ' %'}</b><span>de réussite</span></div><div><b class="c-ok">✓ ${t.ok}</b><span>justes</span></div><div><b class="c-part">◐ ${t.part}</b><span>incomplètes</span></div><div><b class="c-bad">✗ ${t.bad}</b><span>fausses</span></div></div>
      <h2>À retravailler</h2>${weak.length ? `<table class="stat"><tbody>${weak.map(x => `<tr><td><b>${esc(x.q.theme)}</b><small>${esc(X.mods.get(x.q.m).name)}</small></td><td>${X.meter(x.ok, x.n)}</td><td>${x.ok} / ${x.n}</td><td>${link(`#/m/${x.q.m}?t=${x.q.t}`, 'S’entraîner')}</td></tr>`).join('')}</tbody></table>` : '<p>Pas de point faible net pour l’instant. Il faut au moins 3 réponses sur un thème, avec moins de 80 % de réussite.</p>'}
      <h2>Par module</h2><table class="stat"><thead><tr><th>Module</th><th>Avancement</th><th>Faites</th><th>Réussite</th></tr></thead><tbody>${MODS.map(m => [m, doneIn(m.slug)]).filter(x => x[1].n).map(([m, d]) => `<tr><td><a href="#/m/${m.slug}">${esc(m.name)}</a></td><td>${X.meter(d.n, m.n)}</td><td>${d.n} / ${m.n}</td><td>${d.pct === null ? '–' : d.pct + ' %'}</td></tr>`).join('')}</tbody></table>${tools}`);
  };
  act.export = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(X.S)], { type: 'application/json' })); a.download = `qe3-progression-${X.day()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  act.import = async i => {
    try {
      const d = JSON.parse(await i.files[0].text());
      if (!d || typeof d.ans !== 'object' || !d.ans || Object.values(d.ans).some(a => !Array.isArray(a) || a.length !== 4)) throw 0;
      for (const [id, a] of Object.entries(d.ans)) if (!X.S.ans[id] || X.S.ans[id][3] < a[3]) X.S.ans[id] = a;   // the newest answer wins
      Object.assign(X.S.fav, d.fav); for (const [k, v] of Object.entries(d.days || {})) if (!X.S.days[k] || X.S.days[k][0] < v[0]) X.S.days[k] = v;
      X.save(); X.toast('Progression importée.'); X.reload();
    } catch (e) { X.toast('Ce fichier n’est pas une sauvegarde de QE3.'); }
  };
  act.wipe = () => X.dialog('<h2>Effacer toute la progression ?</h2><p>Réponses, favoris, plan et examen en cours seront supprimés de ce navigateur. Exporte d’abord si tu veux les garder.</p><div class="row"><button class="btn danger" data-act="wipeYes">Tout effacer</button><button class="btn main" data-act="close">Garder</button></div>');
  act.wipeYes = () => { const light = X.S.set.light; localStorage.removeItem('qe3:v1'); X.read(); X.S.set.light = light; X.save(); $('#dlg').close(); X.reload(); };

  // ============ guides
  const DOCS = 'https://achma-learning.github.io/externat-fmpm-docs/others/';
  const file = (href, t, d) => `<li><a href="${esc(href)}" target="_blank" rel="noopener">${t}</a><span>${d}</span></li>`, ext = (f, t, d) => file(DOCS + encodeURIComponent(f), t, d);
  P.guides = () => main(`<h1>Guides et livres</h1>
    <h2>Se préparer</h2><ul class="files">
      <li><a href="#/plan">Plan en 4 mois</a><span>le calendrier du guide, avec tes dates et tes cases à cocher</span></li>
      <li><a href="#/programme">Programme des concours</a><span>384 items, reliés aux questions</span></li>
      ${file('docs/guides/preparer-le-residanat-en-4-mois.pdf', 'Comment préparer le test de résidanat en 4 mois', 'PDF scanné, 6 pages, Algérie, 2014')}
      ${file('docs/guides/concours-internat-residanat-fmpc-2021.pdf', 'Guide des concours d’internat et de résidanat, médecine', 'FMPC Casablanca, 2021 : épreuves, coefficients, programme')}</ul>
    <h2>Le résidanat à la FMPM</h2><ul class="files">
      ${file('docs/guides/residanat-fmpm-acces-et-duree.pdf', 'Formation spécialisante : accès et durée', 'conditions des concours d’internat et de résidanat')}
      ${file('docs/guides/residanat-fmpm-specialites-2024.pdf', 'Liste des spécialités', '2024')}
      ${file('docs/guides/residanat-fmpm-formation-du-resident.pdf', 'La formation du résident', 'durée, objectifs, évaluation')}
      ${ext('fmpm - Guide du Résident-interne (2017).pdf', 'Guide du résident et de l’interne', '2017, 4,6 Mo')}
      ${ext('Circulaire 031 de 2013 - gestion administrative du résidanat.pdf', 'Circulaire 031 : gestion administrative du résidanat', '2013')}
      ${file('https://achma-learning.github.io/externat-fmpm-docs/?q=residana', 'Tous les documents sur le résidanat', 'site externat-fmpm-docs')}</ul>
    <h2>Les livres de la banque</h2><ul class="files">
      ${file('docs/livres/residanat-en-poche-tome-1-qcm.pdf', 'Résidanat en poche, tome I : QCM et QCS', 'PDF, 801 pages, 19 Mo')}
      ${file('docs/livres/residanat-en-poche-tome-2-cas-cliniques.pdf', 'Résidanat en poche, tome II : cas cliniques en QCM', 'PDF, 1 719 pages, 14 Mo')}</ul>
    <h2>L’autre banque</h2><ul class="files">${file('https://achma-learning.github.io/qe/', 'QE', 'les examens passés de la FMPM, module par module')}</ul>`);
})(window.QE3);
