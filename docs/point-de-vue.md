# Point de Vue · chasse aux photos

**Jouer :** https://borisdavid.github.io/jeux/point-de-vue/
**Écran TV :** aucun (on joue dehors) ; à la fin, chaque téléphone affiche la galerie « avant / après ».

Une chasse aux photos en vrai, dans un quartier, un parc ou un village. L’organisateur prépare des photos d’endroits de la zone ; les joueurs, en équipes ou chacun pour soi, doivent retrouver l’endroit exact de chaque photo et la reprendre sous le même angle. Jeu original.

## Préparer (l’organisateur)

1. « Organiser une chasse », puis partager le lien ou le QR code.
2. **La zone de jeu** : un texte libre (« Le Vieux Lyon, entre la Saône et la cathédrale ») et, si on veut, un centre (« Ma position comme centre ») : les joueurs ont alors un lien vers la carte OpenStreetMap.
3. **Les photos** (jusqu’à 30), cachées aux joueurs jusqu’au départ :
   - « 🎲 Photos de rue au hasard dans la zone » (gratuit, sans bouger de chez soi) : l’appli pioche des vues de rue **Panoramax** (la base libre de photos de rue, équivalent ouvert de Street View, bien fournie en France) dans un cercle de 300 m, 600 m, 1 km ou 2 km autour du centre de la zone, de sa position ou de coordonnées collées ; 1 à 10 photos d’un coup, bien réparties (jamais deux vues à quelques mètres l’une de l’autre), les vues 360° sont écartées. Chaque vue arrive avec sa position GPS (aide chaud / froid et validation automatique possibles). Dans une photo : « 🔄 Une autre vue de rue au hasard » la remplace. Crédit « 📷 Panoramax » sous la photo.
   - « Prendre une photo » : appareil photo, et la position GPS est notée en même temps ;
   - « Depuis la galerie » (plusieurs d’un coup) : photos déjà prises, ou **captures d’écran de Street View** (dans Google Maps, recadrer pour cacher le nom de la rue).
   - En touchant une photo : un **indice** facultatif, et sa **position** (« Je suis à l’endroit », ou coller des coordonnées / un lien Google Maps ou OpenStreetMap ; un lien court `maps.app.goo.gl` n’est pas lisible). Flèches ↑ ↓ pour l’ordre.
   - Street View en direct dans l’appli demande une clé Google (compte Google Cloud avec carte bancaire) : on passe par Panoramax, ou par une capture d’écran Street View.
4. **Règles** : format, ordre, durée (20 min à 2 h, ou sans limite), en équipes (2 à 6 : Renards, Hiboux, Écureuils, Hérissons, Blaireaux, Lièvres) ou chacun pour soi, qui valide, validation GPS automatique, aide GPS, prix d’un indice.
5. Par défaut l’organisateur **arbitre** (il connaît les lieux) ; « Je joue aussi » le met dans une équipe, et les photos du salon sont alors floutées chez lui (« Touche pour voir ») pour qu’il découvre les vues tirées au hasard en même temps que les autres. Il peut mélanger les équipes ou toucher un prénom pour le changer d’équipe ; chacun peut aussi choisir la sienne.

## Formats

- **Une seule photo** : la n° 1 de la liste, pour tout le monde ; la course.
- **Toutes d’un coup** : toutes les photos visibles, dans l’ordre qu’on veut.
- **En chaîne** : une photo à la fois, la valider débloque la suivante. Ordre **décalé par équipe** (même lot, chaque équipe commence à un endroit différent du lot, réparti le plus loin possible : personne ne suit personne), **au hasard par équipe**, ou **le même pour tous**.

## Jouer

- La photo s’affiche en grand (toucher pour l’agrandir, on peut zoomer). « 💡 Voir l’indice » coûte des points si le réglage le dit.
- **Aide GPS** (si la position de la photo est notée) : « 📡 Activer l’aide GPS », puis chaud / froid (Glacial, Froid, Tiède, Chaud, Très chaud, Brûlant !) ou la distance exacte, mise à jour en marchant.
- Sur place, « 📸 J’y suis : je reprends la photo » ouvre l’appareil photo. La photo part avec la position du téléphone. Une photo à la fois en attente par équipe (« Annuler l’envoi » possible).
- **Validation** : l’organisateur (ou, réglage « Orga ou autres équipes », n’importe quel joueur d’une autre équipe) voit l’originale et la reprise côte à côte, avec la distance GPS entre les deux, et valide ou refuse (« Pas le bon endroit », « Pas le même angle », « Trop loin / trop près », « Photo floue »). Le téléphone vibre quand une photo arrive. Jamais quelqu’un de l’équipe qui a envoyé, sauf s’il n’y a personne d’autre. Option : validée toute seule si le GPS place la photo à moins de 40 m du lieu (plus la marge du GPS, 30 m au plus).
- L’équipe voit « Validée ! » (vert) ou « Refusée : raison » (rouge) et peut réessayer.

## Points et fin

- 10 points par photo trouvée, +5 pour la première équipe qui l’a reprise (heure d’envoi), moins le prix de l’indice éventuel (0, 3 ou 5). À égalité, l’équipe qui a fini le plus tôt gagne.
- Fin : à la fin du chrono, quand toutes les équipes ont tout trouvé, ou « Terminer la chasse » (organisateur). Les photos envoyées avant la fin peuvent encore être validées.
- Écran de fin : classement et **galerie avant / après** (l’originale et la reprise de chaque équipe, lien « où c’était » sur la carte). « Nouvelle chasse (mêmes photos) » ramène au salon.
- L’organisateur suit tout sur un tableau : photos à valider, grille équipes × photos (✓, ⏳, ✗, • photo cherchée en ce moment), classement, fil en direct.

## Technique

- Panoramax : `GET https://api.panoramax.xyz/api/search?bbox=…&limit=400` depuis le téléphone (API libre, sans clé), lu par `PDV.pmxParse` puis réparti par `PDV.spread`. Le canal de la photo garde l’adresse de l’image (`{ u }`) au lieu de l’image elle-même (`{ d }`).
- `point-de-vue/index.html` + `point-de-vue/app.js` (téléphone et ordinateur), `point-de-vue/jeu.js` (règles, ordres, validation, points, GPS), `point-de-vue/sync.js` (synchro de Gribouille, préfixe `pdv-`), `tests/point-de-vue.test.js`.
- La chasse est un état JSON sous `rooms/pdv-CODE`, modifié par transactions. Les images passent à part : `rooms/pdv-CODE-c-p-ID` (photo à retrouver) et `rooms/pdv-CODE-c-s-ID` (photo reprise), en JPEG redimensionné (1080 px de grand côté, ~100 à 300 Ko). Elles ne sont chargées que quand elles s’affichent.
- Le champ fichier est unique et hors de l’écran redessiné (sinon il disparaît pendant que l’appareil photo est ouvert). GPS : `getCurrentPosition` à l’envoi, `watchPosition` pour le radar.
- Discussion (`chat.js`) et `clavier.js` branchés comme dans les autres apps.
