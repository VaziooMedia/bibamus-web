# BibaPlay : jeux et défis entre amis

> **Statut : « Pile ou face » EN LIGNE le 2026-12-29** (PR 620 de bibamus-web, déploiement vert). **Predict** est en ligne depuis longtemps (voir plus bas). **« Désigner quelqu'un » (la roue) : EN LIGNE le 2026-12-29** (PR 622, déploiement vert). **Corrections de la roue du 2026-12-29 à 17:27 (cercle agrandi, choix en bas, décor allégé, nombre de joueurs) : écrites et simulées en local, pas encore en ligne.**
> Dernière mise à jour : 2026-12-29 (**BibaPlay, roue : cercle agrandi, choix flèche / bouteille tout en bas, sous-cercle et petits traits retirés, option « nombre de joueurs » qui divise le cercle en portions ; écrit et simulé en local, pas encore en ligne** : voir « Désigner quelqu'un (la roue) ») ; 2026-12-29 (**BibaPlay : roue « Désigner quelqu'un », flèche ou bouteille au choix qui tourne et s'arrête sur une personne ; EN LIGNE le 2026-12-29, PR 622, déploiement vert** : voir « Désigner quelqu'un (la roue) » plus bas) ; 2026-12-29 (**BibaPlay : jeu « Pile ou face », une pièce 3D lancée au hasard ; EN LIGNE le 2026-12-29, PR 620, déploiement vert** : voir « Pile ou face » plus bas).

BibaPlay est la page d'accueil de la plateforme de jeux (`BibaPlayHubScreen`, écran `games`, ouvert par la tuile BibaPlay de l'accueil). Elle liste les jeux, chacun avec sa carte : **Predict**, **Pile ou face** (depuis le 2026-12-29, en ligne, PR 620), **Désigner quelqu'un** (la roue ; 2026-12-29, en ligne, PR 622), puis la carte grisée « D'autres jeux : Bientôt ».

## Predict (pronostics sportifs entre amis)

Écrans dans `PredictScreens.jsx`, données dans `predictGames.js` ; base : table `predict_games` (voir `DATABASE.md`, « Jeux », et `SECURITY.md`). Non détaillé ici.

## Pile ou face

### La demande

Mehdi, le 2026-12-29 à 16:46 : « Travaillons un peu sur BibaPlay. Es-tu capable de créer une pièce de monnaie, qui simule un pile ou face aléatoire ? Tu peux mettre le « B » de Bibamus sur une face et la bouteille + éclats sur l'autre face. »

Réponses de Mehdi aux cinq questions (2026-12-29, 16:57) : « 1 - Face = « B » », « 2 - okay », « 3 - oui », « 4 - oui », « 5 - oui ». **La première réponse a inversé ma proposition** : **Face = le B, Pile = la bouteille et les éclats.**

### Ce qui est construit (EN LIGNE le 2026-12-29, PR 620, déploiement vert, après « Pousse et fusionne » de Mehdi à 17:01)

