/* Gauche ou Droite ? — les thèmes, un par ligne, rangés par famille.
   Que des sujets du quotidien : le but est de rire de nos clichés, pas de viser qui que ce soit. */
(function (root) {
  const T = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);
  root.GD_THEMES = {
    clivant: T(`
La chasse
La corrida
Le nucléaire
Les éoliennes
Les radars automatiques
La limitation à 30 km/h en ville
Les pistes cyclables partout
Les trottinettes en libre-service
La voiture en centre-ville
Le permis de conduire à 17 ans
Les SUV en ville
Les jets privés
La semaine de quatre jours
La retraite à 60 ans
Travailler le dimanche
Les 35 heures
Le RTT
Le smic
Les grandes surfaces ouvertes le dimanche
L’uniforme à l’école
Les devoirs à la maison
Les notes à l’école
Le redoublement
L’école privée
Le service militaire
Le service civique obligatoire
Le vote obligatoire
Le vote à 16 ans
Le tirage au sort des députés
Les impôts sur l’héritage
L’impôt sur la fortune
Les niches fiscales
Les startups
Les auto-entrepreneurs
Les syndicats
Les grèves
Les manifs du samedi
Les fonctionnaires
Les patrons
Les actionnaires
La Bourse
Le CAC 40
Les banques
Les stock-options
Le livret A
Être propriétaire
Être locataire
Les HLM
Les résidences secondaires
Airbnb
La vidéosurveillance
La police municipale armée
Les caméras piétons
Le bracelet électronique
Les gendarmes
Les pompiers
Les militaires
Le défilé du 14 juillet
La Marseillaise
Le drapeau sur le balcon
La monarchie
Le château de Versailles
Les châteaux de la Loire
Les traditions
Le progrès
La mondialisation
Le made in France
Le circuit court
Les AMAP
L’agriculture bio
Les pesticides
Les OGM
Les végans
La viande rouge tous les jours
Le foie gras à Noël
Les zoos
Les cirques avec animaux
Les animaux de compagnie au restaurant
La légalisation du cannabis
L’alcool à 16 ans
Le paquet de cigarettes à 15 €
La cigarette électronique
Le Dry January
La loi anti-fessée
Les crèches publiques
Les allocations familiales
Le congé paternité long
Le mariage
Le PACS
Le divorce
La famille nombreuse
Les enfants rois
L’éducation stricte
Les colonies de vacances
Le scoutisme
La galanterie
L’écriture inclusive au bureau
Le politiquement correct
Les humoristes qui « osent tout dire »
Le service public
La SNCF
La Poste
La Sécurité sociale
Les mutuelles privées
Les cliniques privées
Les médecins en secteur 2
La télévision publique
La redevance télé
Les chaînes d’info en continu
Les réseaux sociaux
L’influenceur millionnaire
Les jeux d’argent en ligne
Le Loto du patrimoine
Les grandes écoles
L’université gratuite
Le bac
Parcoursup
L’apprentissage
Le télétravail obligatoire
Les open spaces
Les bureaux en flex office
Le costume au travail
La retraite par capitalisation
Les entrepreneurs
Les héritiers
Le luxe
Les marques de luxe
Les soldes
Le Black Friday
La fast fashion
La seconde main
La sobriété énergétique
Le chauffage à 19 °C
L’avion
Le TGV
Les autoroutes privatisées
Les péages urbains
Les zones à faibles émissions
Le tout-électrique
Les centrales à charbon
L’Europe
L’euro
Le franc
La Corse
Paris
La province
Les néoruraux
Les Parisiens en vacances
Les touristes
Les cités balnéaires bétonnées
Les golfs
Les stations de ski
La neige artificielle
Les piscines privées
L’arrosage du gazon en été
Les feux d’artifice
Les fêtes de village
La fête de la musique
Les festivals géants
Les stades de foot
Le PSG
Le football féminin
Le rugby à XIII
Le salaire des footballeurs
Les JO dans sa ville
`),
    bouffe: T(`
La raclette
Le quinoa
Le barbecue
Le tofu
Le steak tartare
Les tapas
Le foie gras
Les lentilles
Le kebab
Le saumon fumé
Le brunch du dimanche
Le pâté en croûte
Le houmous
La blanquette de veau
Le fromage qui pue
Le pain sans gluten
La baguette tradition
Le caviar
Les nuggets
Le couscous
La pizza ananas
Le cassoulet
Les sushis
Le gratin dauphinois
Le lait d’avoine
Le jambon-beurre
Le poke bowl
La choucroute
Les huîtres
Les pâtes au beurre
Le smoothie détox
La tête de veau
Les chips au vinaigre
Le croque-monsieur
La salade de quinoa-avocat
Les escargots
Le Nutella
La pâte à tartiner bio sans huile de palme
Le saucisson
Le chou kale
Le menu enfant à 40 ans
Le dessert avant le plat
Le pain au chocolat
La chocolatine
Le café filtre
Le café en capsule
Le thé matcha
Le pastis
Le champagne
Le vin nature
La bière artisanale
Le rosé piscine
Le whisky-coca
Le kir
Le Spritz
Le jus d’orange pressé
Le Coca light
L’eau gazeuse
La soupe de grand-mère
Le plat préparé au micro-ondes
Le restaurant étoilé
Le fast-food à 2 h du matin
La cantine
Le pique-nique
Le buffet à volonté
Le marché du dimanche matin
Les courses au drive
Le potager sur le balcon
La fondue savoyarde
Le gâteau au yaourt
Le hachis parmentier
La moutarde forte
La mayonnaise maison
Le ketchup sur les pâtes
Le petit-déjeuner salé
Les céréales le soir
La boulangerie bio
Les frites belges
Le plateau de fruits de mer
Le flan pâtissier
Le crumble
Le Paris-Brest
Les bonbons Haribo
La tarte tatin
Le chocolat noir 85 %
Le chocolat au lait
Le chocolat blanc
`),
    quotidien: T(`
Les chaussettes dans les sandales
Le pyjama tout le dimanche
Faire son lit le matin
Le réveil à 6 h
Appuyer cinq fois sur snooze
La douche le soir
La douche le matin
Le bain moussant
La sieste
Se coucher avant 22 h
Le papier toilette en dessous
Le papier toilette au-dessus
Les chaussons chez les autres
Enlever ses chaussures en entrant
Le tri sélectif
Le compost
Repasser ses t-shirts
Plier ses chaussettes
Le lave-vaisselle bien rangé
La vaisselle à la main
Laisser tremper la poêle trois jours
Le canapé d’angle
Le parquet
La moquette
Le papier peint à fleurs
Les plantes vertes partout
La bougie parfumée
La déco scandinave
Le salon de jardin
La piscine hors-sol
Le nain de jardin
La tondeuse robot
Le barbecue électrique
La maison de campagne
L’appartement en centre-ville
Le pavillon de banlieue
La colocation
Le camping-car
Le vélo électrique
La trottinette
La voiture diesel
Le SUV
La Twingo
La voiture électrique
Les transports en commun
Arriver en avance
Arriver en retard
Le quart d’heure de politesse
Répondre au téléphone
Les messages vocaux
Le message vocal de 4 minutes
Les emojis
Les points de suspension…
Écrire « Bisous » à son patron
Le mail « Cordialement »
Le tutoiement
Le vouvoiement entre amis
Faire la bise
Serrer la main
Le câlin
Le télétravail
L’open space
La machine à café du bureau
Le pot de départ
La réunion qui aurait pu être un mail
Le PowerPoint
Le tableur Excel
Le post-it
L’agenda papier
La to-do list
Faire ses impôts en avance
Le compte épargne
Le crédit à la consommation
Le portefeuille en cuir
Le paiement sans contact
Payer en espèces
Partager l’addition au centime près
Inviter tout le monde au resto
Le cadeau fait main
Le chèque-cadeau
Les étrennes
Le calendrier de l’Avent
Le sapin en plastique
Le vrai sapin
Les guirlandes clignotantes
Le pull de Noël moche
`),
    loisirs: T(`
Le football
Le rugby
Le tennis
Le golf
L’équitation
La pétanque
Le ski
Le snowboard
Le surf
La voile
Le yoga
Le CrossFit
La salle de sport
Le footing du dimanche
Le marathon
Le vélo de route en Lycra
Le VTT
La randonnée
L’escalade
La natation
L’aquagym
Le Pilates
La boxe
Le judo
Le paddle
Le kayak
La pêche
La chasse aux champignons
Le jardinage
Le tricot
La poterie
La couture
Le bricolage
Le scrapbooking
Les puzzles de 3 000 pièces
Les mots fléchés
Le sudoku
Le Scrabble
Le Monopoly
Le Uno
La belote
Le poker
Le loto du village
Le tiercé
La loterie
Le karaoké
La boîte de nuit
Le bal du 14 juillet
La fête des voisins
Le festival de musique
L’opéra
Le théâtre
Le musée
Le cirque
Le zoo
Le parc d’attractions
L’escape game
Le bowling
Le laser game
Le camping sauvage
Le camping 4 étoiles avec toboggan
Le Club Med
La croisière
Le road trip
Les vacances à la montagne
Les vacances à la mer
Les vacances chez les beaux-parents
Le gîte à la campagne
Le week-end à Paris
L’auberge de jeunesse
L’hôtel cinq étoiles
Le sac à dos
La valise à roulettes
Le selfie devant la tour Eiffel
Le bronzage intégral
La crème solaire indice 50
`),
    culture: T(`
Le rap
Le rock
Le jazz
La musique classique
L’accordéon
La variété française
La techno
Le reggae
Le métal
La K-pop
Le slam
La chanson à texte
Le vinyle
La playlist Spotify
La radio dans la voiture
Chanter sous la douche
Les comédies musicales
Le cinéma d’auteur
Les films de super-héros
Les comédies romantiques
Les films d’horreur
Les documentaires animaliers
La téléréalité
Le journal de 20 h
La météo
Les jeux télévisés
Les séries policières du dimanche soir
Le binge-watching
La VO sous-titrée
La VF
Lire le journal papier
Les romans de gare
Les livres de développement personnel
La poésie
La bande dessinée
Le podcast
Le stand-up
L’humour noir
Les blagues de papa
Les jeux de mots
La moustache
La barbe de trois jours
Le chignon
Les dreadlocks
La coupe mulet
Le tatouage
Le piercing
Le costume-cravate
Le jogging en ville
Le jean troué
Le pantalon à pinces
La doudoune sans manches
Le béret
La casquette à l’envers
Les Crocs
Les mocassins à glands
Les baskets blanches
Les talons hauts
Le gilet en laine
Le polo col relevé
La chemise hawaïenne
Le sac banane
Le parfum qui se sent à dix mètres
Le vernis à ongles
Les lunettes de soleil à l’intérieur
Le dictionnaire
L’écriture inclusive
Les anglicismes
Le verlan
Les fautes d’orthographe
Les citations inspirantes sur les réseaux
`),
    geek: T(`
Les jeux vidéo
La Nintendo Switch
La PlayStation
La Xbox
Le PC gamer avec des LED
Les jeux de rôle sur table
Donjons et Dragons
Les mangas
Les animés en VOSTFR
Le cosplay
Les Pokémon
Pikachu
Le Pokémon de type Feu
Le Pokémon de type Eau
Mario
Luigi
Zelda
Sonic
Minecraft
Fortnite
Tetris
Pac-Man
Les jeux de stratégie
Les jeux de course
Les jeux mobiles
Les MMO
L’e-sport
Le speedrun
Star Wars
Le côté obscur de la Force
Les Jedi
Harry Potter
Gryffondor
Serpentard
Poufsouffle
Serdaigle
Le Seigneur des Anneaux
Les Hobbits
Les elfes
Les orques
Les nains
Les dragons
Les vampires
Les zombies
Les licornes
Les robots
L’intelligence artificielle
Les super-héros
Les super-vilains
Batman
Superman
Les Avengers
Les X-Men
Les Schtroumpfs
Tintin
Astérix
Goku
Les Saiyans
Naruto
One Piece
Les Chevaliers du Zodiaque
Les Transformers
Les Lego
Les figurines Funko Pop
L’iPhone
Android
Linux
Windows
Mac
La souris sans fil
Le clavier mécanique
Le mode sombre
Les onglets ouverts par dizaines
La crypto
La réalité virtuelle
Les montres connectées
Les assistants vocaux
Les drones
`),
    nature: T(`
Les chats
Les chiens
Les chihuahuas
Les bergers allemands
Les poissons rouges
Les hamsters
Les lapins nains
Les perroquets
Les poules dans le jardin
Les chevaux
Les ânes
Les vaches
Les cochons
Les moutons
Les loups
Les ours
Les renards
Les hérissons
Les écureuils
Les pigeons
Les mouettes
Les moustiques
Les araignées
Les escargots dans le jardin
Les dauphins
Les requins
Les pingouins
Les pandas
Les girafes
Les lions
Les singes
Les licornes en peluche
Le soleil
La pluie
La neige
L’orage
Le printemps
L’été
L’automne
L’hiver
La montagne
La mer
La forêt
La campagne
Le désert
Les tulipes
Les roses
Les cactus
Les bonsaïs
Le gazon anglais
Les pissenlits
Le coucher de soleil
Le lever de soleil
La pleine lune
Les étoiles filantes
Les arcs-en-ciel
`),
    situations: T(`
Mettre de l’eau dans le pastis
Couper le fromage dans le mauvais sens
Mettre les coudes sur la table
Saucer son assiette
Manger avec les doigts
Finir les restes des autres
Demander une doggy bag
Mettre du sucre dans son café
Tremper sa tartine dans le café
Faire la queue sans râler
Doubler dans la file
Klaxonner
Rouler à 80 km/h pile
Se garer en créneau du premier coup
Faire du covoiturage
Prendre l’avion pour un week-end
Les ronds-points
Les péages
Les aires d’autoroute
Le GPS qui recalcule
Le régime avant l’été
Reprendre du dessert
Aller courir le 1er janvier
Les bonnes résolutions
Fêter son anniversaire en grand
Oublier un anniversaire
Les surprises
Les fêtes déguisées
Danser sur les tables
Chanter faux avec conviction
Applaudir quand l’avion atterrit
Parler à ses plantes
Parler à son chat
Prendre son petit-déjeuner au lit
Lire le dernier chapitre en premier
Regarder la fin d’un film en avance
Spoiler
Rire à ses propres blagues
Mentir sur son âge
Se plaindre de la météo
Commenter le prix de l’essence
Donner son avis sans qu’on le demande
Arriver les mains vides
Ramener une bouteille
Partir sans dire au revoir
Les longs au revoir sur le pas de la porte
Dire « on se fait une bouffe » sans jamais le faire
Faire la vaisselle chez ses hôtes
Retourner le matelas
Ranger ses épices par ordre alphabétique
Les chaussettes dépareillées
Laisser la lumière allumée
Couper l’eau en se brossant les dents
Ouvrir les fenêtres en hiver
Mettre le chauffage à 23 °C
Dormir avec la fenêtre ouverte
Dormir avec une peluche
Ronfler
Voler la couette
`)
  };
  root.GD_FAMILLES = { tout: ['Tout mélangé', '🎲'], clivant: ['Ça clive !', '⚡'], bouffe: ['À table', '🍽️'], quotidien: ['La vie de tous les jours', '🏠'], situations: ['Petites manies', '🙃'], loisirs: ['Loisirs et vacances', '⛱️'], culture: ['Musique, écrans et look', '🎬'], geek: ['Geek', '🎮'], nature: ['Bêtes et nature', '🐾'] };
})(typeof window !== 'undefined' ? window : globalThis);
