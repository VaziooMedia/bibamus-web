# BibaCare : santé et bien-être

> **Statut : première étape EN LIGNE le 2026-12-30** (PR 662 de bibamus-web, PR 148 de Bibamus-Management, déploiements verts ; « Pousse et fusionne » de Mehdi à 19:23). Base : `bibamus-sql-bibacare-1-base.sql` LANCÉ par Mehdi le 2026-12-30 (contrôle collé à 19:14 : quatre `true`). Écrans validés par Mehdi sur captures, avec « Hier » et « Effacer mes données BibaCare ». **Calendrier de BibaCal repris dans BibaCare : EN LIGNE le 2026-12-30** (PR 663 de bibamus-web, déploiement vert). Premier essai sur l'iPhone : « ça a l'air de marcher » (Mehdi, 19:58). **Reste à essayer** : le vrai Push et l'écran qu'il ouvre (Mehdi le fait le soir du 2026-12-30).

> **Pause cigarette (2026-12-31)** : écrans validés par Mehdi sur captures. Base : `bibamus-sql-bibacare-2-cigarette.sql` LANCÉ par Mehdi (contrôle collé à 00:33 : quatre `true`). **App EN LIGNE le 2026-12-31** (PR 674, déploiement vert). Reste à essayer : le vrai Push sur iPhone.

## Ce que c'est

Demande de Mehdi (2026-12-30) : « Il s'agira de la partie santé et bien-être de Bibamus. » Trois blocs prévus : **Pause alcool**, **Pause cigarette** et **Lendemain de sortie** (tous construits). Plus la section **Jours sans alcool**, déplacée de Mes Statistiques.

