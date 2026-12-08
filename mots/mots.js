/* Faux-Semblant : paires de mots proches. Pour chaque manche, un mot va aux Initiés et l'autre aux Sosies (au hasard). */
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
  const LISTE = [];
  for (const cat in PAIRES) for (const p of PAIRES[cat]) LISTE.push({ cat, a: p[0], b: p[1] });
  const api = { PAIRES, LISTE, CATS: Object.keys(PAIRES) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Mots = api;
})(this);
