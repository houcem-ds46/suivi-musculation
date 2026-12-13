# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Suivi musculation

Application web personnelle d'analyse d'un journal de musculation écrit à la main dans les notes d'un téléphone. L'utilisateur colle son journal dans la page et obtient : régularité, calendrier (heatmap), badges, tags Push/Pull/Legs, sensations, progression, cardio, anecdotes et une citation. Interface en **français**.

En ligne (GitHub Pages, branche `main`, dossier racine) : https://houcem-ds46.github.io/suivi-musculation/

## 🔒 Confidentialité : règles non négociables

1. **Aucune donnée personnelle dans Git.** Le dépôt est **public**. Ne jamais commiter `journal*` (le vrai journal `journal.txt.md` est à la racine, ignoré par Git), ni `_ancien-prototype/` (son `index.html` contient une partie du vrai journal). Ne jamais reprendre un détail du vrai journal (blessure, lieu, prénom, salle), **même comme exemple** dans un commentaire, un test ou la doc. Les tests utilisent uniquement `tests/fixtures/sample-journal.txt`, qui est **fictif**.
2. **Avant chaque push** : `git ls-files`, puis chercher des lignes de date `jj/mm/aaaa` et le mot « Sensation » hors de `tests/fixtures`. Les seules occurrences attendues sont l'exemple fictif du 05/01/2026 (README, CLAUDE.md, placeholder d'`index.html`) et la maquette.
3. **Aucun appel réseau.** Pas de CDN, de bibliothèque externe, de police web, de mesure d'audience, de `fetch`. La CSP d'`index.html` (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; …`) doit rester en place ; `'unsafe-inline'` sur les styles sert aux attributs `style=` générés.
4. **Deux modes** : double-clic (`file://`) et GitHub Pages. Donc des scripts classiques `<script src>`, **pas de modules ES**, pas d'étape de compilation, pas de `npm install`.
5. **Stockage dans le navigateur uniquement** (`localStorage`, clé `suivi-musculation.journal.v1`).
6. **Pas de LLM au moment de l'exécution** : lecture par règles fixes et dictionnaire.

Le push vers GitHub ne se fait qu'avec l'accord explicite de l'utilisateur.

## Commandes

```powershell
node --test tests/
```
Un seul test (par nom) :
```powershell
node --test --test-name-pattern="tags" tests/
```
Activer le garde-fou anti-données (une fois par clone) :
```powershell
git config core.hooksPath .githooks
```

- Lancer l'application : ouvrir `index.html`. Dans le navigateur intégré de l'app Claude, un fichier local est servi en `data:` et les scripts relatifs ne se chargent pas : passer par un petit serveur statique local (config `.claude/launch.json`, ignorée par Git).
- Vérifier le parser sur le vrai journal **en local uniquement**, avec Node, en n'affichant que des agrégats et des alertes :
  ```powershell
  node -e "global.Exercises=require('./js/exercises.js');const P=require('./js/parser.js');const r=P.parse(require('fs').readFileSync('journal.txt.md','utf8'));console.log(r.sessions.length,r.info.pct);r.alerts.forEach(a=>console.log(a.level,a.line,a.msg))"
  ```

## Architecture

Flux de données : **texte → `Parser.parse` → `Stats.toView` → `app.js` (rendu)**.

- `js/exercises.js` : `Exercises.match(nom)` → `{name, family, acc, cardio, fixes}`. `RULES` est une liste ordonnée de regex sur le texte normalisé (minuscules, sans accents) ; **la première règle qui correspond l'emporte**, donc une règle spécifique doit précéder une règle large (« leg extension » avant « extension… poulie », « mollet sur leg press » avant « leg press », rowing haltère avant rameur). Si rien ne correspond, chaque mot inconnu est corrigé par Levenshtein vers `VOCAB`, puis les règles sont réessayées. Familles : push/pull/legs (comptées pour le tag), core, cardio, other ; `acc` (biceps, triceps, mollets, fessiers) pèse 0,5 dans le tag.
- `js/parser.js` : `Parser.parse(text, {today})` → `{sessions, alerts, info}`. Chaque alerte porte `level` (`e`/`w`/`i`), `line` et `msg`.
  - Une ligne d'exercice est découpée en nom + quantités par la table `TOKENS`, essayée **dans l'ordre** à chaque position (`12rep×3`, `(11rep)`, `3×10kg`, `40kg×4`, `×3`, `49kg`, `km`, `m`, `1h`, `min`, `étages`, nombre nu). Une charge seule (`49kg`) vaut 4 séries ; `(Nrep)` s'applique aux groupes précédents sans répétitions.
  - Ordre des dates (`checkOrder`) : on garde la plus longue suite croissante dans l'ordre d'écriture ; seules les dates hors de cette suite sont signalées ou corrigées d'un an. Une faute isolée ne fait donc pas signaler toute la suite.
  - Après la lecture : séances triées, charges anormales (> 2,5 × la médiane, à partir de 5 occurrences), allures impossibles, tag (`sessionTag` : famille dominante ; une 2ᵉ famille ≥ 1 et ≥ la moitié de la 1ʳᵉ → Full body ; aucune → Autre), jours de repos, pauses de plus de 21 jours.
- `js/stats.js` : `toView` produit les objets utilisés partout dans l'interface (`t` en ms UTC minuit, `dow` 0 = lundi, `tag`, `feel` éventuellement `null`, `ex[]`, `cardios[]` avec `km`, `note`, `rest`). Également : semaines ISO (`monday`, `isoWeek`, `weeks`), séries (`bestStreak`, `currentStreak` : la semaine en cours ne casse pas une série) et `computeBadges`, qui date chaque badge **sur tout l'historique**.
- `js/app.js` : état global (`sessions`, `RANGE`, `GRAN`…). `process(text)` relit tout à chaque saisie (délai de 400 ms). Le filtre de période (`applyMode` → `setRange` → `renderAll`) recalcule **tous** les onglets, sauf l'Import (toujours tout le journal) et les badges (tout l'historique, ★ = obtenus pendant la période). Les anecdotes sont calculées ici, sur la période.
- `js/charts.js` : SVG faits main (`bar`, `hbar`, `line`, `stack`). Toutes les barres sont en `var(--accent)` ; seul `stack` (évolution des tags) a une couleur par tag. Les infobulles passent par l'attribut `data-tip`.
- `js/sample.js` : journal d'exemple fictif **généré au chargement**. Le hook bloque tout fichier contenant au moins 3 lignes de date et 3 sensations (hors `tests/fixtures/`) : ne pas écrire d'exemple de journal en dur ailleurs.
- `maquette/index.html` : maquette v2 validée par l'utilisateur, conservée comme référence visuelle.

