# Le jeu du bar (nom à trouver)

> Règles proposées, **à relire par Mehdi**. Écrit le 2026-12-31. **Rien n'est codé.**
> Tous les chiffres sont des propositions de départ, à régler après essai.

## 1. L'idée

Tu tiens un bar qui grandit pendant des mois. Il gagne de l'argent de jeu tout seul, même quand l'app est fermée.
Pour aller plus vite et débloquer le meilleur, il faut des **BibaCaps**, qu'on gagne en contribuant à BibAtlas.

**Décidé par Mehdi le 2026-12-31**

- Pas d'argent réel. Les BibaCaps ne s'achètent pas.
- Une contribution (produit, lieu…) est récompensée **quand elle est validée dans la Gestion**.
- Les checks et les notes sont récompensés aussi, pour **toutes** les boissons (café, soda, bière…). Ils sont crédités automatiquement, surtout la première fois, avec un maximum par jour.
- Deux vues : le plan (du haut) et chaque pièce (de face), avec les pastilles de l'app comme onglets.
- La carte des boissons et ses 3 points par boisson.
- La conquête de la carte est un autre jeu, pour plus tard, en OFF.

## 2. Les deux monnaies

| | La caisse | Les BibaCaps |
|---|---|---|
| D'où ça vient | Le bar, heure par heure | BibAtlas : ajouts, corrections, checks, notes |
| À quoi ça sert | Acheter et améliorer les objets | Ouvrir des pièces, lancer un coup de feu, décors spéciaux |

« BibaCaps » est un nom provisoire.

## 3. Gagner des BibaCaps

### Crédité automatiquement (10 par jour au maximum)

| Action | BibaCaps |
|---|---|
| Premier check d'un produit | 1 |
| Première note d'un produit | 1 |
| Premier check d'un lieu | 2 |
| Première appréciation d'un lieu | 1 |
| Check ou note déjà fait sur la même fiche | 0 |

Au-delà de 10, la boisson entre quand même à la carte du bar. Seuls les BibaCaps s'arrêtent jusqu'au lendemain.
La journée va de 6 h à 6 h, comme dans BibaCare.

### Crédité après validation dans la Gestion (sans maximum)

| Contribution | BibaCaps | Quand |
|---|---|---|
| Nouveau produit | 20 | La fiche passe à « Complet » |
| Nouveau lieu | 20 | La fiche passe à « Complet » |
| Nouveau shop | 15 | La fiche passe à « Complet » |
| Correction ou info manquante | 5 | La suggestion est marquée « Traité » |

- Un doublon, une fiche refusée ou une suggestion ignorée : 0.
- Une fiche ne rapporte qu'une fois, même si elle repasse par « Complet ».
- L'utilisateur reçoit une notification : « Ta fiche est validée. +20 BibaCaps. »
- Rien à faire de plus dans la Gestion : le crédit suit le changement de statut.

### Collections

Une collection terminée : 25 BibaCaps, une seule fois.

## 4. Le bar

**Première version : 3 pièces** (Bar, Terrasse, Cuisine) × 8 objets × 5 niveaux = 120 améliorations.

- On commence avec le Bar, un comptoir et 50 en caisse.
- La Terrasse s'ouvre pour **25 BibaCaps**, la Cuisine pour **60**.
- Un objet rapporte « sa base × son niveau » par heure. Le premier rapporte 3 par heure, le dernier environ 50 par niveau.
- Le premier objet coûte 25. Les derniers coûtent plus de 10 000.
- Le bar encaisse pendant **8 heures**, puis s'arrête jusqu'à la visite suivante.
- Un **coup de feu** double les gains pendant 4 heures, pour 5 BibaCaps, une fois par jour.

**Durée mesurée par simulation** (premier jet, un joueur qui achète toujours le moins cher) :

| Visites par jour | Contribution régulière (4 BibaCaps par jour) |
|---|---|
| 1 | environ 14 semaines |
| 2 | environ 8 semaines |
| 3 | environ 5 semaines |

Contribuer beaucoup ouvre les pièces plus tôt (Cuisine au 10e jour au lieu du 57e pour un joueur occasionnel), mais ne finit pas le jeu à la place du joueur.
Après, ce sont les collections, les nouvelles pièces et les autres établissements qui prennent le relais.

## 5. La carte des boissons

- Un produit entre à la carte dès son premier check.
- Il a 3 points : **checké**, **noté**, **fiche complétée par toi**.
- Chaque point rapporte 1 par heure de plus au bar.
- Le 3e point est donné à la personne qui a ajouté le produit, ou dont une correction a été acceptée.
- Fiche déjà complète : confirmer que les infos sont justes donne aussi le 3e point (sans BibaCaps). À construire.
- Les produits ajoutés par toi sont en vert fluo.
- Une collection finie en ouvre une autre (pays, province, style, torréfacteur…).

## 6. Éviter la triche et les abus

- **Tout est calculé par le serveur** : solde, gains, prix. L'app ne fait qu'afficher. Sinon il suffirait de changer un chiffre sur son téléphone.
- Chaque gain est écrit dans un journal (qui, quoi, combien, quand), avec un seul gain possible par action et par fiche.
- Une contribution frauduleuse peut être annulée depuis la Gestion : les BibaCaps sont repris, sans descendre sous zéro.
- Un classement éventuel entre Bibax ne se fera pas sur les BibaCaps.

## 7. Ce que ça demande à la base actuelle

| Besoin | État au 2026-12-31 |
|---|---|
| Savoir qui a ajouté une fiche | Existe : `submitted_by` et `created_via` (produits, lieux, shops) |
| Savoir qu'elle est validée | Existe : statut `to_process` puis `complete` |
| Savoir qui a suggéré une correction | Existe : `entity_reports.reported_by` et son statut |
| Checks | Existent : `drink_checkins`, `venue_checkins`, `solo_checkins` |
| Journal des BibaCaps, état du bar | **À créer** |
| Envoyer une photo ou une info précise dans une suggestion | **À vérifier** : une suggestion est aujourd'hui un motif et un commentaire |
| Produit ajouté à la carte d'un lieu | **Non récompensé en première version** : ça s'applique sans validation |

Les checks faits dans les tournées de BibaRoom ne sont pas comptés en première version.

## 8. À trancher par Mehdi

1. **Contributions passées** : les récompenser au lancement du jeu, ou partir de zéro ?
   Proposition : partir de zéro pour les BibaCaps, mais mettre à la carte les produits déjà checkés.
2. **Marques et producteurs** ajoutés par un utilisateur : 15 BibaCaps, comme un shop ?
3. **Nom du jeu.**

## 9. Ordre de construction proposé

1. Essai jouable sur le téléphone (plan, Bar, caisse), sans BibaCaps, pour juger si on a envie de revenir.
2. Journal des BibaCaps et crédit automatique (SQL).
3. Carte des boissons et collections.
4. Terrasse, Cuisine, coup de feu.
5. Réglages dans la Gestion : montants, prix, actif ou masqué.
