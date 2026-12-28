# BibaRound : prise de commande rapide d'une tournée

> **Statut : première étape EN LIGNE le 2026-12-28** (PR 556 de bibamus-web et PR 137 de Bibamus-Management, déploiements verts). **Seconde étape** (le lien facultatif avec la carte boissons d'un lieu, « 3 oui » de Mehdi le 2026-12-28) : **EN LIGNE le 2026-12-28** (PR 558 de bibamus-web, déploiement vert), validée par Mehdi (« 1 - je valide »). **Retouche du 2026-12-28 à 21:10** (la carte sur sa page, un bloc par produit à pastilles de volumes, les lieux proches) : **EN LIGNE le 2026-12-28** (PR 560 de bibamus-web, déploiement vert), validée par Mehdi (« 1 - je valide »). **Favoris de la soirée et ligne de commande sur deux rangées** (Mehdi, 2026-12-28 à 21:24 et 21:36) : **EN LIGNE le 2026-12-28** (PR 562 de bibamus-web, déploiement vert), fusionnés à la demande de Mehdi (« 2 - pousse et fusionne », 22:05) après ses retouches successives de 21:36 à 22:05. **Retouches de Mehdi du 2026-12-28 de 22:15 à 22:27** (texte « Rechercher dans BibAtlas », étoile de recherche pleine, icônes copier et effacer, prix en bout de ligne, un seul « + » rond et l'étoile en première position suivie d'une barre sur la page Favoris) : **EN LIGNE le 2026-12-28** (PR 564 de bibamus-web, déploiement vert), fusionnées à la demande de Mehdi (« 2 - pousse et fusionne », 22:27). **Retouches de Mehdi du 2026-12-28 de 22:36 à 22:55** (page Favoris : l'étoile à droite du texte entre deux barres de séparation, « + » grisé quand le produit est déjà dans la commande, prix au bout de la ligne sans gras ; ajout depuis BibAtlas : volume centré et étroit, prix ou jetons facultatifs avec le titre « Prix (facultatif) » et le jeton en rose ; sigle € plus petit que le nombre) : **EN LIGNE le 2026-12-28** (PR 566 de bibamus-web, déploiement vert), fusionnées à la demande de Mehdi (« 4 - pousse et fusionne tout », 22:55), après ses réponses « 1 - oui. Mais mets le jeton en rose. Et précise le côté facultatif du prix » et « 2 - garde ».
> Dernière mise à jour : 2026-12-28 (**retouches de 22:36 à 22:55 EN LIGNE (PR 566) : page Favoris (étoile à droite, « + » grisé, prix au bout de la ligne), ajout depuis BibAtlas (volume étroit et centré, prix ou jetons facultatifs, jeton rose), sigle € plus petit**) ; 2026-12-28 (**retouches de 22:15 à 22:27 : « Rechercher dans BibAtlas », étoile de recherche pleine, icônes copier et effacer, prix en bout de ligne, un seul « + » rond et l'étoile en première position, suivie d'une barre, sur la page Favoris ; EN LIGNE le 2026-12-28, PR 564 de bibamus-web, déploiement vert**) ; 2026-12-28 (**favoris de la soirée (étoile sur les lignes de la commande, page « Favoris », effacés à 6 h du matin) et ligne de commande sur deux rangées (nombre et « × » collés et alignés, barre, nom sur une seule ligne qui défile, barre, « − » « + » en haut et étoile en bas)  ; EN LIGNE le 2026-12-28, PR 562 de bibamus-web, déploiement vert**) ; 2026-12-28 (**retouche de la seconde étape : la carte du lieu sur sa propre page, un bloc par produit avec pastilles de volumes, les lieux proches ; EN LIGNE le 2026-12-28, PR 560 de bibamus-web, déploiement vert**) ; 2026-12-28 (**seconde étape : le lieu facultatif et sa carte (volumes, prix, total), « + » pour ajouter un verre ; EN LIGNE le 2026-12-28, PR 558 de bibamus-web, déploiement vert**) ; 2026-12-28 (**création du document** : l'écran `BibaRoundScreen.jsx`, le bouton « Round » de l'accueil, la clé `round` de `HOME_TILE_KEYS`).

## La demande

Mehdi, le 2026-12-28 à 20:37 : « Sur l'app, on va construire BibaRound. C'est juste une page de prise de commande rapide. Comme un bloc note où l'on écrit ce que les gens boivent lors d'une tournée, sans passer par un salon. Sans prise de tête. On peut évidement relier ça à BibAtlas. Pourquoi à la carte boissons d'un lieu. »

Puis à 20:41 : « Il n'y a même pas besoin d'écrire les noms des personnes faisant partie de la commande. Lorsqu'on se ramène avec les verres de la commande, on sait distribuer les verres aux personnes en leur demandant quoi est à qui. »

## Ce que fait l'écran (`src/components/BibaRoundScreen.jsx`)

