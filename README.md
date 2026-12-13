# 🏋️ Suivi musculation

<p align="center">
  <img src="docs/img/hero.webp" alt="Un pratiquant note sa séance dans son journal d'entraînement, en salle de sport" width="820">
</p>

## 📓 Pourquoi cette application ?

Au fil de ma pratique de la musculation, j'ai pris l'habitude de tenir un carnet d'entraînement directement dans une note sur mon téléphone. Ce fichier rassemble aujourd'hui des centaines de séances, toutes écrites selon le même format :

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

Chaque séance commence par sa date, suivie des exercices avec leurs charges et leurs séries. Elle se termine par une **note de sensation** de 1 à 5 : un 5 veut dire que je me suis senti super bien, un 1 que la séance a été difficile.

Cette note est précieuse, mais impossible à relire d'un coup d'œil : suis-je régulier ? Est-ce que je progresse ? Quels jours me réussissent le mieux ? J'ai donc créé cette application pour **transformer mon carnet en tableau de bord, sans jamais envoyer mes données nulle part**. Elle peut servir à toute personne qui note ses séances de la même façon.

---

**Transformez le journal de séances de vos notes de téléphone en tableau de bord, sans rien envoyer à personne.**

Vous notez déjà vos séances à la main ? Collez la note dans la page : en quelques secondes, vous voyez votre régularité, vos progrès et vos points forts. Pas de compte, pas d'inscription, pas de serveur.

👉 **[Essayer l'application](https://houcem-ds46.github.io/suivi-musculation/)** (le bouton « Exemple fictif » permet de tout tester sans vos données)

<p align="center">
  <img src="docs/img/overview.png" alt="Vue d'ensemble : calendrier d'entraînement, badges et objectif hebdomadaire" width="820">
</p>

> Toutes les captures de cette page viennent de l'**exemple fictif** intégré à l'application : aucune donnée réelle.

---

## 🔒 Vos données ne quittent jamais votre appareil

Un journal de sport est une donnée personnelle (rythme de vie, état de forme, parfois de santé). Cette application a été conçue pour que vous n'ayez **aucune confiance à accorder** : elle ne peut tout simplement pas envoyer vos données.

| | |
|---|---|
| 🧠 **Tout se passe dans votre navigateur** | Le journal est lu et analysé localement, sur votre téléphone ou votre PC. |
| 🚫 **Aucun serveur, aucun compte** | Rien à créer, rien à télécharger, rien à installer. |
| 🛡️ **Connexions sortantes bloquées** | Une directive de sécurité (CSP `connect-src 'none'`) interdit au navigateur toute requête réseau depuis la page. |
| 🔍 **Zéro dépendance externe** | Pas de CDN, de police web, de traceur ni de mesure d'audience. |
| 🤖 **Pas d'IA en ligne** | L'analyse repose sur des règles fixes et un dictionnaire d'exercices, pas sur un modèle distant. |
| 🗑️ **Vous gardez la main** | Le journal est conservé dans le stockage local de votre navigateur ; **Effacer mes données** le supprime en un clic. |
| 📖 **Code ouvert et simple à auditer** | HTML, CSS et JavaScript lisibles, sans étape de compilation. Ce dépôt ne contient aucune donnée réelle. |

Vous pouvez même **télécharger le dossier et ouvrir `index.html` hors connexion** : l'application fonctionne exactement pareil.

---

## ✨ Ce que vous obtenez

### 1. Un journal qui reste le vôtre, importé en un geste

Copiez votre note, collez-la : l'application relit tout, tolère les fautes de frappe et les variantes d'écriture, et **signale ce qu'elle n'a pas compris** (date hors ordre, charge suspecte, longue pause…) pour que vous puissiez corriger la source.

<p align="center">
  <img src="docs/img/import.png" alt="Écran d'import : zone de collage et contrôles de cohérence" width="760">
</p>

### 2. Votre régularité en un coup d'œil

Un calendrier façon GitHub, vos séries de semaines consécutives, votre objectif de 2 séances par semaine et des **badges** qui récompensent la constance (séries, nombre de séances, marathon cumulé au rameur ou en course…). Cliquez sur un jour pour revoir la séance.

### 3. Votre équilibre Push / Pull / Legs

Chaque séance est étiquetée automatiquement selon les exercices réalisés. Vous voyez la répartition, l'évolution mois par mois, et ce que vous enchaînez habituellement.

<p align="center">
  <img src="docs/img/tags.png" alt="Répartition des séances Push, Pull, Legs et Full body" width="760">
</p>

### 4. Vos progrès, chiffrés

Courbe de charge pour chaque exercice, cardio (rameur, course), meilleures charges et évolution sur la période choisie.

<p align="center">
  <img src="docs/img/progress.png" alt="Progression des charges et du cardio" width="760">
</p>

### 5. Vos sensations, pour comprendre ce qui vous réussit

Sensation moyenne selon le jour de la semaine, les jours de repos ou le type de séance, avec quelques anecdotes et une citation pour rester motivé.

<p align="center">
  <img src="docs/img/feel.png" alt="Sensations moyennes et anecdotes" width="760">
</p>

> ℹ️ Ces analyses décrivent des **tendances** sur un seul pratiquant et une sensation subjective : elles n'établissent pas de causes. Les charges sont **indicatives** (machines, prises et salles diffèrent).

---

## 🚀 Démarrer en trois étapes

1. Ouvrez **<https://houcem-ds46.github.io/suivi-musculation/>** (téléphone ou PC), ou le fichier `index.html` en local.
2. Dans l'onglet **📥 Import**, collez le texte de votre note (ou importez un fichier `.txt`).
3. Explorez les onglets. Le journal est mémorisé dans ce navigateur : la fois suivante, recollez simplement la note mise à jour.

Chaque navigateur garde sa propre copie : le journal collé sur le téléphone n'est pas visible sur le PC, et inversement.

### Le format attendu

Il est volontairement proche de ce qu'on écrit naturellement dans une note :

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

- Une séance commence par sa date `jj/mm/aaaa`.
- `40kg×4` signifie 4 séries (10 répétitions par défaut) ; `×3` correspond au poids du corps.
- `Super set` regroupe les lignes qui suivent ; `Sensation 4/5` note votre séance.

---

## 🛠️ Pour les curieux (développement)

Le projet n'a **aucune dépendance** : HTML, CSS et JavaScript simples (`index.html`, `css/`, `js/`).

Lancer les tests :
```powershell
node --test tests/
```

Activer le garde-fou qui empêche de commiter un vrai journal (dépôt public) :
```powershell
git config core.hooksPath .githooks
```

Les règles de travail et l'architecture sont décrites dans [CLAUDE.md](CLAUDE.md).
