# BibaPlay : jeux et défis entre amis

> **Statut : « Pile ou face » EN LIGNE le 2026-12-29** (PR 620 de bibamus-web, déploiement vert). **Predict** est en ligne depuis longtemps (voir plus bas). **« Désigner quelqu'un » (la roue) : EN LIGNE le 2026-12-29** (PR 622, déploiement vert).
> Dernière mise à jour : 2026-12-29 (**BibaPlay : roue « Désigner quelqu'un », flèche ou bouteille au choix qui tourne et s'arrête sur une personne ; EN LIGNE le 2026-12-29, PR 622, déploiement vert** : voir « Désigner quelqu'un (la roue) » plus bas) ; 2026-12-29 (**BibaPlay : jeu « Pile ou face », une pièce 3D lancée au hasard ; EN LIGNE le 2026-12-29, PR 620, déploiement vert** : voir « Pile ou face » plus bas).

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

Réponses de Mehdi aux cinq questions (2026-12-29, 17:12) : « 1 - oui », « 2 - oui », « 3 - oui », « 4 - oui », « 5 - tu peux mettre 6 secondes (+ de suspens) », puis « Pousse et fusionne ». **La durée est donc de 6 secondes** (je proposais environ 4).

### Ce qui est construit (EN LIGNE le 2026-12-29, PR 622, déploiement vert)

- **Où** : BibaPlay > carte **« Désigner quelqu'un »** (sous Pile ou face ; petite roue avec sa flèche à gauche ; sous-titre « La flèche ou la bouteille choisit au hasard »). Elle ouvre l'écran **`spinWheel`** (`SpinWheelScreen.jsx` ; retour vers `games` ; ajouté à la liste des écrans connus de `App.jsx`).
- **L'écran** : le titre « Désigner quelqu'un » (même présentation que les autres jeux : rond de 46 px avec une mini roue qui montre le pointeur choisi), **la roue** au milieu (280 px au plus, ronde), et dessous **les deux pointeurs à choisir**. **Aucun autre texte** : ni consigne, ni nom des pointeurs (leurs noms « Flèche » et « Bouteille » sont seulement dans le texte alternatif, pour les lecteurs d'écran).
- **La roue** : disque bleu nuit `#0D1B2A` un peu éclairci au centre, anneau vert fluo `#39FF66` au bord, fin anneau intérieur plus pâle et 24 petits traits régulièrement espacés (**aucun repère : la roue n'a pas de haut**, le téléphone est posé à plat au milieu des gens).
- **Les deux pointeurs**, qui désignent par leur bout en haut au départ :
  - **la flèche** : une flèche verte fluo (pointe triangulaire, fin corps, petit rond bleu nuit au pivot), environ 140 sur 200 de long, la pointe vers l'extérieur ;
  - **la bouteille** : la bouteille du logo (`LOGO_BOTTLE`), en vert fluo, **le goulot désigne** ; ses coins sont adoucis par un fin contour arrondi de la même couleur (le tracé du logo est un peu anguleux quand il est grand).
- **Le choix du pointeur** : deux petits ronds de 52 px sous la roue (flèche à gauche, bouteille à droite) ; **le choisi a un anneau vert fluo de 2 px et un ✓ dessous**, comme sur la page « Icône de l'app » (voir `PROFILE.md`). Le choix s'applique tout de suite, il est **gardé sur l'appareil** (`localStorage`, clé `bibamus.spinnerPointer.v1`) ; **la flèche par défaut**.
- **Lancer** : on **touche la roue** (ou, au clavier, Entrée ou Espace). Le pointeur tourne **dans le sens des aiguilles d'une montre**, 4 à 8 tours, **commence vite et ralentit longuement** (courbe `cubic-bezier(0.12, 0.62, 0.12, 1)`), **pendant 6 secondes exactement** (`SPIN_DURATION_MS`, demande de Mehdi : « + de suspens »), puis s'arrête. Un toucher en cours de rotation est ignoré ; après l'arrêt on peut relancer tout de suite. Pas de mot ni de résultat affiché : c'est **le pointeur qui désigne**.
- **Le tirage** (`src/spinner.js`) : **l'angle d'arrêt est tiré au hasard, uniformément sur le cercle** (32 bits de `crypto.getRandomValues`, repli `Math.random`) : toutes les directions ont exactement la même chance, quel que soit l'angle de départ et quels que soient les lancers d'avant. **Il est décidé avant l'animation** : la rotation calculée amène le pointeur exactement sur cet angle (le nombre de tours et la durée ne servent qu'à l'aspect).
- **Mouvement réduit** (réglage du système) : pas de rotation animée, le pointeur est mis sur son angle tout de suite et la roue est de nouveau prête au bout d'un quart de seconde.
- **Rien n'est envoyé** : pas de base de données, pas de synchronisation entre joueurs ; seul le choix du pointeur est gardé, sur le téléphone.
- **Fichiers** : `src/spinner.js` (tirage et choix gardé), `src/components/SpinWheelScreen.jsx` (écran, `PointerArt`, `SpinWheelDisc`), `src/components/BibaPlayHubScreen.jsx` (carte), `src/App.jsx` (écran). La roue est un `div role="button"`.

### Choix de Claude

- (dr1) **[validé : « 1 - oui »]** **Le nom « Désigner quelqu'un »** pour la carte et le titre (Mehdi a décrit « une flèche qui tourne dans une roue pour désigner une personne », sans nom).
- (dr2) **[validé : « 2 - oui »]** **On lance en touchant la roue**, sans bouton ni phrase d'aide, et **aucun mot à l'arrêt** : le pointeur seul désigne.
- (dr3) **[validé : « 3 - oui »]** **Le choix flèche / bouteille se fait par deux petits ronds sous la roue**, marqués comme les icônes de l'app (anneau vert fluo et ✓), **gardé sur le téléphone**, **flèche par défaut**.
- (dr4) **[validé : « 4 - oui »]** **Les deux pointeurs sont verts fluo** (flèche et bouteille), sur le même décor bleu nuit et vert que la pièce de Pile ou face.
- (dr5) **[non discuté, laissé tel quel]** **La roue est sans repère ni secteur** (24 petits traits réguliers seulement) : elle sert à désigner une direction, pas une case.
- (dr6) **[modifié par Mehdi : « 5 - tu peux mettre 6 secondes (+ de suspens) »]** **Durée : 6 secondes** (au lieu de 3,8 à 4,6 s) ; 4 à 8 tours, démarrage rapide puis long ralentissement, inchangés.
- (dr7) **[non discuté, laissé tel quel]** **Rien en plus** : pas de compteur, pas d'historique, pas de son ni de vibration, pas de nom de joueurs à saisir, pas de partage entre téléphones.

### Simulation (2026-12-29, 17:05 à 17:15)

- **Le tirage** (`probe-sw2`, 19 contrôles) : sur **360 000 lancers de suite, l'angle d'arrêt est uniforme** sur 36 secteurs de 10° (khi-deux 27,0 pour un seuil de 66,6) ; uniforme aussi quel que soit l'angle de départ (0°, 90°, 200°, 359,9°, une valeur très grande, un angle négatif) ; **corrélation entre deux arrêts consécutifs : -0,0001** ; le secteur suivant est indépendant du secteur d'avant ; le repli sans `crypto` est uniforme aussi ; l'angle atteint est toujours celui tiré ; chaque lancer fait entre 4 et 8 tours, toujours dans le même sens, **6 secondes** (refait après le passage à 6 s) ; le choix du pointeur est gardé, ignore une valeur inconnue ou abîmée et ne plante pas si le stockage est bloqué.
- **L'écran** (`probe-sw1`, 22 contrôles, en 390 et 320 px) : la carte est sous Pile ou face, de même largeur et même hauteur que les autres, dans l'ordre Predict / Pile ou face / Désigner quelqu'un / D'autres jeux ; aucun texte autre que le titre ; la roue fait 280 px, centrée ; deux choix de 52 px, la flèche marquée au départ et une seule coche ; le choix change le pointeur sans changer la roue de place ni de taille, est gardé et retrouvé après rechargement ; un second toucher en vol ne relance pas ; au moins 4 tours dans le sens des aiguilles d'une montre ; arrêt au bout de 6 s (à 0,5 s près) ; **sur 8 lancers (4 avec la bouteille, 4 avec la flèche), l'angle tiré, l'angle réel de la roue et la direction vraiment dessinée à l'écran (mesurée sur les pixels verts de la capture) sont d'accord à 4° près** ; Entrée et Espace lancent ; le retour ramène à la liste ; mouvement réduit : arrêt en une demi-seconde sur le bon angle ; 320 px : pas de débordement, roue et choix entiers au-dessus de la barre du bas ; aucune erreur de page. **J'ai regardé les captures et une vidéo de deux lancers.** Build OK.
- **Pas essayé sur un vrai iPhone** ni dans Safari (la simulation tourne dans Chrome) : la fluidité de la rotation et le rendu restent à voir sur le téléphone de Mehdi.

## Connu comme incomplet / non construit

- Pas d'autre jeu que Predict, Pile ou face et la roue ; la carte « D'autres jeux : Bientôt » est grisée.
- Pile ou face : pas de partage du résultat, pas d'historique (voir pf6).