- Un titre « Biba » (blanc) + « Round » (vert fluo), un champ **« Rechercher dans BibAtlas »** : la même recherche que partout dans l'app (`searchDrinks`, 350 ms après la dernière touche, deux lettres au moins).
- Un appui sur un résultat ouvre le **choix du volume** (champ « Volume (cl.) », ou « Poids (g.) » pour un snack), **prérempli avec le volume habituel de la fiche produit** s'il est connu. « Ajouter » (ou la touche Entrée) ajoute la boisson ; « Annuler » ne fait rien. Après l'ajout, la recherche est vidée et le champ reprend le focus, prêt pour la boisson suivante. Le champ du volume est **étroit (72 px) et son texte est centré**, et à côté s'ajoute un champ **« Prix (facultatif) »** avec le choix de la monnaie, **€ ou jetons** (le titre devient « Jetons (facultatif) » et le jeton est rose), comme dans BibaSolo ; la touche Entrée y ajoute aussi. Sans prix, rien ne change.
- La **commande** est une liste, une ligne par produit et par volume : « **2 ×** Jupiler 25 cl. », avec un « − » et un « + » (descendre à zéro retire la ligne). Le même produit au même volume s'additionne ; un autre volume fait une autre ligne. L'en-tête dit « Commande (N) », N étant le nombre total de verres.
- Sous la commande, **deux icônes, sans texte** : **copier** (deux carrés superposés, vert) met la commande en texte dans le presse-papiers (une ligne par produit, « 2 × Jupiler 25 cl. ») et affiche « Commande copiée » ; **la corbeille** (rose) vide la commande après confirmation (la fenêtre commune `askConfirm`, « Effacer la commande ? »). Leurs noms pour les lecteurs d'écran restent « Copier la commande » et « Effacer la commande ».
- **Aucun nom de personne** : on ne note que les boissons.

## Le lieu et sa carte (seconde étape)

Le lieu est **facultatif** : sans lieu, tout se passe comme ci-dessus.

**Retouche demandée par Mehdi le 2026-12-28 à 21:10**, après la première mise en ligne (la carte était affichée sous le champ de recherche) : « Non ça n'est pas gérable comme ça. La carte de l'établissement doit se trouver sur une page. Sinon c'est elle qui prend absolument toute la place de la page de commande. Et sur les boissons avec plusieurs volumes, mets un seul bloc avec les pastilles de volumes comme sur Solo et Room. Pour le lieu, suggère les lieux proches. »

