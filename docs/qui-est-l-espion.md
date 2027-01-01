# Qui est l’espion ? · jeu de mots à imposteurs

**Jouer :** https://borisdavid.github.io/jeux/mots/
**Écran TV :** bouton « Écran TV » dans le salon ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/mots/tv.html#CODE`) Pendant la manche, la TV affiche aussi l’historique : pour chaque vote, les indices donnés avant puis qui a voté contre qui (revotes compris), pour tous les votes de la manche ; le texte rétrécit pour tout faire tenir.

De 3 à 20 joueurs, un téléphone chacun. Tout le monde reçoit un mot secret… presque.

## Les rôles

- **Initiés** : la majorité, ils ont tous le même mot.
- **Sosies** : ils ont un mot proche (ex. « Café » contre « Thé ») et **ne savent pas** qu’ils sont Sosies.
- **Fantôme** : il n’a aucun mot, il le sait, et doit bluffer.

Composition automatique selon le nombre de joueurs (modifiable dans le salon) :

| Joueurs | Sosies | Fantôme |
|---|---|---|
| 3–4 | 1 | 0 |
| 5–6 | 1 | 1 |
| 7–9 | 2 | 1 |
| 10+ | 3 | 1 |

## Déroulement d’une manche

1. **Mot secret** : chacun touche sa carte pour voir son mot (elle se recache seule après 6 s), puis « J’ai vu mon mot ».
2. **Indices** : chacun son tour, à voix haute, un mot ou une courte phrase qui évoque son mot sans le dire. Le Fantôme ne commence jamais. L’indice peut aussi être tapé pour l’afficher sur la TV.
   Réglage « Tours d’indices avant chaque vote » (1, 2 ou 3) : avec 2 ou 3, chacun donne autant d’indices avant de voter ; ils s’affichent bout à bout.
   Réglage « Mots à chaque vote » : « Nouvelle paire (mêmes rôles) » tire une nouvelle paire après chaque vote ; chacun garde son rôle et revoit son nouveau mot. Pratique à beaucoup, quand les manches durent.
   Catégories : on peut en cocher plusieurs, ou toucher un **ensemble de thèmes** (★ Quotidien, ★ Sorties & fêtes, ★ Geek & pop culture, ★ Culture & stars) pour cocher ou décocher tout le groupe d’un coup.
   **Mot inconnu ?** « Proposer de changer de mot » lance un vote sur les téléphones (anonyme, on voit seulement le nombre de oui/non). Si la majorité des joueurs encore en jeu accepte, une nouvelle paire est tirée, chacun garde son rôle et on revoit son mot. En mode un seul téléphone, la table vote à main levée puis touche « Changer de mot ».
3. **Vote** : chacun vote sur son téléphone. Égalité → on revote entre les ex æquo ; nouvelle égalité → personne ne sort. L’éliminé·e révèle son rôle (mais pas son mot : les mots ne sont dévoilés qu’en fin de manche).
4. **Dernière chance du Fantôme** : s’il est éliminé, il tape le mot des Initiés. S’il a juste, il gagne seul.
5. On recommence les indices jusqu’à la victoire d’un camp.

## Victoire et points

- **Initiés** : gagnent quand tous les Sosies et le Fantôme sont éliminés → 2 pts chacun.
- **Imposteurs** (Sosies + Fantôme) : gagnent quand il ne reste qu’un seul Initié → 5 pts par Sosie, 6 pts pour le Fantôme.
- **Fantôme qui devine le mot** : 8 pts, seul.

Les scores s’additionnent de manche en manche.

## Catégories de mots

1 625 paires réparties en 27 catégories, à choisir dans le salon avant de lancer (une, plusieurs, ou « Toutes ») :
Cuisine, Boissons, Maison & objets, Vêtements, Animaux, Métiers & gens, Lieux, Transports, Loisirs & sport, Fêtes & moments, Imaginaire & écrans, Nature & météo, Corps & santé, École & bureau, Musique & spectacles, Pays & villes, Soirée & apéro, Enfance, et côté geek : Anime & manga, Jeux vidéo, Musique & artistes, Films & séries, Super-héros & fantasy, Internet & réseaux, Sciences & espace, Sport & champions, Dragon Ball.

Une paire déjà jouée ne revient pas tant que les catégories choisies ne sont pas épuisées. La liste est dans [`mots/mots.js`](../mots/mots.js).

## Un seul téléphone

Sur l’accueil, « Jouer sur ce téléphone » : on entre les prénoms dans l’ordre de la table et les mêmes réglages qu’en ligne.
Le téléphone passe de main en main pour que chacun découvre son mot, l’appli indique qui doit donner un indice,
puis la table vote à main levée et touche le joueur éliminé (ou « Égalité : personne ne sort »).
Le Fantôme éliminé reprend le téléphone pour deviner. « Revoir son mot » permet à un joueur qui a oublié de le relire.
La partie et les scores restent dans le téléphone, même si on ferme la page.

## Corriger la liste de mots

Bouton « Corriger ou ajouter des paires de mots » (accueil, menu ⋯, lien « Corriger la liste » dans le salon, et « Une erreur dans cette paire ? » en fin de manche) :
chercher une paire, la corriger, la supprimer (restaurable) ou en ajouter une. Les corrections sont enregistrées dans la base (`rooms/mots-CORRECTIONS`) et valent pour toutes les parties suivantes, sur tous les téléphones.

## Si quelqu’un part

- Dans le salon ou en fin de manche : « × » à côté de son nom.
- Pendant la manche : menu ⋯ › « Quitter la partie » (ou le retirer en fin de manche). « Clore le vote maintenant » et « X a parlé » débloquent la partie si un joueur ne répond plus.

## Fichiers

`mots/index.html` + `mots/app.js` (téléphone), `mots/tv.html` (écran TV), `mots/jeu.js` (règles), `mots/mots.js` (paires de mots), `mots/sync.js` (synchro, clés `rooms/mots-CODE`), `tests/mots.test.js`.
