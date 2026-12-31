# Missions secrètes · le jeu qui dure toute la soirée

**Jouer :** https://borisdavid.github.io/jeux/missions/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/missions/tv.html#CODE`)

De 3 à 40 joueurs, un téléphone chacun. La partie tourne en fond : on arrive, on repart, on sort son téléphone de temps en temps. La télé (conseillée) affiche le classement, le journal de la soirée, le QR code et le nom de ceux qu’on attend.

## Règles

- **Trois missions** en permanence : facile (1 point), moyenne (2), corsée (3). Environ trois sur quatre visent un joueur ; les cibles sont réparties pour que personne ne soit visé beaucoup plus que les autres. Les missions sont dans des enveloppes qui se referment après 25 s ou quand l’écran s’éteint.
- **Réussie !** : la cible confirme sur son téléphone ; pour une mission sans cible, le joueur choisit un témoin. Une nouvelle mission arrive aussitôt. Sans réponse en 10 min, c’est validé. Si le témoin dit non : pas de point, mission perdue.
- **Démasquer** : on choisit une personne et on **écrit** ce qu’on pense être l’une de ses trois missions (l’idée suffit). L’accusé répond « trouvé » (en désignant la mission) ou « raté » ; tant qu’il n’a pas répondu, il ne peut ni valider ni changer de mission. À la fin, les accusations ratées sont affichées à côté des vraies missions du moment, pour décourager le mensonge. Juste : +2, et −1 pour l’autre, qui change de mission. Faux : −1. Une même personne ne peut être accusée par le même joueur que toutes les 15 min. Réglage plus facile : choisir dans une liste de douze (trois vraies, neuf leurres). Les leurres sont fixés avec la mission : rouvrir la liste n’apprend rien.
- **Changer** une mission : une fois toutes les 5 min par défaut (sans délai, 2, 5, 10, 15 ou 30 min, réglable aussi en cours de partie).
- **Missions maison** : chacun peut en écrire (salon ou menu ⋯), avec une cible tirée au sort si on veut. Leur auteur ne les reçoit jamais.
- **Fin** : quand l’hôte le décide, ou à l’heure réglée. Tous les dossiers sont alors ouverts : ce que chacun a fait et ce qu’il préparait.

## Réglages (hôte)

Missions Nouvel An et Culottées (en plus des classiques), confirmation par la cible ou sur l’honneur, démasquer à l’écrit (défaut) ou avec la liste, heure de fin (modifiable en cours de partie). En touchant un nom dans la liste, l’hôte peut corriger les points, retirer quelqu’un ou afficher son **lien de reprise** (`?moi=ID#CODE`) s’il a changé de téléphone ou de navigateur.

## Fichiers

`missions/index.html` + `missions/app.js` (téléphone), `missions/tv.html` (écran TV), `missions/jeu.js` (règles), `missions/missions.js` (216 missions, une par ligne, par famille et niveau, et les mots à faire dire), `missions/sync.js` (synchro, clés `rooms/mis-CODE`), `tests/missions.test.js`. Une mission est désignée par l’empreinte de son texte : on peut en ajouter à tout moment, mais corriger un texte pendant une partie retire cette mission aux joueurs qui l’ont.
