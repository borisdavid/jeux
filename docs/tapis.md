# Tapis · jetons de poker sur téléphone

**Jouer :** https://borisdavid.github.io/jeux/table-poker/
**Écran TV :** depuis la table, menu ⋯ › « Écran spectateur » (adresse `https://borisdavid.github.io/jeux/table-poker/spectateur.html#CODE`)

On joue au Texas Hold’em No Limit avec de vraies cartes, mais sans jetons : chaque joueur mise, suit, relance ou se couche sur son téléphone. Pot, blindes, tour de parole et pots annexes sont calculés automatiquement.

## Lancer une partie

1. Une personne crée la table (prénom, tapis de départ, blindes, mode libre ou tournoi, mot de passe facultatif).
2. Les autres rejoignent avec le code à 4 caractères, le lien partagé ou le QR code.
3. Le créateur lance la main : les blindes sont posées automatiquement et le téléphone de celui qui doit parler s’allume.

## Fonctions

- **Actions** : double appui pour Coucher, Check, Suivre et Tapis (le 1er met le bouton en surbrillance, le 2e valide) ; parole, suivre, relancer (curseur et raccourcis), tapis, se coucher ; on peut jouer pour un joueur qui n’a pas son téléphone.
- **Fin de main** : on désigne le ou les gagnants de chaque pot ; validation de 6 s contestable par les joueurs ; annulation de la dernière action.
- **Tournoi** : blindes qui montent toutes les 15 min, chrono en pause possible, vainqueur annoncé.
- **Bilan** : recaves, statistiques, bilan en euros à copier à la fin de la soirée.
- **Confort** : sons, écran qui reste allumé, parties récentes, code à 4 chiffres pour récupérer sa place sur un autre téléphone, tables protégées par mot de passe.
- **Cartes virtuelles** (option à la création ou dans les réglages, pour jouer sans jeu de cartes) : chaque téléphone reçoit ses 2 cartes, chiffrées pour lui seul (« touche pour voir ») ; le flop, le turn et la river se retournent tout seuls ; à l’abattage les cartes sont montrées, la meilleure main est calculée et le pot lui est donné directement (sans validation).
- **Écran TV** : table, pot, joueurs et tapis en grand, QR code pour rejoindre.

## Fichiers

Dossier `table-poker/` : `index.html` + `app.js` (interface), `engine.js` (règles de mise), `cards.js` (cartes virtuelles : mélange, chiffrement, évaluation des mains), `spectateur.html` (écran TV), `sync.js` (synchro, avec `../config.js`). Tests : `tests/engine.test.js`, `tests/cards.test.js`.
