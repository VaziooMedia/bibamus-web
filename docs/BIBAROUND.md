# BibaRound : prise de commande rapide d'une tournée

> **Statut : première étape EN LIGNE le 2026-12-28** (PR 556 de bibamus-web et PR 137 de Bibamus-Management, déploiements verts). **Seconde étape** (le lien facultatif avec la carte boissons d'un lieu, « 3 oui » de Mehdi le 2026-12-28) : **EN LIGNE le 2026-12-28** (PR 558 de bibamus-web, déploiement vert), validée par Mehdi (« 1 - je valide »).
> Dernière mise à jour : 2026-12-28 (**seconde étape : le lieu facultatif et sa carte (volumes, prix, total), « + » pour ajouter un verre ; EN LIGNE le 2026-12-28, PR 558 de bibamus-web, déploiement vert**) ; 2026-12-28 (**création du document** : l'écran `BibaRoundScreen.jsx`, le bouton « Round » de l'accueil, la clé `round` de `HOME_TILE_KEYS`).

## La demande

Mehdi, le 2026-12-28 à 20:37 : « Sur l'app, on va construire BibaRound. C'est juste une page de prise de commande rapide. Comme un bloc note où l'on écrit ce que les gens boivent lors d'une tournée, sans passer par un salon. Sans prise de tête. On peut évidement relier ça à BibAtlas. Pourquoi à la carte boissons d'un lieu. »

Puis à 20:41 : « Il n'y a même pas besoin d'écrire les noms des personnes faisant partie de la commande. Lorsqu'on se ramène avec les verres de la commande, on sait distribuer les verres aux personnes en leur demandant quoi est à qui. »

## Ce que fait l'écran (`src/components/BibaRoundScreen.jsx`)

- Un titre « Biba » (blanc) + « Round » (vert fluo), un champ **« Chercher dans BibAtlas... »** : la même recherche que partout dans l'app (`searchDrinks`, 350 ms après la dernière touche, deux lettres au moins).
- Un appui sur un résultat ouvre le **choix du volume** (champ « Volume (cl.) », ou « Poids (g.) » pour un snack), **prérempli avec le volume habituel de la fiche produit** s'il est connu. « Ajouter » (ou la touche Entrée) ajoute la boisson ; « Annuler » ne fait rien. Après l'ajout, la recherche est vidée et le champ reprend le focus, prêt pour la boisson suivante.
- La **commande** est une liste, une ligne par produit et par volume : « **2 ×** Jupiler 25 cl. », avec un « − » et un « + » (descendre à zéro retire la ligne). Le même produit au même volume s'additionne ; un autre volume fait une autre ligne. L'en-tête dit « Commande (N) », N étant le nombre total de verres.
- **« Copier »** met la commande en texte dans le presse-papiers (une ligne par produit, « 2 × Jupiler 25 cl. ») et affiche « Commande copiée » ; **« Effacer »** vide la commande après confirmation (la fenêtre commune `askConfirm`, « Effacer la commande ? »).
- **Aucun nom de personne** : on ne note que les boissons.

## Le lieu et sa carte (seconde étape)

Le lieu est **facultatif** : sans lieu, tout se passe comme ci-dessus.

- Un lien discret **« Choisir un lieu »** (petite icône de lieu) sous le titre ouvre un champ **« Chercher un lieu... »** (`searchVenues`, 350 ms après la dernière touche, deux lettres au moins, huit résultats au plus : rond de profil, nom, ville). La croix referme la recherche ; « Aucun lieu trouvé. » quand rien ne correspond. Ce n'est pas le sélecteur complet des salons BibaRoom (pas de proposition d'ajouter un lieu absent).
- Le lieu choisi s'affiche en un cadre (rond de profil, nom, ville) avec une **croix** pour le retirer, sans confirmation. Le champ de recherche devient « Chercher une boisson... ».
- **Sa carte boissons apparaît sous le champ**, tant qu'aucune recherche ni choix de volume n'est en cours : pastilles « Tous » + les catégories présentes (les mêmes que dans la composition d'une tournée), puis une **ligne par volume** (nom, volume, mode de service quand il est connu, prix). La carte se lit comme ailleurs dans l'app : `venueMenuWithFiches` → `flattenMenu` → `resolveMenuItem` avec les fiches lues par `useTargetedDrinks`. Un produit dont la fiche n'existe plus est ignoré.
- Un **« + »** ajoute un verre **au volume et au prix de la carte**, sans rien régler. Une fois commandé, la ligne montre la quantité avec « − » et « + » (le « + » reste au bord droit).
- **La recherche reste là** : en tapant, les verres de la carte qui correspondent viennent d'abord (groupe « Carte », avec leur prix), puis les résultats de BibAtlas (groupe « BibAtlas ») qui s'ajoutent comme avant, sans prix. Sans lieu, l'écran n'a pas de groupes.
- **Le total** (« Total 24,50 € » à droite de « Commande (N) ») n'est donné **que si chaque verre de la commande a un prix** : un total partiel serait trompeur. Un prix de 0 ou absent veut dire « prix inconnu ». Les prix sont dans la devise du lieu (euro, ou jeton). Chaque ligne affiche son prix (quantité × prix) quand elle en a un.
- Sur une longue carte, la commande est loin en bas : un bouton arrondi flottant **« Commande (N) · total »** reste en bas de l'écran et y mène.
- Une ligne de la commande est propre à **un produit, un volume et un prix** : le même produit au même volume mais à un autre prix (un fût et une bouteille, par exemple) fait deux lignes. Un verre ajouté depuis BibAtlas n'a pas de prix et ne se confond pas avec celui de la carte.
- **Retirer ou changer de lieu enlève les prix** de la commande (ils appartenaient au lieu) : les verres restent, et deux lignes qui ne se distinguaient que par leur prix n'en font plus qu'une. **« Effacer » vide la commande mais garde le lieu.**
- **« Copier »** ne change pas : les verres seulement, sans prix.

## Où la commande est gardée

**Sur le téléphone seulement** (`localStorage`, clé `bibamus.bibaRound.v1`), jusqu'à ce qu'on l'efface. Le lieu choisi se garde de la même façon (clé `bibamus.bibaRound.venue.v1`) : seulement de quoi l'afficher (identifiant, nom, ville, rond de profil, devise), **jamais sa carte, relue à chaque ouverture** (`loadVenuesByIds`) pour qu'elle soit à jour. **Rien n'est envoyé à la base de données, rien ne va dans les statistiques.** Une valeur illisible en mémoire donne une commande vide.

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
- (e) Boutons « Copier » et « Effacer » en simples textes, « − » et « + » sur chaque ligne ; aucun texte d'explication sur la page.

## Choix de Claude pour la seconde étape, validés par Mehdi le 2026-12-28 (« 1 - je valide » ; « 2 - oui » pour le bouton flottant)

- (f) Choix du lieu par une recherche simple (nom ou ville), pas par le sélecteur complet des salons.
- (g) Carte affichée sous le champ avec les pastilles de catégories ; une ligne par volume ; « + » direct (volume et prix de la carte) ; quantité réglable sur la ligne.
- (h) La recherche reste en place avec un lieu : « Carte » d'abord, « BibAtlas » ensuite.
- (i) Total seulement quand chaque verre a un prix ; prix de 0 = inconnu.
- (j) Retirer ou changer de lieu enlève les prix, les verres restent ; « Effacer » garde le lieu.
- (k) Bouton flottant « Commande (N) · total » sur une longue carte.
- (l) « Copier » sans les prix.

## Simulation (en local, avec un faux serveur)

**Seconde étape (lieu et carte) : 48 contrôles** (recherche de lieu, choix, pastilles, lignes de carte avec volume, service et prix, « + » et « − » sur la carte, lignes séparées selon le prix, total et sa disparition sans prix, bouton flottant, recherche « Carte » puis « BibAtlas », mémoire et carte relue après rechargement, effacement qui garde le lieu, retrait du lieu qui enlève les prix et rejoint les doublons, copie sans prix, carte sans prix, lieu sans carte, aucun débordement sur 390 px, aucune erreur) ; les 31 de la première étape passent toujours. Build OK. Pas essayé sur un vrai téléphone ni avec la vraie base.

**Première étape :**

31 contrôles de l'écran (titre, recherche, volume prérempli, ajout, somme des lignes, quantités, mémoire après rechargement, copie, effacement avec confirmation, aucune boisson trouvée, touche Entrée, mémoire illisible, retour, aucun débordement sur 390 px, aucune erreur) ; 8 de l'accueil (masqué, base muette, actif, grisé) ; côté Gestion, les 22 de la page Affichage (dont « Actif » permis pour Round et refusé pour Job). Build OK. Pas essayé sur un vrai téléphone.
