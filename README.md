# Suivi musculation

Une page web personnelle pour analyser un journal de séances de musculation écrit à la main dans les notes d'un téléphone.

Vous collez votre journal, et la page affiche :
- un calendrier de régularité façon GitHub ;
- le nombre de séances par semaine, par mois et par année ;
- des badges de motivation ;
- les tags Push / Pull / Legs / Full body ;
- l'évolution des charges et du cardio ;
- les sensations selon le jour de la semaine ;
- des anecdotes statistiques et une citation.

## 🔒 Vos données restent chez vous

- Le journal est lu **dans votre navigateur** et conservé dans son stockage local.
- **Rien n'est envoyé** sur Internet : pas de serveur, pas de bibliothèque externe, pas de mesure d'audience. Une directive de sécurité (CSP) bloque toute connexion sortante.
- Ce dépôt ne contient **aucune donnée réelle** ; les tests utilisent un journal fictif.

## Utilisation

- **Sur PC** : ouvrez `index.html` dans votre navigateur.
- **Sur téléphone** : ouvrez la page GitHub Pages du projet, puis collez le journal depuis vos notes.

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

`40kg×4` signifie 4 séries (10 répétitions par défaut). Les fautes de frappe et les variantes d'écriture sont tolérées, et les lignes non comprises sont signalées.

## Développement

Le projet n'a aucune dépendance et aucune étape de compilation.

Lancer les tests :
```powershell
node --test tests/
```

Activer le garde-fou anti-données :
```powershell
git config core.hooksPath .githooks
```

Les règles de travail sont dans [CLAUDE.md](CLAUDE.md).
