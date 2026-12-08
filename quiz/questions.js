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

  // questions de niveau moyen (2) et difficile (3), ajoutées après les faciles (niveau 1) de chaque catégorie
  const PLUS = `
## geo 2
Quelle est la capitale de la Nouvelle-Zélande ?|Wellington|Auckland|Christchurch|Queenstown
Quelle est la capitale du Vietnam ?|Hanoï|Hô Chi Minh-Ville|Da Nang|Hué
Quelle est la capitale de la Colombie ?|Bogota|Medellín|Cali|Carthagène
Quelle est la capitale du Maroc ?|Rabat|Casablanca|Marrakech|Fès
Quelle est la capitale du Brésil ?|Brasília|Rio de Janeiro|São Paulo|Salvador
Quelle est la capitale de la Hongrie ?|Budapest|Bucarest|Prague|Belgrade
Quel est le plus long fleuve d’Europe ?|La Volga|Le Danube|Le Rhin|Le Dniepr
Quel est le plus grand lac d’Afrique ?|Le lac Victoria|Le lac Tanganyika|Le lac Malawi|Le lac Tchad
Quel pays est formé de plus de 17 000 îles ?|L’Indonésie|Les Philippines|Le Japon|La Malaisie
Quel pays porte le nom de la ligne imaginaire qui le traverse ?|L’Équateur|La Colombie|Le Gabon|Le Kenya
Quel département porte le numéro 13 ?|Les Bouches-du-Rhône|Le Var|Le Gard|L’Hérault
Quelle ville est le chef-lieu de la région Occitanie ?|Toulouse|Montpellier|Nîmes|Perpignan
Quelle ville est surnommée « la Cité des Doges » ?|Venise|Gênes|Florence|Vérone
Quel fleuve se jette dans le golfe du Mexique près de La Nouvelle-Orléans ?|Le Mississippi|Le Missouri|Le Colorado|Le Rio Grande
Quelle chaîne de montagnes marque la limite entre l’Europe et l’Asie en Russie ?|L’Oural|L’Altaï|Les Carpates|Les Balkans
Quelle est la capitale du Kazakhstan ?|Astana|Almaty|Tachkent|Bichkek
De quel pays Addis-Abeba est-elle la capitale ?|L’Éthiopie|L’Érythrée|La Somalie|Le Soudan
Quelle mer borde la Roumanie et la Bulgarie ?|La mer Noire|La mer Égée|L’Adriatique|La mer Caspienne
Dans quel pays se trouve Tombouctou ?|Le Mali|Le Niger|Le Tchad|La Mauritanie
Quel est le plus long fleuve d’Asie ?|Le Yangzi Jiang|Le Mékong|Le Gange|L’Indus
Quel est le plus haut sommet d’Afrique ?|Le Kilimandjaro|Le mont Kenya|Le Ras Dashen|Le Toubkal
## geo 3
Quelle est la capitale de la Mongolie ?|Oulan-Bator|Astana|Bichkek|Douchanbé
Quelle est la capitale de la Birmanie (Myanmar) ?|Naypyidaw|Rangoun|Mandalay|Bagan
Où siège le gouvernement de la Bolivie ?|La Paz|Sucre|Santa Cruz|Cochabamba
Quelle est la capitale du Nigeria ?|Abuja|Lagos|Kano|Ibadan
Quelle est la capitale officielle de la Tanzanie ?|Dodoma|Dar es Salaam|Arusha|Zanzibar
Quelle est la capitale de la Slovénie ?|Ljubljana|Bratislava|Zagreb|Sarajevo
Quelle est la capitale de la Lettonie ?|Riga|Vilnius|Tallinn|Minsk
Quelle est la capitale de l’Albanie ?|Tirana|Skopje|Podgorica|Pristina
Quel est le pays le plus peuplé d’Afrique ?|Le Nigeria|L’Égypte|L’Éthiopie|La République démocratique du Congo
Quel est le point culminant des Pyrénées ?|L’Aneto|Le Vignemale|Le pic du Midi de Bigorre|Le Canigou
Quel est le plus grand désert du monde, tous types confondus ?|L’Antarctique|Le Sahara|Le Gobi|Le désert d’Arabie
Quel pays compte le plus de fuseaux horaires, territoires d’outre-mer compris ?|La France|La Russie|Les États-Unis|La Chine
Quel est le plus petit pays d’Afrique continentale ?|La Gambie|Le Rwanda|Le Burundi|Djibouti
Quel est le lac le plus profond du monde ?|Le lac Baïkal|Le lac Tanganyika|Le lac Supérieur|Le lac Titicaca
Quel est le plus grand pays d’Afrique par la superficie ?|L’Algérie|La République démocratique du Congo|Le Soudan|La Libye
Laquelle de ces capitales est la plus au nord ?|Reykjavik|Oslo|Helsinki|Stockholm
Quel détroit sépare l’Asie de l’Amérique ?|Le détroit de Béring|Le détroit de Magellan|Le détroit de Malacca|Le détroit de Davis
Lequel de ces pays n’a pas d’accès à la mer ?|La Bolivie|Le Pérou|Le Chili|L’Équateur
Combien de pays le Danube traverse-t-il ?|10|6|8|12
Quelle est la plus grande île de la Méditerranée ?|La Sicile|La Sardaigne|Chypre|La Corse
Quel fleuve traverse Bagdad ?|Le Tigre|L’Euphrate|Le Jourdain|L’Oronte
Quelle ville était la capitale de l’Allemagne de l’Ouest ?|Bonn|Francfort|Munich|Cologne
Quel pays d’Amérique du Sud a le néerlandais pour langue officielle ?|Le Suriname|Le Guyana|L’Uruguay|Le Paraguay
## his 2
Qui fut le premier roi de France de la dynastie des Bourbons ?|Henri IV|Louis XIII|Louis XIV|François Ier
En quelle année Napoléon a-t-il été sacré empereur ?|1804|1799|1810|1815
Qui a conquis l’Angleterre en 1066 ?|Guillaume le Conquérant|Richard Cœur de Lion|Charlemagne|Rollon
Quel ministre a rendu l’école gratuite, laïque et obligatoire dans les années 1880 ?|Jules Ferry|Jean Jaurès|Léon Gambetta|Adolphe Thiers
Quel homme politique était surnommé « le Tigre » ?|Georges Clemenceau|Jean Jaurès|Léon Blum|Raymond Poincaré
Quelle ministre a porté la loi sur l’IVG en 1975 ?|Simone Veil|Simone de Beauvoir|Gisèle Halimi|Édith Cresson
En quelle année a eu lieu la bataille de Marignan ?|1515|1415|1615|1492
Quelle était la capitale de l’Empire aztèque ?|Tenochtitlan|Cuzco|Chichén Itzá|Teotihuacan
Quel conquistador a fait tomber l’Empire aztèque ?|Hernán Cortés|Francisco Pizarro|Diego de Almagro|Vasco Núñez de Balboa
Quel président américain a démissionné après le scandale du Watergate ?|Richard Nixon|Gerald Ford|Jimmy Carter|Lyndon Johnson
En quelle année l’Algérie est-elle devenue indépendante ?|1962|1954|1958|1968
Quel navire a amené des colons anglais en Amérique en 1620 ?|Le Mayflower|Le Bounty|La Santa María|Le Victory
Quelle ville a accueilli les papes au XIVe siècle ?|Avignon|Lyon|Reims|Arles
Près de quelle ville a été signé l’armistice du 11 novembre 1918 ?|Compiègne|Verdun|Reims|Versailles
Quelle cité grecque était célèbre pour l’éducation militaire de ses citoyens ?|Sparte|Athènes|Corinthe|Délos
Quel président a donné son nom au Centre Beaubourg à Paris ?|Georges Pompidou|François Mitterrand|Valéry Giscard d’Estaing|Jacques Chirac
Quels frères ont réalisé le premier vol motorisé en 1903 ?|Les frères Wright|Les frères Lumière|Les frères Montgolfier|Les frères Voisin
Quel pharaon a fait bâtir la Grande Pyramide de Gizeh ?|Khéops|Khéphren|Mykérinos|Ramsès II
Quelle artiste et résistante est entrée au Panthéon en 2021 ?|Joséphine Baker|Simone Veil|Lucie Aubrac|Germaine Tillion
Quel roi a révoqué l’édit de Nantes en 1685 ?|Louis XIV|Henri IV|Louis XIII|Louis XV
Qui était le dernier tsar de Russie ?|Nicolas II|Alexandre III|Pierre le Grand|Alexandre II
## his 3
En quelle année a eu lieu la bataille d’Azincourt ?|1415|1346|1515|1356
Quels traités ont mis fin à la guerre de Trente Ans en 1648 ?|Les traités de Westphalie|Le traité d’Utrecht|Le traité des Pyrénées|Le traité de Nimègue
Quel roi de France a été fait prisonnier à la bataille de Pavie en 1525 ?|François Ier|Henri II|Louis XII|Charles VIII
Qui a fondé la ville de Québec en 1608 ?|Samuel de Champlain|Jacques Cartier|Jean Talon|Louis de Frontenac
Quel empereur byzantin a fait bâtir la basilique Sainte-Sophie actuelle ?|Justinien|Constantin|Théodose|Héraclius
En quelle année Constantinople est-elle tombée aux mains des Ottomans ?|1453|1492|1204|1389
Quelle reine d’Angleterre était surnommée « la reine vierge » ?|Élisabeth Ire|Marie Tudor|Anne Boleyn|Victoria
Quel massacre a eu lieu à Paris le 24 août 1572 ?|La Saint-Barthélemy|Les Vêpres siciliennes|La Saint-Sylvestre|La Fronde
En quelle année a été votée la loi de séparation des Églises et de l’État ?|1905|1789|1882|1946
Qui dirigeait le gouvernement du Front populaire en 1936 ?|Léon Blum|Édouard Daladier|Pierre Laval|Paul Reynaud
Qui a unifié la Résistance intérieure pour le général de Gaulle avant d’être arrêté en 1943 ?|Jean Moulin|Pierre Brossolette|Henri Frenay|Lucie Aubrac
Sous quelle dynastie a été bâtie l’essentiel de la Grande Muraille visible aujourd’hui ?|Les Ming|Les Qin|Les Han|Les Tang
Qui fut le premier empereur de Chine ?|Qin Shi Huang|Kubilai Khan|Gengis Khan|Puyi
Quel chef mongol a fondé le plus vaste empire continental de l’histoire ?|Gengis Khan|Tamerlan|Attila|Soliman le Magnifique
Quelle bataille navale de 1805 a vu la victoire de l’amiral Nelson ?|Trafalgar|Aboukir|Lépante|Navarin
En quelle année le Code civil a-t-il été promulgué ?|1804|1789|1815|1799
Quel roi était surnommé « le Bien-Aimé » ?|Louis XV|Louis XIV|Louis XVI|Henri IV
Quelle reine fut la mère de François II, Charles IX et Henri III ?|Catherine de Médicis|Anne d’Autriche|Marie de Médicis|Blanche de Castille
Qui a écrit « J’accuse… ! » pendant l’affaire Dreyfus ?|Émile Zola|Jean Jaurès|Anatole France|Victor Hugo
Quel était le nom de code du débarquement allié en Normandie ?|Overlord|Barbarossa|Torch|Market Garden
Quel nom de code portait l’invasion de l’URSS par l’Allemagne en 1941 ?|Barbarossa|Overlord|Dynamo|Citadelle
En quelle année a été signé le traité de Rome créant la CEE ?|1957|1951|1962|1992
Quel pays a été le premier à accorder le droit de vote aux femmes, en 1893 ?|La Nouvelle-Zélande|La Finlande|Le Royaume-Uni|Les États-Unis
## sci 2
Quel est le symbole chimique de l’argent ?|Ag|Ar|Au|Sl
Quel est le symbole chimique du potassium ?|K|P|Po|Pt
Quelle est la planète la plus chaude du système solaire ?|Vénus|Mercure|Mars|Jupiter
Comment s’appelle notre galaxie ?|La Voie lactée|Andromède|Le Grand Nuage de Magellan|Le Sombrero
Quelle unité mesure l’intensité du courant électrique ?|L’ampère|Le volt|Le watt|L’ohm
Quel groupe sanguin est dit « donneur universel » ?|O négatif|AB positif|A positif|B négatif
Quel organe produit l’insuline ?|Le pancréas|Le foie|L’estomac|La rate
Quel est le plus petit os du corps humain ?|L’étrier|La phalange|Le coccyx|La rotule
Qui a découvert les lois de l’hérédité en étudiant des petits pois ?|Gregor Mendel|Charles Darwin|Louis Pasteur|Jean-Baptiste Lamarck
Quelle scientifique a reçu un prix Nobel de physique puis un de chimie ?|Marie Curie|Irène Joliot-Curie|Rosalind Franklin|Lise Meitner
Quel pigment donne leur couleur verte aux plantes ?|La chlorophylle|La mélanine|Le carotène|La kératine
Qu’est-ce qu’une année-lumière ?|Une distance|Une durée|Une vitesse|Une luminosité
Quel est le pH de l’eau pure à 25 °C ?|7|0|14|1
Qui a inventé la pile électrique ?|Alessandro Volta|André-Marie Ampère|Thomas Edison|Michael Faraday
Quel savant grec se serait écrié « Eurêka ! » dans son bain ?|Archimède|Pythagore|Euclide|Aristote
Quelle maladie est causée par un manque de vitamine C ?|Le scorbut|Le rachitisme|La pellagre|Le béribéri
Combien de paires de côtes possède l’être humain ?|12|10|14|8
Quel gaz rend la voix aiguë quand on l’inspire ?|L’hélium|L’azote|Le néon|Le méthane
De quel animal vient le mot « vaccin » ?|La vache|Le cheval|Le mouton|Le porc
Combien de degrés fait la somme des angles d’un triangle ?|180|360|90|270
Quelle partie de l’œil lui donne sa couleur ?|L’iris|La pupille|La rétine|La cornée
## sci 3
Quel est le symbole chimique du tungstène ?|W|Tu|Tg|Wo
Quel est le symbole chimique du plomb ?|Pb|Pl|Po|Pm
Quel est le numéro atomique du carbone ?|6|12|8|14
Quel gaz noble est le plus abondant dans l’atmosphère terrestre ?|L’argon|Le néon|L’hélium|Le krypton
Qui a découvert l’électron en 1897 ?|Joseph John Thomson|Ernest Rutherford|Niels Bohr|Max Planck
Quelle est la plus grosse lune de Jupiter ?|Ganymède|Io|Europe|Callisto
Quelle est la plus grosse lune de Saturne ?|Titan|Encelade|Rhéa|Japet
Comment s’appellent les deux lunes de Mars ?|Phobos et Déimos|Io et Europe|Titan et Rhéa|Charon et Nix
Quelle sonde a été la première à sortir de l’héliosphère ?|Voyager 1|Pioneer 10|New Horizons|Cassini
Quelle glande sécrète la mélatonine ?|L’épiphyse|La thyroïde|L’hypophyse|Les surrénales
Quelle protéine transporte l’oxygène dans le sang ?|L’hémoglobine|L’insuline|La kératine|Le collagène
Quel est l’organe interne le plus lourd du corps humain ?|Le foie|Le cerveau|Les poumons|Le cœur
Que désigne la constante « c » en physique ?|La vitesse de la lumière|La charge de l’électron|La constante de Planck|La constante de gravitation
Qui a formulé le principe d’incertitude ?|Werner Heisenberg|Erwin Schrödinger|Niels Bohr|Paul Dirac
Quel physicien a imaginé un chat à la fois mort et vivant ?|Erwin Schrödinger|Werner Heisenberg|Albert Einstein|Max Planck
Comment s’appelle le passage direct de l’état solide à l’état gazeux ?|La sublimation|La fusion|La condensation|La liquéfaction
Quelle est l’unité de mesure de la fréquence ?|Le hertz|Le pascal|Le newton|Le joule
Quelle est l’unité de mesure de la pression ?|Le pascal|Le hertz|Le coulomb|Le tesla
Quel élément chimique a pour symbole « Hg » ?|Le mercure|L’hydrogène|Le magnésium|L’argent
Quel savant a résumé « Rien ne se perd, rien ne se crée, tout se transforme » ?|Antoine Lavoisier|Isaac Newton|Louis Pasteur|Blaise Pascal
Quelle particule du noyau atomique n’a pas de charge électrique ?|Le neutron|Le proton|L’électron|Le positon
Quel scientifique a découvert la structure en double hélice de l’ADN avec Francis Crick ?|James Watson|Linus Pauling|Gregor Mendel|Louis Pasteur
## nat 2
Comment s’appelle le petit du sanglier ?|Le marcassin|Le porcelet|Le louveteau|Le renardeau
Comment s’appelle le mâle de l’oie ?|Le jars|Le coq|Le bouc|Le verrat
Quel est le plus grand poisson du monde ?|Le requin-baleine|Le grand requin blanc|L’espadon|Le thon rouge
Quel oiseau est capable de voler en arrière ?|Le colibri|Le moineau|L’aigle|Le pigeon
Quel animal braie ?|L’âne|Le cheval|Le bœuf|Le cerf
Quel oiseau pond ses œufs dans le nid d’autres oiseaux ?|Le coucou|Le merle|Le moineau|La pie
Combien de bras a généralement une étoile de mer ?|5|4|6|8
Quel est le plus grand des primates ?|Le gorille|L’orang-outan|Le chimpanzé|Le babouin
Quel conifère perd ses aiguilles en hiver ?|Le mélèze|Le sapin|L’épicéa|Le pin sylvestre
Quelle plante carnivore se referme comme une mâchoire sur ses proies ?|La dionée|Le lierre|La fougère|Le chèvrefeuille
De quelle plante tire-t-on la tequila ?|L’agave|Le cactus|La canne à sucre|Le maïs
Quel est l’arbre le plus haut du monde ?|Le séquoia à feuilles d’if|Le baobab|Le chêne|Le cèdre
Sur quel continent ne trouve-t-on aucun serpent ?|L’Antarctique|L’Océanie|L’Europe|L’Asie
Quel oiseau a une poche sous le bec pour pêcher ?|Le pélican|Le héron|La mouette|Le cormoran
Que mange principalement le fourmilier ?|Des fourmis et des termites|Des feuilles|Du poisson|Des fruits
De quelle couleur est le sang du homard au contact de l’air ?|Bleu|Rouge|Vert|Jaune
Combien de cornes a un rhinocéros blanc ?|2|1|3|Aucune
Quel serpent déploie un « capuchon » quand il est menacé ?|Le cobra|La vipère|La couleuvre|Le boa
Quel félin d’Amérique a un pelage à rosettes ?|Le jaguar|Le léopard|Le guépard|Le lynx
Comment appelle-t-on un groupe de poissons ?|Un banc|Une meute|Une harde|Une volée
Combien de poches compte l’estomac d’une vache ?|4|2|3|1
## nat 3
Comment s’appelle le petit du lièvre ?|Le levraut|Le lapereau|Le faon|Le marcassin
Comment s’appelle le petit de l’aigle ?|L’aiglon|L’aiglet|L’aigleau|Le fauconneau
Comment appelle-t-on un groupe de sangliers ?|Une compagnie|Une meute|Une volée|Un banc
Quel animal a le plus gros cerveau du monde ?|Le cachalot|L’éléphant|La baleine bleue|L’orque
Quel insecte transmet le paludisme ?|Le moustique anophèle|La mouche tsé-tsé|La puce|La tique
Quelle maladie transmet la mouche tsé-tsé ?|La maladie du sommeil|Le paludisme|La dengue|La peste
Quel est le plus petit oiseau du monde ?|Le colibri d’Elena|Le roitelet huppé|Le troglodyte|La mésange bleue
Quel animal possède des cellules urticantes appelées cnidocytes ?|La méduse|L’oursin|L’étoile de mer|L’éponge
Quel oiseau australien sait imiter presque tous les sons, même une tronçonneuse ?|L’oiseau-lyre|Le kookaburra|Le casoar|L’émeu
À quel groupe d’animaux appartient l’axolotl ?|Les amphibiens|Les poissons|Les reptiles|Les mollusques
De quel arbre provient le liège ?|Le chêne-liège|Le bouleau|Le hêtre|Le platane
De quel arbre extrait-on le caoutchouc naturel ?|L’hévéa|Le baobab|Le teck|L’ébénier
Quel arbre est surnommé « l’arbre aux quarante écus » ?|Le ginkgo|Le baobab|Le cèdre|L’if
Quel est le plus grand félin d’Amérique ?|Le jaguar|Le puma|L’ocelot|Le lynx roux
Comment s’appelle la science qui étudie les oiseaux ?|L’ornithologie|L’entomologie|L’ichtyologie|L’herpétologie
Comment s’appelle la science qui étudie les insectes ?|L’entomologie|L’ornithologie|La mycologie|L’ichtyologie
Comment s’appelle l’étude des champignons ?|La mycologie|La botanique|L’entomologie|La virologie
Quel poisson se gonfle comme un ballon quand il est menacé ?|Le poisson-globe|Le poisson-clown|La raie|Le mérou
Combien de pattes a un acarien adulte ?|8|6|10|4
Quel animal est le plus proche parent vivant de l’éléphant ?|Le daman|L’hippopotame|Le rhinocéros|Le tapir
Combien de temps vit en moyenne une abeille ouvrière en été ?|Environ 6 semaines|Environ 3 jours|Environ 1 an|Environ 5 ans
Quel est le seul cervidé dont la femelle porte aussi des bois ?|Le renne|Le cerf élaphe|Le chevreuil|L’élan
## cine 2
Comment s’appelle le marteau de Thor ?|Mjöllnir|Excalibur|Andúril|Gungnir
Dans « Star Wars », comment s’appelle le vaisseau de Han Solo ?|Le Faucon Millenium|L’Étoile de la Mort|Le Destroyer stellaire|L’Enterprise
Dans « Matrix », quelle pilule Neo choisit-il ?|La rouge|La bleue|La verte|La jaune
Dans « Le Livre de la jungle », comment s’appelle la panthère ?|Bagheera|Baloo|Shere Khan|Kaa
Dans quelle ville vivent les Simpson ?|Springfield|Shelbyville|Quahog|South Park
Quel acteur partage l’affiche de « La Grande Vadrouille » avec Bourvil ?|Louis de Funès|Jean Gabin|Fernandel|Lino Ventura
Dans « Le Seigneur des anneaux », quelle créature parle de « mon précieux » ?|Gollum|Dobby|Smaug|Saroumane
Quel réalisateur a adapté « Le Seigneur des anneaux » au cinéma ?|Peter Jackson|Guillermo del Toro|James Cameron|Ridley Scott
Quelle série médicale suit le docteur Gregory House ?|Dr House|Grey’s Anatomy|Urgences|Scrubs
Quelle saga met en scène Katniss Everdeen ?|Hunger Games|Divergente|Le Labyrinthe|Twilight
Quelle actrice française a remporté l’Oscar pour « La Môme » ?|Marion Cotillard|Juliette Binoche|Audrey Tautou|Isabelle Adjani
Quel film muet français a remporté l’Oscar du meilleur film en 2012 ?|The Artist|Intouchables|Amour|La Vie d’Adèle
Quelle série d’Alexandre Astier parodie la légende arthurienne ?|Kaamelott|Fais pas ci, fais pas ça|Caméra Café|Bref
Quel film Pixar se passe dans la tête d’une petite fille ?|Vice-versa|Coco|Soul|Alerte rouge
Comment s’appelle le petit robot nettoyeur resté seul sur Terre chez Pixar ?|WALL-E|EVE|Baymax|R2-D2
Quel acteur joue Neo dans « Matrix » ?|Keanu Reeves|Tom Cruise|Will Smith|Brad Pitt
Comment s’appelle le navire de Jack Sparrow ?|Le Black Pearl|Le Hollandais volant|La Revanche de la Reine Anne|L’Interceptor
Quel film de Christopher Nolan raconte la création de la bombe atomique ?|Oppenheimer|Dunkerque|Tenet|Le Prestige
Dans « Le Parrain », quel est le nom de la famille mafieuse ?|Corleone|Soprano|Montana|Barzini
Quel acteur incarne Rocky Balboa ?|Sylvester Stallone|Arnold Schwarzenegger|Bruce Willis|Dolph Lundgren
Quel compositeur a écrit la musique de « Star Wars » et des « Dents de la mer » ?|John Williams|Hans Zimmer|Ennio Morricone|Howard Shore
## cine 3
Qui a réalisé « Les 400 Coups » (1959) ?|François Truffaut|Jean-Luc Godard|Claude Chabrol|Éric Rohmer
Qui a réalisé « À bout de souffle » (1960) ?|Jean-Luc Godard|François Truffaut|Jacques Demy|Agnès Varda
Qui a réalisé « Les Parapluies de Cherbourg » ?|Jacques Demy|Jacques Tati|Claude Lelouch|Louis Malle
Quel cinéaste a créé le personnage de M. Hulot ?|Jacques Tati|Pierre Étaix|Jacques Demy|Jean Renoir
Quel film d’Alfred Hitchcock contient la célèbre scène de la douche ?|Psychose|Les Oiseaux|Sueurs froides|Fenêtre sur cour
Quel est le premier long-métrage d’animation de Disney (1937) ?|Blanche-Neige et les Sept Nains|Pinocchio|Fantasia|Cendrillon
Quel film a remporté le tout premier Oscar du meilleur film, en 1929 ?|Les Ailes|Metropolis|Ben-Hur|Le Chanteur de jazz
Quel film partage avec « Ben-Hur » et « Titanic » le record de 11 Oscars ?|Le Retour du roi|Avatar|Le Parrain|La La Land
Qui a réalisé « Le Voyage dans la Lune » (1902) ?|Georges Méliès|Louis Lumière|Charlie Chaplin|Abel Gance
Dans quel film entend-on « Bizarre, vous avez dit bizarre ? » ?|Drôle de drame|Les Tontons flingueurs|La Grande Vadrouille|Le Corniaud
Quel film de 1963 contient la scène culte de la cuisine avec Lino Ventura et Bernard Blier ?|Les Tontons flingueurs|Le Cercle rouge|Un singe en hiver|Mélodie en sous-sol
Qui a réalisé « Le Labyrinthe de Pan » ?|Guillermo del Toro|Alfonso Cuarón|Alejandro González Iñárritu|Pedro Almodóvar
Pour quel film Leonardo DiCaprio a-t-il remporté l’Oscar du meilleur acteur ?|The Revenant|Le Loup de Wall Street|Titanic|Inception
Dans « Breaking Bad », quel pseudonyme utilise Walter White ?|Heisenberg|Pinkman|Gus|Saul
Dans « Game of Thrones », quelle est la devise de la maison Stark ?|L’hiver vient|Nous ne semons pas|Feu et sang|Un Lannister paie toujours ses dettes
Qui a réalisé « Mulholland Drive » ?|David Lynch|David Cronenberg|Brian De Palma|Terrence Malick
Quel film de Stanley Kubrick se déroule dans l’hôtel Overlook ?|Shining|Orange mécanique|Eyes Wide Shut|Full Metal Jacket
Comment s’appelle l’ordinateur de « 2001, l’Odyssée de l’espace » ?|HAL 9000|Skynet|Mother|Jarvis
Quel film de Justine Triet a reçu la Palme d’or 2023 ?|Anatomie d’une chute|Titane|Les Misérables|Amour
Quelle réalisatrice a reçu la Palme d’or 2021 pour « Titane » ?|Julia Ducournau|Céline Sciamma|Justine Triet|Agnès Varda
Quel film de Michael Haneke a reçu la Palme d’or 2012 ?|Amour|Le Ruban blanc|Caché|Funny Games
Quel acteur prête sa voix à Woody dans la version originale de « Toy Story » ?|Tom Hanks|Tim Allen|Billy Crystal|Robin Williams
## mus 2
Quel groupe a sorti l’album « The Dark Side of the Moon » ?|Pink Floyd|Led Zeppelin|The Doors|Genesis
Qui chante « Purple Rain » ?|Prince|Michael Jackson|David Bowie|Stevie Wonder
Quel artiste a incarné le personnage de Ziggy Stardust ?|David Bowie|Elton John|Freddie Mercury|Lou Reed
Quelle chanteuse a chanté « Paroles, paroles » avec Alain Delon ?|Dalida|Sheila|Sylvie Vartan|France Gall
Qui chante « Le Sud » ?|Nino Ferrer|Michel Delpech|Joe Dassin|Julien Clerc
Quel chanteur a créé « Comme d’habitude », devenue « My Way » ?|Claude François|Johnny Hallyday|Michel Sardou|Charles Aznavour
Qui chante « Les Lacs du Connemara » ?|Michel Sardou|Johnny Hallyday|Julien Clerc|Alain Souchon
Quel chanteur a écrit « Les Copains d’abord » ?|Georges Brassens|Jacques Brel|Renaud|Léo Ferré
Qui chante « Mistral gagnant » ?|Renaud|Alain Souchon|Francis Cabrel|Jean-Jacques Goldman
Qui chante « L’Aziza » ?|Daniel Balavoine|Michel Berger|Jean-Jacques Goldman|Étienne Daho
Quel groupe français a chanté « L’Aventurier » ?|Indochine|Téléphone|Noir Désir|Louise Attaque
Qui a représenté la France à l’Eurovision 2021 avec « Voilà » ?|Barbara Pravi|Amir|Patricia Kaas|Slimane
Quel instrument à vent en bois se joue avec une anche double ?|Le hautbois|La clarinette|La flûte traversière|Le saxophone
Quel compositeur a écrit « Le Lac des cygnes » ?|Tchaïkovski|Stravinsky|Rachmaninov|Prokofiev
Quel compositeur a écrit l’opéra « Carmen » ?|Georges Bizet|Giuseppe Verdi|Jules Massenet|Charles Gounod
Quel compositeur italien a écrit « La Traviata » ?|Verdi|Puccini|Rossini|Vivaldi
Quel est le plus grand instrument de la famille des cordes frottées ?|La contrebasse|Le violoncelle|L’alto|Le violon
Qui a écrit et chanté « Je l’aime à mourir » ?|Francis Cabrel|Jean-Jacques Goldman|Alain Souchon|Laurent Voulzy
Quel groupe a chanté « Highway to Hell » ?|AC/DC|Metallica|Iron Maiden|Kiss
Quel pays a remporté l’Eurovision 2023 ?|La Suède|La Finlande|L’Italie|L’Ukraine
Quel musicien de jazz était surnommé « Satchmo » ?|Louis Armstrong|Duke Ellington|Miles Davis|Dizzy Gillespie
## mus 3
Quel compositeur a écrit l’opéra « Les Noces de Figaro » ?|Mozart|Rossini|Haydn|Verdi
Combien de symphonies Beethoven a-t-il achevées ?|9|7|12|5
Quel compositeur a écrit « La Mer » ?|Claude Debussy|Maurice Ravel|Erik Satie|Gabriel Fauré
Quel compositeur a écrit les « Gymnopédies » ?|Erik Satie|Claude Debussy|Francis Poulenc|Maurice Ravel
Quel compositeur russe a écrit « Le Sacre du printemps » ?|Igor Stravinsky|Sergueï Prokofiev|Modeste Moussorgski|Nikolaï Rimski-Korsakov
Quel compositeur a écrit pour piano « Tableaux d’une exposition » ?|Modeste Moussorgski|Alexandre Borodine|Piotr Tchaïkovski|Mili Balakirev
Quel compositeur a écrit l’opéra « La Bohème » ?|Giacomo Puccini|Giuseppe Verdi|Gaetano Donizetti|Vincenzo Bellini
Quel compositeur a écrit l’oratorio « Le Messie » (1741) ?|Haendel|Bach|Vivaldi|Purcell
Combien de notes compte une gamme chromatique ?|12|7|8|10
Quelle clé sert à noter les sons graves, comme la main gauche au piano ?|La clé de fa|La clé de sol|La clé d’ut|La clé de la
Quel est le vrai nom de Johnny Hallyday ?|Jean-Philippe Smet|Jean-Pierre Smet|Philippe Hallet|Jean-Paul Smets
Quel est le vrai nom de Stromae ?|Paul Van Haver|Paul Verhaegen|Pierre Vanhove|Paul Van Dyck
Quel est le vrai nom de Serge Gainsbourg ?|Lucien Ginsburg|Serge Ginzberg|Lucien Gainsbar|Samuel Ginsberg
Dans quel groupe Jean-Jacques Goldman a-t-il chanté avant sa carrière solo ?|Taï Phong|Téléphone|Les Variations|Il était une fois
Quel groupe de rock a été formé autour de Bertrand Cantat ?|Noir Désir|Téléphone|Louise Attaque|Indochine
Quel grand festival se tient chaque été à Carhaix ?|Les Vieilles Charrues|Les Eurockéennes|Rock en Seine|Le Hellfest
Dans quelle ville se tient le Hellfest ?|Clisson|Belfort|Carhaix|Bourges
Quel saxophoniste a enregistré l’album « A Love Supreme » ?|John Coltrane|Charlie Parker|Sonny Rollins|Stan Getz
Quel guitariste manouche jouait malgré deux doigts paralysés à la main gauche ?|Django Reinhardt|Biréli Lagrène|Stéphane Grappelli|Thomas Dutronc
Quel violoniste jouait avec Django Reinhardt dans le Quintette du Hot Club de France ?|Stéphane Grappelli|Didier Lockwood|Jean-Luc Ponty|Ivry Gitlis
Combien de cordes a un violon ?|4|5|6|3
Quel compositeur a écrit « Le Carnaval des animaux » ?|Camille Saint-Saëns|Maurice Ravel|Paul Dukas|Hector Berlioz
## sport 2
Combien de joueurs compte une équipe de rugby à XIII sur le terrain ?|13|15|11|12
Quel pays surnomme son équipe de football « les Diables rouges » ?|La Belgique|L’Espagne|La Suisse|Le Portugal
Comment s’appelle la danse des All Blacks avant les matchs ?|Le haka|Le siva tau|La capoeira|Le tamouré
Qui a marqué deux buts en finale de la Coupe du monde 1998 ?|Zinédine Zidane|Thierry Henry|Emmanuel Petit|Lilian Thuram
Quel joueur français a reçu le Ballon d’or 2022 ?|Karim Benzema|Kylian Mbappé|Antoine Griezmann|N’Golo Kanté
Quel club français a remporté la Ligue des champions en 1993 ?|L’Olympique de Marseille|Le Paris Saint-Germain|L’AS Monaco|Les Girondins de Bordeaux
Quel Français a remporté Roland-Garros en 1983 ?|Yannick Noah|Henri Leconte|Guy Forget|Gaël Monfils
Sur quelle surface se joue Wimbledon ?|Le gazon|La terre battue|Le dur|La moquette
Quel sport d’hiver combine ski de fond et tir à la carabine ?|Le biathlon|Le combiné nordique|Le skeleton|Le slalom
Combien d’épreuves compte le décathlon ?|10|7|5|12
Quelles sont les trois armes de l’escrime ?|Fleuret, épée, sabre|Fleuret, glaive, sabre|Épée, dague, sabre|Fleuret, épée, lance
Quel pays a remporté le plus de Coupes du monde de football ?|Le Brésil|L’Allemagne|L’Italie|L’Argentine
Combien de temps dure un match de rugby, hors prolongations ?|80 minutes|90 minutes|70 minutes|60 minutes
Comment s’appelle la finale du championnat de football américain (NFL) ?|Le Super Bowl|Les World Series|Le Final Four|La Stanley Cup
Quelle ville accueille les Jeux olympiques d’été de 2028 ?|Los Angeles|Brisbane|Tokyo|Rome
Quel pilote britannique a remporté 7 titres de champion du monde de F1 ?|Lewis Hamilton|Jenson Button|Nigel Mansell|Damon Hill
Dans quel sport s’illustre Antoine Dupont ?|Le rugby|Le football|Le handball|Le cyclisme
Quel maillot porte le meilleur grimpeur du Tour de France ?|Le maillot à pois rouges|Le maillot vert|Le maillot jaune|Le maillot blanc
Combien de temps dure un quart-temps en NBA ?|12 minutes|10 minutes|15 minutes|20 minutes
Quel sport pratique Simone Biles ?|La gymnastique|L’athlétisme|La natation|Le plongeon
Quel boxeur disait « Vole comme le papillon, pique comme l’abeille » ?|Mohamed Ali|Mike Tyson|Joe Frazier|George Foreman
## sport 3
Quelle Française a remporté le 400 m olympique en 1992 puis le doublé 200-400 m en 1996 ?|Marie-José Pérec|Christine Arron|Muriel Hurtis|Eunice Barber
Quel biathlète français compte 5 titres olympiques ?|Martin Fourcade|Quentin Fillon Maillet|Raphaël Poirée|Simon Fourcade
Quel céiste français est triple champion olympique de slalom ?|Tony Estanguet|Denis Gargaud|Martin Braud|Benjamin Boukpeti
Quel est le seul joueur à avoir gagné trois Coupes du monde de football ?|Pelé|Diego Maradona|Franz Beckenbauer|Ronaldo
Qui a reçu le premier Ballon d’or, en 1956 ?|Stanley Matthews|Alfredo Di Stéfano|Raymond Kopa|Ferenc Puskás
Quel Français a reçu le Ballon d’or 1958 ?|Raymond Kopa|Just Fontaine|Michel Platini|Jean-Pierre Papin
Combien de buts Just Fontaine a-t-il marqués à la Coupe du monde 1958 ?|13|10|11|15
Combien de Ballons d’or Michel Platini a-t-il remportés ?|3|1|2|4
Quel Français a été champion olympique du 50 m nage libre en 2012 ?|Florent Manaudou|Alain Bernard|Frédérick Bousquet|Yannick Agnel
Quel coureur belge était surnommé « le Cannibale » ?|Eddy Merckx|Tom Boonen|Philippe Gilbert|Wout van Aert
Quel est le plus ancien marathon encore couru chaque année ?|Le marathon de Boston|Le marathon de New York|Le marathon de Londres|Le marathon de Paris
Quelle est la hauteur d’un filet de tennis en son centre ?|0,914 m|1,07 m|0,80 m|1,20 m
Combien de points vaut un drop au rugby à XV ?|3|2|5|1
Combien de points vaut une transformation au rugby à XV ?|2|3|1|5
En quelle année ont eu lieu les premiers Jeux olympiques modernes ?|1896|1900|1888|1912
Dans quelle ville se sont tenus les premiers Jeux olympiques modernes ?|Athènes|Paris|Londres|Olympie
Qui a fondé les Jeux olympiques modernes ?|Pierre de Coubertin|Jules Rimet|Henri Delaunay|Avery Brundage
Quel trophée remporte le vainqueur de la Coupe du monde de rugby ?|La Coupe Webb-Ellis|Le Bouclier de Brennus|La Coupe Jules-Rimet|La Calcutta Cup
Quel pays a remporté le plus de Coupes du monde de rugby ?|L’Afrique du Sud|La Nouvelle-Zélande|L’Australie|L’Angleterre
Quel cycliste français a remporté le Tour de France 1964, son cinquième ?|Jacques Anquetil|Louison Bobet|Raymond Poulidor|Bernard Hinault
Combien de joueurs compte une équipe de football australien sur le terrain ?|18|15|11|13
Combien de temps dure un match de handball, hors prolongations ?|60 minutes|40 minutes|80 minutes|90 minutes
## mots 2
Que signifie « mettre son grain de sel » ?|Donner son avis sans y être invité|Cuisiner|Exagérer|Être radin
Que signifie « donner sa langue au chat » ?|Renoncer à deviner|Se taire|Mentir|Parler trop
Que signifie « en faire tout un fromage » ?|Exagérer l’importance d’une chose|Adorer le fromage|Cuisiner un plat|Gagner beaucoup
Que signifie « se faire rouler dans la farine » ?|Se faire tromper|Faire un gâteau|Tomber|Gagner
Que signifie « couper la poire en deux » ?|Faire un compromis|Partager un dessert|Se disputer|Tricher
Que signifie « faire la sourde oreille » ?|Faire semblant de ne pas entendre|Être sourd|Écouter attentivement|Chuchoter
Quelle est la nature du mot « et » ?|Une conjonction de coordination|Un adverbe|Une préposition|Un pronom
Combien de lettres compte « anticonstitutionnellement » ?|25|23|21|27
Lequel de ces mots s’écrit avec un tréma ?|Noël|Fête|Hôpital|Élève
À quel temps est conjugué « nous fûmes » ?|Passé simple|Imparfait|Plus-que-parfait|Futur antérieur
Quelle est la bonne orthographe ?|Accueil|Acceuil|Accueuil|Acueil
Lequel de ces mots est bien écrit ?|Rhinocéros|Rinocéros|Rhinocérros|Rhynocéros
Comment appelle-t-on des mots qui se prononcent pareil mais s’écrivent différemment, comme « vert » et « verre » ?|Des homophones|Des synonymes|Des antonymes|Des paronymes
Comment appelle-t-on des mots de sens contraire ?|Des antonymes|Des synonymes|Des homonymes|Des paronymes
De quelle langue vient le mot « algèbre » ?|L’arabe|Le grec|Le latin|L’hébreu
Que signifie le préfixe « hydro- » ?|Eau|Feu|Terre|Air
Que signifie « tourner autour du pot » ?|Ne pas aller droit au but|Cuisiner lentement|Danser|Chercher quelque chose
Que signifie « jeter l’éponge » ?|Abandonner|Faire le ménage|Se mettre en colère|Gaspiller
Que signifie « avoir du pain sur la planche » ?|Avoir beaucoup de travail|Être boulanger|Avoir faim|Être riche
Quel est le pluriel de « travail » ?|Travaux|Travails|Travaus|Travailles
Que signifie « procrastiner » ?|Remettre à plus tard|Se dépêcher|Exagérer|Se plaindre
## mots 3
Que signifie « pusillanime » ?|Qui manque de courage|Qui est minuscule|Qui est très généreux|Qui parle beaucoup
Que désigne un « thuriféraire » au sens figuré ?|Un flatteur|Un voleur|Un médecin|Un menteur
Que signifie « ubuesque » ?|Absurde et grotesque|Très ancien|Très riche|Discret
Que signifie « callipyge » ?|Qui a de belles fesses|Qui a une belle voix|Qui écrit bien|Qui a de beaux cheveux
Que désigne un « sycophante » ?|Un délateur|Un musicien|Un philosophe|Un pâtissier
Que signifie « vergogne » dans « sans vergogne » ?|La honte|La vigueur|La prudence|La politesse
Que signifie « atrabilaire » ?|D’humeur irritable|Très gourmand|Très bavard|Très peureux
Que désigne la « sérendipité » ?|Le fait de trouver par hasard ce qu’on ne cherchait pas|Le calme intérieur|La chance au jeu|Une maladie rare
Qu’est-ce qu’un « palimpseste » ?|Un manuscrit effacé puis réécrit|Un poème en vers libres|Un mot à l’envers|Une danse ancienne
Comment appelle-t-on une figure de style qui exagère ?|Une hyperbole|Une litote|Une métaphore|Une anaphore
Quelle figure de style est « Va, je ne te hais point » (dire moins pour suggérer plus) ?|Une litote|Une hyperbole|Un oxymore|Une antithèse
Comment appelle-t-on l’association de deux mots contraires, comme « obscure clarté » ?|Un oxymore|Une litote|Un pléonasme|Une métonymie
Comment appelle-t-on la répétition d’un mot en début de vers ou de phrase ?|Une anaphore|Une allitération|Une ellipse|Une hyperbole
Quelle figure est « Pour qui sont ces serpents qui sifflent sur vos têtes » (répétition du son « s ») ?|Une allitération|Une assonance|Une anaphore|Une antithèse
Comment appelle-t-on l’expression « monter en haut » ?|Un pléonasme|Un oxymore|Une litote|Un euphémisme
Combien de syllabes compte un alexandrin ?|12|10|8|14
Combien de vers compte un sonnet ?|14|12|10|16
Quel accord est correct ?|Les robes que j’ai achetées|Les robes que j’ai acheté|Les robes que j’ai achetés|Les robes que j’ai achetée
Quel est le participe passé du verbe « clore » ?|Clos|Cloru|Cloré|Cloit
Quelle est la bonne forme du subjonctif ?|Il faut que nous croyions|Il faut que nous croyons|Il faut que nous croyiions|Il faut que nous croirions
Lequel de ces noms est masculin ?|Astérisque|Espèce|Oasis|Épithète
Lequel de ces noms est féminin ?|Échappatoire|Pétale|Tentacule|Haltère
## cuis 2
Quel fromage italien entre dans le tiramisu ?|Le mascarpone|La ricotta|La mozzarella|Le gorgonzola
De quel pays vient le goulash ?|La Hongrie|La Pologne|L’Autriche|La Roumanie
Quel plat marocain mijote dans un plat en terre à couvercle conique ?|Le tajine|Le couscous|La pastilla|La harira
Quelle soupe vietnamienne de nouilles au bouillon parfumé est célèbre dans le monde ?|Le phở|Le bo bun|Le nem|Le banh mi
De quel pays vient le kimchi ?|La Corée|Le Japon|La Chine|La Thaïlande
Avec quelle céréale fait-on la polenta ?|Le maïs|Le blé|Le riz|Le seigle
Quelle farine utilise-t-on pour les galettes bretonnes ?|La farine de sarrasin|La farine de blé|La farine de maïs|La farine de châtaigne
Quel fromage normand a la forme d’un cœur ?|Le neufchâtel|Le camembert|Le livarot|Le pont-l’évêque
Quelle épice donne sa couleur jaune au curry ?|Le curcuma|Le safran|Le paprika|Le gingembre
Quelle épice provient de l’écorce d’un arbre ?|La cannelle|Le poivre|La muscade|Le clou de girofle
Quel fruit garnit le clafoutis traditionnel ?|La cerise|La pomme|La fraise|La poire
Quel dessert italien signifie « tire-moi vers le haut » ?|Le tiramisu|La panna cotta|Le cannolo|Le zabaglione
Quel gâteau alsacien en forme de couronne contient des raisins secs ?|Le kouglof|Le baeckeoffe|La forêt-noire|Le bredele
Quelle petite pâtisserie bordelaise est parfumée au rhum et à la vanille ?|Le cannelé|La madeleine|Le financier|Le macaron
Quelle ville est célèbre pour ses calissons ?|Aix-en-Provence|Nice|Montélimar|Toulouse
Quelle ville est célèbre pour son nougat ?|Montélimar|Aix-en-Provence|Nancy|Carcassonne
Quelle préparation provençale mêle olives, câpres et anchois ?|La tapenade|L’aïoli|La rouille|Le pistou
Quel poisson est utilisé dans la brandade de Nîmes ?|La morue|Le saumon|Le thon|La sardine
Avec quel lait fabrique-t-on le roquefort ?|Du lait de brebis|Du lait de vache|Du lait de chèvre|Du lait de bufflonne
Quel alcool est fabriqué à partir de baies de genièvre ?|Le gin|Le rhum|La tequila|Le cognac
Quel alcool est fabriqué à partir de canne à sucre ?|Le rhum|La vodka|Le whisky|Le gin
## cuis 3
Quelle ville est célèbre pour ses madeleines ?|Commercy|Dijon|Nancy|Bordeaux
Combien de bouteilles de 75 cl contient un magnum ?|2|4|3|6
Combien de bouteilles de 75 cl contient un jéroboam en Champagne ?|4|2|6|8
Quel cépage blanc est à la base du chablis ?|Le chardonnay|Le sauvignon|Le riesling|Le chenin
Quel cépage rouge est roi en Bourgogne ?|Le pinot noir|Le gamay|Le cabernet sauvignon|Le merlot
Dans quelle région produit-on le vin jaune ?|Le Jura|L’Alsace|La Savoie|La Loire
Quel fromage file dans l’aligot ?|La tomme fraîche|Le comté|Le roquefort|Le reblochon
Qu’est-ce que la « mirepoix » en cuisine ?|Un mélange de légumes taillés en dés|Une sauce au vin|Une pâte à frire|Un fromage
Qu’est-ce qu’un « roux » en cuisine ?|Un mélange de beurre et de farine cuits|Une sauce tomate|Un bouillon de bœuf|Un caramel
Que signifie « blanchir » des légumes ?|Les plonger brièvement dans l’eau bouillante|Les éplucher|Les passer au vinaigre blanc|Les mixer
Quelle sauce mère se prépare avec un fond brun ?|La sauce espagnole|La béchamel|La hollandaise|Le velouté
Quel chef lyonnais a donné son nom à un concours mondial de cuisine ?|Paul Bocuse|Alain Ducasse|Pierre Gagnaire|Michel Guérard
Avec quel fruit fait-on le kirsch ?|La cerise|La prune|La poire|La framboise
Quelle région produit l’armagnac ?|La Gascogne|La Charente|La Normandie|L’Alsace
Quelle région produit le cognac ?|La Charente|La Gascogne|La Bourgogne|Le Bordelais
De quel pays vient le fromage manchego ?|L’Espagne|L’Italie|Le Portugal|La Grèce
De quel pays vient le gouda ?|Les Pays-Bas|La Belgique|Le Danemark|La Suisse
Quel est l’ingrédient principal du baba ganoush ?|L’aubergine|Les pois chiches|La courgette|Le poivron
Qu’est-ce que le wasabi ?|Une racine de la famille du raifort|Une algue|Un poisson|Un champignon
Comment s’appelle l’algue qui enveloppe les makis ?|Le nori|Le wakamé|Le kombu|La spiruline
Quel riz italien est le plus utilisé pour le risotto ?|L’arborio|Le basmati|Le thaï|Le riz noir
Quel est le principal ingrédient de la sauce gribiche ?|L’œuf dur|La tomate|Le fromage blanc|L’avocat
## art 2
Qui a écrit « Le Cid » ?|Pierre Corneille|Jean Racine|Molière|Voltaire
Qui a écrit « Phèdre » ?|Jean Racine|Pierre Corneille|Molière|Marivaux
Qui a écrit « Candide » ?|Voltaire|Jean-Jacques Rousseau|Denis Diderot|Montesquieu
Qui a écrit « Gargantua » ?|François Rabelais|Michel de Montaigne|Pierre de Ronsard|François Villon
Quel philosophe a écrit « Je pense, donc je suis » ?|René Descartes|Blaise Pascal|Voltaire|Jean-Paul Sartre
Qui a écrit « La Gloire de mon père » ?|Marcel Pagnol|Jean Giono|Alphonse Daudet|Marcel Aymé
Qui a écrit « Les Lettres de mon moulin » ?|Alphonse Daudet|Marcel Pagnol|Jean Giono|Frédéric Mistral
Qui a écrit « Le Fantôme de l’Opéra » ?|Gaston Leroux|Maurice Leblanc|Jules Verne|Victor Hugo
Qui a écrit « Frankenstein » ?|Mary Shelley|Bram Stoker|Edgar Allan Poe|Jane Austen
Qui a écrit « Orgueil et Préjugés » ?|Jane Austen|Charlotte Brontë|Virginia Woolf|Mary Shelley
Qui a écrit « Le Hobbit » ?|J. R. R. Tolkien|C. S. Lewis|J. K. Rowling|George R. R. Martin
Qui a écrit « L’Île au trésor » ?|Robert Louis Stevenson|Daniel Defoe|Jules Verne|Jack London
Qui a écrit « Charlie et la Chocolaterie » ?|Roald Dahl|Lewis Carroll|Enid Blyton|Dr Seuss
Qui a peint « Guernica » ?|Pablo Picasso|Salvador Dalí|Joan Miró|Francisco de Goya
Qui a peint « La Liberté guidant le peuple » ?|Eugène Delacroix|Jacques-Louis David|Théodore Géricault|Gustave Courbet
Qui a peint « La Naissance de Vénus » ?|Botticelli|Raphaël|Titien|Michel-Ange
Quel peintre belge a écrit « Ceci n’est pas une pipe » sous une pipe ?|René Magritte|Paul Delvaux|James Ensor|Salvador Dalí
Qui a créé les Schtroumpfs ?|Peyo|André Franquin|Albert Uderzo|Hergé
Qui a créé « Gaston Lagaffe » ?|André Franquin|Hergé|Morris|Peyo
Comment s’appelle le capitaine ami de Tintin ?|Haddock|Crochet|Nemo|Achab
Qui a écrit « Notre-Dame de Paris » ?|Victor Hugo|Alexandre Dumas|Émile Zola|Honoré de Balzac
## art 3
Qui a écrit « Les Liaisons dangereuses » ?|Choderlos de Laclos|Marivaux|Voltaire|Beaumarchais
Qui a écrit « Le Mariage de Figaro » ?|Beaumarchais|Molière|Marivaux|Alfred de Musset
Qui a écrit les « Essais » au XVIe siècle ?|Michel de Montaigne|François Rabelais|Blaise Pascal|René Descartes
Qui a écrit « L’Amant », prix Goncourt 1984 ?|Marguerite Duras|Annie Ernaux|Françoise Sagan|Marguerite Yourcenar
Quelle écrivaine française a reçu le prix Nobel de littérature 2022 ?|Annie Ernaux|Marguerite Duras|Amélie Nothomb|Leïla Slimani
Quelle femme a été la première élue à l’Académie française, en 1980 ?|Marguerite Yourcenar|Simone de Beauvoir|Colette|Simone Veil
Qui a écrit « Les Chants de Maldoror » ?|Lautréamont|Arthur Rimbaud|Gérard de Nerval|Alfred Jarry
Qui a écrit « Ubu roi » ?|Alfred Jarry|Eugène Ionesco|Samuel Beckett|Jean Cocteau
Qui a écrit « En attendant Godot » ?|Samuel Beckett|Eugène Ionesco|Jean Genet|Jean Anouilh
Qui a écrit la pièce « Rhinocéros » (1959) ?|Eugène Ionesco|Samuel Beckett|Jean-Paul Sartre|Albert Camus
Qui a écrit « Le Grand Meaulnes » ?|Alain-Fournier|Raymond Radiguet|André Gide|Romain Rolland
Qui a écrit « Voyage au bout de la nuit » ?|Louis-Ferdinand Céline|André Malraux|Jean Giono|Henry de Montherlant
Qui a écrit « La Condition humaine » ?|André Malraux|Albert Camus|Antoine de Saint-Exupéry|Jean-Paul Sartre
Qui a écrit « Cent ans de solitude » ?|Gabriel García Márquez|Jorge Luis Borges|Pablo Neruda|Mario Vargas Llosa
Qui a écrit « Guerre et Paix » ?|Léon Tolstoï|Fiodor Dostoïevski|Anton Tchekhov|Ivan Tourgueniev
Qui a écrit « Crime et Châtiment » ?|Fiodor Dostoïevski|Léon Tolstoï|Nicolas Gogol|Alexandre Pouchkine
Qui a écrit « La Divine Comédie » ?|Dante|Pétrarque|Boccace|Machiavel
Qui a écrit « Le Prince » (1532) ?|Machiavel|Dante|Érasme|Thomas More
Qui a peint « Le Radeau de La Méduse » ?|Théodore Géricault|Eugène Delacroix|Jacques-Louis David|Jean-Auguste-Dominique Ingres
Qui a peint « Le Sacre de Napoléon » ?|Jacques-Louis David|Jean-Auguste-Dominique Ingres|Eugène Delacroix|Antoine-Jean Gros
Quel tableau de Claude Monet a donné son nom à l’impressionnisme ?|Impression, soleil levant|Les Nymphéas|La Gare Saint-Lazare|Les Coquelicots
Quel peintre post-impressionniste a fini sa vie en Polynésie ?|Paul Gauguin|Paul Cézanne|Henri de Toulouse-Lautrec|Georges Seurat
Qui a peint « Un dimanche après-midi à l’île de la Grande Jatte » en pointillisme ?|Georges Seurat|Paul Signac|Camille Pissarro|Henri Matisse
Quel architecte a conçu la pyramide du Louvre ?|Ieoh Ming Pei|Jean Nouvel|Renzo Piano|Le Corbusier
## cult 2
Combien d’arêtes a un cube ?|12|8|6|10
Quel nombre s’écrit MMXXIV en chiffres romains ?|2024|2014|2026|1044
Combien d’heures compte une semaine ?|168|144|172|160
Quelle fête célèbre-t-on le 2 février avec des crêpes ?|La Chandeleur|Mardi gras|L’Épiphanie|La Toussaint
Quelles sont les couleurs du drapeau allemand ?|Noir, rouge, or|Noir, blanc, rouge|Rouge, blanc, bleu|Noir, jaune, vert
Quelle est la monnaie de l’Inde ?|La roupie|Le yuan|Le dinar|Le baht
Combien de dominos compte un jeu classique double-six ?|28|24|32|36
Quel coup d’échecs fait bouger le roi et une tour en même temps ?|Le roque|L’échec et mat|Le pat|La prise en passant
Que signifie « RSVP » sur une invitation ?|Répondez s’il vous plaît|Rendez-vous sans prévenir|Réservé sur vos places|Rien sans votre présence
Quel est le numéro d’appel d’urgence européen ?|112|911|115|999
Quel numéro appelle-t-on pour joindre le SAMU en France ?|15|17|18|115
Combien de cases compte un damier de dames internationales ?|100|64|81|144
Quelle pièce d’échecs se déplace en forme de L ?|Le cavalier|Le fou|La tour|La dame
Combien de feuilles a le trèfle porte-bonheur ?|4|3|5|6
Quel est le plus petit nombre premier ?|2|1|0|3
Combien font 2 puissance 10 ?|1 024|1 000|512|2 048
Comment appelle-t-on les 50 ans de mariage ?|Les noces d’or|Les noces d’argent|Les noces de diamant|Les noces de platine
Comment appelle-t-on les 25 ans de mariage ?|Les noces d’argent|Les noces d’or|Les noces de cristal|Les noces de perle
Combien de zéros compte un milliard ?|9|6|12|8
Quel monument parisien abrite le tombeau de Napoléon ?|Les Invalides|Le Panthéon|L’Arc de triomphe|La Madeleine
Quel jeu de cartes utilise des « atouts » numérotés et « l’Excuse » ?|Le tarot|La belote|Le bridge|Le poker
## cult 3
Comment appelle-t-on les 60 ans de mariage ?|Les noces de diamant|Les noces d’or|Les noces de platine|Les noces de chêne
Combien de faces a un dodécaèdre ?|12|10|20|8
Combien font 13 × 17 ?|221|211|231|201
Quelle est la racine carrée de 625 ?|25|15|35|45
Comment appelle-t-on un polygone à 12 côtés ?|Un dodécagone|Un décagone|Un hendécagone|Un icosagone
Que signifie le sigle « SNCF » ?|Société nationale des chemins de fer français|Service national de circulation ferroviaire|Société nouvelle des chemins de fer|Syndicat national des cheminots français
Combien d’étoiles compte le drapeau de la Chine ?|5|1|4|6
Quel pays a un drapeau qui n’est pas rectangulaire ?|Le Népal|Le Bhoutan|Le Japon|Le Vatican
Quels sont les deux pays au drapeau carré ?|La Suisse et le Vatican|La Suisse et le Népal|Le Vatican et Monaco|Le Danemark et la Suisse
Quelle œuvre sert d’hymne européen ?|L’« Ode à la joie » de Beethoven|« Le Beau Danube bleu » de Strauss|Le « Boléro » de Ravel|« La Marseillaise »
Combien de lettres compte l’alphabet grec ?|24|26|22|28
Quelle est la dernière lettre de l’alphabet grec ?|Oméga|Zêta|Psi|Epsilon
Quel animal du zodiaque chinois correspond à l’année 2024 ?|Le Dragon|Le Serpent|Le Lapin|Le Tigre
Quelle est la valeur arrondie du nombre d’or ?|1,618|3,141|2,718|1,414
Combien vaut 0! (factorielle de zéro) ?|1|0|Rien, ce n’est pas défini|10
Combien y a-t-il de nombres premiers inférieurs à 20 ?|8|6|7|9
Combien de secondes compte une journée ?|86 400|36 000|72 000|100 000
Combien de points vaut le valet d’atout à la belote ?|20|14|11|10
Combien de points vaut le 9 d’atout à la belote ?|14|20|9|0
Combien de cartes reçoit chaque joueur au début d’une partie de belote, avant la donne complémentaire ?|5|8|6|3
Quel organisme international siège à Genève et gère la santé publique mondiale ?|L’OMS|L’UNESCO|L’OTAN|Le FMI
Où siège l’UNESCO ?|À Paris|À Genève|À New York|À Bruxelles
## tech 2
Comment appelle-t-on le symbole « & » ?|L’esperluette|L’arobase|Le tilde|La barre oblique
Quel raccourci annule la dernière action sous Windows ?|Ctrl + Z|Ctrl + Y|Ctrl + A|Ctrl + S
Qui a cofondé Google avec Larry Page ?|Sergey Brin|Steve Wozniak|Paul Allen|Eric Schmidt
Quel animal est la mascotte de Linux ?|Un manchot|Un renard|Un éléphant|Un chat
Quel navigateur a pour logo un renard enroulé autour d’un globe ?|Firefox|Chrome|Safari|Edge
Quelle plateforme de streaming musical est française ?|Deezer|Spotify|Tidal|SoundCloud
Quelle entreprise a créé ChatGPT ?|OpenAI|Google|Microsoft|Meta
Que désigne la « RAM » d’un ordinateur ?|La mémoire vive|Le disque dur|Le processeur|La carte graphique
Quelle console portable Nintendo est sortie en 1989 ?|La Game Boy|La Game Gear|La Nintendo DS|La PSP
Quelle console Nintendo de 2006 détectait les mouvements des manettes ?|La Wii|La Switch|La GameCube|La DS
Dans quel jeu vidéo incarne-t-on des criminels à Los Santos ?|GTA V|Watch Dogs|Mafia|Saints Row
Quel jeu mobile consiste à lancer des oiseaux sur des cochons ?|Angry Birds|Flappy Bird|Cut the Rope|Fruit Ninja
Quel jeu de Riot Games oppose deux équipes de cinq « champions » ?|League of Legends|Dota 2|Overwatch|Smite
Quelle société japonaise édite la série « Final Fantasy » ?|Square Enix|Capcom|Konami|Bandai Namco
Comment s’appelle la princesse que Mario doit souvent sauver ?|Peach|Zelda|Daisy|Harmonie
Comment appelle-t-on un faux message qui cherche à voler vos identifiants ?|L’hameçonnage|Le spam|Le cookie|Le streaming
Quelle entreprise a créé le système iOS ?|Apple|Google|Microsoft|Samsung
Quelle plateforme de streaming de jeux vidéo appartient à Amazon ?|Twitch|YouTube Gaming|Kick|Discord
Comment s’appelle le petit fichier qu’un site enregistre dans votre navigateur ?|Un cookie|Un biscuit|Un patch|Un pixel
Quelle entreprise a racheté Instagram en 2012 ?|Facebook|Google|Twitter|Snapchat
Quelle entreprise finlandaise dominait le marché du téléphone portable au début des années 2000 ?|Nokia|Ericsson|Motorola|Siemens
## tech 3
En quelle année la première PlayStation est-elle sortie au Japon ?|1994|1996|1992|1998
En quelle année Google a-t-il été fondé ?|1998|1994|2001|2004
Quel langage de programmation doit son nom à une troupe d’humoristes britanniques ?|Python|Ruby|Java|Perl
Qui est considérée comme la première programmeuse de l’histoire ?|Ada Lovelace|Grace Hopper|Margaret Hamilton|Hedy Lamarr
Quel mathématicien britannique a contribué à casser le code Enigma ?|Alan Turing|John von Neumann|Charles Babbage|Claude Shannon
Quel terminal français permettait dès 1982 de consulter l’annuaire et des services en ligne ?|Le Minitel|Le Bi-Bop|Le Tam-Tam|Le Tatoo
Combien d’octets compte un kilo-octet selon le Système international ?|1 000|1 024|100|8 000
Que signifie le « S » de « HTTPS » ?|Secure|Server|Simple|Speed
Quel a été le premier navigateur web graphique à devenir populaire, en 1993 ?|Mosaic|Netscape|Internet Explorer|Opera
Quel était le nom de Pac-Man à sa sortie au Japon ?|Puck-Man|Pakku-Man|Pac-Kun|Paku-Paku
Quel jeu vidéo d’arcade de 1972 simulait le tennis de table ?|Pong|Tennis for Two|Breakout|Spacewar!
Quel créateur japonais a imaginé Mario et Zelda ?|Shigeru Miyamoto|Hideo Kojima|Satoru Iwata|Yuji Naka
Quel créateur est derrière la série « Metal Gear Solid » ?|Hideo Kojima|Shigeru Miyamoto|Hironobu Sakaguchi|Fumito Ueda
Quel studio polonais a développé « The Witcher 3 » ?|CD Projekt Red|Techland|11 bit studios|People Can Fly
Quelle console de Sega, sortie en 1998, fut sa dernière ?|La Dreamcast|La Saturn|La Mega Drive|La Master System
Comment s’écrit le nombre 5 en binaire ?|101|110|111|100
Combien de caractères pouvait contenir un tweet avant 2017 ?|140|160|280|120
Que désigne le sigle « GPU » ?|Le processeur graphique|L’unité de puissance générale|La mémoire graphique|Le port USB général
Que signifie l’acronyme « URL » ?|Uniform Resource Locator|Universal Remote Link|Unified Routing Language|User Resource Location
Quelle cryptomonnaie a été créée par un mystérieux Satoshi Nakamoto ?|Le bitcoin|L’ether|Le dogecoin|Le litecoin
Quel jeu du studio Mojang a été racheté par Microsoft en 2014 ?|Minecraft|Roblox|Terraria|Fortnite
Que signifie « HTML » ?|HyperText Markup Language|High Tech Modern Language|Home Tool Markup Language|Hyper Transfer Mail Link
`;

  const parse = (t, lvl) => t.trim().split('\n').filter(l => l.trim()).map(l => { const a = l.split('|').map(x => x.trim()); a.lvl = lvl; return a; });
  const CATS = RAW.map(c => ({ k: c.k, nom: c.nom, e: c.e, list: parse(c.q, 1) }));
  PLUS.split(/^## /m).filter(b => b.trim()).forEach(b => {
    const nl = b.indexOf('\n'), [k, lvl] = b.slice(0, nl).trim().split(/\s+/);
    CATS.find(c => c.k === k).list.push(...parse(b.slice(nl + 1), +lvl));
  });
  const ESTS = EST.trim().split('\n').map(l => { const [q, n, u] = l.split('|'); return { q: q.trim(), n: +n, u: (u || '').trim() }; });
  const byK = Object.fromEntries(CATS.map(c => [c.k, c]));

  function get(id) {
    const [k, i] = String(id).split('.');
    if (k === 'est') { const e = ESTS[+i]; return e && { id, t: 'est', cat: 'Estimation', e: '📏', q: e.q, n: e.n, u: e.u }; }
    const c = byK[k], l = c && c.list[+i];
    return l && { id, t: 'qcm', cat: c.nom, e: c.e, q: l[0], a: l.slice(1, 5), lvl: l.lvl, libre: libreOk(l) };
  }
  // en mode « réponse libre », on écarte les questions qui n'ont de sens qu'avec des propositions
  function libreOk(l) {
    const q = l[0], a = l[1];
    if (/\b(ces|ceux-ci|celles-ci|parmi)\b|^Lequel|^Laquelle|^Quel accord|bonne orthographe|bonne forme|bien écrit|^Que (signifie|veut dire|désigne)|^Qu’est-ce qu|^Comment appelle-t-on (des|un|une|l’|la|le) (mots?|figure|expression|association|répétition|faux)/i.test(q)) return false;
    return a.split(/\s+/).length <= 4 && a.length <= 28;
  }
  // lvl : 0 = tous niveaux, sinon 1 facile, 2 moyen, 3 difficile ; libre : seulement les questions jouables sans propositions
  const ids = (cats, lvl, libre) => (cats && cats.length ? cats : CATS.map(c => c.k)).filter(k => byK[k]).flatMap(k => byK[k].list.map((l, i) => (!lvl || l.lvl === lvl) && (!libre || libreOk(l)) ? k + '.' + i : null).filter(Boolean));
  const estIds = () => ESTS.map((_, i) => 'est.' + i);

  const Q = { CATS: CATS.map(c => ({ k: c.k, nom: c.nom, e: c.e, n: c.list.length })), get, ids, estIds, nEst: ESTS.length, NIV: ['Tous niveaux', 'Facile', 'Moyen', 'Difficile'] };
  root.Questions = Q;
  if (typeof module !== 'undefined') module.exports = Q;
})(typeof window !== 'undefined' ? window : globalThis);
