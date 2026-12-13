# Ça Buzze ! · quiz multijoueur

**Jouer :** https://borisdavid.github.io/jeux/quiz/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/quiz/tv.html#CODE`)

De 1 à 30 joueurs, un téléphone chacun. Les questions s’affichent sur la télé (ou un ordinateur branché dessus) ; chacun répond sur son téléphone. Sans télé, les questions s’affichent aussi sur les téléphones.

## Lancer une partie

1. Un joueur ouvre le lien, tape son prénom et touche « Créer une partie ».
2. Les autres scannent le QR code (sur son téléphone ou sur la TV) ou tapent le code à 4 caractères.
3. Sur la télé, ouvrir « Écran TV » ; le bouton « Activer le son » en bas à droite ajoute les bips du chrono et les jingles.
4. Choisir les réglages, puis « Lancer la partie ».

## Réglages

- **Mode** : Classique, Réponse libre ou Buzzer (voir plus bas).
- **Difficulté** : De plus en plus dur (par défaut : un tiers de questions faciles, puis moyennes, puis difficiles), Facile, Moyen, Difficile, ou tous niveaux mélangés.
- **Nombre de questions** : 10, 15, 20 ou 30.
- **Temps pour répondre** : 10, 15, 20 ou 30 secondes, ou **Sans chrono** : la réponse s’affiche quand tout le monde a répondu, ou quand l’hôte appuie sur « Afficher la réponse » (bouton sur son téléphone). La rapidité compte toujours : 1000 points tout de suite, 500 au bout de 30 s ou plus. En mode buzzer, celui qui buzze garde ses 8 s pour répondre.
- **Estimations** (modes classique et réponse libre) : environ une question sur cinq demande un nombre.
- **Enchaînement** : automatique (9 s de correction, avec bouton Pause) ou manuel (l’hôte passe à la suite).
- **Catégories** : une ou plusieurs, ou « Toutes ».

## Mode classique

La question s’affiche 3 secondes seule (« Prêts ? »), puis les 4 réponses A, B, C, D. Tout le monde répond sur son téléphone.

- Bonne réponse : de **1 000 points** (réponse immédiate) à **500 points** (dernière seconde).
- Mauvaise réponse ou pas de réponse : 0.
- Dès que tout le monde a répondu, on passe à la correction : bonne réponse, nombre de votes par réponse, joueur le plus rapide, classement.

**Estimations** : on tape un nombre. Le plus proche marque 1 000 points, le 2e 700, le 3e 400 ; la valeur exacte rapporte 200 points de bonus.

## Mode réponse libre

Aucune proposition : chacun tape sa réponse. La correction est automatique et tolérante : accents, majuscules, articles (« le », « la »…) et petites fautes de frappe sont pardonnés, et pour une personne le nom de famille suffit (« Vinci », « Hugo »). Les nombres doivent être exacts.

Points comme en classique (de 1 000 à 500 selon la vitesse). Pendant la correction, l’hôte voit toutes les réponses et peut toucher ✓ / ✗ pour accepter ou refuser une réponse mal jugée ; les scores se mettent à jour.

Seules les questions qui ont du sens sans propositions sont posées dans ce mode (916 sur 1 000).

## Mode buzzer

Les réponses restent cachées. Le premier qui appuie sur le gros bouton rouge a 8 secondes pour choisir parmi les 4 réponses, qui n’apparaissent que sur son téléphone.

- Juste : **+1 000**, on passe à la correction.
- Faux ou trop lent : **−300**, il ne peut plus buzzer sur cette question et le chrono repart pour les autres (au moins 5 s).

## Sur ordinateur

- Tout se joue à la souris ; au clavier, Espace ou Entrée pour buzzer, 1 à 4 (ou A à D) pour choisir une réponse.

## Questions

1 000 questions en 12 catégories (Géographie, Histoire, Sciences, Animaux & nature, Cinéma & séries, Musique, Sport, Langue française, Cuisine, Art & littérature, Culture générale, Tech & jeux vidéo) : 480 faciles, 252 moyennes, 268 difficiles, plus 52 estimations. Une question déjà posée dans une salle ne revient pas avant que la réserve soit épuisée. L’ordre des réponses est mélangé à chaque fois.

Ajouter des questions : une ligne par question dans [`quiz/questions.js`](../quiz/questions.js), au format `Question|Bonne réponse|Fausse 1|Fausse 2|Fausse 3` (ou `Question|nombre|unité` pour une estimation), **toujours à la fin d’un bloc** (le rang sert d’identifiant). Les faciles sont dans la liste de chaque catégorie ; les moyennes et difficiles dans le bloc `PLUS`, sous des titres `## <catégorie> 2` (moyen) ou `## <catégorie> 3` (difficile), et un nouveau bloc se met à la fin de `PLUS`.

## Si quelqu’un part ou bloque

- « × » à côté d’un joueur dans le salon pour le retirer, ou menu ⋯ › « Quitter la partie ».
- Menu ⋯ › « Passer cette question » ou « Question suivante » si la partie attend quelqu’un.
- La partie avance toute seule à la fin du chrono : c’est le téléphone de l’hôte qui s’en charge, puis les autres téléphones et la TV prennent le relais s’il est en veille.

## Fichiers

`quiz/index.html` + `quiz/app.js` (téléphone), `quiz/tv.html` (écran TV), `quiz/jeu.js` (règles et points), `quiz/questions.js` (questions), `quiz/sync.js` (synchro, clés `rooms/quiz-CODE`, heure du serveur Firebase pour que le chrono soit le même partout), `tests/quiz.test.js`.
