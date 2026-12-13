# Suivi musculation — instructions pour Claude

Application web personnelle d'analyse d'un journal de musculation écrit à la main dans les notes d'un téléphone. L'utilisateur colle son journal dans la page et obtient : régularité, calendrier (heatmap), badges, tags Push/Pull/Legs, sensations, progression, anecdotes et une citation. Interface en **français**.

## 🔒 Confidentialité : règles non négociables

1. **Aucune donnée personnelle dans Git.** Le dépôt est **public**. Ne jamais commiter `journal*`, ni `_ancien-prototype/` (son `index.html` contient une partie du vrai journal), ni aucun fichier contenant de vraies séances. Les tests utilisent uniquement `tests/fixtures/sample-journal.txt`, qui est **fictif**. Avant chaque push : lancer `git ls-files` et chercher des motifs de date `jj/mm/aaaa` et le mot « Sensation » en dehors de `tests/fixtures`.
2. **Aucun appel réseau.** Pas de CDN, pas de bibliothèque externe, pas de police web, pas d'outil d'analyse d'audience, pas de `fetch`. La directive CSP de `index.html` (`default-src 'self'; connect-src 'none'`) doit rester en place.
3. **Deux modes de fonctionnement** : ouverture par double-clic (`file://`) et publication sur GitHub Pages. Donc des scripts classiques `<script src>`, **pas de modules ES**, pas d'étape de compilation, pas de `npm install`.
4. **Stockage dans le navigateur uniquement** (`localStorage`), avec trois actions : coller, importer un `.txt`, effacer mes données.
5. **Pas de LLM au moment de l'exécution** : la lecture du journal repose sur des règles fixes et sur un dictionnaire.

Le push vers GitHub ne se fait qu'avec l'accord explicite de l'utilisateur.

## Architecture

```
index.html            interface + CSP
css/app.css           styles, thème clair/sombre, adapté au mobile
js/exercises.js       dictionnaire : synonymes et fautes → nom canonique ; famille push/pull/legs/core/cardio
js/parser.js          texte → séances + alertes (pur, sans DOM)
js/stats.js           agrégations, semaines ISO, séries, badges, anecdotes (pur, sans DOM)
js/charts.js          graphiques SVG faits main
js/quotes.js          citations courtes en anglais, attribuées
js/sample.js          journal d'exemple FICTIF généré au chargement (bouton « Exemple fictif »)
js/app.js             onglets, import, localStorage, filtre de période, rendu
maquette/index.html   maquette v2 validée (données fictives), conservée comme référence
tests/*.test.js       tests node --test
.githooks/pre-commit  garde-fou anti-données
```

Les fichiers `parser.js`, `stats.js` et `exercises.js` exposent leurs fonctions sur `window` **et** via `module.exports` (avec un `if (typeof module !== 'undefined')`), pour que Node puisse les tester.

## Format du journal et règles de lecture

Exemple :
```
05/01/2026
Rameur 1500m 6min
Tirage horizontale poulie haute 40kg×4 (10rep)
Pull ups ×3
Super set
* triceps extension poulie haute 25kg×2 20kg×1
* facepull 30kg×3
Sensation 4/5
```

- **Séance** : commence à chaque ligne `jj/mm/aaaa`, éventuellement précédée de `##`. Les lignes `---` et `Journal sport N` sont ignorées. Les séances s'ajoutent à la fin du texte ; deux séances le même jour sont rares (signaler, garder les deux).
- **Sensation** : `Sensation(s)`, avec ou sans `:`, `N/5` ou `N` seul, sur une ligne éventuellement préfixée de tirets. Le texte qui suit devient une note (« reprise après une pause »).
- **Séries** :
  - `36kg×4` = 4 séries de **10 répétitions par défaut** ; `(11rep)` remplace ce défaut ;
  - `25kg×2 20kg×1` = séries dégressives ;
  - `×3` sans charge = poids du corps, nombre de répétitions variable ;
  - `ensuite` sépare deux groupes ;
  - `x`, `×` et `*` sont acceptés comme signe de multiplication.
- **Cardio** (rameur, rowing, tapis de course…) : distance en `m`/`km`, durée en `min` → distance, durée, allure.
- **Super set** : regroupe les lignes en `-` ou `*` qui suivent.
- **Remarques** (« dur », blessure, vacances) → événements dans le détail de la séance et sur le calendrier.
- **Exercices** : normalisation (minuscules, sans accents), puis dictionnaire, puis rapprochement par Levenshtein. Le regroupement est automatique, sans correction manuelle.
- **Tag de séance**, déduit des exercices et sans saisie manuelle : Push / Pull / Legs / Full body. Tirage, curl et face pull = pull ; le triceps minoritaire dans une séance de tirage ne la fait pas basculer (exemple : tirage + triceps + face pull + curl = **Pull**).

## Contrôles de cohérence (avec numéro de ligne)
- 🔴 Erreur : date impossible, date dans le futur, séance sans exercice.
- 🟠 À vérifier :
  - année incohérente avec l'ordre des séances (corrigée automatiquement) ;
  - date hors de l'ordre chronologique ;
  - deux séances le même jour ;
  - sensation manquante ou hors de 1 à 5 ;
  - charge anormale (plus de 2,5 fois la médiane de l'exercice) ;
  - allure de cardio impossible ;
  - ligne non comprise.
- 🔵 Info : exercice rapproché d'un nom connu, pause de plus de 21 jours.

## Conventions d'analyse
- **Semaines ISO, commençant le lundi.**
- **Badges** :
  - paliers de séances (10/25/50/100/250/500) ;
  - semaines consécutives avec **au moins 1 séance** (6/12/26/52) ;
  - semaines consécutives atteignant **l'objectif de 2 séances** ;
  - records et retour après une pause.
- **Heatmap** : une case par jour, entraîné ou non ; filtres 3 derniers mois / année / mois ; clic sur un jour → détail de la séance.
- **Charges** : toujours présentées comme **indicatives**, car les machines, les prises et les salles diffèrent.
- **Statistiques** : un seul pratiquant et une sensation subjective. Présenter les résultats comme des tendances, jamais comme des causes.
- **Citations** en anglais, courtes, avec le nom de l'auteur (James Clear et d'autres).

## Commandes
```powershell
node --test tests/
```
```powershell
git config core.hooksPath .githooks
```
Pour lancer l'application : ouvrir `index.html` dans un navigateur.

## Publication
- GitHub Pages : branche `main`, dossier racine → https://houcem-ds46.github.io/suivi-musculation/
- Tester en local : ouvrir `index.html` (fonctionne en `file://`) ; `node --test tests/` avant chaque commit.

## Feuille de route (étapes 0 à 7 faites le 13/12/2026)
0. Mise en place : dépôt, `.gitignore`, hook, CLAUDE.md, README ; ancien prototype déplacé dans `_ancien-prototype/`.
1. Maquette avec données fictives, à faire valider par l'utilisateur.
2. Parser et contrôles de cohérence, avec tests.
3. Vue d'ensemble et heatmap.
4. Régularité et badges.
5. Tags, progression et cardio.
6. Sensations, statistiques et citations.
7. Adaptation mobile et publication sur GitHub Pages.