Ordre de chargement des scripts dans `index.html` : exercises → parser → stats → charts → quotes → sample → app. `parser.js`, `stats.js` et `exercises.js` s'exposent sur `window` **et** via `module.exports`. Dans les tests, définir `global.Exercises = require('../js/exercises.js')` **avant** d'importer `parser.js`.

Toute chaîne issue du journal (noms d'exercices inconnus, remarques) doit passer par `Charts.esc` avant d'être insérée dans le HTML.

## Format du journal

```
05/01/2026
Rameur 1500m 6min
Tirage horizontal poulie haute 40kg×4 (10rep)
Pull ups ×3
Super set
* triceps extension poulie haute 25kg×2 20kg×1
* facepull 30kg×3
Sensation 4/5
```

- **Séance** : commence à chaque ligne `jj/mm/aaaa` (éventuellement `## `) ; le texte après la date devient une remarque. Les lignes sans lettre ni chiffre (`---`, `-----++-`) et `Journal sport N` sont ignorées.
- **Sensation** : `Sensation(s)` (fautes tolérées), avec ou sans `:`, `N/5` ou `N`, éventuellement précédée de tirets ; le texte qui suit devient une remarque.
- **Séries** : `36kg×4` = 4 séries de 10 répétitions par défaut ; `25kg×2 20kg×1` dégressives ; `×3` = poids du corps ; `ensuite` et `+` sont ignorés ; `x`, `×`, `*` acceptés.
- **Super set** : regroupe les lignes en `-` ou `*` qui suivent.
- **Cardio** : rameur (Rameur), tapis ou course (Course : « Tapis de course » ou « Course extérieure »), marche et escalier (Autre, exclus des graphiques de cardio).
- Une ligne inconnue sans chiffre devient une remarque (🟠) ; avec des quantités, un exercice de famille `other` (🟠).

## Conventions d'analyse
- Semaines ISO, commençant le lundi. Badges de série : au moins 1 séance par semaine (6/12/26/52) et objectif de 2 séances par semaine (4/12/26).
- Charges toujours présentées comme **indicatives** (machines, prises et salles différentes).
- Un seul pratiquant et une sensation subjective : présenter des tendances, jamais des causes ; signaler les groupes de moins de 15 séances (⚠︎).
- Citations courtes en anglais, avec leur auteur (`js/quotes.js`).
