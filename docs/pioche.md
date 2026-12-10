# Pioche ! · le jeu de défausse sur téléphone

**Jouer :** https://borisdavid.github.io/jeux/pioche/
**Écran TV :** bouton « Écran TV » à la table ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/pioche/tv.html#CODE`)

De 2 à 10 joueurs, un téléphone chacun, sans vraies cartes. Chacun voit sa main sur son téléphone (triée par couleur), la pile et la couleur à suivre au milieu, et les autres joueurs en file avec leur nombre de cartes et le sens du jeu. La télé (facultative) montre la pile, la couleur, le nombre de cartes de chacun, la dernière action et les scores, jamais les mains.

## Les cartes (108)

Quatre couleurs, chacune avec sa forme pour les daltoniens : **framboise ●**, **citron ▲**, **menthe ■**, **myrtille ◆**. Par couleur : un 0, deux de chaque chiffre de 1 à 9, deux **⊘ Saute**, deux **⇄ Demi-tour**, deux **+2**. En plus : quatre **★ Caméléon** et quatre **+4 Caméléon**.

## Règles

- **Distribution :** 7 cartes chacun (réglable), on retourne la première carte chiffre de la pioche. Le joueur à gauche du donneur commence ; le donneur tourne à chaque manche.
- **À son tour :** poser une carte de la même couleur ou de la même valeur que celle du dessus, ou un Caméléon. Sinon (ou si on préfère), piocher une carte : si elle va, on peut la poser tout de suite (ou la garder) ; sinon on passe automatiquement.
- **Saute :** le suivant passe son tour. **Demi-tour :** changement de sens (à deux, on rejoue). **+2 :** le suivant pioche 2 et passe son tour. **Caméléon :** se pose sur tout, on choisit la couleur. **+4 Caméléon :** pareil, et le suivant pioche 4 et passe son tour (autorisé à tout moment, sans condition).
- **« Dernière ! » :** en posant son avant-dernière carte, il faut toucher « Dernière ! » (avant de poser, ou juste après). Si on oublie, les autres voient un bouton « Contre ! » : le premier qui le touche fait piocher 2 cartes à l’oublieux. C’est trop tard dès que le joueur suivant a joué ou pioché.
- **Fin de manche :** le premier qui n’a plus de cartes gagne la manche (si sa dernière carte est un +2 ou un +4, le suivant pioche quand même). Il marque les points des cartes restées dans les mains des autres : chiffre = sa valeur, Saute / Demi-tour / +2 = 20, Caméléons = 50.
- **Pioche vide :** la défausse (sauf la carte du dessus) est remélangée automatiquement.

## Réglages (à la table, avant de distribuer)

- **Cartes en main au départ :** 7 (par défaut), 5 (plus rapide) ou 10.
- **Fin de partie :** premier à 200 points (par défaut), 500 points, ou une seule manche (le premier qui n’a plus de cartes gagne).
- **Cumul des +2 et +4 :** non (par défaut) ; oui : sur un +2 on peut poser un +2 ou un +4, sur un +4 un autre +4, et le premier qui ne renchérit pas pioche le total.

## Robots

L’hôte touche « 🤖 Ajouter un robot » à la table (Gaston, Lulu, Hector, Mimi, Firmin, Zaza, Barnabé, Ginette, Odette ; × pour en retirer un). On peut jouer à deux, seul contre un robot.

- Ils se débarrassent d’abord de leurs grosses cartes en restant dans la couleur dont ils ont le plus, gardent les Caméléons pour la fin, et sortent Saute / +2 / +4 quand le joueur suivant n’a plus que 1 ou 2 cartes. Après un Caméléon, ils choisissent la couleur dont ils ont le plus.
- Ils annoncent « Dernière ! » presque toujours (ils oublient environ une fois sur huit) et contrent les autres 2,5 secondes après un oubli.
- Ce sont les téléphones qui les font jouer (celui de l’hôte, sinon un autre joueur après 2,5 s, sinon l’écran TV).

## Technique

- Dossier `pioche/` : `jeu.js` (règles et robots, fonctions pures), `app.js` (téléphone), `tv.html` (écran TV), `sync.js` (copie de celui de Dame de Pique, état sous `rooms/pioche-CODE`).
- Cartes codées « couleur + valeur + : + numéro » (ex. `F7:12`, `XP:104`) ; mains et pioche en clair dans l’état partagé (limite acceptée, comme les autres jeux de cartes).
- Un départ en cours de partie arrête la partie ; on ne rejoint pas une partie en cours.
- Tests : `node tests/pioche.test.js`.
