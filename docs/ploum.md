# Ploum · le jeu de plis à annonces sur téléphone

**Jouer :** https://borisdavid.github.io/jeux/ploum/
**Écran TV :** bouton « Écran TV » à la table ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/ploum/tv.html#CODE`)

De 3 à 8 joueurs, un jeu de 52 cartes, un téléphone chacun, sans vraies cartes : chacun voit sa main sur son téléphone (triée par couleur puis par valeur), la table au centre montre le pli en cours et les paris de chacun, et les points sont comptés automatiquement. La télé (facultative) montre la table, les paris, le pli en cours et les scores, jamais les mains.

## Règles

- **Manches :** à la première, on distribue le plus de cartes possible, autant à chacun (17 à 3, 13 à 4, 10 à 5, 8 à 6, 7 à 7, 6 à 8). À chaque manche suivante, une carte de moins, jusqu’à la manche à 1 carte.
- **Paris :** le donneur tourne d’une place à chaque manche ; on parie à tour de rôle en commençant à sa gauche. Chacun annonce combien de plis il va faire. Le dernier à parier n’a pas le droit d’annoncer le nombre qui ferait tomber la somme des paris pile sur le nombre de cartes en main (tout le monde ne peut pas gagner) : ce chiffre est barré sur son téléphone.
- **Qui commence :** celui qui a parié le plus ; à égalité, le premier qui l’a annoncé.
- **Plis :** jeu de plis classique sans atout. On doit fournir la couleur demandée si on en a ; sinon on joue ce qu’on veut mais on ne peut pas gagner le pli. La plus forte carte de la couleur demandée l’emporte, son gagnant entame le pli suivant.
- **Points :** pari réussi exactement = pari + 10 points ; raté (plus ou moins de plis) = 0.
- **Manche à 1 carte :** on ne voit pas sa propre carte (dos de carte sur son téléphone), mais on voit celles des autres, affichées à leur place autour de la table. On parie avec ça, puis chacun joue sa carte sans la voir. La télé ne montre pas ces cartes (chacun y verrait la sienne).
- **Fin :** le plus gros score gagne (égalité possible).

## Réglages (à la table, avant de distribuer)

- **Cartes à la première manche :** le maximum (par défaut), ou 10, 7, 5 pour une partie plus courte.
- **Fin de partie :** à la manche à 1 carte (par défaut), ou **aller-retour** : on refait une manche à 1 carte puis on remonte d’une carte par manche jusqu’au nombre de départ (à 4 joueurs : 13 → 1 → 1 → 13, soit 26 manches).
- **Pari de 0 réussi :** 10 points (par défaut) ou seulement 5 points.

## Robots

L’hôte touche « 🤖 Ajouter un robot » à la table (Gaston, Lulu, Hector, Mimi, Firmin, Zaza, Barnabé, Ginette ; × pour en retirer un).

- Ils parient selon leur main : chaque carte compte selon les cartes plus fortes qui peuvent traîner chez les autres (minoré avec beaucoup de cartes, où les as tombent vite, et avec 2 ou 3 cartes, où un as se fait souvent défausser). Le dernier à parier respecte l’interdit.
- À 1 carte, ils regardent les cartes des autres : si quelqu’un a déjà dit 1, il entamera, et ils ne disent 1 que si leur carte a de bonnes chances de le battre ; sinon, ils disent 1 si leur carte a plus d’une chance sur deux d’être la plus forte de sa couleur.
- Au jeu, ils cherchent à faire pile leur pari : tant qu’il leur manque des plis, ils jouent leurs cartes maîtresses et gagnent au plus juste ; une fois le compte atteint, ils passent sous la carte gagnante et se défaussent de leurs grosses cartes.
- Ils ne trichent pas : ils ne regardent que leur main (à 1 carte : celles des autres), les paris et les cartes déjà jouées.
- En test : un robot réussit environ 43 % de ses paris contre des joueurs qui parient et jouent au hasard (26 %) ; entre robots, environ 46 %.
- Ce sont les téléphones qui les font jouer : celui de l’hôte, sinon un autre joueur après 2,5 s, sinon l’écran TV.

## Sur le téléphone

- La table est vue depuis sa place (soi en bas), dans l’ordre du jeu. L’hôte range les places avec les flèches ↑ pour suivre la vraie table. « · donne » marque le donneur.
- Sous chaque nom : le pari pendant les annonces, puis « plis faits / pari » (vert quand c’est pile, rouge quand c’est dépassé).
- Pour parier : toucher un chiffre puis « Je parie… ». Au jeu, les cartes non jouables sont grisées (toucher une carte grisée explique pourquoi), et le téléphone rappelle combien de plis il reste à faire.
- Au centre : la somme des paris face au nombre de cartes (« ça va se battre » ou « il en restera »).
- Fin de manche : pari, plis faits et points de chacun, puis « Manche suivante » (n’importe quel joueur). Le bouton des points (en haut) ouvre le tableau des scores manche par manche.
- Un joueur qui quitte la table pendant une partie l’arrête pour tout le monde. On ne peut pas rejoindre une partie en cours.

## Limite connue

Comme pour Dame de Pique, les mains sont stockées en clair dans l’état partagé de la partie : un joueur bricoleur pourrait les lire (y compris sa carte à la manche à l’aveugle) avec les outils de développement de son navigateur. Rien ne s’affiche dans l’appli.

## Fichiers

`ploum/index.html` + `ploum/app.js` (téléphone), `ploum/tv.html` (écran TV), `ploum/jeu.js` (règles, paris, plis, points, robots), `ploum/sync.js` (synchro, clés `rooms/ploum-CODE`), `tests/ploum.test.js`.
