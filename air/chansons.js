/* Air Connu ! — la sélection de chansons. Une ligne = « Titre|Artiste|Année ».
   Plusieurs façons d'écrire un titre ou un artiste acceptées : séparées par « ~ » (la première est celle affichée).
   Pour les films et dessins animés, l'« artiste » est le film (on peut aussi trouver le titre).
   L'extrait (30 s) est cherché au moment de jouer sur Deezer, sinon sur iTunes (musique.js).
   id = clé.rang → n'ajouter qu'en fin de liste. */
(function (root) {
  const CATS = [
    { k: 'fr7', nom: 'Chanson française culte', e: '🎙️', l: `
La Bohème|Charles Aznavour|1965
Comme d'habitude|Claude François|1967
Alexandrie Alexandra|Claude François|1977
Les Champs-Élysées|Joe Dassin|1969
L'Été indien|Joe Dassin|1975
Et si tu n'existais pas|Joe Dassin|1975
Que je t'aime|Johnny Hallyday~Johnny|1969
Allumer le feu|Johnny Hallyday~Johnny|1998
Non, je ne regrette rien~Je ne regrette rien|Édith Piaf~Piaf|1960
La Vie en rose|Édith Piaf~Piaf|1947
Ne me quitte pas|Jacques Brel~Brel|1959
Le Poinçonneur des Lilas|Serge Gainsbourg~Gainsbourg|1958
La Javanaise|Serge Gainsbourg~Gainsbourg|1963
Paroles, paroles|Dalida~Alain Delon|1973
Laissez-moi danser~Monday Tuesday|Dalida|1979
Il venait d'avoir 18 ans|Dalida|1973
Tous les garçons et les filles|Françoise Hardy|1962
Les Copains d'abord|Georges Brassens~Brassens|1964
La Mauvaise Réputation|Georges Brassens~Brassens|1952
Je t'aime moi non plus|Serge Gainsbourg~Jane Birkin|1969
Aline|Christophe|1965
Les Mots bleus|Christophe|1974
Le Sud|Nino Ferrer|1975
Mirza|Nino Ferrer|1965
On va s'aimer|Gilbert Montagné|1983
Femme libérée|Cookie Dingler|1984
Le Lion est mort ce soir|Henri Salvador~Salvador|1962
Mistral gagnant|Renaud|1985
Dans mon HLM|Renaud|1980
Le Chanteur|Daniel Balavoine~Balavoine|1978
Laisse-moi t'aimer|Mike Brant|1970
Belle-Île-en-Mer, Marie-Galante~Belle Île en Mer|Laurent Voulzy~Voulzy|1985
Göttingen|Barbara|1965
Ma préférence|Julien Clerc|1978
Le Téléfon|Nino Ferrer|1967
Pour un flirt|Michel Delpech~Delpech|1971
Les Démons de minuit|Images|1986
Vertige de l'amour|Alain Bashung~Bashung|1981
Il est cinq heures, Paris s'éveille~Paris s'éveille|Jacques Dutronc~Dutronc|1968
L'Aigle noir|Barbara|1970
Mon amant de Saint-Jean|Lucienne Delyle~Patrick Bruel|1942
Padam padam|Édith Piaf~Piaf|1951
Milord|Édith Piaf~Piaf|1959
Hymne à l'amour|Édith Piaf~Piaf|1950
Les Feuilles mortes|Yves Montand~Montand|1946
La Mer|Charles Trenet~Trenet|1946
Y'a d'la joie|Charles Trenet~Trenet|1938
Douce France|Charles Trenet~Trenet|1947
Emmenez-moi|Charles Aznavour~Aznavour|1967
Hier encore|Charles Aznavour~Aznavour|1964
For me formidable|Charles Aznavour~Aznavour|1963
Le Plat Pays|Jacques Brel~Brel|1962
Amsterdam|Jacques Brel~Brel|1964
Bambino|Dalida|1956
Gigi l'amoroso|Dalida|1974
Salma ya salama|Dalida|1977
Le Jardin extraordinaire|Charles Trenet~Trenet|1957
Le Temps des fleurs|Dalida|1968
Siffler sur la colline|Joe Dassin|1968
Le Petit Pain au chocolat|Joe Dassin|1969
L'Amérique|Joe Dassin|1970
À toi|Joe Dassin|1976
Le Téléphone pleure|Claude François|1974
Cette année-là|Claude François|1976
Belles ! Belles ! Belles !|Claude François|1962
Le Lundi au soleil|Claude François|1972
Retiens la nuit|Johnny Hallyday~Johnny|1961
Noir c'est noir|Johnny Hallyday~Johnny|1966
Gabrielle|Johnny Hallyday~Johnny|1976
Quelque chose de Tennessee|Johnny Hallyday~Johnny|1985
Da Dou Ron Ron|Johnny Hallyday~Johnny|1963
La Plus Belle pour aller danser|Sylvie Vartan~Vartan|1964
Comme un garçon|Sylvie Vartan~Vartan|1967
Poupée de cire, poupée de son|France Gall|1965
Sacré Charlemagne|France Gall|1964
Les Sucettes|France Gall|1966
Initials B.B.|Serge Gainsbourg~Gainsbourg|1968
Couleur café|Serge Gainsbourg~Gainsbourg|1964
Le Métèque|Georges Moustaki~Moustaki|1969
Le Chasseur|Michel Delpech~Delpech|1974
Elle est d'ailleurs|Pierre Bachelet~Bachelet|1980
Les Corons|Pierre Bachelet~Bachelet|1982
Capitaine abandonné|Gold|1985
On ira tous au paradis|Michel Polnareff~Polnareff|1972
Lettre à France|Michel Polnareff~Polnareff|1977
Je suis malade|Serge Lama~Lama|1973
La Montagne|Jean Ferrat~Ferrat|1964
Aimer à perdre la raison|Jean Ferrat~Ferrat|1971
Que serais-je sans toi|Jean Ferrat~Ferrat|1964
Le Déserteur|Boris Vian~Vian|1954
Les Comédiens|Charles Aznavour~Aznavour|1962
Mes emmerdes|Charles Aznavour~Aznavour|1976
Je m'voyais déjà|Charles Aznavour~Aznavour|1960
Il faut savoir|Charles Aznavour~Aznavour|1961
Quand on n'a que l'amour|Jacques Brel~Brel|1956
La Valse à mille temps|Jacques Brel~Brel|1959
Ces gens-là|Jacques Brel~Brel|1966
Mathilde|Jacques Brel~Brel|1964
L'Auvergnat~Chanson pour l'Auvergnat|Georges Brassens~Brassens|1955
Le Gorille|Georges Brassens~Brassens|1952
Les Passantes|Georges Brassens~Brassens|1972
Supplique pour être enterré à la plage de Sète|Georges Brassens~Brassens|1966
Je suis venu te dire que je m'en vais|Serge Gainsbourg~Gainsbourg|1973
Bonnie and Clyde|Serge Gainsbourg~Brigitte Bardot|1968
Harley Davidson|Brigitte Bardot~Bardot|1967
Le Temps de l'amour|Françoise Hardy~Hardy|1962
Comment te dire adieu|Françoise Hardy~Hardy|1968
Mon amie la rose|Françoise Hardy~Hardy|1964
Les Cactus|Jacques Dutronc~Dutronc|1967
Et moi, et moi, et moi|Jacques Dutronc~Dutronc|1966
J'aime les filles|Jacques Dutronc~Dutronc|1967
Dis, quand reviendras-tu ?~Dis quand reviendras-tu|Barbara|1964
Mourir sur scène|Dalida|1983
Ciao ciao bambina|Dalida|1959
Darla dirladada|Dalida|1970
Les Cornichons|Nino Ferrer|1966
Il est mort le soleil|Nino Ferrer|1968
Les Bals populaires|Michel Sardou~Sardou|1970
J'habite en France|Michel Sardou~Sardou|1970
Je vole|Michel Sardou~Sardou|1978
La Java de Broadway|Michel Sardou~Sardou|1977
Message personnel|Françoise Hardy~Hardy|1973
Pas de boogie woogie|Eddy Mitchell~Mitchell|1976
La Dernière Séance|Eddy Mitchell~Mitchell|1977
Couleur menthe à l'eau|Eddy Mitchell~Mitchell|1980
Sur la route de Memphis|Eddy Mitchell~Mitchell|1976
Je l'aime à mourir|Francis Cabrel~Cabrel|1979
Petite Marie|Francis Cabrel~Cabrel|1977
Les Murs de poussière|Francis Cabrel~Cabrel|1977
La Ballade des gens heureux|Gérard Lenorman~Lenorman|1975
Si j'étais président|Gérard Lenorman~Lenorman|1980
Michèle|Gérard Lenorman~Lenorman|1976
Les Moulins de mon cœur|Michel Legrand~Legrand|1968
Nathalie|Gilbert Bécaud~Bécaud|1964
Et maintenant|Gilbert Bécaud~Bécaud|1961
L'important c'est la rose|Gilbert Bécaud~Bécaud|1967
Je reviens te chercher|Gilbert Bécaud~Bécaud|1967
Allô maman bobo|Alain Souchon~Souchon|1977
J'ai dix ans|Alain Souchon~Souchon|1974
Laisse béton|Renaud|1977
Morgane de toi|Renaud|1983
Marche à l'ombre|Renaud|1980
Hexagone|Renaud|1975
Chanson sur ma drôle de vie|Véronique Sanson~Sanson|1973
Sous le ciel de Paris|Édith Piaf~Piaf|1954
L'Accordéoniste|Édith Piaf~Piaf|1940
` },
    { k: 'fr8', nom: 'Années 80 en français', e: '📼', l: `
Ella, elle l'a|France Gall|1987
Résiste|France Gall|1981
Évidemment|France Gall|1987
L'Aventurier|Indochine|1982
3e sexe~Troisième sexe|Indochine|1985
Canary Bay|Indochine|1985
Désenchantée|Mylène Farmer~Mylène|1991
Libertine|Mylène Farmer~Mylène|1986
Pourvu qu'elles soient douces|Mylène Farmer~Mylène|1988
Joe le taxi|Vanessa Paradis~Vanessa|1987
Nuit de folie|Début de Soirée|1988
Les Lacs du Connemara|Michel Sardou~Sardou|1981
Je vais t'aimer|Michel Sardou~Sardou|1976
Tombé pour la France|Étienne Daho~Daho|1985
Week-end à Rome|Étienne Daho~Daho|1984
Cendrillon|Téléphone|1982
Un autre monde|Téléphone|1984
Voyage, voyage|Desireless|1986
Toute première fois|Jeanne Mas|1984
En rouge et noir|Jeanne Mas|1986
Marcia Baila|Rita Mitsouko~Les Rita Mitsouko|1984
C'est comme ça|Rita Mitsouko~Les Rita Mitsouko|1986
Quand la musique est bonne|Jean-Jacques Goldman~Goldman|1982
Encore un matin|Jean-Jacques Goldman~Goldman|1984
Je te donne|Jean-Jacques Goldman~Goldman~Michael Jones|1985
Là-bas|Jean-Jacques Goldman~Goldman~Sirima|1987
Mon fils ma bataille|Daniel Balavoine~Balavoine|1980
L'Aziza|Daniel Balavoine~Balavoine|1985
Sauver l'amour|Daniel Balavoine~Balavoine|1985
Il tape sur des bambous|Philippe Lavil~Lavil|1982
Ouragan|Stéphanie de Monaco~Stéphanie|1986
Elle a les yeux revolver|Marc Lavoine~Lavoine|1985
Babacar|France Gall|1987
Pour le plaisir|Herbert Léonard|1981
Le Bal masqué|La Compagnie créole~Compagnie créole|1984
Né quelque part|Maxime Le Forestier~Le Forestier|1988
Le Jerk|Thierry Hazard~Hazard|1990
Macumba|Jean-Pierre Mader~Mader|1985
Africa|Rose Laurens|1982
Partenaire particulier|Partenaire Particulier|1985
Boys Boys Boys|Sabrina|1987
C'est bon pour le moral|La Compagnie créole~Compagnie créole|1983
Ça plane pour moi|Plastic Bertrand|1977
Embrasse-moi idiot|Forbans~Les Forbans|1982
Chacun fait (c'qui lui plaît)~Chacun fait ce qui lui plaît|Chagrin d'amour|1981
Banana split|Lio|1979
Amoureux solitaires|Lio|1980
Ève lève-toi|Julie Pietri~Pietri|1986
Mise au point|Jakie Quartz|1983
Pas toi|Jean-Jacques Goldman~Goldman|1985
Il suffira d'un signe|Jean-Jacques Goldman~Goldman|1981
Envole-moi|Jean-Jacques Goldman~Goldman|1984
Puisque tu pars|Jean-Jacques Goldman~Goldman|1987
Comme toi|Jean-Jacques Goldman~Goldman|1982
Tous les cris les S.O.S.~SOS|Daniel Balavoine~Balavoine|1985
Le Coup de folie|Thierry Pastor|1982
Les Nuits sans Kim Wilde~Kim Wilde|Laurent Voulzy~Voulzy|1985
Rockollection|Laurent Voulzy~Voulzy|1977
Femme des années 80|Michel Sardou~Sardou|1981
Être une femme|Michel Sardou~Sardou|1981
La Maladie d'amour|Michel Sardou~Sardou|1973
Lucie|Daniel Balavoine~Balavoine|1985
Encore et encore|Francis Cabrel~Cabrel|1985
C'est écrit|Francis Cabrel~Cabrel|1989
Nuit magique|Catherine Lara|1986
Cœur de loup|Philippe Lafontaine~Lafontaine|1989
Tout pour la musique|France Gall|1981
Viens je t'emmène|France Gall|1978
Douce|Marc Lavoine~Lavoine|1987
Johnny, Johnny|Jeanne Mas|1985
Sans contrefaçon|Mylène Farmer~Mylène|1987
Ainsi soit je...~Ainsi soit je|Mylène Farmer~Mylène|1988
Tristana|Mylène Farmer~Mylène|1987
J'ai encore rêvé d'elle|Il était une fois|1975
Trois nuits par semaine|Indochine|1985
Ça (c'est vraiment toi)~C'est vraiment toi|Téléphone|1982
New York avec toi|Téléphone|1984
Femmes... je vous aime~Femmes je vous aime|Julien Clerc|1982
Mélissa|Julien Clerc|1984
Lili voulait aller danser|Julien Clerc|1987
Plus grandir|Mylène Farmer~Mylène|1985
Maman a tort|Mylène Farmer~Mylène|1984
L'Amour à la plage|Niagara|1986
Pendant que les champs brûlent|Niagara|1990
Je dois m'en aller|Niagara|1987
Les Bêtises|Sabine Paturel|1986
Une autre histoire|Gérard Blanc|1987
Belle-Île-en-Mer|Laurent Voulzy|1985
Ces idées-là|Jean-Jacques Goldman~Goldman|1983
Au bout de mes rêves|Jean-Jacques Goldman~Goldman|1982
Je marche seul|Jean-Jacques Goldman~Goldman|1985
Il changeait la vie|Jean-Jacques Goldman~Goldman|1987
Elle a fait un bébé toute seule|Jean-Jacques Goldman~Goldman|1987
Vivre ou survivre|Daniel Balavoine~Balavoine|1985
Dieu que c'est beau|Daniel Balavoine~Balavoine|1985
Ça c'est vraiment toi|Téléphone|1982
La Bombe humaine|Téléphone|1979
Hygiaphone|Téléphone|1977
Ma gueule|Johnny Hallyday~Johnny|1979
Tout l'amour que j'ai pour toi|Johnny Hallyday~Johnny|1977
Mon fils|Johnny Hallyday~Johnny|1983
Le Rital|Claude Barzotti~Barzotti|1983
Madame|Claude Barzotti~Barzotti|1981
Les Uns contre les autres|Fabienne Thibeault|1978
SOS d'un terrien en détresse|Daniel Balavoine~Balavoine|1978
Le Monde est stone|Fabienne Thibeault~Starmania|1978
Quand on arrive en ville|Daniel Balavoine~Starmania|1978
Musique|France Gall|1977
Si maman si|France Gall|1977
Débranche|France Gall|1984
Diego libre dans sa tête|Johnny Hallyday~France Gall|1981
Les Princes des villes|Michel Berger~Berger|1981
Seras-tu là ?|Michel Berger~Berger|1975
Quelques mots d'amour|Michel Berger~Berger|1980
La Groupie du pianiste|Michel Berger~Berger|1980
Paris Latino|Bandolero|1983
Gaby oh Gaby|Alain Bashung~Bashung|1980
Osez Joséphine|Alain Bashung~Bashung|1991
Mes yeux dans tes yeux|Jean-Luc Lahaye~Lahaye|1983
Femme que j'aime|Jean-Luc Lahaye~Lahaye|1982
Papa chanteur|Jean-Luc Lahaye~Lahaye|1985
Besoin de rien, envie de toi~Besoin de rien envie de toi|Peter et Sloane|1984
Si la vie est cadeau|Corinne Hermès|1983
Les Divas du dancing|Philippe Cataldo~Cataldo|1985
Cargo de nuit|Axel Bauer|1983
La Boum~Reality|Richard Sanderson|1980
Ça fait rire les oiseaux|La Compagnie créole~Compagnie créole|1986
Allô allô monsieur l'ordinateur|Dorothée|1985
Miss Maggie|Renaud|1985
Banlieue rouge|Renaud|1980
Love on the Beat|Serge Gainsbourg~Gainsbourg|1984
Lemon Incest|Serge Gainsbourg~Charlotte Gainsbourg|1984
Pull marine|Isabelle Adjani~Adjani|1983
Quoi|Jane Birkin~Birkin|1985
Les Valses de Vienne|François Feldman~Feldman|1989
Joy|François Feldman~Feldman|1989
Petit Franck|François Feldman~Feldman|1990
C'est la ouate|Caroline Loeb~Loeb|1986
J'aime regarder les filles|Patrick Coutin~Coutin|1981
Quand j'serai KO|Alain Souchon~Souchon|1988
Rame|Alain Souchon~Souchon|1980
` },
    { k: 'fr9', nom: 'Années 90-2000 en français', e: '💿', l: `
Foule sentimentale|Alain Souchon~Souchon|1993
Ultra moderne solitude|Alain Souchon~Souchon|1988
Tandem|Vanessa Paradis~Vanessa|1990
Alors regarde|Patrick Bruel~Bruel|1989
Casser la voix|Patrick Bruel~Bruel|1989
Pour que tu m'aimes encore|Céline Dion~Céline|1995
S'il suffisait d'aimer|Céline Dion~Céline|1998
Sous le vent|Garou~Céline Dion|2001
Belle|Garou~Notre-Dame de Paris|1998
Seul|Garou|2000
Tu es foutu|In-Grid|2003
Le Vent nous portera|Noir Désir|2001
Didi|Khaled|1992
Lucie|Pascal Obispo~Obispo|1996
Moi... Lolita~Moi Lolita|Alizée|2000
Tomber la chemise|Zebda|1999
Parce qu'on vient de loin|Corneille|2002
Elle me dit|Mika|2011
Je veux|Zaz|2010
Ça m'énerve|Helmut Fritz|2009
La Tribu de Dana|Manau|1998
Hélène|Roch Voisine~Voisine|1989
Respire|Mickey 3D|2003
Bouge de là|MC Solaar~Solaar|1990
Caroline|MC Solaar~Solaar|1991
Laisse-moi t'aimer|Garou|2000
Manhattan-Kaboul|Renaud~Axelle Red|2002
Je ne veux pas travailler~Sympathique|Pink Martini|1997
Le Temps des cathédrales|Bruno Pelletier~Notre-Dame de Paris|1998
Je dis aime|M~Matthieu Chedid~-M-|1999
La Corrida|Francis Cabrel~Cabrel|1999
Amoureuse|Véronique Sanson|1972
Si seulement je pouvais lui manquer|Calogero|2004
Les Mots|Mylène Farmer~Seal|2001
J'te l'dis quand même|Patrick Bruel~Bruel|1990
Au soleil|Jenifer|2004
Sur la route|Raphaël|2005
Caravane|Raphaël|2005
Seul au monde|Patrick Bruel~Bruel|1990
Place des grands hommes|Patrick Bruel~Bruel|1989
Sarbacane|Francis Cabrel~Cabrel|1989
Ces soirées-là|Yannick|2000
Je danse le Mia|IAM|1994
Allez allez allez|Bob Sinclar|1999
Sa raison d'être|Pascal Obispo~Ensemble|1997
Il me dit que je suis belle|Patricia Kaas~Kaas|1993
Ma liberté de penser|Florent Pagny~Pagny|2003
Savoir aimer|Florent Pagny~Pagny|1997
Caruso|Florent Pagny~Pagny|1997
Hey Oh|Tragédie|2003
Sexy|Lorie|2006
Près de moi|Lorie|2002
Week-end|Lorie|2005
Tu m'oublieras|Larusso|1998
Laisse parler les gens|Jacky Brown~Dixième Bataillon|2003
Fan|Pascal Obispo~Obispo|2003
Je t'aime|Lara Fabian|1996
Tout|Lara Fabian|1997
Né en 17 à Leidenstadt|Jean-Jacques Goldman~Goldman|1990
Juste après|Jean-Jacques Goldman~Goldman|1996
Saint-Denis|Grand Corps Malade|2006
Cassé|Nolwenn Leroy~Nolwenn|2004
Donne-moi le temps|Jenifer|2002
Ma révolution|Jenifer|2004
Qui a le droit|Patrick Bruel~Bruel|1990
Tombé pour elle|Pascal Obispo~Obispo|1993
Millésime|Pascal Obispo~Obispo|1997
Personne|Pascal Obispo~Obispo|1998
N'importe quoi|Florent Pagny~Pagny|1988
Immortelle|Lara Fabian|2001
On ira|Jean-Jacques Goldman~Goldman|1997
Natacha|Jean-Jacques Goldman~Goldman|1990
Je sais pas|Céline Dion~Céline|1995
On ne change pas|Céline Dion~Céline|1998
Destin|Céline Dion~Céline|1995
J'irai où tu iras|Céline Dion~Céline~Jean-Jacques Goldman|1995
Gitan|Garou|2000
California|Mylène Farmer~Mylène|1995
XXL|Mylène Farmer~Mylène|1995
L'Âme-stram-gram~L'Âme stram gram|Mylène Farmer~Mylène|1999
Optimistique-moi|Mylène Farmer~Mylène|2000
Je te rends ton amour|Mylène Farmer~Mylène|1999
J'ai demandé à la lune|Indochine|2002
Mala Vida|Mano Negra|1988
King Kong Five|Mano Negra|1989
Un jour en France|Noir Désir|1996
L'Homme pressé|Noir Désir|1996
Tostaky|Noir Désir|1992
La Nuit je mens|Alain Bashung~Bashung|1998
Ma petite entreprise|Alain Bashung~Bashung|1994
Je t'emmène au vent|Louise Attaque|1997
Léa|Louise Attaque|1997
Si c'était à refaire|Louise Attaque|2000
Femme like U|K-Maro|2004
Crazy|K-Maro|2005
Vivo per lei|Andrea Bocelli~Hélène Ségara|1997
Il y a trop de gens qui t'aiment|Hélène Ségara~Ségara|1999
Elle, tu l'aimes...~Elle tu l'aimes|Hélène Ségara~Ségara|2000
Les Vallées d'Irlande|Hélène Ségara~Ségara|2003
Hors-saison|Francis Cabrel~Cabrel|1999
Il faudra leur dire|Francis Cabrel~Cabrel|1986
Je pense encore à toi|Patricia Kaas~Kaas|1994
Entrer dans la lumière|Patricia Kaas~Kaas|1993
Marie|Johnny Hallyday~Johnny|2002
Vivre pour le meilleur|Johnny Hallyday~Johnny|1999
Sang pour sang|Johnny Hallyday~Johnny|1999
Ma Philosophie|Amel Bent|2004
Ne retiens pas tes larmes|Amel Bent|2009
Face à la mer|Calogero~Passi|2004
En apesanteur|Calogero|2002
Yalla|Calogero|2002
Je m'appelle Hélène|Hélène Rollès~Hélène|1993
Pour l'amour d'un garçon|Hélène Rollès~Hélène|1994
Shame on U|Ophélie Winter|1996
Dieu m'a donné la foi|Ophélie Winter|1995
L'Envie d'aimer|Daniel Lévi~Les Dix Commandements|2000
Les Rois du monde|Roméo et Juliette|2000
Aimer|Roméo et Juliette|2000
Vivre|Notre-Dame de Paris~Noa|1998
Danse mon Esmeralda|Garou~Notre-Dame de Paris|1998
J'ai besoin de la lune|Bruno Pelletier~Notre-Dame de Paris|1998
Nos jours heureux|Les Enfoirés|1999
La Chanson des Restos~Les Restos du cœur|Les Enfoirés|1985
Tu ne m'as pas laissé le temps|David Hallyday~Hallyday|1999
High|David Hallyday~Hallyday|1988
Un homme heureux|William Sheller~Sheller|1991
Les Filles du bord de mer|Arno|1995
Sous les jupes des filles|Alain Souchon|1993
Aïcha|Khaled|1996
Mourir demain|Natasha St-Pier ft. Pascal Obispo|2003
Tu trouveras|Natasha St-Pier|2002
Zen|Zazie|1995
Rue de la paix|Zazie|2002
Je suis un homme|Zazie|2007
Sensualité|Axelle Red|1993
Parce que c'est toi|Axelle Red|1999
L'Autre Finistère|Les Innocents|1992
Lambé an dro|Matmatah|1998
L'Hymne de nos campagnes|Tryo|1998
Jeune et con|Saez|1999
Lola|Superbus|2006
Butterfly|Superbus|2004
Alice et June|Indochine|2005
Double je|Christophe Willem|2007
J'traîne des pieds|Olivia Ruiz|2005
Le Dîner|Bénabar|2005
Saga Africa|Yannick Noah|1991
Un monde parfait|Ilona Mitrecey|2005
J'en ai marre|Alizée|2001
Nouveau western|MC Solaar|1994
À nos actes manqués|Fredericks Goldman Jones|1990
Repenti|Renan Luce|2006
` },
    { k: 'frn', nom: 'Hits français d’aujourd’hui', e: '📱', l: `
Papaoutai|Stromae|2013
Alors on danse|Stromae|2009
Formidable|Stromae|2013
Tous les mêmes|Stromae|2013
Santé|Stromae|2021
Dernière danse|Indila|2013
Tourner dans le vide|Indila|2014
Christine|Christine and the Queens~Christine|2014
Sapés comme jamais|Maître Gims~Gims|2015
Bella|Maître Gims~Gims|2013
Est-ce que tu m'aimes ?|Maître Gims~Gims|2015
Djadja|Aya Nakamura~Aya|2018
Pookie|Aya Nakamura~Aya|2019
On écrit sur les murs|Kids United|2015
Je vole|Louane|2014
Avenir|Louane|2015
Ta reine|Angèle|2018
Balance ton quoi|Angèle|2019
Bruxelles je t'aime|Angèle|2021
Tout oublier|Angèle~Roméo Elvis|2018
Andalouse|Kendji Girac~Kendji|2014
Color Gitano|Kendji Girac~Kendji|2014
Elle m'a aimé|Kendji Girac~Kendji|2014
Le Chant des sirènes|Fréro Delavega|2014
Jour 1|Louane|2015
Pas là|Vianney|2014
Je m'en vais|Vianney|2016
Dommage|Bigflo & Oli~Bigflo et Oli|2017
Coup de boule|La Plage|2006
Mademoiselle Juliette|Alizée|2007
Les Planètes|M. Pokora~Pokora|2019
Tout le bonheur du monde|Sinsemilia|2004
La Grenade|Clara Luciani|2018
Respire encore|Clara Luciani|2021
Voilà|Barbara Pravi|2021
Habibi|Tayc|2021
Sur ma route|Black M|2014
Ton visage|Fréro Delavega|2014
Un homme debout|Claudio Capéo~Capéo|2016
La Thune|Angèle|2018
Tout va bien|Orelsan|2021
Ma meilleure ennemie|Stromae~Pomme|2024
On ira|Zaz|2013
Comme des enfants|Coeur de pirate|2008
J'ai cherché|Amir|2016
On dirait|Amir|2016
Longtemps|Amir|2018
Toi + moi|Grégoire|2008
Reine|Dadju|2018
Jaloux|Dadju|2018
Bella ciao|Maître Gims~Gims ft. Vianney, Slimane, Dadju|2018
Hola señorita|Maître Gims~Gims ft. Maluma|2019
Toi et moi|Guillaume Grand|2010
Beau-papa|Vianney|2020
Carmen|Stromae|2015
Ta fête|Stromae|2014
L'Enfer|Stromae|2022
Fils de joie|Stromae|2022
Chocolat|Lartiste ft. Awa Imani|2017
Mafiosa|Lartiste ft. Caroliina|2017
Copines|Aya Nakamura~Aya|2018
Comportement|Aya Nakamura~Aya|2018
Doudou|Aya Nakamura~Aya|2022
Jolie nana|Aya Nakamura~Aya|2023
Oui ou non|Angèle|2018
Démons|Angèle~Damso|2021
Aimer à mort|Louane|2020
Avant toi|Vitaa ft. Slimane|2019
Je te le donne|Vitaa ft. Slimane|2019
Ça va ça vient|Vitaa ft. Slimane|2020
Paradis|Orelsan|2017
Chandelier|Stromae~Sia|2014
Me quemo|Kendji Girac~Kendji|2017
Conmigo|Kendji Girac~Kendji|2017
Tiago|Kendji Girac~Kendji|2018
Évidemment|Kendji Girac~Kendji|2021
Petite émilie|Kendji Girac~Kendji|2021
N'y pense plus|Tayc|2021
Zombie|Maître Gims~Gims|2013
J'me tire|Maître Gims~Gims|2013
Ma beauté|Maître Gims~Gims|2015
Caméléon|Maître Gims~Gims|2018
La Même|Maître Gims~Gims ft. Vianney|2018
La Loi de Murphy|Angèle|2018
Flemme|Angèle|2018
Le Reste|Clara Luciani|2018
Nue|Clara Luciani|2018
Coeur|Clara Luciani|2021
Je sais pas danser|Pomme|2019
Bob Marley|Dadju|2019
Si t'étais là|Louane|2017
Midi sur novembre|Louane|2014
Il est où le bonheur|Christophe Maé~Maé|2016
On s'attache|Christophe Maé~Maé|2007
Belle demoiselle|Christophe Maé~Maé|2010
Dingue, dingue, dingue~Dingue dingue dingue|Christophe Maé~Maé|2010
Je ne sais pas|Joyce Jonathan|2010
Ça ira|Joyce Jonathan|2011
Je l'aime à mourir|Shakira|2011
Le Prince Aladin|Kev Adams~Black M|2015
Je suis chez moi|Black M|2015
Mesdames|Grand Corps Malade|2020
Clown|Soprano|2014
États d'amour|Amir|2017
Rétine|Amir|2019
Comme ci comme ça|Zaz|2013
Paris sera toujours Paris|Zaz|2014
Si|Zaz|2018
Le Dernier Jour du disco|Juliette Armanet~Armanet|2021
L'Amour en solitaire|Juliette Armanet~Armanet|2017
Corps|Yseult|2019
Saint Claude|Christine and the Queens~Christine|2014
Tilted|Christine and the Queens~Christine|2014
Girlfriend|Christine and the Queens~Christine|2018
La Symphonie des éclairs|Zaho de Sagazan|2023
À l'aube|Slimane|2016
Viens on s'aime|Slimane|2016
Mon amour|Slimane|2024
Le Chemin|Kyo~Sita|2003
Je saigne encore|Kyo|2003
Je cours|Kyo|2004
Maman|Louane|2015
Nous|Julien Doré~Doré|2016
Le Lac|Julien Doré~Doré|2016
Paris-Seychelles|Julien Doré~Doré|2013
Coco Câline|Julien Doré~Doré|2016
Kiss Me Again|Julien Doré~Doré|2021
Mais je t'aime|Camille Lellouche ft. Grand Corps Malade|2020
Je t'aime à l'italienne|Kendji Girac|2019
Tout l'univers|Gjon's Tears|2020
Ego|Willy William|2015
Je te pardonne|Maître Gims ft. Sia|2016
Allez reste|Boulevard des Airs|2018
Bruxelles|Boulevard des Airs|2015
Comme moi|Shakira ft. Black M|2017
Le Coach|Soprano ft. Vincenzo|2016
Un jour je marierai un ange|Pierre de Maere|2022
` },
    { k: 'rap', nom: 'Rap français', e: '🎤', l: `
La Fièvre|Suprême NTM~NTM|1995
Laisse pas traîner ton fils|Suprême NTM~NTM|1998
Le Mia|IAM|1994
Petit frère|IAM|1997
Demain c'est loin|IAM|1997
Sacrifice de poulet|Ministère A.M.E.R.|1995
Ma 6-T va crack-er|Ministère A.M.E.R.|1997
Tonton du bled|113|1999
Tout le monde debout|Diam's|2006
La Boulette|Diam's|2006
DJ|Diam's|2003
J'pète les plombs|Disiz La Peste~Disiz|2000
Basique|Orelsan|2017
La terre est ronde|Orelsan|2011
Suicide social|Orelsan|2011
Bande organisée|Jul~13'Organisé ft. SCH, Kofs, Naps, Soso Maness, Elams, Solda, Houari|2020
Tchikita|Jul|2016
Au DD|PNL|2019
Onizuka|PNL|2016
Bené|Nekfeu|2016
On verra|Nekfeu|2015
Réseaux|Niska|2017
Dans ma ville, on traîne~Dans ma ville on traîne|Jul|2017
Mon précieux|Soprano|2016
Le Diable ne s'habille plus en Prada|Soprano|2016
Fresh|Soprano|2014
Cosmo|Soprano|2016
Mélancolie|Lacrim|2015
Bécane|Yamê|2023
Laisse-les parler|Bigflo & Oli~Bigflo et Oli|2015
Ça va|Booba|2021
DKR|Booba|2015
Kitoko|Ninho|2017
Rappel|Nekfeu|2016
Wesh alors|Jul|2015
J'suis QLF|PNL|2015
Ma Benz|Suprême NTM~NTM ft. Lord Kossity|1998
Pass pass le oinj|Suprême NTM~NTM|1995
Nirvana|Doc Gynéco~Gynéco|1996
Pitbull|Booba|2006
Validée|Booba ft. Benash|2015
Dolce Vita|Booba|2017
Lettre à une femme|Ninho|2017
Goutte d'eau|Ninho|2020
Jefe|Ninho|2021
Mamacita|Ninho|2019
La vie qu'on mène|Ninho|2017
Égérie|Nekfeu|2019
Je suis|Bigflo & Oli~Bigflo et Oli|2017
Plus tard|Bigflo & Oli~Bigflo et Oli|2018
Comme d'hab|Bigflo & Oli~Bigflo et Oli|2015
Bouger la tête|Sexion d'Assaut~Sexion|2012
Wati by Night|Sexion d'Assaut~Sexion|2011
Avant qu'elle parte|Sexion d'Assaut~Sexion|2012
Macarena|Damso|2017
Trop beau|Lomepal|2019
Je ne me vois pas briller|Jul|2015
On m'appelle l'ovni|Jul|2016
Le Classico organisé|Jul~Classico organisé|2021
Freestyle PSG|Niska|2017
Tchoin|Kaaris|2016
Dans la légende|PNL|2016
Deux frères|PNL|2019
Le monde ou rien|PNL|2015
La pluie|Orelsan~Stromae|2017
Défaite de famille|Orelsan|2017
Notes pour trop tard|Orelsan|2017
J'ai pas les mots|Diam's|2003
Ma France à moi|Diam's|2006
Jeune demoiselle|Diam's|2006
Confessions nocturnes|Diam's~Vitaa|2006
La Kiffance|Diam's~113|2006
Le Bilan|Sefyu|2008
Molotov 4|Sefyu|2006
Les Bad Boys de Marseille|Akhenaton~IAM|1995
Nés sous la même étoile|IAM|1997
L'Empire du côté obscur|IAM|1997
Elle donne son corps avant son nom|IAM|1997
Je zappe et je mate|Passi|1997
Né ici|Booba|2006
Petite fille|Booba|2015
Ma définition|Booba|2002
Feu de bois|Damso|2018
Mosaïque solitaire|Damso|2017
Maman ne le sait pas|Ninho~Niska|2019
Humanoïde|Nekfeu|2016
Princesse|Nekfeu|2015
Cheum|Nekfeu|2015
Yeux disent|Lomepal|2017
Club|Lomepal|2018
Bienvenue chez moi|Bigflo & Oli~Bigflo et Oli|2017
Ma direction|Sexion d'Assaut|2011
Hiro|Soprano|2014
En feu|Soprano|2016
J'oublie tout|Jul|2016
Tu la love|Jul|2016
Sors le cross volé|Jul|2015
Naha|PNL|2016
Commando|Niska|2017
Salé|Niska|2017
Zoo|Kaaris|2013
San|Orelsan|2017
Raelsan|Orelsan|2011
Bienvenue chez les Bylkas|Moha La Squale|2018
Die|Gazo|2022
Bolide allemand|SDM|2023
Meuda|Tiakola|2022
Laboratoire|Werenoi|2023
Hardcore|Ideal J|1998
Le Zin|Jul|2016
Boulbi|Booba|2006
Garde la pêche|Booba|2004
Pas le temps pour les regrets|Booba|2002
Hasta la vista|Lacrim|2015
Oh bah oui|Jul|2015
My World|Jul|2016
Qui est l'exemple ?|Rohff|2002
La Puissance|Rohff|2004
Le Son des bandits|Sniper|2001
Gravé dans la roche|Sniper|2003
Ramenez la coupe à la maison|Vegedream|2018
Bad Boy|Marwa Loud|2018
Calypso|Damso|2017
La Source|1995|2011
Le Bruit de mon âme|Kery James|2008
Lettre à la République|Kery James|2012
Mon papa à moi est un gangster|Stomy Bugsy|1996
Désolé|Sexion d'Assaut|2010
Pour ceux|Mafia K'1 Fry|2003
Tony Sosa|Booba|2013
Kalash|Booba|2010
Zumba Café|Kaaris|2013
Rentre dans le cercle|Sofiane|2017
` },
    { k: 'i70', nom: 'Tubes 60-70', e: '🕺', l: `
Hey Jude|The Beatles~Beatles|1968
Let It Be|The Beatles~Beatles|1970
Yesterday|The Beatles~Beatles|1965
Here Comes the Sun|The Beatles~Beatles|1969
(I Can't Get No) Satisfaction~Satisfaction|The Rolling Stones~Rolling Stones~Stones|1965
Paint It Black|The Rolling Stones~Rolling Stones~Stones|1966
Bohemian Rhapsody|Queen|1975
Don't Stop Me Now|Queen|1978
We Will Rock You|Queen|1977
Dancing Queen|ABBA|1976
Mamma Mia|ABBA|1975
Gimme! Gimme! Gimme!~Gimme Gimme Gimme|ABBA|1979
Stayin' Alive~Staying Alive|Bee Gees|1977
I Will Survive|Gloria Gaynor|1978
Le Freak|Chic|1978
September|Earth, Wind & Fire~Earth Wind and Fire|1978
Superstition|Stevie Wonder|1972
I Want You Back|The Jackson 5~Jackson 5~Jackson Five|1969
Respect|Aretha Franklin|1967
Ain't No Mountain High Enough|Marvin Gaye~Tammi Terrell|1967
What a Wonderful World|Louis Armstrong|1967
Hotel California|Eagles~The Eagles|1976
Stairway to Heaven|Led Zeppelin|1971
Imagine|John Lennon~Lennon|1971
Light My Fire|The Doors~Doors|1967
Daddy Cool|Boney M.~Boney M|1976
Rasputin|Boney M.~Boney M|1978
YMCA~Y.M.C.A.|Village People|1978
Wish You Were Here|Pink Floyd|1975
Another Brick in the Wall|Pink Floyd|1979
Heroes|David Bowie~Bowie|1977
Space Oddity|David Bowie~Bowie|1969
Born to Be Wild|Steppenwolf|1968
House of the Rising Sun|The Animals~Animals|1964
Sweet Home Alabama|Lynyrd Skynyrd|1974
Highway to Hell|AC/DC~ACDC|1979
Good Vibrations|The Beach Boys~Beach Boys|1966
I Got You (I Feel Good)~I Feel Good|James Brown|1965
Waterloo|ABBA|1974
Can't Take My Eyes Off You|Frankie Valli|1967
Let's Stay Together|Al Green|1971
My Girl|The Temptations~Temptations|1964
Stand by Me|Ben E. King|1961
Johnny B. Goode|Chuck Berry|1958
Jailhouse Rock|Elvis Presley~Elvis|1957
Can't Help Falling in Love|Elvis Presley~Elvis|1961
Suspicious Minds|Elvis Presley~Elvis|1969
Hound Dog|Elvis Presley~Elvis|1956
Twist and Shout|The Beatles~Beatles|1963
I Want to Hold Your Hand|The Beatles~Beatles|1963
All You Need Is Love|The Beatles~Beatles|1967
Come Together|The Beatles~Beatles|1969
Yellow Submarine|The Beatles~Beatles|1966
Angie|The Rolling Stones~Rolling Stones~Stones|1973
Sympathy for the Devil|The Rolling Stones~Rolling Stones~Stones|1968
Somebody to Love|Queen|1976
Killer Queen|Queen|1974
Fernando|ABBA|1976
Take a Chance on Me|ABBA|1977
The Winner Takes It All|ABBA|1980
Money, Money, Money~Money Money Money|ABBA|1976
Night Fever|Bee Gees|1977
How Deep Is Your Love|Bee Gees|1977
Boogie Wonderland|Earth, Wind & Fire~Earth Wind and Fire|1979
Let's Groove|Earth, Wind & Fire~Earth Wind and Fire|1981
Get Down On It|Kool & the Gang~Kool and the Gang|1981
Celebration|Kool & the Gang~Kool and the Gang|1980
Hot Stuff|Donna Summer|1979
I Feel Love|Donna Summer|1977
Ain't No Sunshine|Bill Withers|1971
Lean on Me|Bill Withers|1972
Sunny|Boney M.~Boney M|1976
Ma Baker|Boney M.~Boney M|1977
Rivers of Babylon|Boney M.~Boney M|1978
In the Navy|Village People|1979
Go West|Village People~Pet Shop Boys|1979
Lady Marmalade|Labelle ft. Lil' Kim, Mýa, Pink|1974
Good Times|Chic|1979
Dancing in the Street|Martha and the Vandellas~Martha Reeves|1964
Mrs. Robinson~Mrs Robinson|Simon & Garfunkel~Simon and Garfunkel|1968
The Sound of Silence|Simon & Garfunkel~Simon and Garfunkel|1965
Bridge over Troubled Water|Simon & Garfunkel~Simon and Garfunkel|1970
Proud Mary|Creedence Clearwater Revival~CCR|1969
Have You Ever Seen the Rain|Creedence Clearwater Revival~CCR|1970
Rocket Man|Elton John|1972
Your Song|Elton John|1970
Crocodile Rock|Elton John|1972
No Woman, No Cry~No Woman No Cry|Bob Marley|1974
Could You Be Loved|Bob Marley|1980
Is This Love|Bob Marley|1978
Get Up, Stand Up~Get Up Stand Up|Bob Marley|1973
Smoke on the Water|Deep Purple|1972
Black Magic Woman|Santana|1970
Piano Man|Billy Joel|1973
Dreams|Fleetwood Mac|1977
Go Your Own Way|Fleetwood Mac|1977
Ain't No Stoppin' Us Now|McFadden & Whitehead|1979
Daniel|Elton John|1973
Sorry Seems to Be the Hardest Word|Elton John|1976
Don't Go Breaking My Heart|Elton John~Kiki Dee|1976
American Pie|Don McLean|1971
Vincent|Don McLean|1971
Layla|Derek and the Dominos~Eric Clapton|1970
Wonderful Tonight|Eric Clapton|1977
Knockin' on Heaven's Door|Bob Dylan~Dylan|1973
Like a Rolling Stone|Bob Dylan~Dylan|1965
Blowin' in the Wind|Bob Dylan~Dylan|1963
Purple Haze|Jimi Hendrix~Hendrix|1967
Hey Joe|Jimi Hendrix~Hendrix|1966
All Along the Watchtower|Jimi Hendrix~Hendrix|1968
Whole Lotta Love|Led Zeppelin|1969
Black Dog|Led Zeppelin|1971
Immigrant Song|Led Zeppelin|1970
Paranoid|Black Sabbath|1970
Iron Man|Black Sabbath|1970
Money|Pink Floyd|1973
Time|Pink Floyd|1973
Comfortably Numb|Pink Floyd|1979
Ziggy Stardust|David Bowie~Bowie|1972
Starman|David Bowie~Bowie|1972
Life on Mars?~Life on Mars|David Bowie~Bowie|1971
Changes|David Bowie~Bowie|1971
Rebel Rebel|David Bowie~Bowie|1974
Brown Sugar|The Rolling Stones~Rolling Stones~Stones|1971
Jumpin' Jack Flash|The Rolling Stones~Rolling Stones~Stones|1968
Gimme Shelter|The Rolling Stones~Rolling Stones~Stones|1969
Honky Tonk Women|The Rolling Stones~Rolling Stones~Stones|1969
Miss You|The Rolling Stones~Rolling Stones~Stones|1978
Penny Lane|The Beatles~Beatles|1967
Strawberry Fields Forever|The Beatles~Beatles|1967
Help!~Help|The Beatles~Beatles|1965
Can't Buy Me Love|The Beatles~Beatles|1964
A Hard Day's Night|The Beatles~Beatles|1964
Ob-La-Di, Ob-La-Da~Obladi Oblada|The Beatles~Beatles|1968
Something|The Beatles~Beatles|1969
Eleanor Rigby|The Beatles~Beatles|1966
Michelle|The Beatles~Beatles|1965
Love Me Do|The Beatles~Beatles|1962
California Dreamin'|The Mamas & the Papas~Mamas and the Papas|1965
San Francisco|Scott McKenzie|1967
Take It Easy|Eagles|1972
Born to Run|Bruce Springsteen~Springsteen|1975
I Was Made for Lovin' You|Kiss|1979
Rock and Roll All Nite|Kiss|1975
We Are the Champions|Queen|1977
Bicycle Race|Queen|1978
Crazy Little Thing Called Love|Queen|1979
SOS|ABBA|1975
Chiquitita|ABBA|1979
Voulez-Vous|ABBA|1979
Super Trouper|ABBA|1980
Knowing Me, Knowing You|ABBA|1977
Does Your Mother Know|ABBA|1979
Tragedy|Bee Gees|1979
More Than a Woman|Bee Gees|1977
You Should Be Dancing|Bee Gees|1976
Bad Girls|Donna Summer|1979
Love to Love You Baby|Donna Summer|1975
Never Can Say Goodbye|Gloria Gaynor|1974
Disco Inferno|The Trammps~Trammps|1976
Car Wash|Rose Royce|1976
Kung Fu Fighting|Carl Douglas|1974
Get Down Tonight|KC and the Sunshine Band~KC & the Sunshine Band|1975
That's the Way (I Like It)~That's the Way I Like It|KC and the Sunshine Band~KC & the Sunshine Band|1975
Boogie Oogie Oogie|A Taste of Honey|1978
Funkytown|Lipps Inc.~Lipps Inc|1979
Ring My Bell|Anita Ward|1979
Use Me|Bill Withers|1972
Isn't She Lovely|Stevie Wonder|1976
Sir Duke|Stevie Wonder|1976
I Wish|Stevie Wonder|1976
You Are the Sunshine of My Life|Stevie Wonder|1973
Signed, Sealed, Delivered I'm Yours~Signed Sealed Delivered|Stevie Wonder|1970
I Heard It Through the Grapevine|Marvin Gaye|1968
What's Going On|Marvin Gaye|1971
Let's Get It On|Marvin Gaye|1973
Sexual Healing|Marvin Gaye|1982
Papa Was a Rollin' Stone|The Temptations~Temptations|1972
ABC|The Jackson 5~Jackson 5~Jackson Five|1970
I'll Be There|The Jackson 5~Jackson 5~Jackson Five|1970
Rock with You|Michael Jackson~Jackson|1979
Don't Stop 'Til You Get Enough|Michael Jackson~Jackson|1979
Think|Aretha Franklin|1968
(You Make Me Feel Like) A Natural Woman~Natural Woman|Aretha Franklin|1967
Chain of Fools|Aretha Franklin|1967
Sweet Caroline|Neil Diamond|1969
Mr. Tambourine Man|The Byrds~Byrds|1965
Je t'aime... moi non plus|Jane Birkin~Serge Gainsbourg|1969
Seasons in the Sun|Terry Jacks|1974
Sugar Sugar|The Archies~Archies|1969
Venus|Shocking Blue|1969
Upside Down|Diana Ross|1980
I'm Coming Out|Diana Ross|1980
` },
    { k: 'i80', nom: 'Tubes 80', e: '🎹', l: `
Billie Jean|Michael Jackson~Jackson|1982
Thriller|Michael Jackson~Jackson|1982
Beat It|Michael Jackson~Jackson|1982
Like a Virgin|Madonna|1984
Like a Prayer|Madonna|1989
La Isla Bonita|Madonna|1987
Girls Just Want to Have Fun|Cyndi Lauper|1983
Take On Me|a-ha~aha|1985
Sweet Dreams (Are Made of This)~Sweet Dreams|Eurythmics|1983
Don't You (Forget About Me)~Don't You Forget About Me|Simple Minds|1985
Every Breath You Take|The Police~Police|1983
With or Without You|U2|1987
Sweet Child O' Mine|Guns N' Roses~Guns and Roses|1987
Livin' on a Prayer~Living on a Prayer|Bon Jovi|1986
Final Countdown~The Final Countdown|Europe|1986
Eye of the Tiger|Survivor|1982
Africa|Toto|1982
Don't Stop Believin'~Don't Stop Believing|Journey|1981
Wake Me Up Before You Go-Go~Wake Me Up Before You Go Go|Wham!~Wham|1984
Last Christmas|Wham!~Wham|1984
Careless Whisper|George Michael~Wham!|1984
Never Gonna Give You Up|Rick Astley|1987
Tainted Love|Soft Cell|1981
Purple Rain|Prince|1984
Kiss|Prince|1986
I Wanna Dance with Somebody~I Wanna Dance With Somebody|Whitney Houston~Whitney|1987
Footloose|Kenny Loggins|1984
Flashdance... What a Feeling~What a Feeling|Irene Cara|1983
Ghostbusters|Ray Parker Jr.~Ray Parker|1984
Back in Black|AC/DC~ACDC|1980
Another One Bites the Dust|Queen|1980
Under Pressure|Queen~David Bowie|1981
Relax|Frankie Goes to Hollywood|1983
Uptown Girl|Billy Joel|1983
Time After Time|Cyndi Lauper|1984
Smalltown Boy|Bronski Beat|1984
Just Can't Get Enough|Depeche Mode|1981
Enjoy the Silence|Depeche Mode|1990
Gimme Hope Jo'anna|Eddy Grant|1988
Material Girl|Madonna|1984
Papa Don't Preach|Madonna|1986
Holiday|Madonna|1983
Into the Groove|Madonna|1985
Bad|Michael Jackson~Jackson|1987
Smooth Criminal|Michael Jackson~Jackson|1987
Man in the Mirror|Michael Jackson~Jackson|1988
Wanna Be Startin' Somethin'|Michael Jackson~Jackson|1982
Let's Dance|David Bowie~Bowie|1983
Where the Streets Have No Name|U2|1987
Sunday Bloody Sunday|U2|1983
Pride (In the Name of Love)~Pride|U2|1984
I Still Haven't Found What I'm Looking For|U2|1987
Jump|Van Halen|1984
Money for Nothing|Dire Straits|1985
Sultans of Swing|Dire Straits|1978
Walk of Life|Dire Straits|1985
Total Eclipse of the Heart|Bonnie Tyler|1983
Holding Out for a Hero|Bonnie Tyler|1984
Physical|Olivia Newton-John|1981
Bette Davis Eyes|Kim Carnes|1981
Kids in America|Kim Wilde|1981
You Spin Me Round (Like a Record)~You Spin Me Round|Dead or Alive|1984
Don't You Want Me|The Human League~Human League|1981
Fade to Grey|Visage|1980
Video Killed the Radio Star|The Buggles~Buggles|1979
Karma Chameleon|Culture Club|1983
Do You Really Want to Hurt Me|Culture Club|1982
Every Little Thing She Does Is Magic|The Police~Police|1981
Message in a Bottle|The Police~Police|1979
Roxanne|The Police~Police|1978
Running Up That Hill|Kate Bush|1985
I Just Called to Say I Love You|Stevie Wonder|1984
Say You, Say Me~Say You Say Me|Lionel Richie|1985
All Night Long (All Night)~All Night Long|Lionel Richie|1983
Hello|Lionel Richie|1984
We Are the World|USA for Africa|1985
Do They Know It's Christmas?~Do They Know It's Christmas|Band Aid|1984
Walk Like an Egyptian|The Bangles~Bangles|1986
Eternal Flame|The Bangles~Bangles|1989
Here I Go Again|Whitesnake|1987
The Power of Love|Huey Lewis and the News~Huey Lewis|1985
In the Air Tonight|Phil Collins|1981
Another Day in Paradise|Phil Collins|1989
You Can't Hurry Love|Phil Collins|1982
Faith|George Michael|1987
Wild Boys|Duran Duran|1984
Hungry Like the Wolf|Duran Duran|1982
Self Control|Laura Branigan|1984
Gloria|Laura Branigan|1982
Rock the Casbah|The Clash~Clash|1982
Should I Stay or Should I Go|The Clash~Clash|1982
Pump Up the Jam|Technotronic|1989
Words|F.R. David~FR David|1982
Owner of a Lonely Heart|Yes|1983
I'm Still Standing|Elton John|1983
Nothing's Gonna Stop Us Now|Starship|1987
Dancing on the Ceiling|Lionel Richie|1986
Living on My Own|Freddie Mercury~Mercury|1985
I Want to Break Free|Queen|1984
Radio Ga Ga|Queen|1984
A Kind of Magic|Queen|1986
Who Wants to Live Forever|Queen|1986
The Show Must Go On|Queen|1991
Born in the U.S.A.~Born in the USA|Bruce Springsteen~Springsteen|1984
Dancing in the Dark|Bruce Springsteen~Springsteen|1984
Streets of Philadelphia|Bruce Springsteen~Springsteen|1993
Summer of '69~Summer of 69|Bryan Adams|1984
Heaven|Bryan Adams|1985
It's a Sin|Pet Shop Boys|1987
West End Girls|Pet Shop Boys|1985
Always on My Mind|Pet Shop Boys|1987
Go West|Pet Shop Boys|1993
Personal Jesus|Depeche Mode|1989
People Are People|Depeche Mode|1984
Policy of Truth|Depeche Mode|1990
Boys Don't Cry|The Cure~Cure|1979
Friday I'm in Love|The Cure~Cure|1992
Lovesong|The Cure~Cure|1989
Just Like Heaven|The Cure~Cure|1987
Love Will Tear Us Apart|Joy Division|1980
Blue Monday|New Order|1983
There Is a Light That Never Goes Out|The Smiths~Smiths|1986
This Charming Man|The Smiths~Smiths|1983
Forever Young|Alphaville|1984
Big in Japan|Alphaville|1984
The Lady in Red|Chris de Burgh|1986
Hold Me Now|Thompson Twins|1983
Don't Worry, Be Happy~Don't Worry Be Happy|Bobby McFerrin|1988
Simply the Best~The Best|Tina Turner|1989
What's Love Got to Do with It|Tina Turner|1984
Private Dancer|Tina Turner|1984
We Don't Need Another Hero|Tina Turner|1985
Sledgehammer|Peter Gabriel|1986
Don't Give Up|Peter Gabriel~Kate Bush|1986
Mad World|Tears for Fears|1982
Everybody Wants to Rule the World|Tears for Fears|1985
Shout|Tears for Fears|1984
Saving All My Love for You|Whitney Houston~Whitney|1985
How Will I Know|Whitney Houston~Whitney|1985
Greatest Love of All|Whitney Houston~Whitney|1986
One Moment in Time|Whitney Houston~Whitney|1988
I Should Be So Lucky|Kylie Minogue~Kylie|1987
The Loco-Motion|Kylie Minogue~Kylie|1988
Especially for You|Kylie Minogue~Jason Donovan|1988
Together Forever|Rick Astley|1988
You Give Love a Bad Name|Bon Jovi|1986
Bad Medicine|Bon Jovi|1988
Paradise City|Guns N' Roses~Guns and Roses|1987
Welcome to the Jungle|Guns N' Roses~Guns and Roses|1987
Pour Some Sugar on Me|Def Leppard|1987
Carrie|Europe|1987
Still Loving You|Scorpions|1984
Rock You Like a Hurricane|Scorpions|1984
Thunderstruck|AC/DC~ACDC|1990
You Shook Me All Night Long|AC/DC~ACDC|1980
Hells Bells|AC/DC~ACDC|1980
The Way You Make Me Feel|Michael Jackson~Jackson|1987
Dirty Diana|Michael Jackson~Jackson|1987
Human Nature|Michael Jackson~Jackson|1982
Open Your Heart|Madonna|1986
Express Yourself|Madonna|1989
Lucky Star|Madonna|1983
Who's That Girl|Madonna|1987
When Doves Cry|Prince|1984
1999|Prince|1982
Raspberry Beret|Prince|1985
Manic Monday|The Bangles~Bangles|1986
True Colors|Cyndi Lauper|1986
Heaven Is a Place on Earth|Belinda Carlisle|1987
Here Comes the Rain Again|Eurythmics|1984
There Must Be an Angel|Eurythmics|1985
Love Is a Battlefield|Pat Benatar|1983
Never Tear Us Apart|INXS|1988
Need You Tonight|INXS|1987
Smooth Operator|Sade|1984
Don't Leave Me This Way|The Communards~Communards|1986
Nikita|Elton John|1985
Sacrifice|Elton John|1989
Too Shy|Kajagoogoo|1983
Come On Eileen|Dexys Midnight Runners|1982
Ebony and Ivory|Paul McCartney~Stevie Wonder|1982
We Didn't Start the Fire|Billy Joel|1989
Venus|Bananarama|1986
Holding Back the Years|Simply Red|1985
If You Don't Know Me by Now|Simply Red|1989
Kokomo|The Beach Boys~Beach Boys|1988
Big Love|Fleetwood Mac|1987
Everywhere|Fleetwood Mac|1987
Little Lies|Fleetwood Mac|1987
Fame|Irene Cara|1980
Maniac|Michael Sembello|1983
Never Ending Story~The NeverEnding Story|Limahl|1984
` },
    { k: 'i90', nom: 'Tubes 90', e: '📀', l: `
Smells Like Teen Spirit|Nirvana|1991
Wonderwall|Oasis|1995
Don't Look Back in Anger|Oasis|1996
Wannabe|Spice Girls|1996
...Baby One More Time~Baby One More Time|Britney Spears~Britney|1998
I Want It That Way|Backstreet Boys|1999
Everybody (Backstreet's Back)~Everybody|Backstreet Boys|1997
Barbie Girl|Aqua|1997
Blue (Da Ba Dee)~Blue|Eiffel 65|1998
Macarena|Los del Río~Los del Rio|1993
What Is Love|Haddaway|1993
Rhythm Is a Dancer|Snap!~Snap|1992
Mr. Vain~Mister Vain|Culture Beat|1993
Zombie|The Cranberries~Cranberries|1994
Losing My Religion|R.E.M.~REM|1991
My Heart Will Go On|Céline Dion~Céline|1997
I Will Always Love You|Whitney Houston~Whitney|1992
Gangsta's Paradise|Coolio ft. L.V.|1995
No Diggity|Blackstreet ft. Dr. Dre|1996
Waterfalls|TLC|1995
Black or White|Michael Jackson~Jackson|1991
Vogue|Madonna|1990
Creep|Radiohead|1992
Bitter Sweet Symphony|The Verve~Verve|1997
Torn|Natalie Imbruglia|1997
Believe|Cher|1998
Livin' la Vida Loca~Living la Vida Loca|Ricky Martin|1999
Mambo No. 5~Mambo Number 5|Lou Bega|1999
Freed from Desire|Gala|1996
Around the World|Daft Punk|1997
Show Me Love|Robin S.~Robin S|1993
Ice Ice Baby|Vanilla Ice|1990
U Can't Touch This~You Can't Touch This|MC Hammer~Hammer|1990
Killing Me Softly|Fugees~The Fugees|1996
Scatman (Ski-Ba-Bop-Ba-Dop-Bop)~Scatman|Scatman John|1994
Pretty Fly (for a White Guy)~Pretty Fly|The Offspring~Offspring|1998
All Star|Smash Mouth|1999
Larger Than Life|Backstreet Boys|1999
Kiss from a Rose|Seal|1994
What's Up?~What's Up|4 Non Blondes|1993
Gonna Make You Sweat (Everybody Dance Now)~Everybody Dance Now|C+C Music Factory|1990
The Rhythm of the Night|Corona|1993
Be My Lover|La Bouche|1995
Another Night|Real McCoy|1994
No Limit|2 Unlimited|1993
Get Ready for This|2 Unlimited|1991
Boom Boom Boom|Vengaboys|1998
Better Off Alone|Alice Deejay|1999
Sandstorm|Darude|1999
Children|Robert Miles|1995
9 PM (Till I Come)~9 PM|ATB|1998
Cotton Eye Joe|Rednex|1994
Common People|Pulp|1995
Song 2|Blur|1997
Parklife|Blur|1994
Champagne Supernova|Oasis|1995
Under the Bridge|Red Hot Chili Peppers|1991
Scar Tissue|Red Hot Chili Peppers|1999
Californication|Red Hot Chili Peppers|1999
Come as You Are|Nirvana|1991
Enter Sandman|Metallica|1991
Nothing Else Matters|Metallica|1991
November Rain|Guns N' Roses~Guns and Roses|1991
Everybody Hurts|R.E.M.~REM|1992
Wind of Change|Scorpions|1990
Black Hole Sun|Soundgarden|1994
Self Esteem|The Offspring~Offspring|1994
The Kids Aren't Alright|The Offspring~Offspring|1998
Basket Case|Green Day|1994
Ironic|Alanis Morissette|1995
You Oughta Know|Alanis Morissette|1995
Say You'll Be There|Spice Girls|1996
2 Become 1|Spice Girls|1996
Quit Playing Games (with My Heart)~Quit Playing Games|Backstreet Boys|1996
As Long as You Love Me|Backstreet Boys|1997
Bye Bye Bye|NSYNC~N Sync|2000
Genie in a Bottle|Christina Aguilera|1999
Fantasy|Mariah Carey|1995
All I Want for Christmas Is You|Mariah Carey|1994
Hero|Mariah Carey|1993
Un-Break My Heart~Unbreak My Heart|Toni Braxton|1996
Everything I Do (I Do It for You)~Everything I Do|Bryan Adams|1991
Please Forgive Me|Bryan Adams|1993
Unbelievable|EMF|1990
The Power|Snap!~Snap|1990
Informer|Snow|1992
It's My Life|Dr. Alban~Dr Alban|1992
Sing Hallelujah!~Sing Hallelujah|Dr. Alban~Dr Alban|1993
Jump Around|House of Pain|1992
California Love|2Pac~Tupac ft. Dr. Dre|1995
Men in Black|Will Smith|1997
Gettin' Jiggy wit It|Will Smith|1998
Tubthumping|Chumbawamba|1997
Lovefool|The Cardigans~Cardigans|1996
Don't Speak|No Doubt|1995
Life|Haddaway|1993
Things That Make You Go Hmmm...|C+C Music Factory|1991
Ride on Time|Black Box|1989
Everybody Everybody|Black Box|1990
Pump Up the Volume|M/A/R/R/S~MARRS|1987
I've Been Thinking About You|Londonbeat|1990
Moving On Up|M People|1993
Sweet Dreams (Ok Ok)~Sweet Dreams|La Bouche|1994
Please Don't Go|Double You|1992
Short Dick Man|20 Fingers|1994
Take Me Away|Culture Beat|1994
All That She Wants|Ace of Base|1992
The Sign|Ace of Base|1993
Don't Turn Around|Ace of Base|1994
Happy Nation|Ace of Base|1992
Dreams|The Cranberries~Cranberries|1992
Linger|The Cranberries~Cranberries|1993
Ode to My Family|The Cranberries~Cranberries|1994
Live Forever|Oasis|1994
Girls & Boys~Girls and Boys|Blur|1994
Lucky|Radiohead|1997
Karma Police|Radiohead|1997
High and Dry|Radiohead|1995
Paranoid Android|Radiohead|1997
Fake Plastic Trees|Radiohead|1995
Lithium|Nirvana|1992
Heart-Shaped Box|Nirvana|1993
The Man Who Sold the World|Nirvana|1994
Give It Away|Red Hot Chili Peppers|1991
Otherside|Red Hot Chili Peppers|1999
Jeremy|Pearl Jam|1991
Alive|Pearl Jam|1991
Black|Pearl Jam|1991
Plush|Stone Temple Pilots|1993
Hunger Strike|Temple of the Dog|1991
Interstate Love Song|Stone Temple Pilots|1994
Killing in the Name|Rage Against the Machine|1992
Bulls on Parade|Rage Against the Machine|1996
Buddy Holly|Weezer|1994
Say It Ain't So|Weezer|1994
Closing Time|Semisonic|1998
Iris|Goo Goo Dolls|1998
Slide|Goo Goo Dolls|1998
Semi-Charmed Life|Third Eye Blind|1997
One Headlight|The Wallflowers~Wallflowers|1996
Truly Madly Deeply|Savage Garden|1997
I Want You|Savage Garden|1996
Breakfast at Tiffany's|Deep Blue Something|1995
MMMBop|Hanson|1997
Spice Up Your Life|Spice Girls|1997
Stop|Spice Girls|1997
Viva Forever|Spice Girls|1998
Never Ever|All Saints|1997
Pure Shores|All Saints|2000
C'est la vie|B*Witched|1998
Tragedy|Steps|1998
5,6,7,8|Steps|1997
Back for Good|Take That|1995
Never Forget|Take That|1995
Relight My Fire|Take That~Lulu|1993
Angels|Robbie Williams|1997
Let Me Entertain You|Robbie Williams|1998
Millennium|Robbie Williams|1998
She's the One|Robbie Williams|1999
Show Me the Meaning of Being Lonely|Backstreet Boys|1999
I'll Make Love to You|Boyz II Men|1994
End of the Road|Boyz II Men|1992
No Scrubs|TLC|1999
Doo Wop (That Thing)~Doo Wop|Lauryn Hill|1998
Ready or Not|Fugees~The Fugees|1996
Hey Lover|LL Cool J ft. Boyz II Men|1995
Regulate|Warren G ft. Nate Dogg|1994
Nuthin' but a 'G' Thang~Nuthin But a G Thang|Dr. Dre ft. Snoop Dogg|1992
Still D.R.E.~Still Dre|Dr. Dre ft. Snoop Dogg|1999
Hypnotize|The Notorious B.I.G.~Notorious BIG~Biggie|1997
Juicy|The Notorious B.I.G.~Notorious BIG~Biggie|1994
I'll Be Missing You|Puff Daddy ft. Faith Evans, 112|1997
Changes|2Pac~Tupac|1998
Dear Mama|2Pac~Tupac|1995
Ms. Jackson|OutKast|2000
My Name Is|Eminem|1999
Encore une fois|Sash!|1996
Ecuador|Sash!|1997
Discothèque|U2|1997
One|U2|1991
Mysterious Ways|U2|1991
Wish You Were Here|Rednex|1995
Lemon Tree|Fool's Garden|1995
Kiss Me|Sixpence None the Richer|1997
Hand in My Pocket|Alanis Morissette|1995
Shiny Happy People|R.E.M.~REM|1991
Man on the Moon|R.E.M.~REM|1992
Frozen|Madonna|1998
Ray of Light|Madonna|1998
Music|Madonna|2000
Erotica|Madonna|1992
Jump|Kris Kross|1992
Whoomp! (There It Is)~Whoomp There It Is|Tag Team|1993
I'm Too Sexy|Right Said Fred|1991
Breathe|The Prodigy~Prodigy|1996
Firestarter|The Prodigy~Prodigy|1996
Block Rockin' Beats|The Chemical Brothers~Chemical Brothers|1997
Praise You|Fatboy Slim|1998
The Rockafeller Skank|Fatboy Slim|1998
Right Here, Right Now|Fatboy Slim|1999
Insomnia|Faithless|1995
God Is a DJ|Faithless|1998
Professional Widow|Tori Amos|1996
Bitch|Meredith Brooks|1997
Just a Girl|No Doubt|1995
` },
    { k: 'i00', nom: 'Tubes 2000', e: '🎧', l: `
Crazy in Love|Beyoncé~Beyonce ft. Jay-Z|2003
Single Ladies (Put a Ring on It)~Single Ladies|Beyoncé~Beyonce|2008
Toxic|Britney Spears~Britney|2003
Hey Ya!~Hey Ya|OutKast|2003
In da Club|50 Cent|2003
Umbrella|Rihanna ft. Jay-Z|2007
Mr. Brightside~Mister Brightside|The Killers~Killers|2003
Seven Nation Army|The White Stripes~White Stripes|2003
Crazy|Gnarls Barkley|2006
Hips Don't Lie|Shakira ft. Wyclef Jean|2006
Whenever, Wherever|Shakira|2001
Poker Face|Lady Gaga~Gaga|2008
Bad Romance|Lady Gaga~Gaga|2009
I Gotta Feeling|The Black Eyed Peas~Black Eyed Peas|2009
Where Is the Love?~Where Is the Love|The Black Eyed Peas~Black Eyed Peas|2003
Lose Yourself|Eminem|2002
Without Me|Eminem|2002
Yeah!~Yeah|Usher ft. Lil Jon, Ludacris|2004
Can't Get You Out of My Head|Kylie Minogue~Kylie|2001
Clocks|Coldplay|2002
Viva la Vida|Coldplay|2008
Rehab|Amy Winehouse|2006
Valerie|Mark Ronson ft. Amy Winehouse|2007
Hung Up|Madonna|2005
One More Time|Daft Punk|2000
Harder, Better, Faster, Stronger~Harder Better Faster Stronger|Daft Punk|2001
I Kissed a Girl|Katy Perry|2008
Hot n Cold|Katy Perry|2008
Bleeding Love|Leona Lewis|2007
Since U Been Gone~Since You Been Gone|Kelly Clarkson|2004
Complicated|Avril Lavigne|2002
In the End|Linkin Park|2000
Numb|Linkin Park|2003
Feel Good Inc.~Feel Good Inc|Gorillaz|2005
Dragostea din tei|O-Zone~Ozone|2003
Call on Me|Eric Prydz|2004
Love Generation|Bob Sinclar|2005
Lady (Hear Me Tonight)~Lady|Modjo|2000
Sexy Bitch|David Guetta ft. Akon|2009
Chasing Cars|Snow Patrol|2006
Hollaback Girl|Gwen Stefani|2005
Rich Girl|Gwen Stefani|2004
Lady Marmalade|Christina Aguilera ft. Lil' Kim, Mýa, Pink|2001
Get the Party Started|Pink~P!nk|2001
So What|Pink~P!nk|2008
Oops!... I Did It Again~Oops I Did It Again|Britney Spears~Britney|2000
Womanizer|Britney Spears~Britney|2008
Circus|Britney Spears~Britney|2008
Irreplaceable|Beyoncé~Beyonce|2006
Survivor|Destiny's Child|2001
Say My Name|Destiny's Child|1999
Fallin'|Alicia Keys|2001
No One|Alicia Keys|2007
Empire State of Mind|Jay-Z ft. Alicia Keys|2009
Stan|Eminem ft. Dido|2000
The Real Slim Shady|Eminem|2000
Sweet Dreams|Beyoncé~Beyonce|2009
Just Dance|Lady Gaga~Gaga ft. Colby O'Donis|2008
Paparazzi|Lady Gaga~Gaga|2009
Telephone|Lady Gaga~Gaga ft. Beyoncé|2010
Don't Stop the Music|Rihanna|2007
SOS|Rihanna|2006
Disturbia|Rihanna|2008
Beautiful Day|U2|2000
Fix You|Coldplay|2005
Yellow|Coldplay|2000
The Scientist|Coldplay|2002
Somewhere Only We Know|Keane|2004
Take Me Out|Franz Ferdinand|2004
Are You Gonna Be My Girl|Jet|2003
Boulevard of Broken Dreams|Green Day|2004
American Idiot|Green Day|2004
It's My Life|Bon Jovi|2000
Bring Me to Life|Evanescence|2003
Sk8er Boi|Avril Lavigne|2002
Girlfriend|Avril Lavigne|2007
You're Beautiful|James Blunt|2005
Bad Day|Daniel Powter|2005
Apologize|OneRepublic~Timbaland|2007
Promiscuous|Nelly Furtado ft. Timbaland|2006
Maneater|Nelly Furtado|2006
Say It Right|Nelly Furtado|2006
Sexy Back~SexyBack|Justin Timberlake~Timberlake|2006
Cry Me a River|Justin Timberlake~Timberlake|2002
Rock Your Body|Justin Timberlake~Timberlake|2003
Gold Digger|Kanye West ft. Jamie Foxx|2005
Stronger|Kanye West|2007
Low|Flo Rida ft. T-Pain|2007
Right Round|Flo Rida ft. Kesha|2009
Love the Way You Lie|Eminem ft. Rihanna|2010
Beautiful Girls|Sean Kingston|2007
Smack That|Akon ft. Eminem|2006
Lonely|Akon|2005
Mercy|Duffy|2008
Satisfaction|Benny Benassi|2002
Ella elle l'a|Kate Ryan|2008
World, Hold On~World Hold On|Bob Sinclar|2006
Rock DJ|Robbie Williams|2000
Feel|Robbie Williams|2002
Halo|Beyoncé~Beyonce|2008
If I Were a Boy|Beyoncé~Beyonce|2008
Baby Boy|Beyoncé ft. Sean Paul|2003
Déjà Vu|Beyoncé~Beyonce ft. Jay-Z|2006
Temperature|Sean Paul|2005
Get Busy|Sean Paul|2003
Gimme the Light|Sean Paul|2002
She Wolf|Shakira|2009
Underneath Your Clothes|Shakira|2001
Can't Fight the Moonlight|LeAnn Rimes|2000
Beautiful|Christina Aguilera|2002
Dirrty|Christina Aguilera ft. Redman|2002
Candyman|Christina Aguilera|2006
Get Ur Freak On|Missy Elliott|2001
Work It|Missy Elliott|2002
Hot in Herre|Nelly|2002
Dilemma|Nelly ft. Kelly Rowland|2002
Ride wit Me|Nelly|2001
Family Affair|Mary J. Blige|2001
U Remind Me|Usher|2001
Burn|Usher|2004
OMG|Usher|2010
Ignition (Remix)~Ignition|R. Kelly|2003
Drop It Like It's Hot|Snoop Dogg~Pharrell ft. Pharrell Williams|2004
Signs|Snoop Dogg ft. Justin Timberlake|2005
Candy Shop|50 Cent ft. Olivia|2005
P.I.M.P.~PIMP|50 Cent|2003
21 Questions|50 Cent ft. Nate Dogg|2003
Just Lose It|Eminem|2004
Mockingbird|Eminem|2004
Sing for the Moment|Eminem|2003
When I'm Gone|Eminem|2005
Like Toy Soldiers|Eminem|2004
My Humps|The Black Eyed Peas~Black Eyed Peas|2005
Don't Phunk with My Heart|The Black Eyed Peas~Black Eyed Peas|2005
Boom Boom Pow|The Black Eyed Peas~Black Eyed Peas|2009
Shut Up|The Black Eyed Peas~Black Eyed Peas|2003
Let's Get It Started|The Black Eyed Peas~Black Eyed Peas|2004
Hey Mama|The Black Eyed Peas~Black Eyed Peas ft. Nicki Minaj, Bebe Rexha, Afrojack|2003
Pon de Replay|Rihanna|2005
Rude Boy|Rihanna|2009
Shut Up and Drive|Rihanna|2007
Take a Bow|Rihanna|2008
Unfaithful|Rihanna|2006
Hate That I Love You|Rihanna ft. Ne-Yo|2007
So Sick|Ne-Yo|2006
Closer|Ne-Yo ft. Halsey|2008
Miss Independent|Ne-Yo|2008
Beautiful Liar|Beyoncé ft. Shakira|2007
Behind These Hazel Eyes|Kelly Clarkson|2005
Because of You|Kelly Clarkson|2004
My Happy Ending|Avril Lavigne|2004
Hey There Delilah|Plain White T's|2006
How to Save a Life|The Fray~Fray|2005
Use Somebody|Kings of Leon|2008
Sex on Fire|Kings of Leon|2008
Last Nite|The Strokes~Strokes|2001
Reptilia|The Strokes~Strokes|2004
Fell in Love with a Girl|The White Stripes~White Stripes|2002
Float On|Modest Mouse|2004
Dani California|Red Hot Chili Peppers|2006
Can't Stop|Red Hot Chili Peppers|2002
By the Way|Red Hot Chili Peppers|2002
Snow (Hey Oh)~Snow|Red Hot Chili Peppers|2006
The Middle|Jimmy Eat World|2001
All the Small Things|Blink-182|1999
I Miss You|Blink-182|2003
In Too Deep|Sum 41|2001
Fat Lip|Sum 41|2001
Welcome to the Black Parade|My Chemical Romance|2006
Helena|My Chemical Romance|2004
Misery Business|Paramore|2007
Decode|Paramore|2008
Crawling|Linkin Park|2000
Faint|Linkin Park|2003
What I've Done|Linkin Park|2007
My Immortal|Evanescence|2003
Wake Me Up When September Ends|Green Day|2005
Holiday|Green Day|2005
Uprising|Muse|2009
Supermassive Black Hole|Muse|2006
Starlight|Muse|2006
Time to Pretend|MGMT|2007
Kids|MGMT|2007
Electric Feel|MGMT|2008
Back to Black|Amy Winehouse|2006
You Know I'm No Good|Amy Winehouse|2006
Tears Dry on Their Own|Amy Winehouse|2007
The Way I Are|Timbaland ft. Keri Hilson|2007
Give It to Me|Timbaland ft. Nelly Furtado, Justin Timberlake|2007
Chasing Pavements|Adele|2008
Hometown Glory|Adele|2007
Foundations|Kate Nash|2007
Smile|Lily Allen|2006
Fuck You|Lily Allen|2009
Pjanoo|Eric Prydz|2008
Proper Education|Eric Prydz|2007
Put Your Hands Up for Detroit|Fedde Le Grand|2006
The Bad Touch|Bloodhound Gang|1999
Kernkraft 400|Zombie Nation|1999
Music Sounds Better with You|Stardust|1998
Love Story|Taylor Swift|2008
You Belong with Me|Taylor Swift|2008
Party in the U.S.A.~Party in the USA|Miley Cyrus|2009
The Climb|Miley Cyrus|2009
` },
    { k: 'i10', nom: 'Tubes 2010-2020', e: '🔥', l: `
Rolling in the Deep|Adele|2010
Someone Like You|Adele|2011
Hello|Adele|2015
Uptown Funk|Mark Ronson ft. Bruno Mars|2014
Happy|Pharrell Williams~Pharrell|2013
Get Lucky|Daft Punk ft. Pharrell Williams, Nile Rodgers|2013
Shape of You|Ed Sheeran~Sheeran|2017
Perfect|Ed Sheeran~Sheeran|2017
Blinding Lights|The Weeknd~Weeknd|2019
Despacito|Luis Fonsi ft. Daddy Yankee|2017
Shake It Off|Taylor Swift~Taylor|2014
Bad Guy|Billie Eilish~Billie|2019
Levitating|Dua Lipa|2020
Don't Start Now|Dua Lipa|2019
Wake Me Up|Avicii ft. Aloe Blacc|2013
Levels|Avicii|2011
Titanium|David Guetta ft. Sia|2011
Chandelier|Sia|2014
Royals|Lorde|2013
Call Me Maybe|Carly Rae Jepsen|2011
Gangnam Style|PSY|2012
Thinking Out Loud|Ed Sheeran~Sheeran|2014
Counting Stars|OneRepublic~One Republic|2013
Radioactive|Imagine Dragons|2012
Believer|Imagine Dragons|2017
Old Town Road|Lil Nas X|2019
Dance Monkey|Tones and I|2019
Lean On|Major Lazer ft. DJ Snake, MØ|2015
Sorry|Justin Bieber~Bieber|2015
Moves like Jagger|Maroon 5 ft. Christina Aguilera|2011
Somebody That I Used to Know|Gotye ft. Kimbra|2011
Stay with Me|Sam Smith|2014
As It Was|Harry Styles|2022
Flowers|Miley Cyrus|2023
Wrecking Ball|Miley Cyrus|2013
Roar|Katy Perry|2013
Firework|Katy Perry|2010
Diamonds|Rihanna|2012
Cheap Thrills|Sia ft. Sean Paul|2016
Señorita~Senorita|Shawn Mendes ft. Camila Cabello|2019
Someone You Loved|Lewis Capaldi|2018
Shallow|Lady Gaga ft. Bradley Cooper|2018
Rather Be|Clean Bandit ft. Jess Glynne|2014
Rockabye|Clean Bandit ft. Sean Paul, Anne-Marie|2016
Shut Up and Dance|Walk the Moon|2014
Can't Hold Us|Macklemore & Ryan Lewis~Macklemore ft. Ray Dalton|2012
Thrift Shop|Macklemore & Ryan Lewis~Macklemore ft. Wanz|2012
Blurred Lines|Robin Thicke ft. T.I., Pharrell Williams|2013
Party Rock Anthem|LMFAO ft. Lauren Bennett, GoonRock|2011
Sexy and I Know It|LMFAO|2011
Timber|Pitbull ft. Kesha|2013
Give Me Everything|Pitbull ft. Ne-Yo, Afrojack, Nayer|2011
Tik Tok|Kesha|2009
Grenade|Bruno Mars|2010
Just the Way You Are|Bruno Mars|2010
Locked Out of Heaven|Bruno Mars|2012
24K Magic|Bruno Mars|2016
Treasure|Bruno Mars|2013
Die With a Smile|Lady Gaga ft. Bruno Mars|2024
Love Yourself|Justin Bieber~Bieber|2015
Baby|Justin Bieber~Bieber ft. Ludacris|2010
What Do You Mean?~What Do You Mean|Justin Bieber~Bieber|2015
Stay|The Kid Laroi ft. Justin Bieber|2021
Bad Blood|Taylor Swift~Taylor|2014
Blank Space|Taylor Swift~Taylor|2014
Anti-Hero|Taylor Swift~Taylor|2022
Cruel Summer|Taylor Swift~Taylor|2019
Watermelon Sugar|Harry Styles|2019
New Rules|Dua Lipa|2017
Physical|Dua Lipa|2020
Houdini|Dua Lipa|2023
Save Your Tears|The Weeknd~Weeknd|2020
Starboy|The Weeknd~Weeknd|2016
Can't Feel My Face|The Weeknd~Weeknd|2015
Drivers License|Olivia Rodrigo|2021
Good 4 U|Olivia Rodrigo|2021
Lose Control|Teddy Swims|2023
Espresso|Sabrina Carpenter|2024
Birds of a Feather|Billie Eilish~Billie|2024
Ocean Eyes|Billie Eilish~Billie|2016
Thunder|Imagine Dragons|2017
Demons|Imagine Dragons|2012
Pompeii|Bastille|2013
Riptide|Vance Joy|2013
Let Her Go|Passenger|2012
Hey Brother|Avicii|2013
Summer|Calvin Harris|2014
This Is What You Came For|Calvin Harris ft. Rihanna|2016
One Kiss|Calvin Harris ft. Dua Lipa|2018
Faded|Alan Walker|2015
Prayer in C|Lilly Wood and the Prick~Robin Schulz|2014
Waves|Mr. Probz~Robin Schulz|2014
Lush Life|Zara Larsson|2015
Hall of Fame|The Script~Script|2012
Turn Down for What|DJ Snake ft. Lil Jon|2013
Taki Taki|DJ Snake ft. Selena Gomez, Ozuna, Cardi B|2018
Sweet but Psycho|Ava Max|2018
Kings & Queens~Kings and Queens|Ava Max|2020
Mr. Saxobeat~Mr Saxobeat|Alexandra Stan|2010
I Follow Rivers|Lykke Li|2011
Bad Habits|Ed Sheeran~Sheeran|2021
Shivers|Ed Sheeran~Sheeran|2021
Photograph|Ed Sheeran~Sheeran|2014
Castle on the Hill|Ed Sheeran~Sheeran|2017
Galway Girl|Ed Sheeran~Sheeran|2017
Sing|Ed Sheeran~Sheeran|2014
The A Team|Ed Sheeran~Sheeran|2011
Love Me Like You Do|Ellie Goulding|2015
Burn|Ellie Goulding|2013
Lights|Ellie Goulding|2011
Drunk in Love|Beyoncé~Beyonce ft. Jay-Z|2013
Formation|Beyoncé~Beyonce|2016
Love on Top|Beyoncé~Beyonce|2011
Run the World (Girls)~Run the World|Beyoncé~Beyonce|2011
We Found Love|Rihanna ft. Calvin Harris|2011
Only Girl (In the World)~Only Girl|Rihanna|2010
Work|Rihanna ft. Drake|2016
One Dance|Drake ft. Wizkid, Kyla|2016
Hotline Bling|Drake|2015
God's Plan|Drake|2018
In My Feelings|Drake|2018
Sicko Mode|Travis Scott|2018
Goosebumps|Travis Scott|2016
HUMBLE.~Humble|Kendrick Lamar|2017
Not Like Us|Kendrick Lamar|2024
Sunflower|Post Malone ft. Swae Lee|2018
Circles|Post Malone|2019
Rockstar|Post Malone ft. 21 Savage|2017
Congratulations|Post Malone ft. Quavo|2016
Without Me|Halsey|2018
Closer|The Chainsmokers~Chainsmokers ft. Halsey|2016
Something Just Like This|The Chainsmokers ft. Coldplay|2017
Don't Let Me Down|The Chainsmokers~Chainsmokers ft. Daya|2016
Paris|The Chainsmokers~Chainsmokers|2017
Hymn for the Weekend|Coldplay|2016
A Sky Full of Stars|Coldplay|2014
Paradise|Coldplay|2011
Adventure of a Lifetime|Coldplay|2015
My Universe|Coldplay ft. BTS|2021
Dynamite|BTS|2020
Butter|BTS|2021
How You Like That|Blackpink|2020
Kill This Love|Blackpink|2019
APT.|Rosé ft. Bruno Mars|2024
Attention|Charlie Puth|2017
See You Again|Wiz Khalifa ft. Charlie Puth|2015
We Don't Talk Anymore|Charlie Puth ft. Selena Gomez|2016
Lose You to Love Me|Selena Gomez|2019
Havana|Camila Cabello ft. Young Thug|2017
Never Be the Same|Camila Cabello|2018
Work from Home|Fifth Harmony ft. Ty Dolla $ign|2016
Worth It|Fifth Harmony ft. Kid Ink|2015
Bang Bang|Jessie J ft. Ariana Grande, Nicki Minaj|2014
Price Tag|Jessie J ft. B.o.B|2011
7 Rings|Ariana Grande|2019
Thank U, Next~Thank U Next|Ariana Grande|2018
Problem|Ariana Grande ft. Iggy Azalea|2014
Side to Side|Ariana Grande ft. Nicki Minaj|2016
Positions|Ariana Grande|2020
Super Bass|Nicki Minaj|2011
Starships|Nicki Minaj|2012
Anaconda|Nicki Minaj|2014
All About That Bass|Meghan Trainor|2014
Dark Horse|Katy Perry|2013
Teenage Dream|Katy Perry|2010
Last Friday Night (T.G.I.F.)~Last Friday Night|Katy Perry|2011
California Gurls|Katy Perry|2010
Hey, Soul Sister~Hey Soul Sister|Train|2010
Pumped Up Kicks|Foster the People|2010
Feel It Still|Portugal. The Man~Portugal the Man|2017
Take Me to Church|Hozier|2013
Ho Hey|The Lumineers~Lumineers|2012
Little Talks|Of Monsters and Men|2011
Budapest|George Ezra|2014
Shotgun|George Ezra|2018
Do I Wanna Know?|Arctic Monkeys|2013
R U Mine?|Arctic Monkeys|2012
Heathens|Twenty One Pilots|2016
Stressed Out|Twenty One Pilots|2015
Ride|Twenty One Pilots|2015
High Hopes|Panic! at the Disco|2018
Centuries|Fall Out Boy|2014
Uma Thurman|Fall Out Boy|2015
Natural|Imagine Dragons|2018
Enemy|Imagine Dragons|2021
Bones|Imagine Dragons|2022
Beggin'|Måneskin~Maneskin|2021
I Wanna Be Your Slave|Måneskin~Maneskin|2021
Unholy|Sam Smith~Kim Petras|2022
Too Good at Goodbyes|Sam Smith|2017
I'm Not the Only One|Sam Smith|2014
Latch|Disclosure ft. Sam Smith|2012
Lovers on the Sun|David Guetta ft. Sam Martin|2014
Hey Mama|David Guetta ft. Nicki Minaj, Bebe Rexha, Afrojack|2015
Play Hard|David Guetta ft. Ne-Yo, Akon|2013
I'm Good (Blue)~I'm Good|David Guetta ft. Bebe Rexha|2022
Memories|Maroon 5|2019
Girls Like You|Maroon 5 ft. Cardi B|2018
Sugar|Maroon 5|2015
Payphone|Maroon 5 ft. Wiz Khalifa|2012
Animals|Martin Garrix|2013
Scared to Be Lonely|Martin Garrix ft. Dua Lipa|2017
In the Name of Love|Martin Garrix ft. Bebe Rexha|2016
Stay the Night|Zedd ft. Hayley Williams|2013
Clarity|Zedd ft. Foxes|2012
Wolves|Selena Gomez ft. Marshmello|2017
Happier|Marshmello ft. Bastille|2018
Alone|Marshmello|2016
Calm Down|Rema~Selena Gomez|2022
Tití me preguntó|Bad Bunny|2022
Dákiti|Bad Bunny|2020
La Bicicleta|Carlos Vives ft. Shakira|2016
Bzrp Music Sessions, Vol. 53~Shakira Bzrp|Shakira ft. Bizarrap|2023
Vampire|Olivia Rodrigo|2023
Greedy|Tate McRae|2023
Paint the Town Red|Doja Cat|2023
Say So|Doja Cat|2019
Kiss Me More|Doja Cat ft. SZA|2021
Kill Bill|SZA|2022
Snooze|SZA|2022
Cold Heart|Elton John ft. Dua Lipa|2021
Heat Waves|Glass Animals|2020
Dance the Night|Dua Lipa|2023
Too Sweet|Hozier|2024
A Bar Song (Tipsy)~A Bar Song|Shaboozey|2024
Beautiful Things|Benson Boone|2024
Please Please Please|Sabrina Carpenter|2024
Good Luck, Babe!~Good Luck Babe|Chappell Roan|2024
` },
    { k: 'dis', nom: 'Dessins animés et films', e: '🎬', l: `
Libérée, délivrée~Let It Go|La Reine des neiges~Frozen|2013
Hakuna Matata|Le Roi lion~Roi lion|1994
L'Histoire de la vie~Circle of Life|Le Roi lion~Roi lion|1994
Je voudrais déjà être roi|Le Roi lion~Roi lion|1994
Sous l'océan~Under the Sea|La Petite Sirène~Petite Sirène|1989
Ce rêve bleu~A Whole New World|Aladdin|1992
Il en faut peu pour être heureux~Bare Necessities|Le Livre de la jungle~Livre de la jungle|1967
Tout le monde veut devenir un cat~Everybody Wants to Be a Cat|Les Aristochats~Aristochats|1970
Bibbidi-Bobbidi-Boo|Cendrillon|1950
Un jour mon prince viendra|Blanche-Neige|1937
Ne parlons pas de Bruno~We Don't Talk About Bruno|Encanto|2021
Où est la vraie vie ?~I See the Light|Raiponce~Tangled|2010
Comme un homme~I'll Make a Man Out of You|Mulan|1998
Prince Ali|Aladdin|1992
Je suis ton ami~You've Got a Friend in Me|Toy Story|1995
My Heart Will Go On|Titanic~Céline Dion|1997
Eye of the Tiger|Rocky~Survivor|1982
Stayin' Alive|La Fièvre du samedi soir~Bee Gees|1977
You're the One That I Want|Grease~John Travolta|1978
(I've Had) The Time of My Life~The Time of My Life|Dirty Dancing|1987
Ghostbusters|SOS Fantômes~Ghostbusters|1984
I Will Always Love You|Bodyguard~Whitney Houston|1992
Skyfall|James Bond~Adele|2012
Shallow|A Star Is Born~Lady Gaga ft. Bradley Cooper|2018
This Is Me|The Greatest Showman~Greatest Showman|2017
City of Stars|La La Land|2016
Happy|Moi, moche et méchant~Despicable Me~Pharrell|2013
Can't Stop the Feeling!~Can't Stop the Feeling|Les Trolls~Trolls~Justin Timberlake|2016
Le Bleu Lumière~How Far I'll Go|Vaiana~Moana|2016
Supercalifragilisticexpialidocious|Mary Poppins|1964
Partir là-bas~Part of Your World|La Petite Sirène~Petite Sirène|1989
Le Temps des cathédrales|Notre-Dame de Paris|1998
Mamma Mia|Mamma Mia!~ABBA|2008
Le Tourbillon de la vie|Jules et Jim~Jeanne Moreau|1962
Ne m'oublie pas~Remember Me|Coco|2017
L'Air du vent~Colors of the Wind|Pocahontas|1995
Belle|La Belle et la Bête~Belle et la Bête|1991
Histoire éternelle~Tale as Old as Time|La Belle et la Bête~Belle et la Bête|1991
C'est la fête~Be Our Guest|La Belle et la Bête~Belle et la Bête|1991
Embrasse-la~Kiss the Girl|La Petite Sirène~Petite Sirène|1989
Pauvres âmes en perdition~Poor Unfortunate Souls|La Petite Sirène~Petite Sirène|1989
Un poco loco|Coco|2017
Hé ho~Heigh-Ho|Blanche-Neige|1937
Siffler en travaillant~Whistle While You Work|Blanche-Neige|1937
Quand on prie la bonne étoile~When You Wish Upon a Star|Pinocchio|1940
Être un homme comme vous~I Wan'na Be Like You|Le Livre de la jungle~Livre de la jungle|1967
Aie confiance~Trust in Me|Le Livre de la jungle~Livre de la jungle|1967
Je n'en dirai rien~I Won't Say|Hercule|1997
De zéro en héros~Zero to Hero|Hercule|1997
Réflexion~Reflection|Mulan|1998
Dans un autre monde~Into the Unknown|La Reine des neiges 2~Frozen 2|2019
Je voudrais un bonhomme de neige~Do You Want to Build a Snowman|La Reine des neiges~Frozen|2013
L'amour brille sous les étoiles~Can You Feel the Love Tonight|Le Roi lion~Roi lion|1994
Soyez prêtes~Be Prepared|Le Roi lion~Roi lion|1994
J'en ai rêvé~Once Upon a Dream|La Belle au bois dormant|1959
Bella Notte|La Belle et le Clochard|1955
Lose Yourself|8 Mile~Eminem|2002
Over the Rainbow|Le Magicien d'Oz~Judy Garland|1939
Singin' in the Rain~Chantons sous la pluie|Chantons sous la pluie|1952
Mrs. Robinson|Le Lauréat~Simon & Garfunkel|1968
Oh, Pretty Woman~Oh Pretty Woman|Pretty Woman~Roy Orbison|1964
Unchained Melody|Ghost~Righteous Brothers|1965
Don't You (Forget About Me)|The Breakfast Club~Simple Minds|1985
Danger Zone|Top Gun~Kenny Loggins|1986
Take My Breath Away|Top Gun~Berlin|1986
Gonna Fly Now|Rocky~Bill Conti|1976
What a Feeling|Flashdance~Irene Cara|1983
Footloose|Footloose~Kenny Loggins|1984
Summer Nights|Grease~John Travolta|1978
Greased Lightnin'|Grease~John Travolta|1978
Writing's on the Wall|James Bond~Sam Smith|2015
Goldfinger|James Bond~Shirley Bassey|1964
I Don't Want to Miss a Thing|Armageddon~Aerosmith|1998
Everything I Do|Robin des Bois~Bryan Adams|1991
Run to You|Bodyguard~Whitney Houston|1992
Parler~Speechless|Aladdin~Hiba Tawaji|2019
What Was I Made For?|Barbie~Billie Eilish|2023
I'm Just Ken|Barbie~Ryan Gosling|2023
Married Life|Là-haut~Up|2009
Au bout du rêve~Almost There|La Princesse et la Grenouille|2009
Le Lion est mort ce soir~The Lion Sleeps Tonight|Le Roi lion~Timon et Pumbaa|1994
Montre-toi~Show Yourself|La Reine des neiges 2~Frozen 2|2019
Life Is a Highway|Cars~Rascal Flatts|2006
Real Gone|Cars~Sheryl Crow|2006
Un morceau de sucre~A Spoonful of Sugar|Mary Poppins|1964
Chim Chim Cher-ee~Chem cheminée|Mary Poppins|1964
Try Everything|Zootopie~Shakira|2016
I Like to Move It|Madagascar~Reel 2 Real|2005
All Star|Shrek~Smash Mouth|2001
I'm a Believer|Shrek~Smash Mouth|2001
Hallelujah|Shrek~Rufus Wainwright|2001
Holding Out for a Hero|Shrek 2~Jennifer Saunders|2004
Accidentally in Love|Shrek 2~Counting Crows|2004
Kung Fu Fighting|Kung Fu Panda~Cee Lo Green|2008
Real in Rio|Rio|2011
Hot Wings|Rio|2011
Tout est super génial~Everything Is Awesome|La Grande Aventure Lego~Lego Movie|2014
La Boum~Reality|La Boum~Richard Sanderson|1980
La Chanson d'Hélène|Les Choses de la vie~Romy Schneider|1970
Il était une fois dans l'Ouest~Once Upon a Time in the West|Il était une fois dans l'Ouest~Ennio Morricone|1968
Le Bon, la Brute et le Truand~The Good the Bad and the Ugly|Le Bon, la Brute et le Truand~Ennio Morricone|1966
Le Professionnel~Chi Mai|Le Professionnel~Ennio Morricone|1981
Star Wars (Main Theme)~Star Wars|Star Wars~John Williams|1977
La Marche impériale~Imperial March|Star Wars~John Williams|1980
Jurassic Park|Jurassic Park~John Williams|1993
Indiana Jones~Raiders March|Indiana Jones~John Williams|1981
Les Dents de la mer~Jaws|Les Dents de la mer~John Williams|1975
Harry Potter~Hedwig's Theme|Harry Potter~John Williams|2001
Retour vers le futur~Back to the Future|Retour vers le futur~Alan Silvestri|1985
The Power of Love|Retour vers le futur~Huey Lewis|1985
He's a Pirate|Pirates des Caraïbes|2003
Mission impossible|Mission impossible~Lalo Schifrin|1966
James Bond Theme|James Bond~Monty Norman|1962
Pink Panther~La Panthère rose|La Panthère rose~Henry Mancini|1963
Moon River|Diamants sur canapé~Audrey Hepburn|1961
Stand by Me|Stand by Me~Ben E. King|1986
Gangsta's Paradise|Esprits rebelles~Coolio ft. L.V.|1995
Glory|Selma~John Legend|2014
See You Again|Fast and Furious 7~Wiz Khalifa ft. Charlie Puth|2015
Naatu Naatu|RRR|2022
Les Mystérieuses Cités d'or|Les Mystérieuses Cités d'or|1983
Goldorak|Goldorak|1978
Capitaine Flam|Capitaine Flam|1981
Albator|Albator|1980
Dragon Ball|Dragon Ball|1988
Dragon Ball Z~Kamehameha|Dragon Ball Z|1990
Les Chevaliers du Zodiaque|Les Chevaliers du Zodiaque|1988
Olive et Tom|Olive et Tom|1988
Candy|Candy|1978
Ulysse 31|Ulysse 31|1981
Il était une fois... la Vie~Il était une fois la vie|Il était une fois la vie|1987
Inspecteur Gadget|Inspecteur Gadget|1983
Pokémon~Attrapez-les tous|Pokémon|1999
Totally Spies|Totally Spies|2001
Bob l'éponge|Bob l'éponge~SpongeBob|1999
Les Simpson|Les Simpson~Simpsons|1989
Una mattina|Intouchables~Ludovico Einaudi|2004
` },
    { k: 'ete', nom: 'Tubes de l’été', e: '🏖️', l: `
Lambada|Kaoma|1989
La Macarena~Macarena|Los del Río~Los del Rio|1995
Ai se eu te pego~Ai se eu te pego!|Michel Teló~Michel Telo|2011
Dragostea din tei|O-Zone~Ozone|2003
Ketchup Song (Aserejé)~Aserejé~Asereje|Las Ketchup|2002
Mambo No. 5~Mambo Number 5|Lou Bega|1999
La Bomba|King Africa|2000
Tic Tic Tac|Carrapicho|1996
Coco Jamboo|Mr. President|1996
Saturday Night|Whigfield|1994
Le Coup du lapin|Patrick Sébastien~Sébastien|2014
Les Sardines|Patrick Sébastien~Sébastien|2003
Tourner les serviettes|Patrick Sébastien~Sébastien|2001
La Danse des canards|J.J. Lionel~JJ Lionel|1980
Le Ragga des Pingouins~Ragga des pingouins|Patrick Sébastien~Sébastien|2005
Gasolina|Daddy Yankee|2004
Bailando|Enrique Iglesias~Iglesias ft. Descemer Bueno, Gente de Zona|2014
Danza Kuduro|Don Omar ft. Lucenzo|2010
Waka Waka (This Time for Africa)~Waka Waka|Shakira ft. Freshlyground|2010
La Bamba|Ritchie Valens~Los Lobos|1958
Désenchantée|Kate Ryan|2002
Daddy DJ|Daddy DJ|2000
Yaka Dansé~Yaka danser|Raft|1987
Il jouait du piano debout|France Gall|1980
La Chenille|La Bande à Basile~Bande à Basile|1979
Despacito|Luis Fonsi ft. Daddy Yankee|2017
Pump It|The Black Eyed Peas~Black Eyed Peas|2005
Calabria 2007~Calabria|Enur ft. Natasja|2007
Zumba|Don Omar|2011
Alane|Wes|1997
Mi Gente|J Balvin~Balvin ft. Willy William|2017
Shalala Lala~Shalala lala|Vengaboys|2000
We're Going to Ibiza~We're Going to Ibiza!|Vengaboys|1999
I Like to Move It|Reel 2 Real|1993
Freed from Desire|Gala|1996
Zouk la sé sèl médikaman nou ni~Zouk la se sel medikaman nou ni|Kassav'~Kassav|1984
Sur un air latino|Lorie|2003
Corazón espinado|Santana ft. Maná|1999
Maria Maria|Santana ft. The Product G&B|1999
Smooth|Santana ft. Rob Thomas|1999
Bamboléo|Gipsy Kings|1987
Djobi Djoba|Gipsy Kings|1987
Volare|Gipsy Kings|1989
Chihuahua|DJ BoBo|2002
Pata Pata|Miriam Makeba|1967
Bella ciao|Naestro~Maître Gims|2018
Échame la culpa~Echame la culpa|Luis Fonsi ft. Demi Lovato|2017
Limbo|Daddy Yankee|2012
Dura|Daddy Yankee|2018
Con calma|Daddy Yankee ft. Snow|2019
Bailar|Deorro ft. Elvis Crespo|2016
Suavemente|Elvis Crespo|1998
La Copa de la vida~Cup of Life|Ricky Martin|1998
María|Ricky Martin|1995
Obsesión|Aventura|2002
La Tortura|Shakira ft. Alejandro Sanz|2005
Chantaje|Shakira ft. Maluma|2016
Loca|Shakira|2010
Le Sens de la vie|Tal|2012
Sea, Sex and Sun|Serge Gainsbourg~Gainsbourg|1978
Mi Mi Mi|Serebro|2013
Sun of Jamaica|Goombay Dance Band|1980
Living la Vida Loca|Ricky Martin|1999
Moliendo café|Mina|1961
Dónde estás corazón~Donde estas corazon|Shakira|1995
Bailamos|Enrique Iglesias~Iglesias|1999
Duele el corazón|Enrique Iglesias~Iglesias ft. Wisin|2016
Súbeme la radio|Enrique Iglesias~Iglesias ft. Descemer Bueno, Zion & Lennox|2017
Hero|Enrique Iglesias~Iglesias|2001
Escape|Enrique Iglesias~Iglesias|2001
Taboo|Don Omar|2011
Dale Don Dale|Don Omar|2004
Pobre diabla|Don Omar|2003
Rompe|Daddy Yankee|2005
Lo que pasó, pasó|Daddy Yankee|2004
Felices los 4|Maluma|2017
Hawái~Hawai|Maluma|2020
Corazón|Maluma|2017
Sobredosis|Romeo Santos|2018
Propuesta indecente|Romeo Santos|2013
Ginza|J Balvin|2015
Ay vamos|J Balvin|2014
X|Nicky Jam ft. J Balvin|2018
El perdón|Nicky Jam ft. Enrique Iglesias|2015
Hasta el amanecer|Nicky Jam|2016
Travesuras|Nicky Jam|2014
Clandestina|Emma Peters~JVLIAN|2020
Dynamite|Taio Cruz|2010
Stereo Love|Edward Maya~Vika Jigulina|2009
This Is My Life|Edward Maya|2010
Infinity 2008|Guru Josh Project|2008
Barbra Streisand|Duck Sauce|2010
Papi chulo|Lorna|2003
Ella me levantó|Daddy Yankee|2007
La camisa negra|Juanes|2004
Me enamora|Juanes|2007
Rayando el sol|Maná|1990
Bésame mucho|Consuelo Velázquez~Luis Miguel|1940
Guantanamera|Joseíto Fernández~Celia Cruz|1966
La vida es un carnaval|Celia Cruz|1998
Quimbara|Celia Cruz|1974
Chan Chan|Buena Vista Social Club|1997
El cuarto de Tula|Buena Vista Social Club|1997
Oye cómo va|Santana|1970
Samba de Janeiro|Bellini|1997
Mas que nada|Sérgio Mendes|1966
Garota de Ipanema~The Girl from Ipanema|Astrud Gilberto~Stan Getz|1964
Aquarela do Brasil~Brazil|Ary Barroso|1939
Tico-Tico no fubá~Tico tico|Zequinha de Abreu|1917
Cuba|Gibson Brothers|1979
Que sera mi vida|Gibson Brothers|1979
Mariana|Gibson Brothers|1980
Sous le soleil de Bodega|Les Négresses Vertes|1988
Kole Sere|Philippe Lavil~Jocelyne Béroard|1986
Mwen malad aw|Kassav'~Kassav|1987
Bella|Wolfine~Maluma|2019
Sweet Lullaby|Deep Forest|1992
La Isla Bonita|Alizée|2007
Vamos a la playa|Righeira|1983
Yeke yeke|Mory Kanté|1987
Caramelldansen|Caramella Girls|2001
Jerusalema|Master KG ft. Nomcebo|2019
Hey Baby|DJ Ötzi|2000
Le Lion est mort ce soir|Pow woW|1992
Le Petit Bonhomme en mousse|Patrick Sébastien~Sébastien|2003
Viens boire un p'tit coup à la maison|Licence IV|1987
Rock the Boat|The Hues Corporation|1974
Tunak Tunak Tun|Daler Mehndi|1998
Tusa|Karol G ft. Nicki Minaj|2019
Bum Bum Tam Tam|MC Fioti|2017
La Gozadera|Gente de Zona ft. Marc Anthony|2015
Ritmo|The Black Eyed Peas ft. J Balvin|2019
Sofia|Alvaro Soler|2016
El Mismo Sol|Alvaro Soler|2015
Calma|Pedro Capó ft. Farruko|2018
` },
    // « artiste » = le jeu (titre du morceau en anglais le plus souvent, variantes après ~)
    { k: 'jeu', nom: 'Jeux vidéo (OST)', e: '🎮', l: `
Ground Theme~Overworld Theme~Thème principal|Super Mario Bros.|1985
Underground Theme|Super Mario Bros.~Mario|1985
Castle Theme|Super Mario Bros. 3~Mario|1988
Super Mario World Overworld~Athletic Theme|Super Mario World~Mario|1990
Dire, Dire Docks|Super Mario 64~Mario 64|1996
Bob-omb Battlefield|Super Mario 64~Mario 64|1996
Jump Up, Super Star!|Super Mario Odyssey~Mario Odyssey|2017
Rainbow Road|Mario Kart~Mario Kart 64|1996
Mario Kart 8 Main Theme|Mario Kart 8~Mario Kart|2014
Gusty Garden Galaxy|Super Mario Galaxy~Mario Galaxy|2007
Dr. Mario Fever|Dr. Mario|1990
Zelda Main Theme~Overworld|The Legend of Zelda~Zelda|1986
Hyrule Field|The Legend of Zelda: Ocarina of Time~Ocarina of Time~Zelda|1998
Gerudo Valley|The Legend of Zelda: Ocarina of Time~Ocarina of Time~Zelda|1998
Song of Storms|The Legend of Zelda: Ocarina of Time~Ocarina of Time~Zelda|1998
Saria's Song~Lost Woods|The Legend of Zelda: Ocarina of Time~Ocarina of Time~Zelda|1998
Zelda's Lullaby|The Legend of Zelda~Zelda|1991
Dragon Roost Island|The Legend of Zelda: The Wind Waker~Wind Waker~Zelda|2002
Breath of the Wild Main Theme|The Legend of Zelda: Breath of the Wild~Breath of the Wild~Zelda|2017
Ballad of the Goddess|The Legend of Zelda: Skyward Sword~Skyward Sword~Zelda|2011
Green Hill Zone|Sonic the Hedgehog~Sonic|1991
Chemical Plant Zone|Sonic the Hedgehog 2~Sonic|1992
Live and Learn|Sonic Adventure 2~Sonic|2001
Escape from the City|Sonic Adventure 2~Sonic|2001
His World|Sonic the Hedgehog (2006)~Sonic|2006
Korobeiniki~Type A|Tetris|1989
Pokémon Theme~Opening|Pokémon Rouge et Bleu~Pokémon|1996
Route 1|Pokémon Rouge et Bleu~Pokémon|1996
Pallet Town~Bourg Palette|Pokémon Rouge et Bleu~Pokémon|1996
Wild Pokémon Battle~Combat Pokémon sauvage|Pokémon Rouge et Bleu~Pokémon|1996
Pokémon Center~Centre Pokémon|Pokémon Rouge et Bleu~Pokémon|1996
Lavender Town~Lavanville|Pokémon Rouge et Bleu~Pokémon|1996
Champion Battle~Combat contre le Maître|Pokémon Rouge et Bleu~Pokémon|1996
Prelude|Final Fantasy|1987
Prologue~Main Theme|Final Fantasy~Final Fantasy|1987
Victory Fanfare|Final Fantasy~Final Fantasy|1987
Chocobo Theme|Final Fantasy~Final Fantasy|1988
One-Winged Angel|Final Fantasy VII~Final Fantasy|1997
Aerith's Theme|Final Fantasy VII~Final Fantasy|1997
Those Who Fight~Let the Battles Begin|Final Fantasy VII~Final Fantasy|1997
Eyes on Me|Final Fantasy VIII~Final Fantasy|1999
To Zanarkand|Final Fantasy X~Final Fantasy|2001
Terra's Theme|Final Fantasy VI~Final Fantasy|1994
Dancing Mad|Final Fantasy VI~Final Fantasy|1994
Simple and Clean|Kingdom Hearts~Utada Hikaru|2002
Dearly Beloved|Kingdom Hearts|2002
Corridors of Time|Chrono Trigger|1995
To Far Away Times|Chrono Trigger|1995
Frog's Theme|Chrono Trigger|1995
Megalovania|Undertale|2015
Hopes and Dreams|Undertale|2015
Fallen Down|Undertale|2015
Sweden|Minecraft|2011
Wet Hands|Minecraft|2011
Subwoofer Lullaby|Minecraft|2011
Still Alive|Portal|2007
Want You Gone|Portal 2|2011
Halo Theme~Mjolnir Mix|Halo|2001
Dragonborn|The Elder Scrolls V: Skyrim~Skyrim|2011
Far Horizons|The Elder Scrolls V: Skyrim~Skyrim|2011
Secunda|The Elder Scrolls V: Skyrim~Skyrim|2011
Baba Yetu|Civilization IV~Civilization|2005
Ezio's Family|Assassin's Creed II~Assassin's Creed|2009
Leave the Night|Assassin's Creed IV: Black Flag~Assassin's Creed|2013
The Witcher 3 Main Theme~Geralt of Rivia|The Witcher 3: Wild Hunt~The Witcher|2015
The Wolven Storm|The Witcher 3: Wild Hunt~The Witcher|2015
Silver for Monsters|The Witcher 3: Wild Hunt~The Witcher|2015
The Last of Us Main Theme|The Last of Us|2013
Allowed to Be Happy|The Last of Us Part II~The Last of Us|2020
Red Dead Redemption Main Theme|Red Dead Redemption|2010
Far Away|Red Dead Redemption~José González|2010
That's the Way It Is|Red Dead Redemption 2~Red Dead|2018
Unshaken|Red Dead Redemption 2~Red Dead|2018
Welcome to Los Santos|Grand Theft Auto V~GTA V~GTA|2013
GTA San Andreas Theme~Main Theme|Grand Theft Auto: San Andreas~GTA San Andreas~GTA|2004
GTA IV Theme~Soviet Connection|Grand Theft Auto IV~GTA IV~GTA|2008
Doom E1M1~At Doom's Gate|Doom|1993
Rip & Tear|Doom (2016)~Doom|2016
BFG Division|Doom (2016)~Doom|2016
The Only Thing They Fear Is You|Doom Eternal~Doom|2020
Mass Effect Theme|Mass Effect|2007
An End, Once and For All|Mass Effect 3~Mass Effect|2012
Snake Eater|Metal Gear Solid 3: Snake Eater~Metal Gear Solid|2004
Metal Gear Solid Main Theme|Metal Gear Solid|1998
Theme of Laura|Silent Hill 2~Silent Hill|2001
Promise|Silent Hill 2~Silent Hill|2001
Gwyn, Lord of Cinder|Dark Souls|2011
Firelink Shrine|Dark Souls|2011
Elden Ring Main Theme|Elden Ring|2022
Malenia, Blade of Miquella|Elden Ring|2022
Great Fairy Fountain|The Legend of Zelda: Ocarina of Time~Ocarina of Time~Zelda|1998
Mute City|F-Zero|1990
Big Blue|F-Zero|1990
DK Island Swing|Donkey Kong Country~Donkey Kong|1994
Aquatic Ambiance|Donkey Kong Country~Donkey Kong|1994
Stickerbush Symphony|Donkey Kong Country 2~Donkey Kong|1995
Green Greens|Kirby's Dream Land~Kirby|1992
Gourmet Race|Kirby Super Star~Kirby|1996
Lifelight|Super Smash Bros. Ultimate~Smash Bros|2018
Super Smash Bros. Brawl Main Theme|Super Smash Bros. Brawl~Smash Bros|2008
Metroid Main Theme~Brinstar|Metroid|1986
Vampire Killer|Castlevania|1986
Bloody Tears|Castlevania II~Castlevania|1987
Dracula's Castle|Castlevania: Symphony of the Night~Castlevania|1997
Dr. Wily Stage 1|Mega Man 2~Mega Man|1988
Guile's Theme|Street Fighter II~Street Fighter|1991
Ken's Theme|Street Fighter II~Street Fighter|1991
Ryu's Theme|Street Fighter II~Street Fighter|1991
Mortal Kombat~Techno Syndrome|Mortal Kombat|1993
Pac-Man Theme~Intermission|Pac-Man|1980
Space Invaders|Space Invaders|1978
Animal Crossing Main Theme~5 PM|Animal Crossing|2001
New Horizons Main Theme|Animal Crossing: New Horizons~Animal Crossing|2020
Wii Shop Channel|Wii|2006
Mii Channel|Wii|2006
Wii Sports Theme|Wii Sports|2006
Tetris 99 Main Theme|Tetris 99~Tetris|2019
Splattack!|Splatoon|2015
Inkoming!|Splatoon|2015
Calamari Inkantation|Splatoon 2~Splatoon|2017
Spider Dance|Undertale|2015
Rayman Origins Main Theme|Rayman Origins~Rayman|2011
Crash Bandicoot Main Theme~N. Sanity Beach|Crash Bandicoot~Crash|1996
Spyro Main Theme~Stone Hill|Spyro the Dragon~Spyro|1998
Lara Croft Theme|Tomb Raider|1996
Jak and Daxter Main Theme|Jak and Daxter|2001
God of War Main Theme|God of War|2005
Memories of Mother|God of War~God of War|2018
Uncharted Main Theme~Nate's Theme|Uncharted|2007
Nascence|Journey|2012
Apotheosis|Journey|2012
Bury the Light|Devil May Cry 5~Devil May Cry|2019
Devil Trigger|Devil May Cry 5~Devil May Cry|2019
Rules of Nature|Metal Gear Rising: Revengeance~Metal Gear Rising|2013
It Has to Be This Way|Metal Gear Rising: Revengeance~Metal Gear Rising|2013
Weight of the World|NieR: Automata~Nier|2017
Song of the Ancients|NieR~Nier|2010
Life Will Change|Persona 5~Persona|2016
Last Surprise|Persona 5~Persona|2016
Wake Up, Get Up, Get Out There|Persona 5~Persona|2016
Pursuit|Ace Attorney~Phoenix Wright|2001
Objection!|Ace Attorney~Phoenix Wright|2001
Professor Layton's Theme|Professeur Layton~Layton|2007
Clubstep|Geometry Dash|2013
Stereo Madness|Geometry Dash|2013
Fortnite Lobby Theme~Default Dance|Fortnite|2017
Among Us Theme~Main Menu|Among Us|2018
Rocket League Main Menu~Flying Kitty|Rocket League|2015
Legends Never Die|League of Legends|2017
RISE|League of Legends|2018
Enemy|Arcane~League of Legends~Imagine Dragons|2021
Warriors|League of Legends~Imagine Dragons|2014
World of Warcraft Main Theme~Legends of Azeroth|World of Warcraft~Warcraft|2004
Invincible|World of Warcraft~Warcraft|2008
Tristram|Diablo|1996
StarCraft Terran Theme|StarCraft|1998
Age of Empires II Main Theme|Age of Empires II~Age of Empires|1999
Hell March|Command & Conquer: Red Alert~Red Alert|1996
Sims Buy Mode~Neighborhood|Les Sims~The Sims|2000
SimCity 4 Theme~By the Bay|SimCity 4~SimCity|2003
Angry Birds Theme|Angry Birds|2009
Candy Crush Saga Theme|Candy Crush Saga|2012
Clash of Clans Theme|Clash of Clans|2012
Subway Surfers Theme|Subway Surfers|2012
Fruit Ninja Theme|Fruit Ninja|2010
Grasswalk|Plants vs. Zombies|2009
Zombies on Your Lawn|Plants vs. Zombies|2009
Stardew Valley Overture|Stardew Valley|2016
Ori, Lost in the Storm|Ori and the Blind Forest~Ori|2015
Light of Nibel|Ori and the Blind Forest~Ori|2015
Hollow Knight Main Theme~Enter Hallownest|Hollow Knight|2017
City of Tears|Hollow Knight|2017
Celeste Prologue~First Steps|Celeste|2018
Resurrections|Celeste|2018
Cuphead Main Theme~Don't Deal with the Devil|Cuphead|2017
Floral Fury|Cuphead|2017
Hades Main Theme~No Escape|Hades|2020
Good Riddance|Hades|2020
Overworld Day|Terraria|2011
Fable Main Theme~Oakvale|Fable|2004
Bioshock Main Theme~Beyond the Sea|BioShock|2007
Will the Circle Be Unbroken|BioShock Infinite~BioShock|2013
Fallout 4 Main Theme|Fallout 4~Fallout|2015
I Don't Want to Set the World on Fire|Fallout 3~Fallout|2008
Atom Bomb Baby|Fallout 3~Fallout|2008
Gangplank Galleon|Donkey Kong Country~Donkey Kong|1994
Modern Warfare 2 Main Theme|Call of Duty: Modern Warfare 2~Call of Duty|2009
Battlefield 1 Main Theme|Battlefield 1~Battlefield|2016
Riders on the Storm|Need for Speed: Underground 2~Need for Speed~Snoop Dogg|2004
Song 2|FIFA 98~FIFA~Blur|1997
Overwatch Main Theme|Overwatch|2016
$100 Bills|Beat Saber|2018
Bonetrousle|Undertale|2015
Death by Glamour|Undertale|2015
Lumière|Clair Obscur: Expedition 33~Expedition 33|2025
Une vie à t'aimer|Clair Obscur: Expedition 33~Expedition 33|2025
` },
    // « artiste » = le film
    { k: 'fil', nom: 'Films', e: '🍿', l: `
The Godfather Waltz~Le Parrain|Le Parrain~The Godfather|1972
Speak Softly Love|Le Parrain~The Godfather|1972
Hymn to the Sea|Titanic|1997
Now We Are Free|Gladiator|2000
Time|Inception|2010
Cornfield Chase|Interstellar|2014
No Time for Caution|Interstellar|2014
Spybreak!|Matrix~The Matrix|1999
Clubbed to Death|Matrix~The Matrix|1999
Duel of the Fates|Star Wars|1999
Across the Stars|Star Wars|2002
Binary Sunset~Force Theme|Star Wars|1977
Cantina Band|Star Wars|1977
The Avengers~Avengers Theme|Avengers|2012
Portals|Avengers: Endgame~Avengers|2019
Hooked on a Feeling|Les Gardiens de la Galaxie~Guardians of the Galaxy|2014
Mr. Blue Sky|Les Gardiens de la Galaxie 2~Guardians of the Galaxy|2017
Wakanda|Black Panther|2018
Spider-Man Theme|Spider-Man|2002
Superman Theme|Superman|1978
Batman Theme~Batman 1989|Batman|1989
Why So Serious?|The Dark Knight~Batman|2008
Something in the Way|The Batman~Batman|2022
Concerning Hobbits~La Comté|Le Seigneur des anneaux~Lord of the Rings|2001
The Breaking of the Fellowship|Le Seigneur des anneaux~Lord of the Rings|2001
May It Be|Le Seigneur des anneaux~Lord of the Rings|2001
Into the West|Le Seigneur des anneaux~Lord of the Rings|2003
Misty Mountains|Le Hobbit~The Hobbit|2012
Double Trouble|Harry Potter|2004
Leaving Hogwarts|Harry Potter|2001
Lily's Theme|Harry Potter|2010
E.T. Flying Theme|E.T.|1982
Close Encounters~Rencontres du troisième type|Rencontres du troisième type|1977
Schindler's List Theme~La Liste de Schindler|La Liste de Schindler|1993
Jack Sparrow|Pirates des Caraïbes~Pirates of the Caribbean|2006
Up Is Down|Pirates des Caraïbes~Pirates of the Caribbean|2007
Davy Jones|Pirates des Caraïbes~Pirates of the Caribbean|2006
This Land|Le Roi lion~The Lion King|1994
Axel F|Le Flic de Beverly Hills~Beverly Hills Cop|1984
Ecstasy of Gold~L'Extase de l'or|Le Bon, la Brute et le Truand|1966
Deborah's Theme|Il était une fois en Amérique|1984
Cinema Paradiso~Love Theme|Cinema Paradiso|1988
Gabriel's Oboe|Mission|1986
Chariots of Fire~Les Chariots de feu|Les Chariots de feu|1981
Conquest of Paradise|1492~Vangelis|1992
Tubular Bells|L'Exorciste|1973
Halloween Theme|Halloween|1978
Psycho|Psychose~Psycho|1960
Also sprach Zarathustra~Ainsi parlait Zarathoustra|2001 : L'Odyssée de l'espace|1968
Lux Aeterna|Requiem for a Dream|2000
Terminator Theme|Terminator|1984
You Could Be Mine|Terminator 2|1991
Top Gun Anthem|Top Gun|1986
Hold My Hand|Top Gun: Maverick~Top Gun|2022
Misirlou|Pulp Fiction|1994
You Never Can Tell|Pulp Fiction~Chuck Berry|1994
Son of a Preacher Man|Pulp Fiction~Dusty Springfield|1994
Girl, You'll Be a Woman Soon|Pulp Fiction|1994
Bang Bang (My Baby Shot Me Down)|Kill Bill~Nancy Sinatra|2003
Battle Without Honor or Humanity|Kill Bill|2003
Twisted Nerve|Kill Bill|2003
Stuck in the Middle with You|Reservoir Dogs|1992
Comptine d'un autre été|Le Fabuleux Destin d'Amélie Poulain~Amélie Poulain~Yann Tiersen|2001
La Valse d'Amélie|Le Fabuleux Destin d'Amélie Poulain~Amélie Poulain~Yann Tiersen|2001
Vois sur ton chemin|Les Choristes|2004
Caresse sur l'océan|Les Choristes|2004
Le Grand Bleu~The Big Blue|Le Grand Bleu|1988
Diva Dance|Le Cinquième Élément|1997
Shape of My Heart|Léon~Sting|1994
Un homme et une femme|Un homme et une femme|1966
La Chèvre|La Chèvre|1981
Le Grand Blond|Le Grand Blond avec une chaussure noire|1972
Just Because of You|Les Bronzés font du ski~Les Bronzés|1979
Douliou douliou Saint-Tropez|Le Gendarme de Saint-Tropez|1964
La Soupe aux choux|La Soupe aux choux|1981
Le Dîner de cons|Le Dîner de cons|1998
Bienvenue chez les Ch'tis|Bienvenue chez les Ch'tis|2008
Astérix et Obélix : Mission Cléopâtre|Astérix et Obélix : Mission Cléopâtre~Astérix|2002
Les Visiteurs|Les Visiteurs|1993
Nemo Egg|Le Monde de Nemo~Nemo|2003
Le Festin|Ratatouille~Camille|2007
Test Drive|Dragons~How to Train Your Dragon|2010
Forbidden Friendship|Dragons~How to Train Your Dragon|2010
Merry-Go-Round of Life|Le Château ambulant~Howl's Moving Castle|2004
One Summer's Day~Le Voyage de Chihiro|Le Voyage de Chihiro~Spirited Away|2001
Mon voisin Totoro~My Neighbor Totoro|Mon voisin Totoro~Totoro|1988
Path of the Wind|Mon voisin Totoro~Totoro|1988
Princess Mononoke Theme|Princesse Mononoké~Mononoke|1997
Shrek Fairytale|Shrek|2001
Mia & Sebastian's Theme|La La Land|2016
Another Day of Sun|La La Land|2016
A Million Dreams|The Greatest Showman|2017
The Greatest Show|The Greatest Showman|2017
Rewrite the Stars|The Greatest Showman|2017
Feather Theme|Forrest Gump|1994
Chanson des jumelles|Les Demoiselles de Rochefort|1967
Je ne pourrai jamais vivre sans toi|Les Parapluies de Cherbourg|1964
For the Love of a Princess|Braveheart|1995
Tennessee|Pearl Harbor|2001
Promentory|Le Dernier des Mohicans|1992
Out of Africa Main Title|Out of Africa|1985
Lawrence of Arabia Overture|Lawrence d'Arabie|1962
Lara's Theme|Le Docteur Jivago|1965
Where Do I Begin|Love Story|1970
Derezzed|Tron : L'Héritage~Tron~Daft Punk|2010
Nightcall|Drive~Kavinsky|2011
A Real Hero|Drive~College|2011
Born Slippy|Trainspotting~Underworld|1996
Hand Covers Bruise|The Social Network|2010
Bella's Lullaby|Twilight|2008
The Hanging Tree|Hunger Games~Jennifer Lawrence|2014
` },
    // « artiste » = la série (génériques et musiques de séries)
    { k: 'ser', nom: 'Séries', e: '📺', l: `
Bloody Mary~Wednesday Dance|Mercredi~Wednesday|2022
Goo Goo Muck|Mercredi~Wednesday|2022
Stranger Things Theme|Stranger Things|2016
The Rains of Castamere|Game of Thrones|2012
Light of the Seven|Game of Thrones|2016
House of the Dragon Theme|House of the Dragon~Game of Thrones|2022
Breaking Bad Theme|Breaking Bad|2008
Baby Blue|Breaking Bad~Badfinger|2013
Better Call Saul Theme~Line of Best Fit|Better Call Saul|2015
The Office Theme|The Office|2005
Smelly Cat|Friends|1995
How I Met Your Mother Theme~Hey Beautiful|How I Met Your Mother|2005
The Big Bang Theory Theme~History of Everything|The Big Bang Theory~Barenaked Ladies|2007
Sherlock Theme|Sherlock|2010
Doctor Who Theme|Doctor Who|1963
The X-Files Theme|X-Files|1993
Twin Peaks Theme~Falling|Twin Peaks|1990
Dexter Main Title|Dexter|2006
Woke Up This Morning|Les Soprano~The Sopranos|1999
Red Right Hand|Peaky Blinders~Nick Cave|2013
Lost Theme|Lost|2004
Prison Break Theme|Prison Break|2005
24 Theme|24 heures chrono~24|2001
Desperate Housewives Theme|Desperate Housewives|2004
Gossip Girl Theme|Gossip Girl|2007
Way Back Then|Squid Game|2021
Pink Soldiers|Squid Game|2021
My Life Is Going On|La Casa de papel~Cecilia Krull|2017
Tuyo|Narcos~Rodrigo Amarante|2015
Succession Theme|Succession|2018
The Crown Main Title|The Crown|2016
Westworld Main Title|Westworld|2016
The Mandalorian|The Mandalorian~Star Wars|2019
Toss a Coin to Your Witcher|The Witcher (série)~The Witcher|2019
All for Us|Euphoria~Labrinth|2019
Mon soleil|Emily in Paris~Ashley Park|2022
Lupin Theme|Lupin|2021
Kaamelott|Kaamelott|2005
Plus belle la vie|Plus belle la vie|2004
Hélène et les Garçons|Hélène et les Garçons|1992
Le Prince de Bel-Air~Fresh Prince|Le Prince de Bel-Air~Fresh Prince of Bel-Air|1990
Baywatch~I'm Always Here|Alerte à Malibu~Baywatch|1989
MacGyver Theme|MacGyver|1985
Magnum Theme|Magnum|1980
L'Agence tous risques~A-Team|L'Agence tous risques~The A-Team|1983
K 2000~Knight Rider|K 2000~Knight Rider|1982
Starsky et Hutch|Starsky et Hutch|1975
La Famille Addams~Addams Family|La Famille Addams|1964
Ma sorcière bien-aimée~Bewitched|Ma sorcière bien-aimée|1964
Twilight Zone~La Quatrième Dimension|La Quatrième Dimension|1959
Columbo|Columbo|1971
Inspecteur Derrick~Derrick|Derrick|1974
Bella ciao|La Casa de papel|2017
Friends~I'll Be There for You|Friends~The Rembrandts|1995
Game of Thrones|Game of Thrones|2011
Where You Lead|Gilmore Girls|2000
Superman~I'm No Superman|Scrubs~Lazlo Bane|2001
Boss of Me|Malcolm~They Might Be Giants|2000
I Don't Want to Wait|Dawson~Paula Cole|1998
How Soon Is Now?|Charmed~Love Spit Love|1998
Buffy Theme|Buffy contre les vampires~Buffy|1997
I Don't Want to Be|Les Frères Scott~One Tree Hill~Gavin DeGraw|2003
California|Newport Beach~The O.C.~Phantom Planet|2004
This Life|Sons of Anarchy~Curtis Stigers|2008
Far from Any Road|True Detective~The Handsome Family|2014
If I Had a Heart|Vikings~Fever Ray|2013
The Walking Dead Theme|The Walking Dead|2010
Teardrop|Dr House~House~Massive Attack|2004
A Beautiful Mine|Mad Men~RJD2|2007
Six Feet Under Theme|Six Feet Under|2001
Goodbye|Dark~Apparat|2017
Ted Lasso Theme|Ted Lasso|2020
Severance Main Title|Severance|2022
Aloha~White Lotus Theme|The White Lotus|2021
Yellowstone Theme|Yellowstone|2018
Downton Abbey Theme|Downton Abbey|2010
Jaguar|Les Revenants~Mogwai|2012
Navarro Theme|Navarro|1989
The Avengers Theme~Chapeau melon|Chapeau melon et bottes de cuir|1965
The Saint Theme|Le Saint|1962
Hawaii Five-O|Hawaï police d'État~Hawaii Five-O|1968
Dallas Theme|Dallas|1978
Happy Days Theme|Happy Days|1974
Where Everybody Knows Your Name|Cheers|1982
Seinfeld Theme|Seinfeld|1989
Miami Vice Theme|Deux flics à Miami~Miami Vice|1984
` },
    // Dokkan Battle : thèmes des personnages (playlist YouTube de Boris), joués depuis YouTube.
    // « titre » = le personnage avec sa transformation (2e variante = le nom à trouver ; tous les personnages d'une carte à plusieurs),
    // « artiste » = le type, en anglais ou en français
    // (PHY~END, STR~PUI, TEQ~TEC, AGL~AGI, INT). Il faut les deux.
    // solo : pas dans « Tout mélanger ». Ligne : Personnage (moment)~nom complet|TYPE~TYPE FR||id vidéo YouTube|titre YouTube d'origine
    { k: 'dok', nom: 'Dokkan Battle OST', e: '🐉', solo: true, b: 1, lt: 'Personnage', la: 'Type', l: `
Super Saiyan Bardock - Active Skill~Super Saiyan Bardock|STR~PUI||JmGp5zxdqag|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Bardock Active Skill OST (Extended)
Super Saiyan Bardock - Intro~Super Saiyan Bardock|STR~PUI||HonYVrD4PSY|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Bardock Intro OST (Extended)
Tapion - Active Skill~Tapion|PHY~END||71DjEEKm4jM|Dragon Ball Z Dokkan Battle: PHY Tapion Active Skill OST (Extended)
Tapion - Intro~Tapion|PHY~END||wMzRm5S5DUU|Dragon Ball Z Dokkan Battle: PHY Tapion Intro OST (Extended)
Chiaotzu & Captain Ginyu - Active Skill~Chiaotzu & Captain Ginyu|STR~PUI||0gcFwh7bBNs|Dragon Ball Z Dokkan Battle: STR LR Chiaotzu & Captain Ginyu Active Skill OST (Extended)
Trunks - Finish Skill~Trunks|AGL~AGI||L8bR161fsVI|Dragon Ball Z Dokkan Battle: AGL LR Trunks Finish Skill OST (Extended)
SSJ Trunks - Intro & Standby Skill~SSJ Trunks|AGL~AGI||3PAiyyA9204|Dragon Ball Z Dokkan Battle: AGL LR SSJ Trunks Intro & Standby Skill OST (Extended)
Great Saiyaman 2 - Active Skill~Great Saiyaman 2|TEQ~TEC||FPok0f2fToI|Dragon Ball Z Dokkan Battle: TEQ Great Saiyaman 2 Active Skill OST (Extended)
Great Saiyaman 2 - Intro~Great Saiyaman 2|TEQ~TEC||qr_DI--VTJk|Dragon Ball Z Dokkan Battle: TEQ Great Saiyaman 2 Intro OST (Extended)
Super Saiyan 3 Goku - Active Skill~Super Saiyan 3 Goku|INT||z5j7fpmpYJ8|Dragon Ball Z Dokkan Battle: INT LR Super Saiyan 3 Goku Active Skill OST (Extended)
Kid Buu - Active Skill~Kid Buu|INT||ZG5NL0rhTM8|Dragon Ball Z Dokkan Battle: INT LR Kid Buu Active Skill OST (Extended)
Kid Buu - Intro~Kid Buu|INT||VVpn1vPqb24|Dragon Ball Z Dokkan Battle: INT LR Kid Buu Intro OST (Extended)
Perfect Cell - Active Skill~Perfect Cell|TEQ~TEC||edngeLcnAIc|Dragon Ball Z Dokkan Battle: TEQ LR Perfect Cell Active Skill OST (Extended)
Perfect Cell - Intro~Perfect Cell|TEQ~TEC||4Lttt2Rhqzk|Dragon Ball Z Dokkan Battle: TEQ LR Perfect Cell Intro OST (Extended)
Super Saiyan Gohan - Active Skill~Super Saiyan Gohan|STR~PUI||LR0BLY9GAXM|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Gohan Active Skill OST (Extended)
Super Saiyan Gohan - Intro~Super Saiyan Gohan|STR~PUI||k_rtqt7ksYA|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Gohan Intro OST (Extended)
Super Saiyan Namek Goku - Active Skill~Super Saiyan Namek Goku|AGL~AGI||wuGu-FD_9pc|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Namek Goku Active Skill OST (Extended)
Super Saiyan Namek Goku - Intro~Super Saiyan Namek Goku|AGL~AGI||rY3yTB90bdA|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Namek Goku Intro OST (Extended)
Final Form Frieza - Active Skill~Final Form Frieza|PHY~END||ueo4-kdnOa0|Dragon Ball Z Dokkan Battle: PHY LR Final Form Frieza Active Skill OST (Extended)
Final Form Frieza - Intro~Final Form Frieza|PHY~END||xykcY1yTpzY|Dragon Ball Z Dokkan Battle: PHY LR Final Form Frieza Intro OST (Extended)
Dr. Arinsu - Intro~Dr. Arinsu|INT||pr9o3aCijZA|Dragon Ball Z Dokkan Battle: INT Dr. Arinsu Intro OST (Extended)
Panzy - Intro~Panzy|STR~PUI||deIDo59HbnI|Dragon Ball Z Dokkan Battle: STR Panzy Intro OST (Extended)
Super Saiyan 3 Goku (Mini) (DAIMA) - Active Skill - 2~Super Saiyan 3 Goku (Mini) (DAIMA)|PHY~END||IHhd0UAcujQ|Dragon Ball Z Dokkan Battle: PHY Super Saiyan 3 Goku (Mini) (DAIMA) Active Skill OST (Extended)
Super Saiyan 3 Goku (Mini) (DAIMA) - Intro~Super Saiyan 3 Goku (Mini) (DAIMA)|PHY~END||BbETYl_xsf4|Dragon Ball Z Dokkan Battle: PHY Super Saiyan 3 Goku (Mini) (DAIMA) Intro OST (Extended)
Cell Max - Active Skill~Cell Max|AGL~AGI||S0L05b_GhWU|Dragon Ball Z Dokkan Battle: AGL LR Cell Max Active Skill OST (Extended)
Cell Max - Intro~Cell Max|AGL~AGI||Ydg4z2kJJvk|Dragon Ball Z Dokkan Battle: AGL LR Cell Max Intro OST (Extended)
Luud - Active Skill~Luud|INT||LELh-eaAGsQ|Dragon Ball Z Dokkan Battle: INT LR Luud Active Skill OST (Extended)
Luud - Intro~Luud|INT||qAWM8tBUsro|Dragon Ball Z Dokkan Battle: INT LR Luud Intro OST (Extended)
Gohan Beast - Active Skill~Gohan Beast|TEQ~TEC||sleuvPfC2lI|Dragon Ball Z Dokkan Battle: TEQ LR Gohan Beast Active Skill OST (Extended)
Turles - Active Skill~Turles|TEQ~TEC||Iol5cb8Lbsg|Dragon Ball Z Dokkan Battle: TEQ LR Turles Active Skill OST (Extended)
Turles - Intro~Turles|TEQ~TEC||4ktCufqYc7A|Dragon Ball Z Dokkan Battle: TEQ LR Turles Intro OST (Extended)
Metal Cooler Army - Active Skill~Metal Cooler Army|TEQ~TEC||7drpRKAS_58|Dragon Ball Z Dokkan Battle: TEQ Metal Cooler Army Active Skill OST (Extended)
Metal Cooler Army - Intro~Metal Cooler Army|TEQ~TEC||pBakCe5bYaY|Dragon Ball Z Dokkan Battle: TEQ Metal Cooler Army Intro OST (Extended)
Super Saiyan Namek Goku~Super Saiyan Namek Goku|TEQ~TEC||VHARtRi2Jgk|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan Namek Goku OST (Extended)
Beerus - Active Skill~Beerus|INT||rNY9NDOOzJk|Dragon Ball Z Dokkan Battle: INT Beerus Active Skill OST (Extended)
Beerus - Intro~Beerus|INT||fBCKBmz4y5Q|Dragon Ball Z Dokkan Battle: INT Beerus Intro OST (Extended)
Super Saiyan God Goku - Active Skill~Super Saiyan God Goku|AGL~AGI||53hbG1acXUQ|Dragon Ball Z Dokkan Battle: AGL Super Saiyan God Goku Active Skill OST (Extended)
Super Saiyan God Goku - Intro~Super Saiyan God Goku|AGL~AGI||5Gkwi9LvkRs|Dragon Ball Z Dokkan Battle: AGL Super Saiyan God Goku Intro OST (Extended)
Super Saiyan God Vegeta - Active Skill~Super Saiyan God Vegeta|STR~PUI||CF7L3EHaqd0|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan God Vegeta Active Skill OST (Extended)
Piccolo ➜ Goku - Finish Skill~Piccolo ➜ Goku|STR~PUI||iX6ztIUwzUw|Dragon Ball Z Dokkan Battle: STR LR Piccolo ➜ Goku Finish Skill OST (Extended)
Piccolo ➜ Goku - Standby Skill~Piccolo ➜ Goku|STR~PUI||7MNWHkNxlN8|Dragon Ball Z Dokkan Battle: STR LR Piccolo ➜ Goku Standby Skill OST (Extended)
Saibaiman - Intro~Saibaiman|INT||SJ-ZnTvpcvw|Dragon Ball Z Dokkan Battle : INT Saibaiman Intro OST (Version longue)
Nappa + Vegeta - Active Skill~Nappa + Vegeta|AGL~AGI||WwpKH5kunII|Dragon Ball Z Dokkan Battle: AGL Nappa + Vegeta Active Skill OST (Extended)
Vegeta + Nappa - Reversible Exchange~Vegeta + Nappa|AGL~AGI||ynjz-qthQAE|Dragon Ball Z Dokkan Battle: AGL Vegeta + Nappa Reversible Exchange OST (Extended)
Yakon - Active Skill~Yakon|STR~PUI||g6316_b3tNg|Dragon Ball Z Dokkan Battle: STR Yakon Active Skill OST (Extended)
Dabura - Active Skill~Dabura|TEQ~TEC||CCxNJBrqFxU|Dragon Ball Z Dokkan Battle: TEQ Dabura Active Skill OST (Extended)
Dabura - Intro~Dabura|TEQ~TEC||FW5iYJoFrSQ|Dragon Ball Z Dokkan Battle: TEQ Dabura Intro OST (Extended)
Super Saiyan 3 Daima Vegeta - Active Skill~Super Saiyan 3 Daima Vegeta|TEQ~TEC||uKPvCanZQ6w|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan 3 Daima Vegeta Active Skill OST (Extended)
Super Saiyan 3 Daima Vegeta - Intro~Super Saiyan 3 Daima Vegeta|TEQ~TEC||eGout_JnGPw|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan 3 Daima Vegeta Intro OST (Extended)
Super Saiyan 4 Daima Goku - Active Skill~Super Saiyan 4 Daima Goku|STR~PUI||rN4ODbbs-OQ|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan 4 Daima Goku Active Skill OST (Extended)
Super Saiyan 4 Daima Goku - Intro~Super Saiyan 4 Daima Goku|STR~PUI||WDAJ7DQy8i8|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan 4 Daima Goku Intro OST (Extended)
11th Anniversary Goku - EX Super Attack~11th Anniversary Goku|AGL~AGI||hcihNcAOB2U|Dragon Ball Z Dokkan Battle: 11th Anniversary AGL Goku EX Super Attack OST (Extended)
Gamma 2 + Power Awakening Piccolo - Active Skill~Gamma 2 + Power Awakening Piccolo|STR~PUI||wgK97o0nSyk|Dragon Ball Z Dokkan Battle: STR Gamma 2 + Power Awakening Piccolo Active Skill OST (Extended)
Gamma 1 + Ultimate Gohan - Reversible Exchange~Gamma 1 + Ultimate Gohan|AGL~AGI||pVgPin-8wgE|Dragon Ball Z Dokkan Battle: AGL Gamma 1 + Ultimate Gohan Reversible Exchange OST (Extended)
Ultimate Gohan + Gamma 1 - Active Skill~Ultimate Gohan + Gamma 1|AGL~AGI||K7aoYE42yaE|Dragon Ball Z Dokkan Battle: AGL Ultimate Gohan + Gamma 1 Active Skill OST (Extended)
SSJ Future Trunks - Active Skill~SSJ Future Trunks|INT||EVu0jndY8dg|Dragon Ball Z Dokkan Battle: INT LR SSJ Future Trunks Active Skill OST (Extended)
SSJ Future Gohan/SSJ Future Trunks - Revival~SSJ Future Gohan/SSJ Future Trunks|INT||OXTcW6y2lwc|Dragon Ball Z Dokkan Battle: INT LR SSJ Future Gohan/SSJ Future Trunks Revival OST (Extended)
Super Garlic Jr. - Revival~Super Garlic Jr.|AGL~AGI||pZpIyiC9VQc|Dragon Ball Z Dokkan Battle: AGL LR Super Garlic Jr. Revival OST (Extended)
Super Garlic Jr. - Intro~Super Garlic Jr.|AGL~AGI||LSrNAvhMDps|Dragon Ball Z Dokkan Battle: AGL LR Super Garlic Jr. Intro OST (Extended)
Android 16 - Active Skill~Android 16|AGL~AGI||tEgmMZdOnfg|Dragon Ball Z Dokkan Battle: AGL Android 16 Active Skill OST (Extended)
Android 16 - Intro~Android 16|AGL~AGI||wewha8dCkek|Dragon Ball Z Dokkan Battle: AGL Android 16 Intro OST (Extended)
Giant Gomah - Active Skill~Giant Gomah|AGL~AGI||KMfowcSZHzE|Dragon Ball Z Dokkan Battle: AGL LR Giant Gomah Active Skill OST (Extended)
Third Eye Gomah - Intro~Third Eye Gomah|AGL~AGI||QRpVGI0GL8I|Dragon Ball Z Dokkan Battle: AGL LR Third Eye Gomah Intro OST (Extended)
Super Saiyan 4 Daima Mini Goku - Active Skill~Super Saiyan 4 Daima Mini Goku|TEQ~TEC||DU1jO7xAfEU|Dragon Ball Z Dokkan Battle: TEQ Super Saiyan 4 Daima Mini Goku Active Skill OST (Extended)
Super Saiyan 4 Daima Mini Goku - Intro~Super Saiyan 4 Daima Mini Goku|TEQ~TEC||bKOOuEzmH9w|Dragon Ball Z Dokkan Battle: TEQ Super Saiyan 4 Daima Mini Goku Intro OST (Extended)
Chi-Chi - Intro~Chi-Chi|STR~PUI||MW7zFCsK9QA|Dragon Ball Z Dokkan Battle: STR LR Chi-Chi Intro OST (Extended)
Possessed Gohan & Goten - Active Skill~Possessed Gohan & Goten|INT||euKJWSGheRU|Dragon Ball Z Dokkan Battle: INT LR Possessed Gohan & Goten Active Skill OST (Extended)
Possessed Gohan & Goten - Intro~Possessed Gohan & Goten|INT||ldSJdjJ_nN4|Dragon Ball Z Dokkan Battle: INT LR Possessed Gohan & Goten Intro OST (Extended)
Super Baby 2 (Giant Ape) - Active Skill~Super Baby 2 (Giant Ape)|STR~PUI||QjLRznorwK0|Dragon Ball Z Dokkan Battle: STR Super Baby 2 (Giant Ape) Active Skill OST (Extended)
Super Baby 1 ➜ Super Baby 2 - Active Skill~Super Baby 1 ➜ Super Baby 2|STR~PUI||J2jcKX1pNR0|Dragon Ball Z Dokkan Battle: STR Super Baby 1 ➜ Super Baby 2 Active Skill OST (Extended)
Wrathful Broly - Active Skill~Wrathful Broly|TEQ~TEC||-RlNeK_7Rlo|Dragon Ball Z Dokkan Battle: TEQ LR Wrathful Broly Active Skill OST (Extended)
Wrathful Broly - Intro~Wrathful Broly|TEQ~TEC||EmuyZBgMrYs|Dragon Ball Z Dokkan Battle: TEQ LR Wrathful Broly Intro OST (Extended)
Golden Frieza + Gogeta - Reversible Exchange~Golden Frieza + Gogeta|TEQ~TEC||RQUb3glHQ2I|Dragon Ball Z Dokkan Battle: LR TEQ Golden Frieza + Gogeta Reversible Exchange OST (Extended)
Golden Frieza + Gogeta - Active Skill~Golden Frieza + Gogeta|TEQ~TEC||TenopcS0tgk|Dragon Ball Z Dokkan Battle: LR TEQ Golden Frieza + Gogeta Active Skill OST (Extended)
Videl - Revival~Videl|AGL~AGI||C2W9ry85Yc8|Dragon Ball Z Dokkan Battle: AGL Videl Revival OST (Extended)
Trunks & Goten + Gohan - Active Skill~Trunks & Goten + Gohan|INT||7-EWgs5bDog|Dragon Ball Z Dokkan Battle: INT LR Trunks & Goten + Gohan Active Skill OST (Extended)
Gohan + Trunks & Goten Exchange~Gohan + Trunks & Goten Exchange|INT||BJI5i8Nyb5s|Dragon Ball Z Dokkan Battle: INT LR Gohan + Trunks & Goten Exchange OST (Extended)
Omega Shenron - Active Skill~Omega Shenron|PHY~END||jBCWVE26eSg|Dragon Ball Z Dokkan Battle: PHY LR Omega Shenron Active Skill OST (Extended)
Omega Shenron - Intro~Omega Shenron|PHY~END||Mit4EXCoZH8|Dragon Ball Z Dokkan Battle: PHY LR Omega Shenron Intro OST (Extended)
Super Saiyan 4 Gogeta - Active Skill~Super Saiyan 4 Gogeta|AGL~AGI||tEHY8BA__pw|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan 4 Gogeta Active Skill OST (Extended)
Super Saiyan 4 Gogeta - Intro~Super Saiyan 4 Gogeta|AGL~AGI||SqfU7i8icgI|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan 4 Gogeta Intro OST (Extended)
Nuova Shenron - Active Skill~Nuova Shenron|STR~PUI||eMobymu_ttQ|Dragon Ball Z Dokkan Battle: STR LR Nuova Shenron Active Skill OST (Extended)
Tien - Active Skill~Tien|STR~PUI||Nol-WDmPg4c|Dragon Ball Z Dokkan Battle: STR LR Tien Active Skill OST (Extended)
Tien - Intro~Tien|STR~PUI||5d44oV8gAuA|Dragon Ball Z Dokkan Battle: STR LR Tien Intro OST (Extended)
Mercenary Tao - Active Skill~Mercenary Tao|PHY~END||rkLnGI7CiZ8|Dragon Ball Z Dokkan Battle: PHY Mercenary Tao Active Skill OST (Extended)
Mercenary Tao - Intro~Mercenary Tao|PHY~END||xGgkJax99fM|Dragon Ball Z Dokkan Battle: PHY Mercenary Tao Intro OST (Extended)
SSJ2 Caulifla & SSJ2 Kale - Active Skill~SSJ2 Caulifla & SSJ2 Kale|PHY~END||HlcoVTF-J6Q|Dragon Ball Z Dokkan Battle: PHY LR SSJ2 Caulifla & SSJ2 Kale Active Skill OST (Extended)
SSJ2 Caulifla & SSJ2 Kale - Reversible Exchange~SSJ2 Caulifla & SSJ2 Kale|PHY~END||QQ2oQMudXfw|Dragon Ball Z Dokkan Battle: PHY LR SSJ2 Caulifla & SSJ2 Kale Reversible Exchange OST (Extended)
Hit - Active Skill~Hit|INT||IRDyvY1eXXo|Dragon Ball Z Dokkan Battle: INT Hit Active Skill OST (Extended)
Hit - Intro~Hit|INT||mBiS6OvgS8I|Dragon Ball Z Dokkan Battle: INT Hit Intro OST (Extended)
Super Saiyan Blue Kaioken Goku - Revival~Super Saiyan Blue Kaioken Goku|TEQ~TEC||fDpdRXlPnAM|Dragon Ball Z Dokkan Battle: TEQ Super Saiyan Blue Kaioken Goku Revival OST (Extended)
Super Saiyan Blue Kaioken Goku - Intro~Super Saiyan Blue Kaioken Goku|TEQ~TEC||1kySTOy1Gfk|Dragon Ball Z Dokkan Battle: TEQ Super Saiyan Blue Kaioken Goku Intro OST (Extended)
Pikkon - Active Skill~Pikkon|PHY~END||omFSNuYI-S8|Dragon Ball Z Dokkan Battle: PHY LR Pikkon Active Skill OST (Extended)
Perfect Form Cell - Active Skill & Revival~Perfect Form Cell|STR~PUI||ziXAVBPHCZo|Dragon Ball Z Dokkan Battle: STR Perfect Form Cell Active Skill & Revival OST (Extended)
Perfect Form Cell - Intro~Perfect Form Cell|STR~PUI||Liv0wDc50xA|Dragon Ball Z Dokkan Battle: STR Perfect Form Cell Intro OST (Extended)
Super Saiyan Bardock - Active Skill - 2~Super Saiyan Bardock|AGL~AGI||aMh_gELrmHE|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Bardock Active Skill OST (Extended)
Kid Goku - Active Skill~Kid Goku|AGL~AGI||f7KBIl1WJCc|Dragon Ball Z Dokkan Battle: AGL Kid Goku Active Skill OST (Extended)
Kid Goku - Intro~Kid Goku|AGL~AGI||j_FyBGChjsY|Dragon Ball Z Dokkan Battle: AGL Kid Goku Intro OST (Extended)
Super Saiyan 3 Vegeta (Mini) (DAIMA) - Active Skill~Super Saiyan 3 Vegeta (Mini) (DAIMA)|PHY~END||s55Iy1mGvug|Dragon Ball Z Dokkan Battle: PHY Super Saiyan 3 Vegeta (Mini) (DAIMA) Active Skill OST (Extended)
Super Saiyan 3 Vegeta (Mini) (DAIMA) - Intro~Super Saiyan 3 Vegeta (Mini) (DAIMA)|PHY~END||4vcv7-4U718|Dragon Ball Z Dokkan Battle: PHY Super Saiyan 3 Vegeta (Mini) (DAIMA) Intro OST (Extended)
Trunks + Goten - Active Skill~Trunks + Goten|PHY~END||IcOaF_CaqSM|Dragon Ball Z Dokkan Battle: PHY Trunks + Goten Active Skill OST (Extended)
Demon King Piccolo - Finish Skill 2~Demon King Piccolo|AGL~AGI||reVTpBHfWZ4|Dragon Ball Z Dokkan Battle: AGL LR Demon King Piccolo Finish Skill 2 OST (Extended)
Demon King Piccolo - Finish Skill 1~Demon King Piccolo|AGL~AGI||VzqedwqFGPk|Dragon Ball Z Dokkan Battle: AGL LR Demon King Piccolo Finish Skill 1 OST (Extended)
Demon King Piccolo - Standby Skill~Demon King Piccolo|AGL~AGI||UKsiFZRSqJ8|Dragon Ball Z Dokkan Battle: AGL LR Demon King Piccolo Standby Skill OST (Extended)
Beerus - Intro - 2~Beerus|AGL~AGI||dQ9bk4QK9i8|Dragon Ball Z Dokkan Battle: AGL Beerus Intro OST (Extended)
Goku - Active Skill~Goku|INT||BllgOwZ2zHY|Dragon Ball Z Dokkan Battle: INT LR Goku Active Skill OST (Extended)
Angel Final Form Frieza - Active Skill~Angel Final Form Frieza|INT||aKytS12IxSI|Dragon Ball Z Dokkan Battle: INT LR Angel Final Form Frieza Active Skill OST (Extended)
Angel Final Form Frieza - Reversible Exchange~Angel Final Form Frieza|INT||Q8vGKS9BHD8|Dragon Ball Z Dokkan Battle: INT LR Angel Final Form Frieza Reversible Exchange OST (Extended)
Super Saiyan 2 Gohan (Youth) - Active Skill~Super Saiyan 2 Gohan (Youth)|PHY~END||GwJ9wKVyL3E|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan 2 Gohan (Youth) Active Skill OST (Extended)
Super Saiyan 2 Gohan (Youth) - Intro~Super Saiyan 2 Gohan (Youth)|PHY~END||3l3Y9wuhdsI|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan 2 Gohan (Youth) Intro OST (Extended)
Super Gogeta - Active Skill~Super Gogeta|AGL~AGI||dV7h11bXATU|Dragon Ball Z Dokkan Battle: AGL LR Super Gogeta Active Skill OST (Extended)
Super Saiyan Angel Vegeta - Active Skill~Super Saiyan Angel Vegeta|AGL~AGI||BCGm0UpycWI|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Angel Vegeta Active Skill OST (Extended)
Super Saiyan Angel Goku - Active Skill~Super Saiyan Angel Goku|AGL~AGI||NI56ojEKyCw|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Angel Goku Active Skill OST (Extended)
Super Saiyan Angel Vegeta - Reversible Exchange~Super Saiyan Angel Vegeta|AGL~AGI||mtdHVbyMJhc|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Angel Vegeta Reversible Exchange OST (Extended)
Hercule - Active Skill~Hercule|STR~PUI||kiuoRkNynEA|Dragon Ball Z Dokkan Battle: STR Hercule Active Skill OST (Extended)
Super Saiyan Blue Evolved Vegeta - Intro~Super Saiyan Blue Evolved Vegeta|STR~PUI||_QtX5afrVYE|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Blue Evolved Vegeta Intro OST (Extended)
Super Saiyan 4 Goku - Active Skill~Super Saiyan 4 Goku|AGL~AGI||InHICV7B4pI|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan 4 Goku Active Skill OST (Extended)
Super Saiyan 3 Goku - Active Skill - 3~Super Saiyan 3 Goku|AGL~AGI||J-yXWLwucNY|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan 3 Goku Active Skill OST (Extended)
Super Saiyan Vegito - Active Skill~Super Saiyan Vegito|TEQ~TEC||AQzJYaGaycc|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan Vegito Active Skill OST (Extended)
Super Saiyan Goku - Active Skill~Super Saiyan Goku|TEQ~TEC||sWJTgDx7Crk|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan Goku Active Skill OST (Extended)
Super Saiyan Vegeta - Active Skill~Super Saiyan Vegeta|TEQ~TEC||81MFSmxEOCA|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan Vegeta Active Skill OST (Extended)
Super Saiyan Goku - Reversible Exchange~Super Saiyan Goku|TEQ~TEC||3XCQOyppaFY|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan Goku Reversible Exchange OST (Extended)
Glorio - Active Skill~Glorio|PHY~END||ecfE2deT3W0|Dragon Ball Z Dokkan Battle: PHY Glorio Active Skill OST
Glorio - Intro~Glorio|PHY~END||uiBhXLa5tdk|Dragon Ball Z Dokkan Battle: PHY Glorio Intro OST
Super Saiyan Daima Mini Goku - Active Skill~Super Saiyan Daima Mini Goku|INT||dN9T92LuYMg|Dragon Ball Z Dokkan Battle: INT Super Saiyan Daima Mini Goku Active Skill OST
Super Saiyan Daima Mini Goku - Intro~Super Saiyan Daima Mini Goku|INT||CMkt8HImr7I|Dragon Ball Z Dokkan Battle: INT Super Saiyan Daima Mini Goku Intro OST
Super Saiyan 3 Gotenks - Active Skill~Super Saiyan 3 Gotenks|TEQ~TEC||lhZqSEIC6CI|Dragon Ball Z Dokkan Battle: TEQ LR Super Saiyan 3 Gotenks Active Skill OST
Anilaza - Active Skill~Anilaza|STR~PUI||aYElvmW61oc|Dragon Ball Z Dokkan Battle: STR LR Anilaza Active Skill OST
Anilaza - Intro~Anilaza|STR~PUI||4kyJDc50oA0|Dragon Ball Z Dokkan Battle: STR LR Anilaza Intro OST
Majin Buu (Ultimate Gohan) - Active Skill~Majin Buu (Ultimate Gohan)|TEQ~TEC||vBYagcDuUPM|Dragon Ball Z Dokkan Battle: TEQ Majin Buu (Ultimate Gohan) Active Skill OST
Final Form Frieza & Final Form Cooler - Active Skill~Final Form Frieza & Final Form Cooler|PHY~END||yUcvHPvB9GY|Dragon Ball Z Dokkan Battle: PHY Final Form Frieza & Final Form Cooler Active Skill OST
Lord Slug - Active Skill~Lord Slug|STR~PUI||u0MW9vPAtIo|Dragon Ball Z Dokkan Battle: STR Lord Slug Active Skill OST (Extended)
Lord Slug - Intro~Lord Slug|STR~PUI||ZRskS96TbH4|Dragon Ball Z Dokkan Battle: STR Lord Slug Intro OST (Extended)
Grandpa Gohan - Intro~Grandpa Gohan|TEQ~TEC||vDma1XuyUZk|Dragon Ball Z Dokkan Battle: TEQ LR Grandpa Gohan Intro OST (Extended)
Exchange Piccolo & Gohan - Active Skill~Exchange Piccolo & Gohan|TEQ~TEC||ku5DPpB9cdE|Dragon Ball Z Dokkan Battle: TEQ LR Exchange Piccolo & Gohan Active Skill OST (Extended)
Super Saiyan Bardock - Intro - 2~Super Saiyan Bardock|AGL~AGI||ldHr1VAkHBQ|Dragon Ball Z Dokkan Battle: AGL Super Saiyan Bardock Intro OST (Extended)
Vegeta - Active Skill~Vegeta|AGL~AGI||FlEE6nkdzh4|Dragon Ball Z Dokkan Battle: AGL Vegeta Active Skill OST (Extended)
Vegeta - Intro~Vegeta|AGL~AGI||806LKOLt_cU|Dragon Ball Z Dokkan Battle: AGL Vegeta Intro OST (Extended)
Bio Broly - Active Skill~Bio Broly|PHY~END||FhBOI498o1U|Dragon Ball Z Dokkan Battle: PHY LR Bio Broly Active Skill OST (Extended)
Bio Broly - Intro~Bio Broly|PHY~END||578UxR7rmIk|Dragon Ball Z Dokkan Battle: PHY LR Bio Broly Intro OST (Extended)
Family Kamehameha~Family Kamehameha|STR~PUI||9BLrcsbIavM|Dragon Ball Z Dokkan Battle: STR LR Family Kamehameha OST (Extended)
Super Saiyan Gohan Teen - Finish Skill 1~Super Saiyan Gohan Teen|STR~PUI||RHDmUutZeEI|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Gohan Teen Finish Skill 1 OST (Extended)
Super Saiyan Gohan Teen - Standby Skill~Super Saiyan Gohan Teen|STR~PUI||661WtiqzO-E|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Gohan Teen Standby Skill OST (Extended)
Legendary Super Saiyan Broly - Active Skill~Legendary Super Saiyan Broly|INT||HUGleTBHT1c|Dragon Ball Z Dokkan Battle: INT LR Legendary Super Saiyan Broly Active Skill OST (Extended)
Legendary Super Saiyan Broly - Revival~Legendary Super Saiyan Broly|INT||t8exk88OOt4|Dragon Ball Z Dokkan Battle: INT LR Legendary Super Saiyan Broly Revival OST (Extended)
Legendary Super Saiyan Broly - Intro~Legendary Super Saiyan Broly|INT||7EXOR6rvcsY|Dragon Ball Z Dokkan Battle: INT LR Legendary Super Saiyan Broly Intro OST (Extended)
Super Saiyan Goku - Finish Skill~Super Saiyan Goku|PHY~END||7qOScwhx99o|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Goku Finish Skill OST (Extended)
Super Saiyan Goku Incomplete - Finish Skill~Super Saiyan Goku Incomplete|PHY~END||EQvojE8ZRAM|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Goku Incomplete Finish Skill OST (Extended)
Goku & Gohan & Trunks - Standby Skill~Goku & Gohan & Trunks|PHY~END||spPc02wKvLU|Dragon Ball Z Dokkan Battle: PHY LR Goku & Gohan & Trunks Standby Skill OST (Extended)
Legendary Super Saiyan Broly - Active Skill - 2~Legendary Super Saiyan Broly|TEQ~TEC||EVX9Ai0cWyw|Dragon Ball Z Dokkan Battle: TEQ LR Legendary Super Saiyan Broly Active Skill OST (Extended)
Broly - Active Skill~Broly|TEQ~TEC||QWYuALw8o7w|Dragon Ball Z Dokkan Battle: TEQ LR Broly Active Skill OST (Extended)
Broly - Intro~Broly|TEQ~TEC||BgkJRLtu84o|Dragon Ball Z Dokkan Battle: TEQ LR Broly Intro OST (Extended)
Master Roshi - Active Skill~Master Roshi|STR~PUI||Qw76N-nMy9Y|Dragon Ball Z Dokkan Battle: STR Master Roshi Active Skill OST (Extended)
Master Roshi - Intro~Master Roshi|STR~PUI||Q1W4iWrhI7c|Dragon Ball Z Dokkan Battle: STR Master Roshi Intro OST (Extended)
Full Power Jiren - Finish Skill~Full Power Jiren|AGL~AGI||52eShLdlhlM|Dragon Ball Z Dokkan Battle: AGL LR Full Power Jiren Finish Skill OST (Extended)
Jiren - Finish Skill~Jiren|AGL~AGI||JFR-B7BB87k|Dragon Ball Z Dokkan Battle: AGL LR Jiren Finish Skill OST (Extended)
Jiren - Standby Skill~Jiren|AGL~AGI||svGOcs90cAs|Dragon Ball Z Dokkan Battle: AGL LR Jiren Standby Skill OST (Extended)
Ultra Instinct Goku - Active Skill~Ultra Instinct Goku|TEQ~TEC||ZGFo4i1P5Cw|Dragon Ball Z Dokkan Battle: TEQ LR Ultra Instinct Goku Active Skill OST (Extended)
Ultra Instinct Goku - Intro~Ultra Instinct Goku|TEQ~TEC||J77mXKVNHrg|Dragon Ball Z Dokkan Battle: TEQ LR Ultra Instinct Goku Intro OST (Extended)
Cell Max - Active Skill - 2~Cell Max|STR~PUI||zL9sR-t9Lr0|Dragon Ball Z Dokkan Battle: STR LR Cell Max Active Skill OST (Extended)
Cell Max - Intro - 2~Cell Max|STR~PUI||1OZggCBnODQ|Dragon Ball Z Dokkan Battle: STR LR Cell Max Intro OST (Extended)
Super Saiyan 2 Future Trunks - Intro~Super Saiyan 2 Future Trunks|AGL~AGI||pTmKr4D2syQ|Dragon Ball Z Dokkan Battle: AGL Super Saiyan 2 Future Trunks Intro OST (Extended)
Ultimate Gohan - Active Skill~Ultimate Gohan|AGL~AGI||MEQVSJPSJj4|Dragon Ball Z Dokkan Battle: AGL LR Ultimate Gohan Active Skill OST (Extended)
Ultimate Gohan - Intro~Ultimate Gohan|AGL~AGI||NarARMQ7Qa0|Dragon Ball Z Dokkan Battle: AGL LR Ultimate Gohan Intro OST (Extended)
Goku & Bulma & Krillin - Active Skill~Goku & Bulma & Krillin|TEQ~TEC||J-vANc2uX5I|Dragon Ball Z Dokkan Battle: TEQ LR Goku & Bulma & Krillin Active Skill OST (Extended)
Goku & Bulma & Krillin - Intro~Goku & Bulma & Krillin|TEQ~TEC||tGXsIMRHpY0|Dragon Ball Z Dokkan Battle: TEQ LR Goku & Bulma & Krillin Intro OST (Extended)
Majin Buu (Good) - Revival~Majin Buu (Good)|INT||D5EYTbqCKT4|Dragon Ball Z Dokkan Battle: INT Majin Buu (Good) Revival OST (Extended)
Majin Buu (Good) - Active Skill - 2~Majin Buu (Good)|INT||W07qUauRbII|Dragon Ball Z Dokkan Battle: INT Majin Buu (Good) Active Skill OST (Extended)
Majin Buu (Good) - Intro~Majin Buu (Good)|INT||K9f97VLGN_M|Dragon Ball Z Dokkan Battle: INT Majin Buu (Good) Intro OST (Extended)
Angel Super Saiyan 3 Goku - Active Skill~Angel Super Saiyan 3 Goku|AGL~AGI||hTqlc4lKc24|Dragon Ball Z Dokkan Battle: AGL Angel Super Saiyan 3 Goku Active Skill OST (Extended)
Angel Super Saiyan 3 Goku - Intro~Angel Super Saiyan 3 Goku|AGL~AGI||WLEjL5Dqsfs|Dragon Ball Z Dokkan Battle: AGL Angel Super Saiyan 3 Goku Intro OST (Extended)
Ginyu Force - Active Skill~Ginyu Force|INT||eWODWeHeO8s|Dragon Ball Z Dokkan Battle: INT LR Ginyu Force Active Skill OST (Extended)
Ginyu Force - Intro~Ginyu Force|INT||Fe1VgmebRkA|Dragon Ball Z Dokkan Battle: INT LR Ginyu Force Intro OST (Extended)
God of Destruction Toppo - Active Skill~God of Destruction Toppo|PHY~END||oBSNO0E5mu0|Dragon Ball Z Dokkan Battle: PHY God of Destruction Toppo Active Skill OST (Extended)
Toppo - Active Skill~Toppo|PHY~END||_a80LJC0vI0|Dragon Ball Z Dokkan Battle: PHY Toppo Active Skill OST (Extended)
Toppo - Intro~Toppo|PHY~END||Eagpwl-LYL4|Dragon Ball Z Dokkan Battle: PHY Toppo Intro OST (Extended)
Super Saiyan Vegeta - Active Skill - 2~Super Saiyan Vegeta|TEQ~TEC||ffRX5gEHlss|Dragon Ball Z Dokkan Battle: TEQ Super Saiyan Vegeta Active Skill OST (Extended)
Vegeta - Active Skill - 2~Vegeta|TEQ~TEC||wLntnYQgBOg|Dragon Ball Z Dokkan Battle: TEQ Vegeta Active Skill OST (Extended)
1st Form Frieza - Active Skill~1st Form Frieza|AGL~AGI||B9dM6o0mJdk|Dragon Ball Z Dokkan Battle: AGL 1st Form Frieza Active Skill OST (Extended)
1st Form Frieza - Intro~1st Form Frieza|AGL~AGI||FDUQTxwwkVE|Dragon Ball Z Dokkan Battle: AGL 1st Form Frieza Intro OST (Extended)
Super Saiyan Rose Goku Black - Active Skill~Super Saiyan Rose Goku Black|PHY~END||3FlD7uMIWU0|Dragon Ball Z Dokkan Battle: PHY Super Saiyan Rose Goku Black Active Skill OST (Extended)
Gamma 1 & Gamma 2 - Finish Skill~Gamma 1 & Gamma 2|INT||NcFEW7GIPhM|Dragon Ball Z Dokkan Battle: INT LR Gamma 1 & Gamma 2 Finish Skill OST (Extended)
Gamma 1 & Gamma 2 - Standby Skill~Gamma 1 & Gamma 2|INT||EF3GJCfqKcc|Dragon Ball Z Dokkan Battle: INT LR Gamma 1 & Gamma 2 Standby Skill OST (Extended)
Gohan Beast - Active Skill - 2~Gohan Beast|STR~PUI||oLW0NwWdkrw|Dragon Ball Z Dokkan Battle: STR LR Gohan Beast Active Skill OST (Extended)
Gohan Beast - Intro~Gohan Beast|STR~PUI||4K_DzTAXp8o|Dragon Ball Z Dokkan Battle: STR LR Gohan Beast Intro OST (Extended)
Pajama Beerus - Active Skill~Pajama Beerus|PHY~END||0aW778_Dc_0|Dragon Ball Z Dokkan Battle: PHY LR Pajama Beerus Active Skill OST (Extended)
Full Power Broly - Active Skill~Full Power Broly|AGL~AGI||hfBHBSd3Wx0|Dragon Ball Z Dokkan Battle: AGL LR Full Power Broly Active Skill OST (Extended)
Super Saiyan Broly - Intro~Super Saiyan Broly|AGL~AGI||iOJ4oo6z36U|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Broly Intro OST (Extended)
Super Saiyan Blue Gogeta - Active Skill~Super Saiyan Blue Gogeta|PHY~END||qz2w5HBE9uw|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Blue Gogeta Active Skill OST (Extended)
Super Saiyan Gogeta - Active Skill~Super Saiyan Gogeta|PHY~END||8rqtOjqK6EQ|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Gogeta Active Skill OST (Extended)
Cell & Frieza - Active Skill~Cell & Frieza|PHY~END||vOEvQyPVcIA|Dragon Ball Z Dokkan Battle: PHY LR Cell & Frieza Active Skill OST (Extended)
Cell & Frieza - Intro~Cell & Frieza|PHY~END||WfJfRVQ8TQY|Dragon Ball Z Dokkan Battle: PHY LR Cell & Frieza Intro OST (Extended)
Super Saiyan 3 Goku - Finish Skill~Super Saiyan 3 Goku|STR~PUI||V3GLOM3pPWw|Dragon Ball Z Dokkan Battle: STR Super Saiyan 3 Goku Finish Skill OST (Extended)
Super Saiyan 3 Goku - Standby Skill~Super Saiyan 3 Goku|STR~PUI||Vlml87hmgo8|Dragon Ball Z Dokkan Battle: STR Super Saiyan 3 Goku Standby Skill OST (Extended)
Hirudegarn - Active Skill~Hirudegarn|INT||7RKVcO2xl8k|Dragon Ball Z Dokkan Battle: INT Hirudegarn Active Skill OST (Extended)
Hirudegarn - Intro~Hirudegarn|INT||f7o1yls85Ak|Dragon Ball Z Dokkan Battle: INT Hirudegarn Intro OST (Extended)
SSJ Goku, Vegeta & Trunks - Active Skill~SSJ Goku, Vegeta & Trunks|INT||Ko9yRfegJeQ|Dragon Ball Z Dokkan Battle: INT LR SSJ Goku, Vegeta & Trunks Active Skill OST (Extended)
SSJ Goku, Vegeta & Trunks - Intro~SSJ Goku, Vegeta & Trunks|INT||E83lhSGzwaw|Dragon Ball Z Dokkan Battle: INT LR SSJ Goku, Vegeta & Trunks Intro OST (Extended)
SSJ Broly & SSJ Trunks - Active Skill~SSJ Broly & SSJ Trunks|TEQ~TEC||J0Zwok2P4zc|Dragon Ball Z Dokkan Battle: TEQ LR SSJ Broly & SSJ Trunks Active Skill OST (Extended)
Transformed Android 21 - Active Skill~Transformed Android 21|AGL~AGI||Hkt6OYMWUQk|Dragon Ball Z Dokkan Battle: AGL Transformed Android 21 Active Skill OST (Extended)
Good Android 21 - Active Skill~Good Android 21|AGL~AGI||jAISkGEn4XE|Dragon Ball Z Dokkan Battle: AGL Good Android 21 Active Skill OST (Extended)
Evil Android 21 - Intro~Evil Android 21|PHY~END||CejzM20_D-Y|Dragon Ball Z Dokkan Battle: PHY Evil Android 21 Intro OST (Extended)
Limit Breaker SSJ4 Vegito - Active Skill~Limit Breaker SSJ4 Vegito|AGL~AGI||LRhMzRknPpE|Dragon Ball Z Dokkan Battle: AGL Limit Breaker SSJ4 Vegito Active Skill OST (Extended)
Limit Breaker SSJ4 Vegito - Intro~Limit Breaker SSJ4 Vegito|AGL~AGI||l4dQZhO7I6U|Dragon Ball Z Dokkan Battle: AGL Limit Breaker SSJ4 Vegito Intro OST (Extended)
Gohan & Piccolo - Revival~Gohan & Piccolo|STR~PUI||ZUNaVvAiQP4|Dragon Ball Z Dokkan Battle: STR Gohan & Piccolo Revival OST (Extended)
Pilaf & Shu & Mai - Intro~Pilaf & Shu & Mai|AGL~AGI||mhbuitbh3No|Dragon Ball Z Dokkan Battle: AGL LR Pilaf & Shu & Mai Intro OST (Extended)
Ribrianne & Kakunsa & Rozie - Active Skill~Ribrianne & Kakunsa & Rozie|TEQ~TEC||Htz4YnzqUzg|Dragon Ball Z Dokkan Battle: TEQ LR Ribrianne & Kakunsa & Rozie Active Skill OST (Extended)
Ribrianne & Kakunsa & Rozie - Intro~Ribrianne & Kakunsa & Rozie|TEQ~TEC||if3KLXtVBMM|Dragon Ball Z Dokkan Battle: TEQ LR Ribrianne & Kakunsa & Rozie Intro OST (Extended)
Androids 17 & 18 - Active Skill~Androids 17 & 18|INT||iXhOF6K-lXM|Dragon Ball Z Dokkan Battle: INT Androids 17 & 18 Active Skill OST (Extended)
Androids 17 & 18 - Intro~Androids 17 & 18|INT||eVb5mcDFysI|Dragon Ball Z Dokkan Battle: INT Androids 17 & 18 Intro OST (Extended)
Super Saiyan Future Gohan - Active Skill~Super Saiyan Future Gohan|STR~PUI||0f8yXtS5x5Q|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Future Gohan Active Skill OST (Extended)
Super Saiyan Future Gohan - Intro~Super Saiyan Future Gohan|STR~PUI||w0JpmCXPNuY|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Future Gohan Intro OST (Extended)
Super Saiyan Future Trunks - Finish Skill~Super Saiyan Future Trunks|PHY~END||is7Lly4wan4|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Future Trunks Finish Skill OST (Extended)
Super Saiyan Future Trunks - Standby Skill~Super Saiyan Future Trunks|PHY~END||xgOXloGfSXI|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Future Trunks Standby Skill OST (Extended)
Super Saiyan Future Trunks - Intro~Super Saiyan Future Trunks|PHY~END||lH9K2vd9FQg|Dragon Ball Z Dokkan Battle: PHY LR Super Saiyan Future Trunks Intro OST (Extended)
Future Trunks - Active Skill~Future Trunks|INT||y5tHWCs5KOg|Dragon Ball Z Dokkan Battle: INT Future Trunks Active Skill OST (Extended)
Zamasu - Intro~Zamasu|PHY~END||j84-NdLkiiA|Dragon Ball Z Dokkan Battle: PHY Zamasu Intro OST (Extended)
Infinite Zamasu - Active Skill~Infinite Zamasu|TEQ~TEC||mJIMCXnUuWk|Dragon Ball Z Dokkan Battle: TEQ LR Infinite Zamasu Active Skill OST (Extended)
Fusion Zamasu - Intro~Fusion Zamasu|TEQ~TEC||fJPjFFVprBo|Dragon Ball Z Dokkan Battle: TEQ LR Fusion Zamasu Intro OST (Extended)
Vegito Blue - Active Skill~Vegito Blue|AGL~AGI||Fg8xgeAP7Hw|Dragon Ball Z Dokkan Battle: AGL LR Vegito Blue Active Skill OST (Extended)
Super Saiyan Blue Goku & Vegeta - Active Skill~Super Saiyan Blue Goku & Vegeta|AGL~AGI||ggeLtPM2Zco|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Blue Goku & Vegeta Active Skill OST (Extended)
Super Saiyan Blue Goku & Vegeta - Intro~Super Saiyan Blue Goku & Vegeta|AGL~AGI||EGA4vQd1Cyk|Dragon Ball Z Dokkan Battle: AGL LR Super Saiyan Blue Goku & Vegeta Intro OST (Extended)
Super Trunks - Active Skill~Super Trunks|TEQ~TEC||1ZH7KLwSfzY|Dragon Ball Z Dokkan Battle: TEQ Super Trunks Active Skill OST (Extended)
Omega Shenron - Revival~Omega Shenron|AGL~AGI||-rZBG4XhYJg|Dragon Ball Z Dokkan Battle: AGL LR Omega Shenron Revival OST (Extended)
Omega Shenron - Active Skill - 2~Omega Shenron|AGL~AGI||QoYJacK0lZY|Dragon Ball Z Dokkan Battle: AGL LR Omega Shenron Active Skill OST (Extended)
Omega Shenron - Intro - 2~Omega Shenron|AGL~AGI||up5agOJNzAQ|Dragon Ball Z Dokkan Battle: AGL LR Omega Shenron Intro OST (Extended)
Super Saiyan 4 Goku - Finish Skill~Super Saiyan 4 Goku|INT||HpWINRsyV9g|Dragon Ball Z Dokkan Battle: INT LR Super Saiyan 4 Goku Finish Skill OST (Extended)
Super Saiyan 4 Goku - Standby Skill~Super Saiyan 4 Goku|INT||2FtrpOIMokg|Dragon Ball Z Dokkan Battle: INT LR Super Saiyan 4 Goku Standby Skill OST (Extended)
Goku - Active Skill - 2~Goku|INT||rRj8Gie1nU0|Dragon Ball Z Dokkan Battle: INT LR Goku Active Skill OST (Extended)
Turles - Active Skill - 2~Turles|PHY~END||3Z5nqeeAw7M|Dragon Ball Z Dokkan Battle: PHY Turles Active Skill OST (Extended)
Turles - Intro - 2~Turles|PHY~END||vY8_T30x4r0|Dragon Ball Z Dokkan Battle: PHY Turles Intro OST (Extended)
Bulma - Active Skill~Bulma|STR~PUI||huTwB1-OnwY|Dragon Ball Z Dokkan Battle: STR LR Bulma Active Skill OST (Extended)
Bulma - Intro~Bulma|STR~PUI||5-p3aJv3jUs|Dragon Ball Z Dokkan Battle: STR LR Bulma Intro OST (Extended)
Piccolo Jr. - Active Skill~Piccolo Jr.|INT||VhsgMEFSZfo|Dragon Ball Z Dokkan Battle: INT Piccolo Jr. Active Skill OST (Extended)
Piccolo Jr. - Intro~Piccolo Jr.|INT||xLPe9dbC_kk|Dragon Ball Z Dokkan Battle: INT Piccolo Jr. Intro OST (Extended)
Goku - Finish Skill~Goku|TEQ~TEC||r064T5ae7Co|Dragon Ball Z Dokkan Battle: TEQ Goku Finish Skill OST (Extended)
Goku - Standby Skill~Goku|TEQ~TEC||ZUJ1RMd9JQY|Dragon Ball Z Dokkan Battle: TEQ Goku Standby Skill OST (Extended)
Goku - Intro~Goku|TEQ~TEC||kjCWjZ85l-0|Dragon Ball Z Dokkan Battle: TEQ Goku Intro OST (Extended)
Super Buu - Active Skill~Super Buu|AGL~AGI||-cITNMpA1y0|Dragon Ball Z Dokkan Battle: AGL LR Super Buu Active Skill OST (Extended)
Super Buu - Intro~Super Buu|AGL~AGI||hyaG7AgU39I|Dragon Ball Z Dokkan Battle: AGL LR Super Buu Intro OST (Extended)
Super Saiyan 2 Kale - Active Skill~Super Saiyan 2 Kale|AGL~AGI||I6ACZuMDSZ8|Dragon Ball Z Dokkan Battle: AGL Super Saiyan 2 Kale Active Skill OST (Extended)
SSJ ➜ SSJ2 Vegeta - Active Skill~SSJ ➜ SSJ2 Vegeta|TEQ~TEC||CLAtl5UKtfc|Dragon Ball Z Dokkan Battle: TEQ SSJ ➜ SSJ2 Vegeta Active Skill OST (Extended)
Super Saiyan God Goku - Active Skill - 2~Super Saiyan God Goku|PHY~END||dn19OZgqa_I|Dragon Ball Z Dokkan Battle: PHY Super Saiyan God Goku Active Skill OST (Extended)
Super Saiyan God Goku - Intro - 2~Super Saiyan God Goku|PHY~END||fi8WJXICCeo|Dragon Ball Z Dokkan Battle: PHY Super Saiyan God Goku Intro OST (Extended)
Super 17~Super 17|STR~PUI||GW-SMssuvss|Dragon Ball Z Dokkan Battle: STR Super 17 OST (Extended)
Gogeta Blue - Active Skill~Gogeta Blue|STR~PUI||eTD71wflm8g|Dragon Ball Z Dokkan Battle: STR LR Gogeta Blue Active Skill OST (Extended)
Vegito Blue - Active Skill - 2~Vegito Blue|TEQ~TEC||LD3_7OWyfWI|Dragon Ball Z Dokkan Battle: TEQ LR Vegito Blue Active Skill OST (Extended)
Kid Gohan - Active Skill~Kid Gohan|INT||lSgpxpXBE2I|Dragon Ball Z Dokkan Battle: INT LR Kid Gohan Active Skill OST (Extended)
Kid Gohan - Intro~Kid Gohan|INT||PvqCRJXubyM|Dragon Ball Z Dokkan Battle: INT LR Kid Gohan Intro OST (Extended)
Goku - Active Skill - 3~Goku|AGL~AGI||yIZZU7CMob4|Dragon Ball Z Dokkan Battle: AGL LR Goku Active Skill OST (Extended)
Goku - Intro - 2~Goku|AGL~AGI||Z5K8VNjjp-M|Dragon Ball Z Dokkan Battle: AGL LR Goku Intro OST (Extended)
Orange Piccolo - Active Skill~Orange Piccolo|TEQ~TEC||zz9PcVLmRSM|Dragon Ball Z Dokkan Battle: TEQ LR Orange Piccolo Active Skill OST (Extended)
Power Awakening Piccolo - Intro~Power Awakening Piccolo|TEQ~TEC||1Sqeniew-To|Dragon Ball Z Dokkan Battle: TEQ LR Power Awakening Piccolo Intro OST (Extended)
Gohan Beast - Active Skill - 3~Gohan Beast|PHY~END||zgvW4zvyMiE|Dragon Ball Z Dokkan Battle: PHY LR Gohan Beast Active Skill OST (Extended)
Ultimate Gohan - Intro - 2~Ultimate Gohan|PHY~END||qmfjjVFsiqg|Dragon Ball Z Dokkan Battle: PHY LR Ultimate Gohan Intro OST (Extended)
Super Saiyan Goku - Active Skill - 2~Super Saiyan Goku|STR~PUI||GhdhXPzBVyE|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan Goku Active Skill OST (Extended)
Yamcha - Active Skill~Yamcha|INT||akjVF9oRwWg|Dragon Ball Z Dokkan Battle: INT Yamcha Active Skill OST (Extended)
Yamcha - Intro~Yamcha|INT||D4U7zQWZbNM|Dragon Ball Z Dokkan Battle: INT Yamcha Intro OST (Extended)
Bardock - Active Skill~Bardock|TEQ~TEC||h1lIAPxb1As|Dragon Ball Z Dokkan Battle: TEQ Bardock Active Skill OST (Extended)
Bardock - Intro~Bardock|TEQ~TEC||QqHw50LkBoM|Dragon Ball Z Dokkan Battle: TEQ Bardock Intro OST (Extended)
Gamma 2 - Intro~Gamma 2|AGL~AGI||yBmAUAo7Wos|Dragon Ball Z Dokkan Battle: AGL Gamma 2 Intro OST (Extended)
Gamma 1 - Intro~Gamma 1|STR~PUI||TkunWKO-5EQ|Dragon Ball Z Dokkan Battle: STR Gamma 1 Intro OST (Extended)
Kid Goku - Active Skill - 2~Kid Goku|PHY~END||4KnRekY3GmQ|Dragon Ball Z Dokkan Battle: PHY Kid Goku Active Skill OST (Extended)
SSJ Goku - Active Skill~SSJ Goku|TEQ~TEC||hd3jf1xacoY|Dragon Ball Z Dokkan Battle: TEQ LR SSJ Goku Active Skill OST (Extended)
SSJ Goku - Revival~SSJ Goku|TEQ~TEC||1raaJ74U3SI|Dragon Ball Z Dokkan Battle: TEQ LR SSJ Goku Revival OST (Extended)
Tien - Active Skill - 2~Tien|INT||i8zNGAdtM-s|Dragon Ball Z Dokkan Battle: INT LR Tien Active Skill OST (Extended)
Dokkan Fest Pan - Active Skill~Dokkan Fest Pan|TEQ~TEC||vpV7GX9m7tk|Dragon Ball Z Dokkan Battle: TEQ Dokkan Fest Pan Active Skill OST (Extended)
Merged Zamasu - Active Skill~Merged Zamasu|INT||wOBGH3h_w2U|Dragon Ball Z Dokkan Battle: INT LR Merged Zamasu Active Skill OST (Extended)
Merged Zamasu - Intro~Merged Zamasu|INT||7NjwpY1H-FU|Dragon Ball Z Dokkan Battle: INT LR Merged Zamasu Intro OST (Extended)
Vegeta & Trunks - Active Skill~Vegeta & Trunks|INT||SZBV2Cvm5oM|Dragon Ball Z Dokkan Battle: INT LR Vegeta & Trunks Active Skill OST (Extended)
Vegeta & Trunks - Intro~Vegeta & Trunks|INT||EtQEXSwAw1I|Dragon Ball Z Dokkan Battle: INT LR Vegeta & Trunks Intro OST (Extended)
Golden Frieza - Active Skill~Golden Frieza|AGL~AGI||_YCkSea6I8w|Dragon Ball Z Dokkan Battle: AGL LR Golden Frieza Active Skill OST (Extended)
Golden Frieza - Intro~Golden Frieza|AGL~AGI||LBsFHhNiXqA|Dragon Ball Z Dokkan Battle: AGL LR Golden Frieza Intro OST (Extended)
Exchange SSB Goku & Vegeta - Active Skill~Exchange SSB Goku & Vegeta|INT||03gAD3gbvs0|Dragon Ball Z Dokkan Battle: INT Exchange SSB Goku & Vegeta Active Skill OST (Extended)
Exchange SSB Goku & Vegeta - Intro~Exchange SSB Goku & Vegeta|INT||mY2aJ4Ns7KY|Dragon Ball Z Dokkan Battle: INT Exchange SSB Goku & Vegeta Intro OST (Extended)
SSJ Goku & Gohan - Active Skill~SSJ Goku & Gohan|TEQ~TEC||HXLFc6rmQ_c|Dragon Ball Z Dokkan Battle: TEQ LR SSJ Goku & Gohan Active Skill OST (Extended)
Exchange SSJ Goku & SSJ Gohan - Active Skill~Exchange SSJ Goku & SSJ Gohan|STR~PUI||4TZmLE0Pqv0|Dragon Ball Z Dokkan Battle: STR Exchange SSJ Goku & SSJ Gohan Active Skill OST (Extended)
Transforming Cell - Active Skill~Transforming Cell|AGL~AGI||nXCr3DCpdN8|Dragon Ball Z Dokkan Battle: AGL Transforming Cell Active Skill OST (Extended)
Exchange LR Goku & Piccolo - Active Skill~Exchange LR Goku & Piccolo|PHY~END||DazYcn3S0UE|Dragon Ball Z Dokkan Battle: PHY Exchange LR Goku & Piccolo Active Skill OST (Extended)
Raditz - Active Skill~Raditz|PHY~END||zQfgYCgUWzY|Dragon Ball Z Dokkan Battle: PHY Raditz Active Skill OST (Extended)
Majin Vegeta - Active Skill~Majin Vegeta|INT||vmggWC9wttw|Dragon Ball Z Dokkan Battle: INT Majin Vegeta Active Skill OST (Extended)
Majin Vegeta - Intro~Majin Vegeta|INT||zhuI-RlRM00|Dragon Ball Z Dokkan Battle: INT Majin Vegeta Intro OST (Extended)
Captain Ginyu~Captain Ginyu|AGL~AGI||HZMGbd1UO_g|Dragon Ball Z Dokkan Battle - AGL Captain Ginyu OST (Extended)
Kid Buu~Kid Buu|STR~PUI||LgOf_XFVtzA|Dragon Ball Z Dokkan Battle - STR Kid Buu OST (Extended)
SSJ2 ➜ SSJ3 Goku~SSJ2 ➜ SSJ3 Goku|PHY~END||rqKzs3Htf8c|Dragon Ball Z Dokkan Battle - PHY SSJ2 ➜ SSJ3 Goku OST (Extended)
Future Gohan & Trunks~Future Gohan & Trunks|AGL~AGI||ft_Hf2OQ9kg|Dragon Ball Z Dokkan Battle - AGL LR Future Gohan & Trunks OST (Extended)
Future Androids 17 & 18~Future Androids 17 & 18|TEQ~TEC||5SMvgoPWc1k|Dragon Ball Z Dokkan Battle - TEQ Future Androids 17 & 18 OST (Extended)
Saiyan Saga Kaioken Goku~Saiyan Saga Kaioken Goku|PHY~END||1bkGgCoVOQI|Dragon Ball Z Dokkan Battle - PHY LR Saiyan Saga Kaioken Goku OST (Extended)
Transforming Super Saiyan Trunks~Transforming Super Saiyan Trunks|AGL~AGI||lwR6kQsHYno|Dragon Ball Z Dokkan Battle - AGL Transforming Super Saiyan Trunks OST (Extended)
Hit & SSG Goku~Hit & SSG Goku|STR~PUI||nGket80CclM|Dragon Ball Z Dokkan Battle - STR LR Hit & SSG Goku OST (Extended)
Caulifla & Kale / SSJ2 Kefla~Caulifla & Kale / SSJ2 Kefla|TEQ~TEC||nqL9YFQIXvw|Dragon Ball Z Dokkan Battle - TEQ Caulifla & Kale / SSJ2 Kefla OST (Extended)
Krillin & Gohan~Krillin & Gohan|AGL~AGI||mge7892ZLh0|Dragon Ball Z Dokkan Battle - AGL LR Krillin & Gohan OST (Extended)
Vegeta & Goku~Vegeta & Goku|INT||_nKN_9WL2aQ|Dragon Ball Z Dokkan Battle - INT LR Vegeta & Goku OST (Extended)
Full Power Frieza~Full Power Frieza|AGL~AGI||lCOQx1r19P4|Dragon Ball Z Dokkan Battle - AGL LR Full Power Frieza OST (Extended)
Super Saiyan Namek Goku - 2~Super Saiyan Namek Goku|INT||53Fkx9vY9g8|Dragon Ball Z Dokkan Battle - INT LR Super Saiyan Namek Goku OST (Extended)
Super Vegeta~Super Vegeta|STR~PUI||5CRU90mOhp4|Dragon Ball Z Dokkan Battle - STR Super Vegeta OST (Extended)
Mercenary Tao~Mercenary Tao|STR~PUI||KmtvwsB9OSY|Dragon Ball Z Dokkan Battle - STR LR Mercenary Tao OST (Extended)
Super Janemba~Super Janemba|PHY~END||BGRAgMKt9jI|Dragon Ball Z Dokkan Battle - PHY LR Super Janemba OST (Extended)
Super Gogeta~Super Gogeta|TEQ~TEC||XBWnAPdgXNs|Dragon Ball Z Dokkan Battle - TEQ LR Super Gogeta OST (Extended)
Goku & Piccolo~Goku & Piccolo|INT||kUrcGj_9IHA|Dragon Ball Z Dokkan Battle - INT LR Goku & Piccolo OST (Extended)
Gohan Kid~Gohan Kid|AGL~AGI||8Q8RdYGXPJ0|Dragon Ball Z Dokkan Battle - AGL Gohan Kid OST (Extended)
Super 17 - 2~Super 17|TEQ~TEC||OvEB-7pF6OY|Dragon Ball Z Dokkan Battle - TEQ LR Super 17 OST (Extended)
Super Saiyan GT Goku~Super Saiyan GT Goku|PHY~END||xAKHvj-kgAw|Dragon Ball Z Dokkan Battle - PHY Super Saiyan GT Goku OST (Extended)
Super Saiyan GT Vegeta~Super Saiyan GT Vegeta|INT||fgM4h5mbaTE|Dragon Ball Z Dokkan Battle - INT Super Saiyan GT Vegeta OST (Extended)
Tapion & Minotia~Tapion & Minotia|STR~PUI||hMlZ8sCSGsU|Dragon Ball Z Dokkan Battle - STR LR Tapion & Minotia OST (Extended)
Videl~Videl|STR~PUI||U3ij2rTDwH0|Dragon Ball Z Dokkan Battle - STR Videl OST (Extended)
Legendary Super Saiyan Broly~Legendary Super Saiyan Broly|INT||tDHptll68w4|Dragon Ball Z Dokkan Battle - INT Legendary Super Saiyan Broly OST (Extended)
Super Saiyan Blue Evolution Vegeta~Super Saiyan Blue Evolution Vegeta|INT||sBpD9GxO3DM|Dragon Ball Z Dokkan Battle - INT LR Super Saiyan Blue Evolution Vegeta OST (Extended)
Ultra Instinct Goku~Ultra Instinct Goku|AGL~AGI||emAvCjR2J4c|Dragon Ball Z Dokkan Battle - AGL LR Ultra Instinct Goku OST (Extended)
Transforming Janemba~Transforming Janemba|TEQ~TEC||9JvB0K0BBIc|Dragon Ball Z Dokkan Battle - TEQ Transforming Janemba OST (Extended)
Pikkon - Active Skill - 2~Pikkon|AGL~AGI||vldEz6D6OV4|Dragon Ball Z Dokkan Battle - AGL Pikkon Active Skill OST (Extended)
Super Saiyan 2 Gohan~Super Saiyan 2 Gohan|TEQ~TEC||Q7sK3vDJ60M|Dragon Ball Z Dokkan Battle - TEQ LR Super Saiyan 2 Gohan OST (Extended)
Super Saiyan 4 Gogeta~Super Saiyan 4 Gogeta|INT||JGChZDL6SQQ|Dragon Ball Z Dokkan Battle - INT Super Saiyan 4 Gogeta OST (Extended)
Transforming Golden Frieza (Angel)~Transforming Golden Frieza (Angel)|PHY~END||GPlV85tzQMQ|Dragon Ball Z Dokkan Battle - PHY Transforming Golden Frieza (Angel) OST (Extended)
Super Saiyan 2 Vegeta (Angel)~Super Saiyan 2 Vegeta (Angel)|PHY~END||zzzirIPqtbE|Dragon Ball Z Dokkan Battle - PHY LR Super Saiyan 2 Vegeta (Angel) OST (Extended)
Buuhan~Buuhan|PHY~END||KpZPjGobtA4|Dragon Ball Z Dokkan Battle - PHY LR Buuhan OST (Extended)
Super Vegito~Super Vegito|STR~PUI||8AYlJNELxIw|Dragon Ball Z Dokkan Battle - STR LR Super Vegito OST (Extended)
Transforming Ultimate Gohan~Transforming Ultimate Gohan|TEQ~TEC||dB0kR742Ge4|Dragon Ball Z Dokkan Battle - TEQ Transforming Ultimate Gohan OST (Extended)
Transforming Kefla~Transforming Kefla|STR~PUI||6CLsRP0W4Dk|Dragon Ball Z Dokkan Battle - STR Transforming Kefla OST (Extended)
Transforming Buu~Transforming Buu|TEQ~TEC||5YLRn1-REiI|Dragon Ball Z Dokkan Battle - TEQ Transforming Buu OST (Extended)
Transforming Gotenks~Transforming Gotenks|INT||rzbWCieEn8A|Dragon Ball Z Dokkan Battle - INT Transforming Gotenks OST (Extended)
Bardock~Bardock|AGL~AGI||GvUA2aMjLm0|Dragon Ball Z Dokkan Battle - AGL Bardock OST (Extended)
Beerus~Beerus|PHY~END||wNL6aD_ap5s|Dragon Ball Z Dokkan Battle - PHY Beerus OST (Extended)
Majin Vegeta~Majin Vegeta|TEQ~TEC||LA1fyuvACN0|Dragon Ball Z Dokkan Battle - TEQ Majin Vegeta OST (Extended)
Super Saiyan 3 Angel Goku~Super Saiyan 3 Angel Goku|INT||d3NJjYKUcjs|Dragon Ball Z Dokkan Battle - INT Super Saiyan 3 Angel Goku OST (Extended)
Super Saiyan Blue Kaioken Goku~Super Saiyan Blue Kaioken Goku|STR~PUI||GO8IEewbvUw|Dragon Ball Z Dokkan Battle - STR Super Saiyan Blue Kaioken Goku OST (Extended)
Android 13~Android 13|AGL~AGI||iC06GN2jeHs|Dragon Ball Z Dokkan Battle - AGL Android 13 OST (Extended)
Cooler~Cooler|STR~PUI||zQ1hTsfCcA4|Dragon Ball Z Dokkan Battle - STR Cooler OST (Extended)
Future Gohan~Future Gohan|INT||lwQxtszihmc|Dragon Ball Z Dokkan Battle - INT Future Gohan OST (Extended)
Androids~Androids|PHY~END||1HDFZBm3hmY|Dragon Ball Z Dokkan Battle - PHY LR Androids OST (Extended)
Cell~Cell|INT||YXOTQ1qzwHQ|Dragon Ball Z Dokkan Battle - INT LR Cell OST (Extended)
Super Saiyan 2 Gohan - 2~Super Saiyan 2 Gohan|AGL~AGI||_1jd7insG7U|Dragon Ball Z Dokkan Battle - AGL LR Super Saiyan 2 Gohan OST (Extended)
Piccolo - Active Skill~Piccolo|PHY~END||krebMFRhBvk|Dragon Ball Z Dokkan Battle: PHY Piccolo Active Skill OST (Extended)
Broly - Active Skill - 2~Broly|TEQ~TEC||E0BGA2TkuEU|Dragon Ball Z Dokkan Battle: TEQ LR Broly Active Skill OST (Extended)
Gohan & Goten~Gohan & Goten|TEQ~TEC||ZdQO7y49txQ|Dragon Ball Z Dokkan Battle - TEQ LR Gohan & Goten OST (Extended)
SSJ Namek Goku~SSJ Namek Goku|STR~PUI||SJ73CQQQJ1o|Dragon Ball Z Dokkan Battle - STR SSJ Namek Goku OST (Extended)
Transforming Zamasu - Active Skill~Transforming Zamasu|AGL~AGI||lPmDVSBlg6k|Dragon Ball Z Dokkan Battle: AGL Transforming Zamasu Active Skill OST (Extended)
Transforming Future Trunks~Transforming Future Trunks|TEQ~TEC||PqqEuTHiee4|Dragon Ball Z Dokkan Battle - TEQ Transforming Future Trunks OST (Extended)
Hit~Hit|TEQ~TEC||9AlGQk-Mkzw|Dragon Ball Z Dokkan Battle - TEQ Hit OST (Extended)
Transforming Super Saiyan Blue Vegeta Skill~Transforming Super Saiyan Blue Vegeta Skill|PHY~END||BjpiMok3SOw|Dragon Ball Z Dokkan Battle: PHY Transforming Super Saiyan Blue Vegeta Skill OST (Extended)
Kid Goku~Kid Goku|INT||pP2wwPcqFrQ|Dragon Ball Z Dokkan Battle: INT Kid Goku OST (Extended)
Majuub~Majuub|TEQ~TEC||JeP1qf0K8tg|Dragon Ball Z Dokkan Battle: TEQ LR Majuub OST (Extended)
Super Saiyan 4 Vegeta - Active Skill~Super Saiyan 4 Vegeta|STR~PUI||oBPN4rDWqKo|Dragon Ball Z Dokkan Battle: STR LR Super Saiyan 4 Vegeta Active Skill OST (Extended)
Full Power Broly~Full Power Broly|PHY~END||OU_lxQa2ccc|Dragon Ball Z Dokkan Battle: PHY Full Power Broly OST (Extended)
Gogeta Blue~Gogeta Blue|AGL~AGI||-K3aeYCr2yE|Dragon Ball Z Dokkan Battle - AGL Gogeta Blue OST (Extended)
Metal Cooler~Metal Cooler|AGL~AGI||_bYXEJJvE68|Dragon Ball Z Dokkan Battle: AGL Metal Cooler OST (Extended)
Transforming Super Buu~Transforming Super Buu|STR~PUI||wrHXYO5WmRE|Dragon Ball Z Dokkan Battle - STR Transforming Super Buu OST (Extended)
Transforming Frieza~Transforming Frieza|TEQ~TEC||gVDj8pBOPEg|Dragon Ball Z Dokkan Battle - TEQ Transforming Frieza OST (Extended)
Transforming Goku~Transforming Goku|AGL~AGI||Q95PWUHsSF4|Dragon Ball Z Dokkan Battle - AGL Transforming Goku OST (Extended)
Android 17~Android 17|PHY~END||VKHXXwqfjnM|Dragon Ball Z Dokkan Battle - PHY Android 17 OST (Extended)
SSJ4 Full Power Goku / LR SSJ4 Goku~SSJ4 Full Power Goku / LR SSJ4 Goku|TEQ~TEC||CnBIpayMY1w|Dragon Ball Z Dokkan Battle: TEQ SSJ4 Full Power Goku / LR SSJ4 Goku OST (Extended)
Full Power Super Saiyan 4 Goku Field~Full Power Super Saiyan 4 Goku Field|TEQ~TEC||RztRgmW2jSA|Dragon Ball Z Dokkan Battle - TEQ Full Power Super Saiyan 4 Goku Field OST (Extended)
Future Gohan - Phase 2~Future Gohan|PHY~END||_DT-CjF8kiA|Dragon Ball Z Dokkan Battle - PHY Future Gohan Phase 2 OST (Extended)
Future Gohan - Phase 1~Future Gohan|PHY~END||8V8CIXwv39w|Dragon Ball Z Dokkan Battle - PHY Future Gohan Phase 1 OST (Extended)
SSBE Vegeta~SSBE Vegeta|AGL~AGI||N3Gd8foI6M8|Dragon Ball Z Dokkan Battle - AGL SSBE Vegeta OST (Extended)
Turles~Turles|AGL~AGI||oEPOd8pflcI|Dragon Ball Z Dokkan Battle - AGL Turles OST (Extended)
Ultra Instinct Goku - 2~Ultra Instinct Goku|INT||39GxjJvql74|Dragon Ball Z Dokkan Battle - INT Ultra Instinct Goku OST (Extended)
Super Saiyan Rose Goku Black~Super Saiyan Rose Goku Black|STR~PUI||X1va_wbKvLo|Dragon Ball Z Dokkan Battle - STR Super Saiyan Rose Goku Black OST (Extended)
Vegito Blue~Vegito Blue|TEQ~TEC||Z-KKis2jF8k|Dragon Ball Z Dokkan Battle - TEQ Vegito Blue OST (Extended)
Tapion (Hirudegarn)~Tapion (Hirudegarn)|AGL~AGI||joYbeBjx8cM|Dragon Ball Z Dokkan Battle - AGL Tapion (Hirudegarn) OST (Extended)
Angel Golden Frieza~Angel Golden Frieza|INT||zWflynrS2Cc|Dragon Ball Z Dokkan Battle - INT Angel Golden Frieza OST (Extended)
Omega Shenron~Omega Shenron|PHY~END||O90l6Glne-4|Dragon Ball Z Dokkan Battle - PHY Omega Shenron OST (Extended)
Super Saiyan 4 Gogeta - 2~Super Saiyan 4 Gogeta|TEQ~TEC||tknIlAaVF3I|Dragon Ball Z Dokkan Battle - TEQ Super Saiyan 4 Gogeta OST (Extended)
Super Saiyan 4 Vegeta~Super Saiyan 4 Vegeta|AGL~AGI||HUdf9TglMKQ|Dragon Ball Z Dokkan Battle - AGL Super Saiyan 4 Vegeta OST (Extended)
Super Saiyan 4 Goku~Super Saiyan 4 Goku|STR~PUI||KTWoxXaODeY|Dragon Ball Z Dokkan Battle - STR Super Saiyan 4 Goku OST (Extended)
Arale~Arale|PHY~END||Wknfe5bDnX0|Dragon Ball Z Dokkan Battle - PHY Arale OST (Extended)
Goku Black~Goku Black|PHY~END||tnlKSmwdpDo|Dragon Ball Z Dokkan Battle - PHY Goku Black OST (Extended)
Omega Shenron - 2~Omega Shenron|STR~PUI||zkQttoMwGHc|Dragon Ball Z Dokkan Battle - STR Omega Shenron OST (Extended)
` }
  ];
  const songs = {};
  for (const c of CATS) {
    c.l.trim().split('\n').forEach((line, i) => {
      const [t, af, y, yt, yo] = line.split('|');
      // « Artiste~variantes ft. Invité 1, Invité 2 » : chaque invité trouvé rapporte un point de plus
      const [a, ft] = af.split(/\s+ft\.\s+/);
      const ts = t.split('~'), as = a.split('~');
      const o = songs[c.k + '.' + i] = { id: c.k + '.' + i, t: ts[0], ta: ts.slice(1), a: as[0], aa: as.slice(1), y: +y || null, c: c.k };
      if (ft) o.ft = ft.split(/\s*,\s*/).filter(Boolean);
      if (yt) o.yt = yt.trim(); // extrait joué depuis YouTube (identifiant de vidéo)
      if (yo) o.yo = yo.trim(); // titre d'origine de la vidéo (affiché à l'hôte pour corriger)
      if (c.b) o.b = 1;        // il faut les deux (titre ET artiste) dans la même réponse
    });
    delete c.l;
  }
  const Chansons = {
    CATS,
    get: id => songs[id],
    // sans choix de catégorie : tout sauf les catégories « à part » (solo), à choisir exprès
    ids: cats => Object.keys(songs).filter(id => (!cats || !cats.length) ? !(CATS.find(c => c.k === songs[id].c) || {}).solo : cats.includes(songs[id].c)),
    cat: k => CATS.find(c => c.k === k)
  };
  root.Chansons = Chansons;
  if (typeof module !== 'undefined') module.exports = Chansons;
})(typeof window !== 'undefined' ? window : globalThis);
