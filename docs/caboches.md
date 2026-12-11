# Caboches ! · foot à grosses têtes en 1 contre 1

**Jouer :** https://borisdavid.github.io/jeux/caboches/
**Écran TV (facultatif) :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/caboches/tv.html#CODE`)
**Seul :** bouton « Contre le robot » sur l’accueil (sans salle, robot facile, moyen ou costaud, durée au choix).

Jeu original de foot en 1 contre 1 vu de côté, avec des joueurs à grosse tête, un téléphone chacun. Demandé par Boris le 11/12 (« un équivalent 1v1 de Head Soccer ») : même genre (deux grosses têtes qui courent, sautent, font des têtes et frappent, deux cages, match chronométré), mais nom, personnages, décor (city-stade au coucher du soleil) et règles propres au jeu. Rangé dans « Jeux d’arcade » sur l’accueil.

## Règles

- Terrain vu de côté (16 × 9 unités) : sol, murs, plafond, une cage à chaque bout (1,3 de profondeur, 3 de haut) avec un **toit** qui renvoie le ballon. On ne passe pas par-dessus les cages ; dessous, on se cogne au toit.
- Chaque joueur : une grosse tête (qui fait des **têtes**) et une chaussure devant. Course 6,2 unités/s, saut à ~2,3 unités de haut. Les deux joueurs se poussent (on peut atterrir sur la tête de l’autre).
- **Frappe** (🦶) : la jambe balaie vers l’avant ; si le ballon est au pied pendant la montée, il part à 16 unités/s vers le but adverse, rasant si on frappe tôt, lobé si on frappe tard (ou si le ballon est haut).
- **Super frappe** : la jauge (anneau autour du bouton 🦶) se remplit avec le temps (1,6 %/s) et de 9 % à chaque touche de balle. Pleine, la frappe suivante part à 25 unités/s, presque sans retomber, enflammée ; l’adversaire qui la prend sur la tête est **sonné** 1,2 s (il ne bouge plus).
- **But** : ballon entièrement dans la cage, sous le toit. Pause de 2,2 s puis remise en jeu (chacun chez soi, le ballon tombe du milieu, légèrement vers celui qui vient d’encaisser).
- **Fin** : au bout du temps (1 min, 1 min 30, 2 min ou 3 min), le meilleur score gagne. Égalité : **but en or** (le prochain but gagne), une minute au plus, sinon match nul. Quitter la salle en plein match = défaite par forfait.
- **À plusieurs** (jusqu’à 8) : une file d’attente. Les deux premiers jouent, **le gagnant reste**, le perdant repasse en fin de file (match nul : les deux). On change de côté d’un match à l’autre. Le match suivant part tout seul 8 s après. Classement : victoires, puis buts marqués. L’hôte peut revenir à la salle (victoires gardées) ou les remettre à zéro.
- **Robot** : réglage de l’hôte (aucun, facile, moyen, costaud) ; il prend sa place dans la file comme un joueur et compte ses victoires. Il se place entre le ballon et son but, repasse derrière le ballon, saute quand le ballon arrive haut, frappe quand il est au pied ; le niveau change son temps de réaction, sa vitesse et sa précision.

### Commandes

- Téléphone à l’horizontale (conseillé) : terrain au milieu, ◀ ▶ en bas à gauche, 🦶 tir et ⤒ saut en bas à droite. En hauteur : terrain en haut, les 4 boutons en bas.
- L’écran est coupé en 4 bandes verticales (◀ | ▶ | tir | saut) : pas besoin de viser le bouton, et on glisse le pouce de ◀ à ▶.
- Clavier (ordinateur) : ← → (ou Q D) pour courir, ↑ (ou Z) pour sauter, espace (ou ↓) pour frapper. Sur ordinateur, seuls le bouton de tir (jauge du super tir) et une aide des touches restent affichés.

## Technique

- Même principe que Pétarade ! et Serpentins ! : **un seul appareil fait tourner le match** (« l’arbitre ») : l’écran TV s’il est ouvert (signe de vie toutes les 2 s sur le canal `tv`), sinon le téléphone qui lance. Inscrit dans `round.auth`.
- L’arbitre (`caboches/arbitre.js`) simule à 60 pas/s (`Sim` dans `caboches/jeu.js`, ballon en 3 sous-pas) et publie 20 fois par seconde sur le canal `sim` : phase `ph` (`cd`, `go`, `goal`, `end`), score `sc`, temps restant `left`, but en or `gold`, joueurs `[x*100, y*100, état, frappe, jauge, vy*10]`, ballon `[x*100, y*100, super, vx*10, vy*10]`, 24 derniers événements, écho `pg` pour mesurer l’aller-retour.
- Les téléphones publient sur `i-ID` `{ m (-1, 0, 1), j (appuis sur saut), k (appuis sur tir), c }` à chaque changement et toutes les 250 ms (des compteurs : un appui n’est jamais perdu).
- **Anticipation** : le téléphone fait courir et sauter son joueur tout de suite avec les mêmes règles (`CB.movePlayer`), sans traverser l’adversaire, compare à la position de l’arbitre d’il y a un aller-retour et corrige d’un quart (recalage au-delà de 1,5). L’adversaire et le ballon sont affichés avec un message de retard, interpolés.
- Fin : résultat inscrit 2 s après la fin. Arbitre muet 5 s → match annulé. On peut rejoindre la salle pendant un match : on regarde et on prend sa place dans la file.
- Salle : transactions sur `rooms/cab-CODE` ; direct : `rooms/cab-CODE-c-NOM`. En secours MQTT : `cab-v1/CODE/state` et `cab-v1/CODE/c/NOM`. Discussion commune : `chat.js` (`rooms/cab-CODE-chat`).

## Fichiers

`caboches/index.html` + `caboches/app.js` (téléphone), `caboches/tv.html` (écran TV), `caboches/jeu.js` (terrain, physique, robot, salle), `caboches/arbitre.js` (arbitre), `caboches/draw.js` (dessin), `caboches/sync.js` (synchro), `tests/caboches.test.js`.
