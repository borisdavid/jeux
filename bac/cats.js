/* Tac au Bac ! — les catégories. « classique » : celles du petit bac de toujours ; « fun » : plus originales.
   Une catégorie par ligne. Chargé par le téléphone, la TV et les tests (window.BAC_CATS). */
(function (root) {
  const classique = `
Prénom
Pays
Ville
Animal
Fruit ou légume
Métier
Objet
Marque
Célébrité
Film
Sport
Instrument de musique
Couleur
Plat ou aliment
Partie du corps
Vêtement ou accessoire
Personnage de fiction
Chanteur ou groupe
Série télé
Moyen de transport
Fleur ou plante
Boisson
Verbe
Adjectif
Département ou région de France
Capitale
Fleuve, rivière ou mer
Oiseau
Insecte ou petite bête
Poisson ou animal marin
Meuble
Outil
Jeu ou jouet
Dessert ou gâteau
Fromage
Légume
Arbre
Matière ou tissu
Personnage historique
Sportif ou sportive`;

  const fun = `
Chose qu’on trouve dans une cuisine
Chose qu’on trouve dans une salle de bain
Chose qu’on met dans une valise
Chose qui fait du bruit
Chose ronde
Chose qui pique
Chose qui colle
Chose qui sent mauvais
Chose qui se mange au petit-déjeuner
Chose qu’on peut casser
Chose qu’on garde dans sa poche
Chose qu’on trouve à la plage
Chose qu’on trouve à la montagne
Chose qu’on trouve dans un supermarché
Chose qu’on trouve dans un cartable
Chose qu’on offre à Noël
Chose qu’on fait le dimanche
Chose qu’on ne prête jamais
Excuse pour être en retard
Raison de rompre
Bonne résolution
Mot doux ou surnom amoureux
Insulte gentille
Gros mot (soft)
Mot anglais
Mot de plus de 8 lettres
Mot qui rime avec « ou »
Onomatopée
Expression ou proverbe
Émotion ou sentiment
Défaut
Qualité
Phobie ou peur
Superpouvoir
Super-héros ou méchant
Personnage de dessin animé
Personnage de jeu vidéo
Jeu vidéo
Application ou site web
Youtubeur ou influenceur
Chanson
Livre ou auteur
Dessin animé
Émission de télé
Danse
Loisir ou passe-temps
Activité de vacances
Destination de vacances
Monument ou lieu célèbre
Langue
Nationalité
Dieu, déesse ou créature mythique
Monstre ou créature imaginaire
Prénom de chien ou de chat
Prénom de vieux
Prénom à la mode
Nom de famille
Personnalité politique
Acteur ou actrice
Footballeur
Marque de voiture
Marque de vêtements
Enseigne ou magasin
Cocktail ou boisson alcoolisée
Plat qui se mange chaud
Sauce ou condiment
Épice ou herbe aromatique
Bonbon ou friandise
Céréale ou féculent
Spécialité régionale
Spécialité étrangère
Ustensile de cuisine
Appareil électrique
Objet de bureau
Objet en plastique
Objet en bois
Objet qu’on branche
Chose rouge
Chose verte
Chose jaune
Chose blanche
Chose qui vole
Chose qui flotte
Chose qui roule
Chose chaude
Chose froide
Chose molle
Chose qui coûte cher
Chose qu’on fait au lit
Chose qu’on fait en cachette
Chose qu’on ne dit pas à ses parents
Truc qu’on crie
Truc qu’on trouve dans un sac à main
Endroit où l’on dort
Pièce de la maison
Lieu de la ville
Magasin ou commerce
Maladie ou bobo
Médicament ou remède
Sport d’hiver
Sport de balle
Discipline olympique
Style de musique
Métier qui fait rêver
Métier qu’on ne voudrait pas faire
Personnage de conte
Animal de la ferme
Animal de la savane
Animal qu’on ne voudrait pas croiser
Animal domestique
Animal qui vit dans l’eau
Race de chien
Mot de la météo
Phénomène naturel
Planète, étoile ou objet de l’espace
Élément chimique
Matière scolaire
Fourniture scolaire
Mot du vocabulaire du foot
Mot de l’informatique
Mot d’ado
Mot savant
Mot qui finit en « -tion »
Mot avec un « z »
Mot de deux syllabes
Chose qu’on fait en soirée
Jeu de société ou jeu de cartes
Personne célèbre morte
Chanteur ou chanteuse française
Film d’animation
Personnage de Disney
Héros de bande dessinée
Héros de film d’action
Objet de déco
Accessoire de mode
Coiffure
Couleur de cheveux ou coupe
Partie d’une voiture
Partie d’une maison
Chose qu’on fait en voiture
Pays où l’on rêve d’aller
Ville d’Europe
Ville de France
Île
Montagne ou massif`;

  const lines = t => t.split('\n').map(x => x.trim()).filter(Boolean);
  root.BAC_CATS = { classique: lines(classique), fun: lines(fun) };
})(typeof window !== 'undefined' ? window : globalThis);
