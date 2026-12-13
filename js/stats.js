/* Agrégations, semaines ISO, séries et badges. Fonctions pures, sans DOM. */
(function (root) {
  'use strict';
  const DAY = 864e5;

  /** Lundi (00:00 UTC) de la semaine ISO contenant t. */
  const monday = t => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY;
  /** 0 = lundi … 6 = dimanche */
  const dow = t => (new Date(t).getUTCDay() + 6) % 7;
  const avg = a => { const b = a.filter(v => v != null); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : null; };
  const sum = a => a.reduce((x, y) => x + (y || 0), 0);

  /** Numéro de semaine ISO 8601 : [année ISO, semaine]. */
  function isoWeek(t) {
    const d = new Date(monday(t) + 3 * DAY);           // jeudi de la semaine
    const y = d.getUTCFullYear();
    const firstThu = Date.UTC(y, 0, 4);
    return [y, 1 + Math.round((d - monday(firstThu) - 3 * DAY) / (7 * DAY))];
  }

  /** Séances du parser → objets prêts pour l'affichage. */
  function toView(sessions) {
    return sessions.map(s => ({
      t: s.t, dow: dow(s.t), tag: s.tag, feel: s.feel, rest: s.rest, line: s.line,
      note: s.remarks.join(' · '),
      ex: s.exercises.map(e => ({ n: e.name, w: e.maxW, sets: e.totalSets, family: e.family, note: e.note, superset: e.superset, detail: e.sets, volume: e.volume })),
      cardios: s.cardio.map(c => ({ type: c.kind, name: c.name, label: c.label, km: c.m != null ? c.m / 1000 : null, min: c.min, floors: c.floors, note: c.note })),
    }));
  }

  /** Semaines (lundi) de from à to, avec leur nombre de séances. */
  function weeks(S, from, to) {
    const count = new Map();
    S.forEach(s => { const w = monday(s.t); count.set(w, (count.get(w) || 0) + 1); });
    const out = [];
    for (let w = monday(from); w <= to; w += 7 * DAY) out.push({ w, n: count.get(w) || 0 });
    return out;
  }

  /** Plus longue série de semaines consécutives avec au moins `min` séances. */
  function bestStreak(ws, min) {
    let best = 0, cur = 0;
    ws.forEach(x => { if (x.n >= min) { cur++; best = Math.max(best, cur); } else cur = 0; });
    return best;
  }

  /** Série en cours (la semaine actuelle, pas encore finie, ne la casse pas). */
  function currentStreak(ws, min) {
    let i = ws.length - 1, cur = 0;
    if (i >= 0 && ws[i].n < min) i--;
    for (; i >= 0 && ws[i].n >= min; i--) cur++;
    return cur;
  }

  /**
   * Badges calculés sur tout l'historique, avec leur date d'obtention.
   * @param S séances (vue), triées par date
   * @param today timestamp UTC du jour
   */
  function computeBadges(S, today) {
    const got = {};
    const set = (id, t) => { if (!got[id]) got[id] = t; };
    S.forEach((s, i) => { if ([10, 25, 50, 100, 250, 500].includes(i + 1)) set('n' + (i + 1), s.t); });
    const wk = new Map(); S.forEach(s => { const w = monday(s.t); if (!wk.has(w)) wk.set(w, []); wk.get(w).push(s); });
    let c1 = 0, c2 = 0, b1 = 0, b2 = 0;
    if (S.length) {
      const lastW = monday(today);
      for (let w = monday(S[0].t); w <= lastW; w += 7 * DAY) {
        const l = wk.get(w) || [];
        if (l.length >= 1) { c1++; [6, 12, 26, 52].forEach(k => { if (c1 === k) set('w' + k, l[0].t); }); } else if (w !== lastW) c1 = 0;
        if (l.length >= 2) { c2++; [4, 12, 26].forEach(k => { if (c2 === k) set('g' + k, l[1].t); }); } else if (w !== lastW) c2 = 0;
        b1 = Math.max(b1, c1); b2 = Math.max(b2, c2);
      }
    }
    const mo = new Map();
    S.forEach(s => { const d = new Date(s.t), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); mo.set(k, (mo.get(k) || 0) + 1); if (mo.get(k) === 10) set('m10', s.t); });
    let five = 0;
    S.forEach(s => { if (s.rest != null && s.rest >= 21) set('back', s.t); five = s.feel === 5 ? five + 1 : 0; if (five === 3) set('f5', s.t); });
    const best = {}; let prs = 0;
    S.forEach(s => s.ex.forEach(e => {
      if (!e.w) return;
      if (best[e.n] != null && e.w > best[e.n]) { prs++; if (prs === 1) set('pr1', s.t); if (prs === 10) set('pr10', s.t); if (prs === 25) set('pr25', s.t); }
      best[e.n] = Math.max(best[e.n] || 0, e.w);
    }));
    let row = 0, run = 0;
    S.forEach(s => s.cardios.forEach(c => {
      if (!c.km) return;
      if (c.type === 'Rameur') { row += c.km; if (row >= 42.195) set('row42', s.t); if (row >= 100) set('row100', s.t); }
      else if (c.type === 'Course') { run += c.km; if (run >= 42.195) set('run42', s.t); if (run >= 100) set('run100', s.t); if (run >= 250) set('run250', s.t); }
    }));
    const N = S.length, maxMo = mo.size ? Math.max(...mo.values()) : 0;
    return [
      ['n10', '🥉', '10 séances', 'Premiers pas', N / 10], ['n25', '🎗️', '25 séances', 'Ça devient sérieux', N / 25], ['n50', '🥈', '50 séances', 'Bonne habitude', N / 50],
      ['n100', '🥇', '100 séances', 'Centurion', N / 100], ['n250', '💎', '250 séances', 'Pilier de la salle', N / 250], ['n500', '👑', '500 séances', 'Légende', N / 500],
      ['w6', '🔥', '6 semaines', "6 semaines d'affilée avec au moins 1 séance", b1 / 6], ['w12', '🔥', '12 semaines', "12 semaines d'affilée", b1 / 12],
      ['w26', '🌋', '26 semaines', 'Un semestre sans trou', b1 / 26], ['w52', '☄️', '52 semaines', 'Une année entière sans trou', b1 / 52],
      ['g4', '🎯', '2×/sem. · 4 sem.', 'Objectif tenu 4 semaines de suite', b2 / 4], ['g12', '🎯', '2×/sem. · 12 sem.', 'Objectif tenu 12 semaines de suite', b2 / 12], ['g26', '🏹', '2×/sem. · 26 sem.', 'Objectif tenu 26 semaines de suite', b2 / 26],
      ['m10', '📅', 'Mois parfait', 'Au moins 10 séances dans un mois', maxMo / 10],
      ['back', '🌅', 'Retour gagnant', 'Reprise après une pause de plus de 3 semaines', 0],
      ['f5', '⚡', 'En feu', "3 séances d'affilée à 5/5", 0],
      ['pr1', '🏆', 'Premier record', 'Nouvelle charge max sur un exercice', prs], ['pr10', '🏆', '10 records', '10 nouvelles charges max', prs / 10], ['pr25', '🏆', '25 records', '25 nouvelles charges max', prs / 25],
      ['row42', '🚣', 'Marathon de rame', '42 km cumulés au rameur', row / 42.195], ['row100', '🚣', '100 km de rame', '100 km cumulés au rameur', row / 100],
      ['run42', '🏃', 'Marathon de course', '42 km cumulés en course à pied', run / 42.195], ['run100', '🏃', '100 km de course', '100 km cumulés en course à pied', run / 100], ['run250', '🏃', '250 km de course', '250 km cumulés en course à pied', run / 250],
    ].map(([id, ic, t, s, p]) => ({ id, ic, t, s, date: got[id] || null, p: got[id] ? 1 : Math.min(0.99, Math.max(0, p)) }));
  }

  const api = { DAY, monday, dow, avg, sum, isoWeek, toView, weeks, bestStreak, currentStreak, computeBadges };
  root.Stats = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
