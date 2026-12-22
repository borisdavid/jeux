# Planque-toi ! · cache-cache GPS

**Jouer :** https://borisdavid.github.io/jeux/planque/
**Écran TV :** aucun (on joue dehors). Un joueur « arbitre » voit tout le monde sur son téléphone ou sa tablette.

Cache-cache en vrai, dans un parc ou un quartier, dans l’esprit de l’appli iPhone SCRAM. 2 à 40 joueurs, robots possibles pour essayer seul.

## Préparer

1. L’hôte crée la partie, active sa position (la zone se place autour de lui) et peut la déplacer : on glisse la carte, un curseur règle la largeur (100 m à 6 km).
2. Les autres rejoignent par lien, QR code ou code à 6 caractères, et activent leur position. Le point vert devant un prénom veut dire « GPS prêt ».
3. Rôle souhaité : peu importe, chasseur, fuyard ou arbitre. Nombre de chasseurs automatique (1 pour 5) ou fixé.
4. Réglages tout prêts : Rapide (15 min, 300 m), Standard (30 min, 600 m), Grand parc (1 h, 1,6 km), ou réglage détaillé.

## Jouer

- **Avance** : les fuyards se cachent, les chasseurs comptent. Pas de contrôle de la zone pendant ce temps.
- **Signalement** : à intervalle fixe, les chasseurs voient où était chaque fuyard, avec l’ancienneté. Le premier arrive un intervalle après le départ des chasseurs. Les fuyards ne voient jamais les chasseurs ; chaque camp voit les siens en direct.
- **Zone** : elle rétrécit en continu, ou par « couvre-feu » (quatre sauts, chacun dans le cercle précédent, annoncé 1 minute avant), ou reste fixe, ou n’existe pas. Fin au centre ou au hasard. Hors zone 30 s : visible en direct. 2 min : pris. Marge pour l’imprécision du GPS, 25 m au plus.
- **Capture** : en vrai, main sur l’épaule. Le chasseur la déclare et le fuyard confirme, ou le fuyard se déclare lui-même. L’hôte peut trancher (menu).
- **Modes** : Classique (pris = éliminé, on suit la fin sur la carte), Infection (pris = chasseur).
- **Jokers** (option) : un par fuyard, leurre (faux endroit à moins de 200 m) ou brouillage (rien) pour le prochain signalement ; un radar pour toute l’équipe des chasseurs (signalement immédiat).
- **Frisson** (option) : le téléphone du fuyard vibre si un chasseur est à moins de 80 m.
- **Fin** : les fuyards gagnent s’il en reste un à la fin du chrono. Bilan : temps tenus, prises, distances, et rediffusion de la manche sur la carte.
- Arriver en cours de manche : on renforce les chasseurs.

## Sécurité

Bouton triangle : appel du 112, coordonnées à dicter, et appui de 2 s pour mettre la partie en pause et montrer sa position à tous.

## Limite importante : le téléphone doit rester allumé

Une page web ne reçoit plus le GPS quand le téléphone est verrouillé. L’écran est donc maintenu allumé, et le **mode poche** affiche un écran noir qui ignore les touches (on glisse pour rouvrir). Si un téléphone ne répond plus au moment d’un signalement, les chasseurs voient sa dernière position connue, marquée « muet ». L’appli Android a la même limite, car elle affiche le site.

Les sons sont coupés par défaut pour les fuyards (menu › Son). L’iPhone ne vibre pas depuis une page web.

## Technique

- `planque/jeu.js` (règles, zone, signalements, captures, robots), `planque/app.js` (interface, carte, GPS), `planque/sync.js`, `leaflet.js` 1.9.4 (licence dans `leaflet-LICENSE.txt`), `tests/planque.test.js`.
- État sous `rooms/plq-CODE`. Canaux : `-c-p-ID` position en direct (toutes les 4 à 12 s, écoutée seulement par son camp, les arbitres et les joueurs pris), `-c-g-ID` signalement publié par le téléphone du fuyard lui-même, `-c-t-ID` tracé publié à la fin.
- Les positions en direct sont effacées à la fin de la manche, les tracés à la manche suivante, au départ du joueur ou à la fermeture de la partie.
- Le temps de jeu est compté depuis le départ, pauses déduites, à l’heure du serveur ; la zone et les signalements s’en déduisent sur chaque téléphone.
- Les robots vivent sur le téléphone de l’hôte : ils s’arrêtent si ce téléphone se met en veille. Ils traversent les murs.
- Cartes : OpenStreetMap (plan, et nuit par filtre de couleur) et photos aériennes IGN (France). Sans clé. Ne pas précharger de tuiles et garder l’attribution visible : règles d’OpenStreetMap.
