# Méninges · lettres et calcul

**Jouer :** https://borisdavid.github.io/jeux/meninges/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/meninges/tv.html#CODE`)

De 1 à 20 joueurs, un téléphone chacun. Deux types de manches en alternance : trouver le mot le plus long avec des lettres tirées au sort, et approcher un nombre avec six plaques. Tout le monde joue en même temps ; la télé (facultative) montre le tirage, le chrono et les résultats.

## Lancer une partie

1. Un joueur ouvre le lien, tape son prénom et touche « Créer une partie ».
2. Les autres scannent le QR code (sur son téléphone ou sur la TV) ou tapent le code à 4 caractères.
3. Sur la télé, ouvrir « Écran TV » ; « Activer le son » ajoute les bips des 10 dernières secondes.
4. Choisir les réglages, puis « Lancer la partie ».

## Réglages

- **Manches** : lettres et calcul en alternance (par défaut), lettres seulement ou calcul seulement.
- **Nombre de manches** : 4, 6, 8, 10 ou 12.
- **Temps de réflexion** : 30, 45, 60 ou 90 secondes.
- **Lettres par tirage** : 8, 9 ou 10.

## Le tirage

À chaque manche, un joueur différent fait le tirage (chacun son tour, dans l’ordre d’arrivée). S’il ne fait rien pendant 25 secondes, le tirage se fait tout seul ; n’importe qui peut aussi le lancer par menu ⋯ › « Tirer au hasard tout de suite ».

- **Lettres** : il touche « Voyelle » ou « Consonne » une lettre à la fois. Il faut au moins 3 voyelles (2 avec 8 lettres) et 3 consonnes : les boutons se bloquent au besoin. Les lettres suivent les fréquences du français ; une même lettre sort au plus 3 fois (E), 2 fois (A, I, O, U, L, N, R, S, T) ou 1 fois (les autres).
- **Calcul** : il choisit combien de grandes plaques (0 à 4, parmi 25, 50, 75, 100) ; les autres sont des petites (1 à 10, chacune en deux exemplaires). Le compte à atteindre est tiré entre 101 et 999.

## Manche de lettres

On compose son mot en touchant les lettres (⌫ pour effacer, « Mélanger » pour changer l’ordre), puis « Valider ». Chaque lettre du tirage sert au plus une fois. On peut « Changer de mot » tant que le temps n’est pas écoulé. La manche s’arrête dès que tout le monde a validé.

Le dictionnaire contient 182 583 mots de 2 à 10 lettres : noms, adjectifs, pluriels, féminins et verbes conjugués, sans noms propres. Les accents ne comptent pas.

- Mot valide : **1 point par lettre**, **doublé** s’il utilise toutes les lettres.
- Mot absent du dictionnaire : 0, mais on peut le **réclamer** (bouton « Réclamer : ce mot existe ! »). Les autres joueurs votent sur leur téléphone (✓ Il existe / ✗ Refusé, on peut changer d’avis). Le mot est accepté si plus de la moitié des autres joueurs dit oui, et refusé dès que la moitié dit non. Un mot accepté rapporte ses points normalement et devient valide pour toute la suite des parties dans cette salle. Seul joueur : accepté directement. La TV affiche le décompte du vote.
- Les résultats montrent le mot de chacun, qui a le plus long, et les mots les plus longs possibles.

## Manche de calcul

On touche un nombre, une opération (+ − × ÷), puis un autre nombre : le résultat devient une nouvelle plaque, qu’on peut réutiliser. Les résultats doivent être des entiers positifs (la division doit tomber juste ; pour − et ÷, l’ordre est remis dans le bon sens). « Annuler » défait la dernière opération. « Valider » envoie le nombre le plus proche du compte parmi ceux qu’on a devant soi, avec le calcul qui y mène.

- Compte exact : **10 points**.
- Sinon, le ou les joueurs les plus proches : **7 points**.
- Les résultats montrent les propositions, le calcul des meilleurs et une solution de l’ordinateur (la plus courte), ou le plus proche possible s’il n’y a pas de solution exacte.

## Fin de partie

Podium, et pour chacun son mot le plus long et son nombre de comptes exacts. « Rejouer » relance avec les mêmes réglages.

## Si quelqu’un part ou bloque

- « × » à côté d’un joueur dans le salon pour le retirer, ou menu ⋯ › « Quitter la partie ».
- Menu ⋯ › « Arrêter le chrono » passe directement aux résultats ; « Manche suivante » si l’hôte n’est plus là.
- Le chrono avance tout seul : le téléphone de l’hôte s’en charge, les autres téléphones et la TV prennent le relais s’il est en veille.

## Fichiers

`meninges/index.html` + `meninges/app.js` (téléphone), `meninges/tv.html` (écran TV), `meninges/jeu.js` (règles, points, dictionnaire, solveur de calcul), `meninges/mots.txt` (dictionnaire, un mot par ligne en minuscules sans accents ; tiré de la liste libre *an-array-of-french-words*, licence MIT), `meninges/sync.js` (synchro, clés `rooms/men-CODE`), `tests/meninges.test.js`.
