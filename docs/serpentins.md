# Serpentins ! · chacun sa trace, le dernier en piste gagne

**Jouer :** https://borisdavid.github.io/jeux/serpentins/
**Écran TV (conseillé) :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/serpentins/tv.html#CODE`)
**Seul :** bouton « S’entraîner seul » sur l’accueil (sans salle, record de survie gardé sur le téléphone).

Jeu d’arcade original, de 1 à 8 joueurs, un téléphone chacun. Chaque joueur dirige un serpentin qui avance tout seul et laisse une trace de sa couleur. L’arène s’affiche en grand sur la TV et en petit sur chaque téléphone.

## Règles

- Arène verticale de 720 × 1 080 (demande de Boris le 10/12 : arène verticale, traces, têtes et bonus plus gros). On ne fait que tourner : doigt sur la moitié gauche ou droite de l’écran du téléphone, arène comprise (au clavier : flèches ou Q/D).
- Toucher le bord, une trace (même la sienne) ou la tête d’un autre : éliminé. Deux têtes qui se percutent tombent ensemble.
- La trace s’interrompt toutes les 1,4 à 3,6 s sur une trentaine d’unités : ces trous laissent passer.
- Points : à chaque élimination, chaque joueur encore en piste gagne 1 point. Le dernier survivant gagne la manche.
- Partie en plusieurs manches : objectif = durée × (joueurs − 1), durée Courte 3 / Normale 5 / Longue 8, avec 2 points d’avance. Exemple : 3 joueurs, partie normale → 10 points.
- Vitesse (réglage de l’hôte) : Tranquille 70, Normal 88, Rapide 110 unités/s ; on tourne à 3 rad/s × √(vitesse/100). Trace de 6,5 unités d’épaisseur.
- Compte à rebours de 3,5 s : chacun voit sa tête et une flèche (et son prénom sur la TV). La manche suivante part toute seule 6 s après la fin.
- Les joueurs qui arrivent pendant une manche regardent et jouent la suivante.

### Bonus (réglage « Bonus dans l’arène », oui par défaut)

Un bonus apparaît toutes les 3 à 7 s (3 au plus). Bord vert = pour soi, rouge = contre les autres, bleu = pour tout le monde.

| | Bonus | Effet |
|---|---|---|
| ⚡ | Turbo | soi, 5 s : 1,55 × plus vite |
| 👻 | Fantôme | soi, 5 s : pas de trace, traverse les traces (pas les bords) |
| 🔀 | Pagaille | les autres, 5 s : gauche et droite inversées |
| 🖍️ | Gros feutre | les autres, 6 s : trace 2,6 × plus épaisse |
| 🧽 | Coup d’éponge | tout le monde : toutes les traces effacées |
| 🌀 | Bords ouverts | tout le monde, 7 s : on ressort de l’autre côté (bord en pointillés bleus) |

## Technique

- **Un seul appareil fait tourner la manche** (« l’arbitre ») : l’écran TV s’il est ouvert (il envoie un signe de vie toutes les 2 s sur le canal `tv`), sinon le téléphone qui lance la manche (l’hôte). Le choix est inscrit dans `round.auth`.
- L’arbitre (`serpentins/arbitre.js`) simule à 60 pas/s (`Sim` dans `serpentins/jeu.js`, grille de collision de 2 unités) et publie 20 fois par seconde sur le canal `sim` : têtes (position, angle, état, direction), bonus, points de la manche, derniers événements, et les 8 derniers morceaux de trace numérotés. Les téléphones publient seulement leur direction (−1 / 0 / 1) sur `i-ID`, à chaque changement et toutes les 1,5 s.
- Ceux qui regardent reconstruisent les traces morceau par morceau (`Trails`) ; s’il en manque (arrivée en cours de manche, réseau coupé), ils écrivent sur `need` et l’arbitre publie la copie complète sur `snap`. Entre deux messages, les têtes sont prolongées (0,2 s au plus) pour rester fluides ; sur le téléphone, sa propre tête est en plus anticipée de 0,1 s avec la direction tenue à l’instant, pour que le virage se voie tout de suite.
- Latence : avec la TV comme arbitre, un virage fait un seul aller téléphone → Firebase → TV. Sur les téléphones, l’arène arrive après un aller-retour de plus.
- Salle (joueurs, couleurs, réglages, points) : transactions sur `rooms/serp-CODE` ; direct : `rooms/serp-CODE-c-NOM`. En secours MQTT : `serp-v1/CODE/state` et `serp-v1/CODE/c/NOM`.
- Fin de manche : l’arbitre inscrit le résultat 1,6 s après la dernière élimination. Si l’arbitre ne publie plus rien pendant 5 s, n’importe quel appareil annule la manche. La manche suivante est lancée par l’hôte à l’heure prévue, les autres téléphones prennent le relais après 2 à 3 s, la TV après 3 s.

## Fichiers

`serpentins/index.html` + `serpentins/app.js` (téléphone), `serpentins/tv.html` (écran TV), `serpentins/jeu.js` (simulation, traces, salle), `serpentins/arbitre.js` (arbitre et relais), `serpentins/draw.js` (dessin de l’arène), `serpentins/sync.js` (synchro), `tests/serpentins.test.js`.
