# Air Connu ! · blind test

https://borisdavid.github.io/jeux/air/ · écran TV : `air/tv.html#CODE` (bouton « Écran TV » du salon).

## Le principe

Un extrait musical (10, 20 ou 30 s) passe sur la télé. Chacun a son téléphone comme buzzer et tape sa réponse : le **titre**, l’**artiste**, ou les deux.

- **Mode buzzer** (par défaut) : le premier qui buzze coupe la musique et a 15 s pour écrire. Titre juste : 1 pt, artiste juste : 1 pt. Ce qui est trouvé s’affiche pour tout le monde (TV et téléphones) et la musique reprend pour trouver le reste. Une réponse sans rien de bon (ou rien du tout) : on ne peut plus buzzer sur cette chanson.
- **Tout le monde écrit** : pas de buzzer, chacun tape autant d’essais qu’il veut pendant l’extrait (10 max). Pour le titre comme pour l’artiste : 1 pt pour chacun qui trouve (Boris, 01/01 ; avant : 3/2/1 selon l’ordre). La chanson s’arrête quand tout le monde a tout trouvé.
- Après chaque chanson : pochette, titre, artiste, année, qui a trouvé quoi, classement. Enchaînement automatique (9 s) ou par l’hôte.

## Répondre à la voix

Si le navigateur a la reconnaissance vocale (Chrome, Android, Safari iPhone récent), un bouton 🎤 est à côté du champ de réponse : on parle, le texte reconnu (en français) s’affiche et s’envoie tout seul, puis passe par la même correction. Réglage perso dans le salon, « Ma réponse : ⌨️ Je l’écris / 🎤 Je la dis » (gardé sur le téléphone) : avec « Je la dis », en mode buzzer le micro s’ouvre dès qu’on buzze ; en mode « tout le monde écrit », on touche 🎤 à chaque essai.

## Correction

Tolérante (`Air.judge`) : accents, majuscules, ponctuation, articles (le/la/les/the…), petites fautes (1 à 3 lettres selon la longueur). La réponse peut contenir le titre et l’artiste dans n’importe quel ordre (« hey jude des beatles »). Pour un artiste : nom complet, chaque membre d’un duo (« Bruno Mars »), ou le nom de famille d’un nom en deux mots (« Hallyday »). Variantes acceptées dans `chansons.js` après `~` (« Libérée, délivrée~Let It Go »). L’hôte peut corriger chaque réponse (boutons Titre ✓/✗, Artiste ✓/✗) pendant l’écran de réponse ; les points sont recalculés. Si c’est la réponse du site qui est fausse (mauvais extrait, mauvais titre), l’hôte touche « ✏️ Corriger la réponse » (Boris, 24/12) : la fenêtre montre l’extrait réellement joué (lien et titre d’origine YouTube, Deezer ou iTunes, `g.src`/`g.srcn`), l’hôte tape le bon titre, artiste et invités, `Air.amend` rejuge tous les essais et la correction est gardée dans la salle (`s.fixes`) pour les parties suivantes. Le lien de l’extrait est aussi affiché à tous sous la réponse.

## Les chansons

