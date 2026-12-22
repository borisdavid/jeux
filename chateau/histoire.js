/* Meurtre au Château de Brume-Verre — l'histoire : personnages, lieux, objectifs, textes à lire.
   Personnage : n nom, g genre (f/m), t présentation publique, cos idée de costume avec ce qu'on a chez soi,
   a aile (0 Est, 1 Ouest), m mains (0 nues, 1 gants), b pieds (0 souliers, 1 bottes) : ces trois traits sont publics et servent aux indices,
   s secret (à l'infinitif, pour convenir à tout le monde), o objet précieux (que d'autres voudront voler), p portrait (coiffe + détails). */
(function (root) {
  const PERSOS = [
    { n: 'Comtesse Isaure de Brume-Verre', g: 'f', t: 'Maîtresse des lieux. Elle a organisé la vente et sourit un peu trop.', cos: 'Un collier voyant, un châle, le menton haut.', a: 0, m: 1, b: 0, s: 'Avoir déjà vendu le château, en cachette, il y a six mois', o: 'le Portrait de la Dame aux brumes', p: 'tiare collier' },
    { n: 'Colonel Aristide Fauconnet', g: 'm', t: 'Militaire à la retraite, une anecdote de campagne pour chaque plat.', cos: 'Veste sombre, médailles en papier doré, dos bien droit.', a: 1, m: 1, b: 1, s: 'N’avoir jamais mis les pieds sur un champ de bataille', o: 'une médaille en or massif', p: 'court moustache epaulettes' },
    { n: 'Lady Prudence Ashcombe', g: 'f', t: 'Collectionneuse anglaise, juge tout le monde par-dessus sa tasse.', cos: 'Chapeau ou serre-tête, une tasse à la main, un léger accent.', a: 0, m: 0, b: 1, s: 'Être née à Roubaix et ne parler anglais qu’à moitié', o: 'une théière de l’époque Ming', p: 'large collier' },
    { n: 'Docteur Octave Mortemart', g: 'm', t: 'Médecin mondain. A constaté le décès avec un calme étonnant.', cos: 'Chemise blanche, stylo dans la poche, une petite trousse.', a: 1, m: 1, b: 0, s: 'Exercer depuis vingt ans sans le moindre diplôme', o: 'un scalpel en argent gravé', p: 'court lunettes barbe' },
    { n: 'Séraphine Delacroix-Noire', g: 'f', t: 'Médium. Affirme que le défunt lui parle encore, et qu’il est vexé.', cos: 'Foulard dans les cheveux, bagues, regard dans le vide.', a: 0, m: 0, b: 0, s: 'Se renseigner sur ses clients avant chaque séance, sans aucun don', o: 'une boule de cristal fêlée', p: 'turban collier' },
    { n: 'Baron Gontran de Valombre', g: 'm', t: 'Joueur invétéré, élégant même quand il perd. Surtout quand il perd.', cos: 'Nœud papillon, un jeu de cartes qui dépasse de la poche.', a: 1, m: 0, b: 1, s: 'Avoir perdu la fortune familiale en une seule nuit de baccara', o: 'une paire de dés en ivoire', p: 'haut monocle noeud' },
    { n: 'Mademoiselle Violette Carmin', g: 'f', t: 'Chanteuse de cabaret, connue de tous et surtout des maris.', cos: 'Rouge à lèvres vif, boa ou écharpe, voix qui porte.', a: 1, m: 1, b: 0, s: 'Chanter en play-back depuis trois saisons', o: 'un microphone plaqué or', p: 'boucle collier' },
    { n: 'Père Ambroise', g: 'm', t: 'Curé du village. Bénit les bouteilles avant de les ouvrir.', cos: 'Col blanc en papier, haut noir, ton bienveillant.', a: 0, m: 0, b: 1, s: 'Revendre le vin de messe au bistrot du village', o: 'un calice serti de rubis', p: 'chauve col' },
    { n: 'Capitaine Morgane Le Guen', g: 'f', t: 'Navigatrice, arrivée au château avec du sel sur le manteau.', cos: 'Marinière ou caban, démarche chaloupée.', a: 1, m: 0, b: 1, s: 'Avoir le mal de mer, même dans une barque', o: 'une boussole qui indique l’ouest', p: 'casquette tresse' },
    { n: 'Professeur Barnabé Quill', g: 'm', t: 'Égyptologue distrait. Appelle tout le monde « jeune homme ».', cos: 'Lunettes, veste en velours, un carnet plein de gribouillis.', a: 0, m: 1, b: 1, s: 'Avoir cassé un sarcophage du Louvre et accusé un stagiaire', o: 'un scarabée de lapis-lazuli', p: 'chauve lunettes barbe' },
    { n: 'Madame Hortense Grisemine', g: 'f', t: 'Gouvernante du château. Voit tout, note tout, répète presque tout.', cos: 'Tablier, chignon serré, un trousseau de clés.', a: 0, m: 1, b: 0, s: 'Lire le courrier de tous les invités à la vapeur', o: 'le trousseau du passage secret', p: 'chignon col' },
    { n: 'Maître Lucien Percheval', g: 'm', t: 'Notaire. Parle lentement, facture à la minute.', cos: 'Cravate, dossier sous le bras, soupirs professionnels.', a: 1, m: 0, b: 0, s: 'Avoir falsifié le testament de l’ancien comte', o: 'un sceau de cire du XVIIᵉ siècle', p: 'court lunettes cravate' },
    { n: 'Princesse Anastasia Volkonine', g: 'f', t: 'Héritière d’un trône dont personne n’a retrouvé le pays.', cos: 'Diadème ou bijou dans les cheveux, manteau à col épais.', a: 1, m: 1, b: 1, s: 'Avoir acheté son titre sur catalogue', o: 'un œuf en émail bleu', p: 'tiare long' },
    { n: 'Anatole Vautrin', g: 'm', t: 'Antiquaire. Tout ce qu’il porte est à vendre, étiquette comprise.', cos: 'Gilet, montre à gousset, une étiquette de prix accrochée quelque part.', a: 0, m: 0, b: 0, s: 'Fabriquer ses meubles « Louis XV » dans son garage', o: 'une horloge qui sonne treize coups', p: 'beret moustache' },
    { n: 'Inspectrice Judith Lacombe', g: 'f', t: 'Policière en vacances. Pose quand même des questions.', cos: 'Imperméable ou manteau, un carnet, l’air de ne pas y croire.', a: 0, m: 0, b: 1, s: 'Avoir été renvoyée de la police le mois dernier', o: 'un insigne au numéro limé', p: 'large' },
    { n: 'Chef Basile Truffaut-Noir', g: 'm', t: 'Cuisinier étoilé. Jure que le poison ne venait pas de ses verrines.', cos: 'Torchon à l’épaule ou toque en papier.', a: 1, m: 1, b: 0, s: 'Réchauffer des plats surgelés dans son trois-étoiles', o: 'un carnet de recettes interdit', p: 'toque moustache' },
    { n: 'Ondine Vermeil', g: 'f', t: 'Peintre d’avant-garde. Regarde les gens comme des natures mortes.', cos: 'Béret, taches de couleur, pinceau derrière l’oreille.', a: 1, m: 0, b: 0, s: 'Faire peindre toutes ses toiles par sa nièce de huit ans', o: 'une esquisse volée au Prado', p: 'beret carre' },
    { n: 'Hippolyte Crèvecœur', g: 'm', t: 'Poète maudit. Le dit lui-même, souvent.', cos: 'Écharpe, chemise ouverte, soupirs, papier froissé.', a: 0, m: 1, b: 0, s: 'Écrire en secret des slogans pour une marque de lessive', o: 'une plume de cygne noir', p: 'long' },
    { n: 'Sœur Clémence', g: 'f', t: 'Religieuse, championne de belote et d’insinuations.', cos: 'Foulard clair sur la tête, mains jointes.', a: 1, m: 1, b: 1, s: 'S’être cachée au couvent après un braquage', o: 'une relique dans un étui à lunettes', p: 'voile col' },
    { n: 'Nestor Bellegarde', g: 'm', t: 'Majordome depuis trente ans. Toujours derrière vous.', cos: 'Gilet noir, serviette blanche sur l’avant-bras.', a: 0, m: 1, b: 0, s: 'Boire les fonds de verre et le grand cru du comte', o: 'la clé de la cave aux millésimes', p: 'court noeud' },
    { n: 'Docteure Ada Lumen', g: 'f', t: 'Inventrice. Ses machines marchent presque toujours.', cos: 'Lunettes sur le front, tournevis en poche.', a: 0, m: 1, b: 1, s: 'Avoir volé tous ses brevets à son ancienne associée', o: 'un automate qui écrit tout seul', p: 'chignon lunettes' },
    { n: 'Marquis Philibert d’Aubépine', g: 'm', t: 'Chasseur, héritier, donneur de leçons sur les trois.', cos: 'Tweed ou veste à carreaux, plume au chapeau.', a: 1, m: 0, b: 1, s: 'Être végétarien et acheter ses trophées en brocante', o: 'un cor de chasse en vermeil', p: 'plume moustache' },
    { n: 'Rosalba Fiorentini', g: 'f', t: 'Diva d’opéra. Ne s’assoit jamais sans applaudissements.', cos: 'Éventail, grande étole, gestes immenses.', a: 1, m: 1, b: 0, s: 'Avoir saboté le décor pour écarter sa rivale', o: 'un éventail à lame cachée', p: 'boucle plumet collier' },
    { n: 'Edgar Nuitdor', g: 'm', t: 'Illusionniste. Ses mains sont toujours où on ne regarde pas.', cos: 'Haut-de-forme ou cape, une carte dans la manche.', a: 0, m: 0, b: 0, s: 'Avoir fait disparaître son assistante, pour de bon, à Monaco', o: 'une baguette en bois de gibet', p: 'haut noeud' },
    { n: 'Philomène Tournesac', g: 'f', t: 'Herboriste du village. Connaît chaque plante et ce qu’elle guérit, ou pas.', cos: 'Panier, fleur ou feuille à la boutonnière.', a: 0, m: 0, b: 1, s: 'Cultiver de la belladone derrière le presbytère', o: 'un herbier du XVᵉ siècle', p: 'tresse' },
    { n: 'Casimir Dombrelle', g: 'm', t: 'Journaliste mondain. Tout ce que vous direz sera imprimé.', cos: 'Appareil photo ou carnet, casquette, crayon sur l’oreille.', a: 1, m: 0, b: 0, s: 'Inventer la moitié de ses interviews', o: 'une pellicule très compromettante', p: 'casquette cravate' }
  ];

  const LIEUX = ['dans la bibliothèque', 'dans la serre aux orchidées', 'au fumoir', 'dans la chapelle', 'à la cave', 'sur la terrasse nord'];
  const BOISSONS = ['du champagne', 'du vin rouge', 'de l’absinthe'];

  // actions à jouer : [consigne pour le joueur, question posée ensuite à la cible], {x} = la cible, {moi} = le joueur
  const SCENES = [
    ['Fais trinquer {x} avec toi à la mémoire du défunt, les yeux dans les yeux.', '{moi} et toi avez trinqué à la mémoire du défunt ?'],
    ['Obtiens de {x} une danse, même de dix secondes.', '{moi} et toi avez dansé ensemble ?'],
    ['Fais-toi prêter un accessoire ou un bijou par {x} et porte-le.', 'Tu as prêté un accessoire à {moi} ?'],
    ['Fais raconter à {x} son pire réveillon.', 'Tu as raconté ton pire réveillon à {moi} ?'],
    ['Convaincs {x} de prendre un selfie avec toi, mine coupable obligatoire.', 'Tu as fait un selfie, mine coupable, avec {moi} ?'],
    ['Fais-toi servir à boire par {x} sans expliquer pourquoi.', 'Tu as servi à boire à {moi} ?'],
    ['Fais chanter à {x} au moins un couplet, pour de vrai.', 'Tu as chanté un couplet devant {moi} ?'],
    ['Obtiens que {x} te fasse un compliment devant témoin.', 'Tu as fait un compliment à {moi} devant quelqu’un ?']
  ];

  const RIENS = [
    'Tu étais sans compagnie : personne ne peut confirmer ton alibi. Tu as seulement entendu un verre se briser.',
    'Personne ne t’a vu·e là-bas. En sortant, tu as senti une odeur de chien mouillé dans le couloir.',
    'Tu n’as croisé personne. Une bougie s’est éteinte au moment du cri.',
    'Aucun témoin pour toi. Tu as entendu rire dans la salle des ventes juste avant le silence.'
  ];

  const PROLOGUE = 'Bienvenue au Château de Brume-Verre. Ce soir, à l’abri des regards, Maître Anselme Corvaisier, commissaire-priseur, menait une vente aux enchères qui n’existe sur aucun registre. À 22 h 15, il a levé son marteau, bu une gorgée, et s’est effondré. Le poison était dans son verre. La brume a noyé la route : personne n’entre, personne ne sort. Et cette nuit, parmi vous, certains n’ont plus tout à fait des mains… Des loups-garous se cachent dans cette assemblée, et ils comptent bien faire accuser quelqu’un d’autre.';

  const NARR = {
    fiches: PROLOGUE,
    soiree: [
      'La soirée continue, puisqu’on ne peut pas partir. Mêlez-vous aux autres, vérifiez les alibis, occupez-vous de vos petites affaires. Et méfiez-vous des clins d’œil.',
      'Les bougies raccourcissent. Reprenez vos verres et vos conversations. La meute, elle, n’a pas fini son dîner.',
      'Le vent s’est levé et les portes claquent. Il reste des objets à voler, des secrets à arracher, et des crocs dans l’ombre.',
      'La nuit est au plus noir. Certains d’entre vous sont très près de la vérité, d’autres très près des dents.',
      'Le jour va bientôt se lever. C’est la dernière occasion d’agir.'
    ],
    conseil: 'Tout le monde au grand salon ! La cloche a sonné. Comptez-vous, écoutez les indices, puis parlez : qui ment ?',
    vote: 'Les langues se taisent, les doigts se tendent. Chacun vote en secret, sur son téléphone, pour la personne à enfermer dans la tour.',
    final: 'L’aube perce la brume. Une dernière fois, désignez qui a versé le poison. Puis dites qui, ce soir, a le mieux incarné son personnage.'
  };

  root.CHATEAU = { PERSOS, LIEUX, BOISSONS, SCENES, RIENS, PROLOGUE, NARR };
})(typeof window !== 'undefined' ? window : globalThis);
