# Discussion et réactions (toutes les apps)

Chaque partie, dans toutes les apps du dépôt, a sa propre discussion.

## Côté joueurs

- Dès qu’on est dans une partie, un bouton rond **💬** apparaît sur le bord droit de l’écran.
  On peut le **faire glisser** n’importe où s’il gêne (sa place est retenue pour chaque app).
- Un toucher ouvre le panneau **Discussion** :
  - 12 **réactions rapides** (😂 👏 🔥 😱 😡 😭 🤔 😏 ❤️ 👍 🎉 💩) : elles s’envolent sur l’écran de tout le monde avec le prénom de l’envoyeur ;
  - l’historique des messages de la partie (les 60 derniers, ceux de moins de 6 h) ;
  - un champ pour écrire (200 caractères au plus).
- Quand le panneau est fermé, un nouveau message s’affiche quelques secondes en haut de l’écran (le toucher ouvre la discussion) et une pastille rouge compte les messages non lus.
- Le prénom est celui de la partie. Quelqu’un qui n’a pas de prénom dans la partie (simple spectateur) se le voit demander au premier envoi.

## Côté écran TV

Sur `tv.html` (et `spectateur.html` pour Tapis), pas de bouton : les messages s’affichent en bas à gauche pendant 12 s (5 au plus à la fois) et les réactions s’envolent en grand.

## Technique

- Module unique `chat.js` à la racine, chargé juste après le `sync.js` de chaque app (téléphone et TV).
- Il enveloppe `Sync.open` : quand l’app ouvre une partie (clé `CODE` ou `CODE~empreinte`), il ouvre aussi la salle `CODE-chat`
  avec la même synchro, donc Firebase `rooms/<préfixe de l’app>CODE-chat` (ex. `rooms/quiz-K7QF-chat`), ou MQTT en secours.
  Quand l’app ferme la partie, la discussion se ferme aussi.
- État : `{ v, ts, m: [...] }` ; chaque entrée a `i` (identifiant), `t` (heure), `id` (joueur), `n` (prénom) et soit `x` (texte) soit `r` (réaction).
  Ajouts par transaction, 60 entrées gardées.
- Chaque `app.js` appelle `Chat.me(myId)` pour que le prénom soit retrouvé dans `players[]` (ou `people{}` pour Au Micro !).
- Ajouter la discussion à une nouvelle app : `<script src="../chat.js"></script>` après `sync.js`, et `if (window.Chat) Chat.me(myId);`.
- Les textes sont affichés avec `textContent` (pas d’HTML injectable).
