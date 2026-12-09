# C’est du Pipeau ! · le jeu des réponses bidon

**Jouer :** https://borisdavid.github.io/jeux/pipeau/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/pipeau/tv.html#CODE`)

De 3 à 16 joueurs assis ensemble, un téléphone chacun. Le téléphone sert à recevoir son rôle en secret, à répondre et à voter ; on s’explique à voix haute. La télé (facultative) affiche les réponses sur une grande règle graduée, le chrono et les résultats.

## Déroulé d’une manche

1. **La question** : une question perso à réponse chiffrée (« Combien de pays as-tu visités ? », « Sur 10, à quel point es-tu jaloux·se ? »), avec son échelle. Au bout de l’échelle, une case « Plus de… ».
2. **Les rôles** (en secret) : un joueur joue du **pipeau**, tous les autres sont **sincères**. Le Pipeau est tiré parmi ceux qui l’ont été le moins souvent : chacun y passe à peu près autant.
3. **Les réponses** : les sincères répondent la vérité (curseur, champ chiffré ou boutons −/+). Le Pipeau donne d’abord sa vraie réponse (secrète), puis une réponse bidon. Les réponses s’affichent quand tout le monde a répondu (ou via « Afficher les réponses sans attendre »).
4. **Le débat** (1, 2, 3 ou 5 min) : chacun justifie sa réponse avec une anecdote, les autres questionnent. L’hôte peut passer au vote plus tôt.
5. **Le vote** (1 min) : chacun désigne en secret qui joue du pipeau, le Pipeau compris (pour brouiller les pistes).

## Points

- Sincère qui désigne le Pipeau : **+2**, et **+1** de plus s’il est le seul sincère à l’avoir trouvé (dès 4 joueurs).
- Pipeau : **+1** par sincère berné (qui a voté pour quelqu’un d’autre), **+2** si sa réponse bidon est la plus basse ou la plus haute de toutes.
- **Pipeau timide** : si la réponse bidon est à moins d’un quart de l’échelle de sa vraie réponse, il ne marque rien (le téléphone le prévient pendant la saisie).
- Le Pipeau est « démasqué » s’il reçoit le plus de voix (égalité comprise). Cela ne change que l’affichage : les points viennent des votes de chacun.

## Réglages

- **Questions** : tout public, entre potes (plus perso, un peu piquant), ou un peu des deux. 266 questions, sans répétition tant que la liste n’est pas épuisée (dans une même salle). L’hôte peut changer de question (menu ⋯).
- **Temps de débat** : 1, 2, 3 ou 5 minutes.
- **Nombre de manches** : une par joueur (par défaut), 5, 8, 10 ou 15.
- **Nombre de Pipeaux** : 1, ou 2 à partir de 6 joueurs (ils ne se connaissent pas ; chaque sincère qui en désigne un marque).

## Si quelqu’un part ou bloque

- Si le Pipeau quitte la partie avant les résultats, la manche est redistribuée. Sous 3 joueurs, retour au salon.
- Si le Pipeau n’a pas répondu quand on affiche les réponses, la manche est annulée (personne ne marque).
- Menu ⋯ : « Changer de question », « Afficher les réponses sans attendre », « Passer au vote », « Clore le vote maintenant », « Manche suivante ».

## Fichiers

`pipeau/index.html` + `pipeau/app.js` (téléphone), `pipeau/tv.html` (écran TV), `pipeau/jeu.js` (règles et points), `pipeau/questions.js` (questions, une par ligne : `Question|min|max|unité`), `pipeau/sync.js` (synchro, clés `rooms/pipeau-CODE`), `tests/pipeau.test.js`.
