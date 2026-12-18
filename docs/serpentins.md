# Serpentins ! · chacun sa trace, le dernier en piste gagne

**Jouer :** https://borisdavid.github.io/jeux/serpentins/
**Écran TV (conseillé) :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/serpentins/tv.html#CODE`)
**Seul :** bouton « S’entraîner seul » sur l’accueil (sans salle, record de survie gardé sur le téléphone).

Jeu d’arcade original, de 1 à 8 joueurs, un téléphone chacun. Chaque joueur dirige un serpentin qui avance tout seul et laisse une trace de sa couleur. L’arène s’affiche en grand sur la TV et en petit sur chaque téléphone.

## Règles

- Arène verticale de 720 × 1 080 (demande de Boris le 10/12 : arène verticale, traces, têtes et bonus plus gros). On ne fait que tourner : doigt sur la moitié gauche ou droite de l’écran du téléphone, arène comprise (au clavier : flèches ou Q/D, ou clic à gauche / à droite ; sur ordinateur, l’aide sous l’arène affiche les touches).
- Toucher le bord, une trace (même la sienne) ou la tête d’un autre : éliminé. Deux têtes qui se percutent tombent ensemble (« tête contre tête ») : chaque téléphone teste la tête des autres à l’endroit où elle est vraiment (dernier message prolongé du temps de transport) et le petit bout de trace juste derrière elle ; si un seul des deux téléphones voit le choc, il prévient l’autre qui tombe aussi (correctif du 18/12 : les têtes se traversaient).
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

- **Chaque téléphone fait avancer son propre serpentin** (`Racer` dans `serpentins/jeu.js`, 60 pas/s) avec ce que le doigt tient à l'instant : un virage, même très court, s'applique et s'affiche tout de suite, sans attendre le réseau (refonte du 11/12, après « ça lag, rollbacks, un petit appui revient à la position de départ » avec l'ancien arbitre unique).
- Chaque téléphone publie 20 fois par seconde sur son canal `p-ID` : sa tête (position, angle, état, direction), ses 8 derniers bouts de trace numérotés, son élimination (heure, cause) et les bonus qu'il a touchés. S'il manque des bouts (arrivée en cours de manche), on écrit sur `need` et le joueur concerné publie sa trace complète sur `s-ID`.
- Tout le monde lit les canaux des autres : leurs traces vont dans sa grille de collision (cases de 2 unités) et à l'écran. Les serpentins des autres sont rejoués avec un petit retard : le transport le plus rapide mesuré sur les 4 dernières secondes plus une marge pour la gigue (45 à 220 ms), en interpolant entre deux messages. Ce calcul ne dépend pas de l'heure des appareils (des horloges décalées faisaient sauter l'affichage). Les traces des autres n'entrent dans la grille de collision qu'au moment où elles s'affichent : on ne meurt jamais sur un bout de trace invisible. Mon propre serpentin avance juste avant chaque image (et d'une fraction de pas entre deux), pour un mouvement régulier même si le téléphone ralentit les minuteries (correctifs du 11/12 après « c'est presque pire »).
- **L'arbitre** (`serpentins/arbitre.js`, la TV si elle est ouverte, sinon le téléphone qui lance la manche, inscrit dans `round.auth`) fait apparaître les bonus, accorde chaque bonus au premier qui le réclame, publie les effets sur `arb` (effets contre les autres, bords ouverts, coup d'éponge) et inscrit le résultat 1,6 s après la fin. Points et fin de manche se calculent d'après les heures d'élimination (`SP.status`) ; un téléphone muet 5 s compte comme éliminé.
- Salle (joueurs, couleurs, réglages, points) : transactions sur `rooms/serp-CODE` ; direct : `rooms/serp-CODE-c-NOM`. En secours MQTT : `serp-v1/CODE/state` et `serp-v1/CODE/c/NOM`.
- Si l'arbitre ne publie plus rien pendant 6 s, n'importe quel appareil annule la manche. La manche suivante est lancée par l'hôte à l'heure prévue, les autres téléphones prennent le relais après 2 à 3 s, la TV après 3 s.

## Fichiers

`serpentins/index.html` + `serpentins/app.js` (téléphone), `serpentins/tv.html` (écran TV), `serpentins/jeu.js` (simulation, traces, salle), `serpentins/arbitre.js` (direct d’une manche : mon serpentin, les autres, l’arbitre), `serpentins/draw.js` (dessin de l’arène), `serpentins/sync.js` (synchro), `tests/serpentins.test.js`.
