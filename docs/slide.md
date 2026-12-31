# À qui la slide ?

https://borisdavid.github.io/jeux/slide/ · écran TV : `slide/tv.html#CODE`

Une slide par invité : quatre indices et une photo d’enfance. Quelques slides sont factices et ne sont à personne.

## Règles
- Indices 1 et 2, vote (3 points) ; indices 3 et 4, vote (2 points) ; photo, vote (1 point). Un seul vote par étape, modifiable jusqu’à la fermeture. Se tromper ne coûte rien.
- À l’étape suivante, chaque téléphone dit à son joueur s’il a trouvé ou raté. Qui a trouvé ne vote plus.
- « Personne, slide factice » est un vote comme les autres, avec les mêmes points.
- Le propriétaire vote pour faire semblant : ça ne compte pas.
- Un invité dont la slide est passée n’est plus proposé. Classement après chaque slide.

## Animer
- Préparer : slides (textes, photo possible sur chaque indice), invités, réglages (chrono, ordre, noms des indices). L’animateur peut voter aussi : la réponse reste cachée sur son téléphone.
- Piloter depuis le téléphone, ou depuis l’écran TV s’il est ouvert sur l’appareil de l’animateur : → / Espace / Page suivante pour avancer, ← pour revenir (télécommande de présentation comprise).
- Fichier de sauvegarde `.json` : `{ app: 'slide', nom, labels[5], invites[], slides: [{ who, fake, off, c: [5 × { t, img (data URL) }] }] }`.

## Technique
- `jeu.js` règles (test : `node tests/slide.test.js`), `photos.js` compression et canaux, `app.js` téléphone, `tv.html` télé.
- Les photos et réponses des invités restent dans la salle en ligne, jamais dans ce dépôt public. « Supprimer la soirée et les photos » efface tout.
- Après une modification, augmenter `?v=` dans `index.html` et `tv.html`.
