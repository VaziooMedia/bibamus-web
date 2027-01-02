# BibaMeet : rencontrer de nouvelles personnes autour d'un verre (CADRAGE)

> **Statut : cadrage écrit le 2027-01-02 (Mehdi, 11:03 à 11:20). Rien n'est codé, aucun SQL n'existe.** Les choix de Claude c1 à c9 sont validés par Mehdi (11:26, avec un changement sur c3). Reste à valider c10 (l'âge et la barrière des 18 ans).
> Dernière mise à jour : 2027-01-02 (cadrage écrit).

## Ce que Mehdi a décidé (2027-01-02)

- **But** (11:13) : rencontrer des utilisateurs **autour d'un verre, pas forcément d'alcool**, que ce soit **en amical, en professionnel ou pour un rencard**.
- **Principe** (11:20, « 1 - oui ») : des **propositions de verre dans un lieu public**, pas un défilé de profils. Quelqu'un propose un moment, un lieu et une intention ; d'autres répondent « Je suis partant » ; l'auteur choisit.
- **Trois intentions, choisies par chacun** (11:20, « 2 - oui ») : Amical, Pro, Rencard. **Rencard est désactivé par défaut.**
- **Nouvelles rencontres seulement** (11:20, réponse à la question 3) : « le principe est de faire des nouvelles rencontres. Si c'est pour boire un verre avec un Bibax (qui est potentiellement déjà une connaissance dans la vraie vie), je lui écris directement ». BibaMeet ne sert donc pas à retrouver ses Bibax.
- **Cadrage écrit d'abord, sans code** (11:20, « 4 - oui »).
- **Choix c1 à c9 validés** (11:26 : « 1 - oui / 2 - oui / 4 à 9 - oui »), **sauf c3** : « l'utilisateur peut choisir la distance. Entre 10 et 50 km ».

## Ce qui existe déjà (avant le cadrage)

- Le bouton **Meet** de l'accueil (« Découvrir et rencontrer des Bibax »), dont l'état (actif, grisé « Soon », masqué), la place et le sous-titre se règlent dans la Gestion (table `home_tiles`, voir `DATABASE.md`).
- La page `screen === "bibaMeet"` de `App.jsx` : un `ComingSoonScreen` avec le bandeau `FeatureTitle` (motif « meet » : deux profils et une étincelle, 2026-12-30) et la phrase « Découvre et rencontre d'autres Bibax. ». Le drapeau `nav_bibameet_visible` n'est plus lu depuis le 2026-11-22.
- Des briques réutilisables : `get_bibax_suggestions` (proximité à 30 km, profil géocodé, réglages de partage `share_*`, voir `BIBAX.md`), le blocage dans les deux sens, **BibaPing** (règle du « salon commun » : on ne peut plus écrire à quelqu'un qui n'est pas devenu Bibax une fois le salon clos), les signalements avec masquage automatique à 3 personnes (Pulse, voir `BIBAPULSE.md`), les interactions des PlaceChecks (`WHO_WANTS_A_DRINK`, `BIBAX_AROUND`, `MEET_HERE`), les lieux de BibAtlas avec leurs horaires Google, la date de naissance demandée à l'inscription.
- **Aucune table, aucune fonction, aucun écran BibaMeet.**

## Choix de Claude (c1 à c9 validés par Mehdi le 2027-01-02 à 11:26, c3 modifié ; c10 à valider)

- **c1. La proposition** : un **lieu public de BibAtlas** (obligatoire), un **moment** (ce soir, demain ou une date dans les 14 jours), **une seule intention** (Amical, Pro ou Rencard), une pastille facultative **« Sans alcool »** (décochée par défaut : tout est possible, un café ou un thé compte), un **mot** de 140 caractères au plus. Un avertissement (pas un blocage) si le lieu est fermé au moment choisi, d'après les horaires Google.
- **c2. Les places** : **1 invité** pour un Rencard, **1 à 3** pour Amical et Pro. Une proposition complète n'est plus montrée.
- **c3. Qui voit quoi** : tout utilisateur connecté de **la zone** : **la distance est choisie par chacun, de 10 à 50 km** autour de son profil (décision de Mehdi, 11:26 ; départ à 30 km, comme les suggestions : proposition de Claude), **18 ans ou plus**, qui a **activé l'intention** de la proposition. Jamais les **Bibax confirmés de l'auteur** (ils lui écrivent directement), jamais une personne bloquée dans un sens ou dans l'autre. Jamais de distance affichée (règle du 2026-11-18).
- **c4. Le profil montré** : **photo, prénom, âge** (pas la date de naissance), ville si la personne la partage, **nombre de Bibax en commun**. **Pas de nom de famille, pas de réseaux, aucun contact** avant l'acceptation. **Photo de profil obligatoire** pour proposer ou répondre, afin qu'on voie une vraie personne.
- **c5. Répondre et accepter** : « Je suis partant » envoie une demande. L'auteur voit la liste des partants (photo, prénom, âge, Bibax en commun) et en **accepte** un (ou plusieurs s'il reste des places). Un refus ne prévient personne : la proposition disparaît simplement pour la personne non retenue.
- **c6. La conversation** : à l'acceptation, une **conversation BibaPing** s'ouvre entre l'auteur et la personne acceptée, **pour cette rencontre seulement**. Elle reste ouverte **24 h après l'heure du rendez-vous**, puis passe en lecture seule. Pour continuer à s'écrire, il faut **devenir Bibax** (même principe que le salon commun).
- **c7. Le jour J** : un bouton **« Je suis arrivé »** (un check du lieu), **« Annuler »** qui prévient l'autre, et en option **« Prévenir un Bibax de confiance »** (lieu, heure et prénom de l'autre envoyés à un de ses Bibax). Après : **« Tout s'est bien passé »** ou **« Signaler »**.
- **c8. Après la rencontre** : un petit « + » propose de s'ajouter en Bibax. **Aucune note, aucun avis sur les personnes** (risque de harcèlement et de représailles).
- **c9. Limites et règles** : **3 propositions actives** au plus par personne, **5 « Je suis partant » par jour**. À la **première ouverture**, un écran court rappelle les règles (lieu public, respect, signalement) ; il faut l'accepter une fois. Les propositions terminées sont supprimées 30 jours après (comme les événements privés).
- **c10. L'âge et la barrière des 18 ans** (proposition de Claude, à valider) : **(a)** à la première ouverture de BibaMeet, la personne **confirme sa date de naissance**, qui est alors **verrouillée** (plus modifiable depuis le Compte ; une correction passe par la Gestion) ; **(b)** le serveur calcule l'âge sur cette date, et BibaMeet reste fermé sous 18 ans ; **(c)** **l'âge est toujours montré dans BibaMeet**, même si la personne le masque ailleurs (réglages « Date de naissance » et « Âge » du profil), faute de quoi on ne peut pas juger un rencard ou un rendez-vous pro ; **(d)** limite assumée : c'est une déclaration, pas un contrôle d'identité, qui serait un chantier à part.

