'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.Exercises = require('../js/exercises.js');
const P = require('../js/parser.js');

const TODAY = Date.UTC(2026, 11, 13, 12);
const text = fs.readFileSync(path.join(__dirname, 'fixtures', 'sample-journal.txt'), 'utf8');
const r = P.parse(text, { today: TODAY });
const byDate = d => r.sessions.filter(s => P.fmtDate(s.t) === d);
const hasAlert = (level, re) => r.alerts.some(a => a.level === level && re.test(a.msg));

test('découpage des séances et en-têtes ignorés', () => {
  assert.equal(r.sessions.length, 13);
  assert.equal(P.fmtDate(r.info.first), '02/01/2025');
  assert.equal(P.fmtDate(r.info.last), '02/03/2025');
});

test('variantes de sensation', () => {
  assert.equal(byDate('02/01/2025')[0].feel, 5);          // -------- sensation : 5/5
  assert.equal(byDate('06/01/2025')[0].feel, 4);          // Sensations : 4
  const s = byDate('08/01/2025')[0];
  assert.equal(s.feel, 3);
  assert.deepEqual(s.remarks, ['reprise après une pause']);      // le texte après la note devient une remarque
  assert.equal(byDate('13/01/2025')[1].feel, 4);          // « Sensation 4 » sans /5
});

test('séries : défauts, dégressives, poids du corps, ensuite, répétitions', () => {
  const s1 = byDate('02/01/2025')[0];
  const tv = s1.exercises.find(e => e.name === 'Tirage vertical');
  assert.deepEqual(tv.sets, [{ w: 45, sets: 4, reps: 10, setsDefault: true }]);   // 45kg seul = 4 × 10
  const sp = s1.exercises.find(e => e.name === 'Shoulder press machine');
  assert.equal(sp.totalSets, 4); assert.equal(sp.maxW, 12);                       // 12×1 ensuite 8×3
  const lc = s1.exercises.find(e => e.name === 'Leg curl allongé');
  assert.deepEqual(lc.sets.map(g => [g.w, g.sets]), [[20, 2], [15, 2]]);           // sans « kg »

  const s2 = byDate('06/01/2025')[0];
  const th = s2.exercises.find(e => e.name === 'Tirage horizontal poulie haute');
  assert.equal(th.sets[0].reps, 11); assert.equal(th.note, 'dur');
  const pu = s2.exercises.find(e => e.name === 'Tractions');
  assert.deepEqual(pu.sets, [{ w: null, sets: 3, reps: null }]);                  // ×3 sans charge
  const tri = s2.exercises.find(e => e.name === 'Extension triceps poulie');
  assert.deepEqual(tri.sets.map(g => [g.w, g.sets]), [[20, 2], [15, 1]]);          // dégressive
  assert.ok(tri.superset > 0);

  const s5 = byDate('12/01/2025')[0];
  const sp5 = s5.exercises.find(e => e.name === 'Shoulder press machine');
  assert.deepEqual(sp5.sets.map(g => [g.w, g.sets]), [[10, 3], [15, 1]]);          // 3×10kg 1×15kg
});

test('cardio : distance, durée, ordre libre', () => {
  const c = byDate('02/01/2025')[0].cardio[0];
  assert.equal(c.kind, 'Rameur'); assert.equal(c.min, 10); assert.equal(c.m, null);
  const t = byDate('06/01/2025')[0].cardio[0];
  assert.equal(t.kind, 'Course'); assert.equal(t.label, 'Tapis de course'); assert.equal(t.m, 2000); assert.equal(t.min, 14);
  const t2 = byDate('12/01/2025')[0].cardio[0];
  assert.equal(t2.m, 1000); assert.equal(t2.min, 10);
});

test('tags de séance', () => {
  assert.equal(byDate('02/01/2025')[0].tag, 'Full body');
  assert.equal(byDate('06/01/2025')[0].tag, 'Pull');     // tirage + triceps + face pull + curl = Pull
  assert.equal(byDate('08/01/2025')[0].tag, 'Push');
  assert.equal(byDate('10/01/2025')[0].tag, 'Legs');
});

test('contrôles de cohérence', () => {
  assert.ok(hasAlert('e', /Date impossible « 31\/02\/2025 »/));
  assert.ok(hasAlert('e', /futur/));
  assert.ok(hasAlert('w', /12\/01\/2024 » interprétée comme 12\/01\/2025/));
  assert.ok(hasAlert('w', /Deux séances le 13\/01\/2025/));
  assert.ok(hasAlert('w', /Pas de note de sensation pour la séance du 20\/02\/2025/));
  assert.ok(hasAlert('w', /hors de 1 à 5/));
  assert.ok(hasAlert('w', /Charge inhabituelle : Tirage horizontal poulie haute 380 kg/));
  assert.ok(hasAlert('w', /Ligne non comprise « Truc inconnu sans chiffre »/));
  assert.ok(hasAlert('i', /rapproché de Développé couché haltères/));
  assert.ok(hasAlert('i', /Pause de 37 jours/));
  // chaque alerte porte un numéro de ligne
  assert.ok(r.alerts.every(a => Number.isInteger(a.line) && a.line > 0));
});

test('une date isolée mal placée ne fait pas signaler toute la suite', () => {
  const t = ['01/03/2025', '03/03/2025', '05/05/2025', '07/03/2025', '09/03/2025', '11/03/2025']
    .map(d => `${d}\nDips ×3\nSensation 4/5`).join('\n\n');
  const res = P.parse(t, { today: TODAY });
  const order = res.alerts.filter(a => /ordre chronologique/.test(a.msg));
  assert.equal(order.length, 1);
  assert.match(order[0].msg, /05\/05\/2025/);
});

test('dictionnaire : fautes et variantes', () => {
  const m = n => (Exercises.match(n) || {}).name;
  assert.equal(m('elevation laterale haletre'), 'Élévations latérales');
  assert.equal(m('Tricpes extension poulie haute'), 'Extension triceps poulie');
  assert.equal(m('Squad bulgare jambe seule'), 'Squat bulgare');
  assert.equal(m('seared leg curl'), 'Leg curl assis');
  assert.equal(m('Mollet sur leg press'), 'Mollets');
  assert.equal(m('Rowing haltère tirage bûcheron'), 'Tirage horizontal haltère');
  assert.equal(m('Tapis de course'), 'Course à pied');
  assert.equal(m('abdos et fessier sur tapis'), 'Fessiers au sol');
  assert.equal(Exercises.match('Henry quelque chose'), null);
});

test('texte vide', () => {
  const e = P.parse('', { today: TODAY });
  assert.equal(e.sessions.length, 0);
  assert.equal(e.alerts.length, 0);
});
