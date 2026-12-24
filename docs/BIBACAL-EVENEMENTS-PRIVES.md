# BibaCal : événements privés créés par les utilisateurs (CADRAGE)

> **Statut : cadrage, rien n'est construit, aucun SQL n'est écrit.** À valider par Mehdi avant de toucher à la base.
> Dernière mise à jour : 2026-12-24 (cadrage rédigé après les trois « ok » de Mehdi : invités = ses Bibax ou un de ses BibaClub, affichage dans la même liste avec un petit cadenas, jamais sur la carte des autres).

## Ce que Mehdi a décidé (2026-12-24)

- Un utilisateur peut **créer un événement privé** depuis l'app (anniversaire, soirée entre amis…). **Seulement des événements privés** : les événements publics restent encodés par la plateforme de gestion (et plus tard les gérants via Business), donc pas de modération à construire.
- **Invités : seulement ses Bibax confirmés, ou un de ses BibaClub.** Jamais un inconnu, jamais un lien public.
- **Affichage : dans la même liste BibaCal** que les événements publics, avec un **petit cadenas discret**. **Jamais sur la carte des autres comptes.**
- Rappel du 2026-12-22 : Mehdi voulait pouvoir choisir « Privé (sur invitation) ou Public » avec « qui crée, qui invite » à trancher. Ce cadrage répond : seul le privé est créé par les utilisateurs, et ce sont les invités qui voient.

## Principe : une table à part, jamais dans `events_directory`

