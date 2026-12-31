# Listen Hit · le thème caché en quatre extraits

https://borisdavid.github.io/jeux/listen-hit/ · écran TV : `listen-hit/tv.html#CODE`.

Demandé par Boris le 27/12, règles de Boris.

## Le jeu

- X manches, autant d’équipes qu’on veut (un ou plusieurs téléphones par équipe, ou aucun : l’animateur saisit pour elle).
- Chaque manche cache un **thème**. L’animateur donne un indice de départ, puis lance le premier des quatre extraits (chanson, mème, reportage, bruitage…).
- Après l’extrait, une minute pour discuter (30 s à 3 min). Chaque équipe fait **un seul choix** : proposer un thème, **ou** demander l’indice (titre et auteur de l’extrait, montré à elle seule). Elle peut aussi passer.
- Thème trouvé au 1er extrait : 4 points, puis 3, 2, 1. Plusieurs équipes peuvent trouver ; celles qui ont trouvé attendent la fin de la manche. Une erreur ne coûte rien.

## L’animateur

Celui qui crée la partie. Il ne joue pas. Il prépare les manches, lance les extraits, ajoute du temps, fait réécouter, valide les réponses (celles qui ressemblent au thème sont pré-cochées), donne l’indice ou répond pour une équipe sans téléphone, révèle le thème, corrige les points.

- La salle (code à 5 caractères) sert de sauvegarde : on prépare des jours avant, et « Mes Listen Hit » à l’accueil y ramène. Elle reste jusqu’à « Supprimer ce Listen Hit ».
- « Lien d’animateur » (`?orga=CLÉ#CODE`) : pour préparer sur un autre appareil, ou à deux. À ne pas donner aux joueurs.
- Sauvegarde : tout est enregistré en ligne sans date d’expiration. Réglages › « Télécharger mes manches » en fait une copie (`.json`, sons importés compris) ; « Ajouter les manches d’un fichier », ou « Reprendre depuis un fichier » à l’accueil, la recharge. Pas d’export depuis l’appli Android (la WebView n’enregistre pas ce type de fichier).
- Une manche est jouable avec un thème et quatre extraits ; on peut la mettre de côté. Pas de modification pendant une partie.
- Difficulté facultative par manche (`lvl` : 1 facile, 2 moyen, 3 difficile, 4 expert, 5 manche bonus, 6 manche tuto), affichée à l’animateur, aux équipes et sur la TV. Il ne change pas les points, sauf la manche tuto qui n’en rapporte aucun.
- 10 manches toutes prêtes (`idees.js`), chansons cherchées au moment de l’ajout.

## Choisir un extrait (`atelier.js`)

- **YouTube** : coller le lien (le « t= » du lien est repris) ou ouvrir une recherche YouTube. Puis découper : « Début ici » / « Fin ici » pendant la lecture, zone rouge à faire glisser, réglage à 0,2 s, durée de 2 à 90 s, écoute immédiate. Titre et auteur sont préremplis depuis la vidéo.
- **Chanson** : recherche Deezer, sinon iTunes (extraits de 30 s).
- **Fichier** du téléphone (son, note vocale, vidéo) : seul le passage découpé est gardé (40 s au plus), en mono 32 kHz compressé (IMA ADPCM, environ 21 ko/s en base64) dans `rooms/lh-CODE-c-s-ID`, puis `-1`, `-2`… : les règles Firebase refusent plus de 400 000 caractères par entrée, donc un son est rangé en morceaux de 380 000 (`Sons.publish`, `Sons.fetchSon`).

## Le son

Réglage « Le son sort » : du téléphone de l’animateur (celui qui lance la partie, par défaut), de l’écran TV (toucher « Activer le son »), ou de tous les téléphones (jeu à distance, recalé sur l’heure commune). Sur l’appareil de l’animateur la vidéo YouTube reste visible en bas de l’écran : si le navigateur bloque le son, on touche la vidéo. Une vidéo qui interdit la lecture hors de YouTube est signalée dès la découpe.

## Technique

`jeu.js` (règles, objet `Hit`), `sons.js` (recherche, YouTube, compression, lecteur), `atelier.js` (découpe, hors du rendu de l’appli), `app.js`, `tv.html`, `sync.js`. Phases : intro → step → judge → point → … → reveal → end. Tests : `node tests/listen-hit.test.js`.

Limite acceptée, comme dans les autres jeux : les thèmes sont dans l’état partagé, un joueur bricoleur pourrait les lire avec les outils de développement.

## Mise à jour des pages ouvertes

`index.html` porte une version (empreinte des fichiers du jeu). Une page ouverte la compare chaque minute à celle en ligne et se recharge seule si rien n'est en cours, ou propose de recharger pendant l'écriture d'une manche. Après chaque modification : `node tests/listen-hit.test.js --version` (le test échoue sinon).

## Salon

- Avant la partie, animateur, joueurs et écran TV voient le même salon : joueurs sans équipe, puis chaque équipe avec ses membres.
- « Tirer les équipes au hasard » (`Hit.draw`) remélange tout le monde en équipes égales à un joueur près ; les équipes existantes gardent nom et couleur, celles en trop sont supprimées. « Placer au hasard » (`dealFree`, `luck`) ne touche pas aux joueurs déjà placés.
- `settings.lock` : équipes fixées. Un joueur sans équipe peut encore en choisir une.
- Quand toutes les équipes ont joué, l’extrait et le chrono continuent : l’animateur passe à la suite quand il veut. À la fin du chrono, les réponses sont bloquées et il valide.
- Quand tout le monde a trouvé avant le 4e extrait, « Lancer quand même l’extrait N » (`Hit.more`) continue la diffusion sans chrono ni points. Après la révélation, chaque extrait se réécoute et se coupe.
- Classement en cours caché aux joueurs et à la télé (`game.board`) : l’animateur l’affiche quand il veut, il se referme à l’étape suivante. Chaque équipe voit seulement son propre total. Points bonus (`game.bonus`) à tout moment dans « Scores et bonus ».
- « Annuler » (`Hit.back`) revient à l’étape précédente, jusqu’à 10 fois : chrono, extrait, réponses et points reviennent, les bonus ne bougent pas.
- L’animateur peut marquer une réponse « Juste » ou « Faux » dès qu’elle arrive (`act.v`), chrono en cours. L’équipe voit le résultat et marque tout de suite (demande de Boris) ; si tout est jugé, l’écran de validation est sauté.
- Pause (`Hit.pause`, `s.paused`) : la partie est mise de côté dans la salle et se reprend plus tard (`Hit.resume`). Un extrait interrompu repart du début, le chrono garde au moins 30 s, et les manches à venir restent modifiables. Bonus décimaux acceptés (deux chiffres après la virgule).
- Notes d’équipe (`notes.js`) : un champ partagé en direct par équipe, canal `n-ÉQUIPE`, vidé à la manche suivante. Les saisies simultanées sont fusionnées.
- Titre affiché par le navigateur (notification, écran verrouillé) : pendant la partie, un son inaudible de la page passe devant le lecteur YouTube, avec le titre neutre « Listen Hit ». Vérifié dans Chromium (MPRIS) ; pas actif sur iPhone.
- Tirage : l’animateur peut lier deux joueurs (`s.pairs`), toujours placés dans la même équipe. Visible dans sa fenêtre de tirage seulement.
