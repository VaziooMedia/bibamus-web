# BibaRound : prise de commande rapide d'une tournée

> **Statut : première étape EN LIGNE le 2026-12-28** (PR 556 de bibamus-web et PR 137 de Bibamus-Management, déploiements verts). La seconde étape, le lien facultatif avec la carte boissons d'un lieu, est décidée (« 3 oui » de Mehdi, le 2026-12-28) mais pas encore construite.
> Dernière mise à jour : 2026-12-28 (**création du document** : l'écran `BibaRoundScreen.jsx`, le bouton « Round » de l'accueil, la clé `round` de `HOME_TILE_KEYS`).

## La demande

Mehdi, le 2026-12-28 à 20:37 : « Sur l'app, on va construire BibaRound. C'est juste une page de prise de commande rapide. Comme un bloc note où l'on écrit ce que les gens boivent lors d'une tournée, sans passer par un salon. Sans prise de tête. On peut évidement relier ça à BibAtlas. Pourquoi à la carte boissons d'un lieu. »

Puis à 20:41 : « Il n'y a même pas besoin d'écrire les noms des personnes faisant partie de la commande. Lorsqu'on se ramène avec les verres de la commande, on sait distribuer les verres aux personnes en leur demandant quoi est à qui. »

## Ce que fait l'écran (`src/components/BibaRoundScreen.jsx`)

- Un titre « Biba » (blanc) + « Round » (vert fluo), un champ **« Chercher dans BibAtlas... »** : la même recherche que partout dans l'app (`searchDrinks`, 350 ms après la dernière touche, deux lettres au moins).
- Un appui sur un résultat ouvre le **choix du volume** (champ « Volume (cl.) », ou « Poids (g.) » pour un snack), **prérempli avec le volume habituel de la fiche produit** s'il est connu. « Ajouter » (ou la touche Entrée) ajoute la boisson ; « Annuler » ne fait rien. Après l'ajout, la recherche est vidée et le champ reprend le focus, prêt pour la boisson suivante.
- La **commande** est une liste, une ligne par produit et par volume : « **2 ×** Jupiler 25 cl. », avec un « − » et un « + » (descendre à zéro retire la ligne). Le même produit au même volume s'additionne ; un autre volume fait une autre ligne. L'en-tête dit « Commande (N) », N étant le nombre total de verres.
- **« Copier »** met la commande en texte dans le presse-papiers (une ligne par produit, « 2 × Jupiler 25 cl. ») et affiche « Commande copiée » ; **« Effacer »** vide la commande après confirmation (la fenêtre commune `askConfirm`, « Effacer la commande ? »).
- **Aucun nom de personne** : on ne note que les boissons.

## Où la commande est gardée

**Sur le téléphone seulement** (`localStorage`, clé `bibamus.bibaRound.v1`), jusqu'à ce qu'on l'efface. **Rien n'est envoyé à la base de données, rien ne va dans les statistiques.** Une valeur illisible en mémoire donne une commande vide.

## Le bouton de l'accueil

- Clé `round` (« Round », écrit « Biba » + « Round » comme les autres), sous-titre d'origine « **Commande rapide d'une tournée** » (modifiable depuis la Gestion, comme les autres).
- `HOME_TILE_KEYS` compte maintenant sept clés (`round` après `flash`) ; l'état d'origine de `round` est **masqué**. La ligne `round` existe dans `home_tiles` (masquée, place 7, depuis le 2026-12-28) : **le bouton n'apparaît donc qu'après avoir été réglé sur « Actif » dans la Gestion (Fonctionnalités → Affichage)**. La clé `job` reste ignorée par l'app.
- Côté Gestion, « Actif » est permis pour BibaRound depuis le 2026-12-28 (`hasScreen: true`, `src/data/homeTiles.js` de Bibamus-Management).
- Écran : `screen === "bibaRound"` dans `App.jsx`, `goToBibaRound` passé à `HomeScreen`.

## Pas dans cette première version (volontairement)

Dérivés (Mazout, Tango, Coca…), type de service, choix Spiritueux / Shot, lecture d'étiquette par IA, ajout d'un produit absent de BibAtlas, prix et total, lien avec un lieu. Chaque point peut venir ensuite si Mehdi le veut.

## Choix de Claude, validés par Mehdi le 2026-12-28 (« 1 - oui »)

- (a) « Pourquoi à la carte boissons d'un lieu » est lu comme « pourquoi pas aussi relier à la carte d'un lieu » : c'est la **seconde étape**, facultative (choisir un lieu ; ses boissons et ses prix passent en premier).
- (b) Mémoire sur le téléphone seulement, pas de base de données ni de statistiques.
- (c) Le bouton reste masqué tant que Mehdi ne l'active pas depuis Affichage.
- (d) Un appui sur un résultat ouvre le choix du volume (puis « Ajouter ») plutôt que d'ajouter tout de suite au volume habituel.
- (e) Boutons « Copier » et « Effacer » en simples textes, « − » et « + » sur chaque ligne ; aucun texte d'explication sur la page.

## Simulation (en local, avec un faux serveur)

31 contrôles de l'écran (titre, recherche, volume prérempli, ajout, somme des lignes, quantités, mémoire après rechargement, copie, effacement avec confirmation, aucune boisson trouvée, touche Entrée, mémoire illisible, retour, aucun débordement sur 390 px, aucune erreur) ; 8 de l'accueil (masqué, base muette, actif, grisé) ; côté Gestion, les 22 de la page Affichage (dont « Actif » permis pour Round et refusé pour Job). Build OK. Pas essayé sur un vrai téléphone.