## Garde-fous (proposés par Claude, à ne pas assouplir sans décision)

- **18 ans et plus**, calculé sur la date de naissance.
- **Lieu public seulement**, jamais une adresse privée, jamais de position exacte ni de distance affichée.
- **Signaler et bloquer** partout (propositions, profils, conversations) ; **masquage automatique à 3 signalements** en attendant la décision d'un administrateur (règle du Pulse). Les signalements arrivent dans l'écran « Signalements » de la Gestion.
- **Aucun filtre par genre ou par orientation** au départ : avec l'intention « Rencard », un tel filtre révélerait l'orientation sexuelle, une donnée sensible au sens du RGPD. Bibamus ne stocke pas le genre pour BibaMeet.
- Rien n'encourage à boire : l'alcool n'est jamais un but, et « Sans alcool » est un choix normal, pas une exception.
- Apple exige, pour du contenu créé par les utilisateurs, un moyen de signaler, de bloquer, de filtrer et de joindre le support, et demandera sans doute une classe d'âge plus élevée (17+). Ce n'est pas un avis juridique : **à faire relire (RGPD, alcool, rencontres) avant d'ouvrir le bouton au public**.

## Données et serveur (à prévoir, rien n'est écrit)

Même méthode que BarLife et les événements privés : tables **fermées**, toute la logique et tous les contrôles **sur le serveur**, fonctions qui ne renvoient que les champs permis, script SQL tenu hors du dépôt public, testé sur un Postgres local.

- `meet_settings` : par personne, intentions activées, rayon (de 10 à 50 km), « apparaître dans BibaMeet », règles acceptées.
- `meet_proposals` : auteur, lieu, moment, intention, sans alcool, mot, places, état, dates.
- `meet_requests` : proposition, demandeur, état (en attente, acceptée, retirée).
- Fonctions : lister les propositions autour de moi, créer, annuler, répondre, accepter, retirer, prévenir un Bibax de confiance, signaler. Une purge nocturne pour les propositions terminées depuis 30 jours.
- Une conversation BibaPing d'un **nouveau type « rencontre »** (lecture seule 24 h après le rendez-vous).

## Écrans (sobres, selon les règles de Mehdi)

- **Page BibaMeet** : bandeau actuel, onglets en pastilles `PillTabs` (Amical, Pro, Rencard ; seulement ceux que la personne a activés), liste de cartes (photo, prénom et âge, lieu, moment, mot, pastille « Sans alcool »), un rond « + » pour proposer, une petite entrée « Mes propositions ».
- **Réglages** : Paramètres → Fonctionnalités → BibaMeet : intentions, distance (de 10 à 50 km), « apparaître dans BibaMeet ».
- **Petites icônes et peu de texte**, aucun exemple grisé dans les champs, pas de sous-titre grisé seul.

## Plateforme de gestion (à prévoir)

- Fonctionnalités → BibaMeet : activer ou couper **chaque intention** (par exemple « Rencard » seulement dans certains pays), seuils (propositions actives, demandes par jour, durée de conservation).
- Les propositions et les personnes signalées dans « Signalements », avec le masquage et la décision.
- L'état du bouton de l'accueil reste réglé dans Fonctionnalités → Affichage.

## À vérifier avant de coder

- **La date de naissance se modifie librement** (vérifié dans l'app le 2027-01-02 : Compte → Informations personnelles → Date de naissance, `FieldEditScreen`, aucune limite ; côté serveur, non vérifié). La barrière des 18 ans se contournerait donc : d'où c10.
- **BibaPing** : une conversation entre deux personnes qui ne sont pas Bibax, créée par le serveur pour une rencontre (aujourd'hui seul le salon commun le permet).
- Les **notifications Push** : nouveaux types (demande reçue, acceptée, rappel du rendez-vous, annulation).
- Une **photo de profil obligatoire** : comment la demander sans bloquer l'inscription.
- **Le monde** : le bouton n'a de sens qu'avec assez d'utilisateurs autour de soi. Il reste en « Soon » tant que la zone de lancement n'en compte pas assez ; les essais se font avec les comptes de test.

## Étapes proposées

1. Mehdi valide c1 à c9.
2. Script SQL (tables, fonctions, tests sur un Postgres local), **lancé seulement après son accord**.
3. Écrans de l'app, simulés et montrés en capture avant toute mise en ligne.
4. Écrans de la Gestion.
5. Le bouton reste « Soon » jusqu'à une relecture juridique et assez d'utilisateurs.
