# BarLife (jeu du bar qui grandit) et Fizz (monnaie de BibaPlay)

> Règles proposées, **à relire par Mehdi**. Écrit le 2026-12-31. Seul un essai sans Fizz est codé.
> Un essai jouable existe (voir « Essai jouable »).
> Tous les chiffres sont des propositions de départ, à régler après essai.

## 0. La société, les deux caisses et la banque (Mehdi, 2027-01-01, de 17:10 à 18:38)

**Cette partie remplace tout ce qui parle de « Caps » plus bas.** Montants plus bas : ceux de BarLife sont à diviser par 10, ceux du portefeuille à multiplier par 10. Les Caps n'existent plus.

- **Une seule monnaie, le Fizz, dans deux caisses** : le **portefeuille privé** (serveur : checks, notes, BibAtlas) et la **caisse de la société** (le jeu : ce que gagnent les bars). Mehdi : une société dont l'argent « ne peut pas être ressorti », sauf de petits dividendes.
- **Le portefeuille privé sert seulement à** créer la société, ouvrir un bar, entrer dans un bar à trois et rembourser la banque. La société paie tout le reste (objets, équipe, imprévus, Terrasse, Cuisine, coup de feu). Pas de bouton « Investir ».
- **Apport privé** : 200 (1er bar, devient la caisse de départ), 500, 1 000, 2 000. À partir du 2e, la société paie en plus le prix du thème. Le numéro compte les bars ouverts au moment même.
- **Banque** : curseur, au moins 10 % pour le joueur, jamais plus que ce qu'il possède. Intérêts = prêt × part du prêt × taux maximum / 90 (30 % de prêt : 10 %, 60 % : 20 %, 90 % : 30 %), fixés au départ. Il faut tout rembourser avant d'ouvrir un autre bar. Aucune pénalité de retard.
- **Dividendes** : 50 par bar et par semaine (4 bars au maximum), du lundi 6 h au lundi 6 h ; la banque est servie d'abord.
- **Pas de cadeau de bienvenue** : avec moins de 20 Fizz, l'app propose de checker quelque chose, avec ou sans alcool.
- **Nom** : juste « Vazioo » jusqu'à 2 bars ; au 3e, « Vazioo Group » tout seul, avec un écran de fête montré une fois. Acquis même après une vente. Le bar à trois ne compte pas.
- **Gains privés** : premier check d'un produit 10, d'un lieu 20, première note 10 ; checks suivants 2 et 4, une fois par jour et par fiche, 10 par jour au maximum ; 50 par jour en tout. Changer une note ne rapporte rien. Produit ou lieu validé 100, shop 75, suggestion 25, collection 100.
- **Carte des boissons** : 2 points = 1 Fizz par heure, et jamais plus que les ventes du bar (proposition de Claude : sans ce plafond, une grande carte payait tout dès le premier jour).
- **Coup de feu** : retiré le 2027-01-02, remplacé par « Le service » (plus bas).
- **Terrasse** 2 500 et **Cuisine** 8 000, payées par la société (proposition de Claude).
- **Bar à trois** : 200 privés et 10 000 de la société, chacun.
- **Départ à zéro** pour la partie existante (accord de Mehdi, 18:38).
- **BarLife se limite aux bars** : pas de restaurant ni d'hôtel.

- **Noms et style** (Mehdi, 19:47 et 19:50) : le portefeuille privé s'appelle **FizzWallet** (« Fizz » blanc, « Wallet » vert). Le mot « Fizz » seul s'écrit « Fiz » en blanc et le dernier « z » en vert (`BrandWords.jsx`), sauf dans les petites lignes grises, les textes roses et les boutons verts. Noms : 18 caractères, annoncés dans le champ vide (exception voulue à la règle « pas de texte grisé »).

**Code** : script `bibamus-sql-fizz-6-societe.sql` (tenu de côté, **LANCÉ par Claude le 2027-01-01 vers 19:15 par la connexion Supabase, avec l'accord de Mehdi** ; contrôle : 23 / 0 / 50 / 7 / 0 / 0, conforme ; table fermée `bar_companies`, fonctions `open_bar_company`, `repay_bar_loan`, `take_bar_dividend`). App : `BarLifeCompany.jsx` (création, « Mes Fizz », apport, fête), `FizzAmount.jsx` (jeton et montant), `companyLoan.js` (calcul du prêt, pour l'affichage). L'état d'une partie passe en `v: 2` ; les parties `v: 1` sont refusées.
**Fermé au mauvais moment** : le serveur compte les ouvertures payées (`opened`), la partie celles qui sont faites (`city.opened`). S'il en a une de plus, elle s'ouvre sans repayer. Les dividendes se rattrapent de la même façon (`city.dividends`).
**Limite connue** : la caisse de la société est calculée sur l'appareil. La gonfler ne permet pas de sortir plus que les dividendes.

**Étapes suivantes, dans cet ordre (accord de Mehdi)**
1. **Acheter ou louer** : fait, voir « Louer ou acheter » juste en dessous.
2. **Sa propre bière « à façon »**, débloquée au stade « Group » : nom, style, couleurs, étiquette dessinée, investissement par brassin, plus rentable que celle du fournisseur. Visible par les Bibax en visite, jamais dans BibAtlas.

### Ta propre bière (Mehdi, 2027-01-02, 01:07 et 01:17 ; construite le même jour)

