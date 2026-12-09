/* Tac au Bac ! — les catégories. « classique » : celles du petit bac de toujours ; « fun » : plus originales ; « geek » : Pokémon, mangas, animés, jeux vidéo…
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

  const geek = `
Pokémon|Pokémon de type Normal
Pokémon|Pokémon de type Feu
Pokémon|Pokémon de type Eau
Pokémon|Pokémon de type Plante
Pokémon|Pokémon de type Électrik
Pokémon|Pokémon de type Glace
Pokémon|Pokémon de type Combat
Pokémon|Pokémon de type Poison
Pokémon|Pokémon de type Sol
Pokémon|Pokémon de type Vol
Pokémon|Pokémon de type Psy
Pokémon|Pokémon de type Insecte
Pokémon|Pokémon de type Roche
Pokémon|Pokémon de type Spectre
Pokémon|Pokémon de type Dragon
Pokémon|Pokémon de type Ténèbres
Pokémon|Pokémon de type Acier
Pokémon|Pokémon de type Fée
Pokémon|Pokémon (n’importe lequel)
Pokémon|Attaque Pokémon
Pokémon|Pokémon légendaire ou fabuleux
Pokémon|Pokémon de 1re génération
Pokémon|Dresseur ou personnage de Pokémon
Pokémon|Ville, région ou objet de Pokémon
Dragon Ball|Personnage de Dragon Ball
Dragon Ball|Technique ou attaque de Dragon Ball
Dragon Ball|Méchant de Dragon Ball
Dragon Ball|Lieu, planète ou objet de Dragon Ball
One Piece|Personnage de One Piece
One Piece|Pirate de One Piece
One Piece|Fruit du démon ou attaque de One Piece
One Piece|Île ou lieu de One Piece
Naruto|Personnage de Naruto
Naruto|Technique, clan ou village de Naruto
Personnage de My Hero Academia
Personnage de Demon Slayer
Personnage de L’Attaque des Titans
Personnage de Jujutsu Kaisen
Personnage de Bleach
Personnage de Hunter × Hunter
Personnage de Death Note
Personnage de Fullmetal Alchemist
Personnage des Chevaliers du Zodiaque
Personnage de JoJo’s Bizarre Adventure
Personnage de Fairy Tail
Personnage de One Punch Man
Personnage de Sailor Moon
Personnage de Yu-Gi-Oh!
Personnage de Digimon
Personnage d’anime des années 80-90
Film ou personnage du studio Ghibli
Manga|Titre de manga
Manga|Titre d’anime
Manga|Personnage de manga (n’importe lequel)
Manga|Attaque ou technique de manga
Manga|Méchant de manga ou d’anime
Manga|Mangaka (auteur de manga)
Manga|Mot japonais
Manga|Plat japonais
Personnage de l’univers Mario
Personnage ou lieu de Zelda
Personnage de jeu de combat
Personnage de Final Fantasy
Champion de League of Legends
Jeu Nintendo
Console de jeu
Créature ou objet de Minecraft
Harry Potter|Personnage de Harry Potter
Harry Potter|Sort ou objet magique de Harry Potter
Personnage de Star Wars
Personnage du Seigneur des Anneaux
Super-héros ou méchant Marvel
Personnage de DC Comics
Personnage de Game of Thrones
Personnage des Simpson
Personnage de Kaamelott
Personnage d’Astérix
Mot de geek`;

  const lines = t => t.split('\n').map(x => x.trim()).filter(Boolean);
  // geek : « Groupe|Catégorie » (au plus quelques catégories d'un même groupe par manche)
  const groups = {};
  const g = lines(geek).map(l => { const [a, b] = l.includes('|') ? l.split('|') : [null, l]; if (a) groups[b] = a; return b; });
  root.BAC_CATS = { classique: lines(classique), fun: lines(fun), geek: g, groups };
})(typeof window !== 'undefined' ? window : globalThis);
