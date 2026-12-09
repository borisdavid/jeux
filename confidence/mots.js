/* Dans la Confidence : mots secrets, par difficulté. Des choses qu'on peut deviner par oui / non.
   Ajouter des mots : n'importe où dans la bonne liste (un test vérifie qu'il n'y a pas de doublon). */
(function (root) {
  const L = t => t.split('|').map(w => w.trim()).filter(Boolean);
  root.CONF_MOTS = {
    facile: L(`
      Chat|Chien|Cheval|Vache|Cochon|Mouton|Poule|Lapin|Souris|Éléphant|Girafe|Lion|Tigre|Singe|Ours|Loup|Renard|Serpent|Crocodile|Tortue|
      Requin|Dauphin|Baleine|Poisson rouge|Pingouin|Hibou|Aigle|Perroquet|Abeille|Papillon|Araignée|Escargot|Grenouille|Kangourou|Zèbre|
      Pomme|Banane|Fraise|Orange|Citron|Cerise|Ananas|Pastèque|Carotte|Tomate|Pomme de terre|Champignon|Oignon|Salade|
      Pain|Fromage|Beurre|Œuf|Lait|Chocolat|Bonbon|Gâteau|Glace|Pizza|Frites|Hamburger|Croissant|Crêpe|Soupe|Pâtes|Riz|Sandwich|Yaourt|Miel|
      Café|Thé|Eau|Jus d’orange|Soda|
      Table|Chaise|Lit|Canapé|Armoire|Lampe|Miroir|Fenêtre|Porte|Escalier|Tapis|Rideau|Oreiller|Couverture|Réveil|Horloge|
      Frigo|Four|Micro-ondes|Grille-pain|Casserole|Poêle|Fourchette|Couteau|Cuillère|Assiette|Verre|Bouteille|Tasse|
      Télévision|Téléphone|Ordinateur|Télécommande|Appareil photo|Radio|Ampoule|Pile|Clé|Cadenas|
      Brosse à dents|Dentifrice|Savon|Shampoing|Serviette|Peigne|Douche|Baignoire|Toilettes|
      Chaussure|Chaussette|Pantalon|Robe|Jupe|Chemise|Pull|Manteau|Chapeau|Casquette|Écharpe|Gants|Lunettes|Montre|Bague|Collier|Sac à dos|Parapluie|Pyjama|Maillot de bain|
      Voiture|Vélo|Moto|Bus|Train|Avion|Bateau|Camion|Tracteur|Trottinette|Hélicoptère|Métro|Taxi|Fusée|
      Maison|École|Hôpital|Boulangerie|Supermarché|Piscine|Plage|Forêt|Montagne|Mer|Rivière|Lac|Île|Désert|Parc|Jardin|Ferme|Église|Château|Pont|Zoo|Cinéma|Gare|Aéroport|Restaurant|
      Soleil|Lune|Étoile|Nuage|Pluie|Neige|Arc-en-ciel|Orage|Vent|Arbre|Fleur|Herbe|Rose|Sapin de Noël|Feuille|
      Ballon|Poupée|Puzzle|Cerf-volant|Toboggan|Balançoire|Jeu de cartes|Dé|Peluche|Console de jeux|Trampoline|
      Crayon|Stylo|Gomme|Cahier|Livre|Ciseaux|Règle|Cartable|Tableau noir|Colle|
      Guitare|Piano|Tambour|Violon|Trompette|Flûte|Micro|
      Médecin|Pompier|Policier|Boulanger|Professeur|Cuisinier|Pilote|Facteur|Coiffeur|Dentiste|Clown|Astronaute|Pirate|Princesse|Sorcière|Fantôme|Père Noël|Robot|Dragon|Licorne|
      Football|Tennis|Natation|Ski|Bonhomme de neige|Château de sable|Anniversaire|Noël|Pique-nique|Vacances|
      Feu|Bougie|Cheminée|Valise|Tente|Boussole|Carte au trésor|Trésor|Couronne|Épée|Bouclier|Lettre|Cadeau|Argent|Pièce de monnaie
    `),
    moyen: L(`
      Hérisson|Écureuil|Chauve-souris|Hippopotame|Rhinocéros|Panda|Koala|Paresseux|Pieuvre|Méduse|Homard|Crabe|Phoque|Flamant rose|Paon|Cygne|Moustique|Fourmi|Coccinelle|Scorpion|Caméléon|Chameau|Lama|Castor|Taupe|Corbeau|Mouette|Cerf|Sanglier|Autruche|
      Avocat (fruit)|Kiwi|Noix de coco|Aubergine|Brocoli|Artichaut|Poireau|Radis|Cornichon|Olive|Châtaigne|Cacahuète|Popcorn|Raclette|Fondue|Quiche|Omelette|Lasagnes|Sushi|Couscous|Kebab|Macaron|Tiramisu|Barbe à papa|Pain d’épices|Galette des rois|Huître|Saucisson|Moutarde|Mayonnaise|Ketchup|Confiture|Vinaigre|Cannelle|
      Champagne|Bière|Vin rouge|Cidre|Cocktail|Chocolat chaud|Tisane|Smoothie|
      Aspirateur|Lave-linge|Lave-vaisselle|Sèche-cheveux|Fer à repasser|Bouilloire|Cafetière|Mixeur|Ventilateur|Radiateur|Climatiseur|Thermomètre|Balance|Poubelle|Boîte aux lettres|Sonnette|Interrupteur|Prise électrique|Rallonge|Chargeur|Casque audio|Enceinte|Imprimante|Clé USB|Souris d’ordinateur|Clavier|Écran|Tablette|Montre connectée|Drone|Manette|
      Tournevis|Marteau|Perceuse|Scie|Clou|Vis|Échelle|Pelle|Râteau|Tondeuse|Arrosoir|Brouette|Tuyau d’arrosage|Sécateur|Hache|
      Ceinture|Cravate|Nœud papillon|Bretelles|Sandales|Bottes|Talons hauts|Pantoufles|Short|Salopette|Veste en cuir|Gilet|Moufles|Bonnet|Perruque|Masque|Costume|Uniforme|Tablier|Sac à main|Portefeuille|Boucles d’oreilles|Bracelet|Lunettes de soleil|
      Ambulance|Sous-marin|Montgolfière|Téléphérique|Planche à voile|Kayak|Voilier|Paquebot|Tramway|Camping-car|Caravane|Skateboard|Rollers|Luge|Patins à glace|Parachute|Péniche|
      Bibliothèque|Musée|Théâtre|Stade|Prison|Mairie|Pharmacie|Banque|Boucherie|Fleuriste|Laverie|Station-service|Parking|Phare|Moulin|Grotte|Volcan|Cascade|Glacier|Marais|Falaise|Port|Fête foraine|Cirque|Casino|Discothèque|Camping|Hôtel|Salle de sport|Station de ski|Igloo|Cabane|Grenier|Cave|Garage|Balcon|Ascenseur|
      Tornade|Brouillard|Grêle|Éclair|Tremblement de terre|Éclipse|Comète|Planète|Météorite|Aurore boréale|Marée|Vague|Coquillage|Sable|Cactus|Palmier|Tournesol|Champignon vénéneux|Bambou|Chêne|Pomme de pin|Gland|Lierre|
      Échecs|Dames|Bowling|Billard|Fléchettes|Babyfoot|Flipper|Karaoké|Mots croisés|Sudoku|Rubik’s cube|Yoyo|Toupie|Bulles de savon|Pâte à modeler|Lego|Domino|Loto|Marelle|Cache-cache|
      Rugby|Basketball|Volleyball|Handball|Golf|Boxe|Judo|Escrime|Équitation|Surf|Plongée|Escalade|Marathon|Cyclisme|Patinage artistique|Pétanque|Ping-pong|Badminton|Yoga|Danse classique|Saut à l’élastique|Tir à l’arc|
      Saxophone|Harpe|Accordéon|Batterie|Harmonica|Orgue|Triangle|Xylophone|Chef d’orchestre|
      Agriculteur|Plombier|Électricien|Mécanicien|Vétérinaire|Pharmacien|Avocat (métier)|Juge|Journaliste|Photographe|Architecte|Infirmier|Serveur|Caissier|Chauffeur de taxi|Jardinier|Pâtissier|Boucher|Magicien|Acrobate|Plongeur|Bûcheron|Berger|Pêcheur|Détective|Espion|Chevalier|Roi|Vampire|Zombie|Sirène|Extraterrestre|Super-héros|Ninja|Cowboy|Viking|Momie|Lutin|Ogre|Fée|
      Mariage|Halloween|Pâques|Carnaval|Feu d’artifice|Réveillon|Baptême|Concert|Festival|Pyjama-party|Barbecue|Croisière|Road trip|Déménagement|Rentrée scolaire|Examen|
      Passeport|Billet de train|Carte bancaire|Ticket de caisse|Timbre|Enveloppe|Calendrier|Agenda|Carte postale|Journal|Magazine|Bande dessinée|Dictionnaire|Affiche|Tableau (peinture)|Statue|Photo|
      Brosse|Éponge|Balai|Serpillière|Seau|Pince à linge|Cintre|Aiguille|Fil|Bouton|Fermeture éclair|Épingle|Trombone|Agrafeuse|Post-it|Scotch|Calculatrice|Globe terrestre|Loupe|Microscope|Télescope|Jumelles|Lampe de poche|Allumette|Briquet|Extincteur|Sifflet|Menottes|Corde|Chaîne|Aimant|Sablier|Boule à neige|Tirelire|Hamac|Parasol|Transat|Bouée|Masque de plongée|Tuba|Palmes|Canne à pêche|Filet|Sac de couchage|Gourde|Thermos|Panier|Biberon|Tétine|Poussette|Berceau|Couche
    `),
    difficile: L(`
      Ornithorynque|Tatou|Fourmilier|Suricate|Mante religieuse|Luciole|Hippocampe|Narval|Morse|Raie|Anguille|Salamandre|Iguane|Tapir|Okapi|Gnou|Vautour|Pélican|Colibri|Termite|
      Truffe|Caviar|Foie gras|Escargots (plat)|Cuisses de grenouille|Tapenade|Ratatouille|Bouillabaisse|Choucroute|Cassoulet|Pot-au-feu|Gaspacho|Wasabi|Gingembre|Safran|Vanille|Réglisse|Chewing-gum|Guimauve|Nougat|
      Ombre|Écho|Reflet|Silence|Rêve|Cauchemar|Souvenir|Mensonge|Secret|Promesse|Rumeur|Fou rire|Hoquet|Bâillement|Éternuement|Chair de poule|Coup de soleil|Courbatures|Jet lag|Déjà-vu|Insomnie|Nostalgie|Jalousie|Vertige|Trac|Ennui|Hasard|Chance|Destin|Liberté|Paix|Gravité|Électricité|Magnétisme|Oxygène|Temps|Infini|Zéro|Alphabet|Gauche|Dimanche|Minuit|Printemps|Futur|
      Wi-Fi|Internet|Mot de passe|Selfie|Émoji|Hashtag|Podcast|Bug informatique|Virus|Code-barres|QR code|Algorithme|Intelligence artificielle|Batterie à plat|Notification|Pixel|Hologramme|Satellite|GPS|Bitcoin|
      Guillotine|Pyramide|Colisée|Tour Eiffel|Statue de la Liberté|Muraille de Chine|Big Ben|Mont-Saint-Michel|Titanic|Atlantide|Dinosaure|Mammouth|Homme de Cro-Magnon|Chevalier templier|Mousquetaire|Gladiateur|Samouraï|Pharaon|Napoléon|
      Sextant|Clepsydre|Cadran solaire|Baromètre|Paratonnerre|Girouette|Éolienne|Panneau solaire|Barrage|Centrale nucléaire|Usine|Gratte-ciel|Labyrinthe|Échafaudage|Grue|Bulldozer|Rouleau compresseur|Feu rouge|Rond-point|Péage|Radar|Embouteillage|Passage piéton|Panneau stop|
      Trou noir|Big Bang|Voie lactée|Station spatiale|Astéroïde|Saturne|Mars|Constellation|Équateur|Pôle Nord|Fuseau horaire|Tsunami|Avalanche|Sécheresse|Inondation|Canicule|Sables mouvants|Geyser|Iceberg|Oasis|Mirage|Récif de corail|Mangrove|Savane|Toundra|Jungle|Steppe|Canyon|Fjord|Atoll|
      Vaccin|Radiographie|Plâtre|Béquilles|Pansement|Stéthoscope|Seringue|Fauteuil roulant|Appareil dentaire|Lentilles de contact|Prothèse|Ordonnance|Sieste|Somnambule|Hypnose|Méditation|Tatouage|Piercing|Moustache|Barbe|Cicatrice|Taches de rousseur|Fossette|Gaucher|Jumeaux|
      Élection|Impôts|Grève|Manifestation|Procès|Testament|Héritage|Loterie|Enchères|Soldes|Crédit|Faillite|Contravention|Permis de conduire|Carte d’identité|Curriculum vitae|Entretien d’embauche|Retraite|Télétravail|Réunion|
      Origami|Calligraphie|Tricot|Poterie|Vitrail|Mosaïque|Graffiti|Mime|Ventriloque|Marionnette|Opéra|Ballet|Comédie musicale|Feuilleton|Dessin animé|Effets spéciaux|Bande-annonce|Générique|Sous-titres|Oscar|Tapis rouge|Paparazzi|Autographe|Fan-club|Playlist|Vinyle|Cassette audio|Walkman|Juke-box|Gramophone|
      Escape game|Speed dating|Colocation|Covoiturage|Auto-stop|Lune de miel|Enterrement de vie de garçon|Crémaillère|Brocante|Vide-grenier|Marché de Noël|Chasse aux œufs|Poisson d’avril|Bonne résolution|Horoscope|Boule de cristal|Tarot|Fer à cheval|Trèfle à quatre feuilles|Chat noir|Miroir brisé|Vendredi 13|Superstition|Porte-bonheur|Vœu|
      Paillasson|Abat-jour|Store|Volet|Gouttière|Cheminée d’usine|Serrure|Judas|Interphone|Digicode|Cloche|Vitraux|Confessionnal|Orgue de barbarie|Carrousel|Grande roue|Montagnes russes|Train fantôme|Auto-tamponneuse|Pêche aux canards|Stand de tir|Machine à pince
    `)
  };
})(typeof window !== 'undefined' ? window : globalThis);
