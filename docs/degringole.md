# Dégringole ! · blocs qui tombent, à plusieurs

**Jouer :** https://borisdavid.github.io/jeux/blocs/
**Écran TV :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/blocs/tv.html#CODE`)
**Seul :** bouton « S’entraîner seul » sur l’accueil (sans salle, record gardé sur le téléphone).

Jeu original de blocs qui tombent : de 1 à 12 joueurs, un téléphone chacun. La télé (facultative) montre les plateaux de tout le monde en direct.

## Règles

- Plateau de 10 × 20. Neuf pièces en cubes « bonbons » : sept de quatre cubes et deux petites de trois (le bâtonnet et le coin). Tirage par sacs de neuf ; **tout le monde reçoit la même suite de pièces** dans une manche.
- Réglage « Pièces » (hôte, et sur l’accueil pour l’entraînement solo) : les 9 pièces (défaut) ou seulement les 7 de quatre cubes.
- Une ligne complète disparaît. La pile dépasse le haut : **K.O.**
- Lignes envoyées à un adversaire (au hasard parmi ceux encore en jeu, jamais deux fois de suite le même quand c’est possible) : 2 lignes d’un coup → 1, 3 → 2, 4 → 4 ; série (lignes à plusieurs poses de suite) +1 à +4 ; plateau entièrement vidé +4.
- Lignes reçues : annoncées en rouge à gauche du plateau, elles montent par le bas (avec un trou dans une colonne) à la pose suivante qui n’efface rien, 10 au plus d’un coup. Effacer des lignes avant les annule d’autant.
- Vitesse : départ Tranquille / Normal / Rapide (réglage de l’hôte), +1 niveau toutes les 8 lignes et, à plusieurs, toutes les 35 s.
- Le dernier en vie gagne la manche (compteur de manches gagnées, record de score par joueur). Un téléphone qui ne donne plus de nouvelles pendant 12 s est compté K.O. ; recharger la page en pleine manche = K.O.
- Compte à rebours de 4 s au départ. Les joueurs qui arrivent pendant une manche regardent et jouent la suivante.

## Commandes

- Glisser à gauche/droite : déplacer · toucher : tourner · glisser vers le bas : descendre · lancer vers le bas : chute directe · lancer vers le haut : réserve.
- Boutons en bas : Réserve, Tourner ↺, Tourner ↻, Chute. Au clavier (ordinateur) : ← → déplacer, ↓ descendre, Espace chute, ↑ ou X tourner, Z ou W tourner dans l’autre sens, C réserve, P ou Échap pause (entraînement). Sur ordinateur, l’aide sous le plateau affiche ces touches au lieu des gestes tactiles.
- Réserve : une pièce mise de côté, une fois par pièce posée.

## Technique

- Chaque téléphone fait tourner son propre plateau (`blocs/jeu.js`, objet `Game`) et publie ~5 fois par seconde un résumé : plateau (200 caractères), score, lignes, lignes en attente, et `out` = total de lignes envoyées à chaque adversaire. Chaque joueur lit les `out` des autres et ajoute la différence à ses pénalités (rien ne se perd ni ne se compte deux fois).
- Salle (joueurs, manches, classement) : transactions sur `rooms/blocs-CODE` ; plateaux en direct : `rooms/blocs-CODE-j-ID`, écrit par le seul joueur concerné. En secours MQTT : topics `blocs-v1/CODE/state` et `blocs-v1/CODE/j/ID`.
- Fin de manche : le téléphone de l’hôte la clôt, les autres prennent le relais après 1,5 s, la TV après 3 s.

## Fichiers

`blocs/index.html` + `blocs/app.js` (téléphone), `blocs/tv.html` (écran TV), `blocs/jeu.js` (règles du plateau et de la salle), `blocs/draw.js` (dessin des plateaux), `blocs/sync.js` (synchro), `tests/blocs.test.js`.
