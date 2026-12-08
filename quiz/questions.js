/* Ça Buzze ! — banque de questions.
   QCM : « Question|Bonne réponse|Mauvaise 1|Mauvaise 2|Mauvaise 3 » (l'ordre est mélangé en jeu).
   Estimations : « Question|nombre|unité » (le plus proche gagne).
   Identifiants : <clé de catégorie>.<rang> → n'ajouter des questions qu'à la fin d'une liste. */
(function (root) {
  const RAW = [
    { k: 'geo', nom: 'Géographie', e: '🌍', q: `
Quelle est la capitale de l’Australie ?|Canberra|Sydney|Melbourne|Perth
Quel est le plus long fleuve de France ?|La Loire|La Seine|Le Rhône|La Garonne
Quel pays a la plus grande superficie au monde ?|La Russie|Le Canada|La Chine|Les États-Unis
Quelle est la capitale du Canada ?|Ottawa|Toronto|Montréal|Vancouver
Dans quel pays se trouve le Machu Picchu ?|Le Pérou|La Bolivie|Le Chili|Le Mexique
Quel est le plus haut sommet des Alpes ?|Le mont Blanc|Le Cervin|Le mont Rose|La barre des Écrins
Quelle est la capitale de la Norvège ?|Oslo|Stockholm|Helsinki|Copenhague
Combien de départements compte la France métropolitaine ?|96|95|101|94
Quel est le plus grand désert chaud du monde ?|Le Sahara|Le Gobi|Le Kalahari|L’Atacama
Quelle ville est surnommée « la Ville rose » ?|Toulouse|Lyon|Marseille|Nantes
De quel pays Nairobi est-elle la capitale ?|Le Kenya|L’Éthiopie|La Tanzanie|L’Ouganda
Quel détroit sépare l’Espagne du Maroc ?|Le détroit de Gibraltar|Le Bosphore|Le détroit de Magellan|Le détroit d’Ormuz
Quelle est la capitale de la Turquie ?|Ankara|Istanbul|Izmir|Antalya
Sur quel continent se trouve le Mali ?|L’Afrique|L’Asie|L’Amérique du Sud|L’Océanie
Quel fleuve traverse Le Caire ?|Le Nil|Le Congo|Le Niger|L’Euphrate
Quelle mer borde Marseille ?|La Méditerranée|La mer du Nord|La mer Noire|La mer Baltique
Dans quelle région se trouve le Mont-Saint-Michel ?|La Normandie|La Bretagne|Les Pays de la Loire|Les Hauts-de-France
Quel est le plus grand océan du monde ?|Le Pacifique|L’Atlantique|L’océan Indien|L’Arctique
Quelle est la capitale de l’Argentine ?|Buenos Aires|Santiago|Montevideo|Lima
Quel est le plus petit pays du monde ?|Le Vatican|Monaco|Saint-Marin|Le Liechtenstein
Quelle chaîne de montagnes sépare la France de l’Espagne ?|Les Pyrénées|Les Alpes|Le Jura|Les Vosges
Quelle est la capitale de la Suisse ?|Berne|Genève|Zurich|Lausanne
Dans quel pays se trouve Marrakech ?|Le Maroc|L’Algérie|La Tunisie|L’Égypte
Quelle île est un département français de l’océan Indien ?|La Réunion|La Martinique|La Guadeloupe|La Corse
Quelle est la capitale du Portugal ?|Lisbonne|Porto|Madrid|Coimbra
Quel pays a la forme d’une botte ?|L’Italie|La Grèce|Le Portugal|La Croatie
Quelle ville est traversée par la Tamise ?|Londres|Dublin|Édimbourg|Manchester
Avec combien de pays la France métropolitaine partage-t-elle une frontière terrestre ?|8|6|7|9
Quel est le plus haut sommet du monde ?|L’Everest|Le K2|Le Kilimandjaro|L’Aconcagua
Quelle est la capitale de l’Islande ?|Reykjavik|Oslo|Nuuk|Tórshavn
Dans quel pays se trouve la ville de Cracovie ?|La Pologne|La Hongrie|La Tchéquie|La Slovaquie
Quel État américain est surnommé « le Golden State » ?|La Californie|Le Texas|La Floride|Le Nevada
Quel fleuve passe à Bordeaux ?|La Garonne|La Dordogne|La Loire|Le Lot
Quelle est la capitale de la Belgique ?|Bruxelles|Anvers|Liège|Bruges
Quel pays est surnommé « le pays du Soleil-Levant » ?|Le Japon|La Chine|La Corée du Sud|La Thaïlande
Quel est le plus grand pays d’Amérique du Sud ?|Le Brésil|L’Argentine|Le Pérou|La Colombie
Quelle est la capitale de l’Écosse ?|Édimbourg|Glasgow|Aberdeen|Inverness
Dans quel pays se trouve le Kilimandjaro ?|La Tanzanie|Le Kenya|L’Ouganda|L’Éthiopie
Quelle est la capitale de l’Égypte ?|Le Caire|Alexandrie|Louxor|Assouan
Quel canal relie la mer Méditerranée à la mer Rouge ?|Le canal de Suez|Le canal de Panama|Le canal de Corinthe|Le canal du Midi
` },
    { k: 'his', nom: 'Histoire', e: '🏰', q: `
En quelle année a eu lieu la prise de la Bastille ?|1789|1792|1776|1815
Qui fut le premier président de la Ve République ?|Charles de Gaulle|Georges Pompidou|René Coty|Vincent Auriol
En quelle année l’homme a-t-il marché sur la Lune pour la première fois ?|1969|1965|1972|1961
Quelle reine de France a été guillotinée en 1793 ?|Marie-Antoinette|Catherine de Médicis|Anne d’Autriche|Joséphine de Beauharnais
En quelle année est tombé le mur de Berlin ?|1989|1991|1985|1979
Quel empereur a fini sa vie en exil à Sainte-Hélène ?|Napoléon Ier|Napoléon III|Charlemagne|Louis XVIII
Quelle bataille de 1815 marque la défaite finale de Napoléon ?|Waterloo|Austerlitz|Iéna|Trafalgar
Quel roi était surnommé « le Roi-Soleil » ?|Louis XIV|Louis XVI|Henri IV|François Ier
En quelle année a commencé la Première Guerre mondiale ?|1914|1918|1912|1939
Quel jour a eu lieu le débarquement allié en Normandie ?|Le 6 juin 1944|Le 8 mai 1945|Le 14 juillet 1944|Le 11 novembre 1943
Quelle héroïne a été brûlée à Rouen en 1431 ?|Jeanne d’Arc|Aliénor d’Aquitaine|Blanche de Castille|Jeanne Hachette
Quelle civilisation a construit les pyramides de Gizeh ?|Les Égyptiens|Les Mayas|Les Romains|Les Perses
Quel navigateur a atteint l’Amérique en 1492 ?|Christophe Colomb|Vasco de Gama|Fernand de Magellan|Amerigo Vespucci
Quel mur les Romains ont-ils bâti dans le nord de l’Angleterre ?|Le mur d’Hadrien|Le mur d’Auguste|Le mur de César|Le mur de Néron
En quelle année les Françaises ont-elles obtenu le droit de vote ?|1944|1918|1936|1958
Qui a été le premier humain à voyager dans l’espace ?|Youri Gagarine|Neil Armstrong|John Glenn|Alexeï Leonov
Quel roi de France a été assassiné par Ravaillac en 1610 ?|Henri IV|Henri III|Louis XIII|François Ier
Quelle ville romaine a été ensevelie par le Vésuve en 79 ?|Pompéi|Rome|Naples|Carthage
Quel paquebot a coulé en 1912 lors de son voyage inaugural ?|Le Titanic|Le Lusitania|Le Britannic|Le Normandie
Quel chef gaulois a affronté César à Alésia ?|Vercingétorix|Ambiorix|Brennus|Dumnorix
En quelle année Charlemagne a-t-il été couronné empereur ?|800|732|987|1066
Quel président américain a fait abolir l’esclavage en 1865 ?|Abraham Lincoln|George Washington|Thomas Jefferson|Ulysses Grant
Quel traité a été signé en 1919 avec l’Allemagne après la Grande Guerre ?|Le traité de Versailles|Le traité de Rome|Le traité de Paris|Le traité de Vienne
Quel explorateur a lancé en 1519 la première expédition autour du monde ?|Fernand de Magellan|James Cook|Jacques Cartier|Marco Polo
Quel pharaon a été découvert dans un tombeau presque intact en 1922 ?|Toutânkhamon|Ramsès II|Khéops|Akhenaton
En quelle année la peine de mort a-t-elle été abolie en France ?|1981|1975|1968|1992
Qui a lancé l’appel du 18 juin 1940 ?|Charles de Gaulle|Jean Moulin|Philippe Pétain|Winston Churchill
Quelle guerre a opposé la France et l’Angleterre de 1337 à 1453 ?|La guerre de Cent Ans|La guerre de Trente Ans|La guerre de Sept Ans|La guerre des Deux-Roses
Quelle ville était la capitale de l’Empire byzantin ?|Constantinople|Athènes|Rome|Alexandrie
Qui présidait les États-Unis lors de l’attaque de Pearl Harbor ?|Franklin D. Roosevelt|Harry Truman|Dwight Eisenhower|Herbert Hoover
En quelle année les pièces et billets en euros sont-ils arrivés en France ?|2002|1999|2000|2004
Quel roi a lancé la construction du château de Chambord ?|François Ier|Louis XIV|Henri II|Louis XII
Quelle révolution a éclaté en Russie en 1917 ?|La révolution d’Octobre|La révolution des Œillets|La révolution de Velours|La révolution orange
Qui fut le premier empereur romain ?|Auguste|Jules César|Néron|Caligula
Quel peuple venu de Scandinavie a pillé les côtes d’Europe au Moyen Âge ?|Les Vikings|Les Huns|Les Wisigoths|Les Vandales
En quelle année Nelson Mandela est-il devenu président de l’Afrique du Sud ?|1994|1990|1989|1999
Qui a mis au point l’imprimerie à caractères mobiles en Europe ?|Gutenberg|Léonard de Vinci|Galilée|Copernic
Que commémore-t-on le 11 novembre en France ?|L’armistice de 1918|La victoire de 1945|La prise de la Bastille|La fin de la guerre d’Algérie
Quel général carthaginois a franchi les Alpes avec des éléphants ?|Hannibal|Hamilcar|Scipion|Hasdrubal
Quel roi des Francs s’est fait baptiser à Reims vers 500 ?|Clovis|Charlemagne|Pépin le Bref|Dagobert
` },
    { k: 'sci', nom: 'Sciences', e: '🔬', q: `
Quel est le symbole chimique de l’or ?|Au|Or|Ag|Go
Quelle planète est la plus proche du Soleil ?|Mercure|Vénus|Mars|La Terre
Combien d’os compte le squelette d’un adulte ?|206|186|226|312
Quel gaz les plantes absorbent-elles pour la photosynthèse ?|Le dioxyde de carbone|L’oxygène|L’azote|L’hélium
Quelle est la plus grande planète du système solaire ?|Jupiter|Saturne|Neptune|Uranus
Quel est l’organe le plus étendu du corps humain ?|La peau|Le foie|Les poumons|Le cerveau
À quelle température l’eau bout-elle au niveau de la mer ?|100 °C|90 °C|110 °C|120 °C
Quel est le plus grand animal vivant ?|La baleine bleue|L’éléphant d’Afrique|Le cachalot|Le requin-baleine
Quel scientifique a formulé la théorie de la relativité ?|Albert Einstein|Isaac Newton|Niels Bohr|Marie Curie
Combien de chromosomes possède une cellule humaine ordinaire ?|46|23|44|48
Quel est le symbole chimique du fer ?|Fe|Fr|Ir|F
Quelle planète est surnommée « la planète rouge » ?|Mars|Vénus|Jupiter|Mercure
Combien de pattes a une araignée ?|8|6|10|12
Qui a découvert la pénicilline ?|Alexander Fleming|Louis Pasteur|Robert Koch|Marie Curie
Quelle partie de la cellule renferme l’essentiel de l’ADN ?|Le noyau|La membrane|Le cytoplasme|Le ribosome
Quelle est la vitesse approximative de la lumière ?|300 000 km/s|30 000 km/s|3 000 km/s|3 millions de km/s
Quel métal est liquide à température ambiante ?|Le mercure|Le plomb|L’étain|Le zinc
Combien de cœurs possède une pieuvre ?|3|1|2|4
Quelle planète a les anneaux les plus visibles ?|Saturne|Jupiter|Uranus|Neptune
Quel est le symbole chimique du sodium ?|Na|So|Sd|S
Qui a découvert la radioactivité naturelle en 1896 ?|Henri Becquerel|Marie Curie|Pierre Curie|Ernest Rutherford
Combien de temps met la lumière du Soleil pour atteindre la Terre ?|Environ 8 minutes|Environ 8 secondes|Environ 1 heure|Environ 1 jour
Quel est l’os le plus long du corps humain ?|Le fémur|Le tibia|L’humérus|Le péroné
Comment appelle-t-on un animal qui mange de tout ?|Omnivore|Herbivore|Carnivore|Insectivore
Quel gaz compose environ 78 % de l’air ?|L’azote|L’oxygène|Le dioxyde de carbone|L’argon
Quel scientifique a énoncé la loi de la gravitation universelle ?|Isaac Newton|Galilée|Johannes Kepler|Albert Einstein
Combien de dents a un adulte, dents de sagesse comprises ?|32|28|30|36
Quelle est la formule chimique de l’eau ?|H₂O|CO₂|O₂|H₂O₂
Quel organe pompe le sang dans tout le corps ?|Le cœur|Le foie|Les reins|Les poumons
Quel est le seul mammifère réellement capable de voler ?|La chauve-souris|L’écureuil volant|Le colugo|Le phalanger volant
Quelle planète tourne quasiment couchée sur le côté ?|Uranus|Neptune|Vénus|Saturne
Qui a établi le tableau périodique des éléments ?|Dmitri Mendeleïev|Antoine Lavoisier|John Dalton|Niels Bohr
Quelle vitamine la peau fabrique-t-elle au soleil ?|La vitamine D|La vitamine C|La vitamine A|La vitamine B12
Quel arbre produit les glands ?|Le chêne|Le hêtre|Le châtaignier|Le noisetier
Quel savant a mis au point le vaccin contre la rage ?|Louis Pasteur|Edward Jenner|Robert Koch|Claude Bernard
Quelle est l’unité de mesure de la puissance électrique ?|Le watt|Le volt|L’ampère|L’ohm
Quel est l’élément chimique le plus abondant dans l’Univers ?|L’hydrogène|L’hélium|L’oxygène|Le carbone
Combien de planètes compte le système solaire ?|8|9|7|10
Quel organe filtre le sang pour produire l’urine ?|Les reins|Le foie|La rate|Le pancréas
Comment appelle-t-on le changement d’état de l’eau liquide en vapeur ?|La vaporisation|La condensation|La solidification|La fusion
` },
    { k: 'nat', nom: 'Animaux & nature', e: '🦊', q: `
Quel est le plus grand des félins ?|Le tigre|Le lion|Le jaguar|Le léopard
Combien de bosses a un dromadaire ?|Une|Deux|Trois|Aucune
Quel oiseau incapable de voler vit en Antarctique ?|Le manchot empereur|Le macareux|L’albatros|Le pingouin torda
Comment s’appelle la femelle du sanglier ?|La laie|La truie|La biche|La hase
Comment s’appelle le petit de la biche ?|Le faon|Le chevreau|Le marcassin|Le lionceau
Quel animal change de couleur pour se fondre dans le décor ?|Le caméléon|La tortue|L’iguane|La salamandre
Combien de pattes a un crabe, pinces comprises ?|10|8|6|12
Quel marsupial australien se déplace en sautant ?|Le kangourou|Le koala|Le wombat|L’ornithorynque
Quel mammifère pond des œufs ?|L’ornithorynque|Le koala|Le castor|La loutre
Quel est le plus grand oiseau du monde ?|L’autruche|Le condor|L’albatros|L’émeu
Combien de temps dure environ la gestation d’une éléphante ?|22 mois|9 mois|12 mois|36 mois
Comment appelle-t-on un groupe de loups ?|Une meute|Un troupeau|Une harde|Un banc
Quel animal construit des barrages sur les rivières ?|Le castor|La loutre|Le rat musqué|Le ragondin
Quel animal dort la tête en bas ?|La chauve-souris|Le hibou|L’écureuil|Le raton laveur
De quelle couleur est la peau de l’ours polaire, sous sa fourrure ?|Noire|Blanche|Rose|Jaune
Quel poisson remonte les rivières pour pondre là où il est né ?|Le saumon|Le thon|La sardine|Le cabillaud
Quel oiseau est le symbole de la sagesse ?|La chouette|Le corbeau|Le paon|Le perroquet
Comment dit-on du cri du cerf ?|Il brame|Il barrit|Il hennit|Il beugle
Quel est l’animal le plus haut du monde ?|La girafe|L’éléphant|Le chameau|L’autruche
Quelle est la nourriture quasi exclusive du koala ?|L’eucalyptus|Le bambou|Les fourmis|Les baies
De quoi se nourrit principalement le panda géant ?|Du bambou|De l’eucalyptus|Du poisson|Des fruits
Quel animal est un amphibien ?|La salamandre|Le lézard|La tortue|Le serpent
Quel est le plus grand reptile vivant ?|Le crocodile marin|L’anaconda|Le dragon de Komodo|La tortue luth
Avant de devenir papillon, l’insecte est…|Une chenille|Un asticot|Un ver de terre|Un têtard
Quel animal d’Afrique a des rayures noires et blanches ?|Le zèbre|Le tapir|Le panda|Le blaireau
Quel est l’oiseau le plus rapide en piqué ?|Le faucon pèlerin|L’aigle royal|Le martinet|L’hirondelle
Quel animal transporte sa coquille sur son dos ?|L’escargot|La limace|Le hérisson|La fourmi
Comment s’appelle la femelle du lièvre ?|La hase|La lapine|La laie|La chevrette
Quel est l’animal terrestre le plus rapide ?|Le guépard|Le lion|L’antilope|Le lévrier
Quel insecte fabrique le miel ?|L’abeille|La guêpe|Le frelon|La fourmi
Comment appelle-t-on le petit de la grenouille ?|Le têtard|L’alevin|Le marcassin|Le levraut
Quel oiseau pond les plus gros œufs ?|L’autruche|L’émeu|Le cygne|Le pélican
Comment dit-on du cri de l’éléphant ?|Il barrit|Il brame|Il rugit|Il hennit
Combien de pattes a un insecte ?|6|8|4|10
Quel animal marin a huit bras ?|La pieuvre|La méduse|L’étoile de mer|Le calmar
Quel est l’arbre emblématique du Liban, présent sur son drapeau ?|Le cèdre|L’olivier|Le palmier|Le chêne
Quelle fleur est le symbole des Pays-Bas ?|La tulipe|La rose|Le tournesol|La jonquille
Comment appelle-t-on le petit du chevreuil ?|Le faon|Le poulain|Le veau|Le chevreau
Quel grand singe vit uniquement à Bornéo et Sumatra ?|L’orang-outan|Le gorille|Le chimpanzé|Le bonobo
Quel animal est connu pour sa lenteur et passe sa vie dans les arbres d’Amérique du Sud ?|Le paresseux|Le koala|Le tatou|Le lémurien
` },
    { k: 'cine', nom: 'Cinéma & séries', e: '🎬', q: `
Quel réalisateur a signé « Les Dents de la mer » et « E.T. » ?|Steven Spielberg|George Lucas|James Cameron|Martin Scorsese
Dans « Le Seigneur des anneaux », qui porte l’Anneau jusqu’à la Montagne du Destin ?|Frodon|Aragorn|Gandalf|Legolas
Quel film de James Cameron sorti en 2009 est devenu le plus gros succès de l’histoire ?|Avatar|Titanic|Terminator 2|Aliens
Quel acteur joue Jack dans « Titanic » ?|Leonardo DiCaprio|Brad Pitt|Matt Damon|Johnny Depp
Quel film français de 2011 réunit Omar Sy et François Cluzet ?|Intouchables|Bienvenue chez les Ch’tis|Le Dîner de cons|Les Visiteurs
Quel personnage dit « Je suis ton père » dans « Star Wars » ?|Dark Vador|Yoda|Obi-Wan Kenobi|L’Empereur
Quel festival de cinéma décerne la Palme d’or ?|Cannes|Venise|Berlin|Deauville
Dans « Harry Potter », comment s’appelle l’école de sorcellerie ?|Poudlard|Beauxbâtons|Durmstrang|Ilvermorny
Quel studio d’animation a créé « Toy Story » ?|Pixar|DreamWorks|Illumination|Ghibli
Qui a réalisé « Pulp Fiction » ?|Quentin Tarantino|Martin Scorsese|David Fincher|Guy Ritchie
Dans « Le Roi Lion », comment s’appelle le père de Simba ?|Mufasa|Scar|Rafiki|Zazu
Quelle série raconte la lutte pour le Trône de fer ?|Game of Thrones|The Witcher|Vikings|The Crown
Dans quelle série suit-on Walter White, professeur de chimie ?|Breaking Bad|Narcos|Ozark|Dexter
Quel réalisateur japonais a créé « Le Voyage de Chihiro » ?|Hayao Miyazaki|Isao Takahata|Akira Kurosawa|Makoto Shinkai
Quel film de Luc Besson se déroule au XXIIIe siècle ?|Le Cinquième Élément|Léon|Nikita|Lucy
Quelle actrice joue Hermione dans « Harry Potter » ?|Emma Watson|Emma Stone|Keira Knightley|Natalie Portman
Comment s’appelle le cow-boy de « Toy Story » ?|Woody|Buzz|Jessie|Bob
Quelle cérémonie récompense le cinéma français ?|Les César|Les Oscars|Les Molières|Les Victoires
Dans quelle série suit-on Rachel, Ross, Monica, Chandler, Joey et Phoebe ?|Friends|How I Met Your Mother|Seinfeld|The Big Bang Theory
Quel acteur incarne Iron Man dans les films Marvel ?|Robert Downey Jr.|Chris Evans|Chris Hemsworth|Mark Ruffalo
Quel film raconte l’histoire d’un rat qui rêve d’être chef à Paris ?|Ratatouille|Le Monde de Nemo|Les Indestructibles|Là-haut
Qui a réalisé « Inception » et « Interstellar » ?|Christopher Nolan|Denis Villeneuve|Ridley Scott|David Fincher
Quel film de Jean-Pierre Jeunet suit une jeune serveuse de Montmartre ?|Le Fabuleux Destin d’Amélie Poulain|La Cité des enfants perdus|Delicatessen|Un long dimanche de fiançailles
Quelle série coréenne de Netflix met en scène des jeux d’enfants mortels ?|Squid Game|Kingdom|Sweet Home|All of Us Are Dead
Dans « Les Visiteurs », comment s’appelle le chevalier joué par Jean Reno ?|Godefroy de Montmirail|Jacquouille la Fripouille|Hubert de Montmirail|Perceval
Quel agent secret porte le matricule 007 ?|James Bond|Jason Bourne|Ethan Hunt|Jack Ryan
Quel film Disney de 2013 contient la chanson « Libérée, délivrée » ?|La Reine des neiges|Raiponce|Vaiana|Encanto
Dans « Retour vers le futur », quelle voiture sert de machine à voyager dans le temps ?|Une DeLorean|Une Ford Mustang|Une Chevrolet Camaro|Une Aston Martin
Quelle série française suit Assane Diop, inspiré par Arsène Lupin ?|Lupin|Le Bureau des légendes|Dix pour cent|Engrenages
Quel acteur joue Forrest Gump ?|Tom Hanks|Tom Cruise|Kevin Costner|Robin Williams
Dans « Shrek », quel animal bavard accompagne l’ogre ?|Un âne|Un cochon|Un cheval|Un loup
Quel film de 1939 raconte l’histoire de Scarlett O’Hara ?|Autant en emporte le vent|Casablanca|Le Magicien d’Oz|Citizen Kane
Quelle série de Netflix se déroule à Hawkins dans les années 80 ?|Stranger Things|Dark|The Umbrella Academy|Mercredi
Quel acteur joue le Joker dans « The Dark Knight » (2008) ?|Heath Ledger|Joaquin Phoenix|Jared Leto|Jack Nicholson
Qui a réalisé « Bienvenue chez les Ch’tis » ?|Dany Boon|Kad Merad|Gad Elmaleh|Michel Blanc
Quel film suit un poisson-clown nommé Marin qui cherche son fils ?|Le Monde de Nemo|Gang de requins|La Petite Sirène|Les Nouveaux Héros
Quel film de Bong Joon-ho a remporté la Palme d’or 2019 et l’Oscar du meilleur film ?|Parasite|Burning|Old Boy|Snowpiercer
Quel personnage de dessin animé vit dans un ananas sous la mer ?|Bob l’éponge|Patrick l’étoile de mer|Nemo|Polochon
Quel acteur a incarné Obélix dans « Astérix et Obélix contre César » (1999) ?|Gérard Depardieu|Christian Clavier|Gérard Jugnot|Jean Reno
Dans « Le Parrain », quel acteur joue Vito Corleone ?|Marlon Brando|Al Pacino|Robert De Niro|James Caan
` },
    { k: 'mus', nom: 'Musique', e: '🎵', q: `
Quel compositeur devenu sourd a écrit la « Neuvième Symphonie » avec l’« Ode à la joie » ?|Beethoven|Mozart|Bach|Chopin
Quel groupe britannique a chanté « Bohemian Rhapsody » ?|Queen|The Beatles|The Rolling Stones|Pink Floyd
Qui chante « La Vie en rose » ?|Édith Piaf|Dalida|Barbara|Juliette Gréco
Combien de cordes a une guitare classique ?|6|4|5|7
Qui est surnommé « le King » du rock ?|Elvis Presley|Chuck Berry|Johnny Cash|Little Richard
De quel pays vient le groupe ABBA ?|La Suède|La Norvège|Le Danemark|La Finlande
Quel chanteur français était surnommé « l’idole des jeunes » ?|Johnny Hallyday|Eddy Mitchell|Michel Sardou|Claude François
Quel duo électro français se produisait avec des casques de robots ?|Daft Punk|Justice|Air|Cassius
Qui a composé « Les Quatre Saisons » ?|Vivaldi|Mozart|Haydn|Bach
Combien de touches compte un piano standard ?|88|76|92|64
Qui chante « Alors on danse » ?|Stromae|Gims|Christophe Maé|Orelsan
De quelle ville venaient les Beatles ?|Liverpool|Londres|Manchester|Birmingham
Quel artiste a sorti l’album « Thriller » ?|Michael Jackson|Prince|Stevie Wonder|Lionel Richie
Qui a écrit et chanté « Ne me quitte pas » ?|Jacques Brel|Charles Aznavour|Georges Brassens|Léo Ferré
Quelle chanteuse est surnommée « la Reine de la pop » ?|Madonna|Britney Spears|Lady Gaga|Kylie Minogue
Quel instrument en cuivre se joue avec une coulisse ?|Le trombone|La trompette|Le cor|Le tuba
Quel compositeur a écrit l’opéra « La Flûte enchantée » ?|Mozart|Schubert|Haydn|Strauss
Combien de musiciens compte un quatuor ?|4|3|5|6
Qui chante « Rolling in the Deep » ?|Adele|Amy Winehouse|Duffy|Florence Welch
Quel groupe a chanté « Smells Like Teen Spirit » ?|Nirvana|Pearl Jam|Foo Fighters|Soundgarden
Quelle note suit « sol » dans la gamme ?|La|Fa|Si|Mi
Quelle chanteuse a chanté « Joe le taxi » à 14 ans ?|Vanessa Paradis|Mylène Farmer|Patricia Kaas|Elsa
Quel compositeur polonais est célèbre pour ses nocturnes pour piano ?|Chopin|Liszt|Debussy|Ravel
Quel concours de chanson oppose chaque année des pays d’Europe ?|L’Eurovision|Les Victoires de la musique|Les Grammy Awards|The Voice
Qui a composé le « Boléro » ?|Maurice Ravel|Claude Debussy|Érik Satie|Hector Berlioz
Combien de membres comptaient les Beatles ?|4|3|5|6
Quel chanteur belge interprète « Papaoutai » et « Formidable » ?|Stromae|Roméo Elvis|Grand Corps Malade|Christophe Willem
Quelle chanteuse belge a sorti « Balance ton quoi » ?|Angèle|Clara Luciani|Louane|Aya Nakamura
Quel instrument a rendu Jimi Hendrix célèbre ?|La guitare électrique|La basse|La batterie|Le saxophone
Quelle chanteuse a interprété « Djadja » ?|Aya Nakamura|Angèle|Wejdene|Imen Es
Qui a chanté « Like a Rolling Stone » ?|Bob Dylan|Bruce Springsteen|Mick Jagger|Neil Young
Combien de lignes compte une portée musicale ?|5|4|6|7
Quel style musical né en Jamaïque a pour figure Bob Marley ?|Le reggae|Le calypso|La salsa|La bossa-nova
Qui chante « La Bohème » ?|Charles Aznavour|Gilbert Bécaud|Serge Gainsbourg|Jean Ferrat
Quel groupe irlandais a pour chanteur Bono ?|U2|The Cranberries|Coldplay|Oasis
Qui a écrit « La Marseillaise » ?|Rouget de Lisle|Hector Berlioz|Charles Gounod|Jean-Baptiste Lully
Quel groupe britannique a sorti « Wonderwall » ?|Oasis|Blur|Radiohead|Coldplay
Quel chanteur a écrit « Le Poinçonneur des Lilas » ?|Serge Gainsbourg|Boris Vian|Georges Brassens|Alain Souchon
Quel groupe de rap marseillais a sorti « L’École du micro d’argent » ?|IAM|NTM|Fonky Family|Psy 4 de la Rime
Quel instrument joue un batteur ?|La batterie|Le violon|La harpe|L’accordéon
` },
    { k: 'sport', nom: 'Sport', e: '⚽', q: `
Combien de joueurs une équipe de football a-t-elle sur le terrain ?|11|10|12|9
Quel pays a accueilli les Jeux olympiques d’été de 2024 ?|La France|Le Japon|Les États-Unis|L’Australie
Combien de Coupes du monde de football la France a-t-elle remportées chez les hommes ?|2|1|3|4
Quel sport pratique Teddy Riner ?|Le judo|La lutte|La boxe|Le karaté
Quel tournoi de tennis se joue sur terre battue à Paris ?|Roland-Garros|Wimbledon|L’US Open|L’Open d’Australie
Combien de points vaut un essai au rugby à XV ?|5|3|4|7
De quelle couleur est le maillot du leader du Tour de France ?|Jaune|Vert|Blanc à pois rouges|Blanc
Quel joueur détient le record de victoires à Roland-Garros ?|Rafael Nadal|Novak Djokovic|Roger Federer|Björn Borg
Combien de joueurs une équipe de basket a-t-elle sur le terrain ?|5|6|7|4
Quelle est la distance officielle d’un marathon ?|42,195 km|40 km|41,195 km|45,5 km
Quel sprinteur jamaïcain détient le record du monde du 100 m ?|Usain Bolt|Yohan Blake|Asafa Powell|Justin Gatlin
Dans quel sport frappe-t-on un volant ?|Le badminton|Le squash|Le tennis de table|Le padel
Quel club de football joue au Parc des Princes ?|Le Paris Saint-Germain|L’Olympique de Marseille|L’Olympique lyonnais|Le Stade rennais
Combien d’anneaux figurent sur le drapeau olympique ?|5|4|6|7
Dans quel sport utilise-t-on un palet sur la glace ?|Le hockey sur glace|Le curling|Le patinage artistique|Le bobsleigh
Quel nageur américain détient le record de médailles d’or olympiques ?|Michael Phelps|Mark Spitz|Ryan Lochte|Caeleb Dressel
Combien de temps dure un match de football, hors prolongations ?|90 minutes|80 minutes|100 minutes|60 minutes
Quel pays a remporté la Coupe du monde de football 2022 ?|L’Argentine|La France|Le Brésil|La Croatie
Dans quel sport parle-t-on de « strike » et de « spare » ?|Le bowling|Le billard|Le golf|Le cricket
Combien de trous compte un parcours de golf classique ?|18|9|12|21
Quel nageur français a remporté 4 médailles d’or aux JO de Paris 2024 ?|Léon Marchand|Florent Manaudou|Maxime Grousset|Yannick Agnel
Quel tournoi de rugby oppose chaque année six nations européennes ?|Le Tournoi des Six Nations|La Coupe du monde|Le Rugby Championship|La Coupe d’Europe
Quel coureur français a remporté le Tour de France en 1985, son cinquième ?|Bernard Hinault|Jacques Anquetil|Laurent Fignon|Eddy Merckx
Combien de sets gagnants faut-il pour gagner un match masculin en Grand Chelem ?|3|2|4|5
Quel sport se joue avec une batte sur un terrain en forme de losange ?|Le baseball|Le cricket|Le hockey|Le polo
Combien de joueurs une équipe de volley-ball a-t-elle sur le terrain ?|6|5|7|8
Quel basketteur français a été choisi en n°1 de la draft NBA 2023 ?|Victor Wembanyama|Rudy Gobert|Tony Parker|Evan Fournier
Quelle course automobile se dispute pendant 24 heures dans la Sarthe ?|Les 24 Heures du Mans|Le Grand Prix de Monaco|Le Dakar|Le Bol d’or
Quel pilote allemand a remporté 7 titres de champion du monde de F1 ?|Michael Schumacher|Sebastian Vettel|Nico Rosberg|Ralf Schumacher
Combien de temps dure un round de boxe professionnelle ?|3 minutes|2 minutes|5 minutes|4 minutes
Quel art martial japonais signifie « la voie de la souplesse » ?|Le judo|Le karaté|L’aïkido|Le kendo
Quelle ville française a accueilli les JO d’hiver de 1992 ?|Albertville|Grenoble|Chamonix|Annecy
Combien de quilles faut-il renverser au bowling ?|10|9|12|8
Quel sport a rendu Tony Parker célèbre ?|Le basket|Le handball|Le volley|Le tennis
Quel surnom donne-t-on au trophée de la Ligue des champions ?|La Coupe aux grandes oreilles|Le Ballon d’or|La Coupe Jules-Rimet|Le Bouclier de Brennus
Combien de joueurs une équipe de handball a-t-elle sur le terrain ?|7|6|5|8
Quel joueur suisse a remporté 8 fois Wimbledon ?|Roger Federer|Stan Wawrinka|Marc Rosset|Dominic Thiem
Dans quel pays sont nés les Jeux olympiques antiques ?|La Grèce|L’Italie|L’Égypte|La Turquie
Quel trophée remporte le champion de France de rugby ?|Le Bouclier de Brennus|La Coupe Webb-Ellis|Le Trophée des champions|La Coupe Davis
Quelle est la hauteur d’un panier de basket ?|3,05 m|2,80 m|3,50 m|2,50 m
` },
    { k: 'mots', nom: 'Langue française', e: '📚', q: `
Quel est le féminin de « loup » ?|Louve|Louvette|Loupe|Louise
Combien de lettres compte l’alphabet français ?|26|24|25|28
Que signifie « poser un lapin » ?|Ne pas venir à un rendez-vous|Faire une blague|Partir sans payer|Dire un mensonge
Quel est le pluriel de « cheval » ?|Chevaux|Chevals|Chevaus|Chevales
Quel mot est un synonyme de « rapide » ?|Véloce|Lent|Lourd|Paisible
Comment appelle-t-on un mot qui se lit dans les deux sens, comme « kayak » ?|Un palindrome|Une anagramme|Un homonyme|Un acronyme
Que veut dire « avoir le cafard » ?|Être triste|Avoir faim|Avoir peur|Être en colère
Quel est le contraire de « généreux » ?|Avare|Gentil|Prodigue|Riche
Quel mot est correctement orthographié ?|Développement|Dévelopement|Dévellopement|Développemant
Comment appelle-t-on un mot formé avec les lettres d’un autre, comme « chien » et « niche » ?|Une anagramme|Un palindrome|Un synonyme|Un pléonasme
Que signifie « tirer les vers du nez » à quelqu’un ?|Le faire parler|Se moquer de lui|Le soigner|Lui mentir
Quel est le participe passé du verbe « peindre » ?|Peint|Peindu|Peinté|Peindé
Combien de voyelles compte l’alphabet français, y compris le y ?|6|5|7|4
Quelle institution veille sur la langue française depuis 1635 ?|L’Académie française|La Sorbonne|Le Collège de France|L’Institut Pasteur
Que signifie « mettre les bouts » ?|S’en aller|Se battre|Cuisiner|Dormir
Quel est le féminin de « canard » ?|Cane|Canarde|Canette|Canardine
Comment appelle-t-on le petit du cheval ?|Le poulain|Le chevreau|Le veau|L’ânon
Lequel de ces mots n’est pas une couleur ?|Gourmet|Ocre|Pourpre|Turquoise
Que veut dire « il pleut des cordes » ?|Il pleut très fort|Il bruine|Il grêle|Il neige
Quel est le pluriel de « bijou » ?|Bijoux|Bijous|Bijoues|Bijou
Que signifie « avoir un poil dans la main » ?|Être paresseux|Être poilu|Être maladroit|Être généreux
Quel mot est un synonyme de « hilarant » ?|Désopilant|Navrant|Assommant|Bruyant
Comment dit-on du cri du loup ?|Il hurle|Il brame|Il barrit|Il glapit
Que veut dire « les carottes sont cuites » ?|C’est fichu|Le repas est prêt|Tout va bien|Il faut se dépêcher
Lequel de ces mots est un adverbe ?|Rapidement|Rapide|Rapidité|Rapides
Combien de syllabes compte le mot « ordinateur » ?|4|3|5|6
Que signifie « coûter les yeux de la tête » ?|Coûter très cher|Faire mal aux yeux|Être gratuit|Être introuvable
Comment s’appelle l’accent sur le « e » de « fête » ?|L’accent circonflexe|L’accent grave|L’accent aigu|Le tréma
Que contient le mot « oiseau » ?|Les cinq voyelles a, e, i, o, u|Aucune voyelle|Trois consonnes|Un accent caché
Que signifie « être dans la lune » ?|Être distrait|Être astronaute|Être très heureux|Être endormi
Quel est le contraire de « optimiste » ?|Pessimiste|Réaliste|Idéaliste|Utopiste
Qui a écrit la fable « Le Corbeau et le Renard » ?|Jean de La Fontaine|Charles Perrault|Molière|Victor Hugo
Comment appelle-t-on une personne qui parle deux langues couramment ?|Bilingue|Ambidextre|Biphone|Duolingue
Que veut dire « avoir la pêche » ?|Être en forme|Aimer les fruits|Être fatigué|Aller pêcher
Comment écrit-on 80 en lettres ?|Quatre-vingts|Quatre-vingt|Quatres-vingts|Quatre vingt
Que signifie « faire la grasse matinée » ?|Dormir tard le matin|Manger beaucoup au petit-déjeuner|Faire du sport le matin|Arriver en retard
Quel est le féminin de « héros » ?|Héroïne|Héroïse|Hérosse|Héroesse
Quel verbe se cache dans « nous sommes » ?|Être|Avoir|Aller|Faire
Que veut dire « appeler un chat un chat » ?|Dire les choses franchement|Aimer les animaux|Se tromper de nom|Parler doucement
Que signifie « tomber dans les pommes » ?|S’évanouir|Trébucher|Tomber amoureux|Faire une erreur
` },
    { k: 'cuis', nom: 'Cuisine', e: '🧀', q: `
De quelle région vient la choucroute ?|L’Alsace|La Bretagne|La Provence|La Savoie
Quel fromage met-on dans la tartiflette ?|Le reblochon|Le comté|La raclette|Le beaufort
Quel est l’ingrédient principal du guacamole ?|L’avocat|La tomate|Le concombre|Le poivron
De quel pays vient la paella ?|L’Espagne|L’Italie|Le Portugal|Le Mexique
Quelle ville est célèbre pour sa moutarde ?|Dijon|Lyon|Reims|Bordeaux
Quel légume à peau violette entre dans la ratatouille ?|L’aubergine|La courgette|Le poivron|L’oignon
Quelle épice, la plus chère du monde, provient d’une fleur de crocus ?|Le safran|La cannelle|La vanille|La cardamome
Quel fromage de Seine-et-Marne est surnommé « le roi des fromages » ?|Le brie de Meaux|Le camembert|Le roquefort|Le munster
De quel pays sont originaires les sushis ?|Le Japon|La Chine|La Corée|La Thaïlande
Quelle pâtisserie allongée est faite de pâte à choux garnie et glacée ?|L’éclair|Le mille-feuille|La religieuse|Le paris-brest
Quel fruit sec est à la base de la pâte d’amande… et du massepain ?|L’amande|La noisette|La noix|La pistache
Quelle ville a donné son nom à une salade aux anchois, olives et œufs ?|Nice|Marseille|Toulon|Cannes
Quel fromage persillé est affiné dans les caves d’Aveyron ?|Le roquefort|Le bleu d’Auvergne|La fourme d’Ambert|Le gorgonzola
Quel plat italien superpose pâtes, sauce bolognaise et béchamel ?|Les lasagnes|Les cannellonis|Le risotto|Les gnocchis
Le cassoulet est une spécialité de quelle région ?|Le Languedoc|L’Alsace|La Bretagne|La Normandie
Avec quelle céréale prépare-t-on un risotto ?|Le riz|Le blé|L’orge|Le maïs
Quel est l’ingrédient principal du houmous ?|Les pois chiches|Les lentilles|Les haricots blancs|Les fèves
Quel fruit garnit la tarte Tatin ?|La pomme|La poire|L’abricot|La prune
Avec quoi fait-on la crème Chantilly ?|De la crème liquide|Du lait|Du beurre|Du yaourt
Quelle pizza reprend les couleurs du drapeau italien (tomate, mozzarella, basilic) ?|La margherita|La quatre-saisons|La calzone|La reine
Quelle ville est réputée pour ses « bouchons », petits restaurants traditionnels ?|Lyon|Bordeaux|Toulouse|Strasbourg
La bouillabaisse est une spécialité de quelle ville ?|Marseille|Nice|Brest|Bordeaux
Avec l’huile, quel est l’ingrédient de base de la mayonnaise ?|Le jaune d’œuf|Le blanc d’œuf|Le beurre|La farine
Quel vin entre dans la recette du bœuf bourguignon ?|Du vin rouge|Du vin blanc|Du rosé|Du champagne
De quel arbre vient le chocolat ?|Le cacaoyer|Le caféier|Le vanillier|Le caroubier
Quel pays est le premier producteur mondial de café ?|Le Brésil|La Colombie|Le Vietnam|L’Éthiopie
Avec quel fruit fabrique-t-on le cidre ?|La pomme|La poire|Le raisin|La prune
Quel légume est la base du gaspacho ?|La tomate|La carotte|Le poireau|Le potiron
Quel gâteau en forme de roue a été créé en hommage à une course cycliste ?|Le paris-brest|Le saint-honoré|L’opéra|Le fraisier
Quel fromage du Jura est fabriqué en grandes meules ?|Le comté|Le cantal|Le saint-nectaire|Le chaource
Le kouign-amann est une spécialité de quelle région ?|La Bretagne|La Normandie|Le Pays basque|L’Alsace
De quel poisson vient le caviar traditionnel ?|L’esturgeon|Le saumon|Le cabillaud|Le thon
Quelle herbe aromatique est la base du pesto ?|Le basilic|Le persil|La coriandre|La menthe
Quel plat japonais se compose de nouilles dans un bouillon ?|Les ramen|Les sushis|Les tempuras|Les gyozas
Quelle sauce se prépare avec beurre, jaunes d’œufs, échalote et estragon ?|La béarnaise|La hollandaise|La béchamel|La vinaigrette
Quelle boisson anisée est typique de Marseille ?|Le pastis|Le cognac|Le calvados|L’armagnac
Combien de temps cuit environ un œuf à la coque ?|3 minutes|10 minutes|30 secondes|7 minutes
Quelle spécialité savoyarde consiste à racler du fromage fondu ?|La raclette|La fondue|La tartiflette|La croziflette
Quel alcool normand est une eau-de-vie de cidre ?|Le calvados|Le cognac|L’armagnac|Le kirsch
Quelle pâtisserie feuilletée partage-t-on à l’Épiphanie ?|La galette des rois|La bûche|Le kouglof|Le baba au rhum
` },
    { k: 'art', nom: 'Art & littérature', e: '🎨', q: `
Qui a peint « La Joconde » ?|Léonard de Vinci|Michel-Ange|Raphaël|Botticelli
Qui a écrit « Les Misérables » ?|Victor Hugo|Émile Zola|Honoré de Balzac|Alexandre Dumas
Qui a écrit « Le Petit Prince » ?|Antoine de Saint-Exupéry|Jules Verne|Marcel Pagnol|Albert Camus
Quel peintre s’est coupé une partie de l’oreille ?|Vincent van Gogh|Paul Gauguin|Claude Monet|Edgar Degas
Dans quel musée est exposée « La Joconde » ?|Le Louvre|Le musée d’Orsay|Le Prado|Les Offices
Qui a écrit « Les Trois Mousquetaires » ?|Alexandre Dumas|Victor Hugo|Jules Verne|Eugène Sue
À quel mouvement artistique Claude Monet appartient-il ?|L’impressionnisme|Le cubisme|Le surréalisme|Le fauvisme
Qui a sculpté « Le Penseur » ?|Auguste Rodin|Camille Claudel|Michel-Ange|Aristide Maillol
Qui a écrit « Roméo et Juliette » ?|William Shakespeare|Molière|Jean Racine|Christopher Marlowe
Quel peintre espagnol a cofondé le cubisme ?|Pablo Picasso|Salvador Dalí|Joan Miró|Diego Velázquez
Qui a écrit « Vingt Mille Lieues sous les mers » ?|Jules Verne|H. G. Wells|Alexandre Dumas|Victor Hugo
Qui a écrit « L’Avare » et « Le Malade imaginaire » ?|Molière|Corneille|Racine|Marivaux
Qui a peint « La Nuit étoilée » ?|Vincent van Gogh|Claude Monet|Edvard Munch|Paul Cézanne
Quel peintre norvégien a peint « Le Cri » ?|Edvard Munch|Gustav Klimt|Egon Schiele|Vassily Kandinsky
Qui a écrit « Germinal » ?|Émile Zola|Guy de Maupassant|Gustave Flaubert|Stendhal
Quel peintre est célèbre pour ses montres molles ?|Salvador Dalí|René Magritte|Max Ernst|Pablo Picasso
Qui a écrit « Madame Bovary » ?|Gustave Flaubert|Stendhal|Honoré de Balzac|George Sand
Qui a peint le plafond de la chapelle Sixtine ?|Michel-Ange|Léonard de Vinci|Raphaël|Le Caravage
Quel détective a été inventé par Arthur Conan Doyle ?|Sherlock Holmes|Hercule Poirot|Arsène Lupin|Maigret
Quel poète a écrit « Les Fleurs du mal » ?|Charles Baudelaire|Arthur Rimbaud|Paul Verlaine|Alfred de Musset
Quelle romancière a créé Hercule Poirot ?|Agatha Christie|Mary Shelley|Jane Austen|Virginia Woolf
Quel est le prénom du peintre Monet ?|Claude|Édouard|Pierre|Auguste
Qui a écrit « 1984 » ?|George Orwell|Aldous Huxley|Ray Bradbury|H. G. Wells
Quel héros de Cervantès se bat contre des moulins à vent ?|Don Quichotte|Sancho Panza|Don Juan|Gargantua
Qui a écrit la saga « Harry Potter » ?|J. K. Rowling|Suzanne Collins|Stephenie Meyer|Agatha Christie
Quel musée parisien occupe une ancienne gare ?|Le musée d’Orsay|Le Centre Pompidou|Le musée Rodin|Le Grand Palais
Qui a peint « Le Déjeuner sur l’herbe » exposé en 1863 ?|Édouard Manet|Paul Cézanne|Auguste Renoir|Gustave Courbet
Quel écrivain a créé Arsène Lupin ?|Maurice Leblanc|Gaston Leroux|Georges Simenon|Jules Verne
Qui a écrit « L’Étranger » ?|Albert Camus|Jean-Paul Sartre|André Gide|Boris Vian
Quelle BD met en scène un reporter et son chien Milou ?|Tintin|Spirou|Lucky Luke|Blake et Mortimer
Qui a dessiné « Astérix » ?|Albert Uderzo|René Goscinny|Hergé|Morris
Quel artiste a peint des boîtes de soupe Campbell ?|Andy Warhol|Roy Lichtenstein|Keith Haring|Jean-Michel Basquiat
Qui a écrit « Le Comte de Monte-Cristo » ?|Alexandre Dumas|Victor Hugo|Honoré de Balzac|Théophile Gautier
Quel peintre hollandais a peint « La Jeune Fille à la perle » ?|Johannes Vermeer|Rembrandt|Frans Hals|Jan van Eyck
Dans quelle ville se trouve le musée du Prado ?|Madrid|Barcelone|Lisbonne|Séville
Qui a écrit « Cyrano de Bergerac » ?|Edmond Rostand|Molière|Alfred de Musset|Pierre Corneille
Qui a écrit « À la recherche du temps perdu » ?|Marcel Proust|André Gide|Louis-Ferdinand Céline|Colette
Quel cow-boy de BD « tire plus vite que son ombre » ?|Lucky Luke|Blueberry|Buddy Longway|Tex Willer
Qui a écrit « Le Rouge et le Noir » ?|Stendhal|Honoré de Balzac|Gustave Flaubert|Émile Zola
Quel sculpteur français a conçu la statue de la Liberté ?|Auguste Bartholdi|Gustave Eiffel|Auguste Rodin|Antoine Bourdelle
` },
    { k: 'cult', nom: 'Culture générale', e: '💡', q: `
Combien de côtés a un hexagone ?|6|5|7|8
Combien de minutes y a-t-il dans une journée ?|1 440|1 400|1 240|2 400
De quelle couleur était le cheval blanc d’Henri IV ?|Blanc|Gris|Noir|Bai
Combien de cases compte un échiquier ?|64|81|100|49
Quel chiffre romain vaut 50 ?|L|C|D|X
Quelle est la somme de deux faces opposées d’un dé classique ?|7|6|8|12
Quel animal est un symbole de la France ?|Le coq|L’aigle|Le lion|L’ours
Quelle est la date de la fête nationale française ?|Le 14 juillet|Le 11 novembre|Le 8 mai|Le 1er mai
Comment appelle-t-on une période de 1 000 ans ?|Un millénaire|Un siècle|Une décennie|Un lustre
Combien d’années dure un lustre ?|5|10|3|15
Quelle est la monnaie du Japon ?|Le yen|Le won|Le yuan|Le baht
Quelle couleur obtient-on en mélangeant du bleu et du jaune ?|Du vert|Du violet|De l’orange|Du marron
Combien de joueurs s’affrontent au bridge ?|4|2|6|5
Combien de jours compte une année bissextile ?|366|365|364|367
Quel oiseau est le symbole de la paix ?|La colombe|Le corbeau|L’aigle|Le hibou
Dans quel jeu de société achète-t-on des rues et des gares ?|Le Monopoly|Le Cluedo|La Bonne Paye|Risk
Combien de cartes compte un jeu de tarot ?|78|52|54|64
Quel métal récompense le deuxième d’une épreuve olympique ?|L’argent|L’or|Le bronze|Le cuivre
Combien de secondes y a-t-il dans une heure ?|3 600|360|6 000|1 440
Quelle couleur symbolise traditionnellement l’espoir ?|Le vert|Le bleu|Le jaune|Le rouge
Combien de zéros compte un million ?|6|5|7|9
Quel est le seul nombre premier pair ?|2|0|4|1
Combien de semaines compte une année ?|52|48|50|54
Que mesure un baromètre ?|La pression atmosphérique|La température|L’humidité|La vitesse du vent
Quel appareil enregistre les tremblements de terre ?|Le sismographe|Le thermomètre|L’anémomètre|L’altimètre
Combien de couleurs compte traditionnellement l’arc-en-ciel ?|7|6|5|8
Quelle est la racine carrée de 144 ?|12|14|11|16
Combien de pièces chaque joueur a-t-il au début d’une partie d’échecs ?|16|12|18|20
Combien font 15 % de 200 ?|30|15|20|35
Comment s’appelle la fiancée de Mickey ?|Minnie|Daisy|Clarabelle|Mélodie
Quel signe astrologique correspond au 1er janvier ?|Capricorne|Verseau|Sagittaire|Poissons
Quelle direction est opposée au nord-est ?|Le sud-ouest|Le sud-est|Le nord-ouest|L’ouest
Quel objet indique le nord grâce à une aiguille aimantée ?|La boussole|Le sextant|Le baromètre|Le télescope
Quel nombre s’écrit XIV en chiffres romains ?|14|16|9|11
Quelle forme a un panneau « Stop » ?|Octogonale|Hexagonale|Triangulaire|Ronde
Combien de litres contient un mètre cube ?|1 000|100|10 000|10
Quel jour suit le Mardi gras ?|Le mercredi des Cendres|Le jeudi saint|Le dimanche de Pâques|La Chandeleur
Quel mois compte le moins de jours ?|Février|Avril|Juin|Novembre
Quelle est la monnaie du Royaume-Uni ?|La livre sterling|L’euro|Le dollar|La couronne
Combien font 7 × 8 ?|56|54|48|64
` },
    { k: 'tech', nom: 'Tech & jeux vidéo', e: '🎮', q: `
Quel plombier moustachu est la mascotte de Nintendo ?|Mario|Luigi|Wario|Toad
Quelle technologie permet de se connecter à Internet sans fil à la maison ?|Le Wi-Fi|L’Ethernet|Le HDMI|L’USB
Quel hérisson bleu est la mascotte de Sega ?|Sonic|Knuckles|Tails|Shadow
Qui a cofondé Apple avec Steve Wozniak ?|Steve Jobs|Bill Gates|Elon Musk|Mark Zuckerberg
Qui a fondé Microsoft avec Paul Allen ?|Bill Gates|Steve Jobs|Larry Page|Jeff Bezos
Dans quel jeu construit-on avec des blocs dans un monde cubique ?|Minecraft|Fortnite|Roblox|Les Sims
Quel jeu de Nintendo met en scène Link et la princesse Zelda ?|The Legend of Zelda|Metroid|Kirby|Fire Emblem
Quel format de fichier sert surtout à partager des documents mis en page ?|Le PDF|Le MP3|Le JPEG|Le ZIP
Quel réseau social a pour logo un oiseau bleu avant de devenir « X » ?|Twitter|Facebook|Instagram|Snapchat
Combien de bits y a-t-il dans un octet ?|8|4|16|10
Quelle entreprise fabrique la console PlayStation ?|Sony|Nintendo|Microsoft|Sega
Quelle entreprise fabrique la console Xbox ?|Microsoft|Sony|Nintendo|Sega
Quel jeu de blocs qui tombent a été créé par Alexeï Pajitnov ?|Tetris|Pac-Man|Space Invaders|Arkanoid
Quel personnage jaune et rond mange des pac-gommes ?|Pac-Man|Kirby|Pikachu|Bomberman
Comment s’appelle le Pokémon jaune emblématique de la série ?|Pikachu|Salamèche|Bulbizarre|Évoli
Quel moteur de recherche domine le Web mondial ?|Google|Bing|Yahoo|Qwant
Que signifie « www » dans une adresse web ?|World Wide Web|World Web Wide|Wide World Web|Web World Wide
Quel inventeur britannique est le père du World Wide Web ?|Tim Berners-Lee|Alan Turing|Charles Babbage|Vint Cerf
Quelle entreprise a créé le système Android ?|Google|Apple|Samsung|Microsoft
En quelle année le premier iPhone a-t-il été présenté ?|2007|2004|2010|2001
Quel est le nom de l’assistant vocal d’Apple ?|Siri|Alexa|Cortana|Bixby
Quel est le nom de l’assistant vocal d’Amazon ?|Alexa|Siri|Cortana|Google Assistant
Quelle touche du clavier permet d’écrire en majuscules en continu ?|Verr. Maj|Tab|Échap|Alt
Que désigne le mot « spam » ?|Un courrier indésirable|Un virus|Un mot de passe|Une sauvegarde
Comment s’appelle le frère de Mario ?|Luigi|Wario|Yoshi|Toad
Dans « Les Sims », quelle langue inventée parlent les personnages ?|Le simlish|Le simsien|Le sims-speak|Le plumbob
Quel est le nom du dinosaure vert que chevauche Mario ?|Yoshi|Bowser|Rex|Dino
Quel jeu de bataille royale a popularisé les « danses » de victoire en 2017-2018 ?|Fortnite|PUBG|Apex Legends|Call of Duty
Quelle entreprise française a créé « Rayman » et « Assassin’s Creed » ?|Ubisoft|Gameloft|Quantic Dream|Ankama
Que mesure-t-on en gigahertz (GHz) sur un processeur ?|Sa fréquence|Sa mémoire|Sa taille|Sa température
Quel est le principal ennemi de Mario, une tortue géante ?|Bowser|Ganon|Wario|Donkey Kong
Dans quel pays a été créée la console Nintendo ?|Le Japon|Les États-Unis|La Corée du Sud|La Chine
Quel mot désigne un logiciel malveillant qui chiffre les fichiers contre une rançon ?|Un rançongiciel|Un pare-feu|Un navigateur|Un tableur
Quel langage sert à structurer les pages web ?|Le HTML|Le SQL|Le C++|Le Python
Que signifie USB dans un câble « USB » ?|Universal Serial Bus|Ultra Speed Bit|United System Board|Universal Signal Box
Quel est le célèbre jeu de course de karts de Nintendo ?|Mario Kart|Crash Team Racing|Need for Speed|Gran Turismo
Combien de Ko faut-il, à peu près, pour faire un Mo ?|1 000|100|10|1 000 000
Comment s’appelle le gorille qui lance des tonneaux dans un jeu de 1981 ?|Donkey Kong|King Kong|Diddy Kong|Bowser
Quel jeu de ferme sur Facebook a eu un énorme succès en 2009 ?|FarmVille|Hay Day|Stardew Valley|Harvest Moon
Quelle série de jeux de Nintendo consiste à capturer des créatures dans des Poké Balls ?|Pokémon|Digimon|Yo-kai Watch|Monster Hunter
` }
  ];

  const EST = `
En quelle année la tour Eiffel a-t-elle été inaugurée ?|1889|
Quelle est la hauteur de la tour Eiffel, antennes comprises ?|330|mètres
Combien de pays compte l’Union européenne ?|27|pays
Quelle est l’altitude du mont Blanc ?|4806|mètres
Combien d’États sont membres de l’ONU ?|193|États
Quelle est la distance Paris–Marseille à vol d’oiseau ?|660|km
Combien d’habitants compte la France, en millions ?|68|millions
Combien mesure la circonférence de la Terre à l’équateur ?|40075|km
Selon la légende, Rome a été fondée en quelle année av. J.-C. ?|753|av. J.-C.
Quelle est la distance moyenne entre la Terre et la Lune ?|384400|km
Quelle est la longueur de la Loire ?|1012|km
Combien de vertèbres compte la colonne vertébrale humaine ?|33|vertèbres
Quelle est la température à la surface du Soleil ?|5500|°C
Combien de litres de sang circulent dans le corps d’un adulte ?|5|litres
En quelle année Christophe Colomb a-t-il atteint l’Amérique ?|1492|
Quelle est la profondeur maximale de la fosse des Mariannes ?|10935|mètres
Combien d’étoiles compte le drapeau des États-Unis ?|50|étoiles
Combien d’étoiles compte le drapeau européen ?|12|étoiles
En quelle année est sorti le film « Titanic » de James Cameron ?|1997|
Combien pèse un éléphant d’Afrique mâle adulte, environ ?|6000|kg
En quelle année a eu lieu la première Coupe du monde de football ?|1930|
Quelle vitesse un guépard peut-il atteindre en pointe ?|110|km/h
Quelle est la superficie de la France métropolitaine ?|550000|km²
Combien d’os compte une main humaine (poignet compris) ?|27|os
En quelle année est né Napoléon Bonaparte ?|1769|
Combien d’épisodes compte la série « Friends » ?|236|épisodes
Combien de cases compte une grille de sudoku ?|81|cases
En quelle année le satellite Spoutnik a-t-il été lancé ?|1957|
Combien mesure le tunnel sous la Manche ?|50|km
Combien de dents a un chat adulte ?|30|dents
Combien pèse une balle de tennis ?|58|grammes
En quelle année Paris a-t-il accueilli ses premiers Jeux olympiques ?|1900|
Combien d’étapes compte le Tour de France ?|21|étapes
Quel âge avait Mozart à sa mort ?|35|ans
Combien de langues nationales compte la Suisse ?|4|langues
En quelle année Facebook a-t-il été créé ?|2004|
Combien de muscles compte le corps humain, environ ?|640|muscles
À quelle vitesse tourne la Terre à l’équateur ?|1670|km/h
En quelle année la pyramide du Louvre a-t-elle été inaugurée ?|1989|
Combien mesure une piscine olympique ?|50|mètres
Quelle est la distance Paris–New York à vol d’oiseau ?|5840|km
Quel est le record du monde du 100 m masculin, en secondes ?|9.58|s
Combien d’habitants compte Paris intra-muros, en millions ?|2.1|millions
En quelle année a eu lieu le premier Tour de France ?|1903|
En quelle année l’homme a-t-il marché sur la Lune pour la première fois ?|1969|
Combien de kilomètres mesure environ le Tour de France ?|3400|km
Quelle est la hauteur de la statue de la Liberté, socle compris ?|93|mètres
En quelle année la Joconde a-t-elle été volée au Louvre ?|1911|
Combien de touches compte un piano standard ?|88|touches
Combien de pays compte l’Afrique ?|54|pays
Quelle est la vitesse du son dans l’air, en m/s ?|340|m/s
Combien d’années dure un mandat présidentiel en France ?|5|ans
`;

  const CATS = RAW.map(c => ({ k: c.k, nom: c.nom, e: c.e, list: c.q.trim().split('\n').map(l => l.split('|').map(x => x.trim())) }));
  const ESTS = EST.trim().split('\n').map(l => { const [q, n, u] = l.split('|'); return { q: q.trim(), n: +n, u: (u || '').trim() }; });
  const byK = Object.fromEntries(CATS.map(c => [c.k, c]));

  function get(id) {
    const [k, i] = String(id).split('.');
    if (k === 'est') { const e = ESTS[+i]; return e && { id, t: 'est', cat: 'Estimation', e: '📏', q: e.q, n: e.n, u: e.u }; }
    const c = byK[k], l = c && c.list[+i];
    return l && { id, t: 'qcm', cat: c.nom, e: c.e, q: l[0], a: l.slice(1, 5) };
  }
  const ids = cats => (cats && cats.length ? cats : CATS.map(c => c.k)).filter(k => byK[k]).flatMap(k => byK[k].list.map((_, i) => k + '.' + i));
  const estIds = () => ESTS.map((_, i) => 'est.' + i);

  const Q = { CATS: CATS.map(c => ({ k: c.k, nom: c.nom, e: c.e, n: c.list.length })), get, ids, estIds, nEst: ESTS.length };
  root.Questions = Q;
  if (typeof module !== 'undefined') module.exports = Q;
})(typeof window !== 'undefined' ? window : globalThis);
