# Putt Perché ! · minigolf en 3D

**Jouer :** https://borisdavid.github.io/jeux/putt/
**Écran TV (facultatif) :** bouton « Écran TV » dans la salle ou menu ⋯ (adresse `https://borisdavid.github.io/jeux/putt/tv.html#CODE`)
**Seul :** bouton « Jouer seul » sur l’accueil (sans salle, au choix du parcours).

Jeu original de minigolf **en 3D**, demandé par Boris le 12/12 (« fais-en un nouveau mais en 3D, comme Neverputt ») : même genre (parcours en relief qui flottent dans le ciel, caméra derrière la balle), mais nom, trous et décor (îles de pelouse au coucher du soleil) propres au jeu. **Trou en Folie !** (vu du dessus) reste à côté, inchangé. Pas de robots. Rangé dans « Jeux d’arcade ».

## Règles

Les mêmes que Trou en Folie ! (voir [trou-en-folie.md](trou-en-folie.md)) : on tire en arrière n’importe où sur l’écran et on relâche ; 8 coups au plus par trou ; à l’eau +1 coup et retour ; chacun son tour ou tous en même temps ; carte de score ; arrivée en cours de partie possible ; l’hôte peut passer le tour de quelqu’un qui ne joue plus.

En plus, le **relief** : les rampes et les cuvettes font rouler la balle (une montée demande plus de force), il y a des niveaux reliés par des rampes ou des tunnels.

### La caméra

- Derrière la balle, tournée vers le chemin du trou (calculé en contournant les murs) au début de chaque coup ; elle suit la balle qui roule.
- Un doigt : viser si c’est mon tour, sinon tourner autour. Deux doigts : tourner et zoomer. Boutons ⟲ ⟳ (un huitième de tour) et 🗺 (vue d’ensemble).
- Ordinateur : glisser à la souris pour taper, clic droit pour tourner, molette pour zoomer ; ou ← → pour viser (la caméra suit la flèche), ↑ ↓ pour la force, espace pour taper.
- La direction du tir vient du glissé à l’écran : vers le haut de l’écran = vers l’avant de la caméra. La jauge en bas donne la force.
- Écran TV : vue d’ensemble fixe du trou, en largeur.

### Les parcours (27 trous)

Dans la salle (ou en solo), on choisit : **Les Nuages** (trous 1 à 9, pour commencer), **Les Falaises** (10 à 18), **Les Sommets** (19 à 27, les plus durs), **3 au hasard** ou **9 au hasard** parmi les 27 (remis dans l’ordre), ou **les 27 trous** à la suite. Les 18 derniers trous ont été ajoutés le 12/12 (Boris : « Rajoute 18 trous »).

#### Les Nuages

1. **Le Tremplin** (par 2) : couloir qui monte vers un plateau, un champignon devant le trou.
2. **La Cuvette** (par 2) : une bosse à passer, puis une cuvette qui ramène la balle au trou.
3. **Les Lacets** (par 3) : zigzag sur trois étages en pente.
4. **Le Pont** (par 3) : deux îles reliées par un pont en pente, pales qui tournent en haut.
5. **Le Lac** (par 3) : un lac coupe le parcours, un seul passage étroit.
6. **Le Moulin Perché** (par 3) : rampe, puis moulin devant la maison.
7. **Les Terriers** (par 2) : l’île du haut est plus haute ; deux tunnels y montent.
8. **La Glissade** (par 3) : descente sur la glace, plots, bloc qui va et vient.
9. **Le Grand Huit** (par 4) : trois étages, lac, moulin, cuvette autour du trou.

#### Les Falaises

10. **L’Escalier** (par 3) : couloir en marches, champignons sur chaque palier.
11. **Le Virage** (par 2) : coude à angle droit, le haut penche vers la gauche.
12. **La Double Cuvette** (par 3) : une bosse, une cuvette piège, puis celle du trou.
13. **Le Toboggan Glacé** (par 3) : montée sur la glace ; trop mou, on redescend.
14. **Les Quilles** (par 2) : huit champignons en quinconce.
15. **Le Canal** (par 4) : un canal coupe tout le parcours, deux ponts.
16. **Les Deux Moulins** (par 4) : deux moulins qui tournent en sens contraire dans les passages.
17. **Le Belvédère** (par 3) : rampe vers une terrasse fermée par un muret, le trou en haut.
18. **Le Labyrinthe** (par 4) : quatre murets en chicane, un tunnel raccourci.

#### Les Sommets

19. **La Montagne** (par 3) : une grosse bosse au milieu, contourner ou passer dessus.
20. **La Grimpette** (par 3) : rampe étroite vers un plateau haut.
21. **Le Cratère** (par 2) : passer le bord du cratère, le trou au fond.
22. **La Corniche** (par 4) : deux lacs, un chemin en S entre les deux.
23. **Le Glacier** (par 3) : patinoire en chicane.
24. **Les Terrasses** (par 4) : trois îles de plus en plus hautes reliées par des tunnels.
25. **Le Pendule** (par 3) : trois blocs qui vont et viennent.
26. **Les Tremplins** (par 3) : trois bosses décalées dans un couloir.
27. **Le Final des Sommets** (par 4) : glace, rampes, bloc mobile, sable et cuvette.

## Technique

- `putt/jeu.js` : même moteur que Trou en Folie ! (120 pas/s, déterministe, coup `{ a, p, ph }` rejoué partout) avec un terrain en hauteur : `terrain` (niveaux et rampes, le dernier qui contient le point gagne) et `bowls` (cuvettes / bosses en cosinus). La pente pousse la balle : accélération = −600 × pente (`GRAV`). Exporté en `window.PP`.
- Lisibilité du relief (Boris, 12/12 : « le relief est difficilement lisible », capture de Neverputt) : pelouse en damier de losanges (texture, coordonnées tournées de 45°, qui se déforme sur les pentes), ombrage par case selon la pente et la hauteur, lignes de niveau tous les 0,5, lumière rasante, bordures et blocs en pierre épais, île en bloc aux bords droits, ciel gris-violet sobre. Inspiré, pas copié.
- `putt/draw3d.js` : Three.js r159 (`putt/three.min.js`, copie locale, script classique, global `THREE`). Pelouse en cases de 1 unité (couleur par case, normales à plat), bordures qui suivent le relief, falaises sous l’île, blocs en prisme, champignons, moulins et bloc mobile mis à jour à chaque image, drapeau, tunnels, nuages. Sans WebGL : message qui renvoie vers Trou en Folie !.
- Salle : `rooms/putt-CODE` (transactions) et `rooms/putt-CODE-c-aim` (visée en direct) ; MQTT de secours `putt-v1/…`. Discussion : `chat.js` (`rooms/putt-CODE-chat`). Clés locales `pp.*`.

## Fichiers

`putt/index.html` + `putt/app.js` (téléphone), `putt/tv.html` (écran TV), `putt/jeu.js` (trous, physique, salle), `putt/draw3d.js` (3D), `putt/three.min.js`, `putt/sync.js`, `tests/putt.test.js`.