- `chansons.js` : ~2 400 morceaux en 15 catégories (pour « Jeux vidéo (OST) » l’« artiste » est le jeu, pour « Films » le film, pour « Séries » la série) (chanson française culte, années 80 FR, 90-2000 FR, hits FR récents, rap FR, tubes 60-70 / 80 / 90 / 2000 / 2010-2020, dessins animés et films, tubes de l’été). Une ligne = `Titre|Artiste|Année`. Id = `clé.rang` : n’ajouter qu’en fin de liste.
- Ou **une playlist Deezer publique** : recherche par mots-clés (ou lien `deezer.com/.../playlist/123`) dans le salon ; jusqu’à 300 morceaux copiés dans les réglages de la partie.
- Playlist YouTube : l’hôte colle le lien d’une playlist publique ou non répertoriée (« list=… »). `Musique.ytList` lit la liste des vidéos avec le lecteur YouTube intégré (200 au plus, sans clé), puis le titre de chaque vidéo, découpé en « Artiste - Titre » (mentions « Clip officiel », « feat. »… retirées ; sans tiret, l’artiste est le nom de la chaîne). Pendant la partie, le son vient d’un lecteur YouTube caché (hors écran), à partir de 30 % de la vidéo (60 s au plus), recalé sur la position de la partie comme les extraits. Une vidéo non intégrable affiche « Cet extrait ne veut pas se lire ». Sur iPhone, YouTube peut refuser de démarrer le son d’un téléphone : mieux vaut le son sur la TV.
- Dessins animés, Films, Séries : la recherche Deezer préfère la version française (album « … française », ou album au nom français du film sans mention « Original Soundtrack »), puis toute version sans mention anglaise, et la version anglaise seulement en dernier recours. Les chansons Disney ont leur titre français (titre anglais en variante).
- « 🐉 Dokkan Battle OST » (clé dok, demandée par Boris le 19/12) : 368 thèmes de personnages tirés de sa playlist YouTube (PLEw78AoQh6uIvhDAw86194imjBIUPytr5), joués depuis YouTube (4e champ de la ligne = id de vidéo). « Titre » = le personnage (variantes : nom sans transformation, chaque membre d'un duo), « artiste » = le type (AGL, TEQ, INT, STR, PHY). Catégorie `b` : rien n'est validé sans les deux dans la même réponse. Catégorie `solo` : absente de « Tout mélanger », à cocher exprès. Vidéos sans type dans le titre (LR doubles, menus, invocations) écartées.
- Artistes invités (Boris, 20/12) : « Artiste~variantes ft. Invité 1, Invité 2 » dans chansons.js (≈145 chansons annotées). Champs à trouver f0, f1… en plus de t et a (`Air.fields`), +1 point chacun (premier en buzzer, chacun en écrit), corrigeables par l'hôte. Lus aussi dans les playlists (« feat. … » des titres Deezer, « A, B - Titre » ou « ft. » des vidéos YouTube).
- Dokkan : nom complet avec la transformation (SSJ3, SSB, UI… acceptés, chiffres exacts), tous les personnages d'une carte, type en anglais ou en français (PHY/END, STR/PUI, TEQ/TEC, AGL/AGI, INT).
- Les extraits ne sont pas hébergés : `musique.js` les cherche au moment de jouer sur l’API publique Deezer (JSONP, sans clé, extraits de 30 s), sinon sur iTunes Search. Il faut internet. Une chanson introuvable est remplacée par une des 6 chansons de réserve.
- Pas deux fois la même chanson dans une salle tant qu’il en reste (`used`).

## Le son

Réglage « Le son passe par » : **l’écran TV** (par défaut, il faut toucher « Activer le son » sur la TV, exigence des navigateurs) ou **le téléphone de l’hôte**, ou **tous les téléphones** (chaque téléphone et l’écran TV s’il est ouvert jouent l’extrait en même temps, recalage à 0,35 s ; chacun touche une fois « Activer le son ici », règle son volume ou coupe le son chez lui). La lecture est calée sur l’heure du serveur (`t0`, `pos`) : pause au buzz, reprise après la réponse, recalage si l’écart dépasse 0,8 s.

Volume : curseur en bas à droite de l’écran TV (flèches ↑/↓, M pour couper), ou curseur sous l’extrait sur le téléphone de l’hôte quand le son passe par lui. Gardé sur l’appareil. Sur iPhone, seuls les boutons du téléphone agissent (Safari ignore le volume réglé par une page).

## Technique

- `jeu.js` (objet `Air`, règles pures, testées par `node tests/air.test.js`), `app.js` (téléphone), `tv.html`, `musique.js` (recherche des extraits + lecteur), `sync.js` (copie de celle du quiz, clés `rooms/air-CODE`).
- Phases d’une chanson : `load` (l’hôte cherche l’extrait ; les autres téléphones prennent le relais après 5 s, la TV après 8 s) → `play` → `reveal` → suivante. L’hôte précharge la chanson suivante.
- Discussion (`chat.js`), accueil « invitation » et `clavier.js` (Espace pour buzzer, puis on tape directement : le curseur se place tout seul dans le champ de réponse, Entrée pour valider) branchés comme dans les autres jeux.
