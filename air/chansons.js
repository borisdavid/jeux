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
L'Aigle noir|Barbara|1970` },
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
Africa|Rose Laurens|1982` },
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
Aïcha|Khaled|1996
Didi|Khaled|1992
Lucie|Pascal Obispo~Obispo|1996
Moi... Lolita~Moi Lolita|Alizée|2000
J'en ai marre|Alizée|2003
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
Au soleil|Jenifer|2004` },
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
Désolé|Sexion d'Assaut|2012
Habibi|Tayc|2021
Sur ma route|Black M|2014
Ton visage|Fréro Delavega|2014
Un homme debout|Claudio Capéo~Capéo|2016
La Thune|Angèle|2018
Tout va bien|Orelsan|2021
Ma meilleure ennemie|Stromae~Pomme|2024` },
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
Bande organisée|Jul~13'Organisé|2020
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
J'suis QLF|PNL|2015` },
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
Can't Take My Eyes Off You|Frankie Valli|1967` },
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
Gimme Hope Jo'anna|Eddy Grant|1988` },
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
Gangsta's Paradise|Coolio|1995
No Diggity|Blackstreet|1996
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
What's Up?~What's Up|4 Non Blondes|1993` },
    { k: 'i00', nom: 'Tubes 2000', e: '🎧', l: `
Crazy in Love|Beyoncé~Beyonce|2003
Single Ladies (Put a Ring on It)~Single Ladies|Beyoncé~Beyonce|2008
Toxic|Britney Spears~Britney|2003
Hey Ya!~Hey Ya|OutKast|2003
In da Club|50 Cent|2003
Umbrella|Rihanna|2007
Mr. Brightside~Mister Brightside|The Killers~Killers|2003
Seven Nation Army|The White Stripes~White Stripes|2003
Crazy|Gnarls Barkley|2006
Hips Don't Lie|Shakira|2006
Whenever, Wherever|Shakira|2001
Poker Face|Lady Gaga~Gaga|2008
Bad Romance|Lady Gaga~Gaga|2009
I Gotta Feeling|The Black Eyed Peas~Black Eyed Peas|2009
Where Is the Love?~Where Is the Love|The Black Eyed Peas~Black Eyed Peas|2003
Lose Yourself|Eminem|2002
Without Me|Eminem|2002
Yeah!~Yeah|Usher|2004
Can't Get You Out of My Head|Kylie Minogue~Kylie|2001
Clocks|Coldplay|2002
Viva la Vida|Coldplay|2008
Rehab|Amy Winehouse|2006
Valerie|Mark Ronson~Amy Winehouse|2007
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
Sexy Bitch|David Guetta~Akon|2009
Chasing Cars|Snow Patrol|2006` },
    { k: 'i10', nom: 'Tubes 2010-2020', e: '🔥', l: `
Rolling in the Deep|Adele|2010
Someone Like You|Adele|2011
Hello|Adele|2015
Uptown Funk|Mark Ronson~Bruno Mars|2014
Happy|Pharrell Williams~Pharrell|2013
Get Lucky|Daft Punk~Pharrell Williams|2013
Shape of You|Ed Sheeran~Sheeran|2017
Perfect|Ed Sheeran~Sheeran|2017
Blinding Lights|The Weeknd~Weeknd|2019
Despacito|Luis Fonsi~Daddy Yankee|2017
Shake It Off|Taylor Swift~Taylor|2014
Bad Guy|Billie Eilish~Billie|2019
Levitating|Dua Lipa|2020
Don't Start Now|Dua Lipa|2019
Wake Me Up|Avicii|2013
Levels|Avicii|2011
Titanium|David Guetta~Sia|2011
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
Lean On|Major Lazer~DJ Snake|2015
Sorry|Justin Bieber~Bieber|2015
Moves like Jagger|Maroon 5|2011
Somebody That I Used to Know|Gotye|2011
Stay with Me|Sam Smith|2014
As It Was|Harry Styles|2022
Flowers|Miley Cyrus|2023
Wrecking Ball|Miley Cyrus|2013
Roar|Katy Perry|2013
Firework|Katy Perry|2010
Diamonds|Rihanna|2012
Cheap Thrills|Sia|2016
Señorita~Senorita|Shawn Mendes~Camila Cabello|2019` },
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
Shallow|A Star Is Born~Lady Gaga|2018
This Is Me|The Greatest Showman~Greatest Showman|2017
City of Stars|La La Land|2016
Happy|Moi, moche et méchant~Despicable Me~Pharrell|2013
Can't Stop the Feeling!~Can't Stop the Feeling|Les Trolls~Trolls~Justin Timberlake|2016
Le Bleu Lumière~How Far I'll Go|Vaiana~Moana|2016
Supercalifragilisticexpialidocious|Mary Poppins|1964
Partir là-bas~Part of Your World|La Petite Sirène~Petite Sirène|1989
Les Rois du monde|Roméo et Juliette|2000
Le Temps des cathédrales|Notre-Dame de Paris|1998
Mamma Mia|Mamma Mia!~ABBA|2008
Le Tourbillon de la vie|Jules et Jim~Jeanne Moreau|1962
Remember Me|Coco|2017` },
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
Bailando|Enrique Iglesias~Iglesias|2014
Danza Kuduro|Don Omar~Lucenzo|2010
Waka Waka (This Time for Africa)~Waka Waka|Shakira|2010
La Bamba|Ritchie Valens~Los Lobos|1958
Désenchantée|Kate Ryan|2002
Daddy DJ|Daddy DJ|2000
Yaka Dansé~Yaka danser|Raft|1987
Il jouait du piano debout|France Gall|1980
La Chenille|La Bande à Basile~Bande à Basile|1979
Despacito|Luis Fonsi~Daddy Yankee|2017
Pump It|The Black Eyed Peas~Black Eyed Peas|2005
Calabria 2007~Calabria|Enur~Natasja|2007
Zumba|Don Omar|2011
Alane|Wes|1997
Mi Gente|J Balvin~Balvin|2017
Shalala Lala~Shalala lala|Vengaboys|2000
We're Going to Ibiza~We're Going to Ibiza!|Vengaboys|1999
I Like to Move It|Reel 2 Real|1993
Freed from Desire|Gala|1996` }
  ];
  const songs = {};
  for (const c of CATS) {
    c.l.trim().split('\n').forEach((line, i) => {
      const [t, a, y] = line.split('|');
      const ts = t.split('~'), as = a.split('~');
      songs[c.k + '.' + i] = { id: c.k + '.' + i, t: ts[0], ta: ts.slice(1), a: as[0], aa: as.slice(1), y: +y || null, c: c.k };
    });
    delete c.l;
  }
  const Chansons = {
    CATS,
    get: id => songs[id],
    ids: cats => Object.keys(songs).filter(id => !cats || !cats.length || cats.includes(songs[id].c)),
    cat: k => CATS.find(c => c.k === k)
  };
  root.Chansons = Chansons;
  if (typeof module !== 'undefined') module.exports = Chansons;
})(typeof window !== 'undefined' ? window : globalThis);
