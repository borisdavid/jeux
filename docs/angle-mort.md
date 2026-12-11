# Angle Mort · match à mort vu du dessus, on ne voit que devant soi

**Jouer :** https://borisdavid.github.io/jeux/angle-mort/
**Écran TV (facultatif) :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/angle-mort/tv.html#CODE`)
**Seul :** bouton « Contre des robots » sur l’accueil (sans salle, 1 à 7 robots).

Jeu de tir original en 2D vu du dessus, chacun pour soi, de 1 à 8 participants (robots compris), un téléphone chacun, de préférence tenu à l’horizontale. Demandé par Boris le 10/12 : « jeu de tir match à mort en 2D vue du dessus avec différentes maps, armes et où le champ de vision est devant le perso (on ne voit pas les autres à travers le mur) ».

## Règles

- Chaque téléphone montre sa propre vue : la caméra suit le joueur, la carte est dans le noir sauf son **cône de vision** (demi-angle 47°, 470 unités) et un petit cercle de 64 unités tout autour. Les murs arrêtent la vue : les autres joueurs et leurs balles ne sont dessinés que dans la zone éclairée. Les objets à ramasser et les murs restent visibles (pâles) dans le noir ; les explosions s’« entendent » (un cercle pâle) même hors de vue.
- 100 points de vie. Éliminé : retour 3 s plus tard sur le point d’apparition le plus éloigné des autres, protégé 1,6 s (la protection saute dès qu’on tire).
- +1 frag par adversaire éliminé, −1 si on s’élimine soi-même (bazooka). Fin au bout du temps (3, 5 ou 8 min) ou dès qu’un joueur atteint l’objectif (10 frags, 20 frags, ou fin du temps seulement). Classement : frags, puis le moins de morts. Une victoire (🏆) est comptée au premier s’il a strictement plus de frags que le deuxième.
- On peut rejoindre la salle en pleine partie : on entre directement dans le match. Quitter la salle retire son personnage.

### Commandes

- Pouce gauche (moitié gauche de l’écran) : manette de déplacement, posée là où le doigt touche.
- Pouce droit : manette de visée. Pousser jusqu’au cercle en pointillés (62 % du rayon) = tir continu. Petite touche rapide à droite = un tir droit devant. Sans visée, on regarde dans le sens de la marche.
- Clavier/souris (ordinateur) : ZQSD/WASD ou flèches, la souris vise (curseur en viseur), clic ou espace pour tirer. Sur ordinateur, les manettes tactiles ne sont plus dessinées et une aide des touches reste en bas de l’écran.
- Coups reçus : arc rouge du côté d’où vient le tir, bord de l’écran rougi, vibration. Coup porté : petit viseur blanc.

### Armes (ramassées sur la carte, réapparition 14 s après)

| | Arme | Dégâts | Cadence | Portée | Munitions | Particularité |
|---|---|---|---|---|---|---|
| 🔫 | Pistolet | 22 | 0,34 s | 620 | illimitées | arme de départ |
| ⚡ | Mitraillette | 11 | 0,085 s | 540 | 70 | peu précise |
| 💥 | Fusil à pompe | 7 × 14 | 0,85 s | 290 | 8 | éventail de plombs |
| 🎯 | Fusil de précision | 95 | 1,15 s | 1 300 | 6 | cône plus étroit (29°) mais plus long (760) |
| 🚀 | Bazooka | 105 au centre | 1,1 s | 900 | 4 | explosion de rayon 92 (dégâts dégressifs, moitié pour le tireur, pas à travers les murs) |

➕ Trousse de soin : +50 PV (seulement si on est blessé), revient 20 s après. Munitions épuisées : retour au pistolet.

### Cartes (32 × 20 cases de 50 unités, symétriques)

L’Entrepôt (caisses), Les Bureaux (pièces et portes), La Cour aux piliers (dégagée, pour le fusil de précision), Les Ruelles (dédale). Réglage « Au hasard » : jamais deux fois la même de suite. Les cartes sont dessinées dans `angle-mort/jeu.js` (`MAPS`) : un quart en ASCII reproduit en miroir, objets placés à part.

### Robots

Réglage de l’hôte (0 à 5, 8 participants au plus), noms « Robot Boulon », « Robot Pixel »… Ils suivent les mêmes règles de vision (cône + murs) : temps de réaction 0,28 à 0,55 s, petite erreur de visée, se déplacent de côté en combat, cherchent armes et soins, se retournent quand on leur tire dessus. Chemins : distance en cases calculée à la demande (`field`).

## Technique

- **Un seul appareil fait tourner la partie** (« l’arbitre ») : l’écran TV s’il est ouvert (signe de vie toutes les 2 s sur le canal `tv`), sinon le téléphone de l’hôte. Le choix est inscrit dans `round.auth`. Même principe que Serpentins !.
- L’arbitre (`angle-mort/arbitre.js`) simule à 60 pas/s (`Sim` dans `angle-mort/jeu.js`, robots compris) et publie 20 fois par seconde sur le canal `sim` : identifiants, joueurs `[x*2, y*2, angle*100, pv, arme, munitions, état, retour, touches reçues, direction du dernier coup, frags, morts]`, balles en vol, objets disponibles, 16 derniers événements, temps restant, et l’écho `pg` de la dernière heure envoyée par chaque téléphone (pour mesurer l’aller-retour).
- Les téléphones publient sur `i-ID` leur commande `{ mx, my, a, f }` (×100) à chaque changement (au plus toutes les 45 ms) et toutes les 300 ms.
- **Anticipation** : le téléphone déplace son propre personnage tout de suite (mêmes collisions que l’arbitre) et vise immédiatement ; à chaque message il compare la position de l’arbitre à la sienne d’il y a un aller-retour et corrige l’écart d’un quart (recalage net au-delà de 140 unités). Les autres joueurs sont affichés avec un message de retard, interpolés ; les balles sont prolongées.
- Fin : l’arbitre inscrit le résultat 3 s après la fin. Arbitre muet 6 s → partie annulée. L’hôte relance (« Rejouer ») ou revient aux réglages.
- Salle : transactions sur `rooms/am-CODE` ; direct : `rooms/am-CODE-c-NOM`. En secours MQTT : `am-v1/CODE/state` et `am-v1/CODE/c/NOM`. Discussion commune : `chat.js` (`rooms/am-CODE-chat`).

## Fichiers

`angle-mort/index.html` + `angle-mort/app.js` (téléphone), `angle-mort/tv.html` (écran TV), `angle-mort/jeu.js` (cartes, armes, vision, simulation, robots, salle), `angle-mort/arbitre.js` (arbitre), `angle-mort/draw.js` (dessin), `angle-mort/sync.js` (synchro), `tests/angle-mort.test.js`.