**Choisir le lieu**
- Un lien discret **« Choisir un lieu »** (petite icône de lieu) sous le titre ouvre un champ **« Chercher un lieu... »** (`searchVenues`, 350 ms après la dernière touche, deux lettres au moins, huit résultats au plus : rond de profil, nom, ville), « Aucun lieu trouvé. » quand rien ne correspond, et la croix referme. Ce n'est pas le sélecteur complet des salons BibaRoom (pas de proposition d'ajouter un lieu absent).
- **Les lieux proches** sont proposés sous le champ : c'est la suggestion habituelle de l'app (`NearbyVenueSuggestions`, la même que pour un salon BibaRoom) : un bouton **« Suggérer des lieux autour de moi »** ; **la position n'est demandée qu'à l'appui sur ce bouton**, jamais toute seule (règle de l'app). La liste « Près de toi : » donne les lieux avec leur distance (rayon élargi de 300 m à 10 km jusqu'à trois lieux) ; un appui sur l'un d'eux le choisit. En tapant dans le champ, la suggestion se cache (sans perdre la position déjà lue) et revient quand le champ est vidé.
- Le lieu choisi s'affiche en un cadre (rond de profil, nom, ville) avec, quand sa carte contient des produits, un bouton **« Carte ›»**, et une **croix** pour le retirer (sans confirmation). Le champ de recherche garde le même texte, « Rechercher dans BibAtlas ».

**La carte du lieu a sa page**
- Le bouton « Carte » du cadre du lieu l'ouvre ; la page de commande ne montre **jamais** la carte (elle reste courte). La page de la carte : titre « Carte », nom du lieu, pastilles « Tous » + les catégories présentes (comme dans la composition d'une tournée), puis les produits ; la flèche de retour ramène à la **commande** (pas à l'accueil).
- **Un seul bloc par produit**, même servi en plusieurs volumes (comme `GroupedDrinkCard` de BibaRoom et `MenuItemBlock` de BibaSolo) : le rond du produit, son nom, le **prix du volume choisi**, puis les **volumes en pastilles** (du plus petit au plus grand, volume vide en dernier ; une seule pastille pleine, non cliquable, quand il n'y a qu'un volume ; aucune si le volume est inconnu), puis « − », la quantité commandée et « + ». Le volume par défaut de la carte est choisi au départ. Les produits sont regroupés par fiche **et** par catégorie de la carte (« Gin » en Spiritueux et « Gin » en Shots restent deux blocs, comme dans BibaSolo). Quand deux lignes ont le même volume (un fût et une bouteille), toutes les pastilles du produit disent aussi le mode de service (« 25 cl. · On tap »).
- Un **« + »** ajoute un verre **au volume et au prix de la carte**, sans rien régler. Le bloc est encadré en vert dès qu'un verre de ce produit est dans la commande ; chaque volume a son propre compteur.
- Un bouton arrondi **« Commande (N) · total »** reste en bas de la page de la carte (dès qu'un verre est commandé) et ramène à la commande.
- Lecture de la carte comme ailleurs dans l'app : `venueMenuWithFiches` → `flattenMenu` → `resolveMenuItem` avec les fiches lues par `useTargetedDrinks`. Un produit dont la fiche n'existe plus est ignoré.

**Sur la page de commande**
- **La recherche reste là** : en tapant, les produits de la carte qui correspondent viennent d'abord (groupe « Carte », en blocs avec leurs volumes et leurs prix, avec « + »), puis les résultats de BibAtlas (groupe « BibAtlas ») qui s'ajoutent comme avant, sans prix. Sans lieu, l'écran n'a pas de groupes.
- **Le total** (« Total 24,50 € » à droite de « Commande (N) ») n'est donné **que si chaque verre de la commande a un prix** : un total partiel serait trompeur. Un prix de 0 ou absent veut dire « prix inconnu ». Les prix sont dans la devise du lieu (euro, ou jeton). Chaque ligne affiche son prix (quantité × prix) quand elle en a un.
- Une ligne de la commande est propre à **un produit, un volume et un prix** : le même produit au même volume mais à un autre prix (un fût et une bouteille, par exemple) fait deux lignes. Un verre ajouté depuis BibAtlas n'a pas de prix et ne se confond pas avec celui de la carte.
- **Retirer ou changer de lieu enlève les prix de la carte** de la commande (ils appartenaient au lieu ; **un prix tapé à la main reste**, il appartient à sa ligne) : les verres restent, et deux lignes qui ne se distinguaient que par leur prix n'en font plus qu'une. **« Effacer » vide la commande mais garde le lieu.**
- **« Copier »** ne change pas : les verres seulement, sans prix.
- Le changement de page (commande ou carte) est interne à l'écran (`view` dans `BibaRoundScreen.jsx`) : la commande et le lieu sont partagés, et la page repart du haut à chaque changement.

## Les favoris (de la soirée)

Demande de Mehdi, le 2026-12-28 à 21:24 : « On doit aussi pouvoir mettre un produit en favoris pour les prochaines commandes. » Précisée à 21:36 : « c'est vraiment les favoris d'une commande, pour y avoir accès facilement à la prochaine commande. Après la soirée, ces favoris n'ont plus lieu d'être. »

- **Un favori = un produit à un volume** (« Jupiler 25 cl. »), pas seulement le produit : c'est ce qu'on recommande à chaque tournée, et un appui suffit alors pour le remettre.
- **Les favoris ne valent que pour la soirée** : chacun porte sa soirée (`evening`, le jour, qui ne change qu'à **6 h du matin** : à 2 h, on est encore dans la soirée d'hier). À l'ouverture de l'écran, **les favoris d'une soirée passée (ou sans soirée) sont abandonnés**, et la mémoire du téléphone est nettoyée. La commande, elle, n'a pas de date : elle reste jusqu'à « Effacer ». (`EVENING_ENDS_AT_HOUR`, `eveningKey` dans `BibaRoundScreen.jsx`.)
- **L'étoile (pas un cœur : le cœur est celui des favoris du compte) est sur chaque ligne de la commande**, sur la **seconde rangée** de la ligne, à droite (sous le « + »), tandis que « − » / « + » sont sur la première : un appui met ce produit, à ce volume, en favori (étoile pleine), un second l'en retire. Pas d'étoile sur un produit générique (même règle que le cœur des fiches produit). Une ligne de la carte d'un lieu (avec prix) et la même ligne prise dans BibAtlas partagent le même favori : la clé du favori est « produit|volume », sans le prix.
- **Dès qu'il y a un favori, une étoile apparaît à droite du champ de recherche** : elle ouvre la page **« Favoris »** (comme la carte, une page à part, pour ne pas charger la page de commande).
- La page « Favoris » : un bloc par favori (rond du produit, nom sur **une seule ligne qui défile s'il est trop long**, volume, et, **au bout de cette seconde rangée du texte, comme sur la liste de commande et sans gras, le prix de la carte du lieu quand le lieu choisi a ce produit à ce volume**), puis, à droite du texte, **une barre de séparation, l'étoile, une seconde barre de séparation et un seul bouton « + » rond** (22:36 : « on va plutôt la mettre à droite du texte, avec une barre de séparation entre le texte, l'étoile et le + »). **Le « + » est grisé et inactif quand le produit est déjà dans la commande** (22:36 : « On peut aussi griser le bouton « + » des favoris lorsque celui-ci est déjà dans la liste de commande ») : on ajoute le verre une fois, puis la quantité se règle dans la commande. Le plus récent est en premier. **Le « + » rond envoie un verre dans la commande** : au prix de la carte si le lieu a ce verre (la ligne est alors celle de la carte), sinon sans prix. **Pas de « − » ni de quantité sur cette page : la quantité se gère dans la commande.** Un favori déjà dans la commande garde son cadre vert. Une étoile retirée sur cette page **ne fait pas disparaître la ligne** (elle reste, étoile vide, jusqu'à la fermeture de la page) : une étoile retirée par erreur se remet. Le bouton rond **« Commande (N) · total »** du bas, et la flèche de retour, ramènent à la commande.
- « Effacer » vide la commande **mais garde les favoris** (on enchaîne les tournées de la soirée). Retirer ou changer de lieu ne touche pas aux favoris.
- Ce ne sont **pas** les favoris du compte (le cœur des fiches produit, liste « Mes Favoris » de Mon Profil) : ils restent **sur le téléphone**, comme la commande (clé `bibamus.bibaRound.favorites.v1`, un favori = identifiant du produit, nom, type, volume, rond du produit, soirée), sans compte ni base de données.

## La ligne de la commande

Retouche de Mehdi, le 2026-12-28 à 21:36 : « la ligne est trop chargée. Nombre + produit + volume + favoris + boutons +/-. En cas de nom long, ça sera illisible. Je pense aussi qu'il faut mettre une barre de séparation entre le nombre et le « x ». Et aligner les « x », pour que même si le nombre passe en dizaine, les « x » soient alignés. »

Chaque ligne tient maintenant sur **deux rangées**, dans une grille à colonnes fixes :
- à gauche, sur les deux rangées : **le nombre** (aligné à droite, de quoi écrire deux chiffres) **suivi, collé à lui, de son « × »**, puis **une barre de séparation** fine. Comme ces colonnes sont fixes, **les « × » (et les barres) sont alignés d'une ligne à l'autre**, même à « 10 » ;
- à droite, première rangée : **le nom, sur une seule ligne** : s'il est trop long, **il défile** sous le doigt (rien n'est remplacé par « … ») ;
- seconde rangée, sous le nom : le **volume** à gauche et, **tout au bout de la rangée, collé à la seconde barre**, le **prix** de la ligne (quantité × prix, quand il y en a un) ;
- **une seconde barre de séparation**, sur les deux rangées, entre le nom (avec son volume et son prix) et la colonne des commandes ; dans cette colonne, **« − » « + »** sur la première rangée et **l'étoile**, centrée sous le « + », sur la seconde. Comme les colonnes sont fixes, cette barre est **au même endroit d'une ligne à l'autre**.

(Retouches de Mehdi, à 22:15 : le prix « en bout de ligne (mais avant la barre de séparation bien entendu) », l'icône à la place de « Copier » et « Supprimer », et, pour les favoris, « juste un bouton + rond », voir plus bas. Retouche de Mehdi, à 22:01 : « Tu peux mettre aussi une barre de séparation entre le nom et les boutons + étoiles. » Retouche de Mehdi, à 21:53 : « tu peux mettre les boutons +/- sur la première ligne. Et garde l'étoile sur la seconde ligne. » Cela remplace l'ordre demandé à 21:41 (l'étoile après « − » « + » sur la même rangée) pour la ligne de commande. Réponse de Mehdi, à 21:47 : « si trop long, tu peux les faire défiler. Mais ils doivent rester sur une seule ligne ». Ma première version écrivait le nom sur plusieurs lignes ; elle est remplacée. Retouche de Mehdi, à 21:41 : « Mais les « × » doivent rester avec le nombre. L'étoile doit aller après les boutons +|−. » La barre de séparation vient donc **après « 10 × »**, entre le « × » et le nom ; la première version la plaçait entre le nombre et le « × ».)

## Retouches de Mehdi du 2026-12-28 à 22:15

Texte de Mehdi : « Tu peux modifier le texte de la barre de recherche en « Rechercher dans BibAtlas ». L'étoile dans la barre de recherche doit être pleine (comme lorsqu'un favoris est activé). À la place du texte « copier » et « supprimer », utilise des icônes. Mets le prix d'un produit en bout de ligne (mais avant la barre de séparation bien entendu). Dans les favoris. Il faut juste mettre un bouton « + » rond. Pas besoin de +/-. Le bouton « + » rond envoie le produit dans la liste. Et la quantité est gérée dans la liste. »

- Le champ de recherche dit « **Rechercher dans BibAtlas** » (sans points de suspension), avec ou sans lieu choisi.
- L'**étoile à droite du champ de recherche est pleine** (comme un favori activé).
- **Copier et Effacer sont des icônes** (voir « Ce que fait l'écran »).
- Le **prix de la ligne est au bout de la seconde rangée**, avant la barre de séparation.
- Sur la page « Favoris » : **un seul « + » rond** (pas de « − », pas de compteur) ; la quantité se gère dans la commande.
- Retouches de 22:23 à 22:36 : sur la page « Favoris », l'étoile a d'abord été mise **en première position** avec une barre après elle (22:23 et 22:27), puis, à 22:36 (« ça n'est pas très beau l'étoile à gauche dans les favoris »), **à droite du texte, entre deux barres, avant le « + »** ; le champ de recherche dit « **Rechercher dans BibAtlas** » avec ou sans lieu (22:27 : « 1 - tu peux mettre « dans » »).

## Retouches de Mehdi du 2026-12-28 de 22:45 à 22:55

Texte de Mehdi : « Je remarque que le prix des favoris est toujours collé au volume. Mets-le au même endroit que sur la liste. Et enlève le gras. Lorsqu'on ajoute un produit depuis BibAtlas… On doit ajouter le volume manuellement. Centre le texte du volume dans le bloc et rétrécis le bloc, beaucoup trop large pour un nombre à maximum 2 ou 3 chiffres. On peut aussi facultativement ajouter le prix ou le nombre de jeton. Règle générale pour les prix : le sigle € doit être + petit que le nombre à côté. »

- **Page Favoris** : le prix de la carte est au bout de la seconde rangée du texte (à droite, avant la barre), comme sur la liste de commande, **sans gras** (même taille et même gris que sur la liste).
- **Ajout depuis BibAtlas** : le champ du volume est étroit et centré ; un champ **« Prix (facultatif) »** s'y ajoute (« Jetons (facultatif) » quand on choisit les jetons), avec le choix **€ ou jetons**. Un verre ajouté avec un prix reçoit une ligne à part (le prix la distingue, la clé est « produit|volume|prix », avec « |jeton » pour les jetons) ; la ligne montre son prix au bout de la seconde rangée, et le **total** tient compte de la monnaie de chaque ligne : **pas de total si tous les verres n'ont pas de prix, ni si les euros et les jetons se mélangent**.
- **Règle générale des prix** : le **sigle « € » est plus petit que le nombre** (la moitié, c'est la règle déjà en usage dans l'app par `MoneyAmount`, `ui.jsx`). BibaRound l'applique partout où il montre un prix : le prix de la ligne, le total, le bouton « Commande (N) · total », le prix d'un produit de la carte et celui d'un favori. Les montants en jetons montrent **le jeton rose** après le nombre (`jetonIcon="pink"` de `MoneyAmount`), et le bouton de choix « jetons » du formulaire d'ajout aussi.

Réponses de Mehdi à 22:55 : « 1 - oui. Mais mets le jeton en rose. Et précise le côté facultatif du prix / 2 - garde / 3 - oui / 4 - pousse et fusionne tout ». Le jeton rose et le titre « (facultatif) » ont été ajoutés avant la fusion.

## Où la commande est gardée

**Sur le téléphone seulement** (`localStorage`, clé `bibamus.bibaRound.v1`), jusqu'à ce qu'on l'efface. Une ligne dont le prix a été tapé à la main garde aussi sa monnaie (`currency`) et un repère (`manualPrice`). Le lieu choisi se garde de la même façon (clé `bibamus.bibaRound.venue.v1`) : seulement de quoi l'afficher (identifiant, nom, ville, rond de profil, devise), **jamais sa carte, relue à chaque ouverture** (`loadVenuesByIds`) pour qu'elle soit à jour. **Rien n'est envoyé à la base de données, rien ne va dans les statistiques.** Une valeur illisible en mémoire donne une commande vide (ou aucun favori, pour les favoris).

## Le bouton de l'accueil

- Clé `round` (« Round », écrit « Biba » + « Round » comme les autres), sous-titre d'origine « **Commande rapide d'une tournée** » (modifiable depuis la Gestion, comme les autres).
- `HOME_TILE_KEYS` compte maintenant sept clés (`round` après `flash`) ; l'état d'origine de `round` est **masqué**. La ligne `round` existe dans `home_tiles` (masquée, place 7, depuis le 2026-12-28) : **le bouton n'apparaît donc qu'après avoir été réglé sur « Actif » dans la Gestion (Fonctionnalités → Affichage)**. La clé `job` reste ignorée par l'app.
- Côté Gestion, « Actif » est permis pour BibaRound depuis le 2026-12-28 (`hasScreen: true`, `src/data/homeTiles.js` de Bibamus-Management).
- Écran : `screen === "bibaRound"` dans `App.jsx`, `goToBibaRound` passé à `HomeScreen`.

## Pas dans ces versions (volontairement)

Dérivés (Mazout, Tango, Coca…), type de service choisi à la commande, choix Spiritueux / Shot, lecture d'étiquette par IA, ajout d'un produit absent de BibAtlas, prix saisis à la main pour un verre hors carte (donc pas de total tant qu'un verre n'a pas de prix). Chaque point peut venir ensuite si Mehdi le veut. Une carte qui n'est pas encore encodée pour un lieu (ou sans prix) ne montre rien, ou des lignes sans prix : la recherche BibAtlas reste là.

## Choix de Claude, validés par Mehdi le 2026-12-28 (« 1 - oui »)

- (a) « Pourquoi à la carte boissons d'un lieu » est lu comme « pourquoi pas aussi relier à la carte d'un lieu » : c'est la **seconde étape**, facultative (choisir un lieu ; ses boissons et ses prix passent en premier).
- (b) Mémoire sur le téléphone seulement, pas de base de données ni de statistiques.
- (c) Le bouton reste masqué tant que Mehdi ne l'active pas depuis Affichage.
- (d) Un appui sur un résultat ouvre le choix du volume (puis « Ajouter ») plutôt que d'ajouter tout de suite au volume habituel.
- (e) Boutons « Copier » et « Effacer » en simples textes (remplacés par des icônes le 2026-12-28 à 22:15), « − » et « + » sur chaque ligne ; aucun texte d'explication sur la page.

## Choix de Claude pour la seconde étape, validés par Mehdi le 2026-12-28 (« 1 - je valide » ; « 2 - oui » pour le bouton flottant, remplacé depuis par la page de la carte)

- (f) Choix du lieu par une recherche simple (nom ou ville), pas par le sélecteur complet des salons.
- (g) « + » direct (volume et prix de la carte) ; quantité réglable sur le produit.
- (h) La recherche reste en place avec un lieu : « Carte » d'abord, « BibAtlas » ensuite.
- (i) Total seulement quand chaque verre a un prix ; prix de 0 = inconnu.
- (j) Retirer ou changer de lieu enlève les prix, les verres restent ; « Effacer » garde le lieu.
- (l) « Copier » sans les prix.

## Choix de Claude pour la retouche du 2026-12-28 (21:10), validés par Mehdi le 2026-12-28 (« 1 - je valide » ; « 2 - non » : la position reste demandée seulement à l'appui sur le bouton)

- (m) La carte s'ouvre par un bouton « Carte » dans le cadre du lieu, pas automatiquement après le choix du lieu.
- (n) Le bouton flottant sur la carte est remplacé par un bouton « Commande (N) · total » en bas de la **page** de la carte ; la flèche de retour de cette page ramène à la commande.
- (o) La recherche de la page de commande montre toujours les produits de la carte (en blocs, avec prix) avant ceux de BibAtlas.
- (p) Les lieux proches : la suggestion habituelle de l'app, avec le bouton « Suggérer des lieux autour de moi » (la position n'est demandée qu'à l'appui).
- (q) Le bloc d'un produit reprend l'aspect de BibaRoom (rond, nom, prix, pastilles, « − », quantité, « + ») ; le mode de service s'ajoute aux pastilles seulement quand un volume se répète.

## Choix pour les favoris (2026-12-28, de 21:24 à 22:45)

Validés par Mehdi :
- (r) Des favoris **propres à BibaRound, sur le téléphone** (produit + volume), pas ceux du compte (21:36 : « 1 - oui, c'est vraiment les favoris d'une commande »).
- (v) **La fin de la soirée est à 6 h du matin** : les favoris s'effacent d'eux-mêmes à ce moment-là, sans rien à faire (21:47 : « 2 - oui »).
- (x) Sur la page « Favoris », l'étoile vient aussi **après** « − » et « + », comme sur la commande (21:47 : « 1 - oui »).
- (w) Le nom reste **sur une seule ligne** et défile s'il est trop long, sur la commande et sur la page « Favoris » (21:47 : « si trop long, tu peux les faire défiler. Mais ils doivent rester sur une seule ligne »).
- (y) Les noms des produits **de la carte du lieu** (blocs à pastilles de volumes) et ceux de la **liste des résultats de recherche** suivent la même règle : une seule ligne, qui défile (21:53 : « 1 oui »). Les noms de lieux ne sont pas touchés.
- (z) Sur la ligne de la commande, « − » et « + » sont sur la **première rangée** et l'étoile sur la **seconde** (21:53), séparés du nom par une **barre** (22:01).
- (aa) Sur la page « Favoris », une seule rangée : « − », la quantité, « + » puis l'étoile (21:47 : « 1 - oui »), avec **la même barre de séparation entre le nom et les boutons** que sur la commande (22:05 : « 1 - oui ») ; la disposition « boutons en haut, étoile en bas » ne s'y applique pas.

Non modifiés par Mehdi (il a demandé la fusion à 22:05, « 2 - pousse et fusionne ») :
- (s) L'étoile est seulement sur les **lignes de la commande** (pas sur la carte, ni dans le choix du volume) : on ajoute, puis on met en favori ce qu'on reprendra.
- (t) L'accès aux favoris est une **étoile à droite du champ de recherche**, visible seulement quand il y a des favoris ; la liste a sa page.
- (u) Une étoile retirée sur la page « Favoris » laisse la ligne à sa place jusqu'à la fermeture de la page.

Retouches de 22:15 à 22:27 :
- Validé par Mehdi : (ad) l'étoile reste sur la page « Favoris » ; elle a été en première position (22:23 et 22:27), puis est passée **à droite du texte, entre deux barres de séparation, avant le « + » rond** (22:36) ; (ae) le champ de recherche dit « **Rechercher dans BibAtlas** » avec ou sans lieu (22:27 : « 1 - tu peux mettre « dans » »).
- Non modifiés par Mehdi (il a demandé la fusion à 22:27, « 2 - pousse et fusionne ») :
  - (ab) Le prix du bout de ligne est celui de la **ligne** (quantité × prix à l'unité, comme avant), sur la **seconde rangée** (celle du volume), à droite : le nom de la première rangée garde toute sa place pour défiler.
  - (ac) Il n'existait **aucune icône « copier » dans l'app** : j'ai ajouté `copy` (deux carrés superposés, trait de même épaisseur que la corbeille) à `icons.jsx`. « Effacer » reprend l'icône `trash` de l'app, en rose comme l'ancien mot. « Copier » garde le vert de l'ancien mot.
  - (af) Sur la page « Favoris », le cadre vert d'un favori déjà dans la commande est conservé ; le « + » rond mesure 32 px ; les deux barres de la page « Favoris » sont **entre le texte et l'étoile** puis **entre l'étoile et le « + »**.
  - (ag) Le « + » grisé est **inactif** (pas d'appui possible, couleur grise et un peu transparente) : « griser » est pris comme « griser et désactiver ». **Validé par Mehdi à 22:45 (« 1 - oui »).** Il se rallume si le produit sort de la commande.

Choix de Claude pour les retouches de 22:45 : (ai) et (aj) **validés par Mehdi à 22:55 (« 1 - oui »)**, (ah) **« 2 - garde »**, (ak) non modifié, (al) **« 3 - oui »** (étape séparée à venir), (am) et (an) **à valider par Mehdi** :
- (ah) **Le sigle « € » à la moitié du nombre** (règle de `MoneyAmount`, déjà en usage dans l'app), même sur une ligne de 12,5 px : le « € » mesure alors environ 6 px, très petit. Si c'est trop petit, on peut passer à 60 ou 70 % pour BibaRound.
- (ai) **Un prix tapé à la main reste sur sa ligne** quand on choisit, retire ou change de lieu (les prix de la carte, eux, sont retirés).
- (aj) Le choix de la monnaie à l'ajout reprend celle du lieu (jetons si le lieu est en jetons, euros sinon) ; sans prix saisi, la monnaie ne compte pas. Un prix en jetons s'écrit avec une décimale au plus, un prix en euros avec deux.
- (ak) Le prix de la page Favoris reprend la taille (12,5 px) et la couleur de celui de la liste ; la page Favoris n'a toujours pas de prix saisi à la main (un favori hors carte reste sans prix).
- (al) **La règle du « € » plus petit n'est appliquée que dans BibaRound** pour l'instant (validé : « 3 - oui », ils seront passés dans une étape séparée). D'autres écrans montrent encore le prix sans `MoneyAmount` (la carte d'un lieu par catégorie, les statistiques personnelles, le « Wrapped »). Je n'y ai pas touché, puisque la demande de Mehdi n'est qu'une « règle générale » : à lui de dire s'il faut les passer aussi.
- (am) **Le jeton rose est appliqué partout dans BibaRound** (bouton de choix de la monnaie, ligne, total, bouton « Commande », carte du lieu, favoris), pas encore dans les autres écrans de l'app, qui gardent leur jeton actuel. Il garde sa couleur rose même sur le bouton actif (fond vert).
- (an) Le titre « Prix (facultatif) » est plus long que le champ (72 px) : il dépasse en largeur sans élargir le champ, et la bascule € / jetons se décale un peu à droite.

## Simulation (en local, avec un faux serveur)

**Ligne de la commande, soirée et retouches de 22:15 à 22:27 : 36 contrôles** (nombre à deux chiffres, « × » et barres au même endroit d'une ligne à l'autre, ordre nombre, « × » collé, barre, nom ; nom de 70 caractères sur une seule ligne qui défile (jamais « … »), nom court qui ne défile pas ; « − » et « + » sur la première rangée, à droite du nom, l'étoile sur la seconde, sous le « + », dans la carte ; une barre de séparation entre le nom et ces boutons, au même endroit sur chaque ligne et sur les deux rangées, dans l'ordre nom, barre, boutons et étoile ; même contrôle sur la page « Favoris » (une ligne, qui défile ; de gauche à droite : le rond du produit et le texte, une barre, l'étoile, une barre, un seul « + » rond sans « − » ; les deux barres visibles ; le « + » d'un favori déjà dans la commande est grisé et inactif ; avec un lieu, le champ dit aussi « Rechercher dans BibAtlas » ; texte « Rechercher dans BibAtlas » sans points ; étoile de recherche pleine ; copier et effacer en icônes sans texte ; prix au bout de la rangée, à droite du volume et collé à la barre) ; le nom long défile aussi dans la liste des résultats de recherche et dans la carte du lieu (un nom court ne défile pas, aucun débordement) ; aucun débordement à 390 et à 340 px ; étoile pleine, aucun cœur restant ; favori daté de sa soirée ; encore là à 5 h 30, abandonné à 6 h 01, le lendemain à midi, ceux d'hier ou sans date abandonnés à l'ouverture ; la commande reste).

**Ajout, prix et sigle € (22:45 à 22:55) : 25 contrôles** (titre « Prix (facultatif) » et « Jetons (facultatif) », jeton rose du bouton et de la ligne ; champ du volume étroit et texte centré ; champ « Prix » facultatif, étroit et centré, avec € et jetons ; ajout sans prix comme avant ; ajout avec 2,50 € : ligne à part, prix au bout de la ligne ; Entrée dans le champ du prix ; total « 5,50 € » quand tous les verres ont un prix ; sigle € plus petit que le nombre sur la ligne, dans le total, sur la page Favoris et dans la carte du lieu ; titre « Jetons » et icône de jeton ; euros et jetons mélangés : pas de total ; les prix tapés à la main restent quand on choisit un lieu ; prix des favoris au bout de la ligne, détaché du volume, sans gras ; aucune erreur).

**Favoris : 34 contrôles** (aucune étoile de recherche sans favori ; une étoile par ligne, pas sur un produit générique ; favori gardé sur le téléphone avec sa clé « produit|volume » ; le plus récent en premier ; page « Favoris », « + » rond (ni « − » ni compteur) grisé et inactif dès que le produit est dans la commande (actif et vert sinon, un second appui n'ajoute rien), bouton « Commande (N) » ; étoile retirée et remise ; « Effacer » garde les favoris ; avec un lieu, le prix de la carte et la ligne de la carte ; favori hors carte sans prix, donc sans total ; rechargement ; mémoire illisible ; aucun débordement sur 390 px ; aucune erreur) ; les 31 de la première étape et les 43 de la carte sur sa page passent toujours.

**Retouche du 2026-12-28 (carte sur sa page, blocs à pastilles, lieux proches) : 43 contrôles** (lieux proches : bouton, position seulement à l'appui, liste avec distances, cachée pendant la recherche, choix d'un appui ; la page de commande sans aucun produit de la carte et qui tient dans l'écran ; la page de la carte : titre, pastilles de catégories, un bloc par produit, trois pastilles de volumes pour Jupiler avec le service quand le volume se répète, prix qui suit la pastille, compteur propre à chaque volume, produit à un seul volume, sans prix, sans volume ; bouton « Commande (N) · total » et son total, « − », retour à la commande en haut de page, flèche de retour ; recherche « Carte » puis « BibAtlas » en blocs ; rechargement ; retrait du lieu ; lieu sans prix, lieu sans carte ; aucun débordement sur 390 px ; aucune erreur) ; les 31 de la première étape passent toujours.

**Seconde étape, avant la retouche (carte sous le champ) : 48 contrôles** (recherche de lieu, choix, pastilles, lignes de carte avec volume, service et prix, « + » et « − » sur la carte, lignes séparées selon le prix, total et sa disparition sans prix, bouton flottant, recherche « Carte » puis « BibAtlas », mémoire et carte relue après rechargement, effacement qui garde le lieu, retrait du lieu qui enlève les prix et rejoint les doublons, copie sans prix, carte sans prix, lieu sans carte, aucun débordement sur 390 px, aucune erreur) ; les 31 de la première étape passent toujours. Build OK. Pas essayé sur un vrai téléphone ni avec la vraie base.

**Première étape :**

31 contrôles de l'écran (titre, recherche, volume prérempli, ajout, somme des lignes, quantités, mémoire après rechargement, copie, effacement avec confirmation, aucune boisson trouvée, touche Entrée, mémoire illisible, retour, aucun débordement sur 390 px, aucune erreur) ; 8 de l'accueil (masqué, base muette, actif, grisé) ; côté Gestion, les 22 de la page Affichage (dont « Actif » permis pour Round et refusé pour Job). Build OK. Pas essayé sur un vrai téléphone.
