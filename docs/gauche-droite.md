# Gauche ou Droite ? · le jeu qui range tout dans un camp

**Jouer :** https://borisdavid.github.io/jeux/gauche-droite/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/gauche-droite/tv.html#CODE`)

De 2 à 30 joueurs, un téléphone chacun. La télé (facultative) affiche le thème, un hémicycle qui se remplit pendant le vote, puis la proportion et le verdict.

## Déroulé d’une manche

1. **Le thème** : un sujet du quotidien (« La raclette », « Le télétravail », « Les chaussettes dans les sandales », « Pikachu »…).
2. **Le vote** : chacun choisit sur son téléphone **De gauche** ou **De droite** (pas de centre). On peut changer d’avis tant que le vote est ouvert. Le vote se ferme quand tout le monde a voté ou à la fin du chrono.
3. **Le dépouillement** : pourcentage gauche/droite, hémicycle colorié, verdict humoristique (« Unanimement de gauche », « Plutôt de droite », « Ni de gauche ni de droite… bien au contraire »), et, si les votes sont à visage découvert, qui a voté quoi. On débat, puis l’hôte lance le thème suivant.

## Thème choisi par un joueur

Réglage « Un joueur choisit le thème » : jamais, parfois (1 manche sur 4, défaut) ou souvent (1 sur 2), jamais à la première manche. Le joueur désigné (celui qui l’a fait le moins souvent, donc chacun son tour) a 45 s pour écrire son thème ou piocher parmi trois idées ; les autres et la TV affichent « X choisit le thème… ». Sans réponse, ou si l’hôte appuie sur « Tirer un thème au sort à sa place », un thème est tiré au hasard. Le thème affiche ensuite « proposé par X ».

## Points et bilan

- Réglage **Avec points** (défaut) ou **Sans points, juste pour débattre** : sans points, pas de score ni de classement, mais le bilan (bords et titres) reste.
- **+1** à chaque vote dans la majorité (rien en cas d’égalité). Le classement s’appelle « Le plus dans le moule ».
- Bilan de fin : le cœur le plus à gauche, le plus à droite, le grand centriste, l’électron libre (le plus souvent minoritaire), le thème le plus clivant et le plus consensuel, et le « bord » de chacun (Révolutionnaire, Centre gauche, Centriste convaincu·e, Bien à droite…).

## Réglages

- **Thèmes** : tout mélangé (défaut, un thème sur deux vient de « Ça clive ! »), Ça clive ! (165 sujets de société qui divisent vraiment : nucléaire, chasse, semaine de 4 jours, radars, héritage, uniforme…, sans personnes réelles), À table, La vie de tous les jours, Petites manies, Loisirs et vacances, Musique écrans et look, Geek, Bêtes et nature. 678 thèmes, sans répétition tant que la liste n’est pas épuisée (dans une même salle).
- **Temps pour voter** : 15, 30 (défaut), 45, 60 s ou sans limite.
- **Nombre de manches** : 10, 15 (défaut), 20 ou 30. L’hôte peut terminer plus tôt (« Terminer et voir le bilan »).
- **Les votes** : à visage découvert (défaut) ou à bulletin secret (seule la proportion s’affiche).
- Pendant le vote, l’hôte peut changer de thème, écrire son propre thème ou dépouiller sans attendre.

## Fichiers

`gauche-droite/index.html` + `gauche-droite/app.js` (téléphone), `gauche-droite/tv.html` (écran TV), `gauche-droite/jeu.js` (règles, verdicts, bilan, hémicycle), `gauche-droite/themes.js` (thèmes, un par ligne, par famille), `gauche-droite/sync.js` (synchro, clés `rooms/gd-CODE`), `tests/gauche-droite.test.js`.
