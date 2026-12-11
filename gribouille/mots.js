/* Gribouille ! — les mots à dessiner, un par ligne dans chaque liste.
   facile : objets et animaux du quotidien ; moyen : un peu plus dur à dessiner ; difficile : expressions, métiers, actions, lieux ;
   geek : mangas, jeux vidéo, films et séries (noms connus, dessinables). */
(function (root) {
  const L = t => t.split('\n').map(x => x.trim()).filter(Boolean);
  root.GRIB_MOTS = {
    facile: L(`
chat
chien
poisson
oiseau
cheval
vache
cochon
mouton
lapin
souris
canard
poule
serpent
tortue
escargot
papillon
abeille
araignée
fourmi
coccinelle
grenouille
éléphant
girafe
lion
tigre
singe
ours
zèbre
crocodile
requin
baleine
dauphin
pieuvre
crabe
hibou
pingouin
renard
loup
kangourou
chameau
maison
voiture
vélo
bateau
avion
train
bus
camion
moto
fusée
hélicoptère
tracteur
soleil
lune
étoile
nuage
pluie
neige
arc-en-ciel
éclair
arbre
fleur
feuille
champignon
cactus
montagne
volcan
île
plage
mer
rivière
pomme
banane
poire
cerise
fraise
raisin
citron
orange
ananas
pastèque
carotte
tomate
pizza
gâteau
glace
bonbon
pain
fromage
œuf
frites
hamburger
croissant
baguette
sucette
chocolat
café
bouteille
verre
tasse
assiette
fourchette
couteau
cuillère
casserole
table
chaise
lit
canapé
lampe
porte
fenêtre
escalier
clé
horloge
téléphone
télévision
ordinateur
livre
crayon
stylo
ciseaux
règle
cartable
gomme
lunettes
chapeau
casquette
chaussure
chaussette
pantalon
t-shirt
robe
écharpe
gants
parapluie
sac
montre
bague
couronne
ballon
balle
toupie
cerf-volant
poupée
robot
dé
guitare
piano
tambour
trompette
violon
micro
cloche
cadeau
bougie
lettre
enveloppe
cœur
bonhomme de neige
sapin
fantôme
citrouille
squelette
pirate
sirène
dragon
licorne
château
tente
phare
pont
tour
igloo
moulin
puits
nez
bouche
œil
oreille
main
pied
dent
cheveux
barbe
moustache
os
bébé
roi
reine
princesse
clown
sorcière
ange
étoile de mer
coquillage
ancre
drapeau
bouée
seau
pelle
râteau
arrosoir
brosse à dents
dentifrice
savon
baignoire
douche
toilettes
miroir
peigne
serviette
ampoule
prise
pile
aimant
loupe
boussole
carte
trésor
épée
bouclier
arc
flèche
marteau
tournevis
clou
scie
échelle
brouette
boîte aux lettres
panneau stop
feu rouge
ambulance
camion de pompiers
voiture de police
sous-marin
parachute
montgolfière
skateboard
trottinette
ski
luge
patin à glace
raquette
but
panier de basket
médaille
coupe
podium
nid
toile d’araignée
ver de terre
chenille
hérisson
écureuil
castor
panda
koala
paon
flamant rose
perroquet
mouette
chauve-souris
vampire
momie
zombie
extraterrestre
soucoupe volante
planète
comète
astronaute
`),
    moyen: L(`
aspirateur
grille-pain
micro-ondes
frigo
machine à laver
fer à repasser
cafetière
bouilloire
mixeur
sèche-cheveux
ventilateur
radiateur
cheminée
balançoire
toboggan
manège
grande roue
montagnes russes
cirque
chapiteau
jongleur
magicien
lapin dans un chapeau
baguette magique
boule de cristal
tapis volant
lampe magique
génie
chevalier
armure
catapulte
canon
donjon
pont-levis
trône
sceptre
pharaon
pyramide
sphinx
dinosaure
mammouth
fossile
homme préhistorique
caverne
feu de camp
sac de couchage
jumelles
appareil photo
caméra
projecteur
cinéma
pop-corn
ticket
théâtre
rideau
masque
marionnette
spectacle
concert
batterie
harpe
accordéon
saxophone
flûte
casque audio
vinyle
radio
haut-parleur
manette
console
clavier
souris d’ordinateur
imprimante
écran
satellite
antenne
radar
télescope
microscope
éprouvette
smartphone
code-barres
caddie
caisse enregistreuse
portefeuille
billet
pièce de monnaie
tirelire
coffre-fort
cadenas
menottes
prison
juge
avocat
policier
pompier
docteur
infirmière
dentiste
vétérinaire
boulanger
boucher
cuisinier
serveur
coiffeur
facteur
jardinier
peintre
sculpteur
photographe
plombier
mécanicien
pilote
capitaine
marin
pêcheur
canne à pêche
filet
hameçon
aquarium
bocal
cage
niche
laisse
os à ronger
épouvantail
moissonneuse
grange
ferme
étable
poulailler
ruche
miel
confiture
tartine
sandwich
salade
soupe
spaghetti
sushi
taco
crêpe
gaufre
donut
cupcake
macaron
barbe à papa
pomme d’amour
hot-dog
kebab
raclette
fondue
escargot de Bourgogne
camembert
huître
homard
crevette
méduse
hippocampe
tortue de mer
plongeur
tuba
palmes
masque de plongée
surf
planche à voile
voilier
canoë
radeau
gilet de sauvetage
maître-nageur
château de sable
parasol
transat
crème solaire
lunettes de soleil
coup de soleil
tornade
tsunami
tremblement de terre
avalanche
iceberg
désert
oasis
palmier
jungle
cascade
grotte
forêt
champ
prairie
marais
glacier
geyser
aurore boréale
éclipse
croissant de lune
trou noir
station spatiale
alien
robot aspirateur
drone
GPS
chargeur
câble
clé USB
wifi
selfie
emoji
hashtag
pouce levé
cœur brisé
bisou
câlin
clin d’œil
larme
sourire
colère
peur
fatigue
rhume
éternuement
fièvre
thermomètre
pansement
béquilles
fauteuil roulant
plâtre
seringue
pilule
stéthoscope
hôpital
école
tableau noir
craie
cantine
récréation
bibliothèque
musée
statue
fontaine
banc
lampadaire
ascenseur
gratte-ciel
tour Eiffel
statue de la Liberté
arc de triomphe
pyramide du Louvre
gare
aéroport
port
autoroute
rond-point
péage
station-service
garage
parking
embouteillage
feu d’artifice
confettis
guirlande
ballon de baudruche
piñata
chapeau de fête
gâteau d’anniversaire
bougie d’anniversaire
mariage
bouquet
bague de fiançailles
lune de miel
valise
passeport
carte postale
globe terrestre
mappemonde
sablier
calendrier
réveil
pendule
coucou
mètre ruban
niveau à bulle
perceuse
clé à molette
pince
boulon
vis
`),
    difficile: L(`
avoir un chat dans la gorge
tomber dans les pommes
poisson d’avril
pleuvoir des cordes
coup de foudre
mettre les pieds dans le plat
avoir la tête dans les nuages
casser les pieds
poser un lapin
être dans la lune
donner sa langue au chat
coûter les yeux de la tête
il y a anguille sous roche
la goutte de trop
monter sur ses grands chevaux
quand les poules auront des dents
avoir le cafard
faire la grasse matinée
prendre la mouche
mettre la charrue avant les bœufs
une pierre deux coups
tirer les vers du nez
avoir un poil dans la main
se lever du pied gauche
être sur son trente-et-un
mettre son grain de sel
raconter des salades
jeter l’éponge
avoir le bras long
faire chou blanc
gravité
électricité
magnétisme
évolution
photosynthèse
réchauffement climatique
recyclage
démocratie
élection
manifestation
grève
liberté
justice
amitié
jalousie
nostalgie
insomnie
cauchemar
rêve
souvenir
silence
écho
ombre
reflet
vertige
hypnose
télépathie
déjà-vu
somnambule
paresse
gourmandise
avarice
procrastination
lundi matin
heure de pointe
bouchon de champagne
panne de courant
dégât des eaux
fuite d’eau
pneu crevé
panne d’essence
contrôle technique
déménagement
pendaison de crémaillère
enterrement de vie de garçon
mariage pluvieux
crise de la quarantaine
retraite
anniversaire surprise
réveillon
saint-valentin
chasse aux œufs
fête des voisins
soirée pyjama
karaoké
blind test
escape game
partie de cache-cache
chat perché
un deux trois soleil
saut à l’élastique
parachutisme
plongée sous-marine
alpinisme
spéléologie
méditation
yoga
musculation
marathon
tour de France
Jeux olympiques
coupe du monde
match nul
carton rouge
penalty
hors-jeu
arbitre
pom-pom girl
mascotte
supporter
ola
téléphérique
funiculaire
paquebot
porte-avions
sous-marin nucléaire
moissonneuse-batteuse
bulldozer
grue
pelleteuse
centrale nucléaire
éolienne
panneau solaire
barrage
phare breton
moulin à vent
tour de Pise
Big Ben
Colisée
muraille de Chine
Mont-Saint-Michel
Stonehenge
île de Pâques
chutes du Niagara
triangle des Bermudes
Atlantide
Père Noël
fée des dents
lutin
farfadet
yéti
monstre du Loch Ness
loup-garou
cyclope
minotaure
pégase
phénix
centaure
Gorgone
sirène de bateau
radeau de la Méduse
la Joconde
le Penseur
le Cri
la nuit étoilée
`),
    geek: L(`
Pikachu
Pokéball
Dracaufeu
Bulbizarre
Carapuce
Salamèche
Rondoudou
Ronflex
Évoli
Mewtwo
Magicarpe
Psykokwak
Sacha
Team Rocket
Super Mario
Luigi
Yoshi
Bowser
Princesse Peach
champignon de Mario
carapace bleue
tuyau vert
Donkey Kong
Pac-Man
fantôme de Pac-Man
Tetris
Sonic
Zelda
Link
Master Sword
Kirby
Minecraft
Creeper
pioche en diamant
Among Us
imposteur
Fortnite
bus de combat
Lara Croft
Space Invaders
manette de NES
Game Boy
borne d’arcade
Goku
Kamehameha
Shenron
Super Saiyan
Vegeta
Piccolo
Naruto
Rasengan
bandeau de Konoha
Sharingan
One Piece
Luffy
chapeau de paille
Fruit du Démon
Zoro
Tanjiro
Nezuko
Totoro
Chihiro
Sans-Visage
Kiki la petite sorcière
Pokédex
Death Note
L’Attaque des Titans
Titan colossal
All Might
Doraemon
Hello Kitty
Astérix
Obélix
menhir
potion magique
Tintin
Milou
Schtroumpf
Gaston Lagaffe
Lucky Luke
Spirou
Harry Potter
cicatrice en éclair
Poudlard
Choixpeau
Vif d’or
balai de sorcier
Dobby
Voldemort
Hedwige
Dark Vador
sabre laser
Yoda
Chewbacca
R2-D2
Étoile de la Mort
Stormtrooper
Baby Yoda
Gandalf
l’Anneau unique
Gollum
Hobbit
Batman
Batmobile
Superman
Spider-Man
Iron Man
Captain America
bouclier de Captain America
Thor
marteau de Thor
Hulk
Wolverine
Deadpool
Thanos
gant de l’infini
Joker
Wonder Woman
Shrek
Fiona
Le Roi Lion
Simba
Nemo
Dory
Buzz l’Éclair
Woody
Toy Story
Minion
Olaf
La Reine des neiges
Stitch
Mickey
Bob l’éponge
Patrick l’étoile de mer
Homer Simpson
donut des Simpson
Scooby-Doo
Godzilla
King Kong
E.T.
Terminator
Jurassic Park
Titanic
Retour vers le futur
DeLorean
Ghostbusters
Matrix
pilule rouge
Indiana Jones
James Bond
Squid Game
Stranger Things
Mercredi Addams
Pinocchio
Game of Thrones
Trône de fer
Le Petit Prince
Tardis
`)
  };
})(typeof window !== 'undefined' ? window : globalThis);
