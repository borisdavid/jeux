# Sur le Front ! · faire deviner en équipe

**Jouer :** https://borisdavid.github.io/jeux/front/
**Écran TV :** bouton « 📺 Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/front/tv.html#CODE`), en mode « chacun son téléphone »

Jeu d’ambiance en 2, 3 ou 4 équipes (réglage « Nombre d’équipes » : Soleils ☀️, Lunes 🌙, Étoiles ⭐, Comètes ☄️), original, inspiré du principe des jeux « le mot sur le front » (une minute pour faire deviner un maximum de mots, chaque thème avec sa propre façon de faire deviner, plus une contrainte tirée au sort). De 4 joueurs à une trentaine.

## Deux façons de jouer

- **Un seul téléphone** (« Jouer sur ce téléphone ») : on forme les deux équipes (noms d’équipe modifiables, prénoms facultatifs pour savoir qui devine). Celui qui devine tient le téléphone sur son front, écran tourné vers son équipe ; le mot s’affiche en énorme, en plein écran. Il tape l’écran côté **main droite** quand il a trouvé, côté **main gauche** pour passer (vu de face : moitié gauche = trouvé, moitié droite = passer, les coéquipiers peuvent aussi toucher). Option « Valider en inclinant » : écran vers le sol = trouvé, vers le plafond = passer (permission demandée sur iPhone). La partie est gardée dans le téléphone (« Reprendre la partie en cours » sur l’accueil) ; rien ne passe par internet.
- **Chacun son téléphone** : on crée une partie (code + QR + lien d’invitation, accueil « Rejoindre » en avant comme les autres jeux). Le devineur ne voit **pas** les mots, seulement le chrono (et un bouton « Je passe »). Ses coéquipiers voient le mot et touchent « Trouvé ! » / « Passer ». L’équipe adverse voit aussi le mot, la règle et la contrainte, et peut toucher « Faute ! » : le mot est annulé. Il faut au moins 2 joueurs par équipe. Le bouton ⇄ fait passer un joueur à l’équipe suivante ; en repassant à moins d’équipes, les joueurs des équipes retirées sont répartis dans les plus petites. Chacun peut changer d’équipe (⇄), l’hôte peut mélanger les équipes, renommer les équipes et retirer un joueur.

## Qui voit le mot ?

Réglage du salon, pour les deux modes et les deux façons de jouer :
- **🙈 Tout le monde sauf le devineur (sur le front)**, par défaut : un joueur devine, les autres voient le mot et le font deviner.
- **🗣️ Un seul, qui fait deviner les autres** : le joueur dont c’est le tour (le « meneur », qui tourne comme le devineur) est le seul à voir le mot et le fait deviner à son équipe (ou à tout le monde, sans équipes). Un seul téléphone : il le tient face à lui, écran caché, touche à droite = trouvé, à gauche = passer (pas d’inclinaison). Multi : le meneur voit le mot et touche « Trouvé ! » / « Passer », ses coéquipiers voient « Devine ! », les équipes adverses voient le mot et peuvent signaler une faute. Sans équipes, le score de chacun = les mots trouvés quand il faisait deviner. Le réglage est figé au lancement de la partie (`game.meneur`).

## Mode « Sans équipes, pour le fun »

Choix dans le salon (« ⚔️ En équipes » / « 🎉 Sans équipes, pour le fun »), en un seul téléphone comme en multi (2 joueurs minimum en multi). Pas de plateau : chacun devine à son tour (ordre de la liste), tous les autres font deviner (en multi, ils voient tous le mot et peuvent toucher « Trouvé ! » / « Passer » ; pas de « Faute ! »). À chaque tour, on choisit l’épreuve parmi les 12 (n’importe quel joueur peut choisir, ou « 🎲 Au hasard », jamais deux fois la même de suite ; « ↩︎ Changer d’épreuve » pour revenir au choix), puis une contrainte est tirée si l’option est activée. On joue autant de tours qu’on veut ; « Terminer la partie » (récap ou menu ⋯, hôte) affiche le total et les mots trouvés par chacun quand il devinait.

