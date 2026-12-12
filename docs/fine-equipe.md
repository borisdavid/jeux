# Fine Équipe · le poker où l’on gagne ensemble

**Jouer :** https://borisdavid.github.io/jeux/equipe/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/equipe/tv.html#CODE`)

Un poker Texas Hold’em coopératif, de 3 à 6 joueurs, un téléphone chacun : personne ne mise, tout le monde est dans la même équipe. Sans parler de ses cartes, chacun prend un jeton numéroté pour dire où il pense se situer, de la main la plus faible à la plus forte. Si l’ordre est juste à l’abattage, la manche est réussie. La télé (facultative) montre la table, les cartes communes, les jetons de chacun et l’abattage, jamais les mains avant la fin.

## Règles

- **Les cartes :** chacun reçoit 2 cartes (sur son téléphone). Les 5 cartes communes se dévoilent comme au Hold’em : 3 au flop, 1 au turn, 1 à la river. Une main vaut sa meilleure combinaison de 5 cartes parmi ses 2 et les 5 communes (ordre classique du poker).
- **Les jetons :** à chaque tour (avant le flop, flop, turn, river), des jetons numérotés de 1 au nombre de joueurs apparaissent au centre, d’une couleur par tour (ivoire, turquoise, ambre, corail). **1 = la main la plus faible**, le plus grand numéro = la plus forte.
- **Prendre un jeton :** au centre, ou chez un autre joueur. Celui à qui on le prend doit en reprendre un. Si on avait déjà un jeton, il retourne au centre. Tout changement de jeton efface les « Je ne bouge plus » de tout le monde.
- **Fin d’un tour :** quand chacun a un jeton et a touché « Je ne bouge plus », on dévoile les cartes suivantes. Les jetons des tours précédents restent affichés à côté des prénoms.
- **Abattage :** après la river, les mains se dévoilent l’une après l’autre dans l’ordre des jetons corail (du 1 au plus grand). Si chaque main est au moins aussi forte que la précédente, la manche est réussie (deux mains de même force passent dans un sens comme dans l’autre). Sinon, elle est ratée et l’appli montre où ça coince (✘).
- **La partie :** l’équipe gagne en réussissant 3 manches avant d’en rater 3 (réglable : 2, 3, 4 ou 5).
- **On ne parle pas de ses cartes**, ni dans la discussion 💬. Seuls les jetons parlent.

## Imprévus (option, non par défaut)

Après une réussite, la manche suivante tire une **complication** au hasard ; après un raté, un **coup de pouce**. Elle s’affiche en haut des téléphones et sur la télé.

| Imprévu | Type | Effet |
|---|---|---|
| 🎒 Main lourde | complication | chacun reçoit 3 cartes et en jette une juste après le flop |
| 🔒 Chacun pour soi | complication | pas de vol : on ne prend un jeton qu’au centre |
| 🙃 Tête en bas | complication | les jetons s’inversent : le 1 va à la main la plus forte |
| 🤐 Sans échauffement | complication | pas de jetons avant le flop, on commence au flop |
| 🔄 Seconde chance | coup de pouce | après le flop, chacun peut changer une de ses cartes contre une carte du paquet |
| 🩹 Droit à l’erreur | coup de pouce | une erreur d’ordre est pardonnée à l’abattage |
| 📣 Annonce | coup de pouce | au turn, l’appli affiche la combinaison de chacun (paire, couleur…) |

## Robots

L’hôte touche « 🤖 Ajouter un robot » dans le salon (Gaston, Lulu, Hector, Mimi, Firmin, Zaza ; × pour en retirer un). Pratique pour jouer à 2 ou pour compléter l’équipe.

- Ils estiment la force de leur main (tirages au hasard des cartes inconnues : probabilité de battre une main quelconque), visent le jeton correspondant et prennent le jeton libre le plus proche. Ils ne volent jamais : c’est aux humains de leur prendre un jeton s’ils se trompent.
- Main lourde : ils jettent la carte qui laisse la meilleure combinaison. Seconde chance : ils changent leur plus petite carte si leur main est faible.
- Ce sont les téléphones qui les font jouer (celui de l’hôte, sinon un autre joueur après 2,5 s, sinon l’écran TV après 4 s).
- En test, quatre robots seuls réussissent un peu moins d’une manche sur deux.

## Sur le téléphone

- En haut : réussites / ratés, l’imprévu de la manche, le tour en cours, les cartes communes, puis tes 2 cartes et ta combinaison du moment.
- « Jetons au centre » : touche un jeton pour le prendre. Dans la liste des joueurs, touche le jeton d’un autre pour le lui prendre (il reçoit une vibration et un message).
- « Je ne bouge plus ✓ » quand tu es sûr·e ; « Reposer » remet ton jeton au centre.
- Sur ordinateur : touches `1` à `6` pour prendre un jeton, `Entrée` (ou Espace) pour « Je ne bouge plus », `0` ou Retour arrière pour reposer, `1`/`2`/`3` pour choisir une carte (Main lourde, Seconde chance).

## Technique

- Dossier `equipe/` : `jeu.js` (règles, imprévus et robots, fonctions pures), `app.js` (téléphone), `tv.html` (écran TV), `sync.js` (copie de celui de Président, état sous `rooms/equipe-CODE`).
- Cartes et évaluation des mains : `table-poker/cards.js` (le même que Tapis), chargé avant `jeu.js`.
- Mains en clair dans l’état partagé, comme pour les autres jeux de cartes (limite acceptée).
- Un départ en cours de partie arrête la partie ; on ne rejoint pas une partie en cours.
- Tests : `node tests/equipe.test.js`.
