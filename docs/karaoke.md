# Au Micro ! · la playlist partagée du karaoké

**Ouvrir :** https://borisdavid.github.io/jeux/karaoke/
**Écran TV :** menu ⋯ › « Ouvrir l’écran TV » (adresse `https://borisdavid.github.io/jeux/karaoke/tv.html#CODE`)

Une appli pratique pour organiser une soirée karaoké : chacun ajoute ses chansons depuis son téléphone, plusieurs jours avant ou pendant la soirée, et la télé affiche la file d’attente et lance les vidéos YouTube.

## Avant la soirée

1. L’organisateur crée la soirée (nom + prénom) et reçoit un code à 5 caractères, un lien et un QR code.
2. Il envoie le lien aux invités (bouton « Partager le lien »). La soirée reste ouverte tant qu’il ne la supprime pas : chacun peut revenir ajouter des chansons les jours suivants, l’appli se souvient des soirées déjà ouvertes (« Mes soirées »).
3. Pour chaque chanson : le titre, l’artiste (facultatif), qui chante (son prénom par défaut, modifiable pour ajouter une chanson à quelqu’un d’autre), **avec qui** (facultatif, en tapant les prénoms ou en touchant ceux des invités) et **le lien YouTube** (facultatif).
   - « Chercher sur YouTube » ouvre la recherche « titre artiste karaoké » ; sur la vidéo, « Partager › Copier le lien », puis « Coller le lien » dans l’appli.
   - Avec un lien seul, le titre et l’artiste sont devinés à partir du titre de la vidéo quand c’est possible.
   - L’appli prévient si la chanson est déjà dans la file.
4. Sur une chanson des autres : « Je chante aussi » pour se joindre au duo.

## Pendant la soirée

- **Écran TV** : navigateur de la télé, ou ordinateur branché en HDMI. Un clic sur « Allumer l’écran » (le navigateur l’exige pour le son), puis « Lancer la soirée ». À chaque chanson, la télé annonce pendant 10 secondes qui est au micro, puis lance la vidéo ; à la fin de la vidéo, elle passe toute seule à la suivante. À droite : les 8 prochaines chansons et le QR code pour en ajouter.
- **Télécommande** sur les téléphones : Suivante, Pause / Reprendre, Au début, Reporter (la chanson repasse après la suivante). Sur une chanson : monter, descendre, mettre en tête, lancer maintenant.
- Chaque téléphone indique dans combien de chansons on passe, vibre quand on est le prochain et quand c’est à nous.
- Chanson sans lien ou vidéo bloquée par YouTube (certaines refusent d’être lues hors de youtube.com) : la télé l’affiche, on peut ajouter ou changer le lien depuis un téléphone, ou passer à la suivante.
- Onglet « Chantées » : l’historique ; « La rechanter » remet une chanson dans la file.
- Raccourcis clavier sur l’écran TV : espace (pause), N ou → (suivante), V (vidéo seule, sans la colonne de droite).

## Mode points 🎤

À activer par l’organisateur (menu ⋯ › « Mode points »). Le micro du téléphone écoute la voix et donne une note sur 10 000 :

- **Justesse** (60 %) : chaque note chantée tombe-t-elle pile sur une note de la gamme, ou entre deux ?
- **Tenue** (40 %) : part du chant passée sur des notes tenues et stables (au moins une demi-seconde).
- **Présence** : la note est multipliée par la part de la chanson où l’on chante vraiment (chanter la moitié du temps suffit pour le maximum).

Il n’y a pas de partition de référence (les vidéos YouTube n’en ont pas) : l’appli ne sait pas si c’est la bonne mélodie, seulement si on chante juste et qu’on tient ses notes. Le bruit ambiant (musique de la télé, conversations) est mesuré entre les phrases et ignoré ; il faut tenir le téléphone près de la bouche, comme un micro.

- Chacun appuie une fois sur « Activer le micro » (le navigateur demande l’autorisation) ; le micro reste prêt toute la soirée tant que la page est ouverte.
- La note démarre avec la vidéo (après l’annonce), s’arrête en pause, et repart de zéro avec « Au début ». Pendant la chanson, le téléphone affiche la note chantée, un accordeur et le score en direct.
- À la fin de la chanson, le score est envoyé (moins de 5 s de chant capté : pas de note). La télé affiche les notes de la chanson pendant l’annonce suivante et un **classement** (meilleure note de chacun) ; sur les téléphones, l’onglet 🏆.
- Option **Tout le monde chante** : à chaque chanson, tous les téléphones notent leur propriétaire, pas seulement les chanteurs inscrits.

## Réglages (organisateur, menu ⋯)

- **Tour par tour** (activé par défaut) : une nouvelle chanson passe après celles des personnes qui ont moins chanté (en comptant celles déjà chantées), pour que tout le monde passe avant que quelqu’un chante deux fois. Désactivé : ordre d’ajout. « Remettre la file en tour par tour » réordonne toute la file.
- **Tout le monde pilote** (activé par défaut) : chacun peut utiliser la télécommande, réordonner et corriger les chansons des autres. Désactivé : seul l’organisateur pilote, et chacun ne modifie que ses chansons.
- **Mode points** et **Tout le monde chante** : voir plus haut.
- Nom de la soirée, nommer un autre organisateur, supprimer la soirée.

## Fichiers

`karaoke/index.html` + `karaoke/app.js` (téléphone), `karaoke/tv.html` (écran TV, lecteur YouTube IFrame API), `karaoke/jeu.js` (règles de la file : tour par tour, droits, télécommande, liens YouTube, scores et classement), `karaoke/micro.js` (détection de hauteur par autocorrélation et calcul de la note), `karaoke/sync.js` (synchro, clés `rooms/karaoke-CODE`), `tests/karaoke.test.js`.