`events_directory` est **lisible par tout compte connecté** (RLS : lecture directe permise), et tout ce qui touche à BibaCal le suppose public : `get_nearby_events`, le bloc « Prochains événements » d'un lieu (lecture directe), l'écran Événements de la gestion, les compteurs, les rappels. Y ajouter une colonne `visibility` demanderait de retoucher chacun de ces points sans jamais en oublier un, et un oubli = une fuite de vie privée. On fait donc **deux tables nouvelles, fermées** (RLS active, aucune règle de lecture ni d'écriture, comme les tables du Pulse) ; **tout passe par des fonctions `security definer`** qui contrôlent qui a le droit.

### Tables (proposées)

- **`private_events`** : `id` (texte, `pevent-` + 32 caractères hexadécimaux), `created_by` (→ `profiles.id`, `on delete cascade` : un compte supprimé emporte ses événements, déjà couvert par `delete-my-account`), `title` (obligatoire, ≤ 80 caractères), `description` (facultative, ≤ 1000), `starts_at` (obligatoire), `ends_at` (facultatif, après le début), `venue_id` (facultatif, → `public_venues.id`, `on delete set null`), `place_text` (facultatif : « chez moi », une adresse, un nom de salle), `place_reveal` (`'invited'` = tous les invités voient le lieu, ou `'accepted'` = seulement ceux qui répondent « Rappel » ou « On Fire ! »), `status` (`active` ou `cancelled`), `created_at`, `updated_at`.
- **`private_event_invitees`** : clé (`event_id`, `user_id`), `invited_by`, `via_club_id` (facultatif : l'invitation est venue d'un BibaClub), `level` (même échelle que `event_participations` : vide = pas de réponse, 0 = Nope !, 1 = Rappel, 2 = On Fire !), `responded_at`, `created_at`. **Le créateur y figure aussi** (niveau 2 d'office) pour que la liste des participants soit la même pour tous.
- On **ne réutilise pas** `event_participations` : sa clé étrangère pointe vers `events_directory(id)`. On reprend seulement **ses règles** (3 états, Nope jamais listé ni compté, même pour soi).

### Fonctions (proposées, toutes `security definer`, visiteur refusé `28000`, `anon` sans droit)

| Fonction | Rôle |
|---|---|
| `create_private_event(...)` | crée l'événement, ajoute le créateur (niveau 2) et les invités choisis ; une notification par invité |
| `update_private_event(p_id, ...)` | créateur seulement ; si la date, l'heure ou le lieu changent, notification à ceux qui ont répondu « Rappel » ou « On Fire ! » |
| `cancel_private_event(p_id)` | créateur seulement ; passe en `cancelled` (reste visible « Annulé » pour les invités), notification |
| `invite_to_private_event(p_id, p_user_ids uuid[])` et `invite_club_to_private_event(p_id, p_club_id)` | créateur seulement ; **Bibax confirmés seulement** (`bibax_relationships.status = 'accepted'`), **jamais une personne bloquée** (`blocked_users`, dans un sens ou dans l'autre) ; un club = les membres du moment (photo instantanée : un membre qui arrive plus tard n'est pas invité) ; ignore les déjà invités ; plafond proposé : 150 invités par événement |
| `get_my_private_events(p_from, p_to)` | les événements où je suis créateur ou invité (hors Nope), 30 jours comme la liste ; **sans rayon** (ce sont mes invitations, où qu'elles soient) |
| `get_private_event(p_id)` | la fiche, **si je suis créateur ou invité** ; le lieu n'est rendu que si la règle `place_reveal` le permet |
| `set_private_event_participation(p_id, p_level)` | comme `set_event_participation` (null / 0 / 1 / 2) ; refus si événement annulé ou terminé (le retrait reste permis) |
| `get_private_event_participants(p_id)` | niveaux 1 et 2 seulement, On Fire ! avant Rappel ; visible des seuls créateur et invités |

Autres règles proposées : **20 événements à venir créés au plus par personne** ; modifier un événement terminé refusé ; un invité ne peut pas inviter d'autres personnes (pas de « +1 » en V1) ; **un invité qui a dit « Nope ! » ne voit plus le lieu** ; les événements privés terminés depuis plus de 30 jours peuvent être supprimés par une tâche planifiée (à décider).

## Règles de confidentialité (à inscrire dans `SECURITY.md` quand ce sera construit)

1. Un événement privé **n'entre jamais** dans `events_directory`, ni dans `get_nearby_events`, ni dans le bloc « Prochains événements » d'un lieu, ni dans les compteurs ou l'écran Événements de la gestion.
2. **Seuls le créateur et les invités** le voient ; un compte non invité reçoit « introuvable » (même réponse qu'un identifiant inconnu : on ne révèle pas son existence).
3. **Le lieu** (surtout un domicile) n'est rendu que selon `place_reveal` ; par défaut proposé : **`accepted`** (visible après « Rappel » ou « On Fire ! »).
4. Pas de lecture directe des tables, pas de lecture par `anon`, pas de lecture par la gestion (les administrateurs ne parcourent pas le contenu privé ; seul le service peut, comme pour les autres tables fermées).
5. Bloquer quelqu'un coupe les invitations dans les deux sens ; ses invitations déjà reçues ne s'affichent plus.

## Écrans (proposés, à confirmer par simulation avant de valider)

- **Créer** : un petit **« + »** rond, discret, dans l'en-tête de BibaCal, à côté de la bascule Liste | Carte (à vérifier à 340 px). Il ouvre un écran de création : **Titre**, **Date**, **Heure de début**, **Heure de fin** (facultative), **Lieu** (choisir un Lieu de BibAtlas ou taper un texte libre, facultatif), **Description** (facultative), **Qui voit le lieu** (réglage à deux choix, par défaut « Ceux qui répondent présent »), **Invités** (liste de tes Bibax avec case à cocher, et un choix « Un BibaClub »). **Pas de texte d'exemple dans les champs.** Bouton unique en bas.
- **Dans la liste** : une ligne comme les autres, avec un **petit cadenas** gris devant le titre ; l'organisateur affiché est le prénom du créateur. Les filtres de catégorie ne les concernent pas (un événement privé n'a pas de catégorie) : ils apparaissent sous « Tout » et disparaissent quand une catégorie est choisie. Un événement privé **annulé** reste visible, barré, « Annulé ».
- **Sur la carte** : **rien en V1.** Seuls les événements publics y sont. (Plus tard, si le lieu est un Lieu de BibAtlas, l'événement pourrait s'afficher sur la carte **de ses invités et de son créateur uniquement**.)
- **La fiche** : la même fiche que les événements publics (trois états On Fire ! / Rappel / Nope !, liste des participants), avec le cadenas ; pour le créateur : **crayon** (modifier), **annuler l'événement** (fenêtre interne de confirmation, jamais de boîte native), **ajouter des invités**.
- **Notifications** : « *Prénom* t'invite : *titre* » (nouveau type dans `notifications_feed`, comme `club_invitation`), réglage « Invitations d'événements » avec le même fonctionnement que « Invitations BibaClub » (un réglage `notif_…`, avec l'alerte sur le téléphone que l'on peut couper), et un message quand la date ou le lieu change, ou quand l'événement est annulé.

## Étapes de construction (un SQL à la fois, chacune utile seule)

1. **SQL 23** : les deux tables, `create_private_event`, `get_my_private_events`, `get_private_event` (créateur seul). **App** : créer un événement privé et le voir dans sa liste (sans invité). Déjà utilisable pour ses propres rappels.
2. **SQL 24** : invités Bibax, `set_private_event_participation`, `get_private_event_participants`, notification d'invitation. **App** : inviter ses Bibax, répondre, voir les participants.
3. **SQL 25** : invitation d'un BibaClub, modification et annulation avec notifications. **App** : « Un BibaClub », crayon, annuler.
4. **Plus tard** : rappels « Rappel » (généraliser `run_event_reminders`), « Créer un BibaRoom pour cet événement », carte, signalement d'un événement privé abusif.

**Pour l'essayer en vrai, il faudra un second compte de test** (Mehdi est pour l'instant le seul à avoir l'app). Les fonctions seront d'abord testées sur un Postgres local avec plusieurs faux comptes (créateur, invité, non invité, bloqué, visiteur), retour arrière et double passage compris, comme les SQL précédents.

## Questions ouvertes (à trancher avant l'étape 1)

1. **Lieu visible** : par défaut « après avoir répondu présent » (proposé) ou « tous les invités » ?
2. **Plafonds** : 20 événements à venir par personne et 150 invités par événement : d'accord ?
3. **Un événement privé sans catégorie** : sous « Tout » seulement (proposé), ou une puce « Privé » avec le cadenas ?
4. **Le créateur voit-il qui a dit « Nope ! »** ? Proposé : non, même règle que partout (jamais listé).
5. **Photo / image de l'événement** : non en V1 (proposé).
