/* Journal d'exemple FICTIF, généré au chargement (aucune vraie séance ici).
 * Sert au bouton « Essayer avec un exemple ». */
(function (root) {
  'use strict';
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function sampleJournal(today) {
    const R = rng(7), DAY = 864e5;
    const d0 = new Date(today), end = Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) - DAY;
    const start = end - 300 * DAY;
    const pad = n => String(n).padStart(2, '0');
    const pick = a => a[Math.floor(R() * a.length)];
    const W = (base, prog) => Math.round(base * (1 + prog * 0.25) + (R() - 0.5) * 3);
    const plans = {
      Push: p => [`Developpé couché haltère ${W(16, p)}kg×4 (8 rep)`, `Shoulder press haltere ${W(10, p)}kg×4`, 'Super set', '- Dips sur banc ×4', `- elevation laterale haltere ${W(4, p)}kg×4`],
      Pull: p => [`Tirage horizontal poulie haute ${W(32, p)}kg×4 (10rep)`, 'Super set', `- extension triceps poulie haute ${W(20, p)}kg×2 ${W(16, p)}kg×2`, `- face pull ${W(25, p)}kg×4`, `Curl biceps haltère ${W(9, p)}kg×4`],
      Legs: p => [`Leg extension ${W(30, p)}kg×4`, `Seated leg curl ${W(30, p)}kg×4`, `Leg press ${W(50, p)}kg×3 ensuite ${W(60, p)}kg×1`, 'Super set', '- Back extension ×3', '- Mollet ×3'],
      Full: p => [`Tirage vertical ${W(40, p)}kg×4`, `Chest press ${W(25, p)}kg×4`, `Squat bulgare ${W(6, p)}kg×3`, 'Gainage'],
    };
    const cycle = ['Pull', 'Push', 'Legs'];
    const out = ['Journal sport (exemple fictif)', ''];
    let k = 0;
    for (let t = start; t <= end; t += DAY) {
      const dow = (new Date(t).getUTCDay() + 6) % 7;
      if (t > start + 120 * DAY && t < start + 145 * DAY) continue;           // une pause, pour l'exemple
      if (R() > [0.35, 0.1, 0.55, 0.15, 0.5, 0.2, 0.55][dow]) continue;
      const p = (t - start) / (end - start);
      const type = R() < 0.12 ? 'Full' : cycle[k++ % 3];
      const d = new Date(t);
      out.push(`${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`);
      if (R() < 0.8) out.push(R() < 0.55 ? `Rameur ${Math.round(1000 + p * 500 + R() * 300)}m ${Math.round(5 + R() * 2)}min` : `Tapis de course ${Math.round(15 + R() * 15) * 100}m ${Math.round(12 + R() * 8)}min`);
      out.push(...plans[type](p));
      const feel = Math.max(1, Math.min(5, Math.round(3.6 + (dow === 6 ? 0.5 : 0) + (R() - 0.5) * 2)));
      out.push(`Sensation ${feel}/5${R() < 0.06 ? ' ' + pick(['fatigué', 'reprise', 'salle bondée']) : ''}`, '', '---', '');
    }
    return out.join('\n');
  }
  root.sampleJournal = sampleJournal;
})(typeof window !== 'undefined' ? window : globalThis);
