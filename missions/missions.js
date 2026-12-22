/* Missions secrètes — les missions, une par ligne.
   Trois familles : base (toujours là), fete (Nouvel An), culot (celles qui demandent du cran).
   Trois niveaux : 1 facile (1 point), 2 moyen (2 points), 3 corsé (3 points).
   {cible} = un joueur tiré au sort (« de {cible} » et « que {cible} » s'élident tout seuls : d’Alice, qu’Alice).
   Sans {cible}, la mission se fait devant n'importe qui.
   À respecter : jamais faire boire quelqu'un, jamais toucher sans accord, rien d'humiliant, rien de dangereux, rien qui abîme. */
(function (root) {
  root.MS_FAMILLES = { base: ['Classiques', '🕵️'], fete: ['Nouvel An', '🥂'], culot: ['Culottées', '🔥'] };
  root.MS_MISSIONS = {
    base: {
      1: [
        'Fais un compliment à {cible} sur ses chaussures.',
        'Trinque avec {cible}, les yeux dans les yeux, sans dire un mot.',
        'Demande à {cible} quel a été son tout premier concert.',
        'Fais raconter à {cible} ses pires vacances.',
        'Obtiens de {cible} un conseil de film ou de série.',
        'Fais dire à {cible} son plat préféré.',
        'Fais dire à {cible} le nom d’un de ses anciens profs.',
        'Fais un « tope là » avec {cible}.',
        'Apprends à {cible} un fait totalement inutile.',
        'Fais bâiller {cible}.',
        'Fais regarder le plafond à {cible}.',
        'Apporte à {cible} quelque chose à grignoter sans qu’on te l’ait demandé.',
        'Prends un selfie avec {cible}.',
        'Fais dire à {cible} l’heure qu’il est.',
        'Fais parler {cible} de météo pendant au moins 30 secondes.',
        'Appelle {cible} « chef » trois fois dans la soirée.',
        'Raconte à {cible} un rêve que tu viens d’inventer.',
        'Demande à {cible} de te présenter quelqu’un.',
        'Fais dire à {cible} son signe astrologique.',
        'Demande l’avis de {cible} sur les anchois.',
        'Fais rire {cible} avec une blague de Toto.',
        'Fais montrer à {cible} une photo de son téléphone.',
        'Fais dire « merci » à {cible} trois fois en une seule conversation.',
        'Commence une phrase par « Comme disait ma grand-mère… » et invente la suite.',
        'Utilise le mot « nonobstant » dans une vraie conversation.',
        'Pose la même question à trois personnes différentes.',
        'Ponctue une conversation entière en disant « exactement » à chaque réponse.',
        'Fais semblant de reconnaître une chanson et trompe-toi de titre.',
        'Félicite quelqu’un sans jamais dire pourquoi.',
        'Raconte une anecdote et arrête-toi juste avant la fin.',
        'Parle de toi à la troisième personne dans une phrase, comme si de rien n’était.',
        'Compte à voix haute les personnes présentes dans la pièce.',
        'Demande à trois personnes si elles n’ont pas un peu froid.',
        'Place une expression étrangère dans une conversation, avec l’accent.'
      ],
      2: [
        'Fais chanter {cible}, même une seule phrase.',
        'Échange un vêtement ou un accessoire avec {cible} pendant 5 minutes.',
        'Fais imiter un animal à {cible}.',
        'Fais mimer un sport à {cible}.',
        'Fais dire à {cible} trois mots dans une langue étrangère.',
        'Fais goûter à {cible} un mélange de deux choses du buffet qui ne vont pas ensemble.',
        'Convaincs {cible} que vous vous êtes déjà rencontrés dans un autre contexte.',
        'Fais raconter à {cible} son plus gros mensonge d’enfance.',
        'Fais imiter à {cible} une célébrité.',
        'Fais faire à {cible} un calcul mental à voix haute.',
        'Joue à pierre-feuille-ciseaux avec {cible} et gagne.',
        'Fais donner à {cible} une note sur 10 à la soirée.',
        'Fais montrer à {cible} un talent caché.',
        'Fais se lever {cible} sans demander directement.',
        'Fais changer {cible} de place sans expliquer pourquoi.',
        'Fais dire à {cible} « tu as raison » pendant un débat.',
        'Tiens un débat de 2 minutes avec {cible} sur le meilleur parfum de glace.',
        'Fais danser {cible} pendant au moins 10 secondes.',
        'Fais épeler un mot à {cible}.',
        'Fais compter {cible} jusqu’à dix.',
        'Fais deviner ton âge à {cible} et réagis comme si c’était très vexant.',
        'Fais tenir un objet inutile à {cible} pendant une minute entière.',
        'Obtiens de {cible} le récit de sa première rencontre avec quelqu’un d’ici.',
        'Donne un surnom à {cible} et fais-le reprendre par une autre personne.',
        'Fais prendre à {cible} une photo de toi dans une pose ridicule.',
        'Répète discrètement les gestes de {cible} pendant une minute.',
        'Lance une ola avec au moins trois personnes.',
        'Fais applaudir au moins quatre personnes.',
        'Lance un débat sur « pain au chocolat ou chocolatine » entre au moins trois personnes.',
        'Fais croire à quelqu’un que tu as failli participer à une émission de télé.',
        'Reste debout sur un pied pendant toute une conversation.',
        'Parle avec un léger accent pendant 3 minutes sans te justifier.',
        'Fais une révérence à chaque personne que tu croises pendant 5 minutes.',
        'Glisse trois titres de chansons dans une même conversation.',
        'Glisse le nom de trois pays dans la même phrase.',
        'Réunis dans un selfie quatre personnes qui ne se parlaient pas.'
      ],
      3: [
        'Fais chanter un refrain entier à {cible} et à au moins une autre personne.',
        'Fais raconter à {cible} une histoire où il est question d’un animal, d’un train et d’une dispute.',
        'Convaincs {cible} de faire un discours d’au moins 20 secondes.',
        'Fais dire à {cible} « je ne sais pas » trois fois de suite.',
        'Fais jurer à {cible} de garder un secret complètement inventé.',
        'Fais croire à {cible} une anecdote historique fausse.',
        'Fais porter à {cible} un chapeau improvisé pendant une minute.',
        'Fais faire à {cible} une pub improvisée pour un objet de la pièce.',
        'Échange tes chaussures avec {cible}.',
        'Fais apprendre à {cible} une chorégraphie de quatre gestes.',
        'Fais raconter à {cible} une histoire que tu as déjà entendue, sans que ça se remarque.',
        'Fais réciter à {cible} une poésie ou une fable, au moins deux vers.',
        'Fais marcher {cible} comme un mannequin sur un podium.',
        'Fais demander par {cible} de changer la musique.',
        'Invente un jeu avec {cible} et fais-y jouer une troisième personne.',
        'Fais dire à {cible} une phrase qui commence par « En 2027, je… » et une autre par « Plus jamais… ».',
        'Organise un bras de fer entre {cible} et quelqu’un d’autre.',
        'Fais lancer un « chut » général par {cible}.',
        'Fais former une file d’au moins quatre personnes, sans dire pourquoi.',
        'Lance une chenille d’au moins quatre personnes.',
        'Fais chanter « Joyeux anniversaire » à quelqu’un dont ce n’est pas l’anniversaire.',
        'Fais lever les deux bras à cinq personnes en même temps.',
        'Obtiens une minute de silence d’au moins cinq personnes.',
        'Raconte une histoire si longue que quelqu’un finit par t’interrompre.',
        'Fais voter au moins six personnes à main levée sur une question absurde.',
        'Fais entrer trois personnes en même temps dans une pièce où elles n’avaient rien à faire.',
        'Invente un mot et fais-le utiliser par deux personnes différentes.',
        'Tiens un journal télévisé de la soirée pendant au moins 30 secondes.'
      ]
    },
    fete: {
      1: [
        'Demande à {cible} sa meilleure photo de 2026.',
        'Fais dire à {cible} une bonne résolution pour 2027.',
        'Souhaite une bonne année à {cible} beaucoup trop tôt, l’air sûr de toi.',
        'Fais dire à {cible} la chanson qui résume son année 2026.',
        'Demande à {cible} où se passait son dernier réveillon.',
        'Annonce à {cible} le temps qu’il reste avant minuit, deux fois en 10 minutes.',
        'Prédis à {cible} un évènement très précis pour 2027.',
        'Félicite {cible} pour « tout ce qui s’est passé cette année ».',
        'Affirme que 2026 est passée trop vite devant trois personnes.'
      ],
      2: [
        'Fais tenir à {cible} une résolution pendant 15 minutes (ne plus dire « oui », par exemple).',
        'Fais se tromper {cible} sur l’année en cours.',
        'Fais faire à {cible} un compte à rebours de 10 à 0.',
        'Négocie avec {cible} une résolution commune pour 2027 et topez là.',
        'Fais raconter à {cible} son pire réveillon.',
        'Fais écrire à {cible} une prédiction pour 2027 sur un bout de papier.',
        'Lis l’avenir de {cible} dans le fond d’un verre ou les lignes de la main.',
        'Fais trinquer cinq personnes en même temps à une cause absurde.',
        'Lance un faux compte à rebours et fais-y participer deux personnes.'
      ],
      3: [
        'Fais prononcer à {cible} des vœux solennels, comme un président.',
        'Fais dire à {cible} trois résolutions d’affilée.',
        'Fais promettre à {cible} une chose précise à faire avec toi en janvier.',
        'Fais raconter à {cible} son année 2026 en moins de 30 secondes.',
        'Fais crier « Bonne année ! » à trois personnes alors qu’il n’est pas minuit.',
        'Réunis au moins six personnes sur une photo « officielle » de l’année.',
        'Fais voter la personnalité de l’année 2026 du groupe par au moins cinq personnes.'
      ]
    },
    culot: {
      1: [
        'Demande à {cible} son prénom comme si tu l’avais oublié.',
        'Regarde fixement un point derrière {cible} jusqu’à ce que cette personne se retourne.',
        'Ris beaucoup trop fort à une phrase banale de {cible}.',
        'Termine trois phrases de {cible}.',
        'Fais à {cible} un clin d’œil sans explication.',
        'Chuchote une banalité à {cible} comme si c’était un secret d’État.',
        'Salue quelqu’un comme si vous ne vous étiez pas vus depuis dix ans.'
      ],
      2: [
        'Demande un autographe à {cible}, sur ce que tu veux.',
        'Fais une déclaration d’amitié enflammée à {cible}.',
        'Fais le garde du corps de {cible} pendant 2 minutes.',
        'Commente en direct ce que fait {cible}, façon match de foot, pendant 20 secondes.',
        'Demande pardon à {cible} pour quelque chose qui n’a jamais eu lieu.',
        'Porte un toast à {cible} devant au moins trois personnes.',
        'Traverse la pièce au ralenti.',
        'Mange ou bois quelque chose en le commentant comme un grand critique.',
        'Tiens une fausse conversation téléphonique assez bizarre pour que quelqu’un te pose une question.'
      ],
      3: [
        'Chante une sérénade à {cible}.',
        'Fais faire une déclaration d’amour à {cible}… pour un objet de la pièce.',
        'Joue avec {cible} une scène de film connue.',
        'Convaincs {cible} de t’appeler « Majesté » au moins une fois.',
        'Interviewe {cible} avec un faux micro sur sa « brillante carrière ».',
        'Mets un genou à terre devant {cible} pour poser une question complètement banale.',
        'Fais une annonce générale debout sur une marche ou au milieu de la pièce, pour ne rien dire.',
        'Lance une danse au milieu de la pièce et fais-toi rejoindre par deux personnes.',
        'Fais applaudir ton entrée dans une pièce.'
      ]
    }
  };
  // « Fais dire le mot « … » à {cible} » : un mot par mission, du plus courant au plus improbable
  root.MS_MOTS = {
    1: ['vacances', 'fatigue', 'fromage', 'travail', 'musique', 'photo', 'voiture', 'pizza', 'famille', 'froid', 'chocolat', 'téléphone', 'café', 'dimanche', 'cuisine', 'plage', 'dormir', 'cadeau', 'train', 'chat'],
    2: ['parapluie', 'dentiste', 'camping', 'licorne', 'girafe', 'moustache', 'trottinette', 'aspirateur', 'Belgique', 'pyjama', 'raclette', 'karaoké', 'pharmacie', 'jardinage', 'fantôme', 'Noël', 'tatouage', 'canapé', 'imprimante', 'piscine', 'moustique', 'pirate', 'horoscope', 'chaussette'],
    3: ['ornithorynque', 'aubergine', 'photosynthèse', 'trampoline', 'dromadaire', 'Napoléon', 'clarinette', 'tournevis', 'Jurassique', 'sous-marin', 'choucroute', 'stéthoscope', 'parchemin', 'kangourou', 'catapulte', 'mayonnaise', 'pétanque', 'hippopotame', 'boomerang', 'périscope', 'mammouth', 'brouette', 'igloo', 'accordéon']
  };
})(typeof window !== 'undefined' ? window : globalThis);
