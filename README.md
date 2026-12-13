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

👉 **https://houcem-ds46.github.io/suivi-musculation/**

1. Ouvrez le lien (sur téléphone ou sur PC).
2. Onglet **Import** : collez tout le texte de votre note (ou importez un fichier `.txt`).
3. Les autres onglets se remplissent. Le journal reste enregistré dans ce navigateur : la prochaine fois, il suffit de recoller la note mise à jour.

Sans connexion, vous pouvez aussi ouvrir `index.html` directement depuis le dossier du projet.
Le bouton **🧪 Exemple fictif** permet d'essayer l'outil sans vos données. **🗑️ Effacer mes données** supprime le journal de ce navigateur.

Chaque navigateur garde sa propre copie : le journal collé sur le téléphone n'est pas visible sur le PC, et inversement.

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

Le projet n'a aucune dépendance et aucune étape de compilation : HTML, CSS et JavaScript simples (`index.html`, `css/`, `js/`).

Lancer les tests :
```powershell
node --test tests/
```

Activer le garde-fou anti-données :
```powershell
git config core.hooksPath .githooks
```

Les règles de travail sont dans [CLAUDE.md](CLAUDE.md).
