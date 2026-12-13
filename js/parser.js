/* Lecture du journal : texte → séances + alertes. Fonctions pures, sans DOM.
 * Règles de lecture : voir CLAUDE.md, section « Format du journal ». */
(function (root) {
  'use strict';
  const Ex = root.Exercises || (typeof require !== 'undefined' ? require('./exercises.js') : null);

  const DAY = 864e5;
  const DEFAULT_REPS = 10;
  const DEFAULT_SETS = 4;

  const pad = n => String(n).padStart(2, '0');
  const fmtDate = t => { const d = new Date(t); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
  const num = s => parseFloat(String(s).replace(',', '.'));
  const clean = s => String(s).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();

  /* ---------- Reconnaissance des lignes ---------- */
  const RE_SEPARATOR = /^[^\p{L}\p{N}]+$/u;
  const RE_HEADER = /^#*\s*journal\b/i;
  const RE_DATE = /^[#\s]*(\d{1,2})\s*[\/.]\s*(\d{1,2})\s*[\/.]\s*(\d{2,4})(?!\d)\s*(.*)$/;
  const RE_SUPERSET = /^super\s*-?\s*sets?\b\s*:?\s*(.*)$/i;
  const RE_BULLET = /^[-*•·]\s*/;

  /** « Sensation 4/5 », « Sensations : 4 », « -------- sensation : 5/5 », « Senstation 3/5 » */
  function parseSensation(line) {
    const l = line.replace(/^[\s\-_=*#~•]+/, '');
    const m = l.match(/^([a-zA-Zéè]+)\s*:?\s*(\d+(?:[.,]5)?)\s*(?:\/\s*(\d+))?\s*(.*)$/);
    if (!m) return null;
    const w = Ex.normalize(m[1]);
    if (!/^sens/.test(w) && Ex.levenshtein(w, 'sensation') > 2 && Ex.levenshtein(w, 'sensations') > 2) return null;
    let v = num(m[2]);
    if (m[3] && +m[3] !== 5 && +m[3] > 0) v = Math.round((v / +m[3]) * 5 * 2) / 2;
    return { value: v, note: clean(m[4]) };
  }

  /* Jetons de quantité, essayés dans cet ordre à chaque position. */
  const N = '(\\d+(?:[.,]\\d+)?)';
  const X = '\\s*[×xX*]\\s*';
  const TOKENS = [
    ['repsSets', new RegExp(`(\\d+)\\s*-?\\s*r[eé]p\\w*${X}(\\d+)`, 'iy')],
    ['reps', new RegExp(`\\(?\\s*(\\d+)\\s*-?\\s*r[eé]p\\w*\\s*\\)?`, 'iy')],
    ['setsKg', new RegExp(`(\\d+)${X}${N}\\s*(?:kg|kilos?)\\b`, 'iy')],
    ['kgSets', new RegExp(`${N}\\s*(?:kg|kilos?)?${X}(\\d+)(?![\\d.,]|\\s*(?:kg|kilo))`, 'iy')],
    ['sets', new RegExp(`[×xX*]\\s*(\\d+)`, 'iy')],
    ['kg', new RegExp(`${N}\\s*(?:kg|kilos?)\\b`, 'iy')],
    ['km', new RegExp(`${N}\\s*km\\b`, 'iy')],
    ['m', new RegExp(`${N}\\s*m(?:[eè]tres?)?\\b`, 'iy')],
    ['hmin', new RegExp(`(\\d+)\\s*h\\s*(\\d+)?\\s*(?:min)?\\b`, 'iy')],
    ['min', new RegExp(`${N}\\s*(?:min|mn|minutes?)\\b`, 'iy')],
    ['floors', new RegExp(`(\\d+)\\s*[eé]tages?\\b`, 'iy')],
    ['bare', new RegExp(`${N}(?![\\w])`, 'iy')],
  ];
  const RE_QTY_START = /(?:^|[\s(+])(?:\d|[×xX*]\s*\d)/;
  const FILLER = /\b(ensuite|puis|et|avec)\b|\+/gi;

  /** Découpe une ligne d'exercice en nom, groupes de séries, cardio et remarque. */
  function parseExerciseLine(text) {
    // parenthèses sans répétitions → remarque (« (prise étroite) », « ( record ) »)
    const notes = [];
    let body = text.replace(/\(([^)]*)\)/g, (all, inner) => {
      if (/\d\s*-?\s*(r[eé]p|km|m\b|min|kg)/i.test(inner)) return ` ${inner} `;
      if (/^\s*\d+\s*°?\s*$/.test(inner)) return ' ';
      if (clean(inner)) notes.push(clean(inner));
      return ' ';
    });
    const start = body.search(RE_QTY_START);
    let name, rest;
    if (start <= 0) {
      // « 10min rowing » : quantités d'abord, nom ensuite
      name = body.replace(/\d+(?:[.,]\d+)?\s*(?:kg|km|m|min|mn|h|rep\w*)?\b|[×xX*]\s*\d+/gi, ' ').replace(FILLER, ' ');
      name = clean(name); rest = body;
    } else { name = clean(body.slice(0, start)); rest = body.slice(start); }
    name = name.replace(/[:\-–]+$/, '').trim();

    const groups = [], tail = [];
    const cardio = { m: null, min: null, floors: null };
    let i = 0, lastRepsIdx = 0, word = '';
    const flushWord = () => { if (word.trim()) tail.push(word.trim()); word = ''; };
    while (i < rest.length) {
      let hit = null;
      const c = rest[i];
      // un « x » ne démarre une quantité que s'il n'est pas au milieu d'un mot
      const canStart = /[\d(×*]/.test(c) || (/[xX]/.test(c) && !(i > 0 && /[a-z]/i.test(rest[i - 1])));
      if (canStart && (i === 0 || !/[a-z]/i.test(rest[i - 1]) || /[×*]/.test(c))) {
        for (const [type, re] of TOKENS) {
          re.lastIndex = i;
          const m = re.exec(rest);
          if (m && m[0].trim()) { hit = { type, m }; break; }
        }
      }
      if (!hit) { word += rest[i]; i++; continue; }
      flushWord();
      const m = hit.m;
      switch (hit.type) {
        case 'repsSets': groups.push({ w: null, sets: +m[2], reps: +m[1] }); lastRepsIdx = groups.length; break;
        case 'reps': for (let k = lastRepsIdx; k < groups.length; k++) if (groups[k].reps == null) groups[k].reps = +m[1]; lastRepsIdx = groups.length; break;
        case 'setsKg': groups.push({ w: num(m[2]), sets: +m[1], reps: null }); break;
        case 'kgSets': groups.push({ w: num(m[1]), sets: +m[2], reps: null }); break;
        case 'sets': groups.push({ w: null, sets: +m[1], reps: null }); break;
        case 'kg': groups.push({ w: num(m[1]), sets: DEFAULT_SETS, reps: null, setsDefault: true }); break;
        case 'km': cardio.m = num(m[1]) * 1000; break;
        case 'm': cardio.m = num(m[1]); break;
        case 'hmin': cardio.min = (+m[1]) * 60 + (m[2] ? +m[2] : 0); break;
        case 'min': cardio.min = num(m[1]); break;
        case 'floors': cardio.floors = +m[1]; break;
        case 'bare': groups.push({ w: num(m[1]), sets: DEFAULT_SETS, reps: null, setsDefault: true, bare: true }); break;
      }
      i += m[0].length || 1;
    }
    flushWord();
    const tailText = clean(tail.join(' ').replace(FILLER, ' ').replace(/[:;,.]/g, ' '));
    if (tailText && start > 0) notes.push(tailText);
    return { name, groups, cardio, note: notes.join(' · ') };
  }

  /** Tag de séance : famille dominante ; deux familles proches = Full body. */
  function sessionTag(exercises) {
    const score = { push: 0, pull: 0, legs: 0 };
    for (const e of exercises) if (score[e.family] != null) score[e.family] += e.acc ? 0.5 : 1;
    const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
    if (ranked[0][1] === 0) return 'Autre';
    if (ranked[1][1] >= 1 && ranked[1][1] >= 0.5 * ranked[0][1]) return 'Full body';
    return { push: 'Push', pull: 'Pull', legs: 'Legs' }[ranked[0][0]];
  }

  function median(a) { const s = a.slice().sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; }

  /**
   * @param {string} text  journal complet
   * @param {{today?: Date|number}} opts
   * @returns {{sessions: object[], alerts: object[], info: object}}
   */
  function parse(text, opts = {}) {
    const today = opts.today != null ? +opts.today : Date.now();
    const todayUTC = (() => { const d = new Date(today); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); })();
    const lines = String(text || '').split(/\r?\n/);
    const alerts = [];
    const alert = (level, line, msg) => alerts.push({ level, line, msg });
    const sessions = [];
    const fixedNames = new Set();
    let cur = null, superset = 0, inSuperset = false;
    let contentLines = 0, understood = 0;

    const finish = () => {
      if (!cur || cur.discard) { cur = null; return; }
      if (!cur.exercises.length && !cur.cardio.length) {
        alert('e', cur.line, `Séance du ${fmtDate(cur.t)} sans exercice : ignorée.`);
      } else {
        if (cur.feel == null && !cur.badFeel) alert('w', cur.line, `Pas de note de sensation pour la séance du ${fmtDate(cur.t)}.`);
        sessions.push(cur);
      }
      cur = null;
    };

    for (let idx = 0; idx < lines.length; idx++) {
      const ln = idx + 1;
      const l = lines[idx].trim();
      if (!l || RE_SEPARATOR.test(l)) continue;
      if (RE_HEADER.test(l)) { contentLines++; understood++; continue; }
      contentLines++;

      const dm = l.match(RE_DATE);
      if (dm) {
        finish();
        superset = 0; inSuperset = false;
        let d = +dm[1], mo = +dm[2], y = +dm[3];
        if (y < 100) y += 2000;
        const t = Date.UTC(y, mo - 1, d);
        const dt = new Date(t);
        understood++;
        if (dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1 || y < 1990) {
          alert('e', ln, `Date impossible « ${dm[1]}/${dm[2]}/${dm[3]} » : séance ignorée.`);
          cur = { discard: true }; continue;
        }
        const tt = t;
        cur = { t: tt, dateText: `${dm[1]}/${dm[2]}/${dm[3]}`, line: ln, feel: null, feelNote: '', remarks: [], exercises: [], cardio: [] };
        const extra = clean(dm[4]);
        if (extra) cur.remarks.push(extra);
        continue;
      }

      if (!cur) {
        alert('w', ln, `Ligne avant la première date, ignorée : « ${l.slice(0, 60)} ».`);
        continue;
      }
      if (cur.discard) continue;

      const sens = parseSensation(l);
      if (sens) {
        understood++;
        inSuperset = false;
        if (sens.value < 1 || sens.value > 5) {
          alert('w', ln, `Sensation hors de 1 à 5 (« ${l} ») : ignorée.`);
          cur.badFeel = true;
        } else cur.feel = sens.value;
        if (sens.note) { cur.feelNote = sens.note; cur.remarks.push(sens.note); }
        continue;
      }

      const ss = l.match(RE_SUPERSET);
      let body = l, isSuper = false;
      if (ss) {
        understood++;
        superset++; inSuperset = true;
        if (!clean(ss[1])) continue;
        body = ss[1]; isSuper = true;
      } else if (RE_BULLET.test(l)) {
        body = l.replace(RE_BULLET, '');
        isSuper = inSuperset;
      } else inSuperset = false;

      const p = parseExerciseLine(body);
      const ex = Ex.match(p.name || body);
      const hasQty = p.groups.length || p.cardio.m != null || p.cardio.min != null;
      if (!ex) {
        if (hasQty && p.name) {
          understood++;
          alert('w', ln, `Exercice inconnu « ${p.name} » : gardé sans famille.`);
          cur.exercises.push(makeExercise(p, { name: cap(p.name), family: 'other', acc: false }, ln, isSuper ? superset : 0));
        } else {
          alert('w', ln, `Ligne non comprise « ${l.slice(0, 60)} » : gardée comme remarque.`);
          cur.remarks.push(clean(l));
        }
        continue;
      }
      understood++;
      if (ex.fixes.length) {
        const key = Ex.normalize(p.name || body);
        if (!fixedNames.has(key)) { fixedNames.add(key); alert('i', ln, `« ${clean(p.name || body)} » rapproché de ${ex.name}.`); }
      }
      if (ex.cardio) {
        const label = ex.cardio === 'Course' ? (/tapis/i.test(Ex.normalize(body)) ? 'Tapis de course' : 'Course extérieure') : ex.name;
        cur.cardio.push({ kind: ex.cardio, name: ex.name, label, m: p.cardio.m, min: p.cardio.min, floors: p.cardio.floors, line: ln, note: p.note });
      } else {
        cur.exercises.push(makeExercise(p, ex, ln, isSuper ? superset : 0));
      }
    }
    finish();

    // ---------- ordre des dates (dans l'ordre d'écriture) ----------
    checkOrder(sessions, alert);
    for (let i = sessions.length - 1; i >= 0; i--) {
      if (sessions[i].t > todayUTC) { alert('e', sessions[i].line, `Date dans le futur (${fmtDate(sessions[i].t)}) : séance ignorée.`); sessions.splice(i, 1); }
    }
    // ---------- contrôles sur l'ensemble ----------
    sessions.sort((a, b) => a.t - b.t || a.line - b.line);
    const byEx = new Map();
    sessions.forEach(s => s.exercises.forEach(e => { if (e.maxW) { if (!byEx.has(e.name)) byEx.set(e.name, []); byEx.get(e.name).push(e.maxW); } }));
    const med = new Map([...byEx].filter(([, a]) => a.length >= 5).map(([k, a]) => [k, median(a)]));
    sessions.forEach(s => s.exercises.forEach(e => {
      const md = med.get(e.name);
      if (md && e.maxW > 2.5 * md) alert('w', e.line, `Charge inhabituelle : ${e.name} ${e.maxW} kg (médiane de l'exercice : ${md} kg). Faute de frappe ?`);
    }));
    sessions.forEach(s => s.cardio.forEach(c => {
      if (!c.m || !c.min) return;
      const pace = c.kind === 'Rameur' ? c.min * 60 / (c.m / 500) : c.min * 60 / (c.m / 1000);
      if (c.kind === 'Rameur' && (pace < 75 || pace > 360)) alert('w', c.line, `Allure de rameur impossible : ${c.m} m en ${c.min} min.`);
      if (c.kind === 'Course' && (pace < 170 || pace > 1200)) alert('w', c.line, `Allure de course impossible : ${c.m} m en ${c.min} min.`);
    }));
    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i];
      if (i && s.t === sessions[i - 1].t) alert('w', s.line, `Deux séances le ${fmtDate(s.t)} : les deux sont conservées.`);
      s.tag = sessionTag(s.exercises);
      s.rest = i ? Math.round((s.t - sessions[i - 1].t) / DAY) - 1 : null;
      if (s.rest != null && s.rest > 21) alert('i', s.line, `Pause de ${s.rest} jours du ${fmtDate(sessions[i - 1].t)} au ${fmtDate(s.t)}.`);
    }
    alerts.sort((a, b) => (a.line || 0) - (b.line || 0));
    return {
      sessions, alerts,
      info: { contentLines, understood, pct: contentLines ? understood / contentLines : 1, first: sessions.length ? sessions[0].t : null, last: sessions.length ? sessions[sessions.length - 1].t : null },
    };
  }

  /**
   * Repère les dates mal placées : on garde la plus longue suite de dates croissantes
   * (dans l'ordre d'écriture) ; les autres sont hors ordre. Une date hors ordre est corrigée
   * d'un an si cela la remet entre ses voisines, sinon elle est signalée.
   * Ainsi une faute isolée ne fait pas signaler toute la suite du journal.
   */
  function checkOrder(seq, alert) {
    const n = seq.length;
    if (n < 2) return;
    // plus longue sous-suite non décroissante (tri par patience)
    const tails = [], tailIdx = [], prevIdx = new Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      const t = seq[i].t;
      let lo = 0, hi = tails.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (tails[mid] <= t) lo = mid + 1; else hi = mid; }
      tails[lo] = t; tailIdx[lo] = i; prevIdx[i] = lo ? tailIdx[lo - 1] : -1;
    }
    const keep = new Array(n).fill(false);
    for (let k = tailIdx[tails.length - 1]; k >= 0; k = prevIdx[k]) keep[k] = true;
    const shift = (t, dy) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear() + dy, d.getUTCMonth(), d.getUTCDate()); };
    for (let i = 0; i < n; i++) {
      if (keep[i]) continue;
      const s = seq[i];
      let p = i - 1; while (p >= 0 && !keep[p]) p--;
      let q = i + 1; while (q < n && !keep[q]) q++;
      const prev = p >= 0 ? seq[p].t : null, next = q < n ? seq[q].t : null;
      const lo = prev == null ? -Infinity : prev, hi = next == null ? (prev == null ? Infinity : prev + 62 * DAY) : next;
      const cand = [shift(s.t, 1), shift(s.t, -1)].find(c => c >= lo && c <= hi);
      if (cand != null) {
        alert('w', s.line, `« ${s.dateText} » interprétée comme ${fmtDate(cand)} (année incohérente avec les séances voisines).`);
        s.t = cand;
      } else {
        alert('w', s.line, `Date hors de l'ordre chronologique : ${fmtDate(s.t)} est écrite entre le ${prev != null ? fmtDate(prev) : '—'} et le ${next != null ? fmtDate(next) : '—'}. Faute de frappe ?`);
      }
    }
  }

  function cap(s) { s = clean(s); return s.charAt(0).toUpperCase() + s.slice(1); }

  function makeExercise(p, ex, ln, superset) {
    const sets = p.groups.length ? p.groups : [{ w: null, sets: DEFAULT_SETS, reps: null, setsDefault: true }];
    sets.forEach(g => { if (g.reps == null && g.w != null) g.reps = DEFAULT_REPS; });
    const ws = sets.map(g => g.w).filter(w => w != null && w > 0);
    const maxW = ws.length ? Math.max(...ws) : 0;
    const totalSets = sets.reduce((a, g) => a + g.sets, 0);
    const volume = sets.reduce((a, g) => a + (g.w || 0) * g.sets * (g.reps || DEFAULT_REPS), 0);
    return { name: ex.name, family: ex.family, acc: ex.acc, raw: p.name, sets, maxW, totalSets, volume, note: p.note, superset, line: ln };
  }

  const api = { parse, parseExerciseLine, parseSensation, sessionTag, fmtDate, DEFAULT_REPS, DEFAULT_SETS };
  root.Parser = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
