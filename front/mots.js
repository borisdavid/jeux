/* Sur le Front ! — les épreuves (thèmes + façon de faire deviner), les mots et les contraintes.
   Une ligne = un mot. « voix: false » : on fait deviner sans parler (les contraintes de voix ne sont pas tirées). */
(function (root) {
  const L = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);
  const THEMES = {
    stars: { nom: 'Célébrités', ico: '🌟', regle: 'Décris', voix: true,
      d: 'Décris la personne avec des mots : ce qu’elle fait, d’où elle vient… sans dire son nom ni un bout de son nom.',
      mots: L(`
Zinédine Zidane
Kylian Mbappé
Omar Sy
Céline Dion
Johnny Hallyday
Aya Nakamura
Stromae
Beyoncé
Michael Jackson
Elvis Presley
Madonna
Rihanna
Taylor Swift
Lady Gaga
Barack Obama
Napoléon
Jeanne d’Arc
Louis XIV
Charles de Gaulle
Marie Curie
Albert Einstein
Léonard de Vinci
Pablo Picasso
Victor Hugo
Molière
Coco Chanel
Brad Pitt
Leonardo DiCaprio
Marilyn Monroe
Charlie Chaplin
Louis de Funès
Jean Dujardin
Marion Cotillard
Gérard Depardieu
Jean Reno
Teddy Riner
Antoine Dupont
Tony Parker
Usain Bolt
Roger Federer
Rafael Nadal
Serena Williams
Lionel Messi
Cristiano Ronaldo
Thomas Pesquet
Neil Armstrong
Steve Jobs
Elon Musk
Mark Zuckerberg
Bill Gates
Squeezie
Cyprien
Mylène Farmer
Edith Piaf
Serge Gainsbourg
Jul
Angèle
Orelsan
Vianney
Indila
Zaz
Florent Pagny
Jean-Jacques Goldman
Christophe Maé
Kev Adams
Gad Elmaleh
Jamel Debbouze
Florence Foresti
Shakira
Ed Sheeran
Freddie Mercury
Bob Marley
La reine Élisabeth II
Le pape
Cléopâtre
Jules César
Mozart
Tom Cruise
Harrison Ford
Arnold Schwarzenegger
Jackie Chan
Bruce Lee
Thomas Edison
Christophe Colomb
Martin Luther King
Gandhi
Nelson Mandela
Frida Kahlo
Vincent van Gogh
Tintin
`) },
    tubes: { nom: 'Chansons', ico: '🎵', regle: 'Fredonne', voix: true,
      d: 'Fredonne ou siffle l’air de la chanson (« na-na-na »), sans chanter une seule parole.',
      mots: L(`
Joyeux anniversaire
La Marseillaise
Frère Jacques
Au clair de la lune
Petit papa Noël
Vive le vent
Il était un petit navire
Une souris verte
Alouette, gentille alouette
Le lion est mort ce soir
Les Champs-Élysées
La vie en rose
Non, je ne regrette rien
Alexandrie Alexandra
Les lacs du Connemara
Femme like you
Djadja
Alors on danse
Papaoutai
Tous les mêmes
Dernière danse
Je veux
Balance ton quoi
Bella ciao
Macarena
La Bamba
Despacito
Gangnam Style
Happy
Billie Jean
Thriller
Bohemian Rhapsody
We Will Rock You
We Are the Champions
Smells Like Teen Spirit
Seven Nation Army
Another One Bites the Dust
Hey Jude
Yellow Submarine
Let It Be
Imagine
Stayin’ Alive
YMCA
I Will Survive
Dancing Queen
Mamma Mia
Africa
Eye of the Tiger
Final Countdown
Livin’ on a Prayer
Wannabe
Baby One More Time
Umbrella
Shape of You
Bad Romance
Rolling in the Deep
Get Lucky
Libérée, délivrée
Hakuna Matata
Ce rêve bleu
Il en faut peu pour être heureux
Le générique de Star Wars
La musique des Dents de la mer
Mission impossible
La Panthère rose
Pirates des Caraïbes
Harry Potter (le thème)
Le Parrain (le thème)
La lettre à Élise
La Petite Musique de nuit
Les Quatre Saisons
Le Boléro de Ravel
L’Hymne à la joie
Le Lac des cygnes
La marche nuptiale
Jingle Bells
Tetris (la musique)
Super Mario (la musique)
Pokémon (le générique)
Goldorak (le générique)
Les Simpson (le générique)
Le Bon, la Brute et le Truand
Titanic (My Heart Will Go On)
La Danse des canards
Les Démons de minuit
Born to Be Alive
Ça plane pour moi
Sous le soleil exactement
`) },
    films: { nom: 'Films & séries', ico: '🎬', regle: 'Mime', voix: false,
      d: 'Mime, sans un mot ni un bruit. Montrer le nombre de mots avec les doigts, c’est permis.',
      mots: L(`
Titanic
Le Roi lion
La Reine des neiges
Harry Potter
Star Wars
Le Seigneur des anneaux
Jurassic Park
Les Dents de la mer
E.T.
Retour vers le futur
Indiana Jones
Pirates des Caraïbes
Spider-Man
Batman
Superman
Avatar
Matrix
Rocky
Terminator
Ghostbusters
Shrek
Toy Story
Le Monde de Nemo
Ratatouille
Là-haut
Cars
Les Indestructibles
Astérix et Obélix
Les Visiteurs
Bienvenue chez les Ch’tis
Intouchables
Le Dîner de cons
La Grande Vadrouille
Le Fabuleux Destin d’Amélie Poulain
Taxi
Les Bronzés
OSS 117
Kaamelott
Friends
Game of Thrones
Stranger Things
La Casa de Papel
Squid Game
Lupin
Plus belle la vie
Les Simpson
Bob l’éponge
Peppa Pig
Pokémon
Dragon Ball
Les Schtroumpfs
Scooby-Doo
Mission impossible
James Bond
Fast and Furious
Top Gun
King Kong
Godzilla
Le Petit Prince
Mary Poppins
Blanche-Neige
Cendrillon
La Belle et la Bête
Aladdin
Mulan
Peter Pan
Pinocchio
Le Livre de la jungle
Les 101 Dalmatiens
Dumbo
Bambi
Hercule
Tarzan
Le Bossu de Notre-Dame
Grease
Dirty Dancing
Pulp Fiction
Le Parrain
Kill Bill
Karaté Kid
Rambo
Gladiator
Le Loup de Wall Street
Mamma Mia
Moi, moche et méchant
L’Âge de glace
Kung Fu Panda
`) },
    betes: { nom: 'Animaux', ico: '🐾', regle: 'Bruitages', voix: true,
      d: 'Uniquement des bruits et des gestes : cris, sons, grognements… mais pas un seul vrai mot.',
      mots: L(`
Chat
Chien
Vache
Cochon
Mouton
Chèvre
Cheval
Âne
Poule
Coq
Canard
Oie
Dindon
Lapin
Souris
Hamster
Perroquet
Hibou
Corbeau
Pigeon
Aigle
Pingouin
Flamant rose
Paon
Lion
Tigre
Éléphant
Girafe
Zèbre
Hippopotame
Rhinocéros
Crocodile
Serpent
Grenouille
Tortue
Singe
Gorille
Kangourou
Koala
Panda
Ours
Loup
Renard
Sanglier
Cerf
Écureuil
Hérisson
Chauve-souris
Dauphin
Baleine
Requin
Phoque
Pieuvre
Crabe
Méduse
Abeille
Moustique
Mouche
Coccinelle
Papillon
Escargot
Araignée
Fourmi
Chameau
Lama
Paresseux
Castor
Taupe
Dinosaure
Dragon
Licorne
Morse
Mouette
Cigale
Criquet
Taureau
Poussin
Raton laveur
Suricate
Hyène
`) },
    objets: { nom: 'Objets', ico: '🧺', regle: 'Un mot', voix: true,
      d: 'Un seul mot par indice. On attend la réponse avant d’en donner un autre. Pas de gestes.',
      mots: L(`
Parapluie
Brosse à dents
Fourchette
Casserole
Grille-pain
Aspirateur
Machine à laver
Réfrigérateur
Micro-ondes
Télécommande
Ordinateur
Téléphone
Lunettes
Montre
Bougie
Lampe de poche
Clé
Cadenas
Ciseaux
Agrafeuse
Stylo
Gomme
Règle
Cartable
Valise
Sac à dos
Oreiller
Couverture
Réveil
Miroir
Peigne
Sèche-cheveux
Rasoir
Savon
Serviette
Baignoire
Escabeau
Marteau
Tournevis
Perceuse
Scie
Échelle
Arrosoir
Tondeuse
Brouette
Vélo
Trottinette
Skateboard
Ballon
Raquette
Dé
Puzzle
Peluche
Poupée
Cerf-volant
Bouteille
Tire-bouchon
Ouvre-boîte
Passoire
Râpe
Poêle
Cafetière
Théière
Tasse
Paille
Assiette
Nappe
Chaise
Canapé
Hamac
Parasol
Tente
Boussole
Jumelles
Appareil photo
Casque
Micro
Guitare
Piano
Tambour
Trompette
Sifflet
Masque
Chapeau
Écharpe
Gants
Bottes
Ceinture
Cravate
Bague
Collier
`) },
    metiers: { nom: 'Métiers', ico: '🧰', regle: 'Mime', voix: false,
      d: 'Mime le métier, sans un mot ni un bruit.',
      mots: L(`
Boulanger
Pompier
Policier
Médecin
Dentiste
Infirmier
Chirurgien
Vétérinaire
Pharmacien
Coiffeur
Cuisinier
Serveur
Facteur
Plombier
Électricien
Maçon
Peintre en bâtiment
Menuisier
Jardinier
Agriculteur
Pêcheur
Boucher
Fromager
Caissier
Chauffeur de taxi
Pilote d’avion
Hôtesse de l’air
Astronaute
Capitaine de bateau
Pirate
Chevalier
Magicien
Clown
Jongleur
Dompteur
Acrobate
Danseuse étoile
Chanteur d’opéra
Chef d’orchestre
Batteur
DJ
Photographe
Journaliste
Présentateur météo
Professeur
Bibliothécaire
Juge
Avocat
Détective
Espion
Garde du corps
Militaire
Arbitre
Footballeur
Boxeur
Nageur
Maître-nageur
Moniteur de ski
Prof de yoga
Mannequin
Styliste
Couturier
Peintre
Sculpteur
Mineur
Bûcheron
Laveur de vitres
Éboueur
Déménageur
Livreur
Mécanicien
Garagiste
Plongeur
Apiculteur
Berger
Cow-boy
Archéologue
Scientifique
Informaticien
Influenceur
Secrétaire
Réceptionniste
Barman
Sommelier
Ramoneur
Cascadeur
Mime
`) },
    marques: { nom: 'Marques', ico: '🏷️', regle: 'Trois mots', voix: true,
      d: 'Trois mots en tout pour faire deviner, pas un de plus. Ensuite, seulement des gestes.',
      mots: L(`
Coca-Cola
Nutella
McDonald’s
Burger King
KFC
Starbucks
Nike
Adidas
Puma
Lacoste
Chanel
Louis Vuitton
Hermès
Dior
Zara
H&M
Ikea
Leroy Merlin
Décathlon
Carrefour
Leclerc
Lidl
Amazon
Apple
Samsung
Google
Facebook
Instagram
TikTok
Snapchat
WhatsApp
YouTube
Netflix
Spotify
Disney
Lego
Playmobil
Barbie
Nintendo
PlayStation
Renault
Peugeot
Citroën
Tesla
Ferrari
Porsche
Mercedes
BMW
Volkswagen
Michelin
Air France
SNCF
La Poste
Uber
Airbnb
Orangina
Perrier
Evian
Red Bull
Haribo
Kinder
Danone
Ricard
Heineken
Président
Bonne Maman
Lu
Petit Bateau
Converse
Ray-Ban
Rolex
L’Oréal
Nivea
Colgate
Tupperware
Post-it
Bic
Kleenex
Scotch
Velcro
Thermomix
Dyson
`) },
    sports: { nom: 'Sports & loisirs', ico: '⚽', regle: 'Mime', voix: false,
      d: 'Mime le sport ou l’activité, sans un mot ni un bruit.',
      mots: L(`
Football
Rugby
Tennis
Ping-pong
Badminton
Basket
Handball
Volley
Golf
Boxe
Judo
Karaté
Escrime
Lutte
Sumo
Natation
Plongée
Water-polo
Surf
Planche à voile
Kitesurf
Aviron
Canoë
Voile
Ski
Snowboard
Patinage artistique
Hockey sur glace
Curling
Luge
Saut à ski
Cyclisme
VTT
Course à pied
Marathon
Saut en hauteur
Saut à la perche
Lancer de javelot
Lancer du poids
Haies
Gymnastique
Trampoline
Danse classique
Hip-hop
Zumba
Yoga
Musculation
Escalade
Parachute
Parapente
Saut à l’élastique
Équitation
Rodéo
Bowling
Billard
Fléchettes
Pétanque
Tir à l’arc
Pêche
Chasse au trésor
Jardinage
Tricot
Poterie
Cuisine
Karaoké
Échecs
Cache-cache
Marelle
Corde à sauter
Bataille de polochons
Bataille de boules de neige
Bonhomme de neige
Château de sable
Roller
Skateboard
Trottinette
Cerf-volant
Pique-nique
Camping
Randonnée
Méditation
Jonglage
Paddle
Baseball
Formule 1
Rallye
`) },
    lieux: { nom: 'Pays & villes', ico: '🌍', regle: 'Décris', voix: true,
      d: 'Décris le lieu avec des mots, sans le nommer ni citer ses habitants (« les Italiens » est interdit pour l’Italie).',
      mots: L(`
France
Italie
Espagne
Portugal
Allemagne
Belgique
Suisse
Angleterre
Irlande
Écosse
Pays-Bas
Grèce
Suède
Norvège
Islande
Russie
Turquie
Égypte
Maroc
Algérie
Tunisie
Sénégal
Afrique du Sud
Kenya
Madagascar
Chine
Japon
Corée
Inde
Thaïlande
Australie
Nouvelle-Zélande
Canada
États-Unis
Mexique
Brésil
Argentine
Pérou
Chili
Cuba
Paris
Marseille
Lyon
Bordeaux
Toulouse
Lille
Nice
Strasbourg
Nantes
Montpellier
Brest
Ajaccio
Londres
Rome
Venise
Barcelone
Madrid
Berlin
Amsterdam
Bruxelles
Genève
Moscou
New York
Los Angeles
Las Vegas
Hollywood
Miami
Rio de Janeiro
Tokyo
Pékin
Hong Kong
Dubaï
Jérusalem
Le Caire
Sydney
Le pôle Nord
Le Sahara
L’Amazonie
Le Mont Blanc
La Corse
La Bretagne
La Normandie
La Martinique
La Réunion
Tahiti
Hawaï
Disneyland
`) },
    plats: { nom: 'À table !', ico: '🍝', regle: 'Dans les airs', voix: false,
      d: 'Dessine dans les airs avec ton doigt, sans parler. Hocher la tête pour oui ou non, c’est permis.',
      mots: L(`
Pizza
Hamburger
Frites
Hot-dog
Sushi
Croissant
Baguette
Pain au chocolat
Crêpe
Gaufre
Gâteau d’anniversaire
Tarte aux pommes
Éclair au chocolat
Macaron
Glace
Sucette
Barbe à papa
Pop-corn
Bonbon
Chocolat
Banane
Pomme
Poire
Cerise
Fraise
Raisin
Ananas
Pastèque
Citron
Orange
Noix de coco
Carotte
Tomate
Champignon
Brocoli
Poireau
Maïs
Petits pois
Aubergine
Avocat
Œuf au plat
Omelette
Spaghetti
Lasagnes
Raclette
Fondue
Tartiflette
Choucroute
Couscous
Paella
Taco
Kebab
Croque-monsieur
Quiche
Soupe
Salade
Steak
Poulet rôti
Saucisson
Jambon
Fromage
Camembert
Poisson pané
Moules-frites
Huître
Crevette
Homard
Brochette
Sandwich
Tartine
Bretzel
Donut
Muffin
Cookie
Bûche de Noël
Galette des rois
Biberon
Café
Thé
Jus d’orange
Champagne
Milk-shake
Cocktail
Bol de céréales
Yaourt
Miel
Confiture
`) },
    heros: { nom: 'Personnages', ico: '🦸', regle: 'Imite', voix: true,
      d: 'Imite le personnage : sa voix, sa démarche, ses manies, ses répliques. Son nom est interdit.',
      mots: L(`
Mickey
Donald
Dingo
Picsou
Winnie l’ourson
Tigrou
Bugs Bunny
Titi
Grosminet
Scooby-Doo
Bob l’éponge
Homer Simpson
Bart Simpson
Pikachu
Sangoku
Naruto
Luffy
Super Mario
Luigi
Sonic
Pac-Man
Link
Lara Croft
Astérix
Obélix
Tintin
Milou
Le capitaine Haddock
Lucky Luke
Gaston Lagaffe
Spirou
Le Petit Nicolas
Babar
Barbapapa
Oui-Oui
T’choupi
Peppa Pig
Le Père Noël
La petite souris
Le Petit Chaperon rouge
Le grand méchant loup
Les trois petits cochons
Blanche-Neige
Cendrillon
Raiponce
Elsa
Olaf
Simba
Nemo
Dory
Buzz l’Éclair
Woody
Shrek
L’Âne
Le Chat Potté
Gollum
Gandalf
Dark Vador
Yoda
Chewbacca
Harry Potter
Hermione
Voldemort
Dumbledore
Sherlock Holmes
James Bond
Indiana Jones
Zorro
Robin des Bois
Dracula
Frankenstein
Le Joker
Batman
Spider-Man
Hulk
Iron Man
Wonder Woman
Superman
Thor
Captain Jack Sparrow
Le Grinch
Mr Bean
Les Minions
Gru
Kirikou
Pinocchio
Peter Pan
Le capitaine Crochet
La fée Clochette
`) },
    expr: { nom: 'Expressions', ico: '💬', regle: 'Mime', voix: false,
      d: 'Mime l’expression, mot à mot ou au sens figuré, sans un mot ni un bruit.',
      mots: L(`
Avoir un poil dans la main
Poser un lapin
Tomber dans les pommes
Avoir le cœur sur la main
Coûter les yeux de la tête
Mettre les pieds dans le plat
Casser les pieds
Avoir la tête dans les nuages
Avoir un chat dans la gorge
Donner sa langue au chat
Être une poule mouillée
Avoir la chair de poule
Quand les poules auront des dents
Il pleut des cordes
Faire la grasse matinée
Raconter des salades
Rouler dans la farine
Tirer les vers du nez
Prendre ses jambes à son cou
Mettre la main à la pâte
Avoir les yeux plus gros que le ventre
Être dans la lune
Se lever du pied gauche
Couper les cheveux en quatre
Chercher une aiguille dans une botte de foin
Avoir la main verte
Avoir le bras long
Faire la tête
Se creuser la tête
Avoir la grosse tête
Garder la tête froide
Être muet comme une carpe
Être myope comme une taupe
Dormir comme un loir
Malin comme un singe
Fort comme un Turc
Rire jaune
Voir la vie en rose
Être vert de rage
Broyer du noir
Être sur son trente-et-un
Faire d’une pierre deux coups
Il y a anguille sous roche
Avoir le coup de foudre
Être aux anges
Tomber des nues
Avoir des fourmis dans les jambes
Se serrer la ceinture
Casser sa tirelire
Jeter l’argent par les fenêtres
Mettre de l’eau dans son vin
Boire comme un trou
Manger comme un ogre
Avoir un appétit d’oiseau
Faire la sourde oreille
Mettre sa main au feu
Jouer avec le feu
Avoir le feu aux fesses
Se faire passer un savon
Passer du coq à l’âne
Être au bout du rouleau
Tenir la chandelle
Faire le pont
Prendre la mouche
Avoir une araignée au plafond
Monter sur ses grands chevaux
Rire comme une baleine
Pleurer comme une madeleine
Être têtu comme une mule
Avoir du pain sur la planche
Ne pas être dans son assiette
Mettre la charrue avant les bœufs
Tourner autour du pot
En faire tout un fromage
C’est la fin des haricots
Ce n’est pas la mer à boire
Être à l’ouest
Tirer la couverture à soi
Faire chou blanc
Avoir la pêche
Avoir la banane
Raconter des bobards
Péter un câble
Être sur les nerfs
Lever le coude
Avoir les dents qui rayent le parquet
`) }
  };
  // les contraintes, tirées pour chaque équipe à chaque épreuve (« c » : corps, « v » : voix, seulement si l'épreuve se fait en parlant)
  const GAGES = [
    { k: 'c', x: 'Debout sur un pied, du début à la fin.' },
    { k: 'c', x: 'Accroupis pendant toute la manche.' },
    { k: 'c', x: 'Une seule main autorisée, l’autre dans la poche.' },
    { k: 'c', x: 'Les pieds collés au sol : interdit de bouger les pieds.' },
    { k: 'c', x: 'Tout au ralenti, comme dans un film d’action.' },
    { k: 'c', x: 'En dansant sans arrêt.' },
    { k: 'c', x: 'Les yeux fermés pour ceux qui font deviner.' },
    { k: 'c', x: 'Un seul joueur fait deviner : l’équipe adverse le choisit.' },
    { k: 'c', x: 'Chacun son tour : un indice ou un geste chacun, dans l’ordre du tour de table.' },
    { k: 'c', x: 'Dos au joueur qui devine.' },
    { k: 'c', x: 'Assis par terre.' },
    { k: 'c', x: 'Le joueur qui devine a les yeux fermés… sauf quand on lui tape sur l’épaule.' },
    { k: 'c', x: 'Comme un robot : gestes saccadés obligatoires.' },
    { k: 'c', x: 'Avec une grimace qui ne doit jamais disparaître.' },
    { k: 'c', x: 'Interdit de lever les bras plus haut que les épaules.' },
    { k: 'c', x: 'Bonus : aucune contrainte cette fois, profitez-en !' },
    { k: 'v', x: 'En chuchotant.' },
    { k: 'v', x: 'Avec la voix la plus aiguë possible.' },
    { k: 'v', x: 'Avec la voix la plus grave possible.' },
    { k: 'v', x: 'En chantant tout, comme à l’opéra.' },
    { k: 'v', x: 'Comme un commentateur de match survolté.' },
    { k: 'v', x: 'Comme un présentateur du journal télévisé.' },
    { k: 'v', x: 'Avec un accent choisi par l’équipe adverse.' },
    { k: 'v', x: 'En se pinçant le nez.' },
    { k: 'v', x: 'En parlant au ralenti.' },
    { k: 'v', x: 'En parlant le plus vite possible.' },
    { k: 'v', x: 'Interdit de dire « il », « elle » et « c’est ».' },
    { k: 'v', x: 'Chaque phrase commence par « Mon capitaine ».' },
    { k: 'v', x: 'En vouvoyant tout le monde très poliment.' },
    { k: 'v', x: 'En chuchotant à l’oreille du joueur qui devine, à tour de rôle.' },
    { k: 'v', x: 'Comme un robot : voix monocorde obligatoire.' },
    { k: 'v', x: 'Comme si vous racontiez une histoire à un bébé.' }
  ];
  root.FRONT = { THEMES, GAGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.FRONT;
})(typeof window !== 'undefined' ? window : globalThis);