- **Où** : BibaPlay > carte **« Pile ou face »** (sous Predict, même taille et même présentation ; petite pièce à l'effigie du B à gauche ; sous-titre « Lance une pièce, le hasard décide »). Elle ouvre l'écran **`coinFlip`** (`CoinFlipScreen.jsx` ; retour vers `games` ; ajouté à la liste des écrans connus de `App.jsx`).
- **L'écran** : le titre « Pile ou face » (même présentation que Predict : rond de 46 px avec une mini pièce, titre en Urbanist 800 de 26 px) et **la pièce, seule, au milieu**. Aucun autre texte avant le premier lancer, aucun bouton.
- **Lancer** : on **touche la pièce** (ou, au clavier, Entrée ou Espace). Elle s'envole (130 px, un peu plus grande en haut), tourne en 3D (8 à 13 demi-tours, au hasard), se balance un peu de côté, retombe avec un petit rebond ; son ombre au sol rétrécit quand elle monte. **Durée 1,7 s.** Un toucher pendant le vol est ignoré. Après l'arrivée, on peut relancer tout de suite.
- **Les deux faces** (`CoinFaceArt`, dessin vectoriel) : fond bleu nuit `#0D1B2A` un peu éclairci au centre, anneau vert fluo `#39FF66` au bord et fin anneau intérieur plus pâle.
  - **Face : le « B » de Bibamus** en vert fluo (le B du logo, tracé `LOGO_B`), 96 sur 200 de haut. C'est la face visible au repos.
  - **Pile : la bouteille en vert fluo et les trois éclats en blanc `#F2F2E8`** (comme dans les icônes de l'app), 136 sur 200 de haut.
  - **La tranche** : 15 disques empilés (14 px d'épaisseur) en deux verts qui alternent, ce qui donne une tranche striée comme une vraie pièce. Diamètre de la pièce : 190 px. Au repos, la pièce est un peu inclinée vers l'arrière (14°) pour qu'on voie son épaisseur.
- **Le résultat** : le mot **« Pile »** ou **« Face »**, en vert fluo, apparaît sous la pièce à l'arrivée (rien avant). `role="status"` pour les lecteurs d'écran.
- **Le tirage** (`src/coinFlip.js`) : **un seul bit, tiré avec `crypto.getRandomValues`** (le générateur sécurisé du système ; repli sur `Math.random` s'il n'existe pas) : pile et face sont exactement équiprobables et un lancer ne dépend pas du précédent. **Le résultat est décidé avant l'animation** : on calcule le nombre de demi-tours qui amène la pièce sur ce résultat (pair si la face dessus est déjà la bonne, impair sinon). L'aspect du vol est au hasard, jamais le résultat.
- **Mouvement réduit** (réglage du système) : pas de vol ni de rotation animée, le résultat s'affiche au bout d'un quart de seconde.
- **Rien n'est gardé ni envoyé** : pas de base de données, pas de compteur, pas de synchronisation entre joueurs ; le jeu vit entièrement sur le téléphone.
- **Fichiers** : `src/coinFlip.js` (tirage), `src/components/CoinFlipScreen.jsx` (écran, `CoinFaceArt`, `CoinFaceDisc`), `src/components/BibaPlayHubScreen.jsx` (carte), `src/components/BibamusLogo.jsx` (exporte maintenant `LOGO_B`, `LOGO_BOTTLE` et `LOGO_RAYS`), `src/App.jsx` (écran).
- **Pour Safari (iPhone)** : la pièce est un `div role="button"` (pas un `button`, qui aplatit la 3D dans Safari), sans opacité ni `overflow` sur la chaîne 3D, avec `-webkit-backface-visibility`.

### Choix de Claude

- (pf1) **[validé : « 1 - Face = « B » »]** **Face = le B, Pile = la bouteille et les éclats** (Mehdi avait dit « le B sur une face » et « la bouteille sur l'autre » sans dire laquelle est « pile » ; j'avais proposé Pile = B, il a répondu l'inverse et c'est ce qui est construit).
- (pf2) **[validé : « 2 - okay »]** **Le mot « Pile » ou « Face » affiché sous la pièce à l'arrivée** (pas demandé : la pièce suffirait à la montrer).
- (pf3) **[validé : « 3 - oui »]** **On lance en touchant la pièce**, sans bouton ni phrase d'aide (Mehdi préfère les gestes naturels et peu de texte).
- (pf4) **[validé : « 4 - oui »]** **L'allure de la pièce** : bleu nuit, anneau et tranche vert fluo, pas dorée ou argentée.
- (pf5) **[validé : « 5 - oui »]** **La carte du hub** : titre « Pile ou face », sous-titre « Lance une pièce, le hasard décide », une mini pièce à l'effigie du B comme icône (pas d'icône inventée).
- (pf6) **[non discuté, laissé tel quel]** **Rien en plus** : pas de compteur de lancers, pas d'historique, pas de choix « pile ou face » avant le lancer, pas de son ni de vibration, pas de lancer partagé entre amis.

### Simulation (2026-12-29, 17:05 à 17:20)

- **Le tirage** (`probe-cf2`, 7 contrôles, refaits après l'inversion) : sur **400 000 tirages, pile = 49,98 %** ; même face deux fois de suite : 50,03 % ; après un pile : pile 50,01 % et après une face : pile 49,94 % ; le repli sans `crypto` donne aussi 50 % ; le nombre de demi-tours est toujours de la bonne parité, entre 8 et 13.
- **L'écran** (`probe-cf1`, 20 contrôles, en 390 et 320 px) : la carte est sous Predict, de même largeur et même hauteur, dans l'ordre Predict / Pile ou face / D'autres jeux ; l'écran n'a aucun texte autre que le titre avant le premier lancer ; la pièce fait 190 px, centrée ; au repos le B (Face) est dessus ; un second toucher en vol ne relance pas ; pas de mot avant l'atterrissage ; **sur 14 lancers de suite, le mot, la rotation de la pièce et ce qu'on voit à l'écran (présence ou non des éclats blancs) sont toujours d'accord** et les deux faces sortent ; Entrée et Espace lancent ; le retour ramène à la liste ; en mouvement réduit le résultat arrive en moins d'une demi-seconde et reste cohérent ; en 320 px : pas de débordement, la pièce en l'air reste sous le titre et le mot est au-dessus de la barre du bas ; aucune erreur de page. **J'ai regardé les captures (les deux faces avec leur mot, après l'inversion) et une vidéo du lancer.** Build OK.
- **Pas essayé sur un vrai iPhone** ni dans Safari (la simulation tourne dans Chrome) : le rendu 3D, la fluidité et la tranche de la pièce restent à voir sur le téléphone de Mehdi.

## Désigner quelqu'un (la roue)

### La demande

Mehdi, le 2026-12-29 à 17:03 : « Nous pouvons faire maintenant une flèche qui tourne dans une roue pour désigner une personne autour du telephone. Toujours sur le thème du hasard. Pourquoi pas faire 2 « flèches ». Une en forme de flèche. Une en forme de bouteille. L'utilisateur pourra choisir entre les deux. »

Corrections de Mehdi (2026-12-29, 17:27), faites après la mise en ligne de la première version : « Tu peux agrandir le cercle qui entour la flèche/bouteille. On est encore loin des bords. Tu peux mettre + d'espace entre le cercle et les 2 icônes de choix flèche/bouteille. Autant les mettre tout en dessous. On peut mettre une option qui divise le cercle en X part selon le nombre de joueur. Comme ça, chaque joueur à sa portion. Tu peux enlever le sous-cercle et les traits. Je ne sais pas trop à quoi ça correspond. » **Ces quatre corrections sont décrites ci-dessous et marquées « 17:27 » ; elles sont écrites et simulées en local, pas encore en ligne.**

Réponses de Mehdi aux cinq questions (2026-12-29, 17:12) : « 1 - oui », « 2 - oui », « 3 - oui », « 4 - oui », « 5 - tu peux mettre 6 secondes (+ de suspens) », puis « Pousse et fusionne ». **La durée est donc de 6 secondes** (je proposais environ 4).

### Ce qui est construit (première version EN LIGNE le 2026-12-29, PR 622, déploiement vert ; corrections de 17:27 : en local)

- **Où** : BibaPlay > carte **« Désigner quelqu'un »** (sous Pile ou face ; petite roue avec sa flèche à gauche ; sous-titre « La flèche ou la bouteille choisit au hasard »). Elle ouvre l'écran **`spinWheel`** (`SpinWheelScreen.jsx` ; retour vers `games` ; ajouté à la liste des écrans connus de `App.jsx`).
- **L'écran** : le titre « Désigner quelqu'un » (même présentation que les autres jeux : rond de 46 px avec une mini roue qui montre le pointeur choisi), **la roue** au milieu (**17:27 : agrandie, ronde, jusqu'aux marges de la page, 400 px au plus : 350 px sur un écran de 390, 280 sur un de 320, 390 sur un de 430 ; avant : 280 px au plus**), et **tout en bas, au-dessus de la barre du bas (17:27)** : le **nombre de joueurs** puis **les deux pointeurs à choisir**. L'espace libre de l'écran est entre le cercle et ces commandes (49 px sur un écran de 390 par 780, plus sur un écran plus haut ; avant, 26 px). **Aucun autre texte** : ni consigne, ni nom des pointeurs (leurs noms « Flèche » et « Bouteille » sont seulement dans le texte alternatif, pour les lecteurs d'écran), le seul texte est le nombre de joueurs.
- **La roue** : disque bleu nuit `#0D1B2A` un peu éclairci au centre et anneau vert fluo `#39FF66` au bord. **17:27 : le fin anneau intérieur et les 24 petits traits sont retirés** (Mehdi : « Tu peux enlever le sous-cercle et les traits. Je ne sais pas trop à quoi ça correspond. »). Sans division, la roue n'a **aucun repère** (le téléphone est posé à plat au milieu des gens).
- **Le nombre de joueurs (17:27)** : une ligne de trois éléments, un petit rond **« − »**, **le nombre**, un petit rond **« + »** (ronds de 40 px, bleu `COLORS.surface` avec un fin bord, icônes vert fluo existantes `minus` et `plus`). **« – » (un tiret gris) = pas de division** (tout le cercle, comme avant) ; en appuyant sur « + » on passe à **2, 3, … jusqu'à 12** (le « + » s'éteint à 12), « − » redescend jusqu'à 2 puis revient à « – » (le « − » est éteint à « – »). **Le cercle se divise tout de suite en autant de portions égales, séparées par un trait** (trait vert fluo de 2 px, à 60 % d'opacité, du centre à l'anneau). **Une portion est centrée sur le bas du cercle** (le côté de celui qui tient le téléphone) et les autres suivent dans le sens des aiguilles d'une montre : à 2 joueurs un trait horizontal (le haut et le bas), à 4 les quatre côtés, etc. Pas de numéros ni de couleurs dans les portions. **Le nombre n'est pas gardé** : la roue repart sans division à chaque ouverture. Pendant que la roue tourne, les boutons sont éteints (pas de changement en vol).
- **Les deux pointeurs**, qui désignent par leur bout en haut au départ :
  - **la flèche** : une flèche verte fluo (pointe triangulaire, fin corps, petit rond bleu nuit au pivot), environ 140 sur 200 de long, la pointe vers l'extérieur ;
  - **la bouteille** : la bouteille du logo (`LOGO_BOTTLE`), en vert fluo, **le goulot désigne** ; ses coins sont adoucis par un fin contour arrondi de la même couleur (le tracé du logo est un peu anguleux quand il est grand).
- **Le choix du pointeur** : deux petits ronds de 52 px **tout en bas, sous le nombre de joueurs (17:27 ; avant, juste sous la roue)** (flèche à gauche, bouteille à droite) ; **le choisi a un anneau vert fluo de 2 px et un ✓ dessous**, comme sur la page « Icône de l'app » (voir `PROFILE.md`). Le choix s'applique tout de suite, il est **gardé sur l'appareil** (`localStorage`, clé `bibamus.spinnerPointer.v1`) ; **la flèche par défaut**.
- **Lancer** : on **touche la roue** (ou, au clavier, Entrée ou Espace). Le pointeur tourne **dans le sens des aiguilles d'une montre**, 4 à 8 tours, **commence vite et ralentit longuement** (courbe `cubic-bezier(0.12, 0.62, 0.12, 1)`), **pendant 6 secondes exactement** (`SPIN_DURATION_MS`, demande de Mehdi : « + de suspens »), puis s'arrête. Un toucher en cours de rotation est ignoré ; après l'arrêt on peut relancer tout de suite. Pas de mot ni de résultat affiché : c'est **le pointeur qui désigne**. **17:27 : avec une division, la portion désignée s'éclaire à l'arrêt** (vert fluo à 20 % d'opacité, qui apparaît en 0,35 s) ; elle s'éteint au lancer suivant ou si on change le nombre de joueurs.
- **Le tirage** (`src/spinner.js`) : **l'angle d'arrêt est tiré au hasard, uniformément sur le cercle** (32 bits de `crypto.getRandomValues`, repli `Math.random`) : toutes les directions ont exactement la même chance, quel que soit l'angle de départ et quels que soient les lancers d'avant. **Il est décidé avant l'animation** : la rotation calculée amène le pointeur exactement sur cet angle (le nombre de tours et la durée ne servent qu'à l'aspect). **17:27 : avec N joueurs, on tire d'abord la portion, uniformément (chaque joueur a exactement 1 chance sur N), puis un angle uniforme dans cette portion, en laissant libre 10 % de la largeur de la portion contre chaque trait** (`SECTOR_MARGIN`) : le pointeur ne s'arrête jamais sur un trait ni près d'un trait, le résultat n'est jamais ambigu et chaque joueur garde exactement la même chance.
- **Mouvement réduit** (réglage du système) : pas de rotation animée, le pointeur est mis sur son angle tout de suite et la roue est de nouveau prête au bout d'un quart de seconde.
- **Rien n'est envoyé** : pas de base de données, pas de synchronisation entre joueurs ; seul le choix du pointeur est gardé, sur le téléphone.
- **Fichiers** : `src/spinner.js` (tirage, portions et choix gardé), `src/components/SpinWheelScreen.jsx` (écran, `PointerArt`, `SpinWheelDisc`), `src/components/BibaPlayHubScreen.jsx` (carte), `src/App.jsx` (écran). La roue est un `div role="button"`.

### Choix de Claude

- (dr1) **[validé : « 1 - oui »]** **Le nom « Désigner quelqu'un »** pour la carte et le titre (Mehdi a décrit « une flèche qui tourne dans une roue pour désigner une personne », sans nom).
- (dr2) **[validé : « 2 - oui »]** **On lance en touchant la roue**, sans bouton ni phrase d'aide, et **aucun mot à l'arrêt** : le pointeur seul désigne.
- (dr3) **[validé : « 3 - oui »]** **Le choix flèche / bouteille se fait par deux petits ronds sous la roue**, marqués comme les icônes de l'app (anneau vert fluo et ✓), **gardé sur le téléphone**, **flèche par défaut**.
- (dr4) **[validé : « 4 - oui »]** **Les deux pointeurs sont verts fluo** (flèche et bouteille), sur le même décor bleu nuit et vert que la pièce de Pile ou face.
- (dr5) **[retiré à la demande de Mehdi : « Tu peux enlever le sous-cercle et les traits »]** Le fin anneau intérieur et les 24 petits traits.
- (dr6) **[modifié par Mehdi : « 5 - tu peux mettre 6 secondes (+ de suspens) »]** **Durée : 6 secondes** (au lieu de 3,8 à 4,6 s) ; 4 à 8 tours, démarrage rapide puis long ralentissement, inchangés.
- (dr7) **[non discuté, laissé tel quel]** **Rien en plus** : pas de compteur, pas d'historique, pas de son ni de vibration, pas de nom de joueurs à saisir, pas de partage entre téléphones.

### Choix de Claude du 17:27, à valider par Mehdi

- (dj1) **[à valider]** **Le réglage du nombre de joueurs est une ligne « − nombre + »** (petits ronds, pas de texte), au-dessus des deux pointeurs, **« – » au départ = pas de division** ; de 2 à **12** joueurs au plus.
- (dj2) **[à valider]** **Une portion est centrée sur le bas** du cercle (le côté de celui qui tient le téléphone), les autres suivent dans le sens des aiguilles d'une montre.
- (dj3) **[à valider]** **La portion désignée s'éclaire à l'arrêt** (vert fluo léger) : Mehdi ne l'a pas demandé, c'est pour qu'on voie tout de suite à qui c'est, même quand le pointeur est près d'un trait.
- (dj4) **[à valider]** **Le pointeur ne s'arrête jamais près d'un trait** (10 % de la portion de marge de chaque côté) ; sans cela un résultat pourrait tomber sur un trait. Chaque joueur garde exactement 1 chance sur N.
- (dj5) **[à valider]** **Pas de numéros ni de couleurs dans les portions**, seulement des traits ; **le nombre de joueurs n'est pas gardé** d'une ouverture à l'autre ; **boutons éteints pendant la rotation**.
- (dj6) **[à valider]** **Le cercle fait toute la largeur de la page** (marges de 20 px comprises, 400 px au plus), et le pointeur grandit avec lui (mêmes proportions).

### Simulation du 17:27 (2026-12-29, 17:30 à 17:35) : les corrections

- **Le tirage** (`probe-sw2`, 42 contrôles : les 19 d'avant, refaits, et 23 nouveaux) : pour 2, 3, 4, 5, 7 et 12 joueurs, sur **240 000 lancers chacun, chaque portion sort aussi souvent** (khi-deux sous le seuil à 0,1 %) ; l'angle tombe toujours dans la portion annoncée, à au moins 10 % de sa largeur des traits, et **il est uniforme dans la portion** ; la portion suivante ne dépend pas de la précédente (6 joueurs, 36 cases) ; sans division, aucune portion ; les boutons « plus » (2 à 12, puis reste à 12) et « moins » (jusqu'à 2, puis retour à « – ») ; la portion 0 est celle du bas puis dans le sens des aiguilles d'une montre.
- **L'écran** (`probe-sw1`, 38 contrôles, en 390, 320 et 430 px) : le cercle fait 350 px en 390 (jusqu'aux marges de 20 px), 280 en 320 et 390 en 430 ; sans division, l'anneau extérieur seul (ni sous-cercle ni petit trait) ; les choix flèche / bouteille finissent à 24 px de la barre du bas, sous le nombre de joueurs, et il y a 49 px entre le cercle et les commandes ; **de 2 à 12 joueurs, nombre de traits et angles exacts** ; le « + » s'éteint à 12, le « − » revient à « – » ; les boutons sont éteints pendant la rotation et un toucher dessus est ignoré ; **6 lancers à 2, 3, 4, 5, 7 et 12 joueurs (flèche et bouteille) : la portion annoncée, la portion éclairée, l'angle réel de la roue et la direction vraiment dessinée à l'écran (mesurée sur les pixels de la capture) sont d'accord, le pointeur à l'écart des traits** ; changer le nombre de joueurs éteint la portion éclairée ; arrêt au bout de 6 s ; mouvement réduit à 4 joueurs : arrêt en une demi-seconde, portion juste ; clavier, retour, aucune erreur de page. **J'ai regardé les captures et une vidéo d'un lancer à 5 joueurs.** Build OK.
- **Pas essayé sur un vrai iPhone** ni dans Safari.

### Simulation de la première version (2026-12-29, 17:05 à 17:15)

- **Le tirage** (`probe-sw2`, 19 contrôles) : sur **360 000 lancers de suite, l'angle d'arrêt est uniforme** sur 36 secteurs de 10° (khi-deux 27,0 pour un seuil de 66,6) ; uniforme aussi quel que soit l'angle de départ (0°, 90°, 200°, 359,9°, une valeur très grande, un angle négatif) ; **corrélation entre deux arrêts consécutifs : -0,0001** ; le secteur suivant est indépendant du secteur d'avant ; le repli sans `crypto` est uniforme aussi ; l'angle atteint est toujours celui tiré ; chaque lancer fait entre 4 et 8 tours, toujours dans le même sens, **6 secondes** (refait après le passage à 6 s) ; le choix du pointeur est gardé, ignore une valeur inconnue ou abîmée et ne plante pas si le stockage est bloqué.
- **L'écran** (`probe-sw1`, 22 contrôles, en 390 et 320 px ; remplacé depuis par la version de 17:27 ci-dessus) : la carte est sous Pile ou face, de même largeur et même hauteur que les autres, dans l'ordre Predict / Pile ou face / Désigner quelqu'un / D'autres jeux ; aucun texte autre que le titre ; la roue fait 280 px, centrée ; deux choix de 52 px, la flèche marquée au départ et une seule coche ; le choix change le pointeur sans changer la roue de place ni de taille, est gardé et retrouvé après rechargement ; un second toucher en vol ne relance pas ; au moins 4 tours dans le sens des aiguilles d'une montre ; arrêt au bout de 6 s (à 0,5 s près) ; **sur 8 lancers (4 avec la bouteille, 4 avec la flèche), l'angle tiré, l'angle réel de la roue et la direction vraiment dessinée à l'écran (mesurée sur les pixels verts de la capture) sont d'accord à 4° près** ; Entrée et Espace lancent ; le retour ramène à la liste ; mouvement réduit : arrêt en une demi-seconde sur le bon angle ; 320 px : pas de débordement, roue et choix entiers au-dessus de la barre du bas ; aucune erreur de page. **J'ai regardé les captures et une vidéo de deux lancers.** Build OK.
- **Pas essayé sur un vrai iPhone** ni dans Safari (la simulation tourne dans Chrome) : la fluidité de la rotation et le rendu restent à voir sur le téléphone de Mehdi.

## Connu comme incomplet / non construit

- Pas d'autre jeu que Predict, Pile ou face et la roue ; la carte « D'autres jeux : Bientôt » est grisée.
- La roue : pas de noms de joueurs à saisir, pas de numéros dans les portions, pas d'historique (voir dr7 et dj5).
- Pile ou face : pas de partage du résultat, pas d'historique (voir pf6).