## Déroulé (en équipes)

1. **Le plateau** : 9 épreuves (4, 6, 9 ou 12 tirées au hasard parmi 12, ou « ✋ À la carte » : on coche les épreuves voulues dans le salon, 2 minimum). L’équipe tirée au sort, puis celle qui a le moins de points, choisit l’épreuve (ou « Au hasard ») et joue en premier ; les autres équipes jouent ensuite la même épreuve dans l’ordre, avec d’autres mots. À égalité de points, c’est la première équipe après celle qui a choisi la dernière fois.
2. **La présentation** : l’épreuve, sa règle, la contrainte de l’équipe et le nom du devineur (les devineurs tournent dans chaque équipe ; « Quelqu’un d’autre devine » pour changer).
3. **La manche** : compte à rebours 3-2-1, puis 45, 60 (par défaut) ou 90 secondes. Bips et vibrations à chaque mot, aux 5 dernières secondes et à la fin. Bouton « Stop » pour arrêter.
4. **Le récap** : la liste des mots (trouvés / passés / fautes) ; on touche un mot pour le corriger, puis « Valider ». Le mot à l’écran à la fin du chrono ne compte pas.
5. **La fin** : un mot trouvé = 1 point. L’équipe qui a le plus de points gagne (à égalité : le plus d’épreuves gagnées). Tableau épreuve par épreuve.

## Les épreuves (1 040 mots)

| Épreuve | Règle |
|---|---|
| 🌟 Célébrités | Décris (sans le nom) |
| 🎵 Chansons | Fredonne (sans les paroles) |
| 🎬 Films & séries | Mime |
| 🐾 Animaux | Bruitages (pas un mot) |
| 🧺 Objets | Un mot par indice |
| 🧰 Métiers | Mime |
| 🏷️ Marques | Trois mots maximum, puis des gestes |
| ⚽ Sports & loisirs | Mime |
| 🌍 Pays & villes | Décris (sans le nom ni les habitants) |
| 🍝 À table ! | Dessine dans les airs |
| 🦸 Personnages | Imite |
| 💬 Expressions | Mime |

**Contraintes** (32, réglage Oui/Non) : 16 « corps » (debout sur un pied, accroupis, au ralenti, les yeux fermés…) et 16 « voix » (en chuchotant, comme un commentateur de match, avec un accent…). Les contraintes de voix ne tombent jamais sur une épreuve muette.

## Ordinateur

`clavier.js` inclus : <kbd>→</kbd> / <kbd>Espace</kbd> / <kbd>Entrée</kbd> trouvé (faute pour l’équipe adverse), <kbd>←</kbd> passer, <kbd>F</kbd> faute, <kbd>Entrée</kbd> pour lancer la manche ou valider le récap.

## Technique

- `front/index.html`, `front/app.js` (interface), `front/jeu.js` (règles, sans interface), `front/mots.js` (épreuves, mots, contraintes), `front/sync.js` (copie de celle de Gribouille !, clés `rooms/front-CODE`), `tests/front.test.js`.
- Le mode un seul téléphone utilise les mêmes règles (`jeu.js`) avec une « salle » locale (localStorage `front.solo`).
- En multi, chaque appui envoie l’index du mot affiché : un double appui (deux coéquipiers en même temps) ne compte qu’une fois. L’hôte termine la manche à l’heure, les autres prennent le relais s’il ne répond plus.
- La discussion commune (`chat.js`, bouton 💬) est branchée en multi. L’écran TV (`front/tv.html`) n’affiche **jamais le mot en cours** (le devineur regarde la pièce) : équipes et code/QR au salon, plateau avec les résultats, épreuve + règle + contrainte + devineur, compte à rebours puis chrono géant, nombre de mots trouvés et pastilles ✓/✗ en direct (flash et bip à chaque mot), récap des mots une fois la manche finie, tableau final ou classement des joueurs (sans équipes). Son à activer d’un clic, discussion `chat.js` affichée.
