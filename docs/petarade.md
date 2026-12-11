# Pétarade ! · pétards et cagettes, le dernier debout gagne

**Jouer :** https://borisdavid.github.io/jeux/petarade/
**Écran TV (facultatif) :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/petarade/tv.html#CODE`)
**Seul :** bouton « Contre des robots » sur l’accueil (sans salle, 1 à 7 robots, partie en 3/5/7 manches).

Jeu original de pétards dans une arène en grille, de 2 à 8 participants (robots compris), un téléphone chacun. Demandé par Boris le 10/12 (« un équivalent à Bomberman ») : même genre (poser des explosifs dans un labyrinthe, murs cassables, bonus, dernier debout), mais nom, personnages, décor et surprises propres au jeu. Rangé dans « Jeux d’arcade » sur l’accueil.

## Règles

- L’arène : bornes de pierre au bord et une case sur deux (indestructibles), cagettes ailleurs (74 % des cases libres), départs dégagés (3 × 3 autour de chaque départ). 13 × 11 jusqu’à 4 participants, 17 × 13 au-delà (départs dans les coins puis au milieu des bords).
- Un pétard éclate 2,4 s après avoir été posé, en croix, sur 2 cases au départ. Les flammes (0,5 s) s’arrêtent aux bornes et à la première cagette (qui brûle puis disparaît en laissant sa surprise éventuelle), détruisent une surprise posée au sol, allument les autres pétards en chaîne, et mettent hors jeu tous ceux qui sont dedans (soi compris).
- On traverse les autres joueurs, pas les pétards (sauf celui qu’on vient de poser sous ses pieds).
- Le dernier debout gagne la manche (+1). Si les derniers tombent ensemble (0,7 s de marge), manche nulle. Premier à 3, 5 ou 7 manches gagnées = vainqueur de la partie (👑). Manche suivante automatique 6 s après.
- Au bout du temps réglé (1 min 30, 2 min, 3 min), **l’arène se resserre** : une borne tombe toutes les 0,28 s, en spirale du bord vers le centre, et écrase qui est dessous. S’il ne reste plus que des robots, le resserrement démarre tout de suite et va plus vite (0,12 s).

### Surprises (dans 30 % des cagettes, 50 % avec « beaucoup »)

| | Surprise | Effet | Tirage |
|---|---|---|---|
| 🔥 | Flamme | portée +1 (8 au plus) | 34 % |
| 🧨 | Pétard | un pétard de plus en même temps (8 au plus) | 33 % |
| 👟 | Baskets | vitesse 3,4 → +0,55 case/s par paire (4 au plus) | 15 % |
| 🥾 | Botte | pousser un pétard en marchant dessus : il glisse (9 cases/s) jusqu’au premier obstacle | 9 % |
| 🫧 | Bulle | protège d’une explosion (puis 1 s d’invulnérabilité) | 9 % |

### Commandes

- Pouce gauche (moitié gauche de l’écran) : manette 4 directions, posée là où le pouce touche (elle suit le pouce s’il s’éloigne). On se recentre tout seul dans les allées et on se glisse dans un passage quand on arrive presque en face.
- Toute la moitié droite = gros bouton 🧨 (le chiffre dessous : pétards disponibles).
- Clavier (ordinateur) : flèches ou ZQSD, Espace (ou Entrée) pour un pétard. Sur ordinateur, la manette et le bouton tactiles ne sont plus dessinés et une aide des touches reste en bas de l’écran.
- Téléphone en hauteur : arène en haut, commandes en bas. À l’horizontale : arène au milieu, commandes sur les côtés.

### Robots

Réglage de l’hôte (0 à 5, 8 participants au plus), noms « Robot Pétoche », « Robot Mèche »… Ils sont stockés dans la salle (`bots`) et marquent des points comme les autres. Ils calculent quand chaque case sera dans les flammes (chaînes comprises), fuient vers la case sûre la plus proche, ne posent un pétard que s’il touche une cagette ou un adversaire **et** qu’une cachette est atteignable à temps, puis vont vers les surprises, les cagettes ou les autres.

## Technique

- Même principe que Serpentins ! et Angle Mort : **un seul appareil fait tourner la manche** (« l’arbitre ») : l’écran TV s’il est ouvert (signe de vie toutes les 2 s sur le canal `tv`), sinon le téléphone qui lance. Inscrit dans `round.auth`.
- L’arbitre (`petarade/arbitre.js`) simule à 60 pas/s (`Sim` dans `petarade/jeu.js`) et publie 20 fois par seconde sur le canal `sim` : taille `w`/`h`, grille en texte `g` (`.` sol, `#` borne, `x` cagette, `*` cagette qui brûle, `a`–`e` surprises), joueurs `[x*100, y*100, regard, état, pétards, portée, baskets, éliminations]`, pétards `[x*100, y*100, mèche, propriétaire, portée]`, cases en flammes `f`, 24 derniers événements, temps avant resserrement, écho `pg` pour mesurer l’aller-retour.
- Les téléphones publient sur `i-ID` `{ d (0-4), b (nombre total d’appuis sur 🧨), c }` à chaque changement et toutes les 250 ms (un compteur plutôt qu’un booléen : un appui n’est jamais perdu).
- **Anticipation** : le téléphone déplace son bonhomme tout de suite avec les mêmes règles (`PT.move` + `PT.blocker(message)`), compare à la position de l’arbitre d’il y a un aller-retour et corrige d’un quart (recalage au-delà de 1,2 case). Les autres sont affichés avec un message de retard, interpolés.
- Fin : résultat inscrit 1,8 s après la fin. Arbitre muet 5 s → manche annulée. On peut rejoindre la salle pendant une manche : on regarde et on joue à la suivante.
- Salle : transactions sur `rooms/pet-CODE` ; direct : `rooms/pet-CODE-c-NOM`. En secours MQTT : `pet-v1/CODE/state` et `pet-v1/CODE/c/NOM`. Discussion commune : `chat.js` (`rooms/pet-CODE-chat`).

## Fichiers

`petarade/index.html` + `petarade/app.js` (téléphone), `petarade/tv.html` (écran TV), `petarade/jeu.js` (arène, déplacements, simulation, robots, salle), `petarade/arbitre.js` (arbitre), `petarade/draw.js` (dessin), `petarade/sync.js` (synchro), `tests/petarade.test.js`.
