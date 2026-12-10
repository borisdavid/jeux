# Dame de Pique · le jeu de plis sur téléphone

**Jouer :** https://borisdavid.github.io/jeux/dame/
**Écran TV :** bouton « Écran TV » à la table ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/dame/tv.html#CODE`)

De 3 à 6 joueurs (idéal à 4), un téléphone chacun, sans vraies cartes : chacun voit sa main sur son téléphone, la table au centre montre le pli en cours, et les points sont comptés automatiquement. La télé (facultative) montre la table, le pli en cours et les scores, sans jamais montrer les mains.

## Règles

- **But :** marquer le moins de points. Chaque cœur ramassé vaut 1 point, la dame de pique 13 points (26 points par donne).
- **Passage :** avant chaque donne, chacun choisit 3 cartes à donner : à gauche, à droite, en face (à 4 seulement), puis on garde ses cartes, et le cycle recommence. Les cartes reçues sont marquées d’un point doré.
- **Plis :** le 2♣ ouvre le premier pli. On doit fournir la couleur demandée si on peut ; la plus forte carte de cette couleur remporte le pli et son gagnant entame le suivant. Pas d’atout.
- **Premier pli :** ni cœur ni dame de pique, sauf si on n’a rien d’autre.
- **Cœurs :** on n’entame pas à cœur tant qu’aucun cœur n’a été joué, sauf s’il ne reste que des cœurs en main. (La dame de pique peut être entamée à tout moment.)
- **Grand chelem** (option, activée par défaut) : qui ramasse les 26 points marque 0 et tous les autres prennent 26.
- **Fin :** quand un joueur atteint 50, 75 ou 100 points (réglage, 100 par défaut) à la fin d’une donne. Le plus petit score gagne (égalité possible).
- **À 3, 5 ou 6 joueurs :** on retire 2♦ (à 3), 2♦ 2♠ (à 5), 2♦ 2♠ 3♦ 3♠ (à 6) pour que tout le monde ait autant de cartes ; le passage alterne gauche, droite, sans passage.

## Robots

Il manque du monde ? L’hôte touche « 🤖 Ajouter un robot » à la table (Gaston, Lulu, Hector, Mimi, Firmin, Zaza ; × pour en retirer un). On peut jouer seul contre 2 à 5 robots, ou compléter une table de 2 ou 3 amis.

- Les robots passent leurs cartes tout de suite (la dame et les gros piques mal protégés, les gros cœurs, de quoi vider une couleur courte).
- Ils jouent à leur tour, après une petite pause (0,9 s, plus le temps d’afficher le pli ramassé) : petite entame, ils passent juste sous la carte maîtresse, refilent la dame à qui a mis le roi ou l’as de pique, et se défaussent d’abord de la dame, des gros piques puis des gros cœurs. Ils ne tentent pas le grand chelem.
- Ce sont les téléphones qui les font jouer : celui de l’hôte, sinon un autre joueur après 2,5 s, sinon l’écran TV. Il faut donc au moins un téléphone (ou la télé) ouvert sur la table.
- Ils ne trichent pas : ils ne regardent que leur main, le pli en cours et les cartes déjà ramassées.
- En test, sur 200 donnes contre trois joueurs qui jouent au hasard, un robot prend en moyenne 1 point par donne, contre 8 à 9 pour les autres.

## Sur le téléphone

- La table est vue depuis sa place (soi en bas), dans l’ordre du jeu : le joueur suivant est à gauche. L’hôte range les places avec les flèches ↑ pour suivre la vraie table.
- Quand c’est son tour, le téléphone vibre et grise les cartes non jouables (toucher une carte grisée explique pourquoi). On touche une carte pour la choisir, puis le bouton « Jouer … » ou la carte à nouveau.
- Le pli ramassé reste affiché 1,6 s avec le nom de celui qui le prend. Menu ⋯ › « Revoir le dernier pli ».
- Le bouton des points (en haut) ouvre le tableau des scores, donne par donne.
- Fin de donne : points de chacun avec les cartes ramassées, puis « Donne suivante » (n’importe quel joueur).
- Un joueur qui quitte la table pendant une partie l’arrête pour tout le monde (retour à la table). On ne peut pas rejoindre une partie en cours : on s’inscrit pour la suivante. En rouvrant le lien sur le même téléphone, on retrouve sa main.

## Limite connue

Comme pour les rôles secrets des autres jeux, les mains sont stockées en clair dans l’état partagé de la partie : un joueur bricoleur pourrait les lire avec les outils de développement de son navigateur. Rien ne s’affiche aux autres dans l’appli.

## Fichiers

`dame/index.html` + `dame/app.js` (téléphone), `dame/tv.html` (écran TV), `dame/jeu.js` (règles, plis et points), `dame/sync.js` (synchro, clés `rooms/dame-CODE`), `tests/dame.test.js`.
