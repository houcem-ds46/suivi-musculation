/* Interface : onglets, import, localStorage, filtre de période, rendu. */
(function () {
  'use strict';
  const { DAY, monday, avg, sum } = Stats;
  const { esc, EMPTY, MOIS } = Charts;
  const $ = s => document.querySelector(s);
  const STORE = 'suivi-musculation.journal.v1';

  const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const JOURS_L = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const TAGS = ['Push', 'Pull', 'Legs', 'Full body', 'Autre'];
  const TAGCOL = { Push: 'var(--series-1)', Pull: 'var(--series-2)', Legs: 'var(--series-3)', 'Full body': 'var(--series-4)', Autre: 'var(--text-secondary)' };
  const fmt = t => { const d = new Date(t); return `${JOURS_L[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MOIS_L[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const fmtS = t => { const d = new Date(t); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const nf = (v, d = 1) => v == null || isNaN(v) ? '—' : v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const mmss = v => { const s = Math.round(v); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const kg = w => `${nf(w, w % 1 ? 1 : 0)} kg`;
  const segOn = (seg, b) => seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));

  /* ---------- état ---------- */
  const now = new Date();
  const TODAY = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let parsed = { sessions: [], alerts: [], info: {} };
  let sessions = [], byDay = new Map(), BADGES = [];
  let START = TODAY, END = TODAY;
  let RANGE = null, GRAN = null, EXSEL = null, CTYPE = 'Rameur', CMET = 'dist', ALEVEL = '';
  let rangeMode = { preset: '12' };

  /* ---------- infobulles ---------- */
  const tip = $('#tip');
  const showTip = (el, x, y) => {
    tip.textContent = el.getAttribute('data-tip');
    const w = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(x + 12, innerWidth - w - 8)) + 'px'; tip.style.top = (y + 14) + 'px'; tip.style.opacity = 1;
  };
  document.addEventListener('mousemove', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (!el) { tip.style.opacity = 0; return; } showTip(el, e.clientX, e.clientY); });
  document.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (!el) { tip.style.opacity = 0; return; } const t = e.touches[0]; showTip(el, t.clientX, t.clientY - 60); }, { passive: true });
  addEventListener('scroll', () => { tip.style.opacity = 0; }, { passive: true });

  /* ---------- onglets ---------- */
  function showTab(name) {
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === name));
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x.id === 't-' + name));
    const empty = !sessions.length;
    $('#filterbar').classList.toggle('hidden', name === 'import' || empty);
    $('#onboard').classList.toggle('hidden', name === 'import' || !empty);
    if (empty && name !== 'import') document.querySelectorAll('.tab').forEach(x => x.classList.remove('on'));
    if (name === 'overview') requestAnimationFrame(() => { const hs = $('#heat'); hs.scrollLeft = hs.scrollWidth; });
  }
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.t); });
  $('#go-import').onclick = () => showTab('import');

  /* ---------- import ---------- */
  const ta = $('#journal');
  let timer = null;
  function setStatus(msg, ok) { const s = $('#status'); s.textContent = msg; s.classList.toggle('ok', !!ok); }
  function save(text) {
    try { if (text.trim()) localStorage.setItem(STORE, text); else localStorage.removeItem(STORE); setStatus(text.trim() ? `✓ Enregistré dans ce navigateur à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : '', true); }
    catch (err) { setStatus('⚠️ Impossible d\'enregistrer dans ce navigateur (stockage plein ou désactivé).'); }
  }
  function load(text, opts = {}) {
    if (opts.setArea) ta.value = text;
    if (opts.save !== false) save(text);
    process(text);
  }
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(ta.value), 400); });
  $('#btn-paste').onclick = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) { setStatus('Le presse-papiers est vide.'); return; }
      load(t, { setArea: true });
    } catch (err) { ta.focus(); setStatus('Collez avec Ctrl+V (ou appui long › Coller sur téléphone).'); }
  };
  $('#btn-file').onclick = () => $('#file').click();
  $('#file').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { load(String(r.result), { setArea: true }); e.target.value = ''; };
    r.readAsText(f, 'utf-8');
  };
  const trySample = () => {
    if (ta.value.trim() && !confirm('Remplacer le texte actuel par un exemple fictif ?')) return;
    load(sampleJournal(TODAY), { setArea: true }); showTab('overview');
  };
  $('#btn-sample').onclick = trySample;
  $('#try-sample').onclick = trySample;
  $('#btn-clear').onclick = () => {
    if (!confirm('Effacer le journal enregistré dans ce navigateur ? Cette action est définitive (gardez votre note de téléphone).')) return;
    try { localStorage.removeItem(STORE); } catch (err) { /* rien */ }
    load('', { setArea: true, save: false }); setStatus('Données effacées de ce navigateur.', true);
  };

  /* Sélectionne la ligne n dans la zone de texte */
  function goToLine(n) {
    const lines = ta.value.split('\n');
    let pos = 0; for (let i = 0; i < n - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    ta.focus();
    ta.setSelectionRange(pos, pos + (lines[n - 1] || '').length);
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 17;
    ta.scrollTop = Math.max(0, (n - 4) * lh);
    ta.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function renderImport() {
    const { sessions: S, alerts, info } = parsed;
    const years = S.length ? (info.last - info.first) / (365.25 * DAY) : 0;
    const nAlert = alerts.filter(a => a.level !== 'i').length;
    $('#imp-kpis').innerHTML = [
      [S.length, 'séances lues'],
      [S.length ? (years >= 1 ? nf(years, 1) + ' an' + (years >= 2 ? 's' : '') : Math.round(years * 12) + ' mois') : '—', 'période couverte'],
      [info.contentLines ? Math.round(info.pct * 100) + ' %' : '—', 'lignes comprises'],
      [nAlert, 'alertes à regarder'],
    ].map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
    const counts = { e: 0, w: 0, i: 0 }; alerts.forEach(a => counts[a.level]++);
    document.querySelectorAll('#alert-filter button').forEach(b => {
      const l = b.dataset.l; const base = { '': 'Toutes', e: '🔴 Erreurs', w: '🟠 À vérifier', i: '🔵 Infos' }[l];
      b.textContent = `${base} (${l ? counts[l] : alerts.length})`;
    });
    const list = alerts.filter(a => !ALEVEL || a.level === ALEVEL);
    const MAX = 200;
    $('#alerts').innerHTML = list.length ? list.slice(0, MAX).map(a => `<li data-line="${a.line}"><span class="lvl ${a.level}">${{ e: 'ERR', w: '!', i: 'i' }[a.level]}</span><span class="ln">ligne ${a.line.toLocaleString('fr-FR')}</span><span class="msg">${esc(a.msg)}</span></li>`).join('')
      : `<li style="cursor:default"><span></span><span></span><span class="msg sub">${ta.value.trim() ? 'Aucune alerte. 👌' : 'Collez votre journal pour lancer les contrôles.'}</span></li>`;
    $('#alerts-more').textContent = list.length > MAX ? `… et ${list.length - MAX} autres.` : '';
  }
  $('#alerts').addEventListener('click', e => { const li = e.target.closest('[data-line]'); if (li) goToLine(+li.dataset.line); });
  $('#alert-filter').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ALEVEL = b.dataset.l; segOn($('#alert-filter'), b); renderImport(); });

  /* ---------- lecture ---------- */
  function process(text) {
    parsed = Parser.parse(text, { today: now });
    sessions = Stats.toView(parsed.sessions);
    byDay = new Map(); sessions.forEach(s => { if (!byDay.has(s.t)) byDay.set(s.t, []); byDay.get(s.t).push(s); });
    START = sessions.length ? sessions[0].t : TODAY;
    END = Math.max(TODAY, sessions.length ? sessions[sessions.length - 1].t : TODAY);
    BADGES = Stats.computeBadges(sessions, TODAY);
    $('#period').textContent = sessions.length ? `${plural(sessions.length, 'séance')} dans le journal · du ${fmtS(START)} au ${fmtS(sessions[sessions.length - 1].t)}` : 'Collez votre journal pour commencer.';
    // filtres
    const fFrom = $('#f-from'), fTo = $('#f-to'), fYear = $('#f-year');
    [fFrom, fTo].forEach(i => { i.min = iso(START); i.max = iso(END); });
    fYear.innerHTML = '<option value="">Année…</option>';
    for (let y = new Date(END).getUTCFullYear(); y >= new Date(START).getUTCFullYear(); y--) fYear.insertAdjacentHTML('beforeend', `<option>${y}</option>`);
    renderImport();
    if (sessions.length) applyMode(rangeMode); else { const cur = document.querySelector('#tabs button.on'); showTab(cur ? cur.dataset.t : 'import'); }
  }

  /* ---------- filtre de période ---------- */
  function applyMode(mode) {
    if (mode.preset === 'all') return setRange(START, END, mode);
    if (mode.preset) { const d = new Date(END); return setRange(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (+mode.preset), d.getUTCDate() + 1), END, mode); }
    if (mode.year) return setRange(Date.UTC(mode.year, 0, 1), Date.UTC(mode.year, 11, 31), mode);
    if (mode.custom) return setRange(mode.from, mode.to, mode);
  }
  function setRange(from, to, mode) {
    rangeMode = mode;
    RANGE = { from: Math.max(START, from), to: Math.min(END, to) };
    if (RANGE.from > RANGE.to) [RANGE.from, RANGE.to] = [RANGE.to, RANGE.from];
    $('#f-from').value = iso(RANGE.from); $('#f-to').value = iso(RANGE.to);
    segOn($('#f-preset'), mode.preset ? $(`#f-preset [data-p="${mode.preset}"]`) : null);
    $('#f-year').classList.toggle('on', !!mode.year); $('#f-year').value = mode.year ? String(mode.year) : '';
    $('#f-custom').classList.toggle('on', !!mode.custom);
    GRAN = null;
    renderAll();
    const cur = document.querySelector('#tabs button.on'); showTab(cur ? cur.dataset.t : 'overview');
  }
  $('#f-preset').addEventListener('click', e => { const b = e.target.closest('button'); if (b) applyMode({ preset: b.dataset.p }); });
  $('#f-year').onchange = () => { const y = +$('#f-year').value; if (y) applyMode({ year: y }); };
  [$('#f-from'), $('#f-to')].forEach(i => i.onchange = () => { const a = $('#f-from').value, b = $('#f-to').value; if (a && b) applyMode({ custom: true, from: Date.parse(a), to: Date.parse(b) }); });

  /* ---------- badges ---------- */
  const badgeHtml = (b, R) => {
    const inP = b.date && R && b.date >= R.from && b.date <= R.to;
    return `<div class="badge ${b.date ? '' : 'locked'} ${inP ? 'inperiod' : ''}"><div class="ic">${b.ic}</div><div class="t">${b.t}</div><div class="s">${b.s}</div>${b.date ? `<div class="date">Obtenu le ${fmtS(b.date)}</div>` : `<div class="bar"><span style="width:${Math.round(b.p * 100)}%"></span></div><div class="s" style="margin-top:3px">${Math.round(b.p * 100)} %</div>`}</div>`;
  };

  /* ---------- rendu global ---------- */
  function renderAll() {
    const { from, to } = RANGE;
    const S = sessions.filter(s => s.t >= from && s.t <= to);
    const days = Math.round((to - from) / DAY) + 1;
    const weeks = Stats.weeks(S, from, to);
    const prevS = sessions.filter(s => s.t >= from - days * DAY && s.t < from);
    $('#f-summary').innerHTML = `<b>${plural(S.length, 'séance')}</b> du ${fmtS(from)} au ${fmtS(to)} · ${days} jours`;
    const feelAvg = avg(S.map(s => s.feel));

    /* Vue d'ensemble */
    const delta = S.length - prevS.length, hasPrev = from - days * DAY >= START;
    const g2 = weeks.filter(x => x.n >= 2).length;
    $('#ov-kpis').innerHTML = [
      [S.length, 'séances sur la période', hasPrev ? `<div class="d ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲ +' : '▼ −'}${Math.abs(delta)} vs période précédente</div>` : '<div class="d">pas de période précédente comparable</div>'],
      [nf(S.length / (days / 7), 1), 'séances par semaine', '<div class="d">en moyenne</div>'],
      [Stats.bestStreak(weeks, 1) + ' sem.', 'meilleure série (≥ 1 séance / sem.)', to >= TODAY - 7 * DAY ? `<div class="d">série en cours : ${Stats.currentStreak(weeks, 1)} sem.</div>` : ''],
      [(weeks.length ? Math.round(100 * g2 / weeks.length) : 0) + ' %', 'semaines à 2 séances ou plus', `<div class="d">${g2} sur ${weeks.length}</div>`],
      [feelAvg == null ? '—' : nf(feelAvg, 2) + ' / 5', 'sensation moyenne', ''],
    ].map(([v, l, d]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div>${d}</div>`).join('');
    const trainedDays = new Set(S.map(s => s.t)).size;
    $('#heat-sub').textContent = `${plural(S.length, 'séance')} sur ${days} jours · ${days - trainedDays} jours de repos`;
    renderHeat(from, to, days);
    showDetail(S.length ? S[S.length - 1].t : null);
    const inP = BADGES.filter(b => b.date && b.date >= from && b.date <= to).sort((a, b) => b.date - a.date);
    const next = BADGES.filter(b => !b.date).sort((a, b) => b.p - a.p)[0];
    $('#ov-badges').innerHTML = (inP.length ? inP.slice(0, 3).map(b => badgeHtml(b, RANGE)).join('') : '<div class="sub" style="grid-column:1/-1">Aucun nouveau badge sur cette période.</div>') + (next ? badgeHtml(next) : '');
    const gw = weeks.slice(-Math.min(weeks.length, 26));
    $('#ov-goal').innerHTML = Charts.bar(gw.map(x => ({ label: fmtS(x.w).slice(0, 5), v: x.n, tip: `Semaine du ${fmtS(x.w)} : ${x.n} séance(s)${x.n >= 2 ? ' ✅' : ''}` })), { w: 420, h: 200, ref: 2, refLabel: 'objectif 2', yMax: Math.max(4.4, ...gw.map(x => x.n + 0.4)) });
    $('#ov-goal-note').textContent = `${gw.length < weeks.length ? `${gw.length} dernières semaines de la période · ` : ''}${gw.filter(x => x.n >= 2).length} semaine(s) sur ${gw.length} à l'objectif.`;

    /* Régularité */
    if (!GRAN) GRAN = days <= 120 ? 'week' : 'month';
    segOn($('#reg-gran'), $(`#reg-gran [data-g="${GRAN}"]`));
    renderReg(S, from, to, weeks);
    const dowN = JOURS.map((_, i) => S.filter(s => s.dow === i).length);
    $('#reg-dow').innerHTML = S.length ? Charts.bar(JOURS.map((j, i) => ({ label: j, v: dowN[i], tip: `${JOURS_L[i]} : ${dowN[i]} séances (${Math.round(100 * dowN[i] / S.length)} %)` })), { w: 420, h: 220, valueLabels: true, labelEvery: 1 }) : EMPTY;
    $('#reg-goal').innerHTML = Charts.bar(weeks.map(x => ({ label: fmtS(x.w).slice(0, 5), v: x.n, tip: `Semaine du ${fmtS(x.w)} : ${x.n} séance(s)${x.n >= 2 ? ' ✅' : ''}` })), { w: 420, h: 220, ref: 2, refLabel: 'objectif 2', yMax: Math.max(4.4, ...weeks.map(x => x.n + 0.4)) });
    $('#reg-goal-note').textContent = `${g2} semaines sur ${weeks.length} à l'objectif · meilleure série : ${Stats.bestStreak(weeks, 2)} semaine(s) d'affilée.`;

    /* Badges */
    const earned = BADGES.filter(b => b.date).sort((a, b) => b.date - a.date);
    let html = '', lastY = null;
    earned.forEach(b => { const y = new Date(b.date).getUTCFullYear(); if (y !== lastY) { html += `<div class="year-sep">${y}</div>`; lastY = y; } html += badgeHtml(b, RANGE); });
    $('#badges').innerHTML = html || '<div class="sub">Pas encore de badge : le premier arrive à 10 séances.</div>';
    $('#badges-locked').innerHTML = BADGES.filter(b => !b.date).sort((a, b) => b.p - a.p).map(b => badgeHtml(b)).join('') || '<div class="sub">Tous les badges sont débloqués. Bravo !</div>';
    $('#badge-sub').textContent = `${earned.length} badges obtenus sur ${BADGES.length} · les badges couvrent tout l'historique ; ★ = obtenu pendant la période choisie (${inP.length}).`;

    /* Tags */
    const tagsUsed = TAGS.filter(t => t !== 'Autre' || S.some(s => s.tag === 'Autre'));
    const tagN = Object.fromEntries(tagsUsed.map(t => [t, S.filter(s => s.tag === t).length]));
    $('#tag-share').innerHTML = S.length ? Charts.hbar(tagsUsed.map(t => ({ label: t, v: Math.round(100 * tagN[t] / S.length), tip: `${t} : ${tagN[t]} séances` })), { w: 420, fmt: v => v + ' %', max: Math.max(50, ...tagsUsed.map(t => Math.round(100 * tagN[t] / S.length))) }) : EMPTY;
    const trans = {}; tagsUsed.forEach(a => { trans[a] = {}; tagsUsed.forEach(b => trans[a][b] = 0); });
    for (let i = 1; i < S.length; i++) trans[S[i - 1].tag][S[i].tag]++;
    $('#tag-matrix').innerHTML = S.length > 1 ? `<table class="matrix"><tr><th>Après ↓ / ensuite →</th>${tagsUsed.map(t => `<th style="text-align:center">${t}</th>`).join('')}</tr>${tagsUsed.map(a => {
      const tot = sum(tagsUsed.map(b => trans[a][b])); const mx = Math.max(...tagsUsed.map(b => trans[a][b]));
      return `<tr><th>${a}</th>${tagsUsed.map(b => { const p = tot ? Math.round(100 * trans[a][b] / tot) : 0; return `<td style="${tot && trans[a][b] === mx ? 'font-weight:700;background:color-mix(in srgb,var(--accent) 14%,transparent)' : ''}">${tot ? p + ' %' : '—'}</td>`; }).join('')}</tr>`;
    }).join('')}</table>` : EMPTY;
    const aT = tagsUsed.slice().sort((x, y) => sum(tagsUsed.map(t => trans[y][t])) - sum(tagsUsed.map(t => trans[x][t])))[0];
    const totA = aT ? sum(tagsUsed.map(t => trans[aT][t])) : 0, bT = totA ? tagsUsed.slice().sort((x, y) => trans[aT][y] - trans[aT][x])[0] : null;
    $('#tag-note').textContent = totA ? `Lecture : après une séance ${aT}, la séance suivante est le plus souvent une séance ${bT} (${Math.round(100 * trans[aT][bT] / totA)} %).` : '';
    $('#tag-legend').innerHTML = tagsUsed.map(t => `<span><i style="background:${TAGCOL[t]}"></i>${t}</span>`).join('');
    renderTagStack(S, days, tagsUsed);

    /* Progression */
    renderProg(S); renderCardio(S);
    const exCount = new Map(); S.forEach(s => s.ex.forEach(e => { if (e.w) exCount.set(e.n, (exCount.get(e.n) || 0) + 1); }));
    const exNames = [...exCount.keys()].sort((a, b) => exCount.get(b) - exCount.get(a) || a.localeCompare(b, 'fr'));
    $('#pr-table').innerHTML = exNames.length ? `<tr><th>Exercice</th><th class="num">Séances</th><th class="num">Meilleure charge</th><th>Date</th><th class="num">Évolution sur la période</th></tr>` + exNames.map(n => {
      let best = null, first = null, last = null;
      S.forEach(s => s.ex.forEach(e => { if (e.n !== n || !e.w) return; if (!best || e.w > best.w) best = { w: e.w, t: s.t }; if (first == null) first = e.w; last = e.w; }));
      const d = +(last - first).toFixed(1);
      return `<tr><td>${esc(n)}</td><td class="num">${exCount.get(n)}</td><td class="num"><b>${kg(best.w)}</b></td><td>${fmtS(best.t)}</td><td class="num" style="color:${d > 0 ? 'var(--good)' : d < 0 ? 'var(--bad)' : 'var(--text-secondary)'}">${d > 0 ? '+' : ''}${kg(d)}</td></tr>`;
    }).join('') : `<tr><td>${EMPTY}</td></tr>`;

    /* Sensations */
    const F = S.filter(s => s.feel != null);
    const grpRows = groups => groups.map(g => { const it = g.items.filter(s => s.feel != null); const v = avg(it.map(s => s.feel)); return { label: g.label + (it.length && it.length < 15 ? ' ⚠︎' : ''), v: v == null ? null : +v.toFixed(2), tip: `${g.label} : ${v == null ? '—' : nf(v, 2) + ' / 5'} sur ${it.length} séance(s)` }; });
    const fOpt = { w: 420, max: 5, fmt: v => nf(v, 2), ref: feelAvg, refLabel: `moyenne ${nf(feelAvg, 2)}` };
    if (!F.length) ['#feel-dow', '#feel-rest', '#feel-tag', '#feel-month'].forEach(id => $(id).innerHTML = EMPTY);
    else {
      $('#feel-dow').innerHTML = Charts.hbar(grpRows(JOURS_L.map((j, i) => ({ label: j, items: S.filter(s => s.dow === i) }))), fOpt);
      $('#feel-rest').innerHTML = Charts.hbar(grpRows([0, 1, 2, 3].map(r => ({ label: r < 3 ? `${r} jour${r > 1 ? 's' : ''}` : '3 jours et +', items: S.filter(s => s.rest != null && (r < 3 ? s.rest === r : s.rest >= 3)) }))), fOpt);
      $('#feel-tag').innerHTML = Charts.hbar(grpRows(tagsUsed.map(t => ({ label: t, items: S.filter(s => s.tag === t) }))), fOpt);
      const weekly = days <= 120, mm = new Map();
      F.forEach(s => { const d = new Date(s.t), k = weekly ? monday(s.t) + 3 * DAY : Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 15); if (!mm.has(k)) mm.set(k, []); mm.get(k).push(s.feel); });
      const pts = [...mm.entries()].sort((a, b) => a[0] - b[0]).map(([k, a]) => ({ x: k, v: avg(a), tip: `${weekly ? 'Semaine du ' + fmtS(k - 3 * DAY) : MOIS_L[new Date(k).getUTCMonth()] + ' ' + new Date(k).getUTCFullYear()} : ${nf(avg(a), 2)} / 5 (${a.length} séances)` }));
      $('#feel-month-title').textContent = weekly ? 'Sensation moyenne par semaine' : 'Sensation moyenne par mois';
      $('#feel-month').innerHTML = Charts.line(pts, { w: 420, h: 220, yMin: 1, trend: pts.map((p, i) => ({ x: p.x, v: avg(pts.slice(Math.max(0, i - 2), i + 3).map(q => q.v)) })), fmt: v => nf(v, 1) });
    }
    renderAnecdotes(S, weeks, feelAvg, tagsUsed);
  }

  /* ---------- heatmap ---------- */
  function heatSvg(from, to, big) {
    const cs = big ? 22 : 12, g = big ? 4 : 3, L = 30, T = 18;
    const start = monday(from), nW = Math.ceil((to - start + DAY) / (7 * DAY));
    const W = L + nW * (cs + g), H = T + 7 * (cs + g);
    let s = `<svg viewBox="0 0 ${W} ${H}" style="max-width:${W * (big ? 1.4 : 1.6)}px;min-width:${Math.min(W, 620)}px">`;
    [0, 2, 4, 6].forEach(d => s += `<text x="${L - 6}" y="${T + d * (cs + g) + cs - 2}" text-anchor="end">${JOURS[d]}</text>`);
    let lastCol = -9, lastM = -1;
    for (let i = 0; i < nW; i++) {
      const firstDay = Math.max(from, start + i * 7 * DAY), m = new Date(firstDay).getUTCMonth();
      if (m !== lastM && i - lastCol >= 3) { s += `<text x="${L + i * (cs + g)}" y="${T - 6}">${MOIS[m]}</text>`; lastCol = i; }
      lastM = m;
      for (let d = 0; d < 7; d++) {
        const t = start + (i * 7 + d) * DAY; if (t < from || t > to) continue;
        const list = byDay.get(t), se = list && list[0], x = L + i * (cs + g), y = T + d * (cs + g);
        const note = list && list.map(z => z.note).filter(Boolean).join(' · ');
        const tipTxt = se ? `${fmt(t)}\n${list.map(z => `${z.tag}${z.feel != null ? ' · sensation ' + nf(z.feel, z.feel % 1 ? 1 : 0) + '/5' : ''}`).join('\n')}${note ? '\n« ' + note + ' »' : ''}` : `${fmt(t)}\nRepos`;
        s += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" rx="${big ? 4 : 2.5}" fill="${se ? 'var(--accent)' : 'var(--cell-empty)'}" ${note ? 'stroke="var(--series-2)" stroke-width="2"' : ''} data-tip="${esc(tipTxt)}" data-day="${t}" style="cursor:${se ? 'pointer' : 'default'}"/>`;
        if (big) s += `<text x="${x + cs / 2}" y="${y + cs / 2 + 4}" text-anchor="middle" style="font-size:10px;fill:${se ? 'var(--accent-ink)' : 'var(--text-secondary)'};pointer-events:none">${new Date(t).getUTCDate()}</text>`;
      }
    }
    return s + '</svg>';
  }
  function renderHeat(from, to, days) {
    let html = '';
    if (days > 400) {
      for (let y = new Date(to).getUTCFullYear(); y >= new Date(from).getUTCFullYear(); y--) {
        const a = Math.max(from, Date.UTC(y, 0, 1)), b = Math.min(to, Date.UTC(y, 11, 31));
        const n = sessions.filter(s => s.t >= a && s.t <= b).length;
        html += `<div class="heat-year"><div class="yl">${y} <span class="sub">· ${plural(n, 'séance')}</span></div>${heatSvg(a, b)}</div>`;
      }
    } else html = heatSvg(from, to, days <= 100);
    const hs = $('#heat'); hs.innerHTML = html;
    requestAnimationFrame(() => { hs.scrollLeft = hs.scrollWidth; });
  }
  const setsTxt = e => {
    if (!e.detail || !e.detail.length) return '';
    return e.detail.map(g => (g.w ? kg(g.w) + ' × ' : '× ') + g.sets + (g.reps && g.reps !== Parser.DEFAULT_REPS ? ` (${g.reps} rép.)` : '')).join(' · ');
  };
  function showDetail(t) {
    const list = t && byDay.get(t);
    if (!list) { $('#detail').innerHTML = '<span class="sub">Aucune séance sur cette période.</span>'; return; }
    $('#detail').innerHTML = list.map(s => {
      let lastSS = 0, body = '';
      s.cardios.forEach(c => { body += `<li class="ex-line">${c.type === 'Rameur' ? '🚣' : c.type === 'Course' ? '🏃' : '🚶'} ${esc(c.label)} <span class="sets">${[c.km != null ? nf(c.km * 1000, 0) + ' m' : '', c.min != null ? nf(c.min, 0) + ' min' : '', c.floors ? c.floors + ' étages' : ''].filter(Boolean).join(' en ')}</span></li>`; });
      s.ex.forEach(e => {
        if (e.superset && e.superset !== lastSS) body += `<li class="ss-l">⟲ Super set</li>`;
        lastSS = e.superset;
        body += `<li class="ex-line${e.superset ? ' ss' : ''}">${esc(e.n)} <span class="sets">${esc(setsTxt(e))}</span>${e.note ? ` <span class="pill">${esc(e.note)}</span>` : ''}</li>`;
      });
      return `<div style="margin-bottom:6px"><b>${fmt(t)}</b> <span class="pill" style="border-color:${TAGCOL[s.tag]}">${s.tag}</span>${s.feel != null ? `<span class="pill">Sensation ${nf(s.feel, s.feel % 1 ? 1 : 0)}/5</span>` : '<span class="pill">Sensation non notée</span>'}${s.rest != null ? `<span class="pill">${s.rest} j de repos avant</span>` : ''}
        <ul>${body}</ul>${s.note ? `<div class="note warn">📝 Remarque : « ${esc(s.note)} »</div>` : ''}</div>`;
    }).join('');
  }
  $('#heat').addEventListener('click', e => { const r = e.target.closest('[data-day]'); if (r) showDetail(+r.dataset.day); });

  /* ---------- régularité ---------- */
  function renderReg(S, from, to, weeks) {
    const g = GRAN; let d;
    if (g === 'week') d = weeks.map(x => ({ label: fmtS(x.w).slice(0, 5), v: x.n, tip: `Semaine du ${fmtS(x.w)} : ${x.n} séance(s)` }));
    else {
      const map = new Map();
      const key = t => {
        const dd = new Date(t), y = dd.getUTCFullYear(), m = dd.getUTCMonth();
        if (g === 'year') return [String(y), String(y)];
        if (g === 'quarter') return [`${y}-${Math.floor(m / 3)}`, `T${Math.floor(m / 3) + 1} ${String(y).slice(2)}`];
        return [`${y}-${String(m + 1).padStart(2, '0')}`, `${MOIS[m]} ${String(y).slice(2)}`];
      };
      for (let t = from; t <= to; t += DAY) { const [k, l] = key(t); if (!map.has(k)) map.set(k, { label: l, v: 0 }); }
      S.forEach(s => { map.get(key(s.t)[0]).v++; });
      d = [...map.values()].map(x => ({ ...x, tip: `${x.label} : ${x.v} séances` }));
    }
    $('#reg-chart').innerHTML = Charts.bar(d, { h: 240, valueLabels: true });
    $('#reg-sub').textContent = { year: 'Par année.', quarter: 'Par trimestre.', month: 'Par mois.', week: 'Par semaine (du lundi au dimanche).' }[g] + ' Les périodes partielles (début et fin) sont comptées telles quelles.';
  }
  $('#reg-gran').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { GRAN = b.dataset.g; renderAll(); } });

  /* ---------- tags empilés ---------- */
  function renderTagStack(S, days, tagsUsed) {
    if (!S.length) { $('#tag-stack').innerHTML = EMPTY; return; }
    const byQ = days > 400, qs = new Map();
    S.forEach(s => { const d = new Date(s.t), k = byQ ? `T${Math.floor(d.getUTCMonth() / 3) + 1} ${String(d.getUTCFullYear()).slice(2)}` : `${MOIS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`; if (!qs.has(k)) qs.set(k, {}); qs.get(k)[s.tag] = (qs.get(k)[s.tag] || 0) + 1; });
    $('#tag-stack').innerHTML = Charts.stack([...qs.entries()], tagsUsed.map(t => ({ key: t, color: TAGCOL[t] })));
  }

  /* ---------- progression ---------- */
  function renderProg(S) {
    const cnt = new Map(); S.forEach(s => s.ex.forEach(e => { if (e.w) cnt.set(e.n, (cnt.get(e.n) || 0) + 1); }));
    const names = [...cnt.keys()].sort((a, b) => a.localeCompare(b, 'fr'));
    if (!names.includes(EXSEL)) EXSEL = names.slice().sort((a, b) => cnt.get(b) - cnt.get(a))[0] || null;
    $('#ex-select').innerHTML = names.map(n => `<option value="${esc(n)}" ${n === EXSEL ? 'selected' : ''}>${esc(n)} (${cnt.get(n)})</option>`).join('');
    const pts = S.flatMap(s => s.ex.filter(e => e.n === EXSEL && e.w).map(e => ({ x: s.t, v: e.w, tip: `${fmtS(s.t)} : ${setsTxt(e)}` })));
    const trend = pts.map((p, i) => ({ x: p.x, v: avg(pts.slice(Math.max(0, i - 4), i + 5).map(q => q.v)) }));
    $('#prog-chart').innerHTML = Charts.line(pts, { trend, fmt: v => Math.round(v) + ' kg' });
  }
  $('#ex-select').onchange = e => { EXSEL = e.target.value; renderAll(); };

  function renderCardio(S) {
    const row = CTYPE === 'Rameur';
    const C = S.flatMap(s => s.cardios.filter(c => c.type === CTYPE).map(c => ({ t: s.t, c })));
    const pace = c => row ? c.min * 60 / (c.km * 2) : c.min * 60 / c.km;   // s / 500 m (rameur) ou s / km (course)
    const withKm = C.filter(x => x.c.km), withPace = C.filter(x => x.c.km && x.c.min);
    const totKm = sum(withKm.map(x => x.c.km)), totMin = Math.round(sum(C.map(x => x.c.min)));
    $('#cardio-kpis').innerHTML = C.length ? `<span><b>${C.length}</b>séances</span><span><b>${nf(totKm, 1)} km</b>cumulés</span><span><b>${Math.floor(totMin / 60)} h ${String(totMin % 60).padStart(2, '0')}</b>au total</span><span><b>${withPace.length ? mmss(avg(withPace.map(x => pace(x.c)))) : '—'}</b>allure moyenne ${row ? '/ 500 m' : '/ km'}</span><span><b>${withKm.length ? nf(Math.max(...withKm.map(x => x.c.km)), 2) + ' km' : '—'}</b>plus longue séance</span>` : '';
    const src = CMET === 'dist' ? withKm : withPace;
    const pts = src.map(({ t, c }) => ({ x: t, v: CMET === 'dist' ? c.km * 1000 : pace(c), tip: `${fmtS(t)} · ${c.label}\n${nf(c.km * 1000, 0)} m${c.min ? ` en ${nf(c.min, 0)} min · ${mmss(pace(c))} ${row ? '/ 500 m' : '/ km'}` : ''}` }));
    const trend = pts.map((p, i) => ({ x: p.x, v: avg(pts.slice(Math.max(0, i - 6), i + 7).map(q => q.v)) }));
    $('#cardio-chart').innerHTML = Charts.line(pts, { h: 240, trend, fmt: CMET === 'dist' ? v => Math.round(v) + ' m' : mmss });
    const missing = C.length - src.length;
    $('#cardio-note').textContent = (CMET === 'dist' ? 'Distance par séance.' : `Allure en min ${row ? 'pour 500 m' : 'par km'} : plus bas = plus rapide.${row ? '' : ' Le tapis et la course extérieure sont regroupés.'}`) + (missing > 0 ? ` ${plural(missing, 'séance')} sans ${CMET === 'dist' ? 'distance' : 'distance ou durée'} ne ${missing > 1 ? 'sont' : 'est'} pas tracée${missing > 1 ? 's' : ''}.` : '');
  }
  $('#cardio-type').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { CTYPE = b.dataset.c; segOn($('#cardio-type'), b); renderAll(); } });
  $('#cardio-m').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { CMET = b.dataset.m; segOn($('#cardio-m'), b); renderAll(); } });

  /* ---------- anecdotes ---------- */
  function renderAnecdotes(S, weeks, feelAvg, tagsUsed) {
    if (S.length < 5) { $('#anecdotes').innerHTML = '<div class="sub">Pas assez de séances sur cette période pour des anecdotes.</div>'; return; }
    const A = [];
    const F = S.filter(s => s.feel != null);
    const dows = JOURS_L.map((j, i) => ({ j, it: F.filter(s => s.dow === i) })).filter(x => x.it.length >= 5).map(x => ({ ...x, v: avg(x.it.map(s => s.feel)) })).sort((a, b) => b.v - a.v);
    if (dows.length && feelAvg != null) A.push(['📆', `Votre meilleur jour : <b>${dows[0].j}</b>, avec ${nf(dows[0].v, 2)} / 5 de sensation moyenne (${dows[0].v >= feelAvg ? '+' : ''}${nf(dows[0].v - feelAvg, 2)} par rapport à votre moyenne).`, `Sur ${dows[0].it.length} séances`]);
    const mo = new Map(); S.forEach(s => { const d = new Date(s.t), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); mo.set(k, (mo.get(k) || 0) + 1); });
    const [bk, bv] = [...mo.entries()].sort((a, b) => b[1] - a[1])[0];
    A.push(['🏃', `Votre mois le plus chargé : <b>${MOIS_L[bk % 12]} ${Math.floor(bk / 12)}</b>, avec ${bv} séances.`, 'Comptage']);
    let best = 0, cur = 0, end = null; weeks.forEach(x => { if (x.n >= 1) { cur++; if (cur > best) { best = cur; end = x.w; } } else cur = 0; });
    A.push(['🔥', `Votre plus longue série : <b>${best} semaine(s)</b> d'affilée avec au moins une séance${end ? `, jusqu'à la semaine du ${fmtS(end)}` : ''}.`, 'Semaines du lundi au dimanche']);
    const gap = S.reduce((b, s) => s.rest != null && s.rest > b.rest ? s : b, { rest: -1 });
    if (gap.rest > 0) A.push(['😴', `Votre plus longue pause : <b>${gap.rest} jours</b>, avant la séance du ${fmtS(gap.t)}.${gap.feel != null ? ` Sensation au retour : ${nf(gap.feel, 0)}/5.` : ''}`, 'Écart entre deux séances']);
    const r0 = F.filter(s => s.rest === 0), r1 = F.filter(s => s.rest === 1);
    if (r0.length >= 3 && r1.length >= 3) A.push(['⚖️', `Après <b>1 jour de repos</b>, vos séances sont notées ${nf(avg(r1.map(s => s.feel)), 2)} / 5, contre ${nf(avg(r0.map(s => s.feel)), 2)} / 5 sans repos.`, `Petits échantillons (${r1.length} et ${r0.length} séances) : prudence`]);
    const km = type => sum(S.flatMap(s => s.cardios.filter(c => c.type === type && c.km).map(c => c.km)));
    const row = km('Rameur'), run = km('Course');
    if (row + run > 0) A.push(['🚣', `Vous avez ramé <b>${nf(row, 0)} km</b> et couru <b>${nf(run, 0)} km</b>, soit ${nf((row + run) / 42.195, 1)} marathon(s) en échauffement.`, 'Somme des distances de cardio notées']);
    const tagF = tagsUsed.map(t => ({ t, it: F.filter(s => s.tag === t) })).filter(x => x.it.length >= 5).map(x => ({ ...x, v: avg(x.it.map(s => s.feel)) })).sort((a, b) => b.v - a.v);
    if (tagF.length > 1) A.push(['🏷️', `Les séances <b>${tagF[0].t}</b> sont les mieux notées (${nf(tagF[0].v, 2)} / 5), les séances ${tagF[tagF.length - 1].t} les moins bien (${nf(tagF[tagF.length - 1].v, 2)}).`, 'Corrélation, pas causalité']);
    const rare = JOURS_L.map((j, i) => ({ j, n: S.filter(s => s.dow === i).length })).sort((a, b) => a.n - b.n)[0];
    A.push(['🗓️', `Votre jour le plus rare : le <b>${rare.j}</b> (${plural(rare.n, 'séance')} sur la période).`, 'Comptage par jour']);
    const exC = new Map(); S.forEach(s => s.ex.forEach(e => exC.set(e.n, (exC.get(e.n) || 0) + 1)));
    const fav = [...exC.entries()].sort((a, b) => b[1] - a[1])[0];
    if (fav) A.push(['💪', `Votre exercice fétiche : <b>${esc(fav[0])}</b>, présent dans ${fav[1]} séances (${Math.round(100 * fav[1] / S.length)} %).`, 'Exercices regroupés automatiquement']);
    $('#anecdotes').innerHTML = A.map(([k, p, src]) => `<div class="anec"><div class="k">${k}</div><p>${p}</p><div class="src">${src}</div></div>`).join('');
  }

  /* ---------- citations ---------- */
  const qi = Math.floor(Math.random() * QUOTES.length), q = QUOTES[qi], q2 = QUOTES[(qi + 1) % QUOTES.length];
  $('#quote1').innerHTML = `<blockquote>“${esc(q[0])}”</blockquote><cite>— ${esc(q[1])}</cite>`;
  $('#quote2').innerHTML = `<blockquote>“${esc(q2[0])}”</blockquote><cite>— ${esc(q2[1])}</cite>`;

  /* ---------- démarrage ---------- */
  let saved = '';
  try { saved = localStorage.getItem(STORE) || ''; } catch (err) { setStatus('⚠️ Le stockage du navigateur est désactivé : le journal ne sera pas conservé.'); }
  ta.value = saved;
  process(saved);
  showTab(saved.trim() ? 'overview' : 'import');
  if (saved.trim()) setStatus('✓ Journal rechargé depuis ce navigateur.', true);
})();
