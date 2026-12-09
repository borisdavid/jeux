/* C’est du Pipeau ! : questions perso à réponse chiffrée.
   Format d'une ligne : Question|min|max|unité|pas (unité et pas facultatifs ; « /10 » s'affiche collé au nombre).
   Au-delà du max, le joueur peut choisir « Plus de … » (case hors échelle).
   Ajouter des questions : n'importe où dans la bonne liste (un test vérifie le format et l'absence de doublon). */
(function (root) {
  const L = t => t.split('\n').map(w => w.trim()).filter(Boolean);
  root.PIPEAU_QUESTIONS = {
    tout: L(`
      Combien d’heures as-tu dormi la nuit dernière ?|0|14|h
      Combien de cafés bois-tu par jour en moyenne ?|0|10|cafés
      Combien de fois as-tu pris l’avion dans ta vie ?|0|60|vols
      Combien de pays as-tu visités ?|0|50|pays
      Combien de livres as-tu lus l’an dernier ?|0|60|livres
      Combien de paires de chaussures possèdes-tu ?|0|40|paires
      Combien de fois par mois vas-tu au cinéma ?|0|10|fois
      Sur 10, à quel point aimes-tu les épinards ?|0|10|/10
      Sur 10, à quel point as-tu peur des araignées ?|0|10|/10
      Sur 10, à quel point chantes-tu juste ?|0|10|/10
      Sur 10, à quel point es-tu bon·ne en cuisine ?|0|10|/10
      Sur 10, à quel point es-tu ordonné·e ?|0|10|/10
      Sur 10, à quel point es-tu frileux·se ?|0|10|/10
      Sur 10, à quel point es-tu mauvais·e perdant·e ?|0|10|/10
      Sur 10, à quel point aimes-tu danser ?|0|10|/10
      Sur 10, à quel point es-tu ponctuel·le ?|0|10|/10
      Sur 10, à quel point es-tu sportif·ve ?|0|10|/10
      Sur 10, à quel point es-tu gourmand·e ?|0|10|/10
      Sur 10, à quel point as-tu le vertige ?|0|10|/10
      Sur 10, à quel point aimes-tu le fromage qui pue ?|0|10|/10
      Sur 10, à quel point es-tu doué·e en orthographe ?|0|10|/10
      Sur 10, à quel point es-tu bavard·e ?|0|10|/10
      Sur 10, à quel point es-tu têtu·e ?|0|10|/10
      Sur 10, à quel point aimes-tu les films d’horreur ?|0|10|/10
      Sur 10, à quel point es-tu fan de Noël ?|0|10|/10
      Combien de temps passes-tu sous la douche ? (en minutes)|0|45|min
      Combien de minutes mets-tu pour te préparer le matin ?|0|120|min
      Combien de kilomètres fais-tu par jour pour aller travailler ou étudier ?|0|100|km
      Combien d’applications as-tu sur ton téléphone ?|0|200|applis
      Combien de photos as-tu dans ton téléphone ?|0|30000|photos
      Combien de mails non lus as-tu en ce moment ?|0|5000|mails
      Combien d’heures par jour passes-tu sur ton téléphone ?|0|14|h
      Combien de fois as-tu déménagé dans ta vie ?|0|25|fois
      Combien de plantes vertes as-tu chez toi ?|0|40|plantes
      Combien de fois par semaine fais-tu du sport ?|0|10|fois
      Combien de séries as-tu commencées sans les finir ?|0|40|séries
      Combien de fois as-tu vu ton film préféré ?|0|50|fois
      Combien de langues sais-tu dire « bonjour » ?|1|30|langues
      Combien de pompes peux-tu faire d’affilée ?|0|80|pompes
      Combien de temps peux-tu tenir en apnée ? (en secondes)|0|180|s
      Combien de fois par an vas-tu chez le coiffeur ?|0|15|fois
      Combien de tasses ou de mugs as-tu dans ta cuisine ?|0|50|tasses
      Combien de fois as-tu cassé ton téléphone (écran compris) ?|0|15|fois
      Combien d’objets traînent sur ta table de chevet en ce moment ?|0|30|objets
      Combien de stylos as-tu chez toi, à peu près ?|0|100|stylos
      Combien de fois appuies-tu sur « répéter » quand ton réveil sonne ?|0|10|fois
      Combien de réveils programmes-tu le matin ?|0|10|réveils
      Combien de concerts as-tu vus dans ta vie ?|0|100|concerts
      Combien de fois es-tu monté·e sur scène (spectacle, discours, concert…) ?|0|50|fois
      Combien de fois par semaine manges-tu des pâtes ?|0|14|fois
      Combien de carrés de chocolat manges-tu par jour en moyenne ?|0|20|carrés
      Combien de bonbons peux-tu manger d’affilée ?|0|60|bonbons
      Combien de crêpes peux-tu manger en une soirée ?|0|20|crêpes
      Combien de parts de pizza manges-tu d’habitude ?|0|12|parts
      Combien de fois par semaine cuisines-tu un vrai repas ?|0|14|fois
      Combien d’épices différentes as-tu dans ta cuisine ?|0|50|épices
      Combien de fois as-tu raté un train ou un avion ?|0|20|fois
      Combien de jours de vacances as-tu pris cette année ?|0|60|jours
      Combien de fois as-tu changé de coupe de cheveux radicalement ?|0|20|fois
      Combien de jeux de société as-tu chez toi ?|0|80|jeux
      Combien d’heures as-tu passé sur ton jeu vidéo préféré ?|0|3000|h
      Combien de fois as-tu fait du camping ?|0|50|fois
      Combien de fois as-tu fait du ski ou du snowboard ?|0|50|fois
      Combien de numéros de téléphone connais-tu par cœur ?|0|20|numéros
      Combien de mots de passe différents utilises-tu ?|0|50|mots de passe
      Combien d’onglets sont ouverts sur ton téléphone en ce moment ?|0|200|onglets
      Combien de groupes de discussion as-tu sur ton téléphone ?|0|100|groupes
      Combien de messages envoies-tu par jour, à peu près ?|0|500|messages
      Combien de fois par jour regardes-tu la météo ?|0|10|fois
      Combien de fois as-tu été piqué·e par une guêpe ou une abeille ?|0|20|fois
      Combien de points de suture as-tu eus dans ta vie ?|0|50|points
      Combien de fois es-tu allé·e aux urgences ?|0|20|fois
      Combien d’os t’es-tu cassés ?|0|10|os
      Combien d’animaux de compagnie as-tu eus dans ta vie ?|0|30|animaux
      Combien de fois as-tu perdu tes clés cette année ?|0|20|fois
      Combien de parapluies as-tu perdus dans ta vie ?|0|30|parapluies
      Combien de bougies d’anniversaire as-tu soufflées l’an dernier en tout (les tiennes et celles des autres) ?|0|200|bougies
      Combien de fois as-tu vu la mer cette année ?|0|50|fois
      Combien de kilomètres as-tu courus d’affilée au maximum ?|0|50|km
      Combien d’étages peux-tu monter à pied sans t’arrêter ?|0|40|étages
      Combien de temps peux-tu tenir sur un pied, les yeux fermés ? (en secondes)|0|120|s
      Combien de minutes mets-tu pour faire un œuf à la coque ?|0|15|min
      Combien de fois as-tu fait une fondue ou une raclette l’hiver dernier ?|0|20|fois
      Combien de fois par an manges-tu des huîtres ?|0|30|fois
      Combien de fois as-tu fait du karaoké dans ta vie ?|0|50|fois
      Combien de déguisements as-tu portés dans ta vie ?|0|50|déguisements
      Combien de fois as-tu dormi à la belle étoile ?|0|30|fois
      Combien d’heures as-tu passé dans les transports cette semaine ?|0|30|h
      À combien d’euros estimes-tu le prix de ce que tu portes sur toi ?|0|2000|€
      Combien d’euros as-tu dans ton porte-monnaie en ce moment ?|0|200|€
      Combien d’euros dépenses-tu par mois en cafés et boissons dehors ?|0|300|€
      Combien d’euros as-tu dépensé pour ton dernier cadeau d’anniversaire offert ?|0|300|€
      Combien de bises fais-tu pour dire bonjour ?|0|5|bises
      Combien de cousins et cousines as-tu ?|0|60|cousins
      Combien de personnes as-tu invitées à ta plus grosse fête ?|0|200|personnes
      Combien d’heures as-tu passé à jouer aux jeux vidéo cette semaine ?|0|40|h
      Combien de continents as-tu visités ?|1|7|continents
      Combien de villes françaises as-tu habitées ?|1|20|villes
      Combien de fois par an rends-tu visite à tes grands-parents ou tes parents ?|0|100|fois
      Combien de jours peux-tu tenir sans café, thé ou soda ?|0|60|jours
      Combien de fois as-tu changé de téléphone ?|0|20|fois
      Combien de cartes de fidélité as-tu dans ton portefeuille ou ton téléphone ?|0|40|cartes
      Combien d’heures de musique écoutes-tu par jour ?|0|14|h
      Combien de chansons connais-tu par cœur, en entier ?|0|200|chansons
      Combien de fois as-tu été au théâtre l’an dernier ?|0|20|fois
      Combien de bouteilles d’eau bois-tu par jour ? (1,5 L chacune)|0|5|bouteilles
      Combien de fruits manges-tu par jour ?|0|10|fruits
      Combien de fois as-tu goûté un plat vraiment bizarre (insectes, escargots…) ?|0|30|fois
      Combien de minutes peux-tu tenir la planche (gainage) ?|0|10|min
      Combien de pages fait le plus gros livre que tu as lu en entier ?|0|2000|pages
      Combien de sports différents as-tu pratiqués en club ?|0|15|sports
      Combien de fois par an vas-tu à la piscine ?|0|100|fois
      Combien de fois as-tu fait un puzzle de plus de 500 pièces ?|0|50|fois
      Combien de bougies parfumées as-tu chez toi ?|0|30|bougies
      Combien de coussins y a-t-il sur ton canapé et ton lit ?|0|20|coussins
      Combien de couvertures ou plaids as-tu chez toi ?|0|20|plaids
      Combien de fois as-tu regardé ton téléphone depuis le début de la soirée ?|0|100|fois
      Combien de photos as-tu prises aujourd’hui ?|0|100|photos
      Combien d’heures pourrais-tu regarder une série d’affilée ?|0|24|h
      Combien de fois as-tu vu un lever de soleil cette année ?|0|100|fois
      Combien de jours as-tu été malade cette année ?|0|60|jours
      Combien de fois as-tu fait un gâteau toi-même cette année ?|0|50|gâteaux
      Combien de boules de glace prends-tu d’habitude ?|1|5|boules
      Combien de sucres mets-tu dans ton café ou ton thé ?|0|5|sucres
      Combien de tranches de pain manges-tu par jour ?|0|15|tranches
      Combien de minutes es-tu en retard en moyenne à un rendez-vous ?|0|60|min
      Combien de mots sais-tu dire en japonais ?|0|100|mots
      Combien de capitales européennes as-tu visitées ?|0|45|capitales
      Combien de fois as-tu vu la neige tomber cette année ?|0|30|fois
      Combien de vélos as-tu eus dans ta vie ?|0|15|vélos
      Combien de fois as-tu fait de l’auto-stop ?|0|50|fois
      Combien de nuits as-tu passées à l’hôtel l’an dernier ?|0|60|nuits
      Combien de voitures as-tu eues dans ta vie ?|0|15|voitures
      Combien de fois as-tu passé le permis de conduire (code compris) ?|0|10|fois
      Combien de fois as-tu fait la queue plus d’une heure pour quelque chose ?|0|30|fois
      Combien d’instruments de musique sais-tu jouer, même un peu ?|0|8|instruments
      Combien de fois as-tu gagné à un jeu à gratter ou au loto ?|0|30|fois
      Combien de trophées, coupes ou médailles as-tu gagnés ?|0|50|médailles
      Combien d’heures par semaine passes-tu à ranger ou faire le ménage ?|0|20|h
      Combien de chaussettes orphelines as-tu dans ton tiroir ?|0|30|chaussettes
      Combien de t-shirts as-tu dans ton armoire ?|0|100|t-shirts
      Combien de fois as-tu porté le même pull cette semaine ?|0|7|fois
      Combien de fois as-tu lu ou vu Harry Potter (livres et films confondus) ?|0|50|fois
      Combien de fois par an vas-tu au restaurant ?|0|150|fois
      Combien de fois as-tu commandé à manger cette semaine ?|0|14|fois
      À quel âge as-tu su faire du vélo sans petites roues ?|2|15|ans
      À quel âge as-tu eu ton premier téléphone portable ?|5|40|ans
      À quel âge as-tu arrêté de croire au Père Noël ?|3|15|ans
      À quel âge as-tu appris à nager ?|1|40|ans
      À quel âge voudrais-tu prendre ta retraite ?|30|75|ans
      Jusqu’à quel âge aimerais-tu vivre ?|50|130|ans
      À quel âge as-tu passé ta première nuit hors de chez tes parents ?|1|25|ans
    `),
    perso: L(`
      Combien de personnes as-tu embrassées dans ta vie ?|0|100|personnes
      Combien de fois as-tu été amoureux·se ?|0|20|fois
      Combien de rendez-vous galants as-tu eus l’an dernier ?|0|50|rendez-vous
      Combien d’ex t’écrivent encore de temps en temps ?|0|10|ex
      Sur 10, à quel point es-tu jaloux·se ?|0|10|/10
      Sur 10, à quel point es-tu romantique ?|0|10|/10
      Sur 10, à quel point es-tu radin·e ?|0|10|/10
      Sur 10, à quel point es-tu rancunier·e ?|0|10|/10
      Sur 10, à quel point es-tu hypocondriaque ?|0|10|/10
      Sur 10, à quel point es-tu dragueur·se ?|0|10|/10
      Sur 10, à quel point mens-tu bien ?|0|10|/10
      Sur 10, à quel point es-tu susceptible ?|0|10|/10
      Sur 10, à quel point es-tu fêtard·e ?|0|10|/10
      Sur 10, à quel point aimes-tu les ragots ?|0|10|/10
      Sur 10, à quel point es-tu accro à ton téléphone ?|0|10|/10
      Sur 10, à quel point es-tu dépensier·ère ?|0|10|/10
      Sur 10, à quel point as-tu honte de ta playlist ?|0|10|/10
      Sur 10, à quel point te trouves-tu drôle ?|0|10|/10
      Sur 10, à quel point aimes-tu être le centre de l’attention ?|0|10|/10
      Sur 10, à quel point es-tu de mauvaise humeur le matin ?|0|10|/10
      Sur 10, à quel point stalkes-tu tes ex sur les réseaux ?|0|10|/10
      Combien de fois as-tu pleuré devant un film ou une série cette année ?|0|30|fois
      Combien de fois as-tu menti aujourd’hui ?|0|20|mensonges
      Combien de fois as-tu fait semblant d’être malade pour éviter quelque chose ?|0|30|fois
      Combien de fois as-tu ghosté quelqu’un ?|0|30|fois
      Combien de fois t’es-tu fait ghoster ?|0|30|fois
      Combien de messages as-tu envoyés à quelqu’un sans avoir de réponse, au maximum ?|0|30|messages
      Combien de fois as-tu envoyé un message à la mauvaise personne ?|0|20|fois
      Combien de fois as-tu oublié l’anniversaire d’un proche ?|0|20|fois
      Combien de fois as-tu offert un cadeau que tu avais toi-même reçu ?|0|20|fois
      Combien d’heures as-tu passé sur les réseaux sociaux hier ?|0|12|h
      Combien de selfies as-tu pris cette semaine ?|0|100|selfies
      Combien de personnes suis-tu sur les réseaux sociaux ?|0|3000|comptes
      Combien d’abonnés as-tu sur ton réseau social préféré ?|0|5000|abonnés
      Combien de fois as-tu pleuré cette année ?|0|50|fois
      Combien de fois as-tu fait une nuit blanche cette année ?|0|20|fois
      Combien de verres as-tu bus à ta pire soirée ?|0|30|verres
      Combien de fois t’es-tu endormi·e en soirée chez quelqu’un ?|0|20|fois
      Combien de fois as-tu dansé sur une table ?|0|20|fois
      Combien de fois as-tu été mis·e dehors d’un cours ?|0|20|fois
      Combien d’heures de colle as-tu eues au collège et au lycée ?|0|50|h
      Combien de fois as-tu triché à un examen ?|0|20|fois
      Combien de fois as-tu triché à un jeu de société ?|0|50|fois
      Combien de fois as-tu fouillé dans le téléphone de quelqu’un ?|0|20|fois
      Combien de fois as-tu fait une crise de fou rire au mauvais moment ?|0|30|fois
      Combien de fois as-tu pris un râteau ?|0|30|râteaux
      Combien de fois as-tu fait une déclaration d’amour ?|0|20|fois
      Combien de prénoms as-tu oubliés juste après qu’on te les a dits cette année ?|0|50|prénoms
      Combien de fois as-tu fait semblant de reconnaître quelqu’un ?|0|50|fois
      Combien de fois as-tu fait semblant de rire à une blague nulle cette semaine ?|0|30|fois
      Combien de fois as-tu dit « je suis en route » alors que tu n’étais pas parti·e ?|0|100|fois
      Combien de fois as-tu annulé un plan à la dernière minute cette année ?|0|30|fois
      Combien d’heures pourrais-tu rester sans parler ?|0|72|h
      Combien de jours pourrais-tu tenir sans téléphone ?|0|60|jours
      Combien de jours pourrais-tu tenir sans te doucher ?|0|30|jours
      Combien de jours pourrais-tu tenir sans sucre ?|0|100|jours
      Combien de fois as-tu mangé directement dans la casserole cette semaine ?|0|14|fois
      Combien de fois as-tu remis le même vêtement sale ?|0|30|fois
      Combien de jours ta vaisselle peut-elle attendre dans l’évier ?|0|14|jours
      Combien de vêtements portes-tu qui ne sont pas à toi (empruntés jamais rendus) ?|0|20|vêtements
      Combien d’objets as-tu « empruntés » à un hôtel ou un restaurant ?|0|30|objets
      Combien d’euros as-tu perdus au jeu (paris, casino, poker…) dans ta vie ?|0|2000|€
      Combien d’euros es-tu prêt·e à mettre dans un cadeau pour ton ou ta partenaire ?|0|1000|€
      Combien d’euros as-tu dépensés en vêtements le mois dernier ?|0|500|€
      Combien d’euros mets-tu de côté chaque mois ?|0|2000|€
      Combien d’euros faudrait-il te donner pour te raser la tête ?|0|10000|€
      Combien d’euros faudrait-il te donner pour manger un ver de terre ?|0|5000|€
      Combien d’euros faudrait-il te donner pour sauter en parachute ?|0|5000|€
      Combien d’euros faudrait-il te donner pour lâcher ton téléphone pendant un mois ?|0|10000|€
      Combien d’euros faudrait-il te donner pour chanter seul·e dans le métro ?|0|2000|€
      Combien d’euros faudrait-il te donner pour te faire tatouer le prénom de ton voisin de gauche ?|0|50000|€
      Combien de tatouages as-tu ou voudrais-tu avoir ?|0|20|tatouages
      Combien de piercings as-tu eus dans ta vie ?|0|15|piercings
      Combien de fois as-tu teint tes cheveux ?|0|50|fois
      Combien de fois par jour te regardes-tu dans un miroir ?|0|50|fois
      Combien de temps passes-tu à choisir ta tenue avant une soirée ? (en minutes)|0|120|min
      Combien de fois as-tu changé de tenue avant de venir ce soir ?|0|10|fois
      Combien d’amis proches as-tu vraiment ?|0|30|amis
      Combien de personnes de cette soirée connais-tu depuis plus de 10 ans ?|0|16|personnes
      Combien de secrets d’amis as-tu déjà répétés ?|0|30|secrets
      Combien de fois t’es-tu disputé·e avec quelqu’un dans cette pièce ?|0|30|fois
      Combien de messages vocaux de plus d’une minute envoies-tu par semaine ?|0|30|vocaux
      Combien de fois as-tu pleuré de rire cette année ?|0|50|fois
      Combien de fois as-tu fait un rêve bizarre sur quelqu’un de cette soirée ?|0|20|fois
      Combien de fois as-tu fait semblant de dormir pour éviter quelque chose ?|0|30|fois
      Combien de fois as-tu fait semblant de lire un message pour ne pas répondre ?|0|50|fois
      Combien de fois as-tu dit « on se fait ça bientôt » sans jamais le faire ?|0|100|fois
      Combien de fois as-tu regretté un message juste après l’avoir envoyé ?|0|50|fois
      Combien de fois as-tu supprimé une publication par honte ?|0|50|fois
      Combien d’applis de rencontre as-tu essayées ?|0|10|applis
      Combien de profils as-tu « likés » d’un coup au maximum sur une appli de rencontre ?|0|500|profils
      Combien de fois t’es-tu perdu·e en rentrant de soirée ?|0|20|fois
      Combien de fois t’es-tu réveillé·e sans savoir où tu étais ?|0|20|fois
      Combien d’heures as-tu dormi au maximum d’affilée ?|6|24|h
      Combien de fois as-tu pris un fou rire à un enterrement, un mariage ou une cérémonie ?|0|10|fois
      Combien de fois as-tu fait une gaffe énorme devant ta belle-famille ?|0|20|fois
      Combien de fois as-tu oublié le prénom de quelqu’un en plein milieu d’une conversation ?|0|50|fois
      Combien de fois par semaine manges-tu devant un écran ?|0|21|fois
      Combien de fois as-tu dit « c’est la dernière » avant de reprendre une part ?|0|20|fois
      Combien de fois as-tu fait un régime ?|0|20|régimes
      Combien de résolutions du Nouvel An as-tu tenues dans ta vie ?|0|20|résolutions
      Combien d’abonnements payes-tu sans vraiment t’en servir ?|0|10|abonnements
      Combien de fois as-tu pleuré pour une dispute de couple cette année ?|0|30|fois
      Combien de personnes ont ton code de téléphone ?|0|10|personnes
      Combien de fois as-tu regardé le téléphone de ton ou ta partenaire en cachette ?|0|30|fois
      Combien d’heures peux-tu bouder au maximum ?|0|72|h
      Combien de fois as-tu dit « je t’aime » cette semaine ?|0|50|fois
      Combien de fois as-tu fait un câlin à quelqu’un aujourd’hui ?|0|30|câlins
      Combien de fois as-tu chanté sous la douche cette semaine ?|0|14|fois
      Combien de fois as-tu dansé seul·e chez toi cette semaine ?|0|14|fois
      Combien de fois as-tu parlé tout·e seul·e aujourd’hui ?|0|50|fois
      Combien de fois as-tu fait une recherche sur ton propre nom ?|0|50|fois
      Combien de fois as-tu fait croire que tu avais vu un film culte que tu n’as jamais vu ?|0|30|fois
      Combien de livres as-tu fait semblant d’avoir lus ?|0|20|livres
    `)
  };
})(typeof window !== 'undefined' ? window : globalThis);
