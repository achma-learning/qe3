'use strict';
/* Router, keyboard, command palette, start-up. Loaded last. */
(X => {
  const { $, esc, act, V } = X;
  const routes = X.pages;

  X.href = (path, params = {}) => { const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)); return '#/' + path + ([...p].length ? '?' + p : ''); };
  let seq = 0;
  async function route() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?'), [page, arg] = path.split('/'), me = ++seq;
    const fn = routes[page || 'accueil'] || routes.accueil;
    if ($('#dlg').open) $('#dlg').close();
    X.stop && X.stop(); X.stop = null;
    document.body.classList.remove('focus');
    const hrefs = { m: '#/', serie: '#/', recherche: '#/', '': '#/' };
    const college = /-20\d\d$/.test(arg || '') || /(^|&)g=1/.test(query || '');
    document.querySelectorAll('#nav a').forEach(a => { if (a.getAttribute('href') === (college ? '#/colleges' : hrefs[page] || '#/' + page)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const wait = setTimeout(() => { if (me === seq) $('#main').innerHTML = '<p class="page loading">Chargement des questions…</p>'; }, 150);
    try { await fn(arg && decodeURIComponent(arg), Object.fromEntries(new URLSearchParams(query)), () => me === seq); }
    catch (e) { if (me === seq) $('#main').innerHTML = `<div class="page"><h1>Impossible d’ouvrir cette page</h1><p>${esc(e.message)}</p><p>Vérifie ta connexion, puis recharge la page.</p><p><a class="btn main" href="#/">Retour aux modules</a></p></div>`; }
    clearTimeout(wait);
    if (me === seq) { scrollTo(0, 0); const h = $('#main h1'); document.title = (h && page ? h.textContent.trim() + ' · ' : '') + 'QE3'; }
  }
  X.reload = route;
  addEventListener('hashchange', route);

  // ---- clicks: <button data-act="name">
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b && act[b.dataset.act] && !b.disabled) { if (b.tagName === 'A') e.preventDefault(); act[b.dataset.act](b, e); }
    else if (e.target.id === 'dlg') e.target.close();
  });
  document.addEventListener('change', e => { const b = e.target.closest('[data-change]'); if (b) act[b.dataset.change](b, e); });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-submit]'); if (f) { e.preventDefault(); act[f.dataset.submit](f, e); } });

  act.skip = () => $('#main').focus();
  act.light = () => { X.S.set.light = document.documentElement.classList.toggle('light'); X.save(); };
  act.close = () => $('#dlg').close();
  act.focus = () => { if (V.active()) document.body.classList.toggle('focus'); };
  act.auto = () => { X.S.set.auto = !X.S.set.auto; X.save(); X.toast(X.S.set.auto ? 'Passage automatique après une réponse juste : activé' : 'Passage automatique : désactivé'); };

  const KEYS = [['1 à 5', 'cocher A à E'], ['Espace ou Entrée', 'vérifier, puis question suivante'], ['← →', 'question précédente, suivante'], ['R', 'refaire la question'], ['F', 'favori'],
    ['V', 'copier un prompt pour une IA'], ['C', 'choisir un thème (Maj C : tous)'], ['H', 'afficher ou masquer la liste'], ['Z', 'mode focus'], ['A', 'passage automatique si c’est juste'],
    ['W', 'mes points faibles'], ['/', 'chercher dans les questions'], ['Ctrl K', 'aller à un module ou un thème'], ['L', 'thème clair ou sombre'], ['?', 'cette aide']];
  act.help = () => X.dialog(`<h2>Raccourcis clavier</h2><table class="keys">${KEYS.map(([k, t]) => `<tr><td><kbd>${k}</kbd></td><td>${t}</td></tr>`).join('')}</table><div class="row"><button class="btn main" data-act="close">Fermer</button></div>`);

  // ---- palette
  let hits = [], cur = 0;
  act.palette = () => {
    X.dialog('<input id="pal" type="search" placeholder="Module, thème, page… ou mots à chercher" autocomplete="off" aria-label="Aller à"><div id="pal-list"></div>').classList.add('pal');
    const i = $('#pal'); i.oninput = () => { cur = 0; list(i.value); }; list(''); i.focus();
  };
  const PLACES = [['Collèges', '#/colleges'], ['Examen blanc', '#/examen'], ['Programme officiel', '#/programme'], ['Plan 4 mois', '#/plan'], ['Mes progrès et points faibles', '#/progres'], ['Guides et livres PDF', '#/guides'], ['Cas clinique au hasard', '#/serie/cas'], ['10 questions du jour', '#/serie/jour'], ['Mes erreurs', '#/serie/erreurs'], ['Mes favoris', '#/serie/favoris']];
  function list(text) {
    const n = X.norm(text.trim()), has = s => n.split(/\s+/).every(w => X.norm(s).includes(w));
    hits = X.IDX.modules.filter(m => has(m.name)).map(m => [m.icon + ' ' + m.name, X.pl(m.n, 'question'), '#/m/' + m.slug]);
    PLACES.filter(p => has(p[0])).forEach(p => hits.push([p[0], 'page', p[1]]));
    if (n) X.IDX.modules.forEach(m => m.slug.startsWith('concours') || m.themes.forEach(([t, c], i) => { if (has(t)) hits.push([t, `${m.name} · ${c}`, `#/m/${m.slug}?t=${i}`]); }));
    hits = hits.slice(0, 40);
    if (n.length > 2) hits.push([`Chercher « ${text.trim()} » dans toutes les questions`, 'recherche', X.href('recherche', { q: text.trim() })]);
    $('#pal-list').innerHTML = hits.map(([a, b, h], i) => `<a href="${esc(h)}" class="${i === cur ? 'cur' : ''}"><span>${esc(a)}</span><small>${esc(b)}</small></a>`).join('') || '<p>Aucun résultat.</p>';
  }
  $('#dlg').addEventListener('close', () => $('#dlg').classList.remove('pal', 'zoom'));
  $('#dlg').addEventListener('click', e => { if (e.target.closest('#pal-list a')) $('#dlg').close(); });

  // ---- keyboard
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return act.palette(); }
    if (e.target.id === 'pal') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; document.querySelectorAll('#pal-list a').forEach((a, i) => { a.classList.toggle('cur', i === cur); if (i === cur) a.scrollIntoView({ block: 'nearest' }); }); }
      if (e.key === 'Enter' && hits[cur]) { e.preventDefault(); $('#dlg').close(); location.hash = hits[cur][2]; }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || $('#dlg').open || e.target.closest('input,select,textarea')) return;
    const k = e.key.toLowerCase(), digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);   // e.code: digits work unshifted on AZERTY
    const any = { l: act.light, '?': act.help, w: () => (location.hash = '#/progres'), '/': () => (location.hash = '#/recherche') };
    const quiz = { arrowleft: act.prev, arrowright: act.next, r: act.redo, f: act.fav, v: act.prompt, z: act.focus, a: act.auto, h: () => { document.body.classList.toggle('noside'); act.side(); },
      c: () => { const s = $('#f-theme'); if (!s) return; if (e.shiftKey) { s.value = ''; act.filter(s); } else { s.focus(); if (s.showPicker) try { s.showPicker(); } catch (x) { /* needs a click in some browsers */ } } } };
    let fn = any[k];
    if (V.active()) {
      if (digit && !(e.shiftKey && e.key === '/')) { const b = document.querySelectorAll('.opt, .self button')[digit[1] - 1]; if (b && !b.disabled) fn = () => b.click(); }
      else if (quiz[k]) fn = quiz[k];
      else if (e.key === 'Enter' || e.key === ' ') { if (e.target.closest('a,summary,button:not(.opt)')) return; fn = $('.end') ? null : act.check; }
      else if (e.key === 'Escape') fn = () => { document.body.classList.remove('focus'); $('#side') && $('#side').classList.remove('open'); };
    }
    if (fn) { e.preventDefault(); fn(); }
  });

  // ---- phone: swipe between questions
  let x0 = null, y0 = 0;
  document.addEventListener('touchstart', e => { x0 = e.target.closest('#card') && e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 80 && Math.abs(dy) < 45) (dx < 0 ? act.next : act.prev)(); x0 = null; }, { passive: true });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  X.openPacks().then(route);
})(window.QE3);
