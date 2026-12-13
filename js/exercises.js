/* Dictionnaire des exercices : texte libre → nom canonique + famille.
 * Familles : push, pull, legs (comptées pour le tag de séance), core, cardio, other.
 * « acc » = exercice d'accessoire (biceps, triceps, mollets, fessiers) : il pèse moitié
 * moins dans le calcul du tag, pour qu'un triceps en fin de séance de tirage ne la fasse
 * pas basculer.
 * Aucune donnée personnelle ici : uniquement des noms d'exercices génériques. */
(function (root) {
  'use strict';

  /** minuscules, sans accents, ponctuation → espace */
  function normalize(s) {
    return String(s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[’']/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  /* Vocabulaire connu : sert à corriger les fautes mot par mot (Levenshtein). */
  const VOCAB = ('tirage vertical horizontal horizontale haltere halteres poulie haute basse triceps biceps ' +
    'extension elevation elevations laterale laterales lateral developpe couche couchee shoulder press squat bulgare ' +
    'mollet mollets fessier fessiers curl marteau rameur rowing tapis course dips pompe pompes gainage planche ' +
    'abdos etirement etirements suspension barre scapular pull ups up traction tractions negative assistee assiste ' +
    'inverted leg seated prone assis deadlift souleve soulevee terre roumain roumaine equilibrage machine guidee ' +
    'libre chest converging facepull face sensation sensations escalier marche balade jambe jambes seule prise ' +
    'neutre large etroite supination pronation pectoral abductor shrugs avant bras menton inclinee debout banc ' +
    'unilateral back hanging knee raise low row lat down push pushdown militaire quadriceps exercice exercices ' +
    'running jogging footing velo').split(' ');
  const VOCAB_SET = new Set(VOCAB);

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1);
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      [prev, cur] = [cur, prev];
    }
    return prev[n];
  }

  /** Corrige chaque mot inconnu vers le mot du vocabulaire le plus proche. */
  function correctWords(norm) {
    const fixes = [];
    const words = norm.split(' ').map(w => {
      if (w.length < 4 || VOCAB_SET.has(w) || /\d/.test(w)) return w;
      const maxD = w.length >= 7 ? 2 : 1;
      let best = null, bestD = maxD + 1;
      for (const v of VOCAB) {
        if (Math.abs(v.length - w.length) > maxD) continue;
        const d = levenshtein(w, v);
        if (d < bestD) { bestD = d; best = v; }
      }
      if (best) { fixes.push([w, best]); return best; }
      return w;
    });
    return { text: words.join(' '), fixes };
  }

  /* Règles : la première qui correspond l'emporte. [regex, nom canonique, famille, accessoire?, type cardio] */
  const RULES = [
    // --- cardio ---
    [/\b(haltere|bucheron)\b.*\browing\b|\browing\b.*\b(haltere|bucheron)\b/, 'Tirage horizontal haltère', 'pull'],
    [/\b(rameur|rowing|row machine)\b/, 'Rameur', 'cardio', false, 'Rameur'],
    [/\btapis (de )?course\b|^tapis\b(?!.*\b(abdos|fessiers?)\b)/, 'Course à pied', 'cardio', false, 'Course'],
    [/\b(course|running|jogging|footing)\b/, 'Course à pied', 'cardio', false, 'Course'],
    [/\bescalier/, 'Escalier', 'cardio', false, 'Autre'],
    [/\b(marche|balade|randonnee|velo)\b/, 'Marche', 'cardio', false, 'Autre'],
    [/^etirements?\b/, 'Étirements / équilibre', 'other'],
    // --- jambes (avant le reste : « leg extension », « mollet sur leg press ») ---
    [/\bleg extension\b/, 'Leg extension', 'legs'],
    [/\b(prone|allonge)\b.*\bcurl\b|\bprone\b/, 'Leg curl allongé', 'legs'],
    [/\bleg curl\b|\bseated leg\b|\bassis leg\b/, 'Leg curl assis', 'legs'],
    [/\b(mollet|mollets|calf|calves)\b/, 'Mollets', 'legs', true],
    [/\b(deadlift|souleve|soulevee)\b|\bterre roumain/, 'Soulevé de terre roumain', 'legs'],
    [/\bleg press\b/, 'Leg press', 'legs'],
    [/\bbulgare\b|\bjambes? seule\b/, 'Squat bulgare', 'legs'],
    [/\bsquat\b.*\bguidee\b/, 'Squat barre guidée', 'legs'],
    [/\bsquat\b.*\blibre\b/, 'Squat barre libre', 'legs'],
    [/\bsquat\b/, 'Squat poids du corps', 'legs'],
    [/\b(fessier|fessiers|hip thrust|glute)\b/, 'Fessiers au sol', 'legs', true],
    [/\babductor|abducteur/, 'Abducteurs', 'legs', true],
    // --- tirage ---
    [/\bscapul/, 'Scapular pull-up', 'pull'],
    [/\binverted\b/, 'Inverted row', 'pull'],
    [/\bface ?pull\b|\bfacepull\b|\brear delt\b/, 'Face pull', 'pull'],
    [/\bsuspension\b|\bdead hang\b/, 'Suspension barre', 'core'],
    [/\bhanging knee\b/, 'Abdos / gainage', 'core'],
    [/\btirage (vertical|verticale)\b|\blat pull\b|\bpull ?down\b|\bvertical (pull|traction)/, 'Tirage vertical', 'pull'],
    [/\b(pull ?ups?|tractions?)\b/, 'Tractions', 'pull'],
    [/\btirage menton\b/, 'Tirage menton', 'pull'],
    [/\b(low row|seated row)\b|\btirage horizont\w*\b.*\bpoulie basse\b/, 'Tirage horizontal poulie basse', 'pull'],
    [/\btirage\b.*\bpoulie\b/, 'Tirage horizontal poulie haute', 'pull'],
    [/\btirage\b.*\bmachine\b/, 'Tirage horizontal machine', 'pull'],
    [/\btirage\b/, 'Tirage horizontal haltère', 'pull'],
    [/\bshrugs?\b/, 'Shrugs', 'pull', true],
    [/\bavant bras\b/, 'Avant-bras', 'pull', true],
    [/\bmarteau\b/, 'Curl marteau', 'pull', true],
    [/\barm curl\b/, 'Curl biceps machine', 'pull', true],
    [/\b(biceps|curl)\b.*\bpoulie\b|\bpoulie\b.*\b(biceps|curl)\b/, 'Curl biceps poulie', 'pull', true],
    [/\b(biceps|curl)\b.*\bbarre\b|\bbarre z\b/, 'Curl biceps barre', 'pull', true],
    [/\b(biceps|curl)\b/, 'Curl biceps haltères', 'pull', true],
    // --- poussée ---
    [/\btriceps\b.*\bhaltere\b|\bhaltere\b.*\btriceps\b/, 'Extension triceps haltère', 'push', true],
    [/\btriceps\b|\bpush ?down\b|\bpushdown\b|\bextension\b.*\bpoulie\b|\bpoulie\b.*\bextension\b|\barm extension\b/, 'Extension triceps poulie', 'push', true],
    [/\bdips\b.*\bbanc\b/, 'Dips sur banc', 'push'],
    [/\bdips\b/, 'Dips', 'push'],
    [/\b(chest press|supine press|pectoral|pec deck)\b/, 'Chest press', 'push'],
    [/\bdeveloppe\b.*\bbarre\b/, 'Développé couché barre', 'push'],
    [/\bdeveloppe\b.*\binclinee\b/, 'Développé incliné haltères', 'push'],
    [/\bdeveloppe\b|\bbench\b/, 'Développé couché haltères', 'push'],
    [/\b(pompe|pompes|push ?ups?)\b/, 'Pompes', 'push'],
    [/\bshoulder press\b.*\bmachine\b/, 'Shoulder press machine', 'push'],
    [/\bshoulder press\b.*\bhalteres?\b|\bhalteres?\b.*\bshoulder press\b|\bdumbbell shoulder\b/, 'Shoulder press haltères', 'push'],
    [/\bshoulder press\b|\bdeveloppe militaire\b/, 'Shoulder press machine', 'push'],
    [/\belevations?\b|\blaterales?\b/, 'Élévations latérales', 'push'],
    // --- gainage, mobilité ---
    [/\b(abdos|gainage|planche|crunch|freestyle)\b/, 'Abdos / gainage', 'core'],
    [/\bback extension\b|\blombaires?\b/, 'Back extension', 'core'],
    [/\b(etirement|etirements|stretching|equilibrage|mobilite|mur)\b/, 'Étirements / équilibre', 'other'],
  ];

  /**
   * Reconnaît un exercice.
   * @returns {null | {name, family, acc, cardio, fixes}}
   */
  function match(raw) {
    const norm = normalize(raw);
    if (!norm) return null;
    const tryRules = text => {
      for (const [re, name, family, acc, cardio] of RULES) if (re.test(text)) return { name, family, acc: !!acc, cardio: cardio || null };
      return null;
    };
    let r = tryRules(norm);
    if (r) return Object.assign(r, { fixes: [] });
    const c = correctWords(norm);
    if (c.fixes.length) {
      r = tryRules(c.text);
      if (r) return Object.assign(r, { fixes: c.fixes });
    }
    return null;
  }

  const FAMILY_LABEL = { push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Gainage', cardio: 'Cardio', other: 'Autre' };

  const api = { normalize, levenshtein, correctWords, match, RULES, FAMILY_LABEL };
  root.Exercises = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