- Débloquée au stade « Group » : onglet « Bière » de la Ville, et un rond au milieu du plan. Calcul : `barBeer.js` ; écrans : `BarLifeBeer.jsx` ; rangée dans `city.beer`.
- **8 styles**, chacun plaît à deux clientèles (+ 50 %) : Blonde (étudiants, habitués, supporters), Ambrée (habitués, aînés), Triple (touristes, after-work), Brune (touristes, aînés, profs), IPA (after-work, sportifs), Black (voyageurs, sportifs), Fruitée (étudiants, voyageurs), Sans alcool (familles, voyageurs). Chaque style couvre deux quartiers. Pas de « plaît aux femmes » (Claude l'a déconseillé, Mehdi est d'accord avec les étudiants).
- **Une deuxième clientèle par quartier** (idée de Mehdi) : habitués (Vieille Ville), after-work (Gare), aînés (Marché), profs (Campus), sportifs (Stade). Seule la bière en tient compte ; aucun objet ne leur plaît encore.
- **Canette ou bouteille**, une fois par style : + 10 % (canette : étudiants, sportifs, voyageurs, after-work ; bouteille : touristes, habitués, familles, aînés). Les deux bonus s'additionnent.
- **Brassin** : 24 heures de cuve, puis vente pendant 1, 3 ou 7 jours. Prix : 60, 55 ou 50 % des ventes attendues sans bonus. Ventes : 10 % de celles de chaque bar (sans la carte), fixées au lancement. Pas au bar à trois. Le suivant se prépare pendant la vente. La vente ne s'arrête pas quand l'app est fermée.
- **Gamme** : le 1er style coûte 5.000, le 2e 10.000, le 3e 15.000… Chaque style ajouté donne + 10 % aux prochains brassins de tous. 3 styles au plus en même temps (cuve ou vente).
- Équilibre calculé : une première bière ajoute 7 à 9 % au gain du groupe ; les huit styles créés, trois en vente, environ la moitié.
- Nom, style et emballage définitifs ; l'étiquette se redessine gratuitement (forme et dessin communs à la marque, couleurs par style).
- **Notification** « Ton brassin est prêt » (centre et push) et bière visible en visite, sans montant : script `bibamus-sql-barlife-9-biere.sql` (tenu de côté, testé sur un Postgres local, **LANCÉ par Claude le 2027-01-02 vers 01:45 par la connexion Supabase, avec l'accord de Mehdi** ; contrôle : 3 / false / true / 1 / false / 0, conforme).

### Le Stade, cinquième quartier (idée des supporters : Mehdi, 2027-01-02, 01:38 ; principe accepté à 01:42, écrans à 01:53 ; construit le même jour)

- Publics : Supporters et Sportifs. Le Campus garde les Étudiants et gagne les Profs. La Blonde plaît aussi aux Supporters.
- Deux matchs par semaine (mercredi 20 h, samedi 18 h), 4 heures. Loyer le plus cher (20 par heure). Le gain s'encaisse à la fin, même caisse pleine.
- Calcul : × 3 seul ne suffit pas (le bar ne ferait pas mieux qu'ailleurs). Proposition : × 3 sans rien faire, × 6 si le match est préparé (3 heures de ventes payées d'avance), + 25 % en cas de victoire. À objets égaux, le Stade rapporte alors environ 20 % de plus que la Gare si les matchs sont préparés, moins de 10 % sinon.
- Écrans et règles acceptés par Mehdi (2027-01-02, 01:53). Ouvert au stade « Group ». Notification quelques heures avant le match, seulement pour ceux qui ont un bar au Stade.
- **Idée de Mehdi, à développer** : de vrais matchs de football, reliés à un jeu de pronostics Bibamus, sans argent. Proposition de Claude : lus par le serveur (une source de données, jamais l'app directement), pronostic gratuit sans aucune mise, même en Fizz (la loi belge vise « un enjeu de nature quelconque » : à faire vérifier), pas de logos de clubs, clubs inventés quand il n'y a pas de match.
- **Construit** : `barMatch.js` (calendrier, score, gains ; le même match pour tout le monde), quartier `stadium` dans `barCity.js`, `Stadium` et `MatchCard` dans `BarLifeCity.jsx`. Un match dure 4 heures. Huit adversaires inventés, victoire une fois sur deux. Les 4 derniers matchs non encaissés sont gardés. Fermé avant le « Group ». Deux objets pour les supporters, utiles dès maintenant : Mur de maillots et Écran géant (pas au bar à trois : le serveur tient sa propre liste).
- **Son club au Stade** (accord de Mehdi, 03:05) : en bas du bloc « Prochain match », on choisit un vrai club. Ses matchs remplacent ceux de FC BibaCity, un au plus par moitié de semaine (lundi 6 h à vendredi midi, vendredi midi à lundi 6 h) : toujours deux matchs par semaine, donc aucun club n'est plus rentable. Un match commencé avant le choix ne compte pas, et on ne change pas de club pendant un match ni avant d'avoir encaissé le dernier. Code : `setClub`, `slotOf` (`barMatch.js`), `chooseClub` (`barLife.js`), `ClubSheet`, `src/data/football.js`. La ligne n'apparaît que lorsque la base contient des clubs.
- **Notification** 5 heures avant, sauf si le match est déjà préparé : script `bibamus-sql-barlife-10-matchs.sql` (tenu de côté, testé sur un Postgres local, **LANCÉ par Claude le 2027-01-02 vers 02:30 par la connexion Supabase, avec l'accord de Mehdi** ; contrôle : 1 / false / 1, conforme).

### Les objets des nouveaux publics (accord de Mehdi, 2027-01-02, 02:28)

- Deux par public : Habitués (casier à chopes, poêle à bois), After-work (planches apéro, platines), Aînés (table de cartes, fauteuils et journaux), Sportifs (vitrine à trophées, table de la 3e mi-temps), Profs (tableau de quiz, coin lecture), Supporters (mur de maillots, écran géant). Pas au bar à trois (`solo`).
- Pour une place vide, la liste montre d'abord les 7 objets à bonus ; les autres sont derrière « Les autres objets ».
- Mehdi : « le port d'écharpe est totalement rare ». Le mur d'écharpes est devenu un mur de maillots, et les supporters ont un fanion.

### Predict : vrais matchs et défis (idée de Mehdi, 2027-01-02 ; maquette, rien de codé)

- **L'ancien Predict est à supprimer** (Mehdi, 02:41 : « très mal fait », un jeu de test fait précipitamment, « le jeu en lui-même ne vaut rien »). On garde seulement le titre ; le nouveau jeu est écrit de zéro et rien de l'ancien n'est repris. Il est déjà masqué dans la Gestion. À retirer en même temps : `PredictScreens.jsx`, `predictGames.js`, l'entrée depuis un salon ; la table `predict_games` seulement avec son accord.
- Onglets de la maquette : Matchs (victoire, nul, défaite, score exact facultatif, modifiable jusqu'au coup d'envoi), Défis, Classement de la semaine.
- Vrais matchs lus par le serveur (Ligue des champions et grands championnats d'abord, le championnat belge peut attendre). Noms des clubs et initiales, jamais leurs logos.
- Défi entre Bibax sur un match, **sans mise ni gage** : le gagnant reçoit des Fizz offerts par l'app. Pronostics cachés jusqu'au coup d'envoi.
- Montants : bon résultat 10, score exact 30, défi gagné 20, 150 au maximum par semaine (FizzWallet).
- Lien avec BarLife : on choisit son club, ses vrais matchs remplissent le bar du Stade ; FC BibaCity quand il ne joue pas.

### Les aides « ? » (Mehdi, 2027-01-01, 22:17)

- « Si ça n'est pas très clair pour moi, ça le sera encore moins pour l'utilisateur » : un petit « ? » à côté de chaque chose à expliquer (`Help` dans `BarLifeRules.jsx`, `about` = le titre du chapitre). Il ouvre ce chapitre seul. Un seul texte pour les règles et les aides.
- Placés sur : carte, collections, décision du jour, imprévus, protections, coup de feu, événements, quartier à ouvrir, apport et banque, loyer et murs, bars à thème, bar à trois, visites, « Mes Fizz ».
- Toute nouvelle mécanique reçoit son chapitre et son « ? ».

### Louer ou acheter (Mehdi, 2027-01-01, 20:05 à 20:17)

- Murs = 1.000 heures de loyer (environ 6 semaines), payés par la société : Place du Marché 6.000, Campus 9.000, Gare 10.000, Vieille Ville 12.000. À l'ouverture ou plus tard. Plus de loyer ensuite.
- Ils prennent 1 % de leur prix par jour, jusqu'à + 30 % (accord de Mehdi) : sinon un objet au même prix rapporte toujours plus. Ils s'ajoutent au prix de vente ; la valeur du bar lui-même se calcule toujours avec le loyer.
- **Le premier bar paie 1 Fizz de loyer par heure** (« Rien n'est gratuit », « un loyer très raisonnable pour le principe »). Ses murs s'achètent plus tard pour 1.000 Fizz, mêmes règles (accord de Mehdi, 20:34), jamais à la création.
- La banque ne prête pas pour les murs. Le bar à trois reste loué.
- Milliers avec un point : « 1.000 » (`thousands.js`). Le jeton Fizz accompagne aussi le loyer.
- Code : `walls` dans chaque bar de la ville (`barCity.js`), `buyWalls`, `openCost`, `CLASSIC_RENT` (`barLife.js`). Aucun SQL.


### Améliorer un objet : une flèche, puis une bulle (Mehdi, 2 janvier 2027)
- Dans le dessin, **une seule indication** : une flèche verte (le rose a été essayé puis abandonné) sur les objets que la caisse permet d'améliorer. Points de niveau, prix et cadres essayés puis refusés : « ça fait trop rempli ».
- On touche **la flèche** (pas l'objet), ou une personne : ses infos s'affichent dans **une bulle** à côté (`SceneBubble.jsx`), plus sous le dessin. Nom, niveau, ce qu'il rapporte, le bouton (et Revendre dans un bar à thème).
- Un objet sans flèche ne réagit pas ; la ligne sous le dessin dit combien de Fizz manquent pour la prochaine amélioration. Exception, les bars à thème : un objet sans flèche reste touchable, sinon on ne pourrait pas le revendre.
- Toucher ailleurs ferme la bulle. « Encaisser » reste toujours en place dessous.
- Restent sous le dessin, car trop longs pour une bulle : le catalogue d'une place vide, l'équipe d'un bar à thème, l'ouverture d'une pièce depuis le Plan.

### Le service (demande de Mehdi, 2027-01-02, 13:02 ; essai jouable aimé à 13:27, construit dans le jeu le même jour)
- **Le problème** : on ne reste pas sur le jeu. On encaisse, on améliore en 2 ou 3 clics, puis il n'y a plus rien à faire.
- **L'idée** : ouvrir son premier bar 90 secondes et servir soi-même. La bière se tire en gardant le doigt, puis en lâchant entre les deux traits ; le reste se touche ; toucher le client le sert, et toucher une boisson du plateau la donne au client le plus pressé qui l'attend (réflexe de Mehdi, 14:02). Elle ne se jette, en deux touchers, que si personne n'en veut. On peut utiliser deux doigts à la fois.
- **Il remplace le coup de feu** (oui de Mehdi) : bouton « Servir les clients » sous « Encaisser », dans le Bar et dans la Ville. Les fonctions `start_bar_rush` et `bar_rush` restent dans la base, plus rien ne les appelle.
- **Mes objets comptent** (`gearOf`) : Pompe (vitesse, largeur du trait), Étagère (vin), Machine à café (café), Tabourets (3 à 5 places), Friteuse (frites), barmaid puis serveur (servent tout seuls les boissons sans bière). Sans ces objets, on sert déjà bière et limonade.
- **Six ambiances**, ouvertes avec des étoiles (0, 2, 4, 7, 10, 13). Trois étoiles chacune, gagnées en plusieurs fois : bières parfaites, aucun client perdu, clients d'affilée.
- **Gain** : une heure de ventes du groupe (20 Fizz au minimum) pour un service bien joué, jusqu'à 1,5 fois pour un très bon. Les trois premiers du jour (de minuit à minuit) à plein tarif, puis la moitié, un quart, un dixième. Versé directement à la société. Quitter avant la fin : rien, et le service ne compte pas.
- **Mesuré par simulation** (2 visites par jour) : la pièce Bar est au maximum au 7e jour avec 4 services par jour, comme avec l'ancien coup de feu ; le 8e jour sans rien. Jouer 12 services par jour ne va pas plus vite.
- **Fichiers** : `barService.js` (règles, sans dessin), `barServiceArt.js` (dessins), `components/BarService.jsx` (écran). Gardé dans la partie (`bar.service`), aucun SQL. Comme le reste de la partie, ces gains ne sont pas recalculés par le serveur.
- **Plus tard** (accord de Mehdi, 13:27) : un service propre à chaque bar à thème. Tant que ce n'est pas fait, qui a vendu son premier bar n'a pas de service.

## 1. L'idée

Tu tiens un bar qui grandit pendant des mois. Il gagne de l'argent de jeu tout seul, même quand l'app est fermée.
Pour aller plus vite et débloquer le meilleur, il faut des **Fizz**, qu'on gagne en contribuant à BibAtlas.

**Décidé par Mehdi le 2026-12-31**

- Pas d'argent réel. Les Fizz ne s'achètent pas.
- Une contribution (produit, lieu…) est récompensée **quand elle est validée dans la Gestion**.
- Les checks et les notes sont récompensés aussi, pour **toutes** les boissons (café, soda, bière…). Ils sont crédités automatiquement, surtout la première fois, avec un maximum par jour.
- Deux vues : le plan (du haut) et chaque pièce (de face), avec les pastilles de l'app comme onglets.
- La carte des boissons et ses 3 points par boisson.
- La conquête de la carte est un autre jeu, pour plus tard, en OFF.

## 2. Les deux monnaies (ancien, remplacé par la partie 0)

| | La caisse | Les Fizz |
|---|---|---|
| D'où ça vient | Le bar, heure par heure | BibAtlas : ajouts, corrections, checks, notes |
| À quoi ça sert | Acheter et améliorer les objets | Ouvrir des pièces, lancer un coup de feu, décors spéciaux |

Noms proposés par Mehdi le 2026-12-31 (15:48) : **BarLife** (« Bar » en blanc, « Life » en vert fluo) et **Fizz**. Une application américaine s'appelle déjà « Bar Life » et une application financière américaine s'est appelée « Fizz » : à vérifier (marques) avant un lancement hors de l'app ou à l'international.

### Le portefeuille (idée de Mehdi, 2026-12-31, 15:48)

- Les Fizz n'appartiennent pas à BarLife mais à **BibaPlay** : un seul portefeuille, qui pourra servir à plusieurs jeux.
- Il montre le solde et l'historique (ce qui a été gagné ou dépensé, quand, pour quoi).
- On gagne des Fizz partout dans Bibamus, on les dépense dans les jeux.
- La caisse du bar, elle, reste propre à BarLife.
- Les Fizz ne donnent pas d'avantage dans un jeu joué contre un autre Bibax (dames, futurs duels) : proposition de Claude, à confirmer.

**Construit le 2026-12-31** (demande de Mehdi, 18:38 ; fixe en haut de BibaPlay, 18:55) :

- Script `bibamus-sql-fizz-1-portefeuille.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Mehdi le 2026-12-31**, contrôle collé à 19:06 : 0 / 3 / false / true / false, 128 actions inscrites à 0, conforme) : table fermée `fizz_ledger` (un mouvement par ligne, `unique (user_id, reason, ref)` : la même action n'est jamais payée deux fois) et fonctions `get_my_wallet(p_limit, p_offset)` (comptes connectés), `fizz_candidates` et `fizz_day` (internes). Aucune table existante ni aucun déclencheur modifié.
- **Principe** : à chaque lecture du portefeuille, le serveur inscrit les nouveaux gains trouvés dans les tables existantes (`drink_checkins`, `solo_checkins`, notes de `drinks_directory`, `venue_checkins`, `venue_ratings`, fiches `created_via = 'app'` passées à `complete`, `entity_reports` à `resolved`), puis rend le solde.
- **Départ à 0** : tout ce qui existait au lancement du script est inscrit avec 0 Fizz et ne sera jamais payé.
- Au-delà de 10 dans la journée, l'action est inscrite avec 0 : elle ne sera pas payée le lendemain.
- **Notification d'une contribution validée** (accord de Mehdi du 2026-12-31, 19:45) : script `bibamus-sql-fizz-3-notification.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Mehdi le 2026-12-31**, contrôle collé à 19:58 : 1 / false / 1 / 0, conforme) : colonne `fizz_ledger.notified_at`, fonction fermée `run_fizz_notices()`, tâche `fizz-notices` toutes les 5 minutes. Elle inscrit les contributions validées, ajoute une ligne `fizz_credit` par contribution dans `notifications_feed` (`preview_text` = le nom, `post_preview` = JSON `{n, r}`) et envoie **un seul Push par personne** (titre « BibaPlay »), sauf si `notif_enabled` est faux. Pas de réglage à part en première version. Les checks et les notes ne préviennent pas.
- Toucher la ligne ou le Push ouvre le portefeuille (service worker : destination `bibaplay`, `/?ouvrir=fizz`). Les montants sont aussi dans cette fonction : à changer aux trois endroits (`fizz_candidates`, `run_fizz_notices`, `GAINS`).
- **CORRECTION du 2026-12-31 (20:05)** : `submitted_by` (produits, lieux) et `entity_reports.reported_by` contiennent le **code Bibax**, pas l'identifiant du compte (les shops, si). Les scripts Fizz 1 et 3 cherchaient l'identifiant : ces contributions ne rapportaient rien. Script `bibamus-sql-fizz-4-correction-auteur.sql` (tenu de côté, erreur reproduite puis corrigée sur un Postgres local, **LANCÉ par Claude le 2026-12-31 vers 23:25 par la connexion Supabase, à la demande de Mehdi** ; contrôle : 1 / false / 37 contributions validées reconnues, toutes inscrites à 0 / 0 à payer) : fonction `fizz_contributions()` (les deux formes reconnues), utilisée par `fizz_candidates` et `run_fizz_notices`. Les montants des contributions sont maintenant dans cette seule fonction (et dans `GAINS` de l'app).
- **Montants réglables** (demande de Mehdi, 2026-12-31, 23:57) : table `fizz_settings` (`key`, `amount` de 0 à 500, `updated_at` ; 13 lignes), script `bibamus-sql-fizz-5-montants.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2027-01-01 vers 00:30 par la connexion Supabase, avec l'accord de Mehdi** ; contrôle : 13 / 6 / false / false, conforme).
  - Lecture par tout compte connecté, modification du seul montant par `admin` et `super_admin`, ni ajout ni suppression. Les prix et le maximum par jour valent au moins 1 ; un gain peut valoir 0.
  - Les fonctions du serveur lisent la table par `fizz_amount(key)` (fermée aux comptes) : `fizz_candidates`, `fizz_contributions`, `get_my_wallet`, `get_my_bar_menu`, `open_bar_room`, `start_bar_rush`. **Plus aucun montant écrit en dur dans la base** (ce que disent les lignes du dessus sur les « trois endroits » n'est plus vrai).
  - Un changement vaut pour les gains inscrits ensuite ; les mouvements déjà inscrits ne bougent pas. Une action faite avant le changement mais pas encore inscrite (portefeuille pas rouvert) prend le nouveau montant.
  - Gestion : Fonctionnalités → BibaPlay → ligne « Portefeuille » (`FizzSettingsPage.jsx`, `src/data/fizzSettings.js`).
  - App : `src/data/fizzAmounts.js` (`useFizzAmounts`, montants d'origine en secours) sert à l'affichage seulement ; relu juste avant les confirmations de dépense. Un gain à 0 n'est pas montré dans « Gagner des Fizz ».
- App : `src/data/wallet.js`, `src/components/WalletScreen.jsx`. Sans le script, la ligne du portefeuille n'apparaît pas.

**Le nombre de Fizz sur l'accueil** (idée de Mehdi, 2027-01-02, 10:37 et 10:43 : « le nombre de Fizz dans un coin de l'écran, que l'utilisateur le voie en un coup d'œil » ; construit le même jour) :

- Petite pastille (`WalletChip`, dans `WalletScreen.jsx`) avec le jeton F et le solde, **sous le logo, à la place de la ligne « Version 26.32 »** (Mehdi, 10:49 : « enlève Version 26.32 et mets-le à sa place »). Le numéro de version n'est plus sur l'accueil : il reste dans Aide et support (`HelpSupportScreen.jsx`). Pas de texte, pas de bloc (un premier essai en bloc « FizzWallet - Extrait » avec les derniers mouvements a été abandonné : Mehdi voulait seulement le nombre).
- Un appui ouvre le FizzWallet (`openWallet("home")`, le retour ramène à l'accueil). Rien n'est montré tant que le portefeuille ne se lit pas (script pas lancé, visiteur, réseau).
- Attention à la place : la pastille reste à au moins 6 px sous le logo, ne touche ni le « + » des stories ni « Test », et le rond de profil et les quatre ronds du dessous ne bougent pas (essayé de 340 à 430 px). Un premier essai à gauche du rond de profil a été écarté (trop serré contre le logo et le « + »).

## 3. Gagner des Fizz

### Crédité automatiquement (10 par jour au maximum)

| Action | Fizz |
|---|---|
| Premier check d'un produit | 1 |
| Première note d'un produit | 1 |
| Premier check d'un lieu | 2 |
| Première appréciation d'un lieu | 1 |
| Check ou note déjà fait sur la même fiche | 0 |

Au-delà de 10, la boisson entre quand même à la carte du bar. Seuls les Fizz s'arrêtent jusqu'au lendemain.
La journée va de 6 h à 6 h, comme dans BibaCare.

### Crédité après validation dans la Gestion (sans maximum)

| Contribution | Fizz | Quand |
|---|---|---|
| Nouveau produit | 20 | La fiche passe à « Complet » |
| Nouveau lieu | 20 | La fiche passe à « Complet » |
| Nouveau shop | 15 | La fiche passe à « Complet » |
| Correction ou info manquante | 5 | La suggestion est marquée « Traité » |

- Un doublon, une fiche refusée ou une suggestion ignorée : 0.
- Une fiche ne rapporte qu'une fois, même si elle repasse par « Complet ».
- L'utilisateur reçoit une notification : « Ta fiche est validée. +20 Fizz. »
- Rien à faire de plus dans la Gestion : le crédit suit le changement de statut.

### Collections

Une collection terminée : 25 Fizz, une seule fois.

## 4. Le bar

**Première version : 3 pièces** (Bar, Terrasse, Cuisine) × 8 objets × 5 niveaux = 120 améliorations.

- On commence avec le Bar, un comptoir et 50 en caisse.
- La Terrasse s'ouvre pour **25 Fizz**, la Cuisine pour **60**.
- Un objet rapporte « sa base × son niveau » par heure. Le premier rapporte 3 par heure, le dernier environ 50 par niveau.
- Le premier objet coûte 25. Les derniers coûtent plus de 10 000.
- Le bar encaisse pendant **8 heures**, puis s'arrête jusqu'à la visite suivante (plus longtemps avec du personnel, voir plus bas).
- Un **coup de feu** double les gains pendant 4 heures, pour 5 Fizz, une fois par jour.

### Nom et personnel (idées de Mehdi, 2026-12-31, 16:48)

- Chaque bar a son **nom**, choisi par le joueur, car il pourra en avoir plusieurs. Le nom s'affiche sur l'enseigne dans la pièce.
- Le **personnel** grandit avec le bar, et chacun reçoit un **prénom** choisi par le joueur à l'engagement, qui **ne change plus ensuite** (Mehdi, 2027-01-02). Le barman du premier bar est nommé juste après le bar. Un prénom jamais donné peut encore l'être une fois (crayon).
- Le personnel a un **coût par heure** et doit être **rentable** (Mehdi, 17:50).
- Chiffres proposés : chaque personne engagée fait vendre **20 % de plus** et tourner la caisse **2 heures de plus**. Salaires par heure : barman 10, barmaid 30, serveur 120.
- Vérifié sur toutes les parties possibles : au niveau d'embauche, la barmaid rapporte au moins 40 par heure de plus que son salaire, le serveur au moins 120.
- Les salaires s'arrêtent quand la caisse est pleine : une absence ne fait jamais perdre d'argent.
- Pour la suite (à trancher) : un cuisinier avec la Cuisine, un serveur avec la Terrasse, un gérant pour chaque nouveau bar.

### Jeux de bar (idée de Mehdi, 2026-12-31, 17:58)

- Un **investissement** qui rapporte ensuite, parce que les jeux sont **payants** et qu'ils **ramènent du monde**.
- **Salle de jeux** : s'ouvre depuis le Plan au niveau 6 pour 8 000. Kicker, flipper, billard, borne d'arcade, 5 niveaux chacun. Les fléchettes restent dans la pièce Bar.
- Chiffres proposés : chaque jeu rapporte sa base × son niveau par heure (parties payées), et chaque jeu installé, fléchettes comprises, fait vendre **5 % de plus** aux objets de la pièce Bar.

### Terrasse et Cuisine, bar gardé sur le serveur (accord de Mehdi du 2026-12-31, 19:27)

- **Terrasse : 25 Fizz, Cuisine : 60 Fizz**, à ouvrir depuis le Plan, avec une confirmation. Quatre objets de 5 niveaux chacune (tables de jardin, parasols, guirlande lumineuse, brasero ; fourneau, friteuse, four à pizza, frigo).
- **Personnel de pièce** : une serveuse en Terrasse (niveau 9, 20 000, salaire 150), un cuisinier en Cuisine (niveau 10, 30 000, salaire 200). Même effet que les autres : 20 % de ventes et 2 heures de caisse en plus (16 heures avec toute l'équipe). Rentables dans 800 000 parties tirées au hasard (bénéfice minimum mesuré : 150 et 192 par heure).
- **Script** `bibamus-sql-barlife-2-terrasse-cuisine.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Mehdi le 2026-12-31**, contrôle collé à 19:38 : 4 / false / true / false, conforme) : table fermée `bar_saves` (une partie par compte), fonctions `get_my_bar()`, `save_my_bar(p_state, p_rev)`, `open_bar_room(p_room)`, `bar_rooms` (interne) ; `get_my_wallet` reprise pour nommer la pièce achetée. Le prix et le solde sont vérifiés par le serveur ; les pièces ouvertes se lisent dans `fizz_ledger` (`barLife:terrace`, `barLife:kitchen`), jamais dans la partie envoyée.
- **Sauvegarde** : sur l'appareil à chaque changement, sur le serveur 1,2 s après et en quittant. Deux appareils : la version la plus récente du serveur gagne (`rev`). Une partie d'un autre compte n'est jamais reprise (`bibamus.barlife.owner`). Horloge du téléphone décalée de plus d'une minute : celle du serveur est utilisée.
- **Limite connue** : la caisse et les niveaux envoyés par le téléphone ne sont pas recalculés par le serveur. Sans classement ni duel, sans importance ; à revoir avant les associés.
- **Durée mesurée** (Terrasse au 3e jour, Cuisine au 14e) : environ 15 jours à 2 visites par jour, 18 à 1 visite.

### Les fléchettes se jouent (Mehdi, 2027-01-02)
- Toucher les fléchettes installées ouvre **Dart Fever** contre trois clients. Détail et gains : docs/BIBAPLAY.md, « Dart Fever ». Toucher le billard de la Salle de jeux ouvre de même **The Pool Game**, et le flipper **The Pinball Game** (docs/BIBAPLAY.md). Ce sont les seuls objets qui se touchent eux-mêmes ; les autres gardent seulement leur flèche.

### Coup de feu (demande de Mehdi du 2026-12-31, 23:40 ; RETIRÉ le 2027-01-02, remplacé par le service, partie 0)

- **5 Fizz : ventes doublées pendant 4 heures, une fois par jour** (de 6 h à 6 h, et jamais deux à la fois). Bouton sous « Encaisser », avec une confirmation.
- Le gain en plus s'ajoute à la caisse **même si elle est pleine**. Les salaires ne sont pas doublés, la carte des boissons l'est.
- Script `bibamus-sql-barlife-4-coup-de-feu.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2026-12-31 à 23:54 par la connexion Supabase, avec l'accord de Mehdi** ; contrôle : 2 / false / true / true, conforme) : `start_bar_rush()` (comptes connectés), `bar_rush` (interne), `get_my_bar` rend aussi `rush` `{ until, used }`, une ligne de `get_my_wallet` pour nommer l'achat. L'achat est dans `fizz_ledger` (`barLife:rush:<jour>`), sans nouvelle table.
- App : `bar.rush` = `{ to, at }` (`at` = jusqu'où le gain est déjà compté, pour ne jamais payer deux fois). Sans le script, le bouton n'apparaît pas.

### Événements BibaCal (idée de Mehdi, 17:55 ; chiffres acceptés à 17:58)

- Pendant un événement auquel le joueur participe, le bar est plein : ventes **× 2 pour un événement privé, × 3 pour un public**.
- **Règle remplacée le 2027-01-01 (21:06 à 21:12)** : plus de demi-bonus, pour ne pas pousser à répondre « On Fire ! » sans y aller. Privé : « On Fire ! » suffit (× 2, l'hôte connaît ses invités). Public : « On Fire ! » et check du lieu pendant l'événement (× 3), sinon rien ; un public sans lieu à checker ne rapporte rien.
- (ancien) « On Fire ! » donne la **moitié du bonus**, un **check du lieu pendant l'événement** donne le reste. Événement public sans fiche de Lieu : « On Fire ! » donne tout.
- Proposé en même temps : 8 heures au maximum par événement, un seul événement par jour, un événement privé compte à partir de 3 personnes « On Fire ! », gain ajouté même si la caisse est pleine.
- **Écrit le 2026-12-31** : fonction `get_my_bar_events()` (lecture seule, `security definer`, comptes connectés seulement, visiteur refusé), script `bibamus-sql-barlife-1-evenements.sql` tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Mehdi le 2026-12-31** (contrôle collé à 18:29 : `fonction` 1, `visiteur_peut` false, `connecte_peut` true, `lignes_sans_compte` 0 : conforme). Retour arrière : `drop function if exists public.get_my_bar_events();`. Rend mes événements « On Fire ! » en cours ou finis depuis moins de 7 jours. Sans la fonction, le jeu marche comme avant.
- Le gain se touche **à la fin de l'événement** par un bouton à part, au tarif du bar à ce moment-là. Le jour encaissé est noté dans la partie (`days`).
- Le check compte d'une heure avant le début jusqu'à la fin. Sans heure de fin : 6 heures. « Toute la journée » : le bar se remplit à partir de midi. Plusieurs événements le même jour : seul le meilleur compte.
- App : `src/data/barLifeEvents.js` (lecture), `src/barLife.js` (calcul), pendant l'événement la pièce Bar a une guirlande et des clients debout.

### Stratégie, bars à thème et BibaCity (2027-01-01, rien de codé)

- **Constat de Mehdi (04:27)** : « Le jeu impose ce qu'on va ajouter. On doit juste attendre que l'argent rentre. Sans stratégie d'investissement ». Vérifié dans `barLife.js` : chaque objet attend le précédent, et le moins cher est presque toujours le plus vite remboursé.
- **Direction acceptée par Mehdi (04:35, « Oui. »)** : ordre d'achat libre, places limitées par pièce, objets qui plaisent à un public, une décision par jour entre 2 choix. La partie en cours est conservée.
- **Idées de Mehdi (04:35)** : le premier bar est d'office un bar « classique » ; pour s'étendre, on crée des **bars à thème** (bières, vins, gins…) ; chacun crée son **groupe HoReCa** dans une ville fictive, **BibaCity** (il note que « HoReCa » est « très belgo-belge »).
- **Tranché par Mehdi (04:42)** : version avec BibaCity acceptée (thèmes, quartiers avec public et loyer, places limitées) ; le nom du groupe s'écrit **« XXX Group »** (ni « HoReCa », ni « Groupe XXX ») ; **une seule ville, BibaCity, pour tous**.
- **Tranché par Mehdi (13:53)** : BarLife **se limite aux bars**. Pas de restaurants ni d'hôtels : « HoReCa » était seulement le mot belge pour le secteur.
- **Idée de Mehdi (04:42)** : un bar qui marche peut être **revendu avec une plus-value**.
- **Tranché par Mehdi (04:46)** : le bar classique **peut aussi se revendre** (« Ce sont même les historiques pour les utilisateurs donc il y a un côté sentimental ») ; un objet se revend à moitié prix ; essai jouable demandé. « Dimensions parallèles » : même plan pour tous, sans concurrence. Restaurants et hôtels plus tard.
- **Places limitées seulement dans les bars à thème** (Claude) : dans le bar classique, sans thème, il suffirait de garder les objets qui rapportent le plus, donc aucun choix réel. Le classique garde ses objets, avec l'ordre d'achat libre.
- **Essai jouable EN LIGNE le 2027-01-01** (PR 724, fusion `8285222a`) (`src/barCity.js`, `src/components/BarLifeCity.jsx`, groupe dans `barLife.js`) ; **aucun SQL** : tout est dans la partie (`bar.city`, `born`, `gone`).
  - 4 quartiers, un local chacun ; le classique est dans la Vieille Ville. 3 thèmes : Coffee bar 15 000, Bar à bières 22 000, Bar à vins 32 000 ; prix × 10 pour le 2e bar à thème ouvert, × 50 pour les suivants.
  - Accord thème et quartier : × 0,7 / 1 / 1,4. Objet du thème ou qui plaît au public : + 50 %. 6 places, 11 objets possibles par bar, 5 niveaux (le niveau 5 coûte 25 fois le niveau 1).
  - Valeur d'un bar à thème = investissement × qualité des choix (ce qui reste par heure comparé au même bar sans bonus, × 0,8) : de - 37 % à + 47 % une fois développé. Pas un simple multiple du gain par heure : acheter puis revendre des petits objets aurait créé de l'argent sans fin.
  - Valeur du classique = 72 heures de gain (sans la carte), + 10 %, + 2 % par jour jusqu'à + 50 % ; ne se rachète pas ; ses pièces à Fizz partent avec lui ; la carte des boissons reste au joueur.
  - Vente après 3 jours ; toujours au moins un bar ; « Tes anciens bars » garde le souvenir. Coup de feu et événements comptent pour tout le groupe.
  - Simulation : premier bar à thème vers le 5e jour, 2e juste après, 3e vers le 12e, tout au maximum vers 6 à 8 semaines (2 à 3 visites par jour).
  - Pas encore : la visite de la ville d'un autre Bibax.
- **L'argent du jeu s'appelle les « Caps »** (Mehdi, 2027-01-01, 06:13 ; il trouvait « très bizarre » que les montants soient sans nom) : symbole = capsule dorée avec un C découpé (`src/components/CapsIcon.jsx`). Nom non traduit. « Capsules » écarté (pas international), « Pops » et « Clinks » proposés et non retenus.
  - Un montant porte toujours le symbole (soldes, prix, boutons) ou le mot « Caps » (phrases). Seule exception : le petit prix sous les « + » d'une pièce.
  - **Deux monnaies séparées** : fusion avec les Fizz évoquée par Mehdi et déconseillée (échelles trop différentes, les Fizz récompensent les contributions, l'argent de BarLife est calculé sur le téléphone). Les Fizz aident le bar, le bar ne donne jamais de Fizz.
- **Les prix toujours visibles** (remarque de Mehdi en jouant, 2027-01-01, 05:43 : « On ne sait pas combien coûte les éléments. Ça dit juste « il vous manque X » ») : chaque bouton garde son prix, avec « Il te manque X » en dessous ; dans les pièces, le prix est aussi sous chaque « + » (jaune si on a assez, gris sinon). Règle pour la suite : ne jamais remplacer un prix par ce qui manque.
- **Le personnel des bars à thème** (demande de Mehdi, 2027-01-01, 05:30 ; aucun SQL) : toucher le comptoir ouvre l'équipe, **2 postes pour 3 profils**.
  - Spécialiste du thème (barista, spécialiste bières ou vins, mixologue) : objets du thème + 30 %, 20 000, salaire 120. Responsable d'ambiance : autres objets + 30 %, 15 000, salaire 100. Bras droit : tous + 10 % et caisse + 6 h, 25 000, salaire 90.
  - On n'engage que si la personne rapporte plus qu'elle ne coûte (« Il doit être rentable »). Après une revente d'objets elle peut ne plus l'être : bénéfice en rose, et on peut s'en séparer (sans remboursement). Un bar ne perd jamais d'argent.
  - L'équipe ne compte pas dans le prix de vente du bar. Noms de postes valables pour tous les prénoms.
- **Bar à alcools, EN LIGNE le 2027-01-01** (PR 726, fusion `8cef735b` ; demande de Mehdi, 05:23 : développer « Coffee Bar » et « bar à alcool » à côté du classique, des bières et des vins) : 42 000, idéal dans la Vieille Ville et à la Gare, peu adapté au Campus et au Marché ; Station à cocktails, Mur de bouteilles, Alambic. Ni coin enfants, ni situations avec des familles. Quatre thèmes en tout ; pas d'autre thème demandé.
- **La décision du jour, EN LIGNE le 2027-01-01** (PR 725, fusion `c7c1f4ae` ; demande de Mehdi, 05:04 ; `src/barDaily.js`, `DailyCard` dans `BarLifeCity.jsx` ; aucun SQL) : une situation par jour dans la Ville, pour un seul bar (chacun à son tour), deux choix, sans hasard. Un point rose sur l'onglet « Ville » quand elle attend.
  - Les deux effets sont toujours de nature différente : 4 heures de gain tout de suite ; + 40 % de ventes pendant 24 h (caisse en marche) ; caisse 8 h plus longue jusqu'au prochain encaissement ; + 3 % sur la valeur du bar pour toujours (30 % au plus). Le meilleur dépend de la façon de jouer.
  - 20 situations : 8 pour tous, 2 par public, 1 par thème. Jamais la même deux jours de suite. Pensée pour être votée plus tard par les associés.
- Maquette envoyée le 2027-01-01 (ville, choix du thème, bar à places) ; ses nombres sont des exemples.

### S'associer entre Bibax (idée de Mehdi, 2026-12-31, 18:14 ; POUR PLUS TARD, rien de codé)

- Au minimum **3 associés** pour gérer un ou plusieurs bars. Chacun met un **apport égal en Fizz**.
- Chaque **décision stratégique** est soumise au vote, avec **2 choix possibles** (d'où les 3 associés : pas d'égalité).
- Propositions de Claude, à trancher : 3 ou 5 associés (à 4, l'égalité est possible) ; décision prise dès que la majorité est atteinte, sinon après 24 heures avec les votes reçus ; pas de vote pour les petites améliorations ; règle de départ d'un associé à prévoir ; chacun garde son bar personnel.
- Demande un bar gardé par le serveur : à faire après les Fizz et le portefeuille.
- **Tranché par Mehdi (2027-01-01, 06:32)** : **3 associés** ; une décision passe dès que **2 sont d'accord**, sinon après 24 heures avec les votes reçus, et à égalité le premier vote l'emporte ; un associé qui part se fait **racheter sa part au prix du bar ce jour-là**, sinon le bar est vendu et l'argent partagé en trois.
- **Tranché par Mehdi (06:37 et 06:40)** : bar commun sur le Lac ; apport de **100 000 Caps et 20 Fizz** chacun (réglables dans la Gestion ; il voulait payer avec les bénéfices des premiers bars) ; **pas de conversion** entre Caps et Fizz ; encaisser et améliorer sont libres, le reste est voté ; un départ est payé par la caisse commune, sinon le bar est vendu.
- **Écrit le 2027-01-01** : script `bibamus-sql-barlife-5-associes.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2027-01-01 dans Supabase avec l'accord de Mehdi**, contrôle 4 / 11 / 0 / 0 / 2, les 43 fonctions identiques à la version testée). Tables fermées `lake_bars`, `lake_partners`, `lake_votes`, `lake_ballots` ; 11 fonctions ouvertes aux comptes connectés (`get_my_lake`, `lake_create`, `lake_invite`, `lake_answer`, `lake_cancel`, `lake_propose`, `lake_vote`, `lake_collect`, `lake_upgrade`, `lake_rename`, `lake_leave`). Sans le script, le Lac n'apparaît pas.
  - **Les nombres sont à deux endroits** : `src/barCity.js` (affichage) et `lake_items`, `lake_themes`, `lake_roles` dans la base (calcul). Les changer ensemble ; le test `lake.mjs` compare 600 bars tirés au hasard.
  - Le Lac : loyer 120, caisse de 12 heures, public touristes et familles ; bières et vins idéaux ; thèmes à 75 000, 110 000, 160 000 et 210 000. Un seul bar commun par personne.
  - Vote : un seul à la fois, plus la décision du jour (8 situations du Lac). Celui qui propose vote pour son premier choix. On peut changer de voix tant que le vote est ouvert.
  - **Argent** : le serveur tient un seul nombre par personne (reçu moins mis) ; la partie le rattrape (`applyNet` dans `barLife.js`), donc rien ne se compte deux fois. Les Caps de l'apport se lisent dans la partie enregistrée : on peut les truquer, mais ils vont aux associés, jamais en Fizz.
  - Un remplaçant paie la valeur d'une part, pas l'apport de départ : sinon il pourrait entrer pour peu et repartir avec beaucoup. Vendre ou partir : après 3 jours.
  - Notifications `lake_invitation`, `lake_vote`, `lake_news` (centre de notifications et téléphone) ; y toucher ouvre le Lac.
  - App : `src/data/lake.js`, `src/components/BarLifeLake.jsx`.
- **Obligatoire** : tout le bar commun (caisse, achats, votes) est calculé par le **serveur**, jamais par un téléphone : une triche y léserait les deux autres.

**Durée mesurée par simulation** (premier jet, sans le personnel, un joueur qui achète toujours le moins cher) :

| Visites par jour | Contribution régulière (4 Fizz par jour) |
|---|---|
| 1 | environ 14 semaines |
| 2 | environ 8 semaines |
| 3 | environ 5 semaines |

Contribuer beaucoup ouvre les pièces plus tôt (Cuisine au 10e jour au lieu du 57e pour un joueur occasionnel), mais ne finit pas le jeu à la place du joueur.
Après, ce sont les collections, les nouvelles pièces et les autres établissements qui prennent le relais.

## Les imprévus et les pertes (demande de Mehdi, 2027-01-01, 07:22 et 07:35)

« Le jeu fait gagner de l'argent en permanence. Ne faudrait-il pas qu'il puisse en perdre ? » puis « tenir un bar, c'est beaucoup d'imprévu, de charges et de problèmes ». Bars personnels d'abord, bar à trois ensuite.

- **Limites** : jamais sous 0 Caps, jamais de Fizz, on ne perd jamais un bar, rien les 3 premiers jours, un seul imprévu à la fois (donc un seul au retour d'une absence).
- **Imprévus** (`src/barTrouble.js`) : 12, environ 2,4 par semaine avec un bar, 4 avec quatre bars. Payer (5 à 10 heures de gain du bar) ou vendre 40 % de moins pendant 24 heures. Sans réponse après 24 heures : ventes en moins.
- **Protections** : Videur, Entretien, Assurance ; contrat de 7 jours, valable dans tous les bars. Les factures, contrôles et maladies ne s'évitent pas.
- **Décision du jour** : un choix prudent et un choix risqué (6 chances sur 10 : + 14 heures de gain ; sinon − 8 heures). Chances et montants affichés avant de choisir.
- **Mauvais investissements** : chaque thème a des frais par heure en plus du loyer (`costs`). Un bar mal placé perd de l'argent tant qu'il est mal équipé (affiché « Vide : − 56 Caps / h » avant d'ouvrir). Les pertes se paient à l'ouverture du jeu et à l'encaissement, 8 heures au plus par absence. Un tel bar se revend 20 % de ce qu'il a coûté.
- **Hasard** : tiré de la partie (`draw`), donc fermer et rouvrir ne change rien.
- **Mesuré par simulation** (un bar, 2 visites par jour, 8 semaines) : le joueur garde environ 85 % de ses gains.
- **Au Lac** (accord de Mehdi, 07:47) : mêmes frais, imprévus, protections et choix risqués, calculés et tirés au sort par le serveur. Script `bibamus-sql-barlife-6-imprevus-lac.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2027-01-01 dans Supabase avec l'accord de Mehdi**, contrôle 11 / 0 / 3 / 12) : colonnes `trouble_at` et `guards` dans `lake_bars`, `result` dans `lake_votes`, genre de vote `trouble`.
  - Un imprévu est un vote de 24 heures entre payer et vendre moins. Sans réponse, ou si la caisse commune est trop petite : ventes en moins. Environ 3 par semaine, jamais avant 3 jours, et seulement quand un associé regarde le bar.
  - Un contrat de protection se propose au vote, comme un achat.
  - Les pertes se paient à l'encaissement, ou quand la caisse a fini de tourner (12 heures au plus par absence).
  - Les nombres et les textes sont aussi dans la base : `lake_costs`, `lake_troubles`, `lake_situations`. Les changer avec `barCity.js` et `barTrouble.js`.

## Caps et Fizz, la différence (demande de Mehdi, 2027-01-01, 16:57 ; remplacé par « Tes deux caisses », partie 0)

« C'est ce qui va vraiment porter à confusion. » Dans « ? », juste après le but : deux cadres côte à côte (`TwoCoins`), or pour les Caps et vert pour les Fizz, avec d'où ils viennent et à quoi ils servent. Si un nouvel achat se paie en Fizz, l'ajouter là.

Dans « ? » (17:06) : noms « Biba… » et BarLife en gras, blanc et vert ; Caps et Fizz en gras. Automatique (`BrandWords.jsx`) : écrire les textes normalement.

## Visiter la ville d'un Bibax (demande de Mehdi, 2027-01-01, 08:24)

- Onglet « Visites » dans la Ville : mes Bibax qui jouent, leur ville, l'intérieur de leurs bars. Lecture seule : on touche un objet pour voir son niveau.
- **Jamais montrés** : Caps, Fizz, gains, prix, prénoms de l'équipe, carte des boissons, imprévus, heure de la dernière partie, associés du Lac. C'est le serveur qui les retire, pas l'app.
- Seulement entre Bibax acceptés, et pas si l'un a bloqué l'autre.
- Script `bibamus-sql-barlife-7-visites.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2027-01-01 dans Supabase avec l'accord de Mehdi**, contrôle 2 / 0) : `get_bar_neighbors()` et `visit_bar_city(uuid)` ouvertes aux comptes connectés, trois fonctions internes, aucune table.
- **Pourboire** (accord de Mehdi, 08:56) : un par jour et par Bibax, 5 reçus par jour au plus, offert par le jeu. Il vaut une heure de gain du groupe de celui qui le reçoit. Notification `bar_tip`.
  - Script `bibamus-sql-barlife-8-pourboires.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2027-01-01 dans Supabase avec l'accord de Mehdi**, contrôle 3 / 0 / 2 / 0) : tables fermées `bar_tips` et `bar_tip_totals`, `leave_bar_tip(uuid)`, `get_my_bar_tips()`, et `tip` dans `get_bar_neighbors()`.
  - Le serveur tient le nombre total reçu, la partie retient combien sont encaissés (`applyTips`) : rien ne se compte deux fois.
- App : `src/data/barLifeVisit.js`, `src/components/BarLifeVisit.jsx`.

## 5. La carte des boissons

- **Rond-profil des fiches** (Mehdi, 2027-01-01, 22:25) : la carte montre la photo du produit (`photo_url`, lue par l'app après `get_my_bar_menu`, aucun SQL) ; sans photo, ou si elle ne se charge pas, le dessin reste. Cercle vert : ajouté à BibAtlas par moi.

- Un produit entre à la carte dès son premier check.
- Il a 3 points : **checké**, **noté**, **fiche complétée par toi**.
- Chaque point rapporte 1 par heure de plus au bar.
- Le 3e point est donné à la personne qui a ajouté le produit, ou dont une correction a été acceptée.
- Confirmer qu'une fiche déjà complète est juste ne donne rien : **abandonné par Mehdi le 2027-01-01** (1 156 des 1 157 fiches complètes sont déjà certifiées par Bibamus).
- Les produits ajoutés par toi sont en vert fluo.
- Une collection finie en ouvre une autre (pays, province, style, torréfacteur…).

**Construit le 2026-12-31** (demande de Mehdi, 20:03) :

- Script `bibamus-sql-barlife-3-carte-collections.sql` (tenu de côté, testé sur un Postgres 16 local, **LANCÉ par Claude le 2026-12-31 à 23:27 par la connexion Supabase, avec l'accord de Mehdi** ; contrôle : 4 / false / true / 5 collections déjà finies, conforme) : `get_my_bar_menu()` (comptes connectés) et trois fonctions internes ; la raison `collection` entre dans `fizz_ledger`. Aucune table nouvelle.
- **Chaque point rapporte 5 par heure** (et non 1 : les chiffres de l'essai sont plus grands), sans le bonus du personnel. `bar.menu` = le nombre de points, lu à l'ouverture du jeu.
- Une étagère par famille : boissons chaudes, softs et eaux, bières et cidres, vins et bulles, cocktails et mocktails, spiritueux. Les produits génériques, les snacks et les doublons n'y sont pas. Les boissons sans alcool sont en premier.
- **Collections** : 5, 10 puis 20 boissons différentes par famille, plus Sans alcool (10), Made in Belgique (10), Tour du monde (8 pays), Fiches complètes (5 produits à 3 points). **Pas de collection de spiritueux.** 25 Fizz chacune, **une seule payée par jour** (sinon, checker des fiches à la chaîne contournerait le maximum de 10 par jour). 19 collections, 475 Fizz en tout.
- Les collections déjà terminées au lancement du script sont inscrites à 0.
- Le même script limite les « suggestions acceptées » aux fiches de BibAtlas (`entity_type` drink, venue, shop, brand, producer) : un signalement d'événement ou de contenu traité par la modération ne rapporte rien (repéré dans la vraie base : 6 signalements d'événements privés).
- App : `src/data/barLifeMenu.js`, `src/components/BarLifeMenu.jsx` ; onglet « Carte », absent tant que le script n'est pas lancé. Toucher une boisson ouvre sa fiche, le retour ramène à l'étagère.

## 6. Éviter la triche et les abus

- **Tout est calculé par le serveur** : solde, gains, prix. L'app ne fait qu'afficher. Sinon il suffirait de changer un chiffre sur son téléphone.
- Chaque gain est écrit dans un journal (qui, quoi, combien, quand), avec un seul gain possible par action et par fiche.
- Une contribution frauduleuse peut être annulée depuis la Gestion : les Fizz sont repris, sans descendre sous zéro.
- Un classement éventuel entre Bibax ne se fera pas sur les Fizz.

## 7. Ce que ça demande à la base actuelle

| Besoin | État au 2026-12-31 |
|---|---|
| Savoir qui a ajouté une fiche | Existe : `submitted_by` et `created_via` (produits, lieux, shops) |
| Savoir qu'elle est validée | Existe : statut `to_process` puis `complete` |
| Savoir qui a suggéré une correction | Existe : `entity_reports.reported_by` et son statut |
| Checks | Existent : `drink_checkins`, `venue_checkins`, `solo_checkins` |
| Portefeuille et journal des Fizz (communs à tous les jeux), état du bar | **À créer** |
| Envoyer une photo ou une info précise dans une suggestion | **À vérifier** : une suggestion est aujourd'hui un motif et un commentaire |
| Produit ajouté à la carte d'un lieu | **Non récompensé en première version** : ça s'applique sans validation |

Les checks faits dans les tournées de BibaRoom ne sont pas comptés en première version.

## 8. Tranché par Mehdi le 2026-12-31 (15:51)

1. Au lancement, tout le monde part de zéro Fizz, mais les produits déjà checkés sont à la carte du bar.
2. Pas de récompense pour une marque ou un producteur : un utilisateur ne peut pas en ajouter. Ils sont toujours créés dans la Gestion, à partir des produits suggérés.
3. BarLife et Fizz sur les maquettes, avec un jeton vert fluo marqué « F » comme symbole des Fizz (choix B, 15:59, « le plus épuré »).

## Essai jouable (accord de Mehdi du 2026-12-31, 15:59)

Écrit, simulé, puis mis en ligne (caché) le 2026-12-31, après « Pousse et fusionne » de Mehdi (16:24).

- **Contenu** : le plan (seul le Bar est construit, le reste en pointillé), la pièce Bar avec 8 objets de 5 niveaux dessinés à chaque niveau, la caisse qui se remplit 8 heures au plus (10 puis 12 avec du personnel). Pas de Fizz, pas de SQL, partie gardée sur l'appareil (`bibamus.barlife.v1`).
- **Affiché officiellement dans BibaPlay** depuis la demande de Mehdi du 2026-12-31 (18:38) ; réglable dans la Gestion (clé `barLife` de `play_games`).
- **Avant, caché** : maintenir le doigt 2 secondes sur le titre « BibaPlay » affiche BarLife sur cet appareil (`bibamus.barlife.shown`) ; le refaire le cache. Ce n'est pas lié à un compte.
- **Chiffres de l'essai** (différents de la section 4, pour qu'une seule pièce suffise à juger) : 700 au départ, prix d'un niveau = ce que ce niveau rapporte en 2 h (Comptoir) à 40 h (Juke-box). Durée mesurée le 2026-12-31 avec le personnel : environ 6 jours à 2 visites par jour, 12 à 13 jours à 1 visite ; avec la Salle de jeux : 8 jours et 16 à 17 jours.
- **Ajouts demandés par Mehdi (16:48)** : bouton « ? » avec les règles, nom du bar, personnel avec prénoms. Un barman dès le départ, une barmaid au niveau 4 (2 000), un serveur au niveau 8 (15 000). Une partie commencée avant est conservée : le jeu demande seulement le nom du bar.
- **Fichiers** : `src/barLife.js` (calcul), `src/components/BarLifeScreen.jsx`, `src/components/BarLifeScenes.jsx`, `src/components/BarLifeGamesRoom.jsx`.
- **Horloge** : avancer celle du téléphone ne remplit plus la caisse quand le serveur répond (2026-12-31).

## 9. Ordre de construction proposé

1. Essai jouable sur le téléphone (plan, Bar, caisse), sans Fizz, pour juger si on a envie de revenir.
2. Journal des Fizz et crédit automatique (SQL).
3. Carte des boissons et collections.
4. Terrasse, Cuisine, coup de feu.
5. Réglages dans la Gestion : montants, prix, actif ou masqué.
