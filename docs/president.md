# Président · le jeu de cartes sur téléphone

**Jouer :** https://borisdavid.github.io/jeux/president/
**Écran TV :** bouton « Écran TV » à la table ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/president/tv.html#CODE`)

Le Président (aussi appelé Trou du cul) de 3 à 8 joueurs, un téléphone chacun, sans vraies cartes : chacun voit sa main sur son téléphone, le pli en cours est au centre de la table, les rôles, les échanges de cartes et les points sont gérés automatiquement. La télé (facultative) montre la table, le pli et les scores, jamais les mains.

## Règles

- **But :** se débarrasser de toutes ses cartes le premier. Tout le paquet de 52 cartes est distribué (une carte de plus pour certains quand ça ne tombe pas juste).
- **Ordre des cartes :** 3, 4, 5, 6, 7, 8, 9, 10, V, D, R, A, **2**. Les couleurs ne comptent pas.
- **Le pli :** celui qui ouvre pose 1 carte, une paire, un brelan ou un carré (cartes de même valeur). Chacun à son tour pose **autant de cartes, plus fortes**, ou passe. Quand tous les autres ont passé, le dernier à avoir posé ouvre le pli suivant (s’il n’a plus de cartes, c’est le joueur suivant).
- **Le 2 ferme le pli** tout de suite : celui qui l’a posé rouvre.
- **Ouverture :** à la première donne, le joueur qui a la dame de cœur ouvre ; ensuite, c’est le Trou du cul.
- **Rôles :** dans l’ordre d’arrivée, Président 👑, Vice-président 🎩, Neutres 🙂, Vice-trou du cul 🪣, Trou du cul 💩. Les vices n’existent qu’à partir de 4 joueurs (à 3 : Président, Neutre, Trou du cul).
- **Échange au début de la donne suivante :** le Trou du cul donne d’office ses 2 meilleures cartes au Président, qui lui rend 2 cartes de son choix ; le Vice-trou du cul donne sa meilleure carte au Vice-président, qui lui en rend une. Le jeu attend que les deux aient choisi.
- **Points :** à chaque donne, le Président marque (nombre de joueurs − 1) points, puis un de moins à chaque place, 0 pour le Trou du cul. Le plus gros total gagne.

## Réglages (à la table, avant de distribuer)

| Réglage | Par défaut | Effet |
|---|---|---|
| Durée | 10 donnes | 5, 10, 15 donnes, ou sans fin |
| « Ou rien » | oui | on peut poser la même valeur que la carte précédente ; le suivant doit alors poser cette valeur ou passer (« 7… 7 ou rien ! ») |
| Carré ferme le pli | oui | quand les 4 cartes d’une valeur sont tombées dans le pli (d’un coup ou une par une), le pli se ferme et le dernier à avoir posé rouvre |
| Révolution | non | poser un carré inverse l’ordre jusqu’à la fin de la donne (le 3 devient la plus forte et ferme le pli) ; un autre carré le remet à l’endroit |
| Suites | non | pour ouvrir un pli, on peut poser au moins 3 cartes qui se suivent dans la même couleur (ex. 5♥ 6♥ 7♥ ; le 2 n’entre pas dans les suites). Les suivants répondent par une suite de même longueur, plus haute (n’importe quelle couleur), ou passent. Une suite ne ferme pas le pli d’elle-même ; le bouton « Trier par couleur » aide à les repérer |
| Après avoir passé | on peut rejouer | « on peut rejouer au tour suivant » ou « on est hors du pli » jusqu’au pli suivant |

## Robots

L’hôte touche « 🤖 Ajouter un robot » à la table (Gaston, Lulu, Hector, Mimi, Firmin, Zaza, Marcel, Josette ; × pour en retirer un). On peut jouer seul contre des robots ou compléter une table.

- Ils posent leur plus petite combinaison quand ils ouvrent, suivent avec la plus petite combinaison qui passe sans casser une paire (sauf pour une grosse carte), gardent leurs 2 pour la fin ou pour couper une grosse carte, et en fin de main jouent leur 2 avant leur dernière combinaison.
- Avec les suites, ils ouvrent volontiers avec une longue suite de cartes isolées et basses, et répondent à une suite par la plus basse qui passe, en évitant de casser une paire.
- Président ou Vice, ils rendent leurs plus petites cartes isolées.
- Ce sont les téléphones qui les font jouer (celui de l’hôte, sinon un autre joueur après 2,5 s, sinon l’écran TV). Ils ne regardent que leur main et le pli.
- En test, contre trois joueurs qui jouent au hasard, un robot marque en moyenne 2,75 points sur 3 par donne (il finit presque toujours Président).

## Sur le téléphone

- Touche une carte pour la choisir. Quand on doit suivre une paire ou un brelan, le bon nombre de cartes de cette valeur est choisi d’office. Puis « Poser… » (ou touche à nouveau une carte choisie) ; « Passer » à côté.
- Les valeurs impossibles à jouer sont grisées, et un message explique pourquoi un coup est refusé.
- Les cartes reçues à l’échange sont marquées d’un point doré pendant le premier pli. Ton rôle est affiché au-dessus de la table.
- La table devient rouge pendant une révolution.

## Technique

- Dossier `president/` : `jeu.js` (règles et robots, fonctions pures), `app.js` (téléphone), `tv.html` (écran TV), `sync.js` (copie de celui de Dame de Pique, état sous `rooms/pres-CODE`).
- Mains en clair dans l’état partagé, comme pour Dame de Pique (limite acceptée).
- Un départ en cours de partie arrête la partie ; on ne rejoint pas une partie en cours.
- Tests : `node tests/president.test.js`.
