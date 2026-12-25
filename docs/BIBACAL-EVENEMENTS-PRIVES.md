# BibaCal : événements privés créés par les utilisateurs (CADRAGE)

> **Statut : cadrage ; le SQL 23 (étape 1) est écrit, testé en local et LANCÉ par Mehdi le 2026-12-25 (8 contrôles conformes) ; l'étape 1 côté app est construite (branche `claude/bibacal-evenements-prives-app`, en attente de fusion à la date de cette note) : un « + » dans l'en-tête de BibaCal, l'écran de création, la ligne avec cadenas et la fiche avec sa bande. Pas encore d'invitation, de réponse, de modification ni d'annulation.** Les écarts avec les propositions ci-dessous sont listés à « Ce que le SQL 23 change au cadrage ».
> Dernière mise à jour : 2026-12-25 (**SQL 24 (invitations de Bibax, réponses, participants, notification) écrit, testé en local et LANCÉ par Mehdi, 6 contrôles conformes ; voir « Ce que le SQL 24 change au cadrage »**) ; 2026-12-25 (**« + » déplacé au bout de la ligne du titre, bascule Liste | Carte sur sa propre ligne dessous**) ; 2026-12-25 (**étape 1 côté app construite : « + » dans l'en-tête, écran de création, ligne avec cadenas, fiche avec bande ; voir « Ce que l'étape 1 de l'app change au cadrage »**) ; 2026-12-25 (**SQL 23 écrit, testé en local et LANCÉ par Mehdi, 8 contrôles conformes** ; voir `DATABASE.md` et « Ce que le SQL 23 change au cadrage ») ; 2026-12-24 (**troisième tour : lecture de « système d'invitation » confirmée, le créateur voit aussi les invités sans réponse, les événements privés terminés sont supprimés 30 jours après leur fin avec leurs images**) ; 2026-12-24 (**deuxième tour de décisions de Mehdi** : le lieu est visible de tous les invités, 300 invités au plus, le créateur voit les « Nope ! », image de 1200 × 400 comme les événements publics avec un repli quand il n'y en a pas) ; 2026-12-24 (cadrage rédigé après les trois « ok » de Mehdi : invités = ses Bibax ou un de ses BibaClub, affichage dans la même liste avec un petit cadenas, jamais sur la carte des autres).

## Ce que Mehdi a décidé (2026-12-24)

Premier tour :
- Un utilisateur peut **créer un événement privé** depuis l'app (anniversaire, soirée entre amis…). **Seulement des événements privés** : les événements publics restent encodés par la plateforme de gestion (et plus tard les gérants via Business), donc pas de modération à construire.
- **Invités : seulement ses Bibax confirmés, ou un de ses BibaClub.** Jamais un inconnu, jamais un lien public.
- **Affichage : dans la même liste BibaCal** que les événements publics, avec un **petit cadenas discret**. **Jamais sur la carte des autres comptes.**
- Rappel du 2026-12-22 : Mehdi voulait pouvoir choisir « Privé (sur invitation) ou Public » avec « qui crée, qui invite » à trancher. Ce cadrage répond : seul le privé est créé par les utilisateurs, et ce sont les invités qui voient.

Deuxième tour (réponses aux cinq questions) :
1. **Un système d'invitation : une personne invitée voit tout l'événement, lieu compris, dès qu'elle est invitée** (même sans avoir répondu). « Celui qui invite sait qui il invite » : pas de lieu caché derrière une réponse.
2. **300 invités au plus** par événement (au lieu de 150 proposés). Le plafond de 20 événements à venir par personne est gardé.
3. **Un événement privé n'a pas de catégorie** : il apparaît sous « Tout » seulement et disparaît quand une catégorie est choisie (pas de puce « Privé »).
4. **Le créateur voit qui a répondu « Nope ! »** (« Il doit savoir »). Les invités, eux, voient comme partout : On Fire ! puis Rappel, jamais les « Nope ! ».
5. **Une image est possible, comme pour les événements publics** (1200 × 400, sur la fiche seulement). **Et il faut une astuce quand il n'y en a pas** : voir « Repli sans image ».

Troisième tour (Mehdi, 2026-12-24) :
- **« Oui »** à la lecture retenue : tous les invités voient le lieu dès l'invitation.
- **« Oui »** : le créateur voit aussi **les invités sans réponse**, en plus des « Nope ! ».
- **« Oui, on les supprime »** : **un événement privé terminé est supprimé 30 jours après sa fin, avec son image** (tâche planifiée, comme `event-reminders`).

## Ce que le SQL 23 change au cadrage (2026-12-25)

- **`via_club_id` n'est pas dans le SQL 23** : elle sera ajoutée au script 25 avec sa clé vers les BibaClub (le type de leur identifiant se vérifiera à ce moment-là).
- **La création n'accepte aucune image** : `image_url` existe mais reste vide jusqu'au script 26. Sinon un créateur aurait pu faire charger à ses invités une image venue d'un site de son choix (leur adresse serait vue par ce site) ; la table n'accepte donc qu'une adresse du dossier `private-event-images`.
- **Choix ajoutés** (à corriger si tu veux autre chose) : texte du lieu limité à 200 caractères ; le plafond de 20 événements à venir ne compte que les événements actifs et pas encore terminés (annulé ou terminé = libère une place) ; un événement sans heure de fin dure 6 heures (comme les événements publics) pour savoir s'il est terminé ; création refusée si l'événement est déjà terminé.
- **Lecture** : `get_my_private_events` et `get_private_event` lisent déjà à travers la table des invités (créateur ou invité) : le script 24 n'aura pas à les refaire. Un événement d'un compte bloqué (dans un sens ou dans l'autre) n'est ni listé ni lisible ; un « Nope ! » disparaît de la liste mais la fiche reste lisible ; un événement annulé reste listé jusqu'à sa fin.
- **Suppression 30 jours après la fin** : pas dans le SQL 23, elle viendra avec les images (script 26), pour supprimer lignes et fichiers ensemble.

## Principe : une table à part, jamais dans `events_directory`

`events_directory` est **lisible par tout compte connecté** (lecture directe permise), et tout ce qui touche à BibaCal le suppose public : `get_nearby_events`, le bloc « Prochains événements » d'un lieu (lecture directe), l'écran Événements de la gestion, les compteurs, les rappels. Y ajouter une colonne `visibility` demanderait de retoucher chacun de ces points sans jamais en oublier un, et un oubli = une fuite de vie privée. On fait donc **deux tables nouvelles, fermées** (RLS active, aucune règle de lecture ni d'écriture, comme les tables du Pulse) ; **tout passe par des fonctions `security definer`** qui contrôlent qui a le droit.

### Tables (proposées)

- **`private_events`** : `id` (texte, `pevent-` + 32 caractères hexadécimaux), `created_by` (→ `profiles.id`, `on delete cascade` : un compte supprimé emporte ses événements, déjà couvert par `delete-my-account`), `title` (obligatoire, ≤ 80 caractères), `description` (facultative, ≤ 1000), `starts_at` (obligatoire), `ends_at` (facultatif, après le début), `venue_id` (facultatif, → `public_venues.id`, `on delete set null`), `place_text` (facultatif : « chez moi », une adresse, un nom de salle), `image_url` (facultative ; règle : vide, ou une adresse `https://` du dossier de stockage des images d'événements privés, 2 000 caractères au plus), `status` (`active` ou `cancelled`), `created_at`, `updated_at`. **Pas de `place_reveal`** : le lieu est visible de tous les invités.
- **`private_event_invitees`** : clé (`event_id`, `user_id`), `invited_by`, `via_club_id` (facultatif : l'invitation est venue d'un BibaClub), `level` (même échelle que `event_participations` : vide = pas de réponse, 0 = Nope !, 1 = Rappel, 2 = On Fire !), `responded_at`, `created_at`. **La ligne d'un invité est son invitation.** **Le créateur y figure aussi** (niveau 2 d'office) pour que la liste des participants soit la même pour tous.
- On **ne réutilise pas** `event_participations` : sa clé étrangère pointe vers `events_directory(id)`. On reprend seulement **ses règles** (3 états, Nope jamais listé ni compté pour les invités).

### Fonctions (proposées, toutes `security definer`, visiteur refusé `28000`, `anon` sans droit)

| Fonction | Rôle |
|---|---|
| `create_private_event(...)` | crée l'événement, ajoute le créateur (niveau 2) et les invités choisis ; une notification par invité |
| `update_private_event(p_id, ...)` | créateur seulement ; si la date, l'heure ou le lieu changent, notification à ceux qui ont répondu « Rappel » ou « On Fire ! » |
| `cancel_private_event(p_id)` | créateur seulement ; passe en `cancelled` (reste visible « Annulé » pour les invités), notification |
| `invite_to_private_event(p_id, p_user_ids uuid[])` et `invite_club_to_private_event(p_id, p_club_id)` | créateur seulement ; **Bibax confirmés seulement** (`bibax_relationships.status = 'accepted'`), **jamais une personne bloquée** (`blocked_users`, dans un sens ou dans l'autre) ; un club = les membres du moment (photo instantanée : un membre qui arrive plus tard n'est pas invité) ; ignore les déjà invités ; **plafond : 300 invités par événement** |
| `get_my_private_events(p_from, p_to)` | les événements où je suis créateur ou invité (hors mes propres « Nope ! »), 30 jours comme la liste ; **sans rayon** (ce sont mes invitations, où qu'elles soient) |
| `get_private_event(p_id)` | la fiche, **si je suis créateur ou invité** (lieu compris) |
| `set_private_event_participation(p_id, p_level)` | comme `set_event_participation` (null / 0 / 1 / 2) ; refus si événement annulé ou terminé (le retrait reste permis) |
| `get_private_event_participants(p_id)` | **invité** : niveaux 1 et 2 seulement, On Fire ! avant Rappel ; **créateur** : tous les niveaux (On Fire !, Rappel, **Nope !**) et **les invités sans réponse** |

Autres règles proposées : **20 événements à venir créés au plus par personne** ; modifier un événement terminé refusé ; un invité ne peut pas inviter d'autres personnes (pas de « +1 » en V1) ; **les événements privés terminés depuis plus de 30 jours sont supprimés, avec leur image, par une tâche planifiée** (décidé le 2026-12-24 ; la suppression des lignes emporte les invitations, `on delete cascade`).

## Règles de confidentialité (à inscrire dans `SECURITY.md` quand ce sera construit)

1. Un événement privé **n'entre jamais** dans `events_directory`, ni dans `get_nearby_events`, ni dans le bloc « Prochains événements » d'un lieu, ni dans les compteurs ou l'écran Événements de la gestion.
2. **Seuls le créateur et les invités** le voient ; un compte non invité reçoit « introuvable » (même réponse qu'un identifiant inconnu : on ne révèle pas son existence).
3. **Le lieu est visible du créateur et de tous les invités** (décision de Mehdi : l'invitation suppose que le créateur sait qui il invite). Il n'est jamais rendu à quelqu'un d'autre.
4. Pas de lecture directe des tables, pas de lecture par `anon`, pas de lecture par la gestion (les administrateurs ne parcourent pas le contenu privé ; seul le service peut, comme pour les autres tables fermées).
5. Bloquer quelqu'un coupe les invitations dans les deux sens ; les invitations déjà reçues de lui ne s'affichent plus.
6. **L'image** est stockée dans un dossier **public en lecture par l'adresse** (comme les autres images de l'app), mais **l'adresse est impossible à deviner** (nom `<uuid>.jpg`) et **n'est rendue que par les fonctions ci-dessus, donc seulement aux invités**.

## Écrans (proposés, à confirmer par simulation avant de valider)

- **Créer** : un petit **« + »** rond, discret, dans l'en-tête de BibaCal, à côté de la bascule Liste | Carte (à vérifier à 340 px). Il ouvre un écran de création : **Titre**, **Date**, **Heure de début**, **Heure de fin** (facultative), **Lieu** (choisir un Lieu de BibAtlas ou taper un texte libre, facultatif), **Description** (facultative), **Image (1200×400, facultative)** (même cadre 3:1 que dans la gestion : « Ajouter » dans le cadre vide, ✕ pour la retirer), **Invités** (liste de tes Bibax avec case à cocher, et un choix « Un BibaClub »). **Pas de texte d'exemple dans les champs.** Bouton unique en bas.
- **Dans la liste** : une ligne comme les autres, avec un **petit cadenas** gris devant le titre ; l'organisateur affiché est le prénom du créateur. Pas de catégorie : sous « Tout » seulement. Un événement privé **annulé** reste visible, barré, « Annulé ». La liste ne montre pas l'image (comme pour les événements publics).
- **Sur la carte** : **rien en V1.** Seuls les événements publics y sont. (Plus tard, si le lieu est un Lieu de BibAtlas, l'événement pourrait s'afficher sur la carte **de ses invités et de son créateur uniquement**.)
- **La fiche** : la même fiche que les événements publics (trois états On Fire ! / Rappel / Nope !, liste des participants), avec le cadenas. **Pour le créateur** : la liste des participants a un onglet de plus pour les « Nope ! » et pour ceux qui n'ont pas répondu, **crayon** (modifier), **annuler l'événement** (fenêtre interne de confirmation, jamais de boîte native), **ajouter des invités**.
- **Repli sans image (l'astuce demandée par Mehdi)** : un événement public sans image n'affiche rien, mais un événement privé aurait une fiche nue. **Proposition** : la fiche montre toujours une bande 3:1, composée dans l'ordre : (1) **l'image de l'événement** ; sinon (2) **la photo de couverture du Lieu** choisi, s'il en a une ; sinon (3) **une bande de couleur composée par l'app** : un dégradé sobre pris dans une petite palette de l'app, **toujours le même pour un même événement** (choisi d'après son identifiant), avec le **cadenas** en filigrane. Rien n'est envoyé ni stocké : tout est dessiné par l'app. **À confirmer sur capture avant de valider.**
- **Notifications** : « *Prénom* t'invite : *titre* » (nouveau type dans `notifications_feed`, comme `club_invitation`), réglage « Invitations d'événements » avec le même fonctionnement que « Invitations BibaClub » (un réglage `notif_…`, avec l'alerte sur le téléphone que l'on peut couper), et un message quand la date ou le lieu change, ou quand l'événement est annulé.

## Étapes de construction (un SQL à la fois, chacune utile seule)

1. **SQL 23** : les deux tables (avec la colonne `image_url`), `create_private_event`, `get_my_private_events`, `get_private_event` (créateur seul). **App** : créer un événement privé et le voir dans sa liste (sans invité, sans envoi d'image), **avec le repli de la bande de couleur**. Déjà utilisable pour ses propres rappels.
2. **SQL 24** : invités Bibax, `set_private_event_participation`, `get_private_event_participants`, notification d'invitation. **App** : inviter ses Bibax, répondre, voir les participants (le créateur voit aussi les « Nope ! » et les sans-réponse).
3. **SQL 25** : invitation d'un BibaClub, modification et annulation avec notifications. **App** : « Un BibaClub », crayon, annuler.
4. **SQL 26 : l'image.** Dossier de stockage des images d'événements privés (≤ 150 Ko, WebP ou JPEG), **ajout de ce dossier à la fonction Edge `moderate-and-upload-photo`** (modération Google Vision, 20 photos par 24 h et par compte). **Attention : le code de cette fonction n'est pas dans le dépôt** (livré par Mehdi) : il faudra me donner le fichier actuel (il ne contient pas de valeur de clé, il les lit dans l'environnement) pour que je prépare la version complète à redéposer. **App** : recadrage au centre en 1200 × 400, JPEG baissé par paliers jusqu'à tenir sous 150 Ko (comme dans la gestion), envoi, **retrait du fichier quand l'image est remplacée, retirée ou l'événement supprimé** (point à régler : un utilisateur n'a pas le droit de supprimer dans le dossier, il faudra une fonction Edge ou une tâche planifiée).
5. **Plus tard** : rappels « Rappel » (généraliser `run_event_reminders`), « Créer un BibaRoom pour cet événement », carte, signalement d'un événement privé abusif.

**Pour l'essayer en vrai, il faudra un second compte de test** (Mehdi est pour l'instant le seul à avoir l'app). Les fonctions seront d'abord testées sur un Postgres local avec plusieurs faux comptes (créateur, invité, non invité, bloqué, visiteur), retour arrière et double passage compris, comme les SQL précédents.

## Ce que l'étape 1 de l'app change au cadrage (2026-12-25)

- **Où est le « + »** (corrigé par Mehdi le 2026-12-25 : « pas du tout bon » à côté de la pastille de profil, commune à toute l'app) : **au bout de la ligne du titre « BibaCal »** (**rond plein** vert fluo de 34 px avec un « + » foncé, comme le « + » d'ajout de Mes Bibros ; `aria-label` « Créer un événement privé »). Comme à 340 px la ligne du titre n'a pas la place pour le « + » et la bascule (il faudrait 317 px pour 300 disponibles), **la bascule « Liste | Carte » est descendue sur sa propre ligne, juste sous le titre, alignée à gauche** (position choisie par Claude, à confirmer). Absent pour un visiteur (compte non connecté).
- **Écran de création** (`PrivateEventForm.jsx`, plein écran, bouton retour) : Titre, Date (aujourd'hui par défaut), Début, Fin (facultatif), Lieu (facultatif), Description (facultatif). Aucun texte d'exemple dans les champs. Fin avant ou égale au début = lendemain. Un événement déjà terminé est refusé tout de suite, sans appel au serveur. Le bouton « Créer » reste grisé tant que le titre et le début ne sont pas valides.
- **Lieu** : on tape, des suggestions de BibAtlas apparaissent (6 au plus, après 300 ms) ; choisir un Lieu remplace le texte libre (pas de champ « précision » dans cette étape) ; un texte non choisi est enregistré tel quel (`place_text`, 200 signes).
- **Heures** : saisies en heure de Bruxelles, converties en UTC par `brusselsDateTime` (testé sur 7 200 aller-retour, y compris le passage à l'heure d'été et le retour à l'heure d'hiver). L'affichage natif de la date et de l'heure suit la langue de l'appareil.
- **Dans la liste** : seulement sous « Tout » (jamais avec une catégorie), petit cadenas avant le titre, triés avec les événements publics. **Pas de coupure à 30 jours** pour les événements privés (le cadrage parlait d'un plafond de 30 jours comme pour les publics) : tous les événements à venir du créateur sont listés, 100 au plus.
- **Fiche** : bande 3:1 en haut (image, sinon photo de couverture du Lieu, sinon dégradé dessiné par l'app avec un cadenas en filigrane ; si une image ne charge pas, on passe au repli suivant) ; cadenas avant le titre ; **pas de boutons de participation ni de menu « Plus d'options / Signaler »** pour un événement privé (ils viennent avec le SQL 24) ; le bloc « lieu » est caché quand l'événement n'a aucun lieu.
- **Carte** : aucune épingle privée (décision d'origine inchangée).
- **Pas encore possible dans l'app** : annuler ou supprimer un événement privé (arrive avec le SQL 25), inviter des Bibax (SQL 24). Pour l'instant, seul le créateur voit son événement.
- **Contrôles faits** : simulation visuelle à 390, 360 et 340 px (liste, fiche, formulaire, erreurs du serveur, visiteur, SQL absent, aucune position, aucun événement public) ; les sondes BibaCal existantes (liste, périodes, défilement, rayon, dernier rayon, jour, barre du bas) repassent toutes ; `vite build` OK.

## Ce que le SQL 24 change au cadrage (2026-12-25)

- **Quatre fonctions, aucune table** : `invite_to_private_event`, `set_private_event_participation`, `get_private_event_participants`, et **`get_private_event_participation`** (ajoutée : ma réponse et les nombres de la fiche, comme `get_event_participation` des événements publics ; seul l'organisateur reçoit les « Nope ! » et les sans-réponse). Détail dans `DATABASE.md`.
- **Créer et inviter, en deux appels** : `create_private_event` ne prend pas de liste d'invités (le SQL 23 est lancé et sa signature reste). L'app crée l'événement puis appelle `invite_to_private_event` ; si l'invitation échoue, l'événement existe sans invité et l'organisateur peut inviter plus tard depuis la fiche.
- **Seuls les Bibax confirmés sont invitables**, les autres personnes sont **ignorées sans message** (pas de « ce compte vous a bloqué »). Le nombre rendu dit combien de personnes ont réellement été invitées.
- **300 invités au plus, créateur non compté, tout ou rien** si le total dépasserait 300.
- **L'organisateur ne répond pas à son propre événement** : il est « On Fire ! » d'office (ses boutons de réponse ne s'affichent pas).
- **Un invité qui répond « Nope ! » ne se voit plus dans la liste des participants** (comme l'invité ne voit jamais de « Nope ! »), mais ses boutons restent allumés sur la fiche.
- **« Rappel » est enregistré mais ne déclenche encore aucun rappel** pour un événement privé (le cadrage le prévoyait « plus tard ») : à dire à Mehdi au moment de l'écran.
- **Notification d'invitation** : ligne du fil de type `private_event_invitation`, `entity_type` = `event` (même valeur que les rappels, ce qui évite de toucher à une éventuelle règle sur `entity_type`), `entity_id` = l'événement ; `status` = `pending` tant que la personne n'a pas répondu, puis `done`. **L'alerte sur le téléphone et le réglage « Invitations d'événements » ne sont pas dans ce script** (ils viendraient dans un script à part, comme « Invitations BibaClub »).
- **Le script s'arrête sans rien modifier si le fil de notifications refuse ce type de notification** (essai annulé aussitôt avant l'installation).
- **Pas de « retirer un invité »** dans ce script (pas demandé au cadrage de l'étape 2) : à prévoir avec le script 25 si Mehdi le veut.

## Questions encore ouvertes

1. **Le repli sans image** (couverture du Lieu, sinon bande de couleur avec cadenas) : à valider sur capture, à l'étape 1.
2. **SQL 23** dans Supabase (les deux tables, création et lecture de ses propres événements) : LANCÉ par Mehdi le 2026-12-25, 8 contrôles conformes. Prochaine étape : l'app (créer et voir ses événements, avec le repli de la bande de couleur).
