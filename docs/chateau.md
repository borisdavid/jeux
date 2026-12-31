# Meurtre au Château de Brume-Verre

Murder party avec loups-garous, de 6 à 26 invités (pensée pour une vingtaine). En ligne : https://borisdavid.github.io/jeux/chateau/ , écran TV : `chateau/tv.html#CODE`.

## Avant la soirée

1. L'hôte crée la soirée et envoie le lien quelques jours avant. Chacun reçoit un personnage (préférence féminin / masculin, changement possible) avec une idée de costume.
2. L'hôte choisit s'il anime sans jouer (il voit tous les rôles) ou s'il joue aussi (il ne voit rien), le nombre d'actes (3 à 5), le rythme et le nombre de loups (auto : 1 jusqu'à 7 invités, 2 jusqu'à 12, 3 jusqu'à 22, 4 au-delà).
3. « Distribuer les rôles » se fait le soir même. Un retardataire peut encore entrer, toujours innocent.

## Déroulé

Prologue, puis à chaque acte :

- **Soirée** : on circule, on compare les alibis, on travaille à son objectif. La meute élimine 1 personne au premier acte, puis 2 par acte tant qu'il reste au moins 12 joueurs, d'un vrai clin d'œil (à déclarer dans l'appli, mort immédiate) ou d'un billet (mort annoncée 1 à 2 min 30 plus tard).
- **Conseil** : morts et larcins annoncés, deux indices dévoilés (un sur l'Empoisonneur, un sur la meute), débat.
- **Vote** secret : le plus désigné est enfermé, son camp est révélé. Égalité : personne.

À la fin, chacun désigne l'Empoisonneur (seuls les vivants décident) et le meilleur interprète. Rien n'avance tout seul : c'est l'hôte qui passe à la suite, les chronos sont indicatifs.

## Victoire

- Toute la meute hors jeu : les invités gagnent aussitôt. Autant de loups que d'invités : la meute gagne.
- Sinon, les invités l'emportent s'ils remplissent au moins un objectif : plus de la moitié de la meute démasquée, ou Empoisonneur nommé.
- Le plus fidèle à son rôle : +2 par voix d'interprétation, +3 camp vainqueur, +3 objectif personnel, +2 Empoisonneur trouvé, +1 survie, +1 par vote contre un loup, +1 par clin d'œil confirmé.

## La fiche secrète

Camp, alibi (lieu et boisson à 22 h 15), témoignage, secret, objet précieux avec son code, objectif personnel : voler (code à 3 chiffres recopié au dos du post-it que chaque invité porte, avec le nom de son personnage devant), faire chanter (choisir le bon secret parmi quatre, un essai par acte), défi à faire confirmer par la cible, protéger ou voir éliminer quelqu'un. Les traits publics (aile, gants, bottes) et la boisson servent aux indices. Les témoignages et les indices sont toujours vrais ; les loups reçoivent un faux alibi.

## Technique

- `histoire.js` : personnages et textes. `jeu.js` : règles pures (`Chateau`). `portrait.js` : camées SVG. `app.js` : téléphone. `tv.html` : grand écran. `sync.js` : clés `rooms/brume-CODE`.
- Un joueur a un `id` stable et un `dev` (appareil) : « Reprendre ma place » rattache la fiche à un autre téléphone.
- L'état complet est lisible par qui sait inspecter la page, comme dans les autres jeux : on joue entre amis.
- Tests : `node tests/chateau.test.js`.
