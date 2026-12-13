'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.Exercises = require('../js/exercises.js');
const P = require('../js/parser.js');
const St = require('../js/stats.js');

const DAY = St.DAY;
const U = (y, m, d) => Date.UTC(y, m - 1, d);

test('semaines ISO : le lundi et le numéro', () => {
  assert.equal(St.monday(U(2026, 12, 13)), U(2026, 12, 7));   // dimanche → lundi précédent
  assert.equal(St.monday(U(2026, 12, 7)), U(2026, 12, 7));
  assert.equal(St.dow(U(2026, 12, 7)), 0);
  assert.equal(St.dow(U(2026, 12, 13)), 6);
  assert.deepEqual(St.isoWeek(U(2026, 1, 1)), [2026, 1]);       // jeudi 1er janvier 2026
  assert.deepEqual(St.isoWeek(U(2027, 1, 1)), [2026, 53]);      // vendredi → semaine 53 de 2026
  assert.deepEqual(St.isoWeek(U(2025, 12, 29)), [2026, 1]);
});

function fake(dates, feel = 4) {
  return dates.map((t, i) => ({ t, dow: St.dow(t), tag: 'Pull', feel, rest: i ? Math.round((t - dates[i - 1]) / DAY) - 1 : null, note: '', ex: [], cardios: [] }));
}

test('séries de semaines', () => {
  // 3 semaines avec 2 séances, une semaine vide, puis 1 semaine avec 1 séance
  const d = [U(2026, 1, 5), U(2026, 1, 7), U(2026, 1, 12), U(2026, 1, 14), U(2026, 1, 19), U(2026, 1, 21), U(2026, 2, 2)];
  const S = fake(d);
  const ws = St.weeks(S, U(2026, 1, 5), U(2026, 2, 8));
  assert.deepEqual(ws.map(w => w.n), [2, 2, 2, 0, 1]);
  assert.equal(St.bestStreak(ws, 1), 3);
  assert.equal(St.bestStreak(ws, 2), 3);
  assert.equal(St.currentStreak(ws, 1), 1);
  // la semaine en cours, encore vide, ne casse pas la série
  const ws2 = St.weeks(S, U(2026, 1, 5), U(2026, 2, 10));
  assert.equal(St.currentStreak(ws2, 1), 1);
});

test('badges : dates d\'obtention', () => {
  const d = []; for (let i = 0; i < 14; i++) { d.push(U(2026, 1, 5) + i * 7 * DAY, U(2026, 1, 7) + i * 7 * DAY); }
  const S = fake(d, 5);
  S[3].ex = [{ n: 'Dips', w: 20 }]; S[5].ex = [{ n: 'Dips', w: 25 }];
  const B = Object.fromEntries(St.computeBadges(S, d.at(-1)).map(b => [b.id, b]));
  assert.equal(B.n10.date, S[9].t);
  assert.equal(B.n25.date, S[24].t);
  assert.equal(B.w6.date, U(2026, 1, 5) + 5 * 7 * DAY);          // 1re séance de la 6e semaine
  assert.equal(B.w12.date, U(2026, 1, 5) + 11 * 7 * DAY);
  assert.equal(B.g4.date, U(2026, 1, 7) + 3 * 7 * DAY);          // 2e séance de la 4e semaine
  assert.equal(B.f5.date, S[2].t);
  assert.equal(B.pr1.date, S[5].t);
  assert.equal(B.n50.date, null);
  assert.ok(B.n50.p > 0.5 && B.n50.p < 1);
});

test('badges : retour après une pause', () => {
  const S = fake([U(2026, 1, 5), U(2026, 2, 10)]);
  const B = Object.fromEntries(St.computeBadges(S, U(2026, 2, 10)).map(b => [b.id, b]));
  assert.equal(B.back.date, U(2026, 2, 10));
});

test('du journal fictif à la vue', () => {
  const text = fs.readFileSync(path.join(__dirname, 'fixtures', 'sample-journal.txt'), 'utf8');
  const V = St.toView(P.parse(text, { today: U(2026, 12, 13) }).sessions);
  assert.equal(V.length, 13);
  assert.equal(V[1].cardios[0].km, 2);
  assert.ok(V.every(s => s.dow >= 0 && s.dow <= 6));
  assert.equal(St.avg([4, null, 5]), 4.5);
});
