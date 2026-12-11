# Gribouille ! · dessine et devine

**Jouer :** https://borisdavid.github.io/jeux/gribouille/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/gribouille/tv.html#CODE`)

De 2 à 12 joueurs, un téléphone chacun (un ordinateur marche aussi, on dessine à la souris). À tour de rôle, un joueur dessine un mot sur son téléphone ; le dessin s’affiche en direct chez les autres et sur la télé, et les autres tapent leurs propositions. Jeu original, inspiré du principe des « dessine et devine ».

## Déroulé d’un tour

1. **Choisir** : le dessinateur reçoit 3 mots et en choisit un (15 secondes, sinon un des trois est pris au hasard). Les autres voient « X choisit un mot… ».
2. **Dessiner** : au doigt ou à la souris, avec 14 couleurs, 4 épaisseurs, le pot de peinture, la gomme, « annuler » (le dernier trait) et « tout effacer ». Chaque trait apparaît en direct chez tout le monde, même pendant qu’il est tracé.
3. **Deviner** : les autres voient le mot en tirets (`_ _ _ _`, nombre de lettres indiqué, espaces et tirets donnés) et tapent autant de propositions qu’ils veulent. Les propositions s’affichent pour tous, sauf la bonne réponse (« ✓ Bob a trouvé ! »). Une réponse proche (une faute de frappe, deux pour un mot long) affiche « presque ! » à son auteur seulement. Les accents, majuscules, articles et pluriels ne comptent pas, et une phrase qui contient le mot (« c’est un chat ? ») compte.
4. **Indices** : à partir de 40 % du chrono, des lettres du mot se dévoilent petit à petit, jusqu’à un tiers des lettres (réglage « Quelques lettres »), la moitié (« Beaucoup ») ou aucune.
5. **Fin du tour** : quand tout le monde a trouvé ou à la fin du chrono, le mot est dévoilé avec les points gagnés pendant 6 secondes (bouton « Garder le dessin » pour enregistrer l’image), puis c’est au suivant.

Une manche = chacun dessine une fois. Un joueur qui arrive en cours de partie peut deviner tout de suite et dessinera à la manche suivante. Si le dessinateur quitte, son tour s’arrête.

## Points

- Devineur : de **300** points (trouvé tout de suite) à **50** (à la dernière seconde), selon le temps restant.
- Dessinateur : la **moyenne** des points de tous les devineurs (0 pour ceux qui n’ont pas trouvé) : il a intérêt à ce que tout le monde trouve vite.

## Réglages (salon)

- **Mots** (873 en tout) : facile + moyen (par défaut : chaque choix propose un mot facile, un moyen et un au hasard), facile (objets, animaux : 272), moyen + difficile (288 moyens ; 155 difficiles : expressions comme « tomber dans les pommes », notions, lieux célèbres, œuvres), geek (158 : Pokémon, Mario, Zelda, Minecraft, Dragon Ball, Naruto, One Piece, Ghibli, Harry Potter, Star Wars, Marvel, Disney…) ou tout mélangé. Un mot déjà sorti n’est pas reproposé tant qu’il en reste d’autres.
- **Temps pour dessiner** : 60, 80 (par défaut), 100 ou 120 secondes.
- **Manches** : 1 à 5 (3 par défaut).
- **Lettres dévoilées** : aucune, quelques-unes (par défaut), beaucoup.

## Menu ⋯

« Passer ce tour », « Arrêter la partie », « Changer de prénom », « Quitter la partie ». Entre deux tours, l’hôte a un bouton « Passer » pour ne pas attendre les 6 secondes.

## Technique

- `gribouille/index.html` + `gribouille/app.js` (téléphone et ordinateur), `gribouille/tv.html` (écran TV), `gribouille/jeu.js` (règles, réponses, points), `gribouille/mots.js` (les mots, un par ligne, en 4 listes), `gribouille/draw.js` (dessin), `gribouille/sync.js` (synchro), `tests/gribouille.test.js`.
- La partie (joueurs, tours, propositions, points) est un état JSON sous `rooms/grib-CODE`, modifié par transactions. Le dessin passe à part, écrit par le seul dessinateur : `rooms/grib-CODE-c-done` (traits terminés, réécrit à la fin de chaque trait) et `rooms/grib-CODE-c-live` (trait en cours, ~10 fois par seconde). Les points sont des entiers sur une feuille de 1000 × 750 codés en écarts, la même sur tous les écrans. Annuler / tout effacer change la « révision » et fait redessiner chez tout le monde.
- Un dessinateur qui recharge sa page reprend son dessin là où il en était. Sur ordinateur, Ctrl+Z (Cmd+Z) annule le dernier trait ; `clavier.js` est inclus comme dans les autres apps.
- La discussion commune (`chat.js`, bouton 💬) est branchée comme dans les autres apps.
