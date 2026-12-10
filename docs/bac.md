# Tac au Bac ! · le petit bac éclair

**Jouer :** https://borisdavid.github.io/jeux/bac/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/bac/tv.html#CODE`)

De 2 à 16 joueurs, un téléphone chacun. Chacun écrit sa copie sur son téléphone, puis on corrige ensemble. La télé (facultative) affiche la lettre, le chrono, les catégories, puis toutes les copies côte à côte.

## Déroulé d’une manche

1. **La lettre** : une lettre est tirée (jamais deux fois la même dans une partie), avec 4 à 10 catégories. Compte à rebours de 3 secondes.
2. **Écrire** : un mot par catégorie, qui commence par la lettre (« le », « la », « l’ », « un »… devant sont acceptés). La copie s’enregistre toute seule ; le téléphone signale un mot qui ne commence pas par la bonne lettre.
3. **Stop !** : dès qu’un joueur a tout rempli, il peut crier « Stop ! » ; il reste alors 10 secondes aux autres. Sinon, fin à la fin du chrono (60 s à 3 min). Les réponses tapées jusqu’à la dernière seconde sont ramassées.
4. **La correction** : toutes les copies s’affichent, catégorie par catégorie. Chacun peut refuser les réponses des autres ; une réponse est refusée si **plus de la moitié des autres joueurs** la refusent (à 2 joueurs, un refus suffit). Les mots qui ne commencent pas par la lettre sont refusés d’office. Le bouton **≈** sur une réponse permet d’indiquer à la main qu’elle est la même qu’une autre (faute d’orthographe, autre écriture) : elles comptent alors comme une même réponse (5 points chacune). N’importe quel joueur peut lier ou délier, c’est visible par tous. Chacun appuie sur « J’ai fini de corriger » ; quand tout le monde a fini (ou si l’hôte compte les points), on passe aux résultats.

## Points

- Réponse acceptée et unique : **10**.
- Même réponse qu’un autre joueur : **5** chacun (on compare sans accents, majuscules, articles ni pluriel : « les Éléphants » = « éléphant »).
- Seul·e à avoir une réponse acceptée dans la catégorie : **15** (bonus désactivable dans le salon ; sans bonus, c’est 10).
- Vide, mauvaise lettre ou refusée : 0.

## Réglages

- **Catégories** : classiques + originales (par défaut, au moins la moitié de classiques), classiques seules (Pays, Animal, Métier… 40), originales seules (« Chose qui pique », « Excuse pour être en retard »… 145), **geek** (78 : Pokémon par type de Feu à Fée, attaques et légendaires ; Dragon Ball, One Piece, Naruto, My Hero Academia, Demon Slayer, L’Attaque des Titans, Ghibli et autres animés ; mangas, jeux vidéo, Harry Potter, Star Wars, Marvel…) ou tout mélangé. Pas plus d’un tiers des catégories d’une même famille (ex. Pokémon) dans une manche. Pas de répétition d’une manche à l’autre tant que la liste n’est pas épuisée.
- **Catégories par manche** : 4, 5, 6, 8 ou 10.
- **Temps** : 60 s, 90 s, 2 min ou 3 min.
- **Manches** : 3, 5, 8 ou 10.
- **Lettres** : sans K Q W X Y Z (par défaut) ou toutes.

## Menu ⋯

« Relancer la manche (autre lettre) », « Arrêter le chrono maintenant », « Compter les points maintenant », « Manche suivante », « Arrêter la partie ». Si un joueur part pendant la correction, ses refus sont retirés.

## Fichiers

`bac/index.html` + `bac/app.js` (téléphone), `bac/tv.html` (écran TV), `bac/jeu.js` (règles et points), `bac/cats.js` (catégories, une par ligne ; en geek, `Famille|Catégorie`), `bac/sync.js` (synchro, clés `rooms/bac-CODE`), `tests/bac.test.js`.