Décisions de Mehdi le 2026-12-30 :
- une page par section, pour garder l'accueil léger ; **bandeau sur l'accueil seulement**, titre sobre pour les sections (`SectionTitle`, comme les jeux de BibaPlay ; Mehdi, 2026-12-31) ; bandeau avec une jeune pousse (la ligne de pouls du départ est passée à BibaPulse, qui avait déjà cette icône), barre verte devant les titres des quatre blocs ;
- **kcal en simple information, jamais « à brûler »** (pour le futur Lendemain de sortie) ;
- **tout est privé** ; un partage volontaire à ses Bibax viendra peut-être plus tard ;
- **une journée va de 6 h à 6 h, la même pour tout le monde, et l'utilisateur doit le savoir** : écrit dans la fenêtre de démarrage, sous le calendrier et dans les Paramètres ;
- rappel Push coupé d'avance, à l'heure choisie par la personne (**22 h** d'avance), avec l'interrupteur aussi dans Notifications ; texte « N'oublie pas de cocher ta journée. » : jamais le mot alcool, car il s'affiche sur l'écran verrouillé.

## Règles

- **Durée** : 7, 14, 30 jours, ou « Libre » (une date de fin, 366 jours au plus, touchée dans un calendrier Bibamus et non dans le sélecteur de l'iPhone : décidé par Mehdi le 2026-12-30). L'heure du rappel garde la roue de l'iPhone. Le jour du démarrage compte.
- **Une seule pause ouverte.** La croix arrête une pause en cours (confirmation) : elle est effacée, les jours cochés restent. Terminée, « Nouvelle pause » la range ; elle reste visible au calendrier.
- **Un verre alcoolisé encodé l'emporte sur la coche** (BibaSolo, BibaRoom, DrinkChecks ; plus de 0,5 % ABV, sans degré connu selon la catégorie). La pause continue. Le verre supprimé, la coche revient.
- **Un soft ne coche plus la journée tout seul** (l'ancien bloc le faisait).
- « Hier » est proposé à côté de « Aujourd'hui » tant que la veille n'est pas renseignée ; les autres jours passés se cochent au calendrier.
- **Accord** : demandé une fois, à la première pause ou à la première coche, case jamais cochée d'avance ; le serveur refuse toute écriture sans lui. Paramètres > Fonctionnalités > BibaCare > « Effacer mes données BibaCare » le retire et efface tout.
- **Message de prudence** au démarrage : quelqu'un qui boit tous les jours ou presque doit parler à son médecin avant d'arrêter. À ne pas retirer.
- **Rappel** : seulement pendant une pause, un par journée, si elle n'est ni cochée ni marquée d'un verre ; entre minuit et midi il concerne la veille (« … ta journée d'hier. ») ; jamais plus d'une heure en retard. Le toucher ouvre la Pause alcool.

## Pause cigarette (décisions de Mehdi, 2026-12-31)

- Au départ : cigarettes par jour, prix du paquet, cigarettes par paquet (**20** d'avance, seul champ rempli). Les valeurs de la dernière pause sont reprises ensuite. Mêmes durées que la Pause alcool ; les deux pauses peuvent tourner ensemble.
- **S'il craque**, il note le nombre de cigarettes (petite cigarette à côté de la journée, ou calendrier) et la pause continue : elles sont déduites des économies, sans remise à zéro ni morale.
- **Économies** : (cigarettes d'habitude − fumées) × prix du paquet ÷ cigarettes par paquet, sur les **seules journées renseignées**, jamais en dessous de zéro. Calculées dans l'app (`openCarePause`), rien n'est stocké.
- **Un seul rappel du soir pour les deux pauses**, avec le même texte discret, s'il manque la journée de l'une ou de l'autre. Le toucher mène à la pause à remplir ; si les deux manquent, à l'accueil de BibaCare (vue `reminder`).
- Arrêter la pause : les économies repartent de zéro.

## Pause caféine (décisions de Mehdi, 2026-12-31, 15:15 et 15:23)

> Écrans validés par Mehdi sur captures. Base : `bibamus-sql-bibacare-7-cafeine.sql` LANCÉ par Mehdi le 2026-12-31 (contrôle collé à 15:42 : quatre `true`). App prête en local, PAS encore en ligne : attend « Pousse et fusionne ».

- **Zéro caféine pour le moment** (pas de limite par jour ni d'heure) ; mêmes durées, suspension, arrêt et rappel du soir que les autres pauses ; elle peut tourner en même temps qu'elles. Icône : tasse barrée. Place à l'accueil : entre Pause cigarette et Lendemain de sortie.
- **Une boisson encodée** (BibaSolo, BibaRoom, DrinkChecks) dont la fiche porte la case **« Contient de la caféine »** note la journée « avec » toute seule. **Seule cette case compte** (Mehdi, 15:54 : « elle devrait marcher uniquement grâce à cette case ») : une case vide = pas de caféine.
- **La réponse de la personne l'emporte** sur une boisson encodée (contrairement à l'alcool) : une fiche peut se tromper. Toucher « Aujourd'hui » corrige en « sans ».
- **S'il craque**, la journée est « avec » et la pause continue. Ni tasses comptées, ni économies.
- Démarrage : barre rose devant le conseil sur les maux de tête, comme l'avertissement de la Pause alcool.
- **La case** : colonne `drinks_directory.has_caffeine` (vide = pas répondu), script `bibamus-sql-bibacare-8-case.sql` (LANCÉ par Mehdi le 2026-12-31, liste collée à 16:00) ; `-9-cocher.sql` LANCÉ à 16:02 : 58 produits cochés. Laissés décochés faute de source : Bellevaux Cuba Libre 0,0%, Barry Hard Iced Tea ; Paola Cola : pas de caféine (RTBF), softs, boissons chaudes et cocktails seulement. Gestion : Niveau 1 > Caractéristiques, proposée cochée pour une nouvelle fiche ou quand la sous-catégorie, un style ou « Decaf » change (`src/data/caffeine.js`). App : ajout d'un produit, étape du degré d'alcool, décochée au départ. Les produits déjà encodés sont cochés par un script à part, sur une liste vérifiée par Mehdi. `care_has_caffeine` ne sert plus qu'à proposer cette liste.
- **À faire plus tard (Mehdi)** : indiquer la caféine sur la fiche produit de l'app.
- Données : `care_caffeine_days` (`had`), `care_pauses.kind = 'caffeine'`. La détection ne regarde rien avant la première Pause caféine.

## Arrêter ou mettre en pause (Mehdi, 2026-12-31)

> Validé par Mehdi sur captures. Base : `bibamus-sql-bibacare-3-suspendre.sql` LANCÉ par Mehdi le 2026-12-31 (contrôle collé à 01:40 : quatre `true`). **App EN LIGNE le 2026-12-31** (PR 675, déploiement vert).

- **La croix n'est plus dans le titre** : elle y semblait fermer l'écran. Elle est en bas à droite, rose fluo (`CareActions`), avec confirmation ; rien quand la pause est terminée (« Nouvelle pause » suffit).
- À côté, un rond vert **met la pause en suspens** : anneau gris, « En pause depuis le… » et « Reprendre ». Pendant ce temps rien ne compte : ni jours, ni économies, ni rappel. Les jours suspendus sont gris au calendrier.
- **À la reprise, la fin est repoussée** d'autant de jours : 30 jours restent 30 jours. Reprise le jour même : rien ne bouge. Journée déjà renseignée au moment de suspendre : elle compte, la suspension commence le lendemain.
- « Hier » et « Aujourd'hui » sont sous l'anneau dans les deux pauses.

## Lendemain de sortie (décisions de Mehdi, 2026-12-31)

> Validé par Mehdi sur captures. Base : `bibamus-sql-bibacare-4-lendemain.sql` LANCÉ par Mehdi le 2026-12-31 (contrôle collé à 02:18 : trois `true`). **App EN LIGNE le 2026-12-31** (PR 679, déploiement vert).

- Version « Lendemain 1 » (trois chiffres puis la liste), avec « Comment te sens-tu ? » (trois visages) de la version 2.
- **Rien à remplir pour les verres** : ceux de la veille, de 6 h à 6 h (BibaSolo, BibaRoom, DrinkChecks), sans les snacks. Il faut au moins un verre alcoolisé, sinon « Pas de sortie hier ». La page se vide au 6 h suivant.
- **« Sortie du mercredi 30 décembre », jamais les heures** : elles ne sont pas fiables (Mehdi). « Sortie du » évite de confondre avec la date du jour.
- kcal en simple information, le même calcul que Mes Statistiques ; « kcal connues » si un verre n'a pas de valeur ; rien si aucune.
- Eau : un compteur, sans objectif. L'eau et la forme sont des données de santé : accord demandé, et **seul le jour en cours est gardé** (une ligne par personne).
- **Rappel sur le volant à ne pas retirer. Jamais de taux d'alcool ni d'heure de reprise du volant** : trop peu fiable, quelqu'un pourrait s'y fier.

## BibaZERO pendant une Pause alcool (Mehdi, 2026-12-31)

> Base : `bibamus-sql-bibacare-5-bibazero.sql` LANCÉ par Mehdi le 2026-12-31 (contrôle collé à 10:13 : trois `true`). **App EN LIGNE le 2026-12-31** (PR 695, déploiement vert). Reste à essayer : deux vrais téléphones dans un même BibaRoom. Suite : « 0,0 % strict », ci-dessous.
>
> **Défi « 0,0 % strict » (décidé par Mehdi le 2026-12-31, 11:08)** : au démarrage d'une Pause alcool, deux pastilles, « ≤ 0,5 % » (choisie d'office) ou « 0,0 % strict » ; le même choix existe pour BibaZERO activé à la main, dans BibaSolo et BibaRoom (sinon une entrée stricte dans un salon trahirait une Pause alcool). En strict, BibaZERO ne propose rien dont le degré indiqué dépasse 0 (`isHiddenByZero`, `utils.js`). Les softs et les mocktails sans degré restent proposés. **Le décompte des jours ne change pas** : une bière à 0,3 % reste « sans alcool », même en strict (« ça reste dans l'esprit sans alcool »). Données : `care_pauses.strict`, `profiles.biba_zero_strict`, `strict: true` dans l'entrée `bibaBob` du salon (absent sinon). Base : `bibamus-sql-bibacare-6-strict.sql` LANCÉ par Mehdi le 2026-12-31 (contrôle collé à 11:19 : trois `true`). **App EN LIGNE le 2026-12-31** (PR 699, déploiement vert).

- **BibaZERO s'active tout seul** tant que la Pause alcool compte (ni finie, ni arrêtée, ni en suspens), pour tout le monde, sans réglage : dans BibaSolo, et dans chaque BibaRoom que la personne ouvre, crée ou rejoint.
- **Pas de code PIN** : « Désactiver » demande une simple confirmation, « Réactiver » se fait d'un geste. Coupé, il le reste jusqu'au 6 h suivant dans BibaSolo, et pour ce BibaRoom. La pause continue ; les verres alcoolisés comptent comme d'habitude.
- **Un BibaZERO activé à la main n'est jamais touché** (il garde son PIN et son joker).
- **Les autres participants ne savent jamais que c'est une Pause alcool** : l'entrée du salon est une entrée ordinaire, avec un PIN au hasard. L'origine est dans la table privée `care_zero`. Ne rien ajouter dans `event.bibaBob` qui la trahirait.
- Un salon est relu juste avant d'être écrit (`useCareZero.js`), pour ne pas effacer une tournée. Salon injoignable : on réessaie au retour dans l'app.
- Limite connue : c'est l'app de la personne qui pose et retire l'entrée. Rien ne change dans un salon tant qu'elle n'a pas ouvert l'app.
- **« Sans alcool » = 0,5 % ou moins, pas strictement 0,0 %** : à signaler clairement (Mehdi : certains veulent un défi à 0,0 % strict). Bloc `AlcoholFreeNote` dans la fenêtre de démarrage, la Pause alcool en cours et Jours sans alcool.

## Code

- `src/components/BibaCareScreen.jsx` : toutes les pages (`bibaCare`, `bibaCarePause`, `bibaCareDays`, `bibaCareTobacco`, `bibaCareDayAfter`, et `bibaCareReminder` pour l'arrivée depuis le Push, dans `App.jsx`, un seul composant).
- Les deux calendriers (Jours sans alcool, « Libre ») sont **celui de BibaCal** (`CalendarPanel` de `DatePicker.jsx`), avec des options en plus : bande de la pause, coche, chope, dernier jour permis (Mehdi, 2026-12-30 : « que ça soit les mêmes, adapté »).
- `src/data/bibaCare.js` : lecture, écritures et calculs (séries, pause). Au premier accord, reprend les jours de l'ancien bloc gardés sur le téléphone (`bibamus-alcohol-free-days`).
- `FeaturesBibaCareScreen` (`FeaturesScreens.jsx`) et la ligne « Rappel BibaCare » de `NotificationsScreen.jsx`.
- `public/firebase-messaging-sw.js` : destination du Push « BibaCare ».

## Base de données

Sept tables fermées (RLS sans règle, aucun droit direct) : `care_settings` (accord, rappel, fuseau), `care_free_days` (jours cochés), `care_smoke_days` (cigarettes par journée, 0 = sans fumer), `care_pauses` (`kind` `alcohol` ou `tobacco` ; `per_day`, `pack_cents`, `pack_size` pour la cigarette seulement). Supprimées avec le compte.

Fonctions de l'app (comptes connectés) : `get_my_care`, `care_give_consent`, `care_start_pause`, `care_close_pause`, `care_set_free_days`, `set_care_reminder`, `care_delete_all`, et à l'étape 2 `care_start_tobacco_pause`, `care_set_smoke_day` ; à l'étape 3 `care_suspend_pause`, `care_resume_pause` (table `care_breaks` : jours suspendus d'une pause) ; à l'étape 4 `get_my_day_after`, `care_set_day_after` (table `care_day_after` : eau et forme du jour en cours) ; à l'étape 5 `get_my_care_zero`, `care_set_zero` (table `care_zero`). Internes : `care_tz`, `care_day`, `care_alcohol_days`, `care_user`, `run_care_reminders` (tâche `care-reminders`, toutes les 5 minutes).

Testé sur un Postgres 16 local (44 contrôles, relance, retour arrière) ; écrans simulés sur cette même base (41 contrôles). **Pas testé** : le vrai Push et l'iPhone.

Étape 2 : 24 contrôles de base et 37 contrôles d'écran en plus, les anciens (44 et 46) passent toujours.
Étape 3 : 18 contrôles de base et 28 contrôles d'écran en plus.
Étape 4 : 17 contrôles de base et 17 contrôles d'écran en plus.
Étape 5 : 19 contrôles de base et 38 contrôles d'écran en plus.
