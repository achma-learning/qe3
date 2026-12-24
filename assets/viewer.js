'use strict';
/* The question screen, shared by training and exams. */
(X => {
  const { $, esc, act } = X;
  const L = i => String.fromCharCode(65 + i);
  const KIND = { QCS: ['Une seule réponse', 'QCS'], QCG: ['Compléments groupés', 'QCG'], QCM: ['Plusieurs réponses possibles', 'QCM'],
    QROC: ['Réponds dans ta tête, puis compare avec le livre', 'Question ouverte'] };
  const RES = {
    2: ['ok', '✓', 'Juste'], 1: ['part', '◐', 'Incomplet'], 0: ['bad', '✗', 'Faux'], '-1': ['none', '?', 'Pas de corrigé dans le livre']
  };
  const BLANK = ['none', '–', 'Sans réponse'];
  const V = X.V = { list: [], i: 0, picks: {}, shown: {}, exam: false };

  /* open({ list, id, title, sub, filters, exam, onMove, again }) */
  V.open = o => {
    Object.assign(V, { exam: false, review: null, filters: '', sub: '', again: null, onMove: null, picks: {}, shown: {} }, o);
    V.i = Math.max(0, V.list.findIndex(q => q.id === o.id));
    V.groups = [];
    for (const [i, q] of V.list.entries()) {
      const name = V.multi ? X.mods.get(q.m).name : q.sec, g = V.groups[V.groups.length - 1];
      if (g && g.name === name) g.to = i; else V.groups.push({ name, from: i, to: i });
    }
    $('#main').innerHTML = `<div class="view${V.exam ? ' is-exam' : ''}">
      <aside class="side" id="side" aria-label="Liste des questions">
        <div class="side-head"><h1>${esc(V.title)}</h1>${V.sub ? `<p>${V.sub}</p>` : ''}${V.filters}</div><div id="grid"></div>
      </aside><section class="card q" id="card" aria-live="off"></section></div>`;
    grid(); draw();
  };
  V.q = () => V.list[V.i];
  V.active = () => !!$('#card');

  // review = the letters given in a finished exam: read-only, blanks included
  const answer = q => (V.exam ? null : V.review ? [q.m, V.review[q.id] || '', X.grade(q, V.review[q.id] || '')] : X.S.ans[q.id]);
  const verdict = a => (a[1] ? RES[a[2]] : BLANK);
  const picked = q => (V.exam ? X.S.exam.ans[q.id] : V.picks[q.id]) || '';

  function cell(q) {
    if (V.exam) return picked(q) ? 'done' : '';
    const a = answer(q); return a ? verdict(a)[0] : '';
  }
  function grid() {
    const open = V.groups.findIndex(g => V.i >= g.from && V.i <= g.to);
    $('#grid').innerHTML = V.groups.map((g, k) => {
      const cells = V.list.slice(g.from, g.to + 1).map((q, j) => `<button data-act="goto" data-i="${g.from + j}" class="${cell(q)}">${g.from + j + 1}</button>`).join('');
      return V.groups.length > 1
        ? `<details${k === open ? ' open' : ''}><summary>${esc(g.name)} <small>${g.to - g.from + 1}</small></summary><div class="grid">${cells}</div></details>`
        : `<div class="grid">${cells}</div>`;
    }).join('');
    V.cells = [...document.querySelectorAll('#grid button')];
  }
  function mark() {
    const q = V.q();
    V.cells.forEach((b, i) => {
      const s = V.list[i];
      b.className = cell(s) + (i === V.i ? ' cur' : '') + (q.cid && s.cid === q.cid ? ' same' : '');
      if (i === V.i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    const b = V.cells[V.i], d = b.closest('details');
    if (d) d.open = true;
    const side = $('#side'), top = b.offsetTop - side.clientHeight / 2;
    if (Math.abs(side.scrollTop - top) > side.clientHeight / 2 - 60) side.scrollTop = top;
  }

  function notes(q, done) {
    const n = [];
    for (const f of q.f) {
      if (f === 'annulee') n.push('Question annulée au concours.');
      if (f === 'figure') n.push('Le livre n’a pas imprimé la figure de cette question.');
      if (f === 'sanscas') n.push('Le livre n’a pas imprimé le cas clinique dont parle cette question.');
      if (f === 'options') n.push('Les propositions de cette question sont mal lues dans le livre scanné.');
      if (f === 'sanscle') n.push('La réponse n’a pas été retrouvée dans le livre.');
      if (done && f === 'contredit') n.push('Le livre se contredit ici : sa clé et son commentaire ne disent pas la même chose.');
      if (done && f.startsWith('cle:')) n.push('Corrigé absent ici : repris de la même question, imprimée ailleurs dans le livre.');
      if (done && f.startsWith('discorde:')) n.push(`Ailleurs, le livre corrige la même question « ${f.slice(9).split('/').map(s => [...s].join(' ')).join(' » ou « ')} ».`);
    }
    return n.length ? `<ul class="notes">${n.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  }

  const figs = (q, keys, name) => (keys && keys.length ? `<div class="figs">${keys.map((k, i) => `<button data-act="zoom" data-k="${esc(k)}" aria-label="Agrandir la figure"><img data-k="${esc(k)}" alt="${name} ${i + 1}"></button>`).join('')}</div>` : '');
  const draw = V.draw = () => {
    const q = V.q(), a = answer(q), done = !!a, open = q.k === 'QROC', seen = open && !done && V.shown[q.id], sel = done ? a[1] : picked(q), exam = V.exam;
    const mates = q.cid ? V.list.filter(x => x.cid === q.cid) : [];
    const [hint, kind] = KIND[q.k] || ['', ''];
    const opts = q.o.map((o, i) => {
      const c = L(i), on = sel.includes(c), good = done && q.a.includes(c);
      const cls = !done ? (on ? 'on' : '') : !q.a ? (on ? 'on' : '') : good ? (on ? 'good' : 'missed') : on ? 'wrong' : 'off';
      const tag = { good: '✓ juste', missed: 'à cocher', wrong: '✗ faux' }[cls] || '';
      return `<button class="opt ${cls}" data-act="pick" data-c="${c}" aria-pressed="${on}"${done ? ' disabled' : ''}><b>${c}</b><span>${esc(o)}</span>${tag ? `<em>${tag}</em>` : ''}</button>`;
    }).join('');
    const last = V.i === V.list.length - 1, r = done && verdict(a), pack = X.mods.get(q.m).pack;
    const tip = done && q.k === 'QCG' ? '' : hint;
    $('#card').innerHTML = `
      <header class="q-head">
        <span>Q <b>${V.i + 1}</b> / ${V.list.length}${mates.length > 1 ? ` · cas clinique, question ${mates.indexOf(q) + 1} sur ${mates.length}` : ''}</span>
        ${exam ? '<span id="clock" role="timer"></span>' : `<span class="q-tags"><button class="tag" data-act="theme" title="S'entraîner sur ce thème${q.g ? ' (thème deviné à partir du texte)' : ''}">${q.g ? '≈ ' : ''}${esc(q.theme)}</button>
        <button class="star${X.S.fav[q.id] ? ' on' : ''}" data-act="fav" aria-pressed="${!!X.S.fav[q.id]}" aria-label="Favori" title="Favori (F)">${X.S.fav[q.id] ? '★' : '☆'}</button></span>`}
      </header>
      ${q.vig || q.vpics ? `<div class="vig"><h2>Cas clinique</h2><p>${esc(q.vig)}</p>${figs(q, q.vpics, 'Figure du cas')}</div>` : ''}
      <p class="stem">${esc(q.x)}</p>${figs(q, q.i, 'Figure de la question')}
      ${notes(q, done)}
      ${tip ? `<p class="hint">${kind} · ${tip}${q.r ? ` · Rang ${esc([...q.r].join(' et '))}` : ''}</p>` : ''}
      ${opts ? `<div class="opts">${opts}</div>` : ''}
      ${seen ? `${q.e ? `<div class="com"><h2>Réponse du livre</h2><p>${esc(q.e)}</p></div>` : ''}<div class="self"><p>Et toi ?</p><button class="btn" data-act="self" data-r="2">✓ Je savais</button><button class="btn" data-act="self" data-r="1">◐ En partie</button><button class="btn" data-act="self" data-r="0">✗ Non</button></div>` : ''}
      <div class="bar">
        <button class="btn only-small" data-act="side">☰<span class="sr"> Liste des questions</span></button>
        <button class="btn" data-act="prev"${V.i ? '' : ' disabled'}>‹ <span>Précédente</span></button>
        ${exam ? `<button class="btn main" data-act="${last ? 'finish' : 'next'}">${last ? 'Terminer' : 'Suivante ›'}</button><i class="grow"></i>${last ? '' : '<button class="btn" data-act="finish">Terminer</button>'}`
        : `${done ? `<button class="btn main" data-act="next">${last ? 'Fin de la série' : 'Suivante ›'}</button>` : `${seen ? '' : `<button class="btn main" data-act="check">${open ? 'Voir la réponse' : q.a ? 'Vérifier' : 'Noter ma réponse'}</button>`}<button class="btn" data-act="next">Passer ›</button>`}
        <i class="grow"></i>${extra(done)}`}
      </div>
      ${done ? `<div class="res ${r[0]}" role="status"><strong>${r[1]} ${pack && r === RES[-1] ? 'Corrigé non retrouvé' : r[2]}</strong>${q.a ? ` · Réponse du livre : <b>${[...q.a].join(' ')}</b>` : ''}</div>` : ''}
      ${done && q.e ? `<div class="com"><h2>${open ? 'Réponse' : 'Commentaire'} du livre</h2><p>${esc(q.e)}</p></div>` : ''}
      ${exam ? '' : `<div class="row only-small">${extra(done)}</div>`}
      ${done ? `<p class="src">${srcOf(q)}</p>` : ''}`;
    document.querySelectorAll('#card img[data-k]').forEach(async m => { m.src = await X.pic(q, m.dataset.k); });
    mark();
    if (exam && V.tick) V.tick();
  };
  const extra = done => `${done && !V.review ? '<button class="btn" data-act="redo" title="Refaire (R)">Refaire</button>' : ''}<button class="btn" data-act="prompt" title="Copier un prompt pour une IA (V)">Demander à une IA</button>`;
  const srcOf = q => {
    const m = X.mods.get(q.m);
    if (m.pack) { const u = (X.loaded[q.m].urls || [])[q.s], at = `page ${+q.p} du chapitre « ${esc(q.sec)} »`; return `${esc(m.source)}, ${/^https:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${at}</a>` : at}. Texte extrait automatiquement : en cas de doute, le livre fait foi.`; }
    const [t, p] = q.id.split('-'); return `Résidanat en poche, tome ${t === '1' ? 'I' : 'II'}, <a href="docs/livres/residanat-en-poche-tome-${t === '1' ? '1-qcm' : '2-cas-cliniques'}.pdf#page=${p}" target="_blank" rel="noopener">page ${p} du PDF</a>. Question d’époque : vérifie les traitements dans une recommandation récente.`; };

  V.go = i => {
    if (i < 0 || i >= V.list.length) return;
    const near = V.list[V.i].cid && V.list[V.i].cid === V.list[i].cid;
    V.i = i; draw(); $('#side').classList.remove('open');
    if (!near || matchMedia('(max-width: 860px)').matches) scrollTo(0, 0);
    if (V.onMove) V.onMove(V.q());
  };

  function end() {
    const t = X.tally((a, id) => V.ids.has(id));
    $('#card').innerHTML = `<div class="end"><h2>Fin de la série</h2>
      <p class="big">${t.scored ? `${t.ok} / ${t.scored}` : '–'}</p><p>${t.scored ? 'réponses justes' : 'Aucune question corrigée pour l’instant.'}${t.part ? ` · ${X.pl(t.part, 'incomplète')}` : ''}${t.n < V.list.length ? ` · ${X.pl(V.list.length - t.n, 'question passée', 'questions passées')}` : ''}</p>
      <div class="row">${V.again ? `<a class="btn main" href="${V.again[1]}">${V.again[0]}</a>` : ''}<button class="btn" data-act="goto" data-i="0">Revoir la série</button><a class="btn" href="#/">Accueil</a></div></div>`;
  }

  // ---- actions
  act.goto = b => V.go(+b.dataset.i);
  act.prev = () => V.go(V.i - 1);
  act.next = () => { if (V.i < V.list.length - 1) V.go(V.i + 1); else if (!V.exam) { V.ids = new Set(V.list.map(q => q.id)); end(); } };
  act.pick = b => {
    const q = V.q(), c = b.dataset.c; if (answer(q)) return;
    let s = picked(q);
    s = s.includes(c) ? s.replace(c, '') : q.k === 'QCS' || q.k === 'QCG' ? c : [...s + c].sort().join('');
    if (V.exam) { X.S.exam.ans[q.id] = s; X.save(); } else V.picks[q.id] = s;
    draw(); const n = $(`.opt[data-c="${c}"]`); if (n) n.focus({ preventScroll: true });
  };
  act.check = () => {
    const q = V.q(); if (V.exam || answer(q)) return act.next();
    if (q.k === 'QROC') { if (V.shown[q.id]) return X.toast('Savais-tu ? 1 oui, 2 en partie, 3 non.'); V.shown[q.id] = true; return draw(); }
    if (!picked(q)) return X.toast('Choisis au moins une réponse.');
    const r = X.record(q, picked(q)); X.S.last[q.m] = q.id; X.save(); draw();
    if (X.S.set.auto && r === 2) setTimeout(() => { if (V.active() && V.q() === q) act.next(); }, 900);
  };
  act.self = b => { const q = V.q(); X.record(q, '·', +b.dataset.r); X.S.last[q.m] = q.id; X.save(); draw(); };
  act.zoom = async b => { X.dialog(`<img src="${esc(await X.pic(V.q(), b.dataset.k))}" alt="Figure agrandie"><div class="row"><button class="btn" data-act="close">Fermer</button></div>`).classList.add('zoom'); };
  act.redo = () => { const q = V.q(); if (V.exam || V.review) return; delete X.S.ans[q.id]; delete V.picks[q.id]; delete V.shown[q.id]; X.save(); draw(); };
  act.fav = () => { const q = V.q(); if (V.exam) return; if (X.S.fav[q.id]) delete X.S.fav[q.id]; else X.S.fav[q.id] = q.m; X.save(); draw(); };
  act.theme = () => { const q = V.q(); location.hash = `#/m/${q.m}?t=${q.t}&q=${q.id}`; };
  act.side = () => $('#side').classList.toggle('open');
  act.prompt = async () => {
    const q = V.q(); if (V.exam) return;
    const m = X.mods.get(q.m);
    await X.copy(`Tu es un enseignant clinicien. Voici une question ${m.pack ? `d'un référentiel français (${m.source})` : 'd\'un ancien recueil français de QCM (années 1980-1990)'}.
${q.vig ? `\nCas clinique :\n${q.vig}\n` : ''}
Question : ${q.x}
${q.o.map((o, i) => `${L(i)}. ${o}`).join('\n')}

Réponse du livre : ${q.a ? [...q.a].join(' ') : q.k === 'QROC' && q.e ? q.e : 'non donnée'}${q.e && q.k !== 'QROC' ? `\nCommentaire du livre : ${q.e}` : ''}

1. ${q.o.length ? 'Dis pour chaque proposition si elle est vraie ou fausse, et pourquoi, en une phrase.' : 'Explique la réponse attendue, étape par étape, en quelques phrases.'}
2. La réponse du livre est-elle encore valable selon les recommandations actuelles ? Sinon, donne la conduite actuelle avec sa source (société savante, année).
3. Donne le message clé à retenir en consultation de médecine générale.`);
    X.toast('Prompt copié : colle-le dans ton IA.');
  };
})(window.QE3);
