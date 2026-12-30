# BibaCare : santé et bien-être

> **Statut : première étape EN LIGNE le 2026-12-30** (PR 662 de bibamus-web, PR 148 de Bibamus-Management, déploiements verts ; « Pousse et fusionne » de Mehdi à 19:23). Base : `bibamus-sql-bibacare-1-base.sql` LANCÉ par Mehdi le 2026-12-30 (contrôle collé à 19:14 : quatre `true`). Écrans validés par Mehdi sur captures, avec « Hier » et « Effacer mes données BibaCare ». **Calendrier de BibaCal repris dans BibaCare : EN LIGNE le 2026-12-30** (PR 663 de bibamus-web, déploiement vert). Premier essai sur l'iPhone : « ça a l'air de marcher » (Mehdi, 19:58). **Reste à essayer** : le vrai Push et l'écran qu'il ouvre (Mehdi le fait le soir du 2026-12-30).

## Ce que c'est

Demande de Mehdi (2026-12-30) : « Il s'agira de la partie santé et bien-être de Bibamus. » Trois blocs prévus : **Pause alcool** (construite), **Pause cigarette** et **Lendemain de sortie** (grisées « Soon »). Plus la section **Jours sans alcool**, déplacée de Mes Statistiques.

Décisions de Mehdi le 2026-12-30 :
- une page par section, pour garder l'accueil léger ; titres en bandeau avec une jeune pousse (la ligne de pouls du départ est passée à BibaPulse, qui avait déjà cette icône), barre verte devant les titres des quatre blocs ;
- **kcal en simple information, jamais « à brûler »** (pour le futur Lendemain de sortie) ;
- **tout est privé** ; un partage volontaire à ses Bibax viendra peut-être plus tard ;
- **une journée va de 6 h à 6 h, la même pour tout le monde, et l'utilisateur doit le savoir** : écrit dans la fenêtre de démarrage, sous le calendrier et dans les Paramètres ;
- rappel Push coupé d'avance, à l'heure choisie par la personne (**22 h** d'avance), avec l'interrupteur aussi dans Notifications ; texte « N'oublie pas de cocher ta journée. » : jamais le mot alcool, car il s'affiche sur l'écran verrouillé.

## Règles

- **Durée** : 7, 14, 30 jours, ou « Libre » (une date de fin, 366 jours au plus, touchée dans un calendrier Bibamus et non dans le sélecteur de l'iPhone : décidé par Mehdi le 2026-12-30). L'heure du rappel garde la roue de l'iPhone. Le jour du démarrage compte.
- **Une seule pause ouverte.** La croix arrête une pause en cours (confirmation) : elle est effacée, les jours cochés restent. Terminée, la croix ou « Nouvelle pause » la range ; elle reste visible au calendrier.
- **Un verre alcoolisé encodé l'emporte sur la coche** (BibaSolo, BibaRoom, DrinkChecks ; plus de 0,5 % ABV, sans degré connu selon la catégorie). La pause continue. Le verre supprimé, la coche revient.
- **Un soft ne coche plus la journée tout seul** (l'ancien bloc le faisait).
- « Hier » est proposé à côté de « Aujourd'hui » tant que la veille n'est pas renseignée ; les autres jours passés se cochent au calendrier.
- **Accord** : demandé une fois, à la première pause ou à la première coche, case jamais cochée d'avance ; le serveur refuse toute écriture sans lui. Paramètres > Fonctionnalités > BibaCare > « Effacer mes données BibaCare » le retire et efface tout.
- **Message de prudence** au démarrage : quelqu'un qui boit tous les jours ou presque doit parler à son médecin avant d'arrêter. À ne pas retirer.
- **Rappel** : seulement pendant une pause, un par journée, si elle n'est ni cochée ni marquée d'un verre ; entre minuit et midi il concerne la veille (« … ta journée d'hier. ») ; jamais plus d'une heure en retard. Le toucher ouvre la Pause alcool.

## Code

- `src/components/BibaCareScreen.jsx` : les trois pages (`bibaCare`, `bibaCarePause`, `bibaCareDays` dans `App.jsx`, un seul composant).
- Les deux calendriers (Jours sans alcool, « Libre ») sont **celui de BibaCal** (`CalendarPanel` de `DatePicker.jsx`), avec des options en plus : bande de la pause, coche, chope, dernier jour permis (Mehdi, 2026-12-30 : « que ça soit les mêmes, adapté »).
- `src/data/bibaCare.js` : lecture, écritures et calculs (séries, pause). Au premier accord, reprend les jours de l'ancien bloc gardés sur le téléphone (`bibamus-alcohol-free-days`).
- `FeaturesBibaCareScreen` (`FeaturesScreens.jsx`) et la ligne « Rappel BibaCare » de `NotificationsScreen.jsx`.
- `public/firebase-messaging-sw.js` : destination du Push « BibaCare ».

## Base de données

Trois tables fermées (RLS sans règle, aucun droit direct) : `care_settings` (accord, rappel, fuseau), `care_free_days` (jours cochés), `care_pauses` (`kind` `alcohol` ou `tobacco`, seule `alcohol` est acceptée pour l'instant). Supprimées avec le compte.

Fonctions de l'app (comptes connectés) : `get_my_care`, `care_give_consent`, `care_start_pause`, `care_close_pause`, `care_set_free_days`, `set_care_reminder`, `care_delete_all`. Internes : `care_tz`, `care_day`, `care_alcohol_days`, `care_user`, `run_care_reminders` (tâche `care-reminders`, toutes les 5 minutes).

Testé sur un Postgres 16 local (44 contrôles, relance, retour arrière) ; écrans simulés sur cette même base (41 contrôles). **Pas testé** : le vrai Push et l'iPhone.
