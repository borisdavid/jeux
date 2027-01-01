/* Qui est l’espion ? : paires de mots proches. Pour chaque manche, un mot va aux Initiés et l'autre aux Sosies (au hasard). */
(function (root) {
  const PAIRES = {
    'Cuisine': [
      ['Croissant', 'Pain au chocolat'], ['Raclette', 'Fondue'], ['Crêpe', 'Gaufre'], ['Pizza', 'Tarte flambée'], ['Burger', 'Sandwich'],
      ['Ketchup', 'Mayonnaise'], ['Miel', 'Confiture'], ['Chocolat', 'Caramel'], ['Glace', 'Sorbet'], ['Baguette', 'Brioche'],
      ['Camembert', 'Roquefort'], ['Saucisson', 'Jambon'], ['Frites', 'Chips'], ['Pâtes', 'Riz'], ['Soupe', 'Salade'],
      ['Omelette', 'Quiche'], ['Tiramisu', 'Mousse au chocolat'], ['Macaron', 'Cookie'], ['Popcorn', 'Barbe à papa'], ['Pain d’épices', 'Galette des rois'],
      ['Huître', 'Moule'], ['Saumon', 'Thon'], ['Couscous', 'Paella'], ['Lait', 'Yaourt'], ['Pomme', 'Poire'],
      ['Citron', 'Pamplemousse'], ['Fraise', 'Framboise'], ['Carotte', 'Navet'], ['Concombre', 'Courgette'], ['Banane', 'Mangue'],
      ['Sushi', 'Ramen'], ['Kebab', 'Tacos'], ['Beurre', 'Margarine'], ['Sel', 'Poivre'], ['Cerise', 'Raisin']
    ],
    'Boissons': [
      ['Café', 'Thé'], ['Bière', 'Cidre'], ['Champagne', 'Vin blanc'], ['Whisky', 'Rhum'], ['Mojito', 'Spritz'],
      ['Coca', 'Limonade'], ['Chocolat chaud', 'Cappuccino'], ['Jus d’orange', 'Smoothie'], ['Pastis', 'Vodka'], ['Tisane', 'Bouillon']
    ],
    'Maison & objets': [
      ['Lit', 'Canapé'], ['Douche', 'Baignoire'], ['Brosse à dents', 'Peigne'], ['Oreiller', 'Couverture'], ['Fourchette', 'Couteau'],
      ['Tasse', 'Verre'], ['Bougie', 'Lampe de poche'], ['Allumette', 'Briquet'], ['Ciseaux', 'Cutter'], ['Marteau', 'Tournevis'],
      ['Scotch', 'Colle'], ['Stylo', 'Crayon'], ['Cahier', 'Agenda'], ['Valise', 'Sac à dos'], ['Clé', 'Cadenas'],
      ['Miroir', 'Fenêtre'], ['Savon', 'Shampoing'], ['Parfum', 'Déodorant'], ['Réveil', 'Horloge'], ['Grenier', 'Cave'],
      ['Balcon', 'Terrasse'], ['Aspirateur', 'Balai'], ['Frigo', 'Congélateur'], ['Four', 'Micro-ondes'], ['Parapluie', 'Imperméable']
    ],
    'Vêtements': [
      ['Chaussette', 'Chausson'], ['Lunettes', 'Lentilles'], ['Montre', 'Bracelet'], ['Bague', 'Collier'], ['Écharpe', 'Cravate'],
      ['Bottes', 'Baskets'], ['Casquette', 'Bonnet'], ['Jean', 'Short'], ['Pyjama', 'Peignoir'], ['Maillot de bain', 'Combinaison de plongée'],
      ['Gants', 'Moufles'], ['Robe', 'Jupe'], ['Costume', 'Smoking'], ['Sac à main', 'Portefeuille'], ['Tongs', 'Sandales']
    ],
    'Animaux': [
      ['Lion', 'Tigre'], ['Loup', 'Renard'], ['Dauphin', 'Requin'], ['Abeille', 'Guêpe'], ['Papillon', 'Libellule'],
      ['Poule', 'Canard'], ['Cheval', 'Âne'], ['Hibou', 'Chauve-souris'], ['Grenouille', 'Crapaud'], ['Escargot', 'Limace'],
      ['Souris', 'Hamster'], ['Pingouin', 'Phoque'], ['Girafe', 'Zèbre'], ['Crocodile', 'Serpent'], ['Chat', 'Lapin'],
      ['Ours', 'Gorille'], ['Moustique', 'Mouche'], ['Baleine', 'Pieuvre'], ['Perroquet', 'Paon'], ['Vache', 'Mouton']
    ],
    'Métiers & gens': [
      ['Pompier', 'Policier'], ['Boulanger', 'Pâtissier'], ['Professeur', 'Directeur d’école'], ['Acteur', 'Chanteur'], ['Astronaute', 'Pilote'],
      ['Facteur', 'Livreur'], ['Coiffeur', 'Barbier'], ['Dentiste', 'Médecin'], ['Avocat', 'Juge'], ['Grand-mère', 'Tata'],
      ['Voisin', 'Colocataire'], ['Mariée', 'Témoin'], ['Patron', 'Collègue'], ['Chef cuisinier', 'Serveur'], ['Journaliste', 'Influenceur']
    ],
    'Lieux': [
      ['Plage', 'Piscine'], ['Montagne', 'Colline'], ['Cinéma', 'Théâtre'], ['Église', 'Château'], ['Musée', 'Bibliothèque'],
      ['Hôpital', 'Pharmacie'], ['Supermarché', 'Marché'], ['Restaurant', 'Cantine'], ['Bar', 'Boîte de nuit'], ['Prison', 'Commissariat'],
      ['Zoo', 'Aquarium'], ['Cirque', 'Fête foraine'], ['Gare', 'Aéroport'], ['Ascenseur', 'Escalator'], ['Pont', 'Tunnel'],
      ['Phare', 'Moulin'], ['Jardin', 'Parc'], ['Désert', 'Savane'], ['Forêt', 'Jungle'], ['Rivière', 'Lac'],
      ['Cascade', 'Fontaine'], ['Volcan', 'Geyser'], ['Camping', 'Hôtel'], ['Paris', 'Londres'], ['Marseille', 'Nice'],
      ['Italie', 'Espagne'], ['Venise', 'Amsterdam'], ['Tour Eiffel', 'Arc de triomphe'], ['Pyramide', 'Sphinx'], ['Statue de la Liberté', 'Big Ben']
    ],
    'Transports': [
      ['Vélo', 'Trottinette'], ['Avion', 'Hélicoptère'], ['Train', 'Métro'], ['Bus', 'Tramway'], ['Voiture', 'Moto'],
      ['Bateau', 'Sous-marin'], ['Fusée', 'Satellite'], ['Taxi', 'Ambulance'], ['Tracteur', 'Camion'], ['Montgolfière', 'Parachute'],
      ['Skate', 'Roller'], ['Ski', 'Snowboard'], ['Kayak', 'Paddle'], ['Calèche', 'Diligence'], ['Téléphérique', 'Télésiège']
    ],
    'Loisirs & sport': [
      ['Football', 'Rugby'], ['Tennis', 'Badminton'], ['Guitare', 'Violon'], ['Piano', 'Accordéon'], ['Batterie', 'Tambour'],
      ['Rap', 'Rock'], ['Opéra', 'Comédie musicale'], ['Karaoké', 'Concert'], ['Yoga', 'Pilates'], ['Boxe', 'Judo'],
      ['Natation', 'Plongée'], ['Golf', 'Mini-golf'], ['Poker', 'Belote'], ['Échecs', 'Dames'], ['Puzzle', 'Lego'],
      ['Cache-cache', 'Chat perché'], ['Toboggan', 'Balançoire'], ['Bowling', 'Billard'], ['Fléchettes', 'Pétanque'], ['Marathon', 'Triathlon'],
      ['Jeux olympiques', 'Coupe du monde'], ['Loto', 'Casino'], ['Dessin', 'Peinture'], ['Pêche', 'Chasse'], ['Escalade', 'Randonnée']
    ],
    'Fêtes & moments': [
      ['Noël', 'Nouvel An'], ['Halloween', 'Carnaval'], ['Mariage', 'Baptême'], ['Anniversaire', 'Fête des voisins'], ['Vacances', 'Week-end'],
      ['Croisière', 'Road trip'], ['Printemps', 'Automne'], ['Matin', 'Soir'], ['Rêve', 'Cauchemar'], ['Sieste', 'Grasse matinée'],
      ['Bisou', 'Câlin'], ['Rire', 'Sourire'], ['Mensonge', 'Secret'], ['Pique-nique', 'Barbecue'], ['Déménagement', 'Pendaison de crémaillère']
    ],
    'Imaginaire & écrans': [
      ['Vampire', 'Zombie'], ['Pirate', 'Viking'], ['Sorcière', 'Fée'], ['Dragon', 'Licorne'], ['Robot', 'Extraterrestre'],
      ['Ninja', 'Samouraï'], ['Chevalier', 'Mousquetaire'], ['Roi', 'Président'], ['Ange', 'Démon'], ['Père Noël', 'Lapin de Pâques'],
      ['Cendrillon', 'Blanche-Neige'], ['Batman', 'Superman'], ['Harry Potter', 'Le Seigneur des anneaux'], ['Star Wars', 'Star Trek'], ['Dracula', 'Frankenstein'],
      ['Astérix', 'Tintin'], ['Téléphone', 'Tablette'], ['Ordinateur', 'Télévision'], ['Instagram', 'TikTok'], ['Netflix', 'YouTube'],
      ['SMS', 'Email'], ['Selfie', 'Photo de classe'], ['Imprimante', 'Scanner'], ['Jeu vidéo', 'Jeu de société'], ['Podcast', 'Radio']
    ],
    'Nature & météo': [
      ['Neige', 'Grêle'], ['Lune', 'Soleil'], ['Pluie', 'Orage'], ['Arc-en-ciel', 'Aurore boréale'], ['Île', 'Presqu’île'],
      ['Diamant', 'Or'], ['Rose', 'Tulipe'], ['Sapin', 'Palmier'], ['Étoile', 'Comète'], ['Vague', 'Marée'],
      ['Sable', 'Galet'], ['Brouillard', 'Nuage'], ['Champignon', 'Mousse'], ['Plume', 'Feuille'], ['Pièce', 'Billet']
    ]
  };

  // Paires supplémentaires (ajoutées aux thèmes existants ou nouveaux thèmes)
  const PLUS = {
    'Cuisine': [
      ['Lasagnes', 'Gratin dauphinois'], ['Steak', 'Côtelette'], ['Poulet rôti', 'Dinde'], ['Pot-au-feu', 'Blanquette'], ['Ratatouille', 'Tian'],
      ['Croque-monsieur', 'Panini'], ['Hot-dog', 'Merguez'], ['Nuggets', 'Cordon bleu'], ['Purée', 'Gratin'], ['Taboulé', 'Salade de pâtes'],
      ['Éclair', 'Religieuse'], ['Mille-feuille', 'Paris-Brest'], ['Madeleine', 'Financier'], ['Chouquette', 'Profiterole'], ['Donut', 'Beignet'],
      ['Muffin', 'Cupcake'], ['Cheesecake', 'Tarte au citron'], ['Crème brûlée', 'Flan'], ['Nutella', 'Pâte à tartiner'], ['Céréales', 'Muesli'],
      ['Mozzarella', 'Burrata'], ['Comté', 'Emmental'], ['Chèvre', 'Brebis'], ['Figue', 'Datte'], ['Ananas', 'Noix de coco'],
      ['Pastèque', 'Melon'], ['Abricot', 'Pêche'], ['Myrtille', 'Cassis'], ['Kiwi', 'Litchi'], ['Orange', 'Clémentine'],
      ['Tomate', 'Poivron'], ['Pomme de terre', 'Patate douce'], ['Champignon de Paris', 'Truffe'], ['Ail', 'Oignon'], ['Brocoli', 'Chou-fleur'],
      ['Haricot vert', 'Petit pois'], ['Épinard', 'Salade verte'], ['Basilic', 'Persil'], ['Moutarde', 'Wasabi'], ['Vinaigre', 'Huile d’olive'],
      ['Crevette', 'Langoustine'], ['Homard', 'Crabe'], ['Calamar', 'Poulpe'], ['Caviar', 'Œufs de lump'], ['Foie gras', 'Pâté'],
      ['Bonbon', 'Chewing-gum'], ['Sucette', 'Guimauve'], ['Pain perdu', 'Riz au lait'], ['Pancake', 'Blini'], ['Fajitas', 'Burrito']
    ],
    'Boissons': [
      ['Eau gazeuse', 'Eau plate'], ['Sangria', 'Punch'], ['Vin rouge', 'Rosé'], ['Gin tonic', 'Vodka orange'], ['Tequila', 'Mezcal'],
      ['Bière blonde', 'Bière brune'], ['Kombucha', 'Thé glacé'], ['Milkshake', 'Frappuccino'], ['Expresso', 'Café allongé'], ['Sirop', 'Jus de fruit'],
      ['Ice tea', 'Limonade maison'], ['Vin chaud', 'Grog'], ['Cocktail', 'Mocktail'], ['Calvados', 'Cognac'], ['Lait de soja', 'Lait d’amande']
    ],
    'Maison & objets': [
      ['Table', 'Bureau'], ['Chaise', 'Tabouret'], ['Armoire', 'Commode'], ['Étagère', 'Bibliothèque'], ['Rideau', 'Volet'],
      ['Tapis', 'Paillasson'], ['Lampe', 'Lustre'], ['Ventilateur', 'Climatiseur'], ['Radiateur', 'Cheminée'], ['Sonnette', 'Interphone'],
      ['Poubelle', 'Composteur'], ['Lave-linge', 'Lave-vaisselle'], ['Fer à repasser', 'Sèche-cheveux'], ['Casserole', 'Poêle'], ['Cuillère', 'Louche'],
      ['Assiette', 'Bol'], ['Carafe', 'Bouteille'], ['Grille-pain', 'Bouilloire'], ['Cafetière', 'Théière'], ['Tire-bouchon', 'Décapsuleur'],
      ['Éponge', 'Serpillière'], ['Coussin', 'Plaid'], ['Hamac', 'Transat'], ['Cadre photo', 'Tableau'], ['Pile', 'Chargeur'],
      ['Télécommande', 'Manette'], ['Enceinte', 'Casque audio'], ['Agrafeuse', 'Trombone'], ['Calculatrice', 'Règle'], ['Gomme', 'Taille-crayon']
    ],
    'Vêtements': [
      ['Pull', 'Sweat'], ['Chemise', 'Polo'], ['Veste', 'Manteau'], ['Doudoune', 'Parka'], ['Blouson en cuir', 'Perfecto'],
      ['Ceinture', 'Bretelles'], ['Chapeau', 'Béret'], ['Talons', 'Ballerines'], ['Mocassins', 'Derbies'], ['Legging', 'Collant'],
      ['Caleçon', 'Slip'], ['Soutien-gorge', 'Brassière'], ['Débardeur', 'T-shirt'], ['Salopette', 'Combinaison'], ['Kimono', 'Toge'],
      ['Uniforme', 'Déguisement'], ['Nœud papillon', 'Foulard'], ['Boucles d’oreilles', 'Piercing'], ['Tatouage', 'Henné'], ['Perruque', 'Postiche']
    ],
    'Animaux': [
      ['Éléphant', 'Rhinocéros'], ['Hippopotame', 'Morse'], ['Kangourou', 'Lièvre'], ['Koala', 'Panda'], ['Singe', 'Lémurien'],
      ['Aigle', 'Faucon'], ['Pigeon', 'Mouette'], ['Corbeau', 'Pie'], ['Flamant rose', 'Cigogne'], ['Autruche', 'Émeu'],
      ['Cochon', 'Sanglier'], ['Chèvre', 'Lama'], ['Cerf', 'Élan'], ['Écureuil', 'Castor'], ['Hérisson', 'Porc-épic'],
      ['Tortue', 'Lézard'], ['Caméléon', 'Iguane'], ['Fourmi', 'Termite'], ['Araignée', 'Scorpion'], ['Coccinelle', 'Scarabée'],
      ['Méduse', 'Étoile de mer'], ['Langouste', 'Écrevisse'], ['Poisson rouge', 'Poisson-clown'], ['Otarie', 'Manchot'], ['Loutre', 'Ragondin'],
      ['Chien de garde', 'Chien d’aveugle'], ['Chaton', 'Chiot'], ['Poney', 'Mulet'], ['Dinosaure', 'Mammouth'], ['Panthère', 'Guépard']
    ],
    'Métiers & gens': [
      ['Plombier', 'Électricien'], ['Architecte', 'Maçon'], ['Vétérinaire', 'Éleveur'], ['Agriculteur', 'Jardinier'], ['Caissier', 'Vendeur'],
      ['Banquier', 'Comptable'], ['Informaticien', 'Hacker'], ['Scientifique', 'Inventeur'], ['Photographe', 'Caméraman'], ['Musicien', 'DJ'],
      ['Danseur', 'Acrobate'], ['Clown', 'Magicien'], ['Soldat', 'Garde du corps'], ['Détective', 'Espion'], ['Gendarme', 'Douanier'],
      ['Infirmière', 'Sage-femme'], ['Kiné', 'Ostéopathe'], ['Psychologue', 'Coach'], ['Prêtre', 'Moine'], ['Maire', 'Député'],
      ['Steward', 'Contrôleur'], ['Capitaine', 'Matelot'], ['Bébé', 'Ado'], ['Belle-mère', 'Marraine'], ['Ex', 'Crush'],
      ['Stagiaire', 'Apprenti'], ['Retraité', 'Rentier'], ['Touriste', 'Voyageur'], ['Fan', 'Groupie'], ['Arbitre', 'Entraîneur']
    ],
    'Lieux': [
      ['École', 'Lycée'], ['Université', 'Bibliothèque universitaire'], ['Bureau', 'Open space'], ['Usine', 'Entrepôt'], ['Ferme', 'Grange'],
      ['Boulangerie', 'Pâtisserie'], ['Boucherie', 'Poissonnerie'], ['Pharmacie de garde', 'Urgences'], ['Salle de sport', 'Piscine municipale'], ['Stade', 'Gymnase'],
      ['Mairie', 'Préfecture'], ['Poste', 'Banque'], ['Station-service', 'Péage'], ['Parking', 'Garage'], ['Port', 'Marina'],
      ['Plage de sable', 'Crique'], ['Station de ski', 'Refuge'], ['Grotte', 'Mine'], ['Cimetière', 'Crypte'], ['Château fort', 'Palais'],
      ['Cathédrale', 'Chapelle'], ['Mosquée', 'Synagogue'], ['Laverie', 'Pressing'], ['Salon de coiffure', 'Institut de beauté'], ['Discothèque', 'Salle de concert'],
      ['Montagne russe', 'Grande roue'], ['Parc d’attractions', 'Parc aquatique'], ['Escape game', 'Laser game'], ['Karting', 'Bowling'], ['Sauna', 'Hammam']
    ],
    'Transports': [
      ['TGV', 'TER'], ['Avion de ligne', 'Jet privé'], ['Yacht', 'Voilier'], ['Pédalo', 'Barque'], ['Jet-ski', 'Hors-bord'],
      ['Scooter', 'Mobylette'], ['Quad', 'Buggy'], ['Limousine', 'Décapotable'], ['Camping-car', 'Caravane'], ['Dépanneuse', 'Grue'],
      ['Station spatiale', 'Navette spatiale'], ['Drone', 'Avion télécommandé'], ['Monocycle', 'Tandem'], ['Luge', 'Traîneau'], ['Gondole', 'Bateau-mouche'],
      ['Autoroute', 'Nationale'], ['Rond-point', 'Feu rouge'], ['Ticket de métro', 'Carte d’embarquement'], ['Permis de conduire', 'Passeport'], ['Embouteillage', 'Grève']
    ],
    'Loisirs & sport': [
      ['Basket', 'Volley'], ['Handball', 'Water-polo'], ['Ping-pong', 'Squash'], ['Surf', 'Planche à voile'], ['Kitesurf', 'Parapente'],
      ['Équitation', 'Rodéo'], ['Escrime', 'Tir à l’arc'], ['Karaté', 'Taekwondo'], ['Lutte', 'Sumo'], ['Course à pied', 'Marche nordique'],
      ['Cyclisme', 'VTT'], ['Formule 1', 'Rallye'], ['Patinage', 'Hockey sur glace'], ['Curling', 'Bobsleigh'], ['Saut à la perche', 'Saut en hauteur'],
      ['Gymnastique', 'Trampoline'], ['Danse classique', 'Hip-hop'], ['Salsa', 'Tango'], ['Zumba', 'Aquagym'], ['Musculation', 'CrossFit'],
      ['Monopoly', 'Cluedo'], ['Uno', 'Jungle Speed'], ['Scrabble', 'Mots croisés'], ['Sudoku', 'Rubik’s cube'], ['Domino', 'Mikado'],
      ['Jardinage', 'Bricolage'], ['Tricot', 'Couture'], ['Poterie', 'Sculpture'], ['Lecture', 'Écriture'], ['Origami', 'Scrapbooking']
    ],
    'Fêtes & moments': [
      ['Saint-Valentin', 'Fête des mères'], ['Pâques', 'Chandeleur'], ['14 Juillet', 'Fête de la musique'], ['Enterrement de vie de garçon', 'Baby shower'], ['Remise de diplôme', 'Pot de départ'],
      ['Premier rendez-vous', 'Demande en mariage'], ['Lune de miel', 'Voyage de noces'], ['Rentrée scolaire', 'Fin d’année'], ['Lundi matin', 'Vendredi soir'], ['Réveillon', 'Brunch'],
      ['Feu d’artifice', 'Feu de camp'], ['Bal masqué', 'Soirée à thème'], ['Fête foraine', 'Kermesse'], ['Gueule de bois', 'Insomnie'], ['Coup de foudre', 'Rupture'],
      ['Départ en vacances', 'Retour de vacances'], ['Soldes', 'Black Friday'], ['Jour férié', 'Pont'], ['Heure d’été', 'Heure d’hiver'], ['Pleine lune', 'Éclipse']
    ],
    'Imaginaire & écrans': [
      ['Loup-garou', 'Yéti'], ['Sirène', 'Nymphe'], ['Elfe', 'Lutin'], ['Troll', 'Ogre'], ['Géant', 'Cyclope'],
      ['Baguette magique', 'Boule de cristal'], ['Tapis volant', 'Balai de sorcière'], ['Potion', 'Sortilège'], ['Super-héros', 'Super-vilain'], ['Spider-Man', 'Iron Man'],
      ['Mickey', 'Donald'], ['Pikachu', 'Mario'], ['Shrek', 'Le Roi Lion'], ['Les Simpson', 'Les Bisounours'], ['Sherlock Holmes', 'Hercule Poirot'],
      ['James Bond', 'Mission impossible'], ['Zorro', 'Robin des bois'], ['Pinocchio', 'Peter Pan'], ['Le Petit Prince', 'Le Petit Chaperon rouge'], ['Barbie', 'Ken'],
      ['Série', 'Film'], ['Dessin animé', 'Manga'], ['Télé-réalité', 'Jeu télévisé'], ['Bande-annonce', 'Générique'], ['Spoiler', 'Rebondissement'],
      ['WhatsApp', 'Messenger'], ['Snapchat', 'BeReal'], ['Google', 'Wikipédia'], ['Spotify', 'Deezer'], ['Emoji', 'Sticker'],
      ['Wi-Fi', 'Bluetooth'], ['Mot de passe', 'Code PIN'], ['Clé USB', 'Disque dur'], ['Console', 'PC gamer'], ['Réalité virtuelle', 'Hologramme']
    ],
    'Nature & météo': [
      ['Chêne', 'Bouleau'], ['Cactus', 'Aloe vera'], ['Marguerite', 'Pâquerette'], ['Tournesol', 'Coquelicot'], ['Lavande', 'Romarin'],
      ['Herbe', 'Gazon'], ['Feuille morte', 'Branche'], ['Racine', 'Tronc'], ['Bourgeon', 'Graine'], ['Algue', 'Corail'],
      ['Tremblement de terre', 'Tsunami'], ['Tornade', 'Ouragan'], ['Canicule', 'Sécheresse'], ['Inondation', 'Avalanche'], ['Éclair', 'Tonnerre'],
      ['Rosée', 'Givre'], ['Verglas', 'Neige fondue'], ['Coucher de soleil', 'Lever de soleil'], ['Planète', 'Astéroïde'], ['Mars', 'Jupiter'],
      ['Glacier', 'Iceberg'], ['Dune', 'Oasis'], ['Marais', 'Étang'], ['Falaise', 'Ravin'], ['Pierre précieuse', 'Perle']
    ],
    'Corps & santé': [
      ['Main', 'Pied'], ['Genou', 'Coude'], ['Œil', 'Oreille'], ['Nez', 'Bouche'], ['Dent', 'Langue'],
      ['Cheveux', 'Barbe'], ['Sourcil', 'Cil'], ['Ongle', 'Griffe'], ['Cœur', 'Poumon'], ['Cerveau', 'Crâne'],
      ['Squelette', 'Muscle'], ['Sang', 'Sueur'], ['Rhume', 'Grippe'], ['Toux', 'Éternuement'], ['Hoquet', 'Bâillement'],
      ['Pansement', 'Plâtre'], ['Piqûre', 'Vaccin'], ['Béquilles', 'Fauteuil roulant'], ['Thermomètre', 'Stéthoscope'], ['Pilule', 'Sirop contre la toux'],
      ['Massage', 'Spa'], ['Régime', 'Jeûne'], ['Ronflement', 'Somnambulisme'], ['Chatouille', 'Démangeaison'], ['Bleu', 'Égratignure']
    ],
    'École & bureau': [
      ['Maths', 'Physique'], ['Histoire', 'Géographie'], ['Anglais', 'Espagnol'], ['Récréation', 'Pause déjeuner'], ['Cartable', 'Trousse'],
      ['Tableau noir', 'Tableau blanc'], ['Craie', 'Feutre'], ['Dictée', 'Rédaction'], ['Contrôle', 'Examen'], ['Bac', 'Brevet'],
      ['Bulletin', 'Carnet de notes'], ['Heure de colle', 'Exclusion'], ['Cantine scolaire', 'Self'], ['Délégué', 'Chouchou'], ['Sortie scolaire', 'Classe verte'],
      ['Réunion', 'Visioconférence'], ['Télétravail', 'Open space'], ['Augmentation', 'Prime'], ['CV', 'Lettre de motivation'], ['Entretien d’embauche', 'Période d’essai'],
      ['Machine à café', 'Fontaine à eau'], ['Post-it', 'Bloc-notes'], ['Photocopieuse', 'Fax'], ['Salaire', 'Pourboire'], ['Démission', 'Licenciement']
    ],
    'Musique & spectacles': [
      ['Trompette', 'Saxophone'], ['Flûte', 'Clarinette'], ['Harpe', 'Lyre'], ['Violoncelle', 'Contrebasse'], ['Ukulélé', 'Banjo'],
      ['Micro', 'Haut-parleur'], ['Chorale', 'Fanfare'], ['Orchestre', 'Groupe de rock'], ['Jazz', 'Blues'], ['Reggae', 'Salsa'],
      ['Techno', 'Électro'], ['Disco', 'Funk'], ['Rap français', 'R’n’B'], ['Chanson française', 'Variété'], ['Hymne national', 'Berceuse'],
      ['Festival', 'Tournée'], ['Vinyle', 'CD'], ['Playlist', 'Album'], ['Clip', 'Live'], ['Ballet', 'Spectacle de danse'],
      ['Stand-up', 'One-man-show'], ['Marionnettes', 'Mime'], ['Feu d’artifice', 'Son et lumière'], ['Applaudissements', 'Standing ovation'], ['Coulisses', 'Loge']
    ],
    'Pays & villes': [
      ['France', 'Belgique'], ['Suisse', 'Autriche'], ['Allemagne', 'Pays-Bas'], ['Portugal', 'Brésil'], ['Grèce', 'Turquie'],
      ['Maroc', 'Tunisie'], ['Égypte', 'Jordanie'], ['Canada', 'États-Unis'], ['Mexique', 'Cuba'], ['Australie', 'Nouvelle-Zélande'],
      ['Inde', 'Thaïlande'], ['Corée', 'Japon'], ['Russie', 'Norvège'], ['Islande', 'Groenland'], ['Irlande', 'Écosse'],
      ['New York', 'Los Angeles'], ['Rome', 'Florence'], ['Barcelone', 'Madrid'], ['Berlin', 'Vienne'], ['Tokyo', 'Séoul'],
      ['Lyon', 'Bordeaux'], ['Lille', 'Strasbourg'], ['Bretagne', 'Normandie'], ['Corse', 'Sardaigne'], ['Las Vegas', 'Monaco']
    ],
    'Soirée & apéro': [
      ['Apéro', 'Goûter'], ['Chips', 'Cacahuètes'], ['Olive', 'Cornichon'], ['Planche de charcuterie', 'Plateau de fromages'], ['Verrine', 'Toast'],
      ['Beer-pong', 'Action ou vérité'], ['Karaoké', 'Blind test'], ['Loup-garou', 'Time’s Up'], ['Pyjama party', 'Crémaillère'], ['After', 'Before'],
      ['Videur', 'Barman'], ['Piste de danse', 'Bar'], ['Slow', 'Rock’n’roll'], ['Selfie de groupe', 'Story'], ['Taxi de nuit', 'Dernier métro'],
      ['Tournée générale', 'Happy hour'], ['Glaçon', 'Paille'], ['Shot', 'Cocktail maison'], ['Discours', 'Trinquer'], ['Ragots', 'Confidences']
    ],
    'Enfance': [
      ['Doudou', 'Tétine'], ['Peluche', 'Poupée'], ['Toupie', 'Yoyo'], ['Billes', 'Osselets'], ['Marelle', 'Corde à sauter'],
      ['Cerf-volant', 'Ballon de baudruche'], ['Bac à sable', 'Pataugeoire'], ['Château de sable', 'Bonhomme de neige'], ['Coloriage', 'Pâte à modeler'], ['Bulles de savon', 'Pistolet à eau'],
      ['Petite souris', 'Père Fouettard'], ['Conte', 'Comptine'], ['Biberon', 'Petit pot'], ['Poussette', 'Porte-bébé'], ['Couche', 'Bavoir'],
      ['Tricycle', 'Draisienne'], ['Maternelle', 'Crèche'], ['Goûter d’anniversaire', 'Chasse aux œufs'], ['Cabane', 'Tipi'], ['Train électrique', 'Circuit de voitures']
    ]
  };
  for (const cat in PLUS) PAIRES[cat] = (PAIRES[cat] || []).concat(PLUS[cat]);

  // Thèmes geek et culture pop
  const GEEK = {
    'Anime & manga': [
      ['Naruto', 'Sasuke'], ['Goku', 'Vegeta'], ['Luffy', 'Zoro'], ['One Piece', 'Fairy Tail'], ['Dragon Ball', 'Saint Seiya'],
      ['Death Note', 'Code Geass'], ['L’Attaque des Titans', 'Tokyo Ghoul'], ['Demon Slayer', 'Jujutsu Kaisen'], ['My Hero Academia', 'One Punch Man'], ['Pokémon', 'Digimon'],
      ['Sailor Moon', 'Cardcaptor Sakura'], ['Totoro', 'Ponyo'], ['Le Voyage de Chihiro', 'Princesse Mononoké'], ['Ghibli', 'Pixar'], ['Akira', 'Ghost in the Shell'],
      ['Hunter x Hunter', 'Fullmetal Alchemist'], ['Bleach', 'Black Clover'], ['Captain Tsubasa', 'Blue Lock'], ['Slam Dunk', 'Kuroko’s Basket'], ['Chainsaw Man', 'Hellsing'],
      ['Ken le Survivant', 'JoJo’s Bizarre Adventure'], ['Goldorak', 'Gundam'], ['Evangelion', 'Pacific Rim'], ['City Hunter', 'Cobra'], ['Les Chevaliers du Zodiaque', 'Olive et Tom'],
      ['Shōnen', 'Seinen'], ['Shōjo', 'Josei'], ['Mangaka', 'Animateur'], ['Cosplay', 'Déguisement d’Halloween'], ['Otaku', 'Geek'],
      ['Kamehameha', 'Rasengan'], ['Super Saiyan', 'Mode Ermite'], ['Fruit du démon', 'Alchimie'], ['Sharingan', 'Byakugan'], ['Pikachu', 'Évoli'],
      ['Dracaufeu', 'Tortank'], ['Team Rocket', 'Akatsuki'], ['Sangoku', 'Krilin'], ['Kakashi', 'Jiraiya'], ['Nami', 'Robin'],
      ['Japan Expo', 'Comic Con'], ['Webtoon', 'Manhwa'], ['Bento', 'Onigiri'], ['Kawaii', 'Chibi'], ['Opening', 'Ending']
    ],
    'Jeux vidéo': [
      ['Mario', 'Luigi'], ['Zelda', 'Link'], ['Sonic', 'Tails'], ['Pac-Man', 'Tetris'], ['Minecraft', 'Roblox'],
      ['Fortnite', 'PUBG'], ['Call of Duty', 'Battlefield'], ['GTA', 'Red Dead Redemption'], ['FIFA', 'PES'], ['League of Legends', 'Dota'],
      ['World of Warcraft', 'Final Fantasy'], ['Street Fighter', 'Tekken'], ['Mortal Kombat', 'Super Smash Bros'], ['Mario Kart', 'Crash Team Racing'], ['Animal Crossing', 'Les Sims'],
      ['Among Us', 'Fall Guys'], ['Overwatch', 'Valorant'], ['Counter-Strike', 'Rainbow Six'], ['Skyrim', 'The Witcher'], ['Elden Ring', 'Dark Souls'],
      ['Assassin’s Creed', 'Prince of Persia'], ['Tomb Raider', 'Uncharted'], ['Resident Evil', 'Silent Hill'], ['Halo', 'Doom'], ['Portal', 'Half-Life'],
      ['Pokémon Go', 'Candy Crush'], ['Clash of Clans', 'Clash Royale'], ['Rocket League', 'Trackmania'], ['Just Dance', 'Guitar Hero'], ['Kirby', 'Yoshi'],
      ['Donkey Kong', 'Bowser'], ['Peach', 'Daisy'], ['Lara Croft', 'Chun-Li'], ['Master Chief', 'Kratos'], ['Rayman', 'Lapins Crétins'],
      ['PlayStation', 'Xbox'], ['Switch', 'Game Boy'], ['Manette', 'Joystick'], ['Steam', 'Epic Games'], ['Twitch', 'Discord'],
      ['Speedrun', 'Let’s play'], ['Boss final', 'Mini-boss'], ['Point de vie', 'Barre de mana'], ['Sauvegarde', 'Checkpoint'], ['Game over', 'Respawn'],
      ['Loot box', 'Skin'], ['Noob', 'Tryhard'], ['Lag', 'Bug'], ['Easter egg', 'Code de triche'], ['Borne d’arcade', 'Flipper'],
      ['RPG', 'MMORPG'], ['FPS', 'Battle royale'], ['Jeu de plateforme', 'Metroidvania'], ['eSport', 'LAN party'], ['Streamer', 'Youtubeur gaming']
    ],
    'Musique & artistes': [
      ['Beyoncé', 'Rihanna'], ['Michael Jackson', 'Prince'], ['Madonna', 'Lady Gaga'], ['Taylor Swift', 'Ariana Grande'], ['Ed Sheeran', 'Bruno Mars'],
      ['The Beatles', 'The Rolling Stones'], ['Queen', 'ABBA'], ['Nirvana', 'Metallica'], ['Daft Punk', 'David Guetta'], ['Eminem', 'Snoop Dogg'],
      ['Stromae', 'Angèle'], ['Johnny Hallyday', 'Claude François'], ['Édith Piaf', 'Dalida'], ['Jul', 'Ninho'], ['PNL', 'Booba'],
      ['Aya Nakamura', 'Wejdene'], ['Orelsan', 'Nekfeu'], ['IAM', 'NTM'], ['Indochine', 'Téléphone'], ['Mylène Farmer', 'Céline Dion'],
      ['Gims', 'Soprano'], ['Vianney', 'Kendji Girac'], ['Christine and the Queens', 'Zaz'], ['Bob Marley', 'Jimi Hendrix'], ['Elvis Presley', 'Frank Sinatra'],
      ['Mozart', 'Beethoven'], ['Vivaldi', 'Bach'], ['K-pop', 'J-pop'], ['BTS', 'Blackpink'], ['Rock', 'Métal'],
      ['Rap US', 'Drill'], ['Électro', 'House'], ['Country', 'Folk'], ['Gospel', 'Soul'], ['Punk', 'Grunge'],
      ['Eurovision', 'The Voice'], ['Star Academy', 'Nouvelle Star'], ['Grammy Awards', 'Victoires de la musique'], ['Single', 'Featuring'], ['Refrain', 'Couplet'],
      ['Auto-Tune', 'Playback'], ['Tube de l’été', 'Slow de fin de soirée'], ['Disque d’or', 'Disque de platine'], ['Fan club', 'Fosse de concert'], ['Rappel', 'Première partie']
    ],
    'Films & séries': [
      ['Titanic', 'Avatar'], ['Le Parrain', 'Scarface'], ['Pulp Fiction', 'Kill Bill'], ['Matrix', 'Inception'], ['Retour vers le futur', 'Terminator'],
      ['Jurassic Park', 'King Kong'], ['Les Dents de la mer', 'Alien'], ['E.T.', 'Rencontres du troisième type'], ['Indiana Jones', 'Pirates des Caraïbes'], ['Rocky', 'Karaté Kid'],
      ['Le Roi Lion', 'Le Livre de la jungle'], ['La Reine des neiges', 'Raiponce'], ['Toy Story', 'Cars'], ['Le Monde de Nemo', 'Ratatouille'], ['Les Minions', 'Shrek'],
      ['Intouchables', 'Bienvenue chez les Ch’tis'], ['Le Dîner de cons', 'La Cité de la peur'], ['Les Visiteurs', 'OSS 117'], ['Amélie Poulain', 'La Haine'], ['Astérix Mission Cléopâtre', 'Kaamelott'],
      ['Game of Thrones', 'House of the Dragon'], ['Breaking Bad', 'Narcos'], ['Stranger Things', 'Dark'], ['Friends', 'How I Met Your Mother'], ['The Office', 'Brooklyn Nine-Nine'],
      ['La Casa de Papel', 'Lupin'], ['Squid Game', 'Alice in Borderland'], ['The Walking Dead', 'The Last of Us'], ['Sherlock', 'Docteur House'], ['Grey’s Anatomy', 'Urgences'],
      ['The Crown', 'Downton Abbey'], ['Peaky Blinders', 'Boardwalk Empire'], ['Les Simpson', 'Family Guy'], ['South Park', 'Rick et Morty'], ['Black Mirror', 'La Quatrième Dimension'],
      ['Mercredi', 'La Famille Addams'], ['Dexter', 'You'], ['Plus belle la vie', 'Demain nous appartient'], ['Koh-Lanta', 'Fort Boyard'], ['Top Chef', 'Le Meilleur Pâtissier'],
      ['Oscar', 'César'], ['Festival de Cannes', 'Hollywood'], ['Blockbuster', 'Film d’auteur'], ['Préquel', 'Suite'], ['Saison', 'Épisode']
    ],
    'Super-héros & fantasy': [
      ['Marvel', 'DC'], ['Avengers', 'Justice League'], ['Captain America', 'Thor'], ['Hulk', 'La Chose'], ['Wolverine', 'Deadpool'],
      ['Black Panther', 'Black Widow'], ['Wonder Woman', 'Captain Marvel'], ['Le Joker', 'Thanos'], ['Flash', 'Quicksilver'], ['Aquaman', 'Namor'],
      ['X-Men', 'Les Quatre Fantastiques'], ['Docteur Strange', 'Loki'], ['Venom', 'Carnage'], ['Batmobile', 'Batcave'], ['Bouclier de Captain America', 'Marteau de Thor'],
      ['Gandalf', 'Dumbledore'], ['Frodon', 'Bilbo'], ['Gollum', 'Dobby'], ['Sauron', 'Voldemort'], ['Hogwarts', 'Narnia'],
      ['Hermione', 'Ron'], ['Quidditch', 'Course de pods'], ['Dark Vador', 'Kylo Ren'], ['Yoda', 'Obi-Wan Kenobi'], ['Sabre laser', 'Baguette de sureau'],
      ['Jedi', 'Sith'], ['Stormtrooper', 'Clone'], ['R2-D2', 'C-3PO'], ['Chewbacca', 'Groot'], ['Faucon Millenium', 'Enterprise'],
      ['Westeros', 'Terre du Milieu'], ['Phénix', 'Griffon'], ['Elfe noir', 'Nain'], ['Hobbit', 'Gnome'], ['Anneau unique', 'Horcruxe']
    ],
    'Internet & réseaux': [
      ['Mème', 'GIF'], ['Hashtag', 'Mention'], ['Like', 'Partage'], ['Abonné', 'Follower'], ['Story Instagram', 'Réel'],
      ['Live', 'Replay'], ['Tweet', 'Thread'], ['Reddit', 'Forum'], ['Influenceuse', 'Créatrice de contenu'], ['Buzz', 'Bad buzz'],
      ['Troll', 'Haters'], ['Clickbait', 'Fake news'], ['Captcha', 'Cookie'], ['Spam', 'Phishing'], ['VPN', 'Mode navigation privée'],
      ['ChatGPT', 'Siri'], ['Alexa', 'Google Home'], ['Algorithme', 'Fil d’actualité'], ['Unboxing', 'Tuto'], ['ASMR', 'Podcast vidéo'],
      ['Tinder', 'Bumble'], ['Match', 'Ghosting'], ['Vinted', 'Leboncoin'], ['Amazon', 'AliExpress'], ['Uber Eats', 'Deliveroo'],
      ['Bitcoin', 'NFT'], ['Cloud', 'Serveur'], ['Pixel', 'Résolution'], ['Selfie stick', 'Ring light'], ['Notification', 'Vibreur']
    ],
    'Sciences & espace': [
      ['Atome', 'Molécule'], ['Électron', 'Neutron'], ['ADN', 'Gène'], ['Virus', 'Bactérie'], ['Microscope', 'Télescope'],
      ['Gravité', 'Magnétisme'], ['Trou noir', 'Big Bang'], ['Galaxie', 'Nébuleuse'], ['Voie lactée', 'Andromède'], ['Saturne', 'Uranus'],
      ['Mercure', 'Vénus'], ['Pluton', 'Ceinture d’astéroïdes'], ['Fusée Ariane', 'SpaceX'], ['NASA', 'ESA'], ['Station spatiale internationale', 'Hubble'],
      ['Einstein', 'Newton'], ['Marie Curie', 'Pasteur'], ['Darwin', 'Galilée'], ['Volt', 'Watt'], ['Laser', 'Radar'],
      ['Robot aspirateur', 'Drone livreur'], ['Intelligence artificielle', 'Algorithme génétique'], ['Fossile', 'Squelette de dinosaure'], ['Laboratoire', 'Observatoire'], ['Expérience', 'Théorie']
    ],
    'Sport & champions': [
      ['Zidane', 'Mbappé'], ['Messi', 'Cristiano Ronaldo'], ['Pelé', 'Maradona'], ['Neymar', 'Benzema'], ['Griezmann', 'Giroud'],
      ['PSG', 'OM'], ['Real Madrid', 'FC Barcelone'], ['Ligue des champions', 'Ligue 1'], ['Roland-Garros', 'Wimbledon'], ['Nadal', 'Federer'],
      ['Usain Bolt', 'Carl Lewis'], ['Michael Jordan', 'LeBron James'], ['NBA', 'NFL'], ['Tour de France', 'Giro'], ['Maillot jaune', 'Maillot à pois'],
      ['Teddy Riner', 'Tony Parker'], ['Antoine Dupont', 'Sébastien Chabal'], ['Léon Marchand', 'Michael Phelps'], ['Serena Williams', 'Amélie Mauresmo'], ['Ballon d’or', 'Soulier d’or'],
      ['Penalty', 'Coup franc'], ['Carton jaune', 'Carton rouge'], ['Hors-jeu', 'Faute'], ['VAR', 'Arbitre de touche'], ['Supporter', 'Ultra']
    ]
  };
  for (const cat in GEEK) PAIRES[cat] = (PAIRES[cat] || []).concat(GEEK[cat]);

  const GEEK2 = {
    'Anime & manga': [
      ['Gon', 'Killua'], ['Light Yagami', 'L'], ['Eren', 'Livaï'], ['Mikasa', 'Armin'], ['Tanjiro', 'Zenitsu'],
      ['Nezuko', 'Inosuke'], ['Gojo', 'Sukuna'], ['Itadori', 'Megumi'], ['Deku', 'Bakugo'], ['All Might', 'Endeavor'],
      ['Saitama', 'Genos'], ['Edward Elric', 'Alphonse Elric'], ['Ichigo', 'Rukia'], ['Denji', 'Power'], ['Makima', 'Reze'],
      ['Sanji', 'Usopp'], ['Ace', 'Sabo'], ['Shanks', 'Barbe Blanche'], ['Chopper', 'Franky'], ['Brook', 'Jinbe'],
      ['Gohan', 'Trunks'], ['Piccolo', 'Freezer'], ['Cell', 'Buu'], ['Bulma', 'Chichi'], ['Boules de cristal', 'Nuage magique'],
      ['Itachi', 'Madara'], ['Hinata', 'Sakura'], ['Gaara', 'Rock Lee'], ['Orochimaru', 'Pain'], ['Hokage', 'Kazekage'],
      ['Spy x Family', 'Kaguya-sama'], ['Frieren', 'Mushoku Tensei'], ['Solo Leveling', 'Sword Art Online'], ['Re:Zero', 'Konosuba'], ['Vinland Saga', 'Berserk'],
      ['Haikyuu', 'Kuroko'], ['Dr. Stone', 'The Promised Neverland'], ['Mob Psycho 100', 'Dandadan'], ['Tokyo Revengers', 'Great Teacher Onizuka'], ['Your Name', 'Suzume'],
      ['Nausicaä', 'Le Château dans le ciel'], ['Le Château ambulant', 'Kiki la petite sorcière'], ['Hayao Miyazaki', 'Akira Toriyama'], ['Eiichirō Oda', 'Masashi Kishimoto'], ['Crunchyroll', 'ADN'],
      ['Ninja', 'Shinobi'], ['Titan colossal', 'Titan cuirassé'], ['Respiration de l’eau', 'Respiration de la foudre'], ['Alter', 'Nen'], ['Bankai', 'Shikai'],
      ['Mecha', 'Kaiju'], ['Isekai', 'Slice of life'], ['Senpai', 'Sensei'], ['Waifu', 'Husbando'], ['Tsundere', 'Yandere'],
      ['Tome relié', 'Chapitre hebdo'], ['Scan', 'Simulcast'], ['VF', 'VOSTFR'], ['Figurine', 'Funko Pop'], ['Bandeau de Konoha', 'Chapeau de paille']
    ],
    'Jeux vidéo': [
      ['Pikmin', 'Splatoon'], ['Metroid', 'Star Fox'], ['Fire Emblem', 'Xenoblade'], ['Wario', 'Waluigi'], ['Toad', 'Goomba'],
      ['Ganon', 'Bowser Jr.'], ['Hyrule', 'Royaume Champignon'], ['Triforce', 'Master Sword'], ['Super étoile', 'Fleur de feu'], ['Carapace bleue', 'Peau de banane'],
      ['Creeper', 'Enderman'], ['Pioche', 'Redstone'], ['Steve', 'Alex'], ['Nether', 'End'], ['Villageois', 'Golem de fer'],
      ['Hollow Knight', 'Celeste'], ['Hades', 'Dead Cells'], ['Stardew Valley', 'Terraria'], ['Undertale', 'Cuphead'], ['Baldur’s Gate', 'Divinity'],
      ['Cyberpunk 2077', 'Deus Ex'], ['Mass Effect', 'Starfield'], ['Fallout', 'Borderlands'], ['God of War', 'Devil May Cry'], ['Ghost of Tsushima', 'Sekiro'],
      ['The Last of Us', 'Days Gone'], ['Bloodborne', 'Lies of P'], ['Metal Gear Solid', 'Splinter Cell'], ['Hitman', 'Dishonored'], ['BioShock', 'Half-Life 2'],
      ['Apex Legends', 'Warzone'], ['Genshin Impact', 'Honkai Star Rail'], ['Hearthstone', 'Magic : l’Assemblée'], ['Brawl Stars', 'Fortnite Mobile'], ['Subway Surfers', 'Temple Run'],
      ['Angry Birds', 'Cut the Rope'], ['Flappy Bird', 'Doodle Jump'], ['Wii Sports', 'Wii Fit'], ['Mario Party', 'Overcooked'], ['It Takes Two', 'A Way Out'],
      ['Gran Turismo', 'Forza'], ['Need for Speed', 'Burnout'], ['NBA 2K', 'Madden'], ['Tony Hawk', 'Skate'], ['Football Manager', 'Mario Strikers'],
      ['Final Fantasy VII', 'Kingdom Hearts'], ['Cloud', 'Sephiroth'], ['Persona', 'Dragon Quest'], ['Monster Hunter', 'Pokémon Écarlate'], ['Tamagotchi', 'Nintendogs'],
      ['Atari', 'Sega'], ['Nintendo 64', 'GameCube'], ['PS2', 'PS5'], ['Steam Deck', 'Switch Lite'], ['Casque VR', 'Kinect'],
      ['Quête principale', 'Quête secondaire'], ['PNJ', 'Personnage jouable'], ['Arbre de compétences', 'Inventaire'], ['Monde ouvert', 'Couloir'], ['Coop', 'PvP'],
      ['Headshot', 'Camping'], ['Nerf', 'Buff'], ['Patch', 'DLC'], ['Bêta', 'Early access'], ['Twitch Prime', 'Game Pass'],
      ['Rage quit', 'Tilt'], ['GG', 'EZ'], ['AFK', 'BRB'], ['Farm', 'Grind'], ['Pixel art', 'Rétrogaming']
    ],
    'Musique & artistes': [
      ['Billie Eilish', 'Olivia Rodrigo'], ['Dua Lipa', 'Doja Cat'], ['The Weeknd', 'Drake'], ['Kanye West', 'Jay-Z'], ['Kendrick Lamar', 'J. Cole'],
      ['Travis Scott', 'Post Malone'], ['Justin Bieber', 'Shawn Mendes'], ['Adele', 'Amy Winehouse'], ['Coldplay', 'Imagine Dragons'], ['Linkin Park', 'Green Day'],
      ['AC/DC', 'Guns N’ Roses'], ['Pink Floyd', 'Led Zeppelin'], ['Muse', 'Radiohead'], ['Arctic Monkeys', 'The Strokes'], ['Red Hot Chili Peppers', 'Foo Fighters'],
      ['Gorillaz', 'Twenty One Pilots'], ['Avicii', 'Martin Garrix'], ['Calvin Harris', 'Kygo'], ['Justice', 'Air'], ['Bob Sinclar', 'Martin Solveig'],
      ['SCH', 'Gazo'], ['Damso', 'Hamza'], ['Lomepal', 'Bigflo et Oli'], ['Niska', 'Naps'], ['Freeze Corleone', 'Laylow'],
      ['Tiakola', 'Werenoi'], ['Rim’K', 'Lacrim'], ['Mc Solaar', 'Oxmo Puccino'], ['Diam’s', 'Shay'], ['Vald', 'Alkpote'],
      ['Clara Luciani', 'Juliette Armanet'], ['Louane', 'Pomme'], ['Slimane', 'Amir'], ['Calogero', 'Pascal Obispo'], ['Francis Cabrel', 'Jean-Jacques Goldman'],
      ['Renaud', 'Alain Souchon'], ['Serge Gainsbourg', 'Jacques Brel'], ['Charles Aznavour', 'Georges Brassens'], ['Sardou', 'Julien Clerc'], ['Patrick Bruel', 'Florent Pagny'],
      ['Shakira', 'Jennifer Lopez'], ['Bad Bunny', 'J Balvin'], ['Rosalía', 'Karol G'], ['Despacito', 'La Macarena'], ['Gangnam Style', 'Harlem Shake'],
      ['Thriller', 'Billie Jean'], ['Bohemian Rhapsody', 'We Will Rock You'], ['Imagine', 'Hey Jude'], ['Smells Like Teen Spirit', 'Seven Nation Army'], ['Les Lacs du Connemara', 'Le Chanteur'],
      ['Spotify Wrapped', 'Shazam'], ['Platine vinyle', 'Walkman'], ['Platines DJ', 'Table de mixage'], ['Studio', 'Home studio'], ['Ingé son', 'Beatmaker'],
      ['Hellfest', 'Rock en Seine'], ['Coachella', 'Tomorrowland'], ['Vieilles Charrues', 'Solidays'], ['Zénith', 'Olympia'], ['Bercy', 'Stade de France']
    ],
    'Films & séries': [
      ['Le Seigneur des anneaux', 'Le Hobbit'], ['Harry Potter', 'Les Animaux fantastiques'], ['Star Wars', 'Dune'], ['Interstellar', 'Gravity'], ['Blade Runner', 'Minority Report'],
      ['Fight Club', 'Seven'], ['Le Silence des agneaux', 'Hannibal'], ['Shining', 'Ça'], ['Scream', 'Halloween'], ['Saw', 'Destination finale'],
      ['Conjuring', 'Annabelle'], ['L’Exorciste', 'Paranormal Activity'], ['Le Loup de Wall Street', 'Arrête-moi si tu peux'], ['Forrest Gump', 'Big Fish'], ['Gladiator', 'Troie'],
      ['Braveheart', 'Le Dernier des Mohicans'], ['Top Gun', 'Fast and Furious'], ['John Wick', 'Die Hard'], ['Mad Max', 'Le Livre d’Eli'], ['Oppenheimer', 'Barbie'],
      ['Les Bronzés', 'Camping'], ['Le Père Noël est une ordure', 'La Grande Vadrouille'], ['Taxi', 'Le Transporteur'], ['Le Fabuleux Destin d’Amélie Poulain', 'La La Land'], ['Le Grand Bleu', 'Léon'],
      ['Harry Potter à l’école des sorciers', 'Les Chroniques de Narnia'], ['Coco', 'Encanto'], ['Vice-Versa', 'Là-haut'], ['Wall-E', 'Les Indestructibles'], ['Madagascar', 'L’Âge de glace'],
      ['Kung Fu Panda', 'Dragons'], ['Moi, moche et méchant', 'Zootopie'], ['Aladdin', 'Mulan'], ['La Petite Sirène', 'Vaiana'], ['La Belle et la Bête', 'Le Bossu de Notre-Dame'],
      ['Lost', 'Prison Break'], ['Dr Who', 'Torchwood'], ['The Mandalorian', 'Andor'], ['The Boys', 'Invincible'], ['Arcane', 'Castlevania'],
      ['Euphoria', 'Skins'], ['Sex Education', 'Heartstopper'], ['Gossip Girl', 'Riverdale'], ['Bridgerton', 'Outlander'], ['Vikings', 'The Witcher'],
      ['Mindhunter', 'True Detective'], ['Ozark', 'Better Call Saul'], ['Succession', 'Billions'], ['The Bear', 'Ted Lasso'], ['Severance', 'Westworld'],
      ['Le Bureau des légendes', 'Engrenages'], ['Dix pour cent', 'Validé'], ['Caméra Café', 'Scènes de ménages'], ['Kev Adams', 'Jamel Debbouze'], ['Omar Sy', 'Jean Dujardin'],
      ['Leonardo DiCaprio', 'Brad Pitt'], ['Tom Cruise', 'Keanu Reeves'], ['Scarlett Johansson', 'Margot Robbie'], ['Quentin Tarantino', 'Christopher Nolan'], ['Steven Spielberg', 'James Cameron']
    ],
    'Super-héros & fantasy': [
      ['Iron Man', 'Ant-Man'], ['Spider-Man', 'Miles Morales'], ['Falcon', 'Le Soldat de l’hiver'], ['Vision', 'Ultron'], ['Hawkeye', 'Green Arrow'],
      ['Gardiens de la Galaxie', 'Suicide Squad'], ['Star-Lord', 'Rocket'], ['Gamora', 'Nébula'], ['Magneto', 'Professeur Xavier'], ['Tornade', 'Jean Grey'],
      ['Le Pingouin', 'Double-Face'], ['Harley Quinn', 'Catwoman'], ['Robin', 'Batgirl'], ['Superman', 'Shazam'], ['Lex Luthor', 'Darkseid'],
      ['Green Lantern', 'Silver Surfer'], ['Kryptonite', 'Vibranium'], ['Gotham', 'Metropolis'], ['Wakanda', 'Asgard'], ['Gants de l’infini', 'Pierres d’infinité'],
      ['Stan Lee', 'Jack Kirby'], ['Comics', 'Bande dessinée'], ['Cape', 'Masque'], ['Identité secrète', 'Super-pouvoir'], ['Origine', 'Multivers'],
      ['Aragorn', 'Legolas'], ['Gimli', 'Boromir'], ['Saroumane', 'Le Roi-Sorcier'], ['Mordor', 'Isengard'], ['Fondcombe', 'La Comté'],
      ['Harry', 'Neville'], ['Rogue', 'Drago Malefoy'], ['Gryffondor', 'Serpentard'], ['Poufsouffle', 'Serdaigle'], ['Choixpeau', 'Carte du Maraudeur'],
      ['Hedwige', 'Croûtard'], ['Patronus', 'Détraqueur'], ['Avada Kedavra', 'Expelliarmus'], ['Pré-au-Lard', 'Chemin de Traverse'], ['Bièraubeurre', 'Dragée surprise'],
      ['Luke Skywalker', 'Anakin Skywalker'], ['Leia', 'Padmé'], ['Han Solo', 'Lando'], ['Empereur Palpatine', 'Dark Maul'], ['Étoile de la Mort', 'Destroyer stellaire'],
      ['Jon Snow', 'Daenerys'], ['Tyrion', 'Cersei'], ['Arya', 'Sansa'], ['Marcheurs blancs', 'Dothrakis'], ['Trône de fer', 'Mur de glace'],
      ['Geralt', 'Ciri'], ['Witcher', 'Chasseur de démons'], ['Pégase', 'Hippogriffe'], ['Kraken', 'Léviathan'], ['Minotaure', 'Centaure']
    ],
    'Internet & réseaux': [
      ['Squeezie', 'Cyprien'], ['Norman', 'Mister V'], ['McFly et Carlito', 'Inoxtag'], ['Michou', 'Tibo InShape'], ['Amixem', 'Joyca'],
      ['ZeratoR', 'Gotaga'], ['Kameto', 'Domingo'], ['MrBeast', 'PewDiePie'], ['Léna Situations', 'EnjoyPhoenix'], ['Hugo Décrypte', 'Le Monde'],
      ['Facebook', 'LinkedIn'], ['Pinterest', 'Tumblr'], ['Mastodon', 'Bluesky'], ['Telegram', 'Signal'], ['Zoom', 'Teams'],
      ['Gmail', 'Outlook'], ['Google Maps', 'Waze'], ['Airbnb', 'Booking'], ['Netflix', 'Disney+'], ['Prime Video', 'Canal+'],
      ['Wikipédia', 'Encyclopédie'], ['Google Traduction', 'Dictionnaire'], ['Doctolib', 'Ameli'], ['Lydia', 'PayPal'], ['BlaBlaCar', 'SNCF Connect'],
      ['Duolingo', 'Babbel'], ['Shein', 'Zara'], ['Wordle', 'Sudoku en ligne'], ['GeoGuessr', 'Google Earth'], ['Skribbl', 'Gartic Phone'],
      ['Rickroll', 'Nyan Cat'], ['Doge', 'Grumpy Cat'], ['Emoji caca', 'Emoji pleurs de rire'], ['Rire jaune', 'Malaise'], ['Cringe', 'Gênant'],
      ['POV', 'Storytime'], ['Challenge', 'Trend'], ['Giveaway', 'Concours'], ['Collab', 'Placement de produit'], ['Clash', 'Drama'],
      ['Commentaire', 'Réaction'], ['Message privé', 'Vocal'], ['Mode avion', 'Ne pas déranger'], ['Batterie à 1 %', 'Plus de réseau'], ['Capture d’écran', 'Enregistrement d’écran'],
      ['Mot de passe oublié', 'Double authentification'], ['Mise à jour', 'Redémarrage'], ['Wi-Fi public', 'Partage de connexion'], ['Hacker', 'Antivirus'], ['Darknet', 'Torrent']
    ],
    'Sciences & espace': [
      ['Ganymède', 'Callisto'], ['Naine blanche', 'Supernova'], ['Astronaute', 'Cosmonaute'], ['Thomas Pesquet', 'Neil Armstrong'], ['Apollo 11', 'Spoutnik'],
      ['Rover martien', 'Sonde spatiale'], ['Combinaison spatiale', 'Scaphandre'], ['Apesanteur', 'Vide spatial'], ['Année-lumière', 'Unité astronomique'], ['Constellation', 'Signe du zodiaque'],
      ['Grande Ourse', 'Orion'], ['Étoile filante', 'Météorite'], ['OVNI', 'Soucoupe volante'], ['Zone 51', 'Roswell'], ['SETI', 'Signal Wow'],
      ['Tableau périodique', 'Formule chimique'], ['Oxygène', 'Hydrogène'], ['Carbone', 'Azote'], ['Uranium', 'Plutonium'], ['Fusion', 'Fission'],
      ['Photosynthèse', 'Respiration'], ['Cellule', 'Neurone'], ['Évolution', 'Mutation'], ['Clonage', 'OGM'], ['Vaccin à ARN', 'Antibiotique'],
      ['Algèbre', 'Géométrie'], ['Pi', 'Nombre d’or'], ['Pythagore', 'Thalès'], ['Équation', 'Théorème'], ['Statistiques', 'Probabilités'],
      ['Nikola Tesla', 'Thomas Edison'], ['Stephen Hawking', 'Carl Sagan'], ['Ada Lovelace', 'Alan Turing'], ['Léonard de Vinci', 'Archimède'], ['Copernic', 'Kepler'],
      ['Ordinateur quantique', 'Supercalculateur'], ['Imprimante 3D', 'Découpeuse laser'], ['Panneau solaire', 'Éolienne'], ['Batterie au lithium', 'Pile à combustible'], ['Voiture électrique', 'Voiture à hydrogène']
    ],
    'Sport & champions': [
      ['Kylian Mbappé', 'Ousmane Dembélé'], ['Thierry Henry', 'David Trezeguet'], ['Didier Deschamps', 'Aimé Jacquet'], ['Hugo Lloris', 'Fabien Barthez'], ['Antoine Griezmann', 'Paul Pogba'],
      ['Erling Haaland', 'Robert Lewandowski'], ['Mohamed Salah', 'Sadio Mané'], ['Zlatan', 'Cavani'], ['Ronaldinho', 'Kaká'], ['Iniesta', 'Xavi'],
      ['Manchester United', 'Manchester City'], ['Liverpool', 'Chelsea'], ['Bayern Munich', 'Borussia Dortmund'], ['Juventus', 'AC Milan'], ['OL', 'ASSE'],
      ['Novak Djokovic', 'Andy Murray'], ['Carlos Alcaraz', 'Jannik Sinner'], ['Yannick Noah', 'Gaël Monfils'], ['Victor Wembanyama', 'Rudy Gobert'], ['Kobe Bryant', 'Shaquille O’Neal'],
      ['Stephen Curry', 'Kevin Durant'], ['Lewis Hamilton', 'Max Verstappen'], ['Michael Schumacher', 'Ayrton Senna'], ['Valentino Rossi', 'Marc Márquez'], ['Sébastien Loeb', 'Sébastien Ogier'],
      ['Mike Tyson', 'Muhammad Ali'], ['Conor McGregor', 'Francis Ngannou'], ['UFC', 'Boxe anglaise'], ['WWE', 'Catch'], ['John Cena', 'The Rock'],
      ['Tiger Woods', 'Rory McIlroy'], ['Simone Biles', 'Nadia Comăneci'], ['Martin Fourcade', 'Jean-Claude Killy'], ['Florent Manaudou', 'Laure Manaudou'], ['Tony Estanguet', 'Kevin Mayer'],
      ['Mondial de rugby', 'Tournoi des Six Nations'], ['Super Bowl', 'Finale NBA'], ['Jeux olympiques d’hiver', 'Jeux paralympiques'], ['Ironman', 'Ultra-trail'], ['Vendée Globe', 'Route du Rhum']
    ]
  };
  for (const cat in GEEK2) PAIRES[cat] = (PAIRES[cat] || []).concat(GEEK2[cat]);

  // Thème demandé par Boris
  PAIRES['Dragon Ball'] = [
    ['Goku', 'Vegeta'], ['Gohan', 'Goten'], ['Trunks', 'Trunks du futur'], ['Krilin', 'Yamcha'], ['Ten Shin Han', 'Chaozu'],
    ['Piccolo', 'Kami-sama'], ['Bulma', 'Chichi'], ['Videl', 'Pan'], ['Tortue Géniale', 'Maître Karin'], ['Oolong', 'Plume'],
    ['Mr Popo', 'Dende'], ['Mr Satan', 'Mr Boo'], ['Raditz', 'Nappa'], ['Freezer', 'Cooler'], ['Cell', 'Majin Boo'],
    ['Broly', 'Bardock'], ['C-17', 'C-18'], ['C-16', 'C-19'], ['Docteur Gero', 'Capitaine Ginyu'], ['Zarbon', 'Dodoria'],
    ['Beerus', 'Whis'], ['Zeno', 'Kaioshin'], ['Jiren', 'Hit'], ['Goku Black', 'Zamasu'], ['Gogeta', 'Vegeto'],
    ['Gotenks', 'Kefla'], ['Baby', 'Li Shenron'], ['Babidi', 'Dabura'], ['Tao Pai Pai', 'Général Blue'], ['Le roi Kaio', 'Bubbles'],
    ['Super Saiyan', 'Super Saiyan 2'], ['Super Saiyan 3', 'Super Saiyan 4'], ['Super Saiyan God', 'Super Saiyan Blue'], ['Ultra Instinct', 'Ultra Ego'], ['Oozaru', 'Golden Oozaru'],
    ['Kamehameha', 'Final Flash'], ['Genkidama', 'Makankosappo'], ['Kienzan', 'Taiyoken'], ['Big Bang Attack', 'Galick Ho'], ['Masenko', 'Kaméhaméha père-fils'],
    ['Kaioken', 'Fusion'], ['Téléportation', 'Boucles d’oreilles Potara'], ['Danse de la fusion', 'Potara'], ['Haricot magique', 'Senzu'], ['Nuage magique', 'Bâton magique'],
    ['Boules de cristal', 'Radar'], ['Shenron', 'Porunga'], ['Capsule Corp', 'Kame House'], ['Planète Namek', 'Planète Vegeta'], ['Salle de l’Esprit et du Temps', 'Tour de Karin'],
    ['Championnat du monde des arts martiaux', 'Tournoi du Pouvoir'], ['Jeux de Cell', 'Tournoi de l’au-delà'], ['Scouter', 'Armure saiyan'], ['Queue de singe', 'Pleine lune'], ['Patrouille du temps', 'Machine à remonter le temps'],
    ['Saiyan', 'Namek'], ['Terrien', 'Androïde'], ['Dragon Ball Z', 'Dragon Ball GT'], ['Dragon Ball Super', 'Dragon Ball Daima'], ['Akira Toriyama', 'Toyotarō'],
    ['Cha-La Head-Cha-La', 'Générique de Dragon Ball'], ['Club Dorothée', 'Récré A2'], ['Dragon Ball Sparking', 'Dragon Ball FighterZ'], ['Puissance de combat', 'Niveau de ki'], ['Aura', 'Énergie']
  ];

  PAIRES['Dragon Ball'] = PAIRES['Dragon Ball'].concat([
    // personnages
    ['Sangoku enfant', 'Sangoku adulte'], ['Gohan enfant', 'Great Saiyaman'], ['Vegeta', 'Majin Vegeta'], ['Trunks enfant', 'Goten enfant'], ['Bra', 'Pan'],
    ['Lunch', 'Lunch blonde'], ['Yajirobe', 'Karin'], ['Upa', 'Bora'], ['Arale', 'Senbei Norimaki'], ['Pilaf', 'Mai'],
    ['Shû', 'Mai'], ['Armée du Ruban Rouge', 'Patrouille galactique'], ['Général Blue', 'Colonel Silver'], ['Commandant Red', 'Docteur Gero'], ['Sergent Metallic', 'C-8'],
    ['Tambourine', 'Piccolo Daimaô'], ['Garlic Jr.', 'Turles'], ['Slug', 'Janemba'], ['Bojack', 'Hildegarn'], ['Paragus', 'Gine'],
    ['Roi Vegeta', 'Tarble'], ['Kakarot', 'Sangoku'], ['Recoome', 'Burter'], ['Jeice', 'Guldo'], ['Commando Ginyu', 'Forces spéciales'],
    ['Cui', 'Appule'], ['Roi Cold', 'Freezer'], ['Golden Freezer', 'Black Freezer'], ['Cell imparfait', 'Cell parfait'], ['Cell Jr.', 'Saibaman'],
    ['Super Boo', 'Kid Boo'], ['Majin Boo gros', 'Boo maigre'], ['Spopovich', 'Yamu'], ['Kibito', 'Kibitoshin'], ['Kaioshin de l’Est', 'Vieux Kaioshin'],
    ['Champa', 'Vados'], ['Cabba', 'Caulifla'], ['Kale', 'Kefla'], ['Toppo', 'Dyspo'], ['Grand Prêtre', 'Daishinkan'],
    ['Merus', 'Moro'], ['Granolah', 'Gas'], ['Gamma 1', 'Gamma 2'], ['Orange Piccolo', 'Gohan Beast'], ['Docteur Hedo', 'Magenta'],
    ['Fu', 'Mira'], ['Towa', 'Démon Dabura'], ['Glorio', 'Gomah'], ['Neva', 'Shin'], ['Panzy', 'Kaioshin miniature'],
    ['Super 17', 'Hell Fighter 17'], ['Uub', 'Boo réincarné'], ['Goku Jr.', 'Vegeta Jr.'], ['Ryu Shenron', 'Ombre de dragon'], ['Giru', 'Arale'],
    // techniques et formes
    ['Kaioken x10', 'Kaioken x20'], ['Super Saiyan Rosé', 'Super Saiyan Blue Évolution'], ['Majin', 'Contrôle de Babidi'], ['Golden Form', 'Forme finale'], ['Forme parfaite', 'Forme imparfaite'],
    ['Super Kamehameha', 'Kamehameha x10'], ['Final Shine', 'Big Bang Kamehameha'], ['Death Ball', 'Supernova'], ['Destructeur de disque', 'Kienzan double'], ['Death Beam', 'Rayon de Dodoria'],
    ['Super Ghost Kamikaze', 'Galactic Donut'], ['Kikoho', 'Shin Kikoho'], ['Bakuhatsuha', 'Kiai'], ['Zanzoken', 'Image rémanente'], ['Body Change', 'Fusion par absorption'],
    ['Hakai', 'Effacement de Zeno'], ['Mafuba', 'Piège Mafuba'], ['Régénération', 'Absorption'], ['Autodestruction', 'Explosion de Vegeta'], ['Bukujutsu', 'Lévitation'],
    // objets, lieux, événements
    ['Capsule Hoi-Poi', 'Capsule de vaisseau'], ['Vaisseau de Bulma', 'Navette de Freezer'], ['Bracelet de Kaio', 'Halo'], ['Chemin du serpent', 'Palais d’Enma'], ['Planète de Kaio', 'Planète des Kaioshin'],
    ['Palais de Dieu', 'Tour de Karin'], ['Village Pingouin', 'West City'], ['Montagne Paozu', 'Kame House'], ['Île de Tortue Géniale', 'Île des Gros Poissons'], ['Planète Beerus', 'Planète Zeno'],
    ['Arc Saiyan', 'Arc Namek'], ['Arc Cell', 'Arc Boo'], ['Arc Freezer', 'Arc Freezer ressuscité'], ['Arc Black Goku', 'Arc Moro'], ['Fusion de Zamasu', 'Zamasu immortel'],
    ['Super Dragon Balls', 'Dragon Balls noires'], ['Dragon Balls de Namek', 'Dragon Balls de la Terre'], ['Vœu de Pilaf', 'Vœu d’Oolong'], ['Uniforme de la tortue', 'Tenue de Vegeta'], ['Carapace de Tortue Géniale', 'Poids d’entraînement'],
    ['Gravité x100', 'Chambre de gravité'], ['Sablier de la Salle du temps', 'Porte de la Salle du temps'], ['Patrick Borg', 'Éric Legrand'], ['Dragon Ball Évolution', 'Film live américain'], ['Battle of Gods', 'La Résurrection de F']
  ]);
  const LISTE = [];
  for (const cat in PAIRES) for (const p of PAIRES[cat]) LISTE.push({ cat, a: p[0], b: p[1] });
  // ensembles de thèmes, sélectionnables d'un coup dans le salon
  const GROUPES = {
    'Quotidien': ['Cuisine', 'Boissons', 'Maison & objets', 'Vêtements', 'Animaux', 'Métiers & gens', 'Transports', 'Corps & santé', 'École & bureau', 'Nature & météo'],
    'Sorties & fêtes': ['Lieux', 'Loisirs & sport', 'Fêtes & moments', 'Soirée & apéro', 'Musique & spectacles', 'Pays & villes', 'Enfance'],
    'Geek & pop culture': ['Anime & manga', 'Jeux vidéo', 'Films & séries', 'Super-héros & fantasy', 'Internet & réseaux', 'Imaginaire & écrans', 'Dragon Ball'],
    'Culture & stars': ['Musique & artistes', 'Sport & champions', 'Sciences & espace', 'Films & séries', 'Pays & villes']
  };
  const api = { PAIRES, LISTE, CATS: Object.keys(PAIRES), GROUPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Mots = api;
})(this);
