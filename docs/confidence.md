# Dans la Confidence · le mot secret et son Complice

**Jouer :** https://borisdavid.github.io/jeux/confidence/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/confidence/tv.html#CODE`)

De 4 à 16 joueurs assis ensemble, un téléphone chacun. Les questions se posent à voix haute ; le téléphone sert à recevoir son rôle en secret, à chronométrer et à voter. La télé (facultative) montre le chrono, le mot une fois trouvé, le vote et les résultats.

## Les rôles

À chaque manche :

- **L’Oracle** (à tour de rôle, connu de tous) reçoit un mot secret. Il ne répond que « oui », « non » ou « je ne sais pas ». Il peut changer de mot 3 fois avant le début du chrono.
- **Le Complice** (tiré au sort en secret parmi les autres) connaît aussi le mot. Il doit aider le groupe à le trouver à temps, sans se faire repérer.
- **Les Enquêteurs** (tous les autres) ne connaissent pas le mot.

Chacun touche sa carte pour la voir (et la retouche pour la cacher), puis « J’ai vu ma carte ». Le chrono démarre quand tout le monde est prêt, ou via « Lancer le chrono sans attendre ».

## Déroulé d’une manche

1. **Questions** (3, 4, 5 ou 6 min) : tout le monde pose des questions fermées à l’Oracle et propose des mots. Dès qu’un joueur dit le mot exact, l’Oracle touche « Le mot est trouvé ! » et choisit qui l’a trouvé. Si le temps s’écoule, tout le monde perd la manche (Complice compris) : personne ne marque.
2. **Débat** : il dure autant que la recherche (entre 45 s et 3 min). On discute pour démasquer le Complice. L’hôte peut passer au vote plus tôt.
3. **Vote** (1 min) : chacun vote en secret sur son téléphone, Oracle compris (pas contre soi ni contre l’Oracle). Le plus désigné est accusé ; égalité en tête = personne n’est accusé.

## Points

- Complice démasqué : **+2** pour l’Oracle et chaque Enquêteur.
- Complice impuni : **+4** pour lui, **+1** de plus s’il a trouvé le mot lui-même.
- Dans tous les cas : **+1** à chaque joueur qui a voté contre le Complice, **+1** à l’Enquêteur qui a trouvé le mot.

## Réglages

- **Mots** : facile (objets et animaux du quotidien), moyen, difficile (idées, lieux célèbres, phénomènes…), ou un peu de tout. 963 mots en tout, sans répétition tant que la liste n’est pas épuisée (dans une même salle).
- **Temps pour trouver** : 3 à 6 minutes.
- **Nombre de manches** : chacun Oracle une fois (par défaut), 3, 5, 8 ou 10.

## Si quelqu’un part ou bloque

- Si l’Oracle ou le Complice quitte la partie en cours de manche, la manche est redistribuée. Sous 4 joueurs, retour au salon.
- Menu ⋯ : « Le mot est trouvé » (si l’Oracle n’a pas touché le bouton), « Abandonner », « Passer au vote », « Clore le vote maintenant », « Manche suivante ».
- Le chrono avance tout seul : le téléphone de l’hôte s’en charge, les autres téléphones et la TV prennent le relais.

## Fichiers

`confidence/index.html` + `confidence/app.js` (téléphone), `confidence/tv.html` (écran TV), `confidence/jeu.js` (règles et points), `confidence/mots.js` (mots par difficulté), `confidence/sync.js` (synchro, clés `rooms/conf-CODE`), `tests/confidence.test.js`.
