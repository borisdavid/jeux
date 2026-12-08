# Tapis — jetons de poker sur téléphone

Appli web pour jouer au Texas Hold'em en vrai sans jetons : les cartes restent physiques, chaque joueur rejoint la table sur son téléphone (code à 4 lettres ou lien) et mise, suit, relance ou se couche. Pot, blindes, tour de parole et pots annexes sont gérés et synchronisés en temps réel.

- `engine.js` : règles de mise (No Limit), pots annexes, partage
- `app.js` : interface et synchronisation (MQTT public, état de la table en message retenu)
- Test du moteur : `node tests/engine.test.js`

## Faux-Semblant (dossier `mots/`)

Jeu de soirée à rôles secrets autour d'un mot, sur le même principe (room par code/QR, état synchronisé, écran TV `mots/tv.html#CODE`).
Initiés (mot commun), Sosies (mot proche, sans le savoir), Fantôme (aucun mot, peut deviner s'il est éliminé).
Clés de room préfixées `mots-` dans la même base Firebase. Test des règles : `node tests/mots.test.js`
