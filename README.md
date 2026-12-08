# Tapis — jetons de poker sur téléphone

Appli web pour jouer au Texas Hold'em en vrai sans jetons : les cartes restent physiques, chaque joueur rejoint la table sur son téléphone (code à 4 lettres ou lien) et mise, suit, relance ou se couche. Pot, blindes, tour de parole et pots annexes sont gérés et synchronisés en temps réel.

- `engine.js` : règles de mise (No Limit), pots annexes, partage
- `app.js` : interface et synchronisation (MQTT public, état de la table en message retenu)
- Test du moteur : `node tests/engine.test.js`
