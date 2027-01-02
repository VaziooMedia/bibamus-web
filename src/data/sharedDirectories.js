// ============================================================
// Accès aux 4 répertoires partagés (établissements, produits,
// brasseries & producteurs, marques) via Supabase.
//
// Contrairement à l'ancien système (un seul gros bloc JSON par
// répertoire, tout réécrit à chaque modification), chaque élément
// est maintenant sa propre ligne dans la base — donc plus besoin
// du filet de sécurité "sauvegarde + récupération automatique"
// qu'on avait mis en place côté Claude : Supabase gère déjà ça
// nativement, et une modification n'affecte plus jamais les autres
// lignes par accident.
// ============================================================

import { supabase } from "../supabaseClient.js";
import { COUNTRY_CODE_TO_LABEL, COUNTRY_LABEL_TO_CODE } from "../countryLabels.js";
import { searchTokens, searchRank, distanceMeters, displayedAbv } from "../utils.js";
import { DERIVATIVE_COMMON_LIST_KEYS, DERIVATIVE_LISTS_OR_FILTER, buildCombinedDerivativeList, cleanDerivativeKcal, cleanDerivativeVolumes, rememberDerivativeKcal, rememberDerivativeList, rememberDerivativeVolumes, rememberedDerivativeList } from "../beerDerivatives.js";
import { VENUE_TYPE_LIST_KEY, AMENITY_LIST_KEY, cleanListRows, cleanOrder, registerVenueTypeNames, venueTypeDisplayName } from "../venueLists.js";
import { PRODUCER_TYPE_LIST_KEY, PRODUCER_PROFILE_LIST_KEY } from "../producerLists.js";
import { BRAND_TYPE_LIST_KEY, BRAND_CLASSIFICATION_LIST_KEY } from "../brandLists.js";
import { SHOP_CATEGORY_LIST_KEY } from "../shopLists.js";
import { EVENT_CATEGORY_LIST_KEY } from "../eventLists.js";
import { OTHER_STYLE_LIST_KEYS } from "./otherStyleLabels.js";

// supabase-js masque le vrai message renvoyé par une Edge Function derrière un texte
// générique ("Edge Function returned a non-2xx status code") — cette fonction va lire le
// vrai contenu de la réponse pour afficher le message utile à la place.
async function extractFunctionError(error) {
  if (error?.context) {
    try {
      const body = await error.context.json();
      if (body?.error) return body.error;
    } catch {
      // le corps n'était pas du JSON exploitable — on retombe sur le message générique
    }
  }
  return error?.message || "Une erreur est survenue.";
}

// Comme extractFunctionError, mais pour les envois de photos : garde aussi l'information « plafond de photos atteint » (code « daily_limit » de
// la fonction moderate-and-upload-photo, 2026-11-26) pour que l'écran puisse l'afficher en notification (rose fluo) au lieu du texte habituel.
async function photoUploadFailure(error) {
  if (error?.context) {
    try {
      const body = await error.context.json();
      if (body?.error) return { error: body.error, limit: body.code === "daily_limit" };
    } catch {
      // le corps n'était pas du JSON exploitable — on retombe sur le message générique
    }
  }
  return { error: error?.message || "Une erreur est survenue." };
}

/* ---------------- AUTHENTIFICATION ---------------- */

// Vrais comptes (Supabase Auth) — remplace la génération locale du code Bibax. Le profil
// (avec le code Bibax) est désormais stocké côté serveur, lié au compte, récupérable en cas de
// changement d'appareil.

// Le pays sous une forme comparable : minuscules, sans accents, tout ce qui n'est pas une lettre ou un chiffre devient « _ » (« Pays-Bas » et « pays_bas » donnent la même clé ; « Côte d'Ivoire » : cote_d_ivoire).
export function countryKey(country) {
  return String(country || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// Feature flags — pilotés depuis la plateforme de gestion, sans déploiement de code. Renvoie
// un objet { flag_key: true/false } pour une lecture simple côté app. Si un pays est fourni,
// une éventuelle surcharge par pays l'emporte sur la valeur globale (héritage) — jamais
// mélangé aux permissions utilisateur (rôle, Business...), qui restent un système séparé.
export async function loadFeatureFlags(countryCode) {
  const { data: globalFlags, error } = await supabase.from("feature_flags").select("flag_key, enabled");
  if (error) {
    console.error("loadFeatureFlags:", error);
    return {};
  }
  const result = Object.fromEntries(globalFlags.map((f) => [f.flag_key, f.enabled]));

  if (countryCode) {
    // Le profil écrit le pays en toutes lettres (« Belgique », « Pays-Bas »), la Gestion enregistre ses exceptions avec le code (« belgique », « pays_bas ») : on compare les deux
    // sous la même forme (comme le serveur de BibaMeet). Si deux exceptions visent le même pays pour un drapeau, la plus stricte l'emporte (coupé).
    const wanted = countryKey(countryCode);
    const { data: overrides } = await supabase.from("feature_flag_overrides").select("flag_key, enabled, country_code");
    const matched = {};
    (overrides || []).forEach((o) => {
      if (!wanted || countryKey(o.country_code) !== wanted) return;
      matched[o.flag_key] = matched[o.flag_key] === undefined ? o.enabled : matched[o.flag_key] && o.enabled;
    });
    Object.assign(result, matched);
  }

  return result;
}

// Crash reporting — envoie une erreur technique pour consultation côté plateforme de gestion.
// N'échoue jamais bruyamment : un souci réseau ici ne doit pas empêcher le reste de l'app de
// continuer à fonctionner.
// Analytics — suivi simple d'usage (vues d'écran, actions clés), consultable côté plateforme
// de gestion. N'échoue jamais bruyamment : un souci ici ne doit pas gêner le reste de l'app.
export async function submitClaim(entityType, entityId, entityName, { companyName, claimantCountry, vatNumber, officers, justification }, claimantId, claimantBibroCode) {
  const { error } = await supabase.from("entity_claims").insert({
    id: `claim-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    entity_type: entityType,
    entity_id: entityId,
    entity_name: entityName,
    claimant_id: claimantId,
    claimant_bibro_code: claimantBibroCode,
    claimant_country: claimantCountry || null,
    company_name: companyName,
    vat_number: vatNumber || null,
    officers: officers || null,
    justification,
    status: "pending",
  });
  if (error) return { error: error.message };
  return { ok: true };
}

// EventPublisher — émission centralisée d'un événement métier (Chantier n°9). Le domaine émet
// l'événement sans jamais connaître ses futurs consommateurs (Stats, Pulse, Badges,
// Notifications) — ceux-ci s'y abonneront plus tard sans qu'aucune ligne de ce fichier n'ait
// besoin de changer. N'échoue jamais bruyamment, comme trackEvent et reportCrash.
// BibaPulse — types d'événements déjà câblés côté domaine (chantier "architecture des
// événements métier") qui doivent aussi produire une activité sociale. Un type absent de
// cette liste ne produit jamais de PulseEvent — c'est le comportement par défaut voulu.
const PULSE_EVENT_MAP = {
  DRINK_CHECKED: "product_discovered",
  VENUE_CHECKED: "venue_visit",
  PRODUCT_ADDED: "database_contribution",
};

// Émission centralisée d'un PulseEvent — jamais d'écriture directe en base depuis le client
// (voir la fonction serveur create-pulse-event), qui applique le dédoublonnage et la
// confidentialité par défaut.
export async function createPulseEvent(eventType, objectType, objectId, options = {}) {
  try {
    // Aucune gestion manuelle de la session ici — la librairie Supabase gère déjà le
    // rafraîchissement toute seule en interne. Un rafraîchissement forcé ajouté ici en
    // parallèle risquait justement d'entrer en conflit avec ce mécanisme automatique, ce qui
    // pousse Supabase à invalider toute la session par mesure de sécurité (double utilisation
    // détectée d'un même jeton de rafraîchissement).
    const { error } = await supabase.functions.invoke("create-pulse-event", {
      body: {
        eventType,
        objectType,
        objectId,
        sourceType: objectType,
        sourceId: objectId,
        venueId: options.venueId || null,
        roomSalonCode: options.roomSalonCode || null,
        // Lancement d'un BibaRoom (room_launched, version 11) : le code du salon sert seulement au serveur à vérifier que l'appelant en est
        // l'organisateur et à lire le nom, le mode et le lieu ; il n'est jamais enregistré dans la carte.
        salonCode: options.salonCode || null,
        visibility: options.visibility || null,
        // Contenu vérifié côté serveur : { comment, photoUrl, rating, taggedIds }.
        content: options.content || null,
      },
    });
    if (error) {
      // FunctionsHttpError cache le vrai message de la fonction dans error.context (la
      // réponse HTTP elle-même) — sans ça, la console n'affiche qu'un message générique.
      let detail = error.message;
      if (error.context?.json) {
        try {
          const body = await error.context.json();
          detail = body?.error || JSON.stringify(body);
        } catch (_) {
          try {
            detail = await error.context.text();
          } catch (_) {}
        }
      }
      console.error("createPulseEvent:", detail);
      return { error: detail };
    }
    return { ok: true };
  } catch (e) {
    console.error("createPulseEvent:", e);
    return { error: String(e?.message || e) };
  }
}

// Supprime SA publication libre (fonction Edge delete-pulse-post) : la carte, ses réactions, ses commentaires et sa
// photo. Une carte déjà supprimée compte comme un succès. Renvoie { ok: true } ou { error }.
export async function deleteMyPulsePost(eventId) {
  try {
    const { error } = await supabase.functions.invoke("delete-pulse-post", { body: { eventId } });
    if (error) {
      // Même lecture du vrai message que pour createPulseEvent (le message générique cache la réponse de la fonction).
      let detail = error.message;
      if (error.context?.json) {
        try {
          const body = await error.context.json();
          detail = body?.error || JSON.stringify(body);
        } catch (_) {
          try {
            detail = await error.context.text();
          } catch (_) {}
        }
      }
      console.error("deleteMyPulsePost:", detail);
      return { error: detail };
    }
    return { ok: true };
  } catch (e) {
    console.error("deleteMyPulsePost:", e);
    return { error: String(e?.message || e) };
  }
}

// Appel de la fonction Edge delete-pulse-check (suppression de SON check). Renvoie { data } ou { error } ; même
// lecture du vrai message d'erreur que pour deleteMyPulsePost.
async function invokeDeletePulseCheck(body, label) {
  try {
    const { data, error } = await supabase.functions.invoke("delete-pulse-check", { body });
    if (error) {
      let detail = error.message;
      if (error.context?.json) {
        try {
          const errBody = await error.context.json();
          detail = errBody?.error || JSON.stringify(errBody);
        } catch (_) {
          try {
            detail = await error.context.text();
          } catch (_) {}
        }
      }
      console.error(`${label}:`, detail);
      return { error: detail };
    }
    if (!data || data.ok !== true) {
      console.error(`${label}: réponse inattendue`, data);
      return { error: "Réponse inattendue du serveur." };
    }
    return { data };
  } catch (e) {
    console.error(`${label}:`, e);
    return { error: String(e?.message || e) };
  }
}

// Avant de supprimer SON check : la carte existe-t-elle encore (exists) et une consommation de ses statistiques
// correspond-elle à cette carte (statsMatch) ? Ne modifie rien. Renvoie { exists, statsMatch } ou { error }.
export async function previewMyPulseCheckDeletion(eventId) {
  const result = await invokeDeletePulseCheck({ eventId, mode: "preview" }, "previewMyPulseCheckDeletion");
  if (result.error) return { error: result.error };
  return { exists: result.data.exists === true, statsMatch: result.data.statsMatch === true };
}

// Supprime SON check de Pulse (la carte, ses réactions, ses commentaires, sa photo) et, avec alsoStats, la
// consommation correspondante de ses statistiques. Une carte déjà supprimée compte comme un succès.
// Renvoie { ok: true, statsRemoved } ou { error }.
export async function deleteMyPulseCheck(eventId, { alsoStats = false } = {}) {
  const result = await invokeDeletePulseCheck({ eventId, alsoStats: alsoStats === true }, "deleteMyPulseCheck");
  if (result.error) return { error: result.error };
  return { ok: true, statsRemoved: result.data.statsRemoved === true };
}

export async function emitEvent(type, { actorBibroCode, entityType, entityId, payload, version = 1, skipPulse = false } = {}) {
  try {
    await supabase.from("analytics_events").insert({
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      event_type: type,
      bibro_code: actorBibroCode || null,
      entity_type: entityType || null,
      entity_id: entityId || null,
      version,
      metadata: payload || null,
    });
  } catch (e) {
    console.error("emitEvent:", e);
  }

  if (skipPulse) return;

  const pulseType = PULSE_EVENT_MAP[type];
  if (pulseType && entityType && entityId) {
    createPulseEvent(pulseType, entityType, entityId, { roomSalonCode: payload?.salonCode });
  }
}

export async function trackEvent(eventType, screen, bibroCode, metadata) {
  try {
    await supabase.from("analytics_events").insert({
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      event_type: eventType,
      screen: screen || null,
      bibro_code: bibroCode || null,
      metadata: metadata || null,
    });
  } catch (e) {
    console.error("trackEvent:", e);
  }
}

export async function reportCrash({ message, stack, source, screen, bibroCode }) {
  try {
    await supabase.from("crash_reports").insert({
      id: `crash-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      message: message || null,
      stack: stack || null,
      source: source || null,
      screen: screen || null,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      bibro_code: bibroCode || null,
    });
  } catch (e) {
    console.error("reportCrash:", e);
  }
}

// Supabase Auth refuse un mot de passe trouvé dans une liste de mots de passe volés (réglage
// « Prevent use of leaked passwords ») avec l'erreur « weak_password » et la raison « pwned » ;
// son texte est en anglais, on le remplace donc ici. Toute autre erreur garde le texte de Supabase.
function authPasswordErrorText(error) {
  if (error.code === "weak_password") {
    const reasons = Array.isArray(error.reasons) ? error.reasons : [];
    if (reasons.length === 0 || reasons.includes("pwned")) {
      return "Ce mot de passe est apparu dans des fuites de données : choisis-en un autre.";
    }
  }
  if (error.code === "same_password") return "Choisis un mot de passe différent de l'actuel.";
  return error.message;
}

export async function signUp(email, password, { firstName, lastName, nickname, birthDate, country }) {
  // Les informations passent en métadonnées Supabase Auth — c'est le déclencheur côté base de
  // données (handle_new_user) qui crée ensuite la ligne de profil, jamais ce code client
  // directement (une session active n'existe pas encore tant que l'email n'est pas confirmé).
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: firstName,
        last_name: lastName,
        nickname: nickname || null,
        birth_date: birthDate,
        country,
      },
    },
  });
  if (error) return { error: authPasswordErrorText(error) };
  // Supabase renvoie un succès apparent même si l'email existe déjà (pour ne pas révéler quels
  // emails sont enregistrés) — mais le tableau "identities" reste vide dans ce cas précis,
  // contrairement à une vraie nouvelle inscription. C'est le seul signal fiable pour distinguer
  // les deux cas côté client.
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return { error: "Un compte existe déjà avec cet email.\nConnecte-toi plutôt, ou réinitialise ton mot de passe." };
  }
  return { user: data.user, session: data.session };
}

// Seuil d'âge minimum pour un pays donné — piloté depuis la plateforme de gestion, plus besoin
// de déploiement de code pour ajuster un seuil ou ajouter un pays.
// Détecte le pays où se trouve physiquement l'appareil — utilisé pour l'avertissement d'âge
// légal en voyage (pas la même chose que le pays de résidence déclaré au profil). Nécessite
// que l'utilisateur ait autorisé la localisation (réglage "Localisation" des Permissions).
export async function detectCurrentCountryCode() {
  if (!navigator.geolocation) return null;
  const position = await new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      () => resolve(null),
      { timeout: 8000, maximumAge: 3600000 }
    );
  });
  if (!position) return null;
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${position.coords.latitude}&longitude=${position.coords.longitude}&localityLanguage=fr`
    );
    const data = await res.json();
    return data?.countryCode ? data.countryCode.toLowerCase() : null;
  } catch {
    return null;
  }
}

// Envoie un message "Nous écrire" ou "Signaler un problème" — stocké, consultable plus tard
// côté plateforme de gestion.
// Recherche de Bibax par nom — pour la barre de recherche depuis Home. Ne renvoie que le nom
// d'affichage déjà choisi par chacun, jamais un champ qu'il aurait masqué.
export async function searchBibax(query) {
  if (!query || query.trim().length < 2) return [];
  const { data, error } = await supabase.rpc("search_bibax", { p_query: query.trim() });
  if (error) {
    console.error("searchBibax:", error);
    return [];
  }
  return data.map((row) => ({
    id: row.id,
    displayName: row.display_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url,
    bibroCode: row.bibro_code,
    city: row.city,
    country: prettifyCountry(row.country),
    mutualBibaxCount: row.mutual_bibax_count || 0,
  }));
}

// Pour le picker de tag "Taguer un Bibax" (Stories et BibaPulse) — même recherche que searchBibax, enrichie
// de « cette personne peut-elle être taguée ? » (champ allowStoryTags, gardé sous ce nom pour ne pas
// répercuter un renommage sur tous les appelants : false = restreinte SUR LA SURFACE DEMANDÉE, ou un
// blocage existe). surface : "pulse" (défaut, BibaPulse) ou "story" (Stories) — les deux ont leur
// propre réglage (voir get_taggable_bibax). Passe par cette fonction et NON par une lecture directe
// de la table profiles : sa sécurité ne laisse lire que son propre profil, la lecture directe
// revenait donc vide, sans erreur, et tout le monde paraissait taggable.
export async function searchBibaxForTagging(query, surface = "pulse") {
  const [results, myBibax] = await Promise.all([searchBibax(query), loadMyBibax()]);
  // Un vrai tag Bibax ne concerne que les vrais amis déjà confirmés — pas n'importe quel
  // utilisateur de l'app (searchBibax est une vraie recherche globale, réutilisée ailleurs pour
  // trouver de vraies nouvelles personnes à ajouter, pas pour les taguer).
  const myBibaxIds = new Set(myBibax.map((b) => b.userId));
  const friendResults = results.filter((r) => myBibaxIds.has(r.id));
  if (friendResults.length === 0) return friendResults;
  // `firstName` : le PRÉNOM du Bibax, tel que la liste de Mes Bibax le donne (`get_my_bibax`). `search_bibax` ne rend qu'un `display_name` (le surnom quand il y en a un), qui reste dans `name`
  // pour les Stories ; le sélecteur de BibaPulse affiche « prénom + nom » (Mehdi, 2026-11-19) et lit donc `firstName`, avec `name` en repli si le prénom manque.
  const firstNameById = new Map(myBibax.map((b) => [b.userId, b.name || null]));
  const withFirstName = (r) => ({ ...r, firstName: firstNameById.get(r.id) || null });
  const { data, error } = await supabase.rpc("get_taggable_bibax", { p_ids: friendResults.map((r) => r.id), p_surface: surface });
  if (error) {
    console.error("searchBibaxForTagging:", error);
    // Par prudence, sans information on laisse choisir : le serveur écarte de toute façon, sans bruit,
    // les personnes qui ne peuvent pas être taguées.
    return friendResults.map((r) => ({ ...withFirstName(r), name: r.displayName, allowStoryTags: true }));
  }
  const canTagById = new Map((data || []).map((r) => [r.id, r.can_tag]));
  return friendResults.map((r) => ({ ...withFirstName(r), name: r.displayName, allowStoryTags: canTagById.get(r.id) !== false }));
}

// Fil de notifications — chargement, marquer comme lu(es), compteur non-lus.
export async function loadMyNotifications(limit = 30) {
  const { data, error } = await supabase.from("notifications_feed").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) {
    console.error("loadMyNotifications:", error);
    return [];
  }
  const actorIds = [...new Set(data.map((n) => n.actor_id).filter(Boolean))];
  let actorsById = {};
  if (actorIds.length > 0) {
    const { data: actors, error: actorsError } = await supabase.rpc("get_profiles_basic", { p_ids: actorIds });
    if (actorsError) console.error("loadMyNotifications (actors):", actorsError);
    actorsById = Object.fromEntries((actors || []).map((a) => [a.id, a]));
  }
  return data.map((n) => {
    const actor = actorsById[n.actor_id];
    return {
      id: n.id,
      type: n.type,
      entityType: n.entity_type,
      entityId: n.entity_id,
      read: n.read,
      status: n.status,
      createdAt: n.created_at,
      previewText: n.preview_text,
      postPreview: n.post_preview,
      actorId: n.actor_id,
      actorName: actor?.display_name || null,
      actorLastName: actor?.last_name || null,
      actorAvatarUrl: actor?.avatar_url || null,
    };
  });
}

export async function countMyUnreadNotifications() {
  const { count, error } = await supabase.from("notifications_feed").select("id", { count: "exact", head: true }).eq("read", false);
  if (error) {
    console.error("countMyUnreadNotifications:", error);
    return 0;
  }
  return count || 0;
}

export async function markNotificationsRead(ids) {
  const { error } = await supabase.from("notifications_feed").update({ read: true }).in("id", ids);
  if (error) console.error("markNotificationsRead:", error);
}

export async function markAllNotificationsRead() {
  const { error } = await supabase.from("notifications_feed").update({ read: true }).eq("read", false);
  if (error) console.error("markAllNotificationsRead:", error);
}

// Invitation à rejoindre un salon — contrairement aux autres types (bibax_request, pulse_bix...)
// qui sont créés côté serveur, celui-ci n'a pas encore de déclencheur en base, donc on l'insère
// directement depuis le client au moment où l'hôte choisit un vrai Bibax dans "Participants".
export async function createSalonInviteNotification(recipientUserId, salonCode, salonName) {
  const { error } = await supabase.rpc("send_salon_invite", {
    p_recipient_user_id: recipientUserId,
    p_salon_code: salonCode,
    p_salon_name: salonName || null,
  });
  if (error) {
    console.error("createSalonInviteNotification:", error);
    return false;
  }
  return true;
}

// Persiste la réponse à une invitation de salon — sans ça, "Acceptée"/"Déclinée" ne vivrait
// qu'en mémoire du composant et les boutons Rejoindre/Décliner réapparaîtraient à chaque
// réouverture du fil de notifications.
// Persiste la réponse à une notification actionable (invitation de salon, demande Bibax...) —
// respond_salon_invite ne fait rien de propre aux salons malgré son nom historique : elle
// marque juste le statut d'une notification qui m'appartient, réutilisable pour tous les types.
export async function respondNotification(notificationId, accept) {
  const { error } = await supabase.rpc("respond_salon_invite", {
    p_notification_id: notificationId,
    p_accept: accept,
  });
  if (error) {
    console.error("respondNotification:", error);
    return false;
  }
  return true;
}

// Envoi générique — utilisée par exemple pour prévenir l'auteur d'une invitation de salon
// qu'elle a été acceptée, mais réutilisable pour n'importe quel autre "notifier X de Y" futur.
export async function sendNotification(recipientUserId, type, entityType, entityId, previewText) {
  const { error } = await supabase.rpc("send_notification", {
    p_recipient_user_id: recipientUserId,
    p_type: type,
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_preview_text: previewText || null,
  });
  if (error) {
    console.error("sendNotification:", error);
    return false;
  }
  return true;
}

// Abonnement temps réel — appelé une fois avec l'id de l'utilisateur, prévient
// immédiatement (sans attendre un cycle de vérification) dès qu'une nouvelle notification lui
// est destinée. Retourne une fonction à appeler pour se désabonner proprement.
export function subscribeToMyNotifications(userId, onNewNotification) {
  const channel = supabase
    .channel(`notifications-${userId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications_feed", filter: `recipient_id=eq.${userId}` }, (payload) => {
      onNewNotification(payload.new);
    })
    .subscribe();
  return () => supabase.removeChannel(channel);
}

// BibaSolo — historique continu, sans notion de session. addSoloCheckin enregistre une
// consommation ; loadMySoloCheckins charge l'historique (aujourd'hui par défaut).
export async function addSoloCheckin(userId, drinkId, price, venueId, volumeCl, currency = "euro", servingMode = "", asShot = false, offeredPrice = 0, variantCode = null) {
  // Un prix de 0 (verre offert, « Free ») est gardé tel quel ; seul un prix absent ou illisible devient NULL.
  const row = { user_id: userId, drink_id: drinkId, price: Number.isFinite(price) ? price : null, venue_id: venueId || null, volume_cl: volumeCl || null };
  // « euro » est la valeur par défaut de la colonne : seuls les jetons s'envoient explicitement.
  if (currency === "jeton") row.currency = "jeton";
  // Type de service (bouteille, canette, fut, verre) : omis quand il n'est pas défini.
  if (servingMode) row.serving_mode = servingMode;
  // Spiritueux pris en shot : `as_shot` vaut false par défaut dans la base, seul un shot s'envoie explicitement.
  if (asShot) row.as_shot = true;
  // Montant payé pour offrir un verre à d'autres pendant ce verre, dans la monnaie du verre (euros ou jetons, selon `currency`) :
  // `offered_price` est vide par défaut dans la base, seul un montant supérieur à 0 s'envoie explicitement.
  if (Number.isFinite(offeredPrice) && offeredPrice > 0) row.offered_price = offeredPrice;
  // Dérivé d'une bière (Mazout, Tango…) : le verre reste le produit de base pour les statistiques ; `variant_code` est vide par défaut dans la base,
  // seul un dérivé choisi s'envoie (jamais une chaîne vide). Voir beerDerivatives.js.
  if (typeof variantCode === "string" && variantCode.trim() !== "") row.variant_code = variantCode.trim();
  const { error } = await supabase.from("solo_checkins").insert(row);
  if (error) return { error: error.message };
  return { ok: true };
}

function soloRowToCheckin(row) {
  return {
    id: row.id,
    drinkId: row.drink_id,
    venueId: row.venue_id,
    price: row.price,
    currency: row.currency === "jeton" ? "jeton" : "euro",
    volumeCl: row.volume_cl,
    servingMode: row.serving_mode || "",
    shot: row.as_shot === true,
    offeredPrice: Number(row.offered_price) || 0, // montant payé pour offrir un verre, dans la monnaie du verre (0 = aucun)
    variantCode: row.variant_code || null, // dérivé de la bière (Mazout, Tango…), null = la bière telle quelle : ne change que les kcal
    createdAt: row.created_at,
  };
}

export async function loadMySoloCheckins(sinceIso, excludeArchived = false, untilIso = null) {
  let query = supabase.from("solo_checkins").select("*").order("created_at", { ascending: false });
  if (sinceIso) query = query.gte("created_at", sinceIso);
  if (untilIso) query = query.lt("created_at", untilIso); // borne haute exclue : sert à isoler la période précédente
  if (excludeArchived) query = query.is("archived_at", null);
  const { data, error } = await query;
  if (error) {
    console.error("loadMySoloCheckins:", error);
    return [];
  }
  return data.map(soloRowToCheckin);
}

// Écran « Historique » de BibaSolo : tous les verres, archivés compris, du plus récent au plus ancien, par pages
// (`offset` = nombre de verres déjà chargés). Renvoie `null` en cas d'erreur, pour ne pas confondre avec une page vide.
export async function loadMySoloHistory(offset = 0, limit = 40) {
  const { data, error } = await supabase.from("solo_checkins").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + limit - 1);
  if (error) {
    console.error("loadMySoloHistory:", error);
    return null;
  }
  return data.map(soloRowToCheckin);
}

// « Mon Historique » (Mon Profil) — toute l'activité de consommation de la personne connectée dans UNE liste, du plus récent au plus ancien :
// verres BibaSolo (`solo`), DrinkChecks (`drink`) et PlaceChecks (`venue`). Le client ne lit jamais `drink_checkins` ni `venue_checkins`
// directement : tout passe par la fonction `get_my_history` (voir docs/DATABASE.md). Les soirées BibaRoom, elles, viennent de la liste `events`
// déjà en mémoire dans l'app (voir MyHistoryScreen). Pagination par décalage (`offset` = lignes déjà reçues), page de `limit` lignes (100 au plus).
// Rend `null` en cas d'erreur (y compris tant que la fonction n'existe pas encore dans la base) : l'écran affiche alors « Réessayer ».
// Chaque élément : { kind: 'solo' | 'drink' | 'venue', id, createdAt, ... } — `solo` porte en plus `checkin` (même forme que loadMySoloHistory).
export async function loadMyHistory(offset = 0, limit = 40) {
  const { data, error } = await supabase.rpc("get_my_history", { p_offset: offset, p_limit: limit });
  if (error) {
    console.error("loadMyHistory:", error);
    return null;
  }
  const items = [];
  for (const r of data || []) {
    const row = r.row_data || {};
    if (r.kind === "solo") items.push({ kind: "solo", id: `solo-${row.id}`, createdAt: r.created_at, checkin: soloRowToCheckin(row) });
    else if (r.kind === "drink") items.push({ kind: "drink", id: `drink-${row.id}`, createdAt: r.created_at, drinkId: row.drink_id, venueId: row.venue_id || null, volumeCl: row.volume_cl });
    else if (r.kind === "venue") items.push({ kind: "venue", id: `venue-${row.id}`, createdAt: r.created_at, venueId: row.venue_id });
  }
  // `rawCount` : lignes reçues du serveur (une ligne inconnue ignorée ne doit pas faire croire à la dernière page).
  return { items, rawCount: (data || []).length };
}

// « Mon Historique » — les JOURS où la personne a de l'activité (pour le calendrier « Aller à un jour »), du plus récent au plus ancien :
// [{ day: 'AAAA-MM-JJ', n }] où `n` = nombre de lignes de `get_my_history` ce jour-là (sert à savoir combien de lignes charger pour atteindre un jour).
// Le jour suit la règle de l'Historique (période 6 h → 6 h), calculée avec le fuseau du téléphone. Les soirées BibaRoom n'y sont pas (l'écran les ajoute lui-même).
// Rend `null` en cas d'erreur (y compris tant que la fonction `get_my_history_days` n'existe pas encore dans la base) : le calendrier affiche alors « Réessayer ».
export async function loadMyHistoryDays() {
  let tz = "Europe/Brussels";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz;
  } catch {
    /* on garde Bruxelles */
  }
  const { data, error } = await supabase.rpc("get_my_history_days", { p_tz: tz });
  if (error) {
    console.error("loadMyHistoryDays:", error);
    return null;
  }
  return (data || []).map((r) => ({ day: String(r.day).slice(0, 10), n: Number(r.n) || 0 }));
}

// "Archiver" — la liste du jour disparaît de BibaSolo (et ses 3 compteurs repartent à zéro),
// mais la vraie consommation reste comptée dans Mes Statistiques (contrairement à la croix de
// suppression individuelle, qui reste un vrai DELETE définitif).
export async function archiveSoloCheckins(ids) {
  if (!ids || ids.length === 0) return { ok: true };
  const { error } = await supabase.from("solo_checkins").update({ archived_at: new Date().toISOString() }).in("id", ids);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function deleteSoloCheckin(id) {
  const { error } = await supabase.from("solo_checkins").delete().eq("id", id);
  if (error) console.error("deleteSoloCheckin:", error);
}

// BibaSolo « Jetons » — le solde de jetons de la personne. `solo_jeton_movements` ne garde que les mouvements qui ne passent
// pas par un verre : `achat` (X jetons contre X €), `ajout` (« + » : jeton trouvé ou offert) et `retrait` (« − » : jeton donné,
// ou verre offert à quelqu'un). Les jetons dépensés viennent des verres payés en jetons (`solo_checkins.currency = 'jeton'`) :
// solde = achats + ajouts − retraits − jetons dépensés depuis le premier mouvement.
function jetonRowToMovement(row) {
  return {
    id: row.id,
    kind: row.kind,
    jetons: Number(row.jetons),
    amountEur: row.amount_eur == null ? null : Number(row.amount_eur),
    createdAt: row.created_at,
    archived: row.archived_at != null,
  };
}

// Tous les mouvements, archivés compris, du plus ancien au plus récent. `null` en cas d'erreur (pour ne pas confondre avec « aucun »).
export async function loadMyJetonMovements() {
  const { data, error } = await supabase.from("solo_jeton_movements").select("*").order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) {
    console.error("loadMyJetonMovements:", error);
    return null;
  }
  return data.map(jetonRowToMovement);
}

// `amountEur` : les euros payés, pour un achat seulement (NULL pour « + » et « − », qui ne touchent pas au Dépensé).
export async function addJetonMovement(userId, kind, jetons, amountEur = null) {
  const row = { user_id: userId, kind, jetons, amount_eur: kind === "achat" && Number.isFinite(amountEur) ? amountEur : null };
  const { error } = await supabase.from("solo_jeton_movements").insert(row);
  if (error) return { error: error.message };
  return { ok: true };
}

// « Archiver » de BibaSolo : les achats déjà affichés ne comptent plus dans le « Dépensé » du jour, mais restent dans le solde.
export async function archiveMyJetonMovements(sinceIso) {
  const { error } = await supabase.from("solo_jeton_movements").update({ archived_at: new Date().toISOString() }).is("archived_at", null).gte("created_at", sinceIso);
  if (error) return { error: error.message };
  return { ok: true };
}

// Somme des jetons des verres payés en jetons depuis `sinceIso` (prix du verre + jetons offerts), verres archivés compris (l'archivage ne rend pas les jetons).
// `null` en cas d'erreur. Lue par pages de 1000 (limite de lignes par requête).
export async function loadMyJetonSpentSince(sinceIso) {
  const PAGE = 1000;
  let total = 0;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("solo_checkins").select("price, offered_price").eq("currency", "jeton").gte("created_at", sinceIso).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, from + PAGE - 1);
    if (error) {
      console.error("loadMyJetonSpentSince:", error);
      return null;
    }
    total += data.reduce((acc, r) => acc + (Number(r.price) || 0) + (Number(r.offered_price) || 0), 0);
    if (data.length < PAGE) return total;
  }
}

export async function submitSupportMessage(userId, type, message, contactEmail) {
  const { error } = await supabase.from("support_messages").insert({ user_id: userId, type, message, contact_email: contactEmail || null });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function getMinimumAge(countryCode) {
  const { data, error } = await supabase.from("market_config").select("config_value").eq("country_code", countryCode).eq("config_key", "minimum_age").maybeSingle();
  if (error || !data) return 18;
  return data.config_value;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  return { user: data.user, session: data.session };
}

export async function deleteMyAccount(confirmPassword) {
  const { data, error } = await supabase.functions.invoke("delete-my-account", { body: { confirmPassword } });
  if (error) return { error: await extractFunctionError(error) };
  if (data?.error) return { error: data.error };
  return { ok: true };
}

export async function searchBibaxByName(query) {
  const { data, error } = await supabase.rpc("search_bibax_by_name", { p_query: query });
  if (error) {
    console.error("searchBibaxByName:", error);
    return [];
  }
  return data.map((row) => ({
    bibroCode: row.bibro_code,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    firstName: row.first_name,
    lastName: row.last_name,
    nickname: row.nickname,
    city: row.city,
    country: prettifyCountry(row.country),
  }));
}

// Les codes pays sont stockés en minuscules avec underscores (ex. "pays_bas") — cette fonction
// les convertit en libellé lisible ("Pays-Bas") pour l'affichage et pour la correspondance avec
// COUNTRY_FLAGS. Utilisée partout où un pays de profil est renvoyé au client.
function prettifyCountry(raw) {
  return raw ? raw.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("-") : null;
}

export async function claimWaterAlertRoundReminder(salonCode, roundCount) {
  const { data, error } = await supabase.rpc("claim_water_alert_round_reminder", { p_salon_code: salonCode, p_round_count: roundCount });
  if (error) {
    console.error("claimWaterAlertRoundReminder:", error);
    return false;
  }
  return data === true;
}

export async function sendWaterAlertPush(bibroCodes) {
  const { error } = await supabase.functions.invoke("send-push-notification", {
    body: { bibro_codes: bibroCodes, title: "WaterAlert", body: "Pense à boire un verre d'eau !" },
  });
  if (error) console.error("sendWaterAlertPush:", error);
}

export async function sendPushNotification(bibroCodes, title, body) {
  const { error } = await supabase.functions.invoke("send-push-notification", {
    body: { bibro_codes: bibroCodes, title, body },
  });
  if (error) console.error("sendPushNotification:", error);
}

export async function upsertPushSubscription(fcmToken, platform = "web") {
  const { error } = await supabase.rpc("upsert_push_subscription", { p_fcm_token: fcmToken, p_platform: platform });
  if (error) {
    console.error("upsertPushSubscription:", error);
    return false;
  }
  return true;
}

// Source de vérité pour le toggle "Notifications push" : plutôt qu'un simple booléen sur le
// profil (jamais vraiment persisté nulle part côté serveur, d'où le toggle qui semblait se
// désactiver tout seul), on vérifie directement si une vraie souscription push existe déjà —
// RLS filtre automatiquement sur l'utilisateur connecté.
export async function hasActivePushSubscription() {
  const { data, error } = await supabase.from("push_subscriptions").select("id").limit(1).maybeSingle();
  if (error) {
    console.error("hasActivePushSubscription:", error);
    return false;
  }
  return !!data;
}

export async function deleteMyPushSubscriptions() {
  const { error } = await supabase.from("push_subscriptions").delete().not("id", "is", null);
  if (error) {
    console.error("deleteMyPushSubscriptions:", error);
    return false;
  }
  return true;
}

// --- Appréciation d'un lieu (système 5 paliers positifs, pas d'étoiles) ---

export async function submitVenueRating(venueId, ratingValue) {
  const { error } = await supabase.rpc("submit_venue_rating", { p_venue_id: venueId, p_rating_value: ratingValue });
  if (error) {
    console.error("submitVenueRating:", error);
    return { error: error.message };
  }
  return { ok: true };
}

export async function removeVenueRating(venueId) {
  const { error } = await supabase.rpc("remove_venue_rating", { p_venue_id: venueId });
  if (error) {
    console.error("removeVenueRating:", error);
    return { error: error.message };
  }
  return { ok: true };
}

export async function loadMyVenueRating(venueId) {
  const { data, error } = await supabase.rpc("get_my_venue_rating", { p_venue_id: venueId });
  if (error) {
    console.error("loadMyVenueRating:", error);
    return null;
  }
  return data?.[0]?.rating_value ?? null;
}

export async function loadVenueRatingSummary(venueId) {
  const { data, error } = await supabase.rpc("get_venue_rating_summary", { p_venue_id: venueId });
  if (error) {
    console.error("loadVenueRatingSummary:", error);
    return null;
  }
  return data?.[0] || null;
}

// Persiste le check-in en base (contrairement au marquage local existant) — c'est ce qui
// permet ensuite à submit_venue_rating de vérifier qu'un avis n'est laissé qu'après un vrai
// passage sur le lieu.
export async function recordVenueCheckIn(venueId) {
  const { error } = await supabase.rpc("check_in_venue", { p_venue_id: venueId });
  if (error) {
    console.error("recordVenueCheckIn:", error);
    return { error: error.message };
  }
  return { ok: true };
}

// À partir du 2e check-in sur un lieu, la publication BibaPulse n'est plus automatique —
// l'utilisateur la confirme (case cochée par défaut) dans le popup de check-in. Cette fonction
// publie l'activité correspondante seulement à ce moment-là, séparément de emitEvent (dont le
// insert analytics_events, lui, a déjà eu lieu au moment du check-in).
// `content` peut aussi porter, pour un PlaceCheck, le produit bu sur place (`drinkId`) et l'avis de l'auteur sur le lieu (`venueRating`, de 1 à 5) :
// la fonction Edge create-pulse-event (version 8) les vérifie et les enregistre dans la carte (metadata.drink_id / metadata.venue_rating) ;
// `content.discovery` (vrai, version 10) déclare la visite « Découverte » (metadata.discovery) : la carte reste un venue_visit.
export async function publishVenueCheckInToPulse(venueId, { visibility = null, content = null } = {}) {
  return createPulseEvent("venue_visit", "venue", venueId, { visibility, content });
}

// Même principe que recordVenueCheckIn/publishVenueCheckInToPulse, mais pour un produit —
// répétable, et venueId optionnel (un check n'est pas forcément associé à un lieu).
export async function recordDrinkCheckIn(drinkId, venueId = null, volumeCl = null) {
  const { error } = await supabase.rpc("check_in_drink", { p_drink_id: drinkId, p_venue_id: venueId, p_volume_cl: volumeCl });
  if (error) {
    console.error("recordDrinkCheckIn:", error);
    return { error: error.message };
  }
  return { ok: true };
}

export async function loadMyDrinkCheckinCount(drinkId) {
  const { data, error } = await supabase.rpc("get_my_drink_checkin_count", { p_drink_id: drinkId });
  if (error) {
    console.error("loadMyDrinkCheckinCount:", error);
    return 0;
  }
  return data || 0;
}

// Une seule publication par check : "Découverte" (product_discovered) la première fois que la
// personne checke ce produit, "Check" (drink_checked) les fois suivantes. Renvoie { ok } ou { error }.
export async function publishDrinkCheckInToPulse(drinkId, venueId = null, { isDiscovery = false, visibility = null, content = null } = {}) {
  return createPulseEvent(isDiscovery ? "product_discovered" : "drink_checked", "drink", drinkId, { venueId, visibility, content });
}

// Carte « Lancement d'un BibaRoom » (room_launched, fonction Edge create-pulse-event version 11) : publiée une seule fois, à la création du
// salon, visible par les relations de l'organisateur seulement. Le client n'envoie que le code du salon : le serveur vérifie que l'appelant
// en est l'organisateur, relit le nom, le mode et le lieu dans le salon et n'enregistre jamais le code. Renvoie { ok } ou { error }.
export async function publishRoomLaunchToPulse(salonCode) {
  return createPulseEvent("room_launched", null, null, { visibility: "relations", salonCode });
}

// Carte « Arrivée dans un BibaRoom » (room_joined, fonction Edge create-pulse-event version 12) : publiée une seule fois par personne et par salon,
// juste après l'arrivée dans le salon, visible par les relations de la personne seulement. Même principe que le lancement : le client n'envoie que
// le code du salon ; le serveur vérifie que l'appelant figure bien parmi les participants (sans en être l'organisateur) et vient d'arriver, relit le
// nom et le lieu dans le salon, et n'enregistre jamais le code. Renvoie { ok } ou { error }.
export async function publishRoomJoinToPulse(salonCode) {
  return createPulseEvent("room_joined", null, null, { visibility: "relations", salonCode });
}

// Publication libre sur BibaPulse : un texte et/ou une photo, avec jusqu'à 5 tags de fiche (produits,
// marques, producteurs, lieux). Elle n'a pas d'objet propre : tout est dans `content`
// ({ comment, photoUrl, tags: [{ type, id }] }), vérifié par le serveur (create-pulse-event).
// Renvoie { ok } ou { error }.
export async function publishPostToPulse({ visibility = null, content = null } = {}) {
  return createPulseEvent("post", null, null, { visibility, content });
}

// Partage d'une publication en Story : une Story n'accepte qu'UNE fiche de chaque sorte (un produit, une marque,
// un producteur, un lieu) et un seul Bibax. On reprend la première fiche de chaque sorte, dans l'ordre choisi.
// Renvoie { drink?, brand?, producer?, venue? } avec { id, name } — le format des tags de StoryCreateScreen.
export function storyTagsFromPost(tags) {
  const out = {};
  (tags || []).forEach((t) => {
    if (["drink", "brand", "producer", "venue"].includes(t.type) && !out[t.type]) out[t.type] = { id: t.id, name: t.name };
  });
  return out;
}

// Le premier Bibax de la publication qui accepte d'être tagué DANS UNE STORY (réglage distinct de celui de
// BibaPulse), ou null. Au moindre doute (erreur du serveur), aucun Bibax n'est repris : on respecte son réglage.
export async function pickStoryBibax(people) {
  const candidates = (people || []).filter((p) => p && p.id && p.bibroCode);
  if (candidates.length === 0) return null;
  let data;
  try {
    const res = await supabase.rpc("get_taggable_bibax", { p_ids: candidates.map((p) => p.id), p_surface: "story" });
    if (res.error) {
      console.error("pickStoryBibax:", res.error);
      return null;
    }
    data = res.data;
  } catch (e) {
    console.error("pickStoryBibax:", e);
    return null;
  }
  const canTagById = new Map((data || []).map((r) => [r.id, r.can_tag]));
  const found = candidates.find((p) => canTagById.get(p.id) !== false);
  return found ? { id: found.id, name: found.name, bibroCode: found.bibroCode } : null;
}

// Recherche unifiée pour taguer une publication : produits, marques et producteurs d'un coup. Les LIEUX n'y sont plus (Mehdi, 2026-11-19) : une publication
// libre a sa propre section « Lieu » (voir searchPulseVenues).
// Renvoie [{ type, id, name, info }] — au plus `perType` fiches de chaque sorte (10, décidé par Mehdi le 2026-11-19), dans cet ordre. `info` porte les données
// brutes de la ligne de détail (mise en forme par PulseTagsPicker) : produit { drinkType, subtype, country, abv } ; marque et producteur { country }.
// Seules les fiches visibles dans l'app sont proposées (même règle que le serveur à la publication).
// `position` ({ lat, lng }, la position de la personne au moment où elle tague ; null sans autorisation) : les PRODUCTEURS, qui ont des coordonnées, sont alors
// classés du plus proche au plus loin (ceux sans coordonnées viennent après, dans leur ordre habituel) ; les produits et les marques gardent leur ordre. Pour que
// les plus proches ne soient pas écartés avant le tri, on lit alors jusqu'à NEAR_CANDIDATES producteurs.
const isAppVisible = (row) => row.status == null || APP_VISIBLE_STATUSES.includes(row.status);
const NEAR_CANDIDATES = 60;

function sortByDistance(rows, position) {
  const withDistance = rows.map((row, index) => ({ row, index, d: distanceMeters(position.lat, position.lng, row.lat, row.lng) }));
  return withDistance
    .sort((a, b) => (a.d === null) - (b.d === null) || (a.d !== null && b.d !== null ? a.d - b.d : 0) || a.index - b.index)
    .map((x) => x.row);
}

const hasPosition = (position) => !!position && Number.isFinite(position.lat) && Number.isFinite(position.lng);

export async function searchPulseTags(query, perType = 10, position = null) {
  const q = (query || "").trim();
  if (!q) return [];
  const near = hasPosition(position);
  // On demande un peu plus que nécessaire : le filtre de statut peut en écarter quelques-unes.
  const fetchCount = perType + 3;
  const geoCount = Math.max(fetchCount, NEAR_CANDIDATES);
  const [drinks, brands, producers] = await Promise.all([
    searchDrinks(q, fetchCount),
    searchBrands(q, fetchCount),
    searchBreweries(q, near ? geoCount : fetchCount),
  ]);
  const take = (rows) => rows.filter(isAppVisible).slice(0, perType);
  const takeNearest = (rows) => (near ? sortByDistance(rows.filter(isAppVisible), position).slice(0, perType) : take(rows));
  return [
    ...take(drinks).map((d) => ({ type: "drink", id: d.id, name: d.name, info: { drinkType: d.type, subtype: d.beverageSubtype, country: d.nationality, abv: displayedAbv(d) } })),
    ...take(brands).map((b) => ({ type: "brand", id: b.id, name: b.name, info: { country: b.originCountry } })),
    ...takeNearest(producers).map((b) => ({ type: "producer", id: b.id, name: b.name, info: { country: b.country } })),
  ];
}

// Recherche du lieu d'une publication libre (section « Lieu », Mehdi, 2026-11-19) : jusqu'à `limit` lieux (10) visibles dans l'app, même règle que le serveur à la
// publication, classés du plus proche au plus loin quand la position de la personne est connue (ceux sans coordonnées viennent après, dans leur ordre habituel).
// Renvoie [{ type: "venue", id, name, info: { city, country } }].
export async function searchPulseVenues(query, limit = 10, position = null) {
  const q = (query || "").trim();
  if (!q) return [];
  const near = hasPosition(position);
  const venues = (await searchVenues(q, near ? Math.max(limit + 3, NEAR_CANDIDATES) : limit + 3)).filter(isAppVisible);
  return (near ? sortByDistance(venues, position) : venues).slice(0, limit).map((v) => ({ type: "venue", id: v.id, name: v.name, info: { city: v.city, country: v.country } }));
}

// Noms des fiches taguées dans des publications : refs = [{ type, id }]. Renvoie { "type:id": { id, name } }.
// Chargement par identifiants (jamais un répertoire entier) ; une fiche devenue invisible est ignorée.
export async function loadPulseTagEntities(refs) {
  const idsOf = (type) => [...new Set((refs || []).filter((r) => r.type === type).map((r) => r.id))];
  const [drinks, brands, producers, venues] = await Promise.all([
    loadDrinksByIds(idsOf("drink")),
    loadBrandsByIds(idsOf("brand")),
    loadBreweriesByIds(idsOf("producer")),
    loadVenuesByIds(idsOf("venue")),
  ]);
  const out = {};
  // Un lieu garde aussi sa photo de profil et son emoji : la ligne « lieu » des cartes Pulse montre son rond de profil.
  const add = (type, rows) =>
    rows.filter(isAppVisible).forEach((r) => (out[`${type}:${r.id}`] = type === "venue" ? { id: r.id, name: r.name, profilePhotoUrl: r.profilePhotoUrl, avatarEmoji: r.avatarEmoji } : { id: r.id, name: r.name }));
  add("drink", drinks);
  add("brand", brands);
  add("producer", producers);
  add("venue", venues);
  return out;
}

// Envoie une photo pour le Pulse. Le serveur vérifie le contenu (Google Vision), choisit lui-même
// le nom et le dossier de la photo, et renvoie son adresse. La photo doit être un JPEG déjà réduit.
export async function uploadPulsePhoto(blob) {
  const imageBase64 = await blobToBase64(blob);
  const { data, error } = await supabase.functions.invoke("upload-pulse-photo", {
    body: { imageBase64, contentType: "image/jpeg" },
  });
  if (error) return { error: await extractFunctionError(error) };
  if (data?.error) return { error: data.error };
  return { url: data.url };
}

export async function lookupBibroCode(code) {
  const { data, error } = await supabase.rpc("lookup_bibro_code", { p_code: code });
  if (error) {
    console.error("lookupBibroCode:", error);
    return null;
  }
  const row = data?.[0];
  if (!row || !row.display_name) return null;
  return {
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    firstName: row.first_name,
    lastName: row.last_name,
    nickname: row.nickname,
    city: row.city,
    // Les codes pays sont stockés en minuscules avec underscores (ex. "pays_bas") — converti
    // ici en libellé lisible ("Pays-Bas") pour l'affichage.
    country: prettifyCountry(row.country),
    facebookUrl: row.facebook_url,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    snapchatUrl: row.snapchat_url,
    whatsappUrl: row.whatsapp_url,
    xUrl: row.x_url,
    threadsUrl: row.threads_url,
    linkedinUrl: row.linkedin_url,
    mutualBibaxCount: row.mutual_bibax_count || 0,
  };
}

// Retrouve UN compte, lieu, marque ou producteur à partir de son nom d'utilisateur EXACT (« @nom »).
// Le serveur (lookup_username) ignore la casse, le « @ » du début et les espaces autour ; il ne rend
// rien si le nom n'existe pas, ou s'il ne doit pas être visible pour cette personne (compte bloqué
// ou désactivé, fiche non publiée). Rend { kind, id, username, bibroCode } — kind vaut « user »,
// « venue », « brand » ou « brewery » — ou null. bibroCode n'est rempli que pour un compte : les
// écrans s'en servent ensuite comme pour un code saisi (lookupBibroCode, sendBibaxRequest).
export async function lookupUsername(name) {
  const text = (name || "").trim();
  if (!text) return null;
  const { data, error } = await supabase.rpc("lookup_username", { p_username: text });
  if (error) {
    console.error("lookupUsername:", error);
    return null;
  }
  const row = data?.[0];
  if (!row) return null;
  return { kind: row.kind, id: row.id, username: row.username, bibroCode: row.bibro_code || null };
}

// Carte publique d'une fiche (lieu, marque ou producteur) pour une personne SANS compte : get_public_card ne rend que
// huit champs (genre, @nom, nom, types, ville, pays, photo, couverture), seulement pour une fiche « complet », et jamais
// un compte (un compte et un nom inconnu donnent la même réponse : aucune ligne). Rend la ligne telle quelle (voir
// publicCardTexts dans publicCard.js pour la mettre en texte), ou null — aussi en cas d'erreur : l'appelant montre alors
// simplement l'écran de connexion.
export async function loadPublicCard(name) {
  const text = (name || "").trim();
  if (!text) return null;
  const { data, error } = await supabase.rpc("get_public_card", { p_username: text });
  if (error) {
    console.error("loadPublicCard:", error);
    return null;
  }
  return data?.[0] || null;
}

// Nom d'utilisateur (@nom) de la personne connectée — changeable UNE seule fois. C'est le serveur
// qui décide (format, nom réservé, déjà pris, déjà changé) : check_my_username ne modifie rien et
// rend NULL si le nom est acceptable, sinon la phrase qui dit pourquoi ; set_my_username applique
// les mêmes contrôles et refuse par une erreur portant la même phrase (code P0001).
// Ces deux fonctions sont les SEULES voies d'écriture : le compte connecté ne peut pas écrire
// profiles.username lui-même, et updateMyProfile ne l'envoie donc jamais.
const USERNAME_UNAVAILABLE = "Impossible pour le moment. Réessaie dans un instant.";

export async function checkMyUsername(name) {
  const { data, error } = await supabase.rpc("check_my_username", { p_username: name });
  if (error) {
    console.error("checkMyUsername:", error);
    return { ok: false, unavailable: true, reason: USERNAME_UNAVAILABLE };
  }
  return data ? { ok: false, reason: data } : { ok: true };
}

export async function setMyUsername(name) {
  const { data, error } = await supabase.rpc("set_my_username", { p_username: name });
  if (error) {
    console.error("setMyUsername:", error);
    // Seules les phrases voulues par le serveur (P0001) sont montrées telles quelles ; toute autre
    // erreur (réseau, droits…) reste un message neutre.
    return { error: error.code === "P0001" && error.message ? error.message : USERNAME_UNAVAILABLE };
  }
  return { username: data };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error?.code === "over_email_send_rate_limit") return { error: "Trop d'envois d'emails pour le moment : réessaie dans quelques minutes." };
  if (error) return { error: error.message };
  return { ok: true };
}

export async function updatePassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: authPasswordErrorText(error) };
  return { ok: true };
}

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onAuthStateChange(callback) {
  // Le second argument (l'événement) sert à reconnaître l'arrivée par le lien de réinitialisation du mot de passe (« PASSWORD_RECOVERY »).
  const { data } = supabase.auth.onAuthStateChange((event, session) => callback(session, event));
  return data.subscription;
}

export async function loadMyProfile(userId) {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (error) {
    console.error("loadMyProfile:", error);
    return null;
  }
  return {
    myBibroCode: data.bibro_code,
    // Nom d'utilisateur (@nom) : lecture seule ici — il ne se change que par setMyUsername.
    username: data.username || "",
    usernameChangedAt: data.username_changed_at || null,
    registeredAt: data.created_at || null,
    // Date à laquelle la visite de l'accueil a été vue ou passée (vide = pas encore). Lue avec le reste du profil ; colonne absente = vide.
    homeTourSeenAt: data.home_tour_seen_at || null,
    bibagoTourSeenAt: data.bibago_tour_seen_at || null, // idem pour la visite de BibaGo
    name: data.name || "",
    lastName: data.last_name || "",
    nickname: data.nickname || "",
    email: data.email || "",
    phone: data.phone || "",
    birthDate: data.birth_date || null,
    country: data.country || null,
    city: data.city || null,
    locality: data.locality || "",
    latitude: data.latitude || null,
    longitude: data.longitude || null,
    // Pour quelle commune (« malmedy|Belgique ») ces coordonnées ont été calculées (SQL 9) ; vide = pas encore ou effacées.
    positionCommune: data.position_commune || null,
    bio: data.bio || "",
    gender: data.gender || "undisclosed",
    genderCustom: data.gender_custom || "",
    facebookUrl: data.facebook_url || "",
    instagramUrl: data.instagram_url || "",
    tiktokUrl: data.tiktok_url || "",
    snapchatUrl: data.snapchat_url || "",
    whatsappUrl: data.whatsapp_url || "",
    xUrl: data.x_url || "",
    threadsUrl: data.threads_url || "",
    linkedinUrl: data.linkedin_url || "",
    pinterestUrl: data.pinterest_url || "",
    twitchUrl: data.twitch_url || "",
    sharePrenom: data.share_prenom,
    shareNom: data.share_nom,
    shareSurnom: data.share_surnom,
    shareEmail: data.share_email,
    shareBirthDate: data.share_birth_date,
    birthDateSharePrecision: data.birth_date_share_precision || "full",
    shareAge: data.share_age,
    shareCountry: data.share_country,
    shareCity: data.share_city,
    shareBio: data.share_bio,
    consentPersonalizedSuggestions: data.consent_personalized_suggestions,
    consentUsageData: data.consent_usage_data,
    consentPartnerComms: data.consent_partner_comms,
    consentSurveys: data.consent_surveys,
    consentLocation: data.consent_location,
    salonDisplayMode: data.salon_display_mode || "firstName",
    notifEnabled: data.notif_enabled,
    notifMentions: data.notif_mentions,
    notifComments: data.notif_comments,
    notifNewBibax: data.notif_new_bibax,
    notifMessages: data.notif_messages,
    notifInvitations: data.notif_invitations,
    notifClubInvitations: data.notif_club_invitations,
    notifBibaxActivity: data.notif_bibax_activity,
    notifNews: data.notif_news,
    notifPartners: data.notif_partners,
    notifEmailSummary: data.notif_email_summary,
    notifEmailSummaryFrequency: data.notif_email_summary_frequency || "week",
    notifEmailSummaryAddress: data.notif_email_summary_address || "",
    prefDistanceUnit: data.pref_distance_unit || "km",
    prefTemperatureUnit: data.pref_temperature_unit || "celsius",
    prefVolumeUnit: data.pref_volume_unit || "metric",
    prefWeightUnit: data.pref_weight_unit || "metric",
    prefEnergyUnit: data.pref_energy_unit || "kcal",
    storyDefaultShowLocationRoom: data.story_default_show_location_room,
    storyDefaultPublicRoom: data.story_default_public_room,
    storyDefaultShowLocationArena: data.story_default_show_location_arena,
    storyDefaultPublicArena: data.story_default_public_arena,
    storyDefaultPublic: data.story_default_public,
    prefTimeFormat24h: data.pref_time_format_24h,
    prefVenueSort: data.pref_venue_sort || "distance",
    prefAutoplayPreviews: data.pref_autoplay_previews,
    prefVibrations: data.pref_vibrations,
    prefConfirmCheckin: data.pref_confirm_checkin,
    storyDefaultShowLocation: data.story_default_show_location,
    storyViewDurationSeconds: data.story_view_duration_seconds || 5,
    storyDefaultSharePublic: data.story_default_share_public,
    shareFacebook: data.share_facebook,
    shareInstagram: data.share_instagram,
    shareTiktok: data.share_tiktok,
    shareSnapchat: data.share_snapchat,
    shareWhatsapp: data.share_whatsapp,
    shareX: data.share_x,
    shareThreads: data.share_threads,
    shareLinkedin: data.share_linkedin,
    sharePinterest: data.share_pinterest,
    shareTwitch: data.share_twitch,
    allowStoryTags: data.allow_story_tags,
    allowProfileViaTag: data.allow_profile_via_tag,
    allowPulseTags: data.allow_pulse_tags,
    allowProfileViaPulseTag: data.allow_profile_via_pulse_tag,
    pulseAnnounceClubJoins: data.pulse_announce_club_joins,
    shareStatsOverview: data.share_stats_overview,
    shareStatsRecords: data.share_stats_records,
    shareStatsDrinks: data.share_stats_drinks,
    shareStatsVenues: data.share_stats_venues,
    shareStatsSocial: data.share_stats_social,
    shareBibaxList: data.share_bibax_list,
    shareClubs: data.share_clubs,
    // Rappel « Rappel » de BibaCal (SQL 12) : délai en heures avant le début (168, 72, 24) et façon d'être prévenu ; enregistrés par `set_bibacal_reminder_settings`, jamais par la sauvegarde générale du profil.
    bibacalReminderHours: data.bibacal_reminder_hours ?? 72,
    bibacalReminderStyle: data.bibacal_reminder_style ?? "app_push",
    // Alerte sur le téléphone des invitations d'événements privés (SQL 25) : vrai tant que la personne n'a rien coupé (et avant le lancement du script) ; enregistré par `set_notif_event_invitations`, jamais par la sauvegarde générale du profil.
    notifEventInvitations: data.notif_event_invitations ?? true,
    // Affichage de départ de BibaCal (SQL 20) : « list » (Liste) ou « map » (Carte) ; enregistré par `set_bibacal_default_view`, jamais par la sauvegarde générale du profil.
    bibacalDefaultView: data.bibacal_default_view === "map" ? "map" : "list",
    // Rayon par défaut de BibaCal (SQL 21) : 5 à 100 km par pas de 5, 25 si absent ; enregistré par `set_bibacal_default_radius`, jamais par la sauvegarde générale du profil.
    // « Reprendre le dernier rayon / affichage sélectionné » (SQL 22) : non au départ ; enregistrés par `set_bibacal_radius_follow` et `set_bibacal_view_follow`, jamais par la sauvegarde générale du profil.
    bibacalRadiusFollow: data.bibacal_radius_follow === true,
    bibacalViewFollow: data.bibacal_view_follow === true,
    bibacalDefaultRadiusKm: Number.isInteger(data.bibacal_default_radius_km) && data.bibacal_default_radius_km >= 5 && data.bibacal_default_radius_km <= 100 && data.bibacal_default_radius_km % 5 === 0 ? data.bibacal_default_radius_km : 25,
    // BibaFlash (SQL 3) : le Push (actif d'avance), les catégories choisies (toutes d'avance : produit, marque, producteur) et la dernière ouverture de l'écran ; enregistrés par `set_flash_settings` et `mark_flash_seen`, jamais par la sauvegarde générale du profil.
    flashPush: data.flash_push !== false,
    flashCategories: Array.isArray(data.flash_categories) ? data.flash_categories : ["product", "brand", "producer"],
    flashSeenAt: data.flash_seen_at || null,
    avatarUrl: data.avatar_url || null,
    // isAdmin vient désormais du vrai rôle vérifié côté base de données, plus d'une passphrase
    // locale — cohérent avec les règles RLS qui vérifient ce même rôle.
    isAdmin: data.role === "admin" || data.role === "super_admin",
    active: data.active !== false,
    blockedReason: data.blocked_reason || null,
    blockedUntil: data.blocked_until || null,
  };
}

export async function updateMyProfile(
  userId,
  {
    name,
    lastName,
    nickname,
    email,
    phone,
    birthDate,
    country,
    city,
    locality,
    latitude,
    longitude,
    bio,
    gender,
    genderCustom,
    facebookUrl,
    instagramUrl,
    tiktokUrl,
    snapchatUrl,
    whatsappUrl,
    xUrl,
    threadsUrl,
    linkedinUrl,
    pinterestUrl,
    twitchUrl,
    sharePrenom,
    shareNom,
    shareSurnom,
    shareEmail,
    shareBirthDate,
    birthDateSharePrecision,
    shareAge,
    shareCountry,
    shareCity,
    shareBio,
    consentPersonalizedSuggestions,
    consentUsageData,
    consentPartnerComms,
    consentSurveys,
    consentLocation,
    salonDisplayMode,
    notifEnabled,
    notifMentions,
    notifComments,
    notifNewBibax,
    notifMessages,
    notifInvitations,
    notifClubInvitations,
    notifBibaxActivity,
    notifNews,
    notifPartners,
    notifEmailSummary,
    notifEmailSummaryFrequency,
    notifEmailSummaryAddress,
    prefDistanceUnit,
    prefTemperatureUnit,
    prefVolumeUnit,
    prefWeightUnit,
    prefEnergyUnit,
    storyDefaultShowLocationRoom,
    storyDefaultPublicRoom,
    storyDefaultShowLocationArena,
    storyDefaultPublicArena,
    storyDefaultPublic,
    prefTimeFormat24h,
    prefVenueSort,
    prefAutoplayPreviews,
    prefVibrations,
    prefConfirmCheckin,
    storyDefaultShowLocation,
    storyViewDurationSeconds,
    storyDefaultSharePublic,
    shareFacebook,
    shareInstagram,
    shareTiktok,
    shareSnapchat,
    shareWhatsapp,
    shareX,
    shareThreads,
    shareLinkedin,
    sharePinterest,
    shareTwitch,
    allowStoryTags,
    allowProfileViaTag,
    allowPulseTags,
    allowProfileViaPulseTag,
    pulseAnnounceClubJoins,
    shareStatsOverview,
    shareStatsRecords,
    shareStatsDrinks,
    shareStatsVenues,
    shareStatsSocial,
    shareBibaxList,
    shareClubs,
    avatarUrl,
  }
) {
  const patch = {
    name,
    last_name: lastName,
    nickname,
    email,
    phone,
    birth_date: birthDate || null,
    country,
    city,
    locality,
    latitude,
    longitude,
    bio,
    gender,
    gender_custom: genderCustom,
    facebook_url: facebookUrl,
    instagram_url: instagramUrl,
    tiktok_url: tiktokUrl,
    snapchat_url: snapchatUrl,
    whatsapp_url: whatsappUrl,
    x_url: xUrl,
    threads_url: threadsUrl,
    linkedin_url: linkedinUrl,
    pinterest_url: pinterestUrl,
    twitch_url: twitchUrl,
    share_prenom: sharePrenom,
    share_nom: shareNom,
    share_surnom: shareSurnom,
    share_email: shareEmail,
    share_birth_date: shareBirthDate,
    birth_date_share_precision: birthDateSharePrecision,
    share_age: shareAge,
    share_country: shareCountry,
    share_city: shareCity,
    share_bio: shareBio,
    consent_personalized_suggestions: consentPersonalizedSuggestions,
    consent_usage_data: consentUsageData,
    consent_partner_comms: consentPartnerComms,
    consent_surveys: consentSurveys,
    consent_location: consentLocation,
    salon_display_mode: salonDisplayMode,
    notif_enabled: notifEnabled,
    notif_mentions: notifMentions,
    notif_comments: notifComments,
    notif_new_bibax: notifNewBibax,
    notif_messages: notifMessages,
    notif_invitations: notifInvitations,
    notif_club_invitations: notifClubInvitations,
    notif_bibax_activity: notifBibaxActivity,
    notif_news: notifNews,
    notif_partners: notifPartners,
    notif_email_summary: notifEmailSummary,
    notif_email_summary_frequency: notifEmailSummaryFrequency,
    notif_email_summary_address: notifEmailSummaryAddress,
    pref_distance_unit: prefDistanceUnit,
    pref_temperature_unit: prefTemperatureUnit,
    pref_volume_unit: prefVolumeUnit,
    pref_weight_unit: prefWeightUnit,
    pref_energy_unit: prefEnergyUnit,
    story_default_show_location_room: storyDefaultShowLocationRoom,
    story_default_public_room: storyDefaultPublicRoom,
    story_default_show_location_arena: storyDefaultShowLocationArena,
    story_default_public_arena: storyDefaultPublicArena,
    story_default_public: storyDefaultPublic,
    pref_time_format_24h: prefTimeFormat24h,
    pref_venue_sort: prefVenueSort,
    pref_autoplay_previews: prefAutoplayPreviews,
    pref_vibrations: prefVibrations,
    pref_confirm_checkin: prefConfirmCheckin,
    story_default_show_location: storyDefaultShowLocation,
    story_view_duration_seconds: storyViewDurationSeconds,
    story_default_share_public: storyDefaultSharePublic,
    share_facebook: shareFacebook,
    share_instagram: shareInstagram,
    share_tiktok: shareTiktok,
    share_snapchat: shareSnapchat,
    share_whatsapp: shareWhatsapp,
    share_x: shareX,
    share_threads: shareThreads,
    share_linkedin: shareLinkedin,
    share_pinterest: sharePinterest,
    share_twitch: shareTwitch,
    allow_story_tags: allowStoryTags,
    allow_profile_via_tag: allowProfileViaTag,
    allow_pulse_tags: allowPulseTags,
    allow_profile_via_pulse_tag: allowProfileViaPulseTag,
    pulse_announce_club_joins: pulseAnnounceClubJoins,
    share_stats_overview: shareStatsOverview,
    share_stats_records: shareStatsRecords,
    share_stats_drinks: shareStatsDrinks,
    share_stats_venues: shareStatsVenues,
    share_stats_social: shareStatsSocial,
    share_bibax_list: shareBibaxList,
    share_clubs: shareClubs,
    avatar_url: avatarUrl,
  };
  // Ne transmet que les champs réellement fournis — un appel partiel (ex. juste avatarUrl
  // après un envoi de photo) n'écrase jamais les autres champs avec des valeurs vides.
  Object.keys(patch).forEach((k) => patch[k] === undefined && delete patch[k]);

  const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
  if (error) console.error("updateMyProfile:", error);
}

// Visite de l'accueil : retient en base qu'elle a été vue (ou passée), pour qu'elle ne revienne pas sur un autre appareil.
// Écriture à part, comme useBibaZeroJokerSolo : ce n'est pas un réglage que la personne modifie, donc absent de updateMyProfile.
export async function markHomeTourSeen(userId) {
  if (!userId) return;
  const { error } = await supabase.from("profiles").update({ home_tour_seen_at: new Date().toISOString() }).eq("id", userId);
  if (error) console.error("markHomeTourSeen:", error);
}

// Idem pour la visite de BibaGo (colonne `bibago_tour_seen_at`).
export async function markBibaGoTourSeen(userId) {
  if (!userId) return;
  const { error } = await supabase.from("profiles").update({ bibago_tour_seen_at: new Date().toISOString() }).eq("id", userId);
  if (error) console.error("markBibaGoTourSeen:", error);
}

// Convertit un blob en base64 — nécessaire pour l'envoyer à la fonction serveur de
// vérification de contenu, qui reçoit du JSON plutôt qu'un fichier binaire direct.
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Photo de profil réelle — remplace l'ancien sélecteur d'emoji. Recadrage carré centré, comme
// pour les photos d'administrateurs. Passe par la vérification de contenu (Google Cloud
// Vision) avant tout envoi — bloque les cas jugés "très probables" (nudité, violence...).
export async function uploadMyAvatarPhoto(userId, blob) {
  const imageBase64 = await blobToBase64(blob);
  const path = `${userId}-${Date.now()}.jpg`;
  const { data, error } = await supabase.functions.invoke("moderate-and-upload-photo", {
    body: { bucket: "bibax-avatars", path, imageBase64, contentType: "image/jpeg", entityType: "profile", entityId: userId, kind: "avatar" },
  });
  if (error) return await photoUploadFailure(error);
  if (data?.error) return { error: data.error };
  return { url: data.url };
}

/* ---------------- BIBACLUB ---------------- */

export async function uploadClubPhoto(userId, blob) {
  const imageBase64 = await blobToBase64(blob);
  const path = `${userId}-${Date.now()}.jpg`;
  const { data, error } = await supabase.functions.invoke("moderate-and-upload-photo", {
    body: { bucket: "biba-clubs", path, imageBase64, contentType: "image/jpeg", entityType: "club", entityId: userId, kind: "club-photo" },
  });
  if (error) return await photoUploadFailure(error);
  if (data?.error) return { error: data.error };
  return { url: data.url };
}

/* ---------------- IMAGE D'UN ÉVÉNEMENT PRIVÉ (BibaCal, SQL 28) ---------------- */

// Image d'un événement privé (facultative, 1200 × 400, affichée sur la fiche seulement) : recadrée là où la personne l'a placée (`focus` : { fx, fy } de 0 à 1 sur chaque axe, 0,5 = le centre ; écran de cadrage ImageCropper), écrite en JPEG et réduite (qualité) jusqu'à tenir dans les 150 Ko du dossier,
// puis envoyée par la fonction de vérification de contenu (Google Vision ; 20 photos par 24 h et par compte, comme les autres photos). Le fichier est rangé sous
// <ton identifiant>/<identifiant aléatoire>.jpg dans le dossier « private-event-images » : seule la personne dont l'identifiant ouvre le chemin peut y écrire, et personne ne peut deviner l'adresse.
// Rend { url } ou { error } (message en français, lignes séparées par « \n » ; `limit: true` quand le plafond de 24 h est atteint). Rien n'est rattaché à un événement ici : voir setPrivateEventImage (bibaCal.js).
const PRIVATE_EVENT_IMAGE_MAX_BYTES = 153600;
const PRIVATE_EVENT_IMAGE_QUALITIES = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];
export async function uploadPrivateEventImage(file, focus) {
  let blob = null;
  try {
    for (const quality of PRIVATE_EVENT_IMAGE_QUALITIES) {
      blob = await resizeImageSquare(file, 1200, 400, quality, focus);
      if (blob && blob.size <= PRIVATE_EVENT_IMAGE_MAX_BYTES) break;
    }
  } catch {
    return { error: "Ce fichier ne se lit pas comme une image." };
  }
  if (!blob) return { error: "Ce fichier ne se lit pas comme une image." };
  if (blob.size > PRIVATE_EVENT_IMAGE_MAX_BYTES) return { error: "L'image est trop lourde, même réduite.\nChoisis-en une plus simple." };
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (!userId) return { error: "Connecte-toi pour ajouter une image." };
  const imageBase64 = await blobToBase64(blob);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { data, error } = await supabase.functions.invoke("moderate-and-upload-photo", {
    body: { bucket: "private-event-images", path, imageBase64, contentType: "image/jpeg", entityType: "private-event", entityId: userId, kind: "private-event-image" },
  });
  if (error) {
    const failure = await photoUploadFailure(error);
    // Sans réponse lisible de la fonction (réseau, service coupé), le message d'origine est en anglais : on le remplace.
    return failure.limit || failure.error !== error?.message ? failure : { error: "L'envoi de l'image a échoué.\nRéessaie." };
  }
  if (data?.error) return { error: data.error };
  return { url: data.url };
}

// Création d'un club. « visibility » : "private" (invisible, on y entre sur invitation d'un membre) ou
// "public" (visible dans la recherche). « joinMode » : "open" (les arrivées sont directes) ou "request"
// (un administrateur ou un modérateur valide les arrivées).
export async function createClub({ name, description, photoUrl, category, visibility, joinMode }, userId) {
  const clubId = crypto.randomUUID();
  const { error } = await supabase
    .from("biba_clubs")
    .insert({ id: clubId, name, description: description || null, photo_url: photoUrl || null, category: category || null, visibility, join_mode: joinMode, created_by: userId });
  if (error) return { error: error.message };
  const { error: memberError } = await supabase.from("biba_club_members").insert({ club_id: clubId, user_id: userId, role: "admin", status: "active" });
  if (memberError) return { error: memberError.message };
  return { ok: true, clubId };
}

// Changer la photo d'un club déjà créé : réservé aux administrateurs du club. Passe par la fonction serveur
// update_club_photo, qui vérifie que la personne est administratrice active de ce club et que la photo est bien
// une de celles qu'elle vient d'envoyer (voir uploadClubPhoto). Les refus sont renvoyés tels quels.
export async function updateClubPhoto(clubId, photoUrl) {
  const { error } = await supabase.rpc("update_club_photo", { p_club_id: clubId, p_photo_url: photoUrl });
  if (error) return { error: error.message };
  return { ok: true };
}

// Colonnes d'un club lues directement dans la table.
const CLUB_COLUMNS = "id, name, description, photo_url, category, visibility, join_mode, created_by, created_at";

function rowToClub(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    photoUrl: row.photo_url,
    category: row.category,
    visibility: row.visibility,
    joinMode: row.join_mode,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

// Mes clubs — ceux où je suis membre actif.
export async function loadMyClubs(userId) {
  const { data, error } = await supabase
    .from("biba_club_members")
    .select(`role, biba_clubs(${CLUB_COLUMNS})`)
    .eq("user_id", userId)
    .eq("status", "active");
  if (error) {
    console.error("loadMyClubs:", error);
    return [];
  }
  return data.filter((r) => r.biba_clubs).map((r) => ({ ...rowToClub(r.biba_clubs), myRole: r.role }));
}

export async function loadClubDetail(clubId) {
  const { data, error } = await supabase.from("biba_clubs").select(CLUB_COLUMNS).eq("id", clubId).maybeSingle();
  if (error) {
    console.error("loadClubDetail:", error);
    return null;
  }
  if (data) return rowToClub(data);
  // Pas (encore) membre : la fiche du club n'est pas lisible directement, mais son aperçu l'est (club_preview).
  return loadClubPreview(clubId);
}

// Aperçu d'un club (nom, photo, mode d'adhésion, état de la personne) : sert à l'écran « Rejoindre ».
function previewRowToClub(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    photoUrl: row.photo_url,
    category: row.category,
    visibility: row.visibility,
    joinMode: row.join_mode,
    myStatus: row.my_status || null,
  };
}

export async function loadClubPreview(clubId) {
  const { data, error } = await supabase.rpc("club_preview", { p_club_id: clubId });
  if (error) {
    console.error("loadClubPreview:", error);
    return null;
  }
  return data && data.length > 0 ? previewRowToClub(data[0]) : null;
}

// Recherche parmi les clubs « Public » (par nom, au moins 2 caractères) : le serveur ne renvoie que ceux-là.
export async function searchPublicClubs(query) {
  const { data, error } = await supabase.rpc("search_public_clubs", { p_query: query });
  if (error) {
    console.error("searchPublicClubs:", error);
    return { error: error.message };
  }
  return { clubs: (data || []).map(previewRowToClub) };
}

// Noms d'affichage d'une liste d'identifiants (prénom + nom), pour les écrans d'invitation.
async function loadProfilesById(userIds) {
  if (userIds.length === 0) return {};
  const { data } = await supabase.rpc("get_profiles_basic", { p_ids: userIds });
  return Object.fromEntries((data || []).map((a) => [a.id, a]));
}

// Invitations en attente que j'ai reçues (le serveur écarte celles qui ne sont plus valables).
export async function loadMyClubInvitations() {
  const { data, error } = await supabase.rpc("get_my_club_invitations");
  if (error) {
    console.error("loadMyClubInvitations:", error);
    return { error: error.message };
  }
  const rows = data || [];
  const profilesById = await loadProfilesById([...new Set(rows.map((r) => r.inviter_id))]);
  return {
    invitations: rows.map((r) => ({
      id: r.id,
      clubId: r.club_id,
      clubName: r.club_name,
      clubDescription: r.club_description,
      clubPhotoUrl: r.club_photo_url,
      clubCategory: r.club_category,
      clubVisibility: r.club_visibility,
      clubJoinMode: r.club_join_mode,
      inviterId: r.inviter_id,
      inviterName: [profilesById[r.inviter_id]?.display_name, profilesById[r.inviter_id]?.last_name].filter(Boolean).join(" ") || null,
      createdAt: r.created_at,
    })),
  };
}

// Répondre à une invitation. Le serveur renvoie : "active" (je suis dans le club), "pending" (un
// administrateur doit valider mon entrée), "declined" (refusée) ou "expired" (plus valable).
export async function respondClubInvitation(invitationId, accept) {
  const { data, error } = await supabase.rpc("respond_club_invitation", { p_invitation_id: invitationId, p_accept: !!accept });
  if (error) return { error: error.message };
  return { status: data };
}

// Mes invitations refusées que je peux encore reprendre (refus fait par erreur) : moins de 30 jours,
// l'invitant est toujours dans le club et toujours mon Bibax, je ne suis pas déjà dans le club.
export async function loadMyDeclinedClubInvitations() {
  const { data, error } = await supabase.rpc("get_my_declined_club_invitations");
  if (error) {
    console.error("loadMyDeclinedClubInvitations:", error);
    return { error: error.message };
  }
  return { invitations: (data || []).map((r) => ({ id: r.id, clubId: r.club_id })) };
}

// Changer d'avis après un refus : l'invitation redevient « en attente » (le club n'est pas prévenu).
// Le serveur renvoie "pending" (reprise faite) ou "expired" (plus valable, rien n'est changé).
export async function reopenClubInvitation(invitationId) {
  const { data, error } = await supabase.rpc("reopen_club_invitation", { p_invitation_id: invitationId });
  if (error) return { error: error.message };
  return { status: data };
}

// Inviter un de mes Bibax dans un club dont je suis membre. Le serveur contrôle tout (membre actif,
// Bibax accepté, pas déjà dans le club, limite journalière).
export async function sendClubInvitation(clubId, inviteeId) {
  const { data, error } = await supabase.rpc("send_club_invitation", { p_club_id: clubId, p_invitee_id: inviteeId });
  if (error) return { error: error.message };
  return { invitationId: data };
}

// Mes Bibax que je peux inviter dans ce club (ni déjà dedans, ni ayant refusé récemment).
// Le serveur fait la recherche (sur le nom affiché, sans tenir compte des accents ni des majuscules),
// le tri par nom et la pagination : il n'y a donc aucun plafond caché, quel que soit le nombre de
// Bibax. On demande une personne de plus que la taille de page pour savoir s'il y a une suite.
export async function loadInvitableBibax(clubId, { search = "", limit = 50, offset = 0 } = {}) {
  const wanted = Math.floor(Number(limit));
  const pageSize = Number.isFinite(wanted) && wanted >= 1 ? Math.min(wanted, 499) : 50; // le serveur plafonne chaque appel à 500
  const term = String(search || "").trim();
  const { data, error } = await supabase.rpc("list_invitable_bibax", {
    p_club_id: clubId,
    p_search: term || null,
    p_limit: pageSize + 1,
    p_offset: Math.max(Math.floor(Number(offset)) || 0, 0),
  });
  if (error) {
    console.error("loadInvitableBibax:", error);
    return { error: error.message };
  }
  const all = data || [];
  const rows = all.slice(0, pageSize);
  const profilesById = await loadProfilesById(rows.map((r) => r.user_id));
  // Ordre du serveur conservé tel quel (c'est lui qui trie, page après page).
  const bibax = rows.map((r) => ({
    userId: r.user_id,
    alreadyInvited: !!r.already_invited,
    name: profilesById[r.user_id]?.display_name || null,
    lastName: profilesById[r.user_id]?.last_name || null,
    avatarUrl: profilesById[r.user_id]?.avatar_url || null,
  }));
  return { bibax, hasMore: all.length > pageSize, received: rows.length };
}

// Notification sur le téléphone de la personne invitée. La notification du fil est créée par le
// serveur au moment de l'invitation ; ici on ne fait que prévenir le téléphone. L'app demande
// d'abord au serveur (get_club_invitation_push_target) si elle peut alerter la personne invitée :
// il répond avec son code Bibax, ou rien si elle a coupé ses notifications ou l'interrupteur
// « Invitations BibaClub ». Il ne répond qu'à la personne qui vient d'envoyer l'invitation. Les
// autres contrôles (Bibax accepté, pas de blocage) restent faits par le serveur d'envoi. Un échec
// ici ne doit jamais gêner l'invitation.
export async function pushClubInvitation(invitationId, inviterName, clubName) {
  try {
    if (!invitationId) return false;
    const { data: code, error } = await supabase.rpc("get_club_invitation_push_target", { p_invitation_id: invitationId });
    if (error) {
      console.error("pushClubInvitation:", error);
      return false;
    }
    if (!code) return false;
    await sendPushNotification([code], "BibaClub", `${inviterName || "Un de tes Bibax"} t'invite à rejoindre le BibaClub « ${clubName || "sans nom"} »`);
    return true;
  } catch (e) {
    console.error("pushClubInvitation:", e);
    return false;
  }
}

export async function loadClubMembers(clubId) {
  const { data, error } = await supabase.from("biba_club_members").select("*").eq("club_id", clubId).order("joined_at");
  if (error) {
    console.error("loadClubMembers:", error);
    return [];
  }
  const userIds = data.map((m) => m.user_id);
  let profilesById = {};
  if (userIds.length > 0) {
    const { data: actors } = await supabase.rpc("get_profiles_basic", { p_ids: userIds });
    profilesById = Object.fromEntries((actors || []).map((a) => [a.id, a]));
  }
  return data.map((m) => ({
    userId: m.user_id,
    role: m.role,
    status: m.status,
    joinedAt: m.joined_at,
    name: profilesById[m.user_id]?.display_name || null,
    lastName: profilesById[m.user_id]?.last_name || null,
    avatarUrl: profilesById[m.user_id]?.avatar_url || null,
  }));
}

// Rejoindre un club public. Le serveur contrôle tout (join_club) et renvoie l'état obtenu : "active"
// (club ouvert) ou "pending" (club « sur demande » : un administrateur valide). Un club privé ne se
// rejoint que par une invitation (respondClubInvitation). userId n'est plus utilisé : le serveur prend l'appelant.
export async function joinClub(clubId) {
  const { data, error } = await supabase.rpc("join_club", { p_club_id: clubId });
  if (error) return { error: error.message };
  return { ok: true, status: data };
}

export async function loadPendingClubRequests(clubId) {
  const { data, error } = await supabase.from("biba_club_members").select("*").eq("club_id", clubId).eq("status", "pending").order("joined_at");
  if (error) {
    console.error("loadPendingClubRequests:", error);
    return [];
  }
  const userIds = data.map((m) => m.user_id);
  let profilesById = {};
  if (userIds.length > 0) {
    const { data: actors } = await supabase.rpc("get_profiles_basic", { p_ids: userIds });
    profilesById = Object.fromEntries((actors || []).map((a) => [a.id, a]));
  }
  return data.map((m) => ({ userId: m.user_id, joinedAt: m.joined_at, name: profilesById[m.user_id]?.display_name || null }));
}

export async function approveClubMember(clubId, userId) {
  const { error } = await supabase.from("biba_club_members").update({ status: "active" }).eq("club_id", clubId).eq("user_id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function rejectClubMember(clubId, userId) {
  const { error } = await supabase.from("biba_club_members").delete().eq("club_id", clubId).eq("user_id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function updateClubMemberRole(clubId, userId, role) {
  const { error } = await supabase.from("biba_club_members").update({ role }).eq("club_id", clubId).eq("user_id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

// Nommer un membre administrateur : passe par la fonction serveur, qui vérifie que l'appelant est
// administrateur actif du club et que la personne nommée en est membre actif.
export async function setClubAdmin(clubId, userId) {
  const { error } = await supabase.rpc("set_club_admin", { p_club_id: clubId, p_user_id: userId, p_make_admin: true });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function removeClubMember(clubId, userId) {
  const { error } = await supabase.from("biba_club_members").delete().eq("club_id", clubId).eq("user_id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

// Quitter un club : passe par la fonction serveur, qui répond « left » (on a quitté, le club continue) ou
// « deleted » (on était la seule personne active du club : il est supprimé avec elle). Ses refus sont
// renvoyés tels quels (par exemple : administrateur unique d'un club qui compte d'autres membres actifs).
export async function leaveClub(clubId) {
  const { data, error } = await supabase.rpc("leave_club", { p_club_id: clubId });
  if (error) return { error: error.message };
  return { status: data };
}

// Fil du club — vraies publications des membres (l'activité automatique façon BibaPulse se
// construit à part, à partir des salons rattachés).
export async function loadClubPosts(clubId) {
  const { data, error } = await supabase.from("biba_club_posts").select("*").eq("club_id", clubId).order("created_at", { ascending: false });
  if (error) {
    console.error("loadClubPosts:", error);
    return [];
  }
  const authorIds = [...new Set(data.map((p) => p.author_id))];
  let profilesById = {};
  if (authorIds.length > 0) {
    const { data: actors } = await supabase.rpc("get_profiles_basic", { p_ids: authorIds });
    profilesById = Object.fromEntries((actors || []).map((a) => [a.id, a]));
  }
  return data.map((p) => ({
    id: p.id,
    body: p.body,
    createdAt: p.created_at,
    authorId: p.author_id,
    authorName: profilesById[p.author_id]?.display_name || null,
    authorLastName: profilesById[p.author_id]?.last_name || null,
    authorAvatarUrl: profilesById[p.author_id]?.avatar_url || null,
  }));
}

export async function createClubPost(clubId, userId, body) {
  const { error } = await supabase.from("biba_club_posts").insert({ club_id: clubId, author_id: userId, body: body.trim() });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function deleteClubPost(postId) {
  const { error } = await supabase.from("biba_club_posts").delete().eq("id", postId);
  if (error) return { error: error.message };
  return { ok: true };
}

// Rattache un salon existant à un club — alimente les statistiques du club, et permet de
// pré-remplir un futur salon avec les membres du club.
export async function linkSalonToClub(clubId, salonCode, userId) {
  const { error } = await supabase.from("biba_club_salons").insert({ club_id: clubId, salon_code: salonCode, linked_by: userId });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function loadClubSalons(clubId) {
  const { data, error } = await supabase.from("biba_club_salons").select("*").eq("club_id", clubId).order("linked_at", { ascending: false });
  if (error) {
    console.error("loadClubSalons:", error);
    return [];
  }
  return data.map((s) => ({ salonCode: s.salon_code, linkedAt: s.linked_at }));
}

// Statistiques du club — calculées à la volée à partir des vrais salons rattachés (pas de
// compteur maintenu à part, pour rester toujours exact). Compte les tournées achetées par
// chaque membre du club, tous salons rattachés confondus.
export async function loadClubStats(clubId) {
  const salons = await loadClubSalons(clubId);
  if (salons.length === 0) return { totalRounds: 0, memberStats: [] };

  // Une ligne par tournée des salons rattachés au club (nom de l'acheteur). La table des salons
  // n'est plus lisible directement par un membre du club qui n'y participe pas : la fonction
  // serveur ne renvoie que ce qu'il faut, et seulement aux membres actifs du club.
  const { data: roundRows, error } = await supabase.rpc("get_club_round_buyers", { p_club_id: clubId });
  if (error) {
    console.error("loadClubStats:", error);
    return { totalRounds: 0, memberStats: [] };
  }

  const roundsByBuyerName = {};
  let totalRounds = 0;
  for (const row of roundRows || []) {
    totalRounds++;
    const buyer = row.buyer_name;
    if (!buyer) continue;
    roundsByBuyerName[buyer] = (roundsByBuyerName[buyer] || 0) + 1;
  }

  return {
    totalRounds,
    salonsCount: salons.length,
    memberStats: Object.entries(roundsByBuyerName)
      .map(([name, count]) => ({ name, roundsCount: count }))
      .sort((a, b) => b.roundsCount - a.roundsCount),
  };
}



// Envoie le média d'une Story (photo, pour l'instant — vidéo prévue plus tard) via le même
// pipeline de modération que le reste de l'app.
// Stories officielles Bibamus — habillées avec les mêmes champs qu'un auteur normal (nom
// "Bibamus", pas d'avatar → le monogramme s'affiche naturellement), pour rester compatibles
// avec le visionneur existant sans le modifier. Seules celles de moins de 24h sont chargées.
export async function loadOfficialStories() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase.from("official_stories").select("*").gte("created_at", since).order("created_at", { ascending: true });
  if (error) {
    console.error("loadOfficialStories:", error);
    return [];
  }
  // Pas de vraie jointure FK possible ici (tagged_*_id sont de simples champs texte, sans
  // contrainte de clé étrangère déclarée) — résolution des vrais noms côté client, une vraie
  // seule fois pour toutes les Stories actives combinées plutôt qu'une requête par Story.
  const [venues, drinks, brands, producers] = await Promise.all([
    loadVenuesByIds(data.map((s) => s.tagged_venue_id)),
    loadDrinksByIds(data.map((s) => s.tagged_drink_id)),
    loadBrandsByIds(data.map((s) => s.tagged_brand_id)),
    loadBreweriesByIds(data.map((s) => s.tagged_producer_id)),
  ]);
  return data.map((s) => ({
    id: s.id,
    authorId: "bibamus-official",
    authorName: "Bibamus",
    authorLastName: null,
    authorAvatarUrl: null,
    mediaType: "image",
    mediaUrl: s.media_url,
    caption: s.caption,
    createdAt: s.created_at,
    contextType: "official",
    bixCount: 0,
    iBixed: false,
    locationText: s.location_text,
    tagPositions: s.tag_positions || {},
    tagIds: {
      venue: s.tagged_venue_id || null,
      drink: s.tagged_drink_id || null,
      brand: s.tagged_brand_id || null,
      producer: s.tagged_producer_id || null,
    },
    tagLabels: {
      venue: venues.find((v) => v.id === s.tagged_venue_id)?.name || null,
      drink: drinks.find((d) => d.id === s.tagged_drink_id)?.name || null,
      brand: brands.find((b) => b.id === s.tagged_brand_id)?.name || null,
      producer: producers.find((p) => p.id === s.tagged_producer_id)?.name || null,
    },
  }));
}

// Contrôle la lecture Spotify du DJ — seul le MC du salon peut l'utiliser (vérifié côté
// serveur). action: "play" | "pause" | "next" | "previous".
export async function controlSpotifyPlayback(salonCode, action) {
  const { data, error } = await supabase.functions.invoke("Spotify-playback-control-ts", { body: { salonCode, action } });
  if (error) return { error: await extractFunctionError(error) };
  if (data?.error) return { error: data.error };
  return { ok: true };
}

export async function uploadStoryMedia(userId, blob) {
  const imageBase64 = await blobToBase64(blob);
  const path = `${userId}-${Date.now()}.jpg`;
  const { data, error } = await supabase.functions.invoke("moderate-and-upload-photo", {
    body: { bucket: "stories", path, imageBase64, contentType: "image/jpeg", entityType: "story", entityId: userId, kind: "story" },
  });
  if (error) return await photoUploadFailure(error);
  if (data?.error) return { error: data.error };
  return { url: data.url };
}

// Crée la Story elle-même — insertion directe protégée par RLS (chacun ne peut créer que ses
// propres Stories), pas besoin de fonction serveur pour ça.
export async function createStory({ contextType, contextId, mediaUrl, caption, sharedToPulse, pulseVisibility, locationName, tags = {} }) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié." };
  const { data, error } = await supabase
    .from("stories")
    .insert({
      author_id: user.id,
      context_type: contextType,
      context_id: contextId || null,
      media_type: "image",
      media_url: mediaUrl,
      caption: caption || null,
      shared_to_pulse: contextType === "global" ? false : !!sharedToPulse,
      pulse_visibility: pulseVisibility || "relations",
      location_name: locationName || null,
      tagged_venue_id: tags.taggedVenueId || null,
      tagged_drink_id: tags.taggedDrinkId || null,
      tagged_brand_id: tags.taggedBrandId || null,
      tagged_producer_id: tags.taggedProducerId || null,
      tagged_bibax_code: tags.taggedBibaxCode || null,
      tag_positions: tags.tagPositions || null,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  return { ok: true, id: data.id };
}

// Les Stories régulières (BibaRoom/BibaPulse) passent par des vraies fonctions RPC dont on ne
// connaît pas le corps exact ici — plutôt que de les réécrire à l'aveugle et risquer de casser
// leur vrai filtrage/visibilité déjà en place, on récupère les vrais champs de taguage via un
// vrai second appel direct sur la table, puis on les fusionne côté client par id. Même vrai
// principe de résolution des noms que pour les Stories officielles.
async function enrichStoriesWithTags(stories) {
  if (stories.length === 0) return stories;
  const ids = stories.map((s) => s.id);
  const { data: tagRows, error } = await supabase.rpc("get_story_tags", { p_ids: ids });
  if (error) {
    console.error("enrichStoriesWithTags:", error);
    return stories;
  }
  const bibaxCodes = [...new Set(tagRows.map((r) => r.tagged_bibax_code).filter(Boolean))];
  const [venues, drinks, brands, producers, bibaxRows] = await Promise.all([
    loadVenuesByIds(tagRows.map((r) => r.tagged_venue_id)),
    loadDrinksByIds(tagRows.map((r) => r.tagged_drink_id)),
    loadBrandsByIds(tagRows.map((r) => r.tagged_brand_id)),
    loadBreweriesByIds(tagRows.map((r) => r.tagged_producer_id)),
    bibaxCodes.length > 0
      ? supabase.rpc("get_story_tagged_bibax", { p_codes: bibaxCodes }).then((r) => r.data || [])
      : Promise.resolve([]),
  ]);
  const byId = new Map(tagRows.map((r) => [r.id, r]));
  return stories.map((s) => {
    const r = byId.get(s.id);
    if (!r) return s;
    const bibax = bibaxRows.find((b) => b.bibro_code === r.tagged_bibax_code);
    return {
      ...s,
      tagPositions: r.tag_positions || {},
      tagIds: {
        venue: r.tagged_venue_id || null,
        drink: r.tagged_drink_id || null,
        brand: r.tagged_brand_id || null,
        producer: r.tagged_producer_id || null,
        bibax: r.tagged_bibax_code || null,
      },
      tagLabels: {
        venue: venues.find((v) => v.id === r.tagged_venue_id)?.name || null,
        drink: drinks.find((d) => d.id === r.tagged_drink_id)?.name || null,
        brand: brands.find((b) => b.id === r.tagged_brand_id)?.name || null,
        producer: producers.find((p) => p.id === r.tagged_producer_id)?.name || null,
        bibax: bibax ? [bibax.name, bibax.last_name].filter(Boolean).join(" ") : null,
      },
      // Un vrai tag Bibax reste affiché même si la personne a désactivé l'accès au profil via
      // tag — seul le vrai clic vers la fiche doit être bloqué, pas le vrai tag lui-même (déjà
      // accepté par la personne au moment de la publication).
      bibaxProfileViaTagAllowed: bibax ? bibax.can_view_profile !== false : true,
    };
  });
}

export async function loadRoomStories(salonCode) {
  const { data, error } = await supabase.rpc("get_room_stories", { p_salon_code: salonCode });
  if (error) {
    console.error("loadRoomStories:", error);
    return [];
  }
  const mapped = data.map((s) => ({
    id: s.id,
    authorId: s.author_id,
    authorName: s.author_name,
    authorLastName: s.author_last_name,
    locationName: s.location_name,
    authorAvatarUrl: s.author_avatar_url,
    mediaType: s.media_type,
    mediaUrl: s.media_url,
    caption: s.caption,
    createdAt: s.created_at,
    contextType: "room",
    sharedToPulse: s.shared_to_pulse,
    bixCount: s.bix_count,
    iBixed: s.i_bixed,
  }));
  return enrichStoriesWithTags(mapped);
}

export async function loadPulseStories() {
  const { data, error } = await supabase.rpc("get_pulse_stories");
  if (error) {
    console.error("loadPulseStories:", error);
    return [];
  }
  const mapped = data.map((s) => ({
    id: s.id,
    authorId: s.author_id,
    authorName: s.author_name,
    authorLastName: s.author_last_name,
    locationName: s.location_name,
    authorAvatarUrl: s.author_avatar_url,
    mediaType: s.media_type,
    mediaUrl: s.media_url,
    caption: s.caption,
    createdAt: s.created_at,
    contextType: s.context_type,
    contextId: s.context_id,
    sharedToPulse: s.shared_to_pulse,
    bixCount: s.bix_count,
    iBixed: s.i_bixed,
  }));
  return enrichStoriesWithTags(mapped);
}

// Charge une seule Story par son id — pour ouvrir directement celle visée par une notification
// de tag, sans obliger la personne à la retrouver dans la barre de Stories. Reste consultable
// même après l'expiration de 24h.
export async function loadStoryById(id) {
  const { data, error } = await supabase.rpc("get_story_by_id", { p_id: id });
  if (error || !data || data.length === 0) {
    if (error) console.error("loadStoryById:", error);
    return null;
  }
  const s = data[0];
  const mapped = {
    id: s.id,
    authorId: s.author_id,
    authorName: s.author_name,
    authorLastName: s.author_last_name,
    authorAvatarUrl: s.author_avatar_url,
    mediaType: s.media_type,
    mediaUrl: s.media_url,
    caption: s.caption,
    createdAt: s.created_at,
    contextType: s.context_type,
    contextId: s.context_id,
    locationName: s.location_name,
    sharedToPulse: s.shared_to_pulse,
    bixCount: 0,
    iBixed: false,
  };
  const [enriched] = await enrichStoriesWithTags([mapped]);
  return enriched;
}

export async function setStoryPulseSharing(storyId, shared) {
  const { data, error } = await supabase.rpc("set_story_pulse_sharing", { p_story_id: storyId, p_shared: shared });
  if (error) return { error: error.message };
  return data;
}

export async function loadMyStories() {
  const { data, error } = await supabase.rpc("get_my_stories");
  if (error) {
    console.error("loadMyStories:", error);
    return [];
  }
  return data.map((s) => ({
    id: s.id,
    contextType: s.context_type,
    contextId: s.context_id,
    mediaType: s.media_type,
    mediaUrl: s.media_url,
    caption: s.caption,
    createdAt: s.created_at,
    expiresAt: s.expires_at,
    sharedToPulse: s.shared_to_pulse,
  }));
}

export async function toggleStoryBix(storyId, alreadyBixed) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié." };
  if (alreadyBixed) {
    const { error } = await supabase.from("story_bix").delete().eq("story_id", storyId).eq("user_id", user.id);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("story_bix").insert({ story_id: storyId, user_id: user.id });
    if (error) return { error: error.message };
  }
  return { ok: true };
}

export async function deleteStory(storyId) {
  const { error } = await supabase.from("stories").delete().eq("id", storyId);
  if (error) return { error: error.message };
  return { ok: true };
}

/* ---------------- ÉTABLISSEMENTS & LIEUX ---------------- */

// Statuts visibles dans l'app grand public — jamais brouillon, rejeté, archivé ou doublon.
export const APP_VISIBLE_STATUSES = ["to_process", "to_fix", "complete"];

export async function loadPublicVenues() {
  const { data, error } = await supabase.from("public_venues").select("*").in("status", APP_VISIBLE_STATUSES).order("name");
  if (error) {
    console.error("loadPublicVenues:", error);
    return [];
  }
  return data.map(rowToVenue);
}

export async function createPublicVenue(venue) {
  const row = venueToRow(venue);
  const { data, error } = await supabase.from("public_venues").insert(row).select().single();
  if (error) {
    console.error("createPublicVenue:", error);
    return null;
  }
  return rowToVenue(data);
}

export async function updatePublicVenue(id, patch) {
  const { error } = await supabase.from("public_venues").update(venueToRow(patch, true)).eq("id", id);
  if (error) console.error("updatePublicVenue:", error);
}

export async function deletePublicVenue(id) {
  const { error } = await supabase.from("public_venues").delete().eq("id", id);
  if (error) console.error("deletePublicVenue:", error);
}

// Même vrai mécanisme que côté admin (edge function déjà existante, réutilisée telle quelle).
export async function geocodeAddress({ streetName, streetNumber, postalCode, city, countryIsoCode }) {
  try {
    const { data, error } = await supabase.functions.invoke("geoapify-geocode", {
      body: { streetName, streetNumber, postalCode, city, countryIsoCode },
    });
    if (error) {
      console.error("geocodeAddress:", error);
      return null;
    }
    return data;
  } catch (e) {
    console.error("geocodeAddress:", e);
    return null;
  }
}

export async function saveGeocodeResult(venueId, { lat, lng, source, confidence, status }) {
  const { error } = await supabase
    .from("public_venues")
    .update({
      lat,
      lng,
      geocode_source: source,
      geocode_confidence: confidence,
      geocode_status: status,
      geocoded_at: new Date().toISOString(),
    })
    .eq("id", venueId);
  if (error) console.error("saveGeocodeResult:", error);
}

function rowToVenue(row) {
  return {
    id: row.id,
    name: row.name,
    // Nom d'utilisateur (@nom) : lu pour les liens de partage, jamais écrit par l'app (voir venueToRow).
    username: row.username,
    subtitle: row.subtitle,
    streetName: row.street_name,
    streetNumber: row.street_number,
    postalCode: row.postal_code,
    city: row.city,
    village: row.village,
    country: COUNTRY_CODE_TO_LABEL[row.country] || row.country,
    phone: row.phone,
    email: row.email,
    website: row.website,
    googleUrl: row.google_url,
    googlePlaceId: row.google_place_id,
    facebookUrl: row.facebook_url,
    whatsapp: row.whatsapp,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    snapchatUrl: row.snapchat_url,
    tripadvisorUrl: row.tripadvisor_url,
    restaurantGuruUrl: row.restaurant_guru_url,
    hasWifi: !!row.has_wifi,
    wheelchairAccessible: !!row.wheelchair_accessible,
    canDance: !!row.can_dance,
    hasFood: row.has_food,
    hasOccasionalKaraoke: !!row.has_occasional_karaoke,
    hasOccasionalConcerts: !!row.has_occasional_concerts,
    hasBilliards: !!row.has_billiards,
    hasFoosball: !!row.has_foosball,
    hasDarts: !!row.has_darts,
    hasBingo: !!row.has_bingo,
    hasSnacks: !!row.has_snacks,
    hasTerrace: !!row.has_terrace,
    hasDogs: !!row.has_dogs,
    reservationPossible: !!row.reservation_possible,
    goodForGroups: !!row.good_for_groups,
    privatizationPossible: !!row.privatization_possible,
    hasPrivateRoom: !!row.has_private_room,
    smokingArea: !!row.smoking_area,
    defaultCurrency: row.default_currency,
    jetonUnitValue: row.jeton_unit_value,
    tags: row.tags || [],
    venueTypes: row.venue_types || [],
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    lat: row.lat,
    lng: row.lng,
    avatarEmoji: row.avatar_emoji,
    profilePhotoUrl: row.profile_photo_url,
    coverPhotoUrl: row.cover_photo_url,
    status: row.status,
    aliases: row.aliases || [],
    alternateName: row.alternate_name,
    translations: row.translations || [],
    likes: row.likes || [],
    menu: row.menu || [],
    stats: row.stats || {},
    pendingContributionsCount: row.pending_contributions_count || 0,
    submittedBy: row.submitted_by,
    submittedAt: row.submitted_at ? new Date(row.submitted_at).getTime() : null,
    certificationLevel: row.certification_level,
  };
}

function venueToRow(v, partial = false) {
  const row = {
    name: v.name,
    created_via: v.createdVia,
    subtitle: v.subtitle,
    street_name: v.streetName,
    street_number: v.streetNumber,
    postal_code: v.postalCode,
    city: v.city,
    village: v.village,
    // L'assistant d'ajout de lieu garde le libellé du pays (« Belgique ») ; la base stocke le code
    // (« belgique »), comme pour les boutiques et les brasseries.
    country: COUNTRY_LABEL_TO_CODE[v.country] || v.country,
    phone: v.phone,
    email: v.email,
    website: v.website,
    google_url: v.googleUrl,
    facebook_url: v.facebookUrl,
    instagram_url: v.instagramUrl,
    tiktok_url: v.tiktokUrl,
    has_food: v.hasFood,
    has_wifi: v.hasWifi,
    wheelchair_accessible: v.wheelchairAccessible,
    can_dance: v.canDance,
    venue_types: v.venueTypes,
    amenities: v.amenities,
    has_occasional_karaoke: v.hasOccasionalKaraoke,
    has_occasional_concerts: v.hasOccasionalConcerts,
    has_billiards: v.hasBilliards,
    has_foosball: v.hasFoosball,
    has_darts: v.hasDarts,
    has_bingo: v.hasBingo,
    has_snacks: v.hasSnacks,
    has_terrace: v.hasTerrace,
    has_dogs: v.hasDogs,
    reservation_possible: v.reservationPossible,
    good_for_groups: v.goodForGroups,
    privatization_possible: v.privatizationPossible,
    has_private_room: v.hasPrivateRoom,
    smoking_area: v.smokingArea,
    default_currency: v.defaultCurrency,
    jeton_unit_value: v.jetonUnitValue,
    tags: v.tags,
    lat: v.lat,
    lng: v.lng,
    avatar_emoji: v.avatarEmoji,
    status: v.status,
    likes: v.likes,
    aliases: v.aliases,
    menu: v.menu,
    stats: v.stats,
    submitted_by: v.submittedBy,
    submitted_at: v.submittedAt ? new Date(v.submittedAt).toISOString() : undefined,
  };
  if (!partial) row.id = v.id;
  // Only include keys that were actually provided, so a partial update doesn't null out
  // fields the caller didn't mean to touch.
  Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
  return row;
}

// Établissements proches — s'appuie sur PostGIS côté Supabase (fonction get_nearby_venues),
// jamais sur Geoapify pour ce calcul. Réutilisable pour tous les usages "autour de moi"
// (suggestions à la création d'un salon, écran Découvrir, BibaGo...).
export async function loadNearbyVenues(lat, lng, radiusMeters = 2000, limit = 10) {
  const { data, error } = await supabase.rpc("get_nearby_venues", { p_lat: lat, p_lng: lng, p_radius_meters: radiusMeters, p_limit: limit });
  if (error) {
    console.error("loadNearbyVenues:", error);
    return [];
  }
  return data.map((row) => ({ ...rowToVenue(row.venue), distanceMeters: row.distance_meters }));
}

// Les 5 lieux les plus proches de l'utilisateur qui proposent ce produit sur leur carte —
// jamais la liste complète (potentiellement énorme), toujours triée par distance réelle.
export async function loadNearestVenuesServingDrink(drinkId, lat, lng, limit = 5) {
  const { data, error } = await supabase.rpc("get_nearest_venues_serving_drink", { p_drink_id: drinkId, p_lat: lat, p_lng: lng, p_limit: limit });
  if (error) {
    console.error("loadNearestVenuesServingDrink:", error);
    return [];
  }
  return data.map((row) => ({ ...rowToVenue(row.venue), distanceMeters: row.distance_meters }));
}

// "Voir sur une carte" (BibAtlas > Lieux) — uniquement id/nom/coordonnées pour poser des points,
// jamais le répertoire complet des lieux.
export async function loadVenueMapPins() {
  const { data, error } = await supabase.rpc("get_venues_map_pins");
  if (error) {
    console.error("loadVenueMapPins:", error);
    return [];
  }
  return data.map((r) => ({ id: r.id, name: r.name, lat: r.lat, lng: r.lng }));
}

// Géocode la ville déclarée d'un profil (pas d'adresse précise, juste le centre-ville) — pour
// alimenter les suggestions Bibax par vraie proximité géographique plutôt qu'une correspondance
// exacte sur le nom de ville. Réutilise la même fonction serveur que le géocodage d'adresse
// d'établissement.
export async function geocodeCityForProfile(city, countryIsoCode) {
  if (!city || !countryIsoCode) return null;
  try {
    const { data, error } = await supabase.functions.invoke("geoapify-geocode", { body: { city, countryIsoCode } });
    if (error || data?.error || data?.notFound) return null;
    return { lat: data.lat, lng: data.lng };
  } catch (e) {
    console.error("geocodeCityForProfile:", e);
    return null;
  }
}

// Le centre de la commune du profil, pour la POSITION enregistrée (régions de BibaFlash, suggestions Bibax). Jamais le GPS : seulement la commune déjà déclarée.
// { lat, lng } trouvé ; { notFound: true } la commune est inconnue du service ; null pas de réponse (réseau, service en panne : on réessaiera plus tard).
export async function geocodeMyCommune(city, countryIsoCode) {
  if (!city || !countryIsoCode) return { notFound: true };
  try {
    const { data, error } = await supabase.functions.invoke("geoapify-geocode", { body: { city, countryIsoCode } });
    if (error || data?.error) return null;
    if (data?.notFound || !Number.isFinite(Number(data?.lat)) || !Number.isFinite(Number(data?.lng))) return { notFound: true };
    return { lat: Number(data.lat), lng: Number(data.lng) };
  } catch (e) {
    console.error("geocodeMyCommune:", e);
    return null;
  }
}

// Enregistre la position du compte connecté : le centre de sa commune, et la clé de cette commune (voir `positionKeyOf`) pour ne la recalculer que si elle change. `lat` et `lng` vides = position effacée
// (pas de commune, ou commune introuvable). Voir `set_my_position` (SQL 9). { ok } ou { error }.
export async function saveMyPosition(lat, lng, key) {
  const { error } = await supabase.rpc("set_my_position", { p_lat: lat, p_lng: lng, p_commune: key });
  if (error) {
    console.error("saveMyPosition:", error);
    return { error: "failed" };
  }
  return { ok: true };
}

/* ---------------- HORAIRES — GOOGLE PLACES (source unique) ---------------- */

// Google est la source unique des horaires — jamais de saisie manuelle dans Bibamus.
// L'appel réel à Google se fait côté serveur (Edge Function), la clé API n'est jamais
// exposée ici.
const GOOGLE_HOURS_CACHE_DURATION_MS = 6 * 60 * 60 * 1000; // 6 heures — court, jamais traité comme un fait Bibamus.

// `table` : la table dont on lit le cache — « public_venues » pour un lieu, « shops_directory » pour un shop (les deux ont les mêmes colonnes Google).
export async function loadEstablishmentOpeningHours(googlePlaceId, table = "public_venues") {
  if (!googlePlaceId) return { status: "LINK_REQUIRED" };
  try {
    // Vérifie d'abord si un résultat récent est déjà en cache — évite d'appeler Google à
    // chaque simple affichage de la fiche, réduit le coût et la dépendance à la disponibilité
    // de Google en temps réel.
    const { data: cached } = await supabase
      .from(table)
      .select("google_hours_cache, google_hours_last_fetch_at")
      .eq("google_place_id", googlePlaceId)
      .maybeSingle();

    if (cached?.google_hours_cache && cached?.google_hours_last_fetch_at) {
      const age = Date.now() - new Date(cached.google_hours_last_fetch_at).getTime();
      if (age < GOOGLE_HOURS_CACHE_DURATION_MS) {
        return { status: "OK", ...cached.google_hours_cache };
      }
    }

    const { data, error } = await supabase.functions.invoke("google-place-hours", { body: { placeId: googlePlaceId } });
    if (error) {
      console.error("loadEstablishmentOpeningHours:", error);
      return { status: "ERROR" };
    }
    return data;
  } catch (e) {
    console.error("loadEstablishmentOpeningHours:", e);
    return { status: "ERROR" };
  }
}

/* ---------------- GOUVERNANCE — CONTRIBUTIONS & TRAÇABILITÉ ---------------- */

// Table générique partagée par les 4 piliers (venue/drink/brand/producer) — chaque champ
// proposé est sa PROPRE ligne, jamais un bloc fourre-tout, pour permettre d'accepter ou
// refuser champ par champ et garder l'historique complet (rien n'est jamais écrasé).

function rowToContribution(row) {
  return {
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    fieldPath: row.field_path,
    proposedValue: row.proposed_value,
    previousValue: row.previous_value,
    sourceType: row.source_type,
    sourceId: row.source_id,
    status: row.status,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    appliedAt: row.applied_at,
  };
}

// entityType: 'venue' | 'drink' | 'brand' | 'producer'
// fields: { champ: nouvelle_valeur } — un diff, comme avant. currentEntity sert à capturer la
// valeur remplacée (previous_value), pour l'historique.
/* ---------------- SIGNALEMENTS ---------------- */

export async function submitReport(entityType, entityId, reason, comment, reportedBy, duplicateOf) {
  const { error } = await supabase.from("entity_reports").insert({
    id: `report-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    entity_type: entityType,
    entity_id: entityId,
    reason,
    comment: comment || null,
    reported_by: reportedBy || null,
    status: "pending",
    duplicate_of_id: duplicateOf?.id || null,
    duplicate_of_name: duplicateOf?.name || null,
  });
  if (error) {
    // SQL 35 : un seul signalement par personne et par événement ; le serveur répond « Déjà signalé. » (code 23505)
    if (error.code === "23505" && error.message === "Déjà signalé.") return { error: error.message, alreadyReported: true };
    console.error("submitReport:", error);
    return { error: error.message };
  }
  return { ok: true };
}

export async function proposeContribution(entityType, entityId, fields, currentEntity, sourceId) {
  const rows = Object.entries(fields).map(([fieldPath, proposedValue]) => ({
    id: `contrib-${Date.now()}-${Math.floor(Math.random() * 100000)}-${fieldPath}`,
    entity_type: entityType,
    entity_id: entityId,
    field_path: fieldPath,
    proposed_value: proposedValue,
    previous_value: currentEntity ? currentEntity[fieldPath] ?? null : null,
    source_type: "bibax",
    source_id: sourceId || null,
    status: "pending_review",
  }));
  if (rows.length === 0) return;
  const { error } = await supabase.from("data_contributions").insert(rows);
  if (error) {
    console.error("proposeContribution:", error);
    return;
  }
  await incrementPendingCount(entityType, entityId, rows.length);
}

export async function loadContributionsForEntity(entityType, entityId, status = "pending_review") {
  let query = supabase.from("data_contributions").select("*").eq("entity_type", entityType).eq("entity_id", entityId);
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at");
  if (error) {
    console.error("loadContributionsForEntity:", error);
    return [];
  }
  return data.map(rowToContribution);
}

const ENTITY_TABLES = { venue: "public_venues", drink: "drinks_directory", brand: "brands_directory", producer: "breweries_directory" };

async function incrementPendingCount(entityType, entityId, delta) {
  const table = ENTITY_TABLES[entityType];
  if (!table) return;
  const { data } = await supabase.from(table).select("pending_contributions_count").eq("id", entityId).single();
  const current = data?.pending_contributions_count || 0;
  await supabase.from(table).update({ pending_contributions_count: Math.max(0, current + delta) }).eq("id", entityId);
}

// Applique la valeur proposée sur la vraie fiche, marque la contribution "published", et
// archive (sans supprimer) toute contribution précédemment publiée pour ce même champ.
export async function approveContribution(contribution, reviewerId) {
  const table = ENTITY_TABLES[contribution.entityType];
  if (!table) return;

  await supabase
    .from("data_contributions")
    .update({ status: "superseded" })
    .eq("entity_type", contribution.entityType)
    .eq("entity_id", contribution.entityId)
    .eq("field_path", contribution.fieldPath)
    .eq("status", "published");

  await supabase
    .from(table)
    .update({ [contribution.fieldPath]: contribution.proposedValue })
    .eq("id", contribution.entityId);

  await supabase
    .from("data_contributions")
    .update({ status: "published", reviewed_by: reviewerId || null, reviewed_at: new Date().toISOString(), applied_at: new Date().toISOString() })
    .eq("id", contribution.id);

  await incrementPendingCount(contribution.entityType, contribution.entityId, -1);
}

export async function rejectContribution(contribution, reviewerId) {
  await supabase
    .from("data_contributions")
    .update({ status: "rejected", reviewed_by: reviewerId || null, reviewed_at: new Date().toISOString() })
    .eq("id", contribution.id);
  await incrementPendingCount(contribution.entityType, contribution.entityId, -1);
}

/* ---------------- PRODUITS (RÉPERTOIRE DES BOISSONS) ---------------- */

/* ---------------- DÉGUSTATIONS (serveur, remplace le localStorage) ---------------- */

export async function loadMyTastedDrinkIds() {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase.from("tasted_drinks").select("drink_id").eq("user_id", user.id);
  if (error) {
    console.error("loadMyTastedDrinkIds:", error);
    return [];
  }
  return data.map((r) => r.drink_id);
}

export async function setDrinkTastedServer(drinkId, tasted) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié." };
  if (tasted) {
    const { error } = await supabase.from("tasted_drinks").insert({ user_id: user.id, drink_id: drinkId });
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("tasted_drinks").delete().eq("user_id", user.id).eq("drink_id", drinkId);
    if (error) return { error: error.message };
  }
  return { ok: true };
}

/* ---------------- MES PHOTOS ---------------- */

export async function loadMyMediaAssets() {
  const { data, error } = await supabase.rpc("get_my_media_assets");
  if (error) {
    console.error("loadMyMediaAssets:", error);
    return [];
  }
  return data.map((r) => ({
    id: r.id,
    entityType: r.entity_type,
    entityId: r.entity_id,
    kind: r.kind,
    url: r.url,
    createdAt: r.created_at,
  }));
}

export async function deleteMyMediaAsset(id) {
  const { error } = await supabase.rpc("delete_my_media_asset", { p_id: id });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function loadBibaxCount(otherUserId) {
  const { data, error } = await supabase.rpc("get_bibax_count", { p_other_user_id: otherUserId });
  if (error) {
    console.error("loadBibaxCount:", error);
    return 0;
  }
  return data ?? 0;
}

export async function blockUser(targetId) {
  const { data, error } = await supabase.rpc("block_user", { p_target_id: targetId });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  return data;
}

export async function unblockUser(targetId) {
  const { data, error } = await supabase.rpc("unblock_user", { p_target_id: targetId });
  if (error) return { error: error.message };
  return data;
}

export async function loadMyBlockedUsers() {
  const { data, error } = await supabase.rpc("get_my_blocked_users");
  if (error) {
    console.error("loadMyBlockedUsers:", error);
    return [];
  }
  return data.map((r) => ({ userId: r.blocked_id, name: r.name, lastName: r.last_name, avatarUrl: r.avatar_url, blockedAt: r.blocked_at }));
}

export async function loadBibaxPulseActivity(targetUserId, before = null) {
  const { data, error } = await supabase.rpc("get_bibax_pulse_activity", { p_target_user_id: targetUserId, p_before: before });
  if (error) {
    console.error("loadBibaxPulseActivity:", error);
    return [];
  }
  return data.map((e) => ({
    id: e.id,
    eventType: e.event_type,
    actorId: e.actor_id,
    actorName: e.actor_name,
    actorLastName: e.actor_last_name,
    actorAvatarUrl: e.actor_avatar_url,
    actorBibroCode: e.actor_bibro_code,
    objectType: e.object_type,
    objectId: e.object_id,
    venueId: e.venue_id,
    roomSalonCode: e.room_salon_code,
    visibility: e.visibility,
    metadata: e.metadata,
    bixCount: e.bix_count,
    commentsCount: e.comments_count,
    lastBixerName: e.last_bixer_name,
    santeCount: e.sante_count,
    iSaidSante: e.i_said_sante,
    incomingCount: e.incoming_count,
    iAmIncoming: e.i_am_incoming,
    createdAt: e.created_at,
    iBixed: e.i_bixed,
  }));
}

export async function loadMutualBibaxList(otherUserId) {
  const { data, error } = await supabase.rpc("get_mutual_bibax", { p_target_user_id: otherUserId });
  if (error) {
    console.error("loadMutualBibaxList:", error);
    return [];
  }
  return data.map((b) => ({
    userId: b.user_id,
    name: b.name,
    lastName: b.last_name,
    nickname: b.nickname,
    avatarUrl: b.avatar_url,
    code: b.bibro_code,
    city: b.city,
    locality: b.locality,
    country: prettifyCountry(b.country),
  }));
}

export async function loadMutualBibaxCount(otherUserId) {
  const { data, error } = await supabase.rpc("get_mutual_bibax_count", { p_other_user_id: otherUserId });
  if (error) {
    console.error("loadMutualBibaxCount:", error);
    return 0;
  }
  return data ?? 0;
}

// « Mes Favoris > Bibax » : le @nom et le nombre de Bibax en commun de MES Bibax favoris confirmés, en UNE lecture (`get_my_favorite_bibax_details`, script
// `bibamus-sql-favoris-5-details-bibax.sql`). Rend `{ [userId]: { username, mutual } }`, ou `null` si la lecture échoue (la page n'affiche alors ni @nom ni Bibax en commun).
export async function loadMyFavoriteBibaxDetails() {
  const { data, error } = await supabase.rpc("get_my_favorite_bibax_details");
  if (error) {
    console.error("loadMyFavoriteBibaxDetails:", error);
    return null;
  }
  return Object.fromEntries((data || []).map((r) => [r.user_id, { username: r.username || "", mutual: r.mutual_bibax_count || 0 }]));
}

// « Mes Bibax » : le nombre de Bibax en commun de CHACUN de mes Bibax confirmés, en UNE lecture (`get_my_bibax_mutual_counts`, script `bibamus-sql-mes-bibax-en-commun.sql`).
// Rend `{ [userId]: nombre }` pour les seuls Bibax qui en ont au moins un (absent = 0), ou `null` si la lecture échoue (la liste n'affiche alors pas la ligne).
export async function loadMyBibaxMutualCounts() {
  const { data, error } = await supabase.rpc("get_my_bibax_mutual_counts");
  if (error) {
    console.error("loadMyBibaxMutualCounts:", error);
    return null;
  }
  return Object.fromEntries((data || []).map((r) => [r.user_id, r.mutual_bibax_count || 0]));
}

export async function loadBibaxMediaAssets(otherUserId) {
  const { data, error } = await supabase.rpc("get_bibax_media_assets", { p_other_user_id: otherUserId });
  if (error) {
    console.error("loadBibaxMediaAssets:", error);
    return [];
  }
  return data.map((r) => ({
    id: r.id,
    entityType: r.entity_type,
    entityId: r.entity_id,
    kind: r.kind,
    url: r.url,
    createdAt: r.created_at,
  }));
}

export async function loadMyProfileStats(userId) {
  const [{ data: tastedCount }, { data: venuesCount }] = await Promise.all([
    supabase.rpc("get_tasted_drinks_count", { p_user_id: userId }),
    supabase.rpc("get_venue_checkins_count", { p_user_id: userId }),
  ]);
  return { tastedDrinksCount: tastedCount ?? 0, venueCheckinsCount: venuesCount ?? 0 };
}

export async function loadDrinksDirectory() {
  const { data, error } = await supabase.from("drinks_directory").select("*").in("status", APP_VISIBLE_STATUSES).order("name");
  if (error) {
    console.error("loadDrinksDirectory:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// --- Chargement à la demande, pensé pour un répertoire de plusieurs milliers de produits ---
// Ces 3 fonctions remplacent progressivement loadDrinksDirectory() (qui rapatrie tout en mémoire
// d'un coup) dans les écrans qui n'ont besoin que d'une recherche ou d'identifiants précis.

// Recherche par nom, limitée — pour toute barre de recherche ou sélecteur de produit. Nécessite
// l'index trigram idx_drinks_name_trgm (voir bibamus-schema-drinks-search-index.sql) pour rester
// rapide à grande échelle.
export async function searchDrinks(query, limit = 30) {
  const q = (query || "").trim();
  if (!q) return [];
  const { data, error } = await supabase.rpc("search_drinks", { p_query: q, p_limit: limit });
  if (error) {
    console.error("searchDrinks:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Comme searchDrinks, mais sans les produits génériques (is_generic) : pour l'écran de recherche (barre de Home et BibAtlas). Un produit générique
// (« Espresso », « Vin Blanc »…) ne sert qu'à ajouter un produit dans BibaSolo ou BibaRoom quand la marque précise n'est pas connue : on ne le consulte
// pas et on ne le check pas, donc il n'a pas sa place dans les résultats de BibAtlas. Fonction search_drinks_no_generic : mêmes règles et même ordre
// que search_drinks. Les autres écrans (BibaSolo, BibaRoom, stories, tags…) gardent searchDrinks et trouvent donc les produits génériques.
export async function searchDrinksNoGeneric(query, limit = 30) {
  const q = (query || "").trim();
  if (!q) return [];
  const { data, error } = await supabase.rpc("search_drinks_no_generic", { p_query: q, p_limit: limit });
  if (error) {
    console.error("searchDrinksNoGeneric:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Lot d'identifiants précis — pour résoudre les produits déjà référencés quelque part (carte d'un
// lieu, historique de checks...) sans jamais charger le répertoire entier. ids vide → tableau vide,
// pas d'aller-retour réseau inutile.
export async function loadDrinksByIds(ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const { data, error } = await supabase.from("drinks_directory").select("*").in("id", uniqueIds);
  if (error) {
    console.error("loadDrinksByIds:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Scan depuis BibAtlas — contrairement au scan standard qui va directement à la fiche produit,
// celui-ci ramène aussi la marque et le(s) producteur(s) liés, pour laisser la personne choisir
// quelle fiche consulter. Retourne un tableau { kind: 'drink'|'brand'|'producer', id, name },
// toujours avec le produit en premier.
export async function loadDrinkLinkedEntities(drinkId) {
  const { data, error } = await supabase.rpc("get_drink_linked_entities", { p_drink_id: drinkId });
  if (error) {
    console.error("loadDrinkLinkedEntities:", error);
    return [];
  }
  const row = data?.[0];
  if (!row) return [];
  const results = [{ kind: "drink", id: row.drink_id, name: row.drink_name }];
  if (row.brand_id) results.push({ kind: "brand", id: row.brand_id, name: row.brand_name });
  (row.producers || []).forEach((p) => {
    results.push({ kind: "producer", id: p.id, name: p.name });
  });
  return results;
}

// Produits génériques (ex. "1 bière au choix") — sous-ensemble volontairement non paginé : par
// nature il n'y en a jamais qu'une poignée, quelle que soit la taille du répertoire complet.
export async function loadGenericDrinks() {
  const { data, error } = await supabase.from("drinks_directory").select("*").in("status", APP_VISIBLE_STATUSES).eq("is_generic", true).order("name");
  if (error) {
    console.error("loadGenericDrinks:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Comme searchDrinks, mais bornée à un type précis — pour les sélecteurs "ajouter un produit à
// cette catégorie" (carte d'un lieu, menu d'un événement). Sans terme de recherche, retourne les
// premiers produits de ce type par ordre alphabétique plutôt qu'une liste vide, pour qu'on puisse
// parcourir la catégorie avant même de taper quoi que ce soit.
export async function searchDrinksByType(type, query = "", limit = 30) {
  let request = supabase.from("drinks_directory").select("*").in("status", APP_VISIBLE_STATUSES);
  if (type) request = request.eq("type", DRINK_TYPE_LABEL_TO_CODE[type] || type);
  // Même règle de recherche que partout dans l'app (voir makeSearchMatcher dans utils.js) : chaque mot tapé doit se retrouver, dans n'importe quel
  // ordre, sans tenir compte des accents, des lettres collées (œ), des apostrophes, des tirets (droits ou typographiques) ni des espaces (« Hendricks »
  // pour « Hendrick's », « Bellevue » pour « Belle-Vue »). Chaque mot est comparé à la colonne `search_compact` (le `search_text` de la fiche, débarrassé
  // des espaces et de la ponctuation, de la même façon que `compactSearchText`).
  const typed = (query || "").trim();
  const tokens = searchTokens(typed);
  if (typed && tokens.length === 0) return []; // rien que de la ponctuation : aucun produit à retrouver
  tokens.forEach((token) => {
    request = request.ilike("search_compact", `%${token}%`);
  });
  // Ignorer les espaces rapproche des mots voisins (« dj » est dans « chaud jagermeister ») : on lit plus de lignes, puis on classe les plus précises en
  // premier (voir searchRank), et on rend `limit` lignes.
  const { data, error } = await request.order("name").limit(tokens.length > 0 ? limit * 3 : limit);
  if (error) {
    console.error("searchDrinksByType:", error);
    return [];
  }
  let rows = data;
  if (tokens.length > 0) {
    rows = data
      .map((row, index) => ({ row, index, rank: searchRank(typed, row.search_text) }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((entry) => entry.row)
      .slice(0, limit);
  }
  return rows.map(rowToDrink);
}

// --- Écran "Produits" (DrinksDirectoryScreen) — catégories, groupement alphabétique et
// pagination, tout calculé côté serveur. C'est l'écran destiné à afficher potentiellement des
// milliers de produits, donc le seul qui a vraiment besoin de tout ça plutôt que d'un simple
// chargement ciblé par identifiants.

export async function loadDrinkCategoryCounts() {
  const { data, error } = await supabase.rpc("get_drink_category_counts");
  if (error) {
    console.error("loadDrinkCategoryCounts:", error);
    return {};
  }
  // La colonne stocke un code technique stable (ex. "bieres_cidres"), pas le libellé français
  // utilisé partout ailleurs dans l'app publique (DRINK_TYPES) — traduction indispensable ici.
  return Object.fromEntries(data.map((r) => [DRINK_TYPE_CODE_TO_LABEL[r.type] || r.type, r.drink_count]));
}

export async function loadDrinkLetterCounts(type) {
  const { data, error } = await supabase.rpc("get_drink_letter_counts", { p_type: DRINK_TYPE_LABEL_TO_CODE[type] || type });
  if (error) {
    console.error("loadDrinkLetterCounts:", error);
    return [];
  }
  return data.map((r) => ({ letter: r.letter, count: r.drink_count }));
}

export async function loadDrinksDirectoryPage({ type = null, letter = null, query = null, tagKind = null, tagValue = null, page = 0, pageSize = 40 } = {}) {
  const { data, error } = await supabase.rpc("get_drinks_page", {
    p_type: type ? DRINK_TYPE_LABEL_TO_CODE[type] || type : null,
    p_letter: letter,
    p_query: query,
    p_tag_kind: tagKind,
    p_tag_value: tagValue,
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) {
    console.error("loadDrinksDirectoryPage:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Nombre total de produits d'une liste, avec exactement les mêmes filtres que loadDrinksDirectoryPage
// (la fonction SQL appelle la liste elle-même, sans pagination). Rend null si le nombre est indisponible :
// l'écran n'affiche alors simplement pas de nombre.
export async function loadDrinksDirectoryCount({ type = null, letter = null, query = null, tagKind = null, tagValue = null } = {}) {
  const { data, error } = await supabase.rpc("get_drinks_count", {
    p_type: type ? DRINK_TYPE_LABEL_TO_CODE[type] || type : null,
    p_letter: letter,
    p_query: query,
    p_tag_kind: tagKind,
    p_tag_value: tagValue,
  });
  if (error) {
    console.error("loadDrinksDirectoryCount:", error);
    return null;
  }
  const n = Number(data);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// Styles de bières & cidres modifiés depuis la plateforme de gestion, en complément de la liste figée
// (voir data/styleTagLabels.js) : styles ajoutés à la main, et styles de départ renommés ou supprimés (même
// code que le style de départ). Rend null si la lecture échoue.
async function fetchCustomBeerCiderStyles() {
  const { data, error } = await supabase.from("custom_beer_cider_styles").select("code, fr, group_title");
  if (error) {
    console.error("loadCustomBeerCiderStyles:", error);
    return null;
  }
  return data.map((r) => ({ code: r.code, fr: r.fr, groupTitle: r.group_title }));
}

// Une seule lecture par session, partagée par tous les écrans qui en ont besoin (fiche produit, répertoire) :
// la table est petite et change rarement. Un échec n'est pas mémorisé : le prochain écran réessaie.
let customStylesOnce = null;
export function loadCustomBeerCiderStylesOnce() {
  if (!customStylesOnce) {
    customStylesOnce = fetchCustomBeerCiderStyles().then((list) => {
      if (list === null) {
        customStylesOnce = null;
        return [];
      }
      return list;
    });
  }
  return customStylesOnce;
}

// Styles des Softs & Eaux, des Boissons chaudes et des Cocktails / Mocktails modifiés depuis la plateforme de gestion, en
// complément des noms du code (voir data/otherStyleLabels.js) : styles ajoutés à la main (code « perso_… ») et styles de départ
// renommés (même code). Table custom_list_items, une clé par liste. Un style de départ supprimé (ligne masquée) est laissé de côté :
// la gestion l'a déjà retiré des produits. Rend null si la lecture échoue.
async function fetchCustomListStyleLabels() {
  const { data, error } = await supabase.from("custom_list_items").select("code, fr, hidden").in("list_key", OTHER_STYLE_LIST_KEYS);
  if (error || !Array.isArray(data)) {
    console.error("loadCustomListStyleLabels:", error);
    return null;
  }
  return data.filter((r) => !r.hidden && r.code && r.fr).map((r) => ({ code: r.code, fr: r.fr }));
}

// Une seule lecture par session, comme pour les bières & cidres ; un échec n'est pas mémorisé.
let customListStylesOnce = null;
export function loadCustomListStyleLabelsOnce() {
  if (!customListStylesOnce) {
    customListStylesOnce = fetchCustomListStyleLabels().then((list) => {
      if (list === null) {
        customListStylesOnce = null;
        return [];
      }
      return list;
    });
  }
  return customListStylesOnce;
}

// Listes modifiées depuis la plateforme de gestion en complément de la liste de départ du code (voir venueLists.js,
// producerLists.js et brandLists.js) : éléments ajoutés à la main, renommés ou supprimés (table custom_list_items) et ordre d'affichage
// (table custom_list_order). Rend { <clé>: { rows, order }, … } pour les clés demandées, ou null si la lecture des éléments
// échoue (l'appelant garde alors la liste de départ). Un ordre illisible n'est pas une panne : la liste garde simplement
// son ordre de départ.
async function fetchCustomLists(keys, label) {
  const [items, orders] = await Promise.all([
    supabase.from("custom_list_items").select("list_key, code, fr, hidden").in("list_key", keys),
    supabase.from("custom_list_order").select("list_key, codes").in("list_key", keys),
  ]);
  if (items.error || !Array.isArray(items.data)) {
    console.error(`${label}:`, items.error);
    return null;
  }
  if (orders.error) console.error(`${label} (ordre):`, orders.error);
  const orderRows = Array.isArray(orders.data) ? orders.data : [];
  const forKey = (key) => ({
    rows: cleanListRows(items.data.filter((r) => r.list_key === key)),
    order: cleanOrder(orderRows.find((r) => r.list_key === key)?.codes),
  });
  return Object.fromEntries(keys.map((key) => [key, forKey(key)]));
}

// Une seule lecture par session et par groupe de listes, partagée par tous les écrans qui en ont besoin : les tables sont
// petites et changent rarement. Un échec n'est pas mémorisé : le prochain écran réessaie.
function onceLoader(keys, label) {
  let once = null;
  return () => {
    if (!once) {
      once = fetchCustomLists(keys, label)
        .catch((e) => {
          console.error(`${label}:`, e);
          return null;
        })
        .then((lists) => {
          if (lists === null) once = null;
          return lists;
        });
    }
    return once;
  };
}

// ============================================================
// Dérivés des bières (Mazout, Tango…), des spiritueux (Coca, Tonic…) et des thés / infusions (citron, lait…) : voir beerDerivatives.js. Deux lectures, toutes deux mémorisées pour la session :
//   - les listes de dérivés (custom_list_items) et leur ordre, lues d'un coup et réunies en une seule liste : les trois listes communes (« beer_derivative »,
//     « spirit_derivative », « tea_derivative », le nom seul) et, depuis le 2026-11-27, les listes par sous-catégorie (« derivative_whisky »…), qui portent en plus
//     les Kcal/100ml du dérivé seul, sa part dans le verre (%) et le volume du verre par défaut (colonnes derivative_share_pct et derivative_volume) ;
//   - les dérivés activés pour chaque produit (drinks_directory.derivatives, avec leurs volumes et leurs énergies), demandés seulement pour les produits dont on a besoin.
// Un échec de lecture n'est pas mémorisé (le prochain écran réessaie) et n'empêche rien : sans dérivés, la carte reste celle d'avant.
// ============================================================
// Les lignes de toutes les listes de dérivés, par pages de 1000 (une ligne par dérivé et par liste : les listes par sous-catégorie peuvent dépasser une page).
// Trois essais, du plus complet au plus prudent, pour qu'un souci sur les listes par sous-catégorie ne fasse jamais disparaître les dérivés d'avant :
//   1. toutes les listes, avec les colonnes des valeurs par défaut ;
//   2. toutes les listes, sans ces colonnes (si elles n'existent pas encore dans la base) : les dérivés gardent l'énergie du produit ;
//   3. les trois listes communes seulement (si le filtre « toutes les listes » était refusé).
const DERIVATIVE_ITEM_ATTEMPTS = [
  { columns: "list_key, code, fr, hidden, kcal_per_100ml, derivative_share_pct, derivative_volume", all: true },
  { columns: "list_key, code, fr, hidden", all: true },
  { columns: "list_key, code, fr, hidden", all: false },
];
async function readDerivativeListItems() {
  let lastError = null;
  for (const attempt of DERIVATIVE_ITEM_ATTEMPTS) {
    const rows = [];
    let error = null;
    for (let from = 0; ; from += 1000) {
      let q = supabase.from("custom_list_items").select(attempt.columns);
      q = attempt.all ? q.or(DERIVATIVE_LISTS_OR_FILTER) : q.in("list_key", DERIVATIVE_COMMON_LIST_KEYS);
      const res = await q.order("list_key").order("code").range(from, from + 999);
      if (res.error || !Array.isArray(res.data)) {
        error = res.error || new Error("réponse illisible");
        break;
      }
      rows.push(...res.data);
      if (res.data.length < 1000) break;
    }
    if (!error) return { data: rows, error: null, allLists: attempt.all };
    lastError = error;
    console.error("loadBeerDerivativeList (essai " + (DERIVATIVE_ITEM_ATTEMPTS.indexOf(attempt) + 1) + "):", error);
  }
  return { data: null, error: lastError || new Error("lecture impossible") };
}
// L'ordre des listes : toutes les listes, ou les trois communes seulement quand la lecture des éléments a dû s'y limiter.
async function readDerivativeListOrder(allLists) {
  if (allLists) {
    const res = await supabase.from("custom_list_order").select("list_key, codes").or(DERIVATIVE_LISTS_OR_FILTER);
    if (!res.error) return res;
    console.error("loadBeerDerivativeList (ordre, toutes les listes):", res.error);
  }
  return supabase.from("custom_list_order").select("list_key, codes").in("list_key", DERIVATIVE_COMMON_LIST_KEYS);
}

let beerDerivativeListOnce = null;
export function loadBeerDerivativeListOnce() {
  if (!beerDerivativeListOnce) {
    beerDerivativeListOnce = readDerivativeListItems()
      .then(async (items) => [items, items.error ? { data: null, error: null } : await readDerivativeListOrder(items.allLists)])
      .then(([items, order]) => {
        if (items.error || !Array.isArray(items.data)) {
          console.error("loadBeerDerivativeList:", items.error);
          beerDerivativeListOnce = null;
          return null;
        }
        if (order.error) console.error("loadBeerDerivativeList (ordre):", order.error);
        const list = buildCombinedDerivativeList(items.data, order.data);
        rememberDerivativeList(list);
        return list;
      })
      .catch((e) => {
        console.error("loadBeerDerivativeList:", e);
        beerDerivativeListOnce = null;
        return null;
      });
  }
  return beerDerivativeListOnce;
}

// La liste déjà lue (sans réseau), ou null tant qu'elle ne l'est pas : pour les calculs qui ne peuvent pas attendre.
export const getBeerDerivativeListCached = () => rememberedDerivativeList();

// { identifiantProduit: { codes, volumes, kcal } } pour les produits demandés : `codes` = les dérivés cochés, `volumes` = { code: cl } le volume du verre
// saisi dans la gestion pour ce produit et ce dérivé (spiritueux : Vodka + Red Bull = 20 cl ; {} sans volume), `kcal` = { code: kcal/100ml } l'énergie saisie
// pour ce produit et ce dérivé ({} sans valeur : le verre garde alors l'énergie du produit). Un produit sans dérivé n'a pas d'entrée. Seuls les produits pas
// encore lus sont demandés, par paquets ; volumes et énergies sont aussi gardés pour les calculs qui ne peuvent pas attendre (rememberDerivativeVolumes,
// rememberDerivativeKcal). Si une colonne n'existe pas encore dans la base, on relit sans elle : le verre garde alors le volume et l'énergie du produit.
const derivativeInfoByDrink = new Map();
export async function loadDrinkDerivatives(ids) {
  const wanted = [...new Set((ids || []).filter((id) => typeof id === "string" && id !== ""))];
  const missing = wanted.filter((id) => !derivativeInfoByDrink.has(id));
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    let data = null;
    let error = null;
    for (const columns of ["id, derivatives, derivative_volumes, derivative_kcal", "id, derivatives, derivative_volumes", "id, derivatives"]) {
      ({ data, error } = await supabase.from("drinks_directory").select(columns).in("id", chunk));
      if (!error && Array.isArray(data)) break;
    }
    if (error || !Array.isArray(data)) {
      console.error("loadDrinkDerivatives:", error);
      continue;
    }
    chunk.forEach((id) => derivativeInfoByDrink.set(id, { codes: [], volumes: {}, kcal: {} }));
    data.forEach((r) => {
      const codes = Array.isArray(r.derivatives) ? r.derivatives.filter((c) => typeof c === "string") : [];
      const volumes = cleanDerivativeVolumes(r.derivative_volumes);
      const kcal = cleanDerivativeKcal(r.derivative_kcal);
      derivativeInfoByDrink.set(r.id, { codes, volumes, kcal });
      rememberDerivativeVolumes(r.id, volumes);
      rememberDerivativeKcal(r.id, kcal);
    });
  }
  return Object.fromEntries(wanted.filter((id) => (derivativeInfoByDrink.get(id)?.codes || []).length > 0).map((id) => [id, derivativeInfoByDrink.get(id)]));
}

// Ce qu'on sait déjà (sans réseau) des dérivés d'un produit lu plus tôt dans la session : { codes, volumes, kcal }, ou undefined s'il n'a pas encore été lu.
export const getCachedDrinkDerivatives = (id) => derivativeInfoByDrink.get(id);

// Types d'établissement et aménités d'un lieu : { venue_type: { rows, order }, amenity: { rows, order } } (fiche d'un lieu,
// assistant « Ajouter un lieu »).
export const loadVenueListsOnce = onceLoader([VENUE_TYPE_LIST_KEY, AMENITY_LIST_KEY], "loadVenueLists");

// Type et profil d'un producteur : { producer_type: { rows, order }, producer_profile: { rows, order } } (assistant « Ajouter
// un producteur », carte publique d'un producteur).
export const loadProducerListsOnce = onceLoader([PRODUCER_TYPE_LIST_KEY, PRODUCER_PROFILE_LIST_KEY], "loadProducerLists");

// Type et classification d'une marque : { brand_type: { rows, order }, brand_classification: { rows, order } } (assistant « Ajouter
// une marque », carte publique d'une marque).
export const loadBrandListsOnce = onceLoader([BRAND_TYPE_LIST_KEY, BRAND_CLASSIFICATION_LIST_KEY], "loadBrandLists");

// Catégorie d'un shop : { shop_category: { rows, order } } (liste et fiche d'un shop).
export const loadShopListsOnce = onceLoader([SHOP_CATEGORY_LIST_KEY], "loadShopLists");

// Catégories d'un événement BibaCal : { event_category: { rows, order } } (filtres et fiche d'un événement).
export const loadEventListsOnce = onceLoader([EVENT_CATEGORY_LIST_KEY], "loadEventLists");

// Par le NOM du producteur (texte « brewery » du produit) : n'est plus utilisée par la fiche Producteur, voir loadDrinksByProducerId.
export async function loadDrinksByBrewery(breweryName) {
  if (!breweryName) return [];
  const { data, error } = await supabase.rpc("get_drinks_by_brewery", { p_brewery_name: breweryName });
  if (error) {
    console.error("loadDrinksByBrewery:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Par le NOM de la marque (texte « brand » du produit) : n'est plus utilisée par la fiche Marque, voir loadDrinksByBrandId.
export async function loadDrinksByBrand(brandName) {
  if (!brandName) return [];
  const { data, error } = await supabase.rpc("get_drinks_by_brand", { p_brand_name: brandName });
  if (error) {
    console.error("loadDrinksByBrand:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Câblage Producteur ↔ Marque ↔ Produit — via les vraies clés (producer_id, brand_id,
// producer_ids), en plus des fonctions ci-dessus qui restent basées sur le nom.
// Les marques d'un producteur : celles dont producer_ids contient son identifiant. producer_ids est une colonne jsonb (tableau d'identifiants) :
// le filtre « contient » doit donc recevoir un JSON (["id"]) ; un tableau JavaScript est envoyé sous forme de tableau Postgres ({id}), que le serveur
// refuse pour une colonne jsonb (la fiche Producteur affichait alors « Aucune marque liée »). Seules les marques visibles dans l'app sont rendues.
export async function loadBrandsByProducer(producerId) {
  if (!producerId) return [];
  const { data, error } = await supabase.from("brands_directory").select("*").in("status", APP_VISIBLE_STATUSES).contains("producer_ids", JSON.stringify([producerId])).order("name");
  if (error) {
    console.error("loadBrandsByProducer:", error);
    return [];
  }
  return data.map(rowToBrand);
}

// Les produits d'un producteur, par la clé producer_ids (fonction get_drinks_by_producer_id) : tous les produits liés au producteur, qu'un
// texte « brewery » soit écrit dessus ou non, plus ceux sans producteur lié dont le texte « brewery » est le nom du producteur. Mêmes
// statuts visibles que loadDrinksByBrewery. Jamais le répertoire complet pour ça.
export async function loadDrinksByProducerId(producerId) {
  if (!producerId) return [];
  const { data, error } = await supabase.rpc("get_drinks_by_producer_id", { p_producer_id: producerId });
  if (error) {
    console.error("loadDrinksByProducerId:", error);
    return [];
  }
  return data.map(rowToDrink);
}

// Les produits d'une marque, par la clé brand_id (fonction get_drinks_by_brand_id) : tous les produits liés à la marque, qu'un nom de
// marque soit écrit dessus ou non, plus ceux pas encore liés dont le nom de marque écrit est celui de la marque. Mêmes statuts visibles
// que loadDrinksByBrand.
export async function loadDrinksByBrandId(brandId) {
  if (!brandId) return [];
  const { data, error } = await supabase.rpc("get_drinks_by_brand_id", { p_brand_id: brandId });
  if (error) {
    console.error("loadDrinksByBrandId:", error);
    return [];
  }
  return data.map(rowToDrink);
}

export async function loadBreweryById(id) {
  if (!id) return null;
  const { data, error } = await supabase.from("breweries_directory").select("*").eq("id", id).maybeSingle();
  if (error || !data) {
    if (error) console.error("loadBreweryById:", error);
    return null;
  }
  return rowToBrewery(data);
}

export async function loadBrandById(id) {
  if (!id) return null;
  const { data, error } = await supabase.from("brands_directory").select("*").eq("id", id).maybeSingle();
  if (error || !data) {
    if (error) console.error("loadBrandById:", error);
    return null;
  }
  return rowToBrand(data);
}

// Lien producteur ↔ lieu (linked_venue_id) — référence à sens unique portée par le
// producteur ; pour la réciproque côté fiche Lieu, on cherche le producteur qui pointe ici.
export async function loadVenueById(id) {
  if (!id) return null;
  const { data, error } = await supabase.from("public_venues").select("*").eq("id", id).maybeSingle();
  if (error || !data) {
    if (error) console.error("loadVenueById:", error);
    return null;
  }
  return rowToVenue(data);
}

export async function loadBreweryLinkedToVenue(venueId) {
  if (!venueId) return null;
  const { data, error } = await supabase.from("breweries_directory").select("*").eq("linked_venue_id", venueId).maybeSingle();
  if (error || !data) {
    if (error) console.error("loadBreweryLinkedToVenue:", error);
    return null;
  }
  return rowToBrewery(data);
}

export async function loadBrandsByIds(ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const { data, error } = await supabase.from("brands_directory").select("*").in("id", uniqueIds);
  if (error) {
    console.error("loadBrandsByIds:", error);
    return [];
  }
  return data.map(rowToBrand);
}

// Pas de vraie RPC dédiée pour ces 2 répertoires (contrairement à search_drinks/search_venues)
// — vraie recherche directe par nom, simple et suffisante pour un vrai picker de tag.
// Même règle de recherche que partout dans l'app (voir makeSearchMatcher dans utils.js) : chaque mot tapé doit se retrouver, dans n'importe quel ordre,
// sans tenir compte des accents, des apostrophes, des tirets ni des espaces. Chaque mot est comparé à la colonne `search_compact` de la table (le
// `search_text` de la fiche, débarrassé des espaces et de la ponctuation, comme `compactSearchText`). On lit plus de lignes que demandé, puis on classe
// les plus précises en premier (voir searchRank), comme pour les produits.
async function searchDirectoryByTokens(table, label, query, limit) {
  const typed = (query || "").trim();
  if (!typed) return [];
  const tokens = searchTokens(typed);
  if (tokens.length === 0) return []; // rien que de la ponctuation : aucune fiche à retrouver
  let request = supabase.from(table).select("*");
  tokens.forEach((token) => {
    request = request.ilike("search_compact", `%${token}%`);
  });
  const { data, error } = await request.order("name").limit(limit * 3);
  if (error) {
    console.error(`${label}:`, error);
    return [];
  }
  return data
    .map((row, index) => ({ row, index, rank: searchRank(typed, row.search_text) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.row)
    .slice(0, limit);
}

export async function searchBrands(query, limit = 30) {
  const rows = await searchDirectoryByTokens("brands_directory", "searchBrands", query, limit);
  return rows.map(rowToBrand);
}

export async function searchBreweries(query, limit = 30) {
  const rows = await searchDirectoryByTokens("breweries_directory", "searchBreweries", query, limit);
  return rows.map(rowToBrewery);
}

export async function loadBreweriesByIds(ids) {
  if (!ids || ids.length === 0) return [];
  const { data, error } = await supabase.from("breweries_directory").select("*").in("id", ids);
  if (error) {
    console.error("loadBreweriesByIds:", error);
    return [];
  }
  // La base ne garantit aucun ordre pour un « in » : on rend les producteurs dans l'ordre des identifiants
  // demandés. Pour un produit, c'est l'ordre choisi dans la plateforme de gestion (producer_ids).
  const rank = new Map(ids.map((id, i) => [id, i]));
  return data.map(rowToBrewery).sort((a, b) => rank.get(a.id) - rank.get(b.id));
}

// Pour chaque marque, sa nationalité la plus fréquente parmi ses produits liés — une seule
// requête pour toutes les marques, au lieu de filtrer le répertoire complet marque par marque.
export async function loadBrandDominantNationalities() {
  const { data, error } = await supabase.rpc("get_brand_dominant_nationalities");
  if (error) {
    console.error("loadBrandDominantNationalities:", error);
    return {};
  }
  return Object.fromEntries(data.map((r) => [r.brand, COUNTRY_CODE_TO_LABEL[r.nationality] || r.nationality]));
}

// --- Répertoire des lieux côté serveur — même principe que le chantier "Produits". ---

export async function searchVenues(query, limit = 30) {
  const q = (query || "").trim();
  if (!q) return [];
  const { data, error } = await supabase.rpc("search_venues", { p_query: q, p_limit: limit });
  if (error) {
    console.error("searchVenues:", error);
    return [];
  }
  return data.map(rowToVenue);
}

export async function loadVenuesByIds(ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const { data, error } = await supabase.rpc("get_venues_by_ids", { p_ids: uniqueIds });
  if (error) {
    console.error("loadVenuesByIds:", error);
    return [];
  }
  return data.map(rowToVenue);
}

export async function loadVenueCountryCounts() {
  const { data, error } = await supabase.rpc("get_venue_country_counts");
  if (error) {
    console.error("loadVenueCountryCounts:", error);
    return {};
  }
  return Object.fromEntries(data.map((r) => [r.country, r.venue_count]));
}

export async function loadVenueCityCounts(country) {
  const { data, error } = await supabase.rpc("get_venue_city_counts", { p_country: country });
  if (error) {
    console.error("loadVenueCityCounts:", error);
    return {};
  }
  return Object.fromEntries(data.map((r) => [r.city, r.venue_count]));
}

export async function loadVenuesDirectoryPage({ country = null, city = null, query = null, page = 0, pageSize = 40 } = {}) {
  const { data, error } = await supabase.rpc("get_venues_page", { p_country: country, p_city: city, p_query: query, p_page: page, p_page_size: pageSize });
  if (error) {
    console.error("loadVenuesDirectoryPage:", error);
    return [];
  }
  return data.map(rowToVenue);
}

// "Mes Statistiques" — seuls les lieux ayant déjà des stats (visits > 0) nous intéressent ici,
// jamais besoin du répertoire complet pour ça.
export async function loadVenuesWithStats() {
  const { data, error } = await supabase.rpc("get_venues_with_stats");
  if (error) {
    console.error("loadVenuesWithStats:", error);
    return [];
  }
  return data.map(rowToVenue);
}

// --- Fondation statistiques — une vraie ligne par produit commandé, à côté du JSON de
// l'événement (inchangé). Voir bibamus-schema-round-orders.sql.

export async function recordRoundOrders(orders, { venueId, eventId, roundId, currency, paid = true }) {
  if (!orders || orders.length === 0) return;
  const { error } = await supabase.rpc("record_round_orders", {
    p_orders: orders,
    p_venue_id: venueId || null,
    p_event_id: eventId,
    p_round_id: roundId,
    p_currency: currency,
    p_paid: paid,
  });
  if (error) console.error("recordRoundOrders:", error);
}

// Système "Payé" — une tournée "sur la note" ne compte comme dépense réelle qu'une fois
// effectivement réglée (par vous ou par un tiers), pas dès la commande.
export async function markRoundPaid(roundId, paid = true) {
  const { error } = await supabase.rpc("mark_round_paid", { p_round_id: roundId, p_paid: paid });
  if (error) console.error("markRoundPaid:", error);
}

export async function recordPartialPayment(eventId, amount) {
  const { error } = await supabase.rpc("record_partial_payment", { p_event_id: eventId, p_amount: amount });
  if (error) console.error("recordPartialPayment:", error);
}

export async function deleteRoundOrders(roundId) {
  const { error } = await supabase.rpc("delete_round_orders", { p_round_id: roundId });
  if (error) console.error("deleteRoundOrders:", error);
}

export async function deleteRoundOrdersByEvent(eventId) {
  const { error } = await supabase.rpc("delete_round_orders_by_event", { p_event_id: eventId });
  if (error) console.error("deleteRoundOrdersByEvent:", error);
}

// Pourboires — n'existent (côté UI) que sur une tournée déjà réglée directement, jamais sur une
// tournée sur la note.
export async function recordRoundTip(roundId, venueId, eventId, bibroCode, amount) {
  if (!amount || amount <= 0) return;
  const { error } = await supabase.rpc("record_round_tip", { p_round_id: roundId, p_venue_id: venueId || null, p_event_id: eventId, p_bibro_code: bibroCode, p_amount: amount });
  if (error) console.error("recordRoundTip:", error);
}

export async function deleteRoundTip(roundId) {
  const { error } = await supabase.rpc("delete_round_tip", { p_round_id: roundId });
  if (error) console.error("deleteRoundTip:", error);
}

export async function deleteRoundTipsByEvent(eventId) {
  const { error } = await supabase.rpc("delete_round_tips_by_event", { p_event_id: eventId });
  if (error) console.error("deleteRoundTipsByEvent:", error);
}

export async function loadMyTipsTotal(since, until) {
  const { data, error } = await supabase.rpc("get_my_tips_total", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyTipsTotal:", error);
    return 0;
  }
  return data || 0;
}

export async function loadMyTipsByVenue(since, until, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_tips_by_venue", {
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
    p_limit: limit,
  });
  if (error) {
    console.error("loadMyTipsByVenue:", error);
    return [];
  }
  return data.map((r) => ({ venueId: r.venue_id, value: r.value }));
}

export async function loadMyTipsByMonth(months = 6) {
  const { data, error } = await supabase.rpc("get_my_tips_by_month", { p_months: months });
  if (error) {
    console.error("loadMyTipsByMonth:", error);
    return [];
  }
  return data.map((r) => ({ monthStart: r.month_start, total: r.total }));
}

// --- Mes Statistiques — reconstruites sur la vraie consommation (round_orders +
// solo_checkins + drink_checkins), avec une période libre (since/until en Date, ou null = depuis
// toujours).

export async function loadMyStatsOverview(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_stats_overview", {
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadMyStatsOverview:", error);
    return { visits: 0, drinksOrdered: 0, moneyEuro: 0, moneyJeton: 0, calories: 0, distinctDrinks: 0, distinctVenues: 0 };
  }
  const row = data[0] || {};
  return {
    visits: row.visits || 0,
    drinksOrdered: row.drinks_ordered || 0,
    moneyEuro: row.money_euro || 0,
    moneyJeton: row.money_jeton || 0,
    calories: row.calories || 0,
    distinctDrinks: row.distinct_drinks || 0,
    distinctVenues: row.distinct_venues || 0,
  };
}

// §4 — Tes habitudes. topWeekday suit la convention PostgreSQL (0 = dimanche), traduit côté
// composant. Chaque champ peut être null si pas assez de données.
export async function loadMyHabits(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_habits", {
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadMyHabits:", error);
    return { topWeekday: null, topHour: null, topMonth: null, avgDrinksPerOuting: null };
  }
  const row = data[0] || {};
  return { topWeekday: row.top_weekday, topHour: row.top_hour, topMonth: row.top_month, avgDrinksPerOuting: row.avg_drinks_per_outing };
}

// §5 — Boissons.
export async function loadMyCategoryRanking(since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_category_ranking", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null, p_limit: limit });
  if (error) {
    console.error("loadMyCategoryRanking:", error);
    return [];
  }
  return data.map((r) => ({ category: r.category, quantity: r.quantity }));
}

export async function loadMyBeerStyleRanking(since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_beer_style_ranking", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null, p_limit: limit });
  if (error) {
    console.error("loadMyBeerStyleRanking:", error);
    return [];
  }
  return data.map((r) => ({ style: r.style, quantity: r.quantity }));
}

export async function loadMyBrandRanking(since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_brand_ranking", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null, p_limit: limit });
  if (error) {
    console.error("loadMyBrandRanking:", error);
    return [];
  }
  return data.map((r) => ({ brand: r.brand, quantity: r.quantity }));
}

export async function loadMyBreweryRanking(since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_brewery_ranking", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null, p_limit: limit });
  if (error) {
    console.error("loadMyBreweryRanking:", error);
    return [];
  }
  return data.map((r) => ({ brewery: r.brewery, quantity: r.quantity }));
}

export async function loadMyNewDrinksCount(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_new_drinks_count", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyNewDrinksCount:", error);
    return 0;
  }
  return data || 0;
}

export async function loadMyDrinkPriceStats(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_drink_price_stats", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyDrinkPriceStats:", error);
    return { avgPrice: null, maxPrice: null, maxPriceDrinkId: null };
  }
  const row = data[0] || {};
  return { avgPrice: row.avg_price, maxPrice: row.max_price, maxPriceDrinkId: row.max_price_drink_id };
}

export async function loadMyDrinkCalorieStats(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_drink_calorie_stats", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyDrinkCalorieStats:", error);
    return { avgCalories: null, maxCalories: null, maxCaloriesDrinkId: null };
  }
  const row = data[0] || {};
  return { avgCalories: row.avg_calories, maxCalories: row.max_calories, maxCaloriesDrinkId: row.max_calories_drink_id };
}

// Stats d'un AUTRE Bibax (réglage "Mes Statistiques" dans Confidentialité) — chaque fonction
// renvoie un objet vide si la personne n'a pas activé le partage de cette catégorie, jamais une
// erreur : l'absence de données ici veut dire "rien à montrer", pas "ça a échoué".
export async function loadBibaxStatsOverview(userId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_bibax_stats_overview", { p_user_id: userId, p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadBibaxStatsOverview:", error);
    return null;
  }
  const row = data[0];
  if (!row) return null;
  return { visits: row.visits, drinksOrdered: row.drinks_ordered, distinctDrinks: row.distinct_drinks, distinctVenues: row.distinct_venues };
}

export async function loadBibaxStatsRecords(userId) {
  const { data, error } = await supabase.rpc("get_bibax_stats_records", { p_user_id: userId });
  if (error) {
    console.error("loadBibaxStatsRecords:", error);
    return null;
  }
  const row = data[0];
  if (!row) return null;
  return {
    mostVisitedVenueId: row.most_visited_venue_id,
    mostVisitedVenueCount: row.most_visited_venue_count,
    maxDrinksPerOuting: row.max_drinks_per_outing,
    maxDistinctDrinksPerOuting: row.max_distinct_drinks_per_outing,
    maxVenuesPerDay: row.max_venues_per_day,
    bestMonthYear: row.best_month_year,
    bestMonthMonth: row.best_month_month,
    bestMonthDrinks: row.best_month_drinks,
    longestStreakDays: row.longest_streak_days,
  };
}

export async function loadBibaxStatsDrinks(userId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_bibax_stats_drinks", { p_user_id: userId, p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadBibaxStatsDrinks:", error);
    return null;
  }
  const row = data[0];
  if (!row) return null;
  // La base rend le code technique du type de produit (ex. « bieres_cidres ») : traduit ici en libellé, comme partout.
  const category = row.top_category ? DRINK_TYPE_CODE_TO_LABEL[row.top_category] || row.top_category : row.top_category;
  return { topDrinkId: row.top_drink_id, topDrinkCount: row.top_drink_count, topCategory: category, topCategoryCount: row.top_category_count };
}

export async function loadBibaxStatsVenues(userId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_bibax_stats_venues", { p_user_id: userId, p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadBibaxStatsVenues:", error);
    return null;
  }
  const row = data[0];
  if (!row) return null;
  // La base rend le code technique du type d'établissement (comme pour le type de produit plus haut) : traduit ici en nom, avec
  // les noms de la plateforme de gestion (type renommé ou ajouté). Sans nom connu, un code « perso_… » n'est jamais montré tel quel.
  let topVenueType = row.top_venue_type;
  if (topVenueType) {
    const lists = await loadVenueListsOnce();
    if (lists) registerVenueTypeNames(lists[VENUE_TYPE_LIST_KEY].rows);
    topVenueType = venueTypeDisplayName(topVenueType);
  }
  return { topVenueId: row.top_venue_id, topVenueCount: row.top_venue_count, distinctCities: row.distinct_cities, topVenueType, topVenueTypeCount: row.top_venue_type_count };
}

export async function loadBibaxStatsSocial(userId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_bibax_stats_social", { p_user_id: userId, p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadBibaxStatsSocial:", error);
    return null;
  }
  const row = data[0];
  if (!row) return null;
  return { distinctBibaxCount: row.distinct_bibax_count, avgPeoplePerOuting: row.avg_people_per_outing };
}



// §6 — Lieux.
export async function loadMyVenueTypeRanking(since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_venue_type_ranking", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null, p_limit: limit });
  if (error) {
    console.error("loadMyVenueTypeRanking:", error);
    return [];
  }
  return data.map((r) => ({ venueType: r.venue_type, quantity: r.quantity }));
}

export async function loadMyCityCountryStats(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_city_country_stats", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyCityCountryStats:", error);
    return { distinctCities: 0, distinctCountries: 0 };
  }
  const row = data[0] || {};
  return { distinctCities: row.distinct_cities || 0, distinctCountries: row.distinct_countries || 0 };
}

export async function loadMyNewVenuesCount(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_new_venues_count", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyNewVenuesCount:", error);
    return 0;
  }
  return data || 0;
}

export async function loadMyVenueSpendAvg(since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_venue_spend_avg", { p_since: since ? since.toISOString() : null, p_until: until ? until.toISOString() : null });
  if (error) {
    console.error("loadMyVenueSpendAvg:", error);
    return null;
  }
  return data;
}

// §8 — Dépenses. Toujours les p_months derniers mois, sans lien avec la période sélectionnée
// dans l'écran (l'évolution a besoin de sa propre fenêtre temporelle glissante).
export async function loadMyMonthlySpending(months = 6) {
  const { data, error } = await supabase.rpc("get_my_monthly_spending", { p_months: months });
  if (error) {
    console.error("loadMyMonthlySpending:", error);
    return [];
  }
  return data.map((r) => ({ year: r.year, month: r.month, totalEuro: r.total_euro }));
}

// §9 — Tes records. Toujours sur tout l'historique (pas lié à la période sélectionnée sur
// l'écran) — un record se bat sur la durée, pas sur une fenêtre de temps arbitraire.
export async function loadMyExtraRecords() {
  const { data, error } = await supabase.rpc("get_my_extra_records");
  if (error) {
    console.error("loadMyExtraRecords:", error);
    return { maxDrinksPerOuting: null, maxDistinctDrinksPerOuting: null, maxVenuesPerDay: null, bestMonthYear: null, bestMonthMonth: null, bestMonthDrinks: null, longestStreakDays: null };
  }
  const row = data[0] || {};
  return {
    maxDrinksPerOuting: row.max_drinks_per_outing,
    maxDistinctDrinksPerOuting: row.max_distinct_drinks_per_outing,
    maxVenuesPerDay: row.max_venues_per_day,
    bestMonthYear: row.best_month_year,
    bestMonthMonth: row.best_month_month,
    bestMonthDrinks: row.best_month_drinks,
    longestStreakDays: row.longest_streak_days,
  };
}

// §11 — "Ton année Bibamus" (Wrapped) — le détail mois par mois d'une année précise choisie par
// la personne, pour trouver son "mois de folie" dans CETTE année-là (pas tout temps).
export async function loadMyMonthlyDrinks(year) {
  const { data, error } = await supabase.rpc("get_my_monthly_drinks", { p_year: year });
  if (error) {
    console.error("loadMyMonthlyDrinks:", error);
    return [];
  }
  return data.map((r) => ({ month: r.month, quantity: r.quantity }));
}



// metric: "visits" | "spend_euro" | "spend_jeton" | "calories"
export async function loadMyVenueRanking(metric, since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_venue_ranking", {
    p_metric: metric,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
    p_limit: limit,
  });
  if (error) {
    console.error("loadMyVenueRanking:", error);
    return [];
  }
  return data.map((r) => ({ venueId: r.venue_id, value: r.value }));
}

// Stats pour un seul lieu précis — utilisé pour les blocs dédiés "@Home"/"@Event", qui ne sont
// pas garantis d'apparaître dans le classement général (limité aux N premiers lieux).
export async function loadMyVenueStats(venueId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_venue_stats", {
    p_venue_id: venueId,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadMyVenueStats:", error);
    return null;
  }
  const row = data?.[0];
  return row ? { visits: row.visits, spendEuro: row.spend_euro, spendJeton: row.spend_jeton } : null;
}

// metric: "count" | "spend_euro" | "spend_jeton" | "calories"
export async function loadMyDrinkRanking(metric, since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_drink_ranking", {
    p_metric: metric,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
    p_limit: limit,
  });
  if (error) {
    console.error("loadMyDrinkRanking:", error);
    return [];
  }
  return data.map((r) => ({ drinkId: r.drink_id, value: r.value }));
}

// Dérivés (bières : Mazout, Tango… ; spiritueux : Coca, Tonic…) les plus pris par la personne connectée : nombre de verres par dérivé, les deux listes réunies (fonction
// get_my_derivative_ranking, depuis le 2026-11-06). Seuls les dérivés encore présents dans la liste de la gestion y figurent ;
// le verre compte aussi, comme toujours, pour son produit de base. Un échec de lecture rend une liste vide (la carte est alors masquée).
export async function loadMyDerivativeRanking(since = null, until = null, limit = 10) {
  const { data, error } = await supabase.rpc("get_my_derivative_ranking", {
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
    p_limit: limit,
  });
  if (error) {
    console.error("loadMyDerivativeRanking:", error);
    return [];
  }
  return (data || []).map((r) => ({ code: r.code, name: r.name, value: r.value }));
}

// --- Stats publiques sur les fiches — jamais d'argent ici (réservé propriétaire/admin),
// uniquement des quantités, tous utilisateurs confondus.

export async function loadVenueTopDrinks(venueId, since = null, until = null, limit = 5) {
  const { data, error } = await supabase.rpc("get_venue_top_drinks", {
    p_venue_id: venueId,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
    p_limit: limit,
  });
  if (error) {
    console.error("loadVenueTopDrinks:", error);
    return [];
  }
  return data.map((r) => ({ drinkId: r.drink_id, quantity: r.quantity }));
}

export async function loadDrinkGlobalStats(drinkId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_drink_global_stats", {
    p_drink_id: drinkId,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadDrinkGlobalStats:", error);
    return 0;
  }
  return data[0]?.quantity || 0;
}

// Nombre total de checks sur ce produit, tous les utilisateurs de Bibamus confondus, tout temps
// confondu — chaque check compte, publié ou non sur BibaPulse (voir drink_checkins).
export async function loadDrinkTotalChecks(drinkId) {
  const { data, error } = await supabase.rpc("get_drink_total_checks", { p_drink_id: drinkId });
  if (error) {
    console.error("loadDrinkTotalChecks:", error);
    return 0;
  }
  return data || 0;
}

// Nombre de PERSONNES DIFFÉRENTES qui ont checké ce produit, tous les utilisateurs de Bibamus confondus
// (une personne qui l'a checké dix fois compte pour une seule). Renvoie null si la lecture échoue : la carte
// « Checks uniques » affiche alors un tiret, jamais un faux 0.
export async function loadDrinkUniqueCheckers(drinkId) {
  const { data, error } = await supabase.rpc("get_drink_unique_checkers", { p_drink_id: drinkId });
  if (error || typeof data !== "number") {
    console.error("loadDrinkUniqueCheckers:", error || "réponse inattendue");
    return null;
  }
  return data;
}

// « Ton historique avec ce produit » (onglet Biba360) : MES consommations de ce produit, tous mes verres confondus
// (checks, BibaSolo, salons — la vue consumption_events) : le nombre total, la date de la première et de la dernière,
// mes 5 lieux les plus fréquents (un identifiant de lieu, ou « @home » / « @event ») et le nombre de lieux différents.
// Le serveur ne rend que MES lignes. Renvoie null si la lecture échoue ou si la réponse est inattendue : la carte ne
// s'affiche alors pas.
export async function loadMyDrinkHistory(drinkId) {
  const { data, error } = await supabase.rpc("get_my_drink_history", { p_drink_id: drinkId });
  if (error || !data || typeof data !== "object" || Array.isArray(data) || !Number.isInteger(data.total) || !Array.isArray(data.venues)) {
    console.error("loadMyDrinkHistory:", error || "réponse inattendue");
    return null;
  }
  const venues = data.venues
    .filter((v) => v && typeof v.venue_id === "string" && Number.isInteger(v.n))
    .map((v) => ({ venueId: v.venue_id, count: v.n }));
  return {
    total: data.total,
    firstAt: data.first_at || null,
    lastAt: data.last_at || null,
    venues,
    venuesTotal: Number.isInteger(data.venues_total) ? data.venues_total : venues.length,
  };
}

// Onglet Biba360 d'une fiche produit : les checks de MES Bibax sur ce produit. Le serveur ne rend que les
// Bibax dont le lien est confirmé ET qui partagent leurs statistiques « Boissons » (Sécurité > Mes statistiques),
// ceux qui ont fait au moins un check, du plus grand nombre au plus petit. Renvoie null si la lecture échoue
// (pour ne pas confondre une erreur avec « aucun Bibax n'a checké ce produit »).
export async function loadMyBibaxDrinkChecks(drinkId) {
  const { data, error } = await supabase.rpc("get_my_bibax_drink_checks", { p_drink_id: drinkId });
  if (error || !Array.isArray(data)) {
    console.error("loadMyBibaxDrinkChecks:", error || "réponse inattendue");
    return null;
  }
  return data.map((r) => ({
    userId: r.user_id,
    name: r.name,
    lastName: r.last_name,
    nickname: r.nickname,
    avatarUrl: r.avatar_url,
    checkCount: r.check_count,
  }));
}

// « Notes » (onglet Biba360) : la moyenne des notes que MES Bibax ont données à ce produit, et leur nombre. Seuls comptent les
// Bibax confirmés qui partagent « Boissons » (même règle que la liste « Tes Bibax qui ont checké ce produit »). Rend
// { average, count } (average vaut null quand count vaut 0), ou null si la lecture échoue ou si la réponse est inattendue : on ne
// confond pas une erreur avec « aucun Bibax n'a noté ce produit ».
export async function loadMyBibaxDrinkRating(drinkId) {
  const { data, error } = await supabase.rpc("get_my_bibax_drink_rating", { p_drink_id: drinkId });
  if (error || !Array.isArray(data) || data.length !== 1 || !data[0]) {
    console.error("loadMyBibaxDrinkRating:", error || "réponse inattendue");
    return null;
  }
  const { rating_avg: avg, rating_count: count } = data[0];
  if (!Number.isInteger(count) || count < 0) {
    console.error("loadMyBibaxDrinkRating: nombre d'avis inattendu", count);
    return null;
  }
  if (count === 0) return { average: null, count: 0 };
  if (typeof avg !== "number" || !isFinite(avg) || avg < 0 || avg > 5) {
    console.error("loadMyBibaxDrinkRating: moyenne inattendue", avg);
    return null;
  }
  return { average: avg, count };
}

// --- Notes des Marques et des Producteurs (étoiles sur 5, au quart d'étoile, comme les produits) ---
// Les notes sont gardées dans des tables fermées (brand_ratings, producer_ratings) : l'app n'y accède que par les fonctions serveur
// ci-dessous (scripts bibamus-sql-notes-marques-1-table, -2-fonctions et -3-note-de-mes-bibax ; bibamus-sql-notes-producteurs-1-table-et-fonctions
// et -2-note-de-mes-bibax). On ne peut noter une marque ou un producteur qu'après avoir enregistré un verre d'un de ses produits (check de
// fiche ou d'accueil, ou journal BibaSolo) : la lecture dit si c'est le cas (canRate).

// Lecture « résumé » (bannière de la couverture et carte « Notes ») : { average, count, myRating, canRate }. average vaut null quand count
// vaut 0 ; myRating vaut null si je n'ai pas noté ; canRate dit si j'ai le droit de noter. Rend null si la lecture échoue ou si la
// réponse est inattendue : on ne confond pas une erreur avec « aucune note ».
async function loadEntityRatingSummary(label, rpcName, paramName, entityId) {
  const { data, error } = await supabase.rpc(rpcName, { [paramName]: entityId });
  if (error || !Array.isArray(data) || data.length !== 1 || !data[0]) {
    console.error(`${label}:`, error || "réponse inattendue");
    return null;
  }
  const { rating_avg: avg, rating_count: count, my_rating: mine, can_rate: canRate } = data[0];
  if (!Number.isInteger(count) || count < 0) {
    console.error(`${label}: nombre d'avis inattendu`, count);
    return null;
  }
  if (count > 0 && (typeof avg !== "number" || !isFinite(avg) || avg < 0 || avg > 5)) {
    console.error(`${label}: moyenne inattendue`, avg);
    return null;
  }
  const myRating = mine == null ? null : Number(mine);
  if (myRating !== null && (!isFinite(myRating) || myRating < 0.25 || myRating > 5)) {
    console.error(`${label}: ma note inattendue`, mine);
    return null;
  }
  return { average: count > 0 ? avg : null, count, myRating, canRate: canRate === true };
}

// Ligne « Bibax » de la carte « Notes » : la moyenne des notes de MES Bibax (confirmés, qui partagent « Boissons ») et leur nombre.
// Même forme et mêmes précautions que loadMyBibaxDrinkRating : { average, count } ou null si la lecture échoue.
async function loadMyBibaxEntityRating(label, rpcName, paramName, entityId) {
  const { data, error } = await supabase.rpc(rpcName, { [paramName]: entityId });
  if (error || !Array.isArray(data) || data.length !== 1 || !data[0]) {
    console.error(`${label}:`, error || "réponse inattendue");
    return null;
  }
  const { rating_avg: avg, rating_count: count } = data[0];
  if (!Number.isInteger(count) || count < 0) {
    console.error(`${label}: nombre d'avis inattendu`, count);
    return null;
  }
  if (count === 0) return { average: null, count: 0 };
  if (typeof avg !== "number" || !isFinite(avg) || avg < 0 || avg > 5) {
    console.error(`${label}: moyenne inattendue`, avg);
    return null;
  }
  return { average: avg, count };
}

// Noter (ou remplacer sa note) / retirer MA note : true si l'enregistrement a réussi, false sinon (erreur consignée dans la console).
// Le serveur refuse une note hors de 0,25 à 5 (au quart d'étoile) et une personne qui n'a checké aucun produit de la fiche.
async function rateMyEntity(label, rpcName, paramName, entityId, rating) {
  const { error } = await supabase.rpc(rpcName, { [paramName]: entityId, p_rating: rating });
  if (error) {
    console.error(`${label}:`, error);
    return false;
  }
  return true;
}
async function unrateMyEntity(label, rpcName, paramName, entityId) {
  const { error } = await supabase.rpc(rpcName, { [paramName]: entityId });
  if (error) {
    console.error(`${label}:`, error);
    return false;
  }
  return true;
}

export const loadBrandRatingSummary = (brandId) => loadEntityRatingSummary("loadBrandRatingSummary", "get_brand_rating_summary", "p_brand_id", brandId);
export const loadMyBibaxBrandRating = (brandId) => loadMyBibaxEntityRating("loadMyBibaxBrandRating", "get_my_bibax_brand_rating", "p_brand_id", brandId);
export const rateMyBrand = (brandId, rating) => rateMyEntity("rateMyBrand", "rate_my_brand", "p_brand_id", brandId, rating);
export const unrateMyBrand = (brandId) => unrateMyEntity("unrateMyBrand", "unrate_my_brand", "p_brand_id", brandId);

export const loadProducerRatingSummary = (producerId) => loadEntityRatingSummary("loadProducerRatingSummary", "get_producer_rating_summary", "p_producer_id", producerId);
export const loadMyBibaxProducerRating = (producerId) => loadMyBibaxEntityRating("loadMyBibaxProducerRating", "get_my_bibax_producer_rating", "p_producer_id", producerId);
// Lieux : la ligne « Bibax » de la carte « Notes » de l'onglet Biba360 d'une fiche Lieu — la moyenne des appréciations (paliers 1 à 5) de MES Bibax, et leur nombre. La fonction SQL (créée le 2026-11-21, même forme que
// celle des producteurs, réglage de partage « Lieux ») ; si la lecture échoue ou si aucun Bibax n'a apprécié, la ligne montre un tiret.
export const loadMyBibaxVenueRating = (venueId) => loadMyBibaxEntityRating("loadMyBibaxVenueRating", "get_my_bibax_venue_rating", "p_venue_id", venueId);
export const rateMyProducer = (producerId, rating) => rateMyEntity("rateMyProducer", "rate_my_producer", "p_producer_id", producerId, rating);
export const unrateMyProducer = (producerId) => unrateMyEntity("unrateMyProducer", "unrate_my_producer", "p_producer_id", producerId);

// « Où ce produit est le plus consommé ? » (onglet Biba360) : jusqu'à 5 lieux de l'annuaire, du plus au moins consommé,
// avec le nombre de consommations (la vue consumption_events : checks, BibaSolo, salons). Le serveur n'envoie jamais les
// lieux rapides « @home » / « @event », ni les verres sans lieu — on les écarte quand même ici : un « @… » n'est pas un
// lieu qu'on peut demander ou ouvrir. Renvoie null si la lecture échoue : on ne confond pas une erreur avec « aucun lieu ».
async function loadDrinkVenueRanking(rpcName, drinkId) {
  const { data, error } = await supabase.rpc(rpcName, { p_drink_id: drinkId });
  if (error || !Array.isArray(data)) {
    console.error(`${rpcName}:`, error || "réponse inattendue");
    return null;
  }
  return data
    .filter((r) => r && typeof r.venue_id === "string" && !r.venue_id.startsWith("@") && Number.isInteger(r.check_count))
    .map((r) => ({ venueId: r.venue_id, count: r.check_count }));
}

// Classement « Tout le monde » : tous les utilisateurs de l'app, en chiffres anonymes (un lieu n'est listé qu'à partir de
// 2 personnes différentes — règle appliquée par le serveur).
export function loadDrinkTopVenues(drinkId) {
  return loadDrinkVenueRanking("get_drink_top_venues", drinkId);
}

// Classement « Mes Bibax » : seulement mes Bibax confirmés, non bloqués, qui partagent à la fois leurs statistiques
// « Boissons » et « Lieux » (Sécurité > Mes statistiques) — règle appliquée par le serveur. Jamais le nom d'un Bibax.
export function loadMyBibaxDrinkVenues(drinkId) {
  return loadDrinkVenueRanking("get_my_bibax_drink_venues", drinkId);
}

// « Évolution des Checks » (onglet Biba360) : les quatre séries de la courbe, d'un seul appel — 7 et 30 jours (un point par jour),
// 12 mois et tout l'historique (un point par mois), tous les utilisateurs confondus, tous les verres (checks, BibaSolo, salons).
// Rend { d7, d30, m12, all }, chacune une liste { date: "AAAA-MM-JJ", count } du plus ancien au plus récent (les creux valent 0), ou
// null si la lecture échoue ou si la réponse est inattendue. Une réponse vide (moins de 2 personnes ont consommé ce produit)
// donne quatre listes vides : l'écran n'affiche alors rien.
const EVOLUTION_LENGTHS = { d7: 7, d30: 30, m12: 12 };
export async function loadDrinkEvolution(drinkId) {
  const { data, error } = await supabase.rpc("get_drink_evolution", { p_drink_id: drinkId });
  if (error || !Array.isArray(data)) {
    console.error("loadDrinkEvolution:", error || "réponse inattendue");
    return null;
  }
  const out = { d7: [], d30: [], m12: [], all: [] };
  for (const r of data) {
    if (!r || !Object.prototype.hasOwnProperty.call(out, r.period) || typeof r.bucket !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.bucket) || !Number.isInteger(r.check_count) || r.check_count < 0) {
      console.error("loadDrinkEvolution: ligne inattendue", r);
      return null;
    }
    out[r.period].push({ date: r.bucket, count: r.check_count });
  }
  for (const k of Object.keys(out)) {
    out[k].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (out[k].some((p, i) => i > 0 && p.date === out[k][i - 1].date)) {
      console.error("loadDrinkEvolution: dates en double", k);
      return null;
    }
  }
  const empty = Object.values(out).every((l) => l.length === 0);
  const complete = Object.entries(EVOLUTION_LENGTHS).every(([k, len]) => out[k].length === len) && out.all.length > 0;
  if (!empty && !complete) {
    console.error("loadDrinkEvolution: séries incomplètes");
    return null;
  }
  return out;
}

export async function loadMyStatsForVenue(venueId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_my_stats_for_venue", {
    p_venue_id: venueId,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadMyStatsForVenue:", error);
    return { visits: 0, drinksOrdered: 0 };
  }
  const row = data[0] || {};
  return { visits: row.visits || 0, drinksOrdered: row.drinks_ordered || 0 };
}

// --- Chiffre d'affaires / prix moyen — réservé aux admins pour l'instant (vérifié aussi côté
// base, pas seulement ici). Retourne null si la personne n'est pas admin ou si rien à afficher —
// jamais une erreur bruyante, ces écrans doivent rester silencieux pour un utilisateur normal.

function parseRevenueRow(data) {
  const row = data?.[0];
  if (!row) return null;
  return { totalEuro: row.total_euro || 0, totalJeton: row.total_jeton || 0, avgPriceEuro: row.avg_price_euro, orderCount: row.order_count || 0 };
}

export async function loadVenueRevenueStats(venueId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_venue_revenue_stats", {
    p_venue_id: venueId,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadVenueRevenueStats:", error);
    return null;
  }
  return parseRevenueRow(data);
}

export async function loadDrinkRevenueStats(drinkId, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_drink_revenue_stats", {
    p_drink_id: drinkId,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadDrinkRevenueStats:", error);
    return null;
  }
  return parseRevenueRow(data);
}

export async function loadBrandRevenueStats(brand, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_brand_revenue_stats", {
    p_brand: brand,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadBrandRevenueStats:", error);
    return null;
  }
  return parseRevenueRow(data);
}

export async function loadBreweryRevenueStats(brewery, since = null, until = null) {
  const { data, error } = await supabase.rpc("get_brewery_revenue_stats", {
    p_brewery: brewery,
    p_since: since ? since.toISOString() : null,
    p_until: until ? until.toISOString() : null,
  });
  if (error) {
    console.error("loadBreweryRevenueStats:", error);
    return null;
  }
  return parseRevenueRow(data);
}


export async function createDrink(drink) {
  const { data, error } = await supabase.from("drinks_directory").insert(drinkToRow(drink)).select().single();
  if (error) {
    console.error("createDrink:", error);
    return null;
  }
  return rowToDrink(data);
}

// Même chose que createDrink, mais sans relire la ligne après écriture — nécessaire pour un
// produit créé avec status "draft" : la vraie règle de lecture n'autorise que
// to_process/to_fix/complete, donc la relecture automatique de .select().single() échoue
// avec une vraie erreur RLS même quand l'écriture elle-même a réussi. L'appelant doit déjà
// connaître l'id (il le génère lui-même) puisque rien n'est retourné ici.
export async function createDrinkQuiet(drink) {
  const { error } = await supabase.from("drinks_directory").insert(drinkToRow(drink));
  if (error) {
    console.error("createDrinkQuiet:", error);
    return false;
  }
  return true;
}

export async function updateDrink(id, patch) {
  const { error } = await supabase.from("drinks_directory").update(drinkToRow(patch, true)).eq("id", id);
  if (error) console.error("updateDrink:", error);
}

// Noter un produit : MA note s'enregistre par deux fonctions serveur (script bibamus-sql-notes-1-enregistrer-sa-note.sql) et non
// plus en modifiant directement la fiche du produit : pour une fiche « complete », le serveur ignore cette modification (sans
// erreur) quand elle vient d'un compte normal, et la note disparaissait au rafraîchissement. Les fonctions ne touchent que
// l'entrée de la personne connectée (jamais celles des autres). Rendent true si l'enregistrement a réussi, false sinon (erreur
// consignée dans la console) : l'écran garde sa note affichée dans les deux cas.
export async function rateMyDrink(drinkId, rating) {
  const { error } = await supabase.rpc("rate_my_drink", { p_drink_id: drinkId, p_rating: rating });
  if (error) {
    console.error("rateMyDrink:", error);
    return false;
  }
  return true;
}

// Retire MA note de ce produit (sa date et mes modes goûtés avec elle).
export async function unrateMyDrink(drinkId) {
  const { error } = await supabase.rpc("unrate_my_drink", { p_drink_id: drinkId });
  if (error) {
    console.error("unrateMyDrink:", error);
    return false;
  }
  return true;
}

export async function deleteDrink(id) {
  const { error } = await supabase.from("drinks_directory").delete().eq("id", id);
  if (error) console.error("deleteDrink:", error);
}

// Variantes de conditionnement d'un produit (contenant + volume + code-barre) — même vraie
// table que côté admin (drink_barcodes), copiées fidèlement pour rester cohérentes.
function rowToVariant(row) {
  return {
    id: row.id,
    drinkId: row.product_id,
    barcode: row.barcode,
    container: row.container,
    volumeMl: row.volume_ml,
    marketCountry: row.market_country,
    verified: !!row.verified,
  };
}

export async function loadDrinkVariants(drinkId) {
  const { data, error } = await supabase.from("drink_barcodes").select("*").eq("product_id", drinkId).order("created_at");
  if (error) {
    console.error("loadDrinkVariants:", error);
    return [];
  }
  return data.map(rowToVariant);
}

// Même écriture que createDrinkVariant, mais qui RENDORT l'erreur au lieu de l'avaler : l'assistant
// d'ajout de produit en a besoin pour dire à l'utilisateur pourquoi un code-barre n'a pas été
// enregistré (déjà pris par un autre produit, droits insuffisants...) — avant, ce refus était
// ignoré, le produit se créait normalement et seul le code-barre disparaissait, sans un mot.
export async function createDrinkVariantChecked({ drinkId, container, volumeMl, barcode, marketCountry }) {
  const row = {
    id: `variant-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    product_id: drinkId,
    container: container || null,
    volume_ml: volumeMl || null,
    barcode: barcode || null,
    market_country: marketCountry || null,
    verified: false,
  };
  const { data, error } = await supabase.from("drink_barcodes").insert(row).select().single();
  if (error) {
    console.error("createDrinkVariant:", error);
    return { error };
  }
  return { variant: rowToVariant(data) };
}

export async function createDrinkVariant(args) {
  const { variant } = await createDrinkVariantChecked(args);
  return variant || null;
}

export async function updateDrinkVariantChecked(id, { container, volumeMl, barcode, marketCountry }) {
  const patch = { container: container || null, volume_ml: volumeMl || null, barcode: barcode || null, market_country: marketCountry || null };
  const { error } = await supabase.from("drink_barcodes").update(patch).eq("id", id);
  if (error) {
    console.error("updateDrinkVariant:", error);
    return { error };
  }
  return { ok: true };
}

export async function updateDrinkVariant(id, fields) {
  await updateDrinkVariantChecked(id, fields);
}

export async function deleteDrinkVariant(id) {
  const { error } = await supabase.from("drink_barcodes").delete().eq("id", id);
  if (error) console.error("deleteDrinkVariant:", error);
}

// bibamus-admin stocke le type de produit sous forme de code technique stable (chantier
// multilingue) — ex. "bieres_cidres" — alors que l'app grand public affiche et compare encore
// sur le libellé français. Cette correspondance traduit à la frontière, dans les deux sens,
// pour que les deux applications restent d'accord sur la valeur réellement stockée.
const DRINK_TYPE_CODE_TO_LABEL = {
  bieres_cidres: "Bières & Cidres",
  vins_bulles: "Vins & Bulles",
  spiritueux: "Spiritueux",
  cocktails_mocktails: "Cocktails / Mocktails",
  softs_eaux: "Softs & Eaux",
  boissons_chaudes: "Boissons chaudes",
  snacks: "Snacks",
  generiques: "Génériques",
};
const DRINK_TYPE_LABEL_TO_CODE = Object.fromEntries(Object.entries(DRINK_TYPE_CODE_TO_LABEL).map(([code, label]) => [label, code]));

function rowToDrink(row) {
  return {
    id: row.id,
    name: row.name,
    type: DRINK_TYPE_CODE_TO_LABEL[row.type] || row.type,
    beverageSubtype: row.beverage_subtype,
    hasCaffeine: row.has_caffeine ?? null,
    defaultVolumeCl: row.default_volume_cl,
    defaultServingMode: row.default_serving_mode,
    defaultPriceEuro: row.default_price_euro,
    defaultPriceJeton: row.default_price_jeton,
    servesAsShot: !!row.serves_as_shot,
    defaultAsShot: !!row.default_as_shot,
    defaultShotVolumeCl: row.default_shot_volume_cl,
    defaultShotServingMode: row.default_shot_serving_mode,
    defaultShotPriceEuro: row.default_shot_price_euro,
    defaultShotPriceJeton: row.default_shot_price_jeton,
    brewery: row.brewery,
    brand: row.brand,
    brandId: row.brand_id,
    producerIds: row.producer_ids || [],
    nationality: COUNTRY_CODE_TO_LABEL[row.nationality] || row.nationality,
    originRegion: row.origin_region,
    originCity: row.origin_city,
    launchYear: row.launch_year,
    ibu: row.ibu,
    colorEbc: row.color_ebc,
    styles: row.styles || [],
    abv: row.abv,
    kcalPer100ml: row.kcal_per_100ml,
    volumeCl: row.volume_cl,
    glutenFree: row.gluten_free,
    bio: row.bio,
    characteristics: row.characteristics || [],
    servingMode: row.serving_mode,
    beerTags: row.beer_tags || [],
    aliases: row.aliases || [],
    alternateName: row.alternate_name,
    translations: row.translations || [],
    status: row.status,
    certificationLevel: row.certification_level,
    isGeneric: row.is_generic,
    averagePrice: row.average_price,
    averageJetonValue: row.average_jeton_value,
    avatarEmoji: row.avatar_emoji,
    photoUrl: row.photo_url,
    coverPhotoUrl: row.cover_photo_url,
    submittedBy: row.submitted_by,
    submittedAt: row.submitted_at ? new Date(row.submitted_at).getTime() : null,
    description: row.description,
    snackType: row.snack_type,
    weightG: row.weight_g,
    countsAsDrinkId: row.counts_as_drink_id,
    ratings: row.ratings || {},
    ratingDates: row.rating_dates || {},
    ratedServingModes: row.rated_serving_modes || {},
    pendingContributionsCount: row.pending_contributions_count || 0,
  };
}

function drinkToRow(d, partial = false) {
  const row = {
    name: d.name,
    created_via: d.createdVia,
    type: DRINK_TYPE_LABEL_TO_CODE[d.type] || d.type,
    beverage_subtype: d.beverageSubtype,
    has_caffeine: d.hasCaffeine,
    brewery: d.brewery,
    brand: d.brand,
    brand_id: d.brandId,
    producer_ids: d.producerIds,
    nationality: COUNTRY_LABEL_TO_CODE[d.nationality] || d.nationality,
    origin_region: d.originRegion,
    origin_city: d.originCity,
    launch_year: d.launchYear,
    ibu: d.ibu,
    color_ebc: d.colorEbc,
    styles: d.styles,
    abv: d.abv,
    kcal_per_100ml: d.kcalPer100ml,
    volume_cl: d.volumeCl,
    default_volume_cl: d.defaultVolumeCl,
    default_serving_mode: d.defaultServingMode,
    gluten_free: d.glutenFree,
    bio: d.bio,
    serving_mode: d.servingMode,
    beer_tags: d.beerTags,
    status: d.status,
    certification_level: d.certificationLevel,
    is_generic: d.isGeneric,
    aliases: d.aliases,
    average_price: d.averagePrice,
    average_jeton_value: d.averageJetonValue,
    avatar_emoji: d.avatarEmoji,
    photo_url: d.photoUrl,
    cover_photo_url: d.coverPhotoUrl,
    submitted_by: d.submittedBy,
    submitted_at: d.submittedAt ? new Date(d.submittedAt).toISOString() : undefined,
    description: d.description,
    snack_type: d.snackType,
    weight_g: d.weightG,
    counts_as_drink_id: d.countsAsDrinkId,
    ratings: d.ratings,
    rating_dates: d.ratingDates,
    rated_serving_modes: d.ratedServingModes,
  };
  if (!partial) row.id = d.id;
  Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
  return row;
}

/* ---------------- PHOTOS DE PRODUITS ---------------- */

// Compresse et redimensionne l'image côté appareil avant l'envoi — un smartphone produit
// souvent des photos de plusieurs Mo, largement plus grandes que nécessaire pour un affichage
// mobile, et ça évite de saturer inutilement le stockage et de ralentir le chargement des fiches.
// Recadrage au format voulu, centré par défaut — pour une photo de profil, contrairement à resizeImage() qui garde
// le ratio d'origine (adapté aux photos de produits/lieux, pas à un avatar rond).
// `focus` (facultatif) : { fx, fy } de 0 à 1 sur chaque axe, la partie gardée quand l'image dépasse le format (0 = bord gauche ou haut, 1 = bord droit ou bas, 0,5 = centre).
async function resizeImageSquare(file, targetW, targetH, quality = 0.85, focus) {
  const bitmap = await createImageBitmap(file);
  const srcRatio = bitmap.width / bitmap.height;
  const targetRatio = targetW / targetH;
  const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
  const fx = clamp01(focus && focus.fx);
  const fy = clamp01(focus && focus.fy);
  let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;
  if (srcRatio > targetRatio) {
    sw = bitmap.height * targetRatio;
    sx = (bitmap.width - sw) * fx;
  } else {
    sh = bitmap.width / targetRatio;
    sy = (bitmap.height - sh) * fy;
  }
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, targetW, targetH);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

async function resizeImage(file, maxDim = 1000, quality = 0.82) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

export async function uploadDrinkPhoto(drinkId, file) {
  const blob = await resizeImage(file);
  const imageBase64 = await blobToBase64(blob);
  const path = `${drinkId}-${Date.now()}.jpg`;
  const { data, error } = await supabase.functions.invoke("moderate-and-upload-photo", {
    body: { bucket: "drink-photos", path, imageBase64, contentType: "image/jpeg", entityType: "drink", entityId: drinkId, kind: "gallery" },
  });
  if (error) return { error: await extractFunctionError(error) };
  if (data?.error) return { error: data.error };
  return { url: data.url };
}


export async function loadBreweriesDirectory() {
  const { data, error } = await supabase.from("breweries_directory").select("*").in("status", APP_VISIBLE_STATUSES).order("name");
  if (error) {
    console.error("loadBreweriesDirectory:", error);
    return [];
  }
  return data.map(rowToBrewery);
}

/* ---------------- SHOPS (points de vente de boissons à emporter) ---------------- */

// Table `shops_directory` (voir docs/DATABASE.md, « Shops »). Un compte connecté ne lit que les fiches visibles (à traiter, à compléter, complète).
// Deux pastilles, cumulables : « Magasin » (hasStore : adresse, point sur la carte) et « En ligne » (hasOnline : site, pays où le shop livre).
export async function loadShopsDirectory() {
  const { data, error } = await supabase.from("shops_directory").select("*").in("status", APP_VISIBLE_STATUSES).order("name");
  if (error) {
    console.error("loadShopsDirectory:", error);
    return null;
  }
  return data.map(rowToShop);
}

// Recherche des shops côté serveur (fonction `search_shops`, comme `search_venues`) : chaque mot tapé doit se retrouver, dans n'importe quel ordre, sans tenir compte
// des accents, tirets ni espaces, dans le nom (avec noms alternatifs, alias et traductions) ou, pour un magasin, dans la ville et le code postal. Seulement les
// fiches visibles dans l'app ; classés par précision puis par nom. Rend `null` si la lecture échoue (l'appelant ne conclut alors pas « aucun shop »).
export async function searchShops(query, limit = 30) {
  const q = (query || "").trim();
  if (!q) return [];
  const { data, error } = await supabase.rpc("search_shops", { p_query: q, p_limit: limit });
  if (error) {
    console.error("searchShops:", error);
    return null;
  }
  return data.map(rowToShop);
}

export async function loadShopById(id) {
  if (!id) return null;
  const { data, error } = await supabase.from("shops_directory").select("*").eq("id", id).maybeSingle();
  if (error || !data) {
    if (error) console.error("loadShopById:", error);
    return null;
  }
  return rowToShop(data);
}

// Plusieurs shops d'un coup (« Mes Favoris »), rendus dans l'ordre des identifiants demandés (la base ne garantit aucun ordre pour un « in »). Un shop que la base
// ne montre plus (fiche retirée ou masquée) est simplement absent de la réponse. Une lecture qui échoue rend une liste vide.
export async function loadShopsByIds(ids) {
  if (!ids || ids.length === 0) return [];
  const { data, error } = await supabase.from("shops_directory").select("*").in("id", ids.map(String));
  if (error) {
    console.error("loadShopsByIds:", error);
    return [];
  }
  const rank = new Map(ids.map((id, i) => [String(id), i]));
  return data.map(rowToShop).sort((a, b) => rank.get(String(a.id)) - rank.get(String(b.id)));
}

// Les repères de la carte commune (voir BibaMapScreen) pour les répertoires lus dans une table : seulement les fiches visibles dans l'app qui ont des coordonnées.
// Comme pour les Lieux, un repère ne porte que le nom et la position ; la fiche est lue à la demande. Lecture par pages de 1000 (limite de Supabase par requête) ;
// une lecture qui échoue rend une liste vide (la carte garde alors ce qu'elle avait).
async function loadDirectoryMapPins(table, label, narrow) {
  const PAGE = 1000;
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await narrow(supabase.from(table).select("id, name, lat, lng").in("status", APP_VISIBLE_STATUSES).not("lat", "is", null).not("lng", "is", null))
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      console.error(`${label}:`, error);
      return [];
    }
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  // Par sécurité, on écarte aussi ici une ligne sans coordonnées (Number(null) vaudrait 0 : un repère au large de l'Afrique).
  return rows
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({ id: r.id, name: r.name, lat: Number(r.lat), lng: Number(r.lng) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

// Les shops : seulement ceux qui ont un magasin (une boutique en ligne n'a pas de repère).
export const loadShopMapPins = () => loadDirectoryMapPins("shops_directory", "loadShopMapPins", (q) => q.eq("has_store", true));

// Les producteurs.
export const loadBreweryMapPins = () => loadDirectoryMapPins("breweries_directory", "loadBreweryMapPins", (q) => q);

function rowToShop(row) {
  return {
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    // Autres noms (colonnes `aliases`, `alternate_name`, `translations`, saisies dans la plateforme de gestion) : cherchés par l'annuaire des Shops (`shopSearchTexts`).
    aliases: row.aliases || [],
    alternateName: row.alternate_name,
    translations: row.translations || [],
    hasStore: row.has_store ?? true,
    hasOnline: !!row.has_online,
    categories: row.shop_categories || [],
    country: COUNTRY_CODE_TO_LABEL[row.country] || row.country,
    streetName: row.street_name,
    streetNumber: row.street_number,
    postalCode: row.postal_code,
    city: row.city,
    village: row.village,
    lat: row.lat,
    lng: row.lng,
    deliveryCountries: (row.delivery_countries || []).map((c) => COUNTRY_CODE_TO_LABEL[c] || c),
    phone: row.phone,
    email: row.email,
    website: row.website,
    googleUrl: row.google_url,
    // Liaison à Google (comme un lieu) : l'identifiant de la fiche Google d'un magasin, d'où viennent ses horaires ; vide tant que le shop n'est pas lié.
    googlePlaceId: row.google_place_id || null,
    noGooglePresence: !!row.no_google_presence,
    noFixedHours: !!row.no_fixed_hours,
    whatsappUrl: row.whatsapp_url,
    facebookUrl: row.facebook_url,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    snapchatUrl: row.snapchat_url,
    linkedinUrl: row.linkedin_url,
    youtubeUrl: row.youtube_url,
    profilePhotoUrl: row.profile_photo_url,
    coverPhotoUrl: row.cover_photo_url,
    status: row.status,
    createdVia: row.created_via,
    submittedBy: row.submitted_by,
    pendingContributionsCount: row.pending_contributions_count || 0,
  };
}

// Un utilisateur de l'app propose un nouveau shop (règle `shops_user_insert` : created_via = 'app', status = 'to_process', submitted_by = lui-même,
// pending_contributions_count = 0). Le shop est visible dans l'app tout de suite et compté dans les « Nouveaux ajouts » de la plateforme de gestion.
// Contrairement à un lieu, la position est envoyée avec la création : un compte de l'app ne peut pas modifier une fiche de shop après coup.
// Rend le shop créé (relu comme n'importe quelle fiche) ou null si l'enregistrement échoue.
export async function createShopFromApp(shop) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const store = !!shop.hasStore;
  const online = !!shop.hasOnline;
  const located = store && shop.lat != null && shop.lng != null;
  const row = {
    id: shop.id,
    name: shop.name,
    has_store: store,
    has_online: online,
    shop_categories: shop.categories || [],
    country: store ? COUNTRY_LABEL_TO_CODE[shop.country] || shop.country || null : null,
    street_name: store ? shop.streetName || null : null,
    street_number: store ? shop.streetNumber || null : null,
    postal_code: store ? shop.postalCode || null : null,
    city: store ? shop.city || null : null,
    village: store ? shop.village || null : null,
    lat: located ? shop.lat : null,
    lng: located ? shop.lng : null,
    geocode_status: located ? shop.geocodeStatus || null : null,
    geocode_source: located ? shop.geocodeSource || null : null,
    geocode_confidence: located ? shop.geocodeConfidence ?? null : null,
    geocoded_at: located ? new Date().toISOString() : null,
    delivery_countries: online ? (shop.deliveryCountries || []).map((c) => COUNTRY_LABEL_TO_CODE[c] || c) : [],
    website: shop.website || null,
    status: "to_process",
    created_via: "app",
    submitted_by: user.id,
    submitted_at: new Date().toISOString(),
    pending_contributions_count: 0,
  };
  const { data, error } = await supabase.from("shops_directory").insert(row).select().single();
  if (error) {
    console.error("createShopFromApp:", error);
    return null;
  }
  return rowToShop(data);
}

export async function createBrewery(brewery) {
  const { data, error } = await supabase.from("breweries_directory").insert(breweryToRow(brewery)).select().single();
  if (error) {
    console.error("createBrewery:", error);
    return null;
  }
  return rowToBrewery(data);
}

export async function updateBrewery(id, patch) {
  const { error } = await supabase.from("breweries_directory").update(breweryToRow(patch, true)).eq("id", id);
  if (error) console.error("updateBrewery:", error);
}

export async function deleteBrewery(id) {
  const { error } = await supabase.from("breweries_directory").delete().eq("id", id);
  if (error) console.error("deleteBrewery:", error);
}

// Pays : code technique <-> libellé français. Les tables vivent désormais dans countryLabels.js (sans dépendance, lisible
// aussi par la fonction Vercel des aperçus de partage) ; elles restent exportées d'ici pour tout le reste de l'app.
export { COUNTRY_CODE_TO_LABEL, COUNTRY_LABEL_TO_CODE };

function rowToBrewery(row) {
  return {
    id: row.id,
    name: row.name,
    // Nom d'utilisateur (@nom) : lu pour les liens de partage, jamais écrit par l'app (voir breweryToRow).
    username: row.username,
    aliases: row.aliases || [],
    alternateName: row.alternate_name,
    translations: row.translations || [],
    country: COUNTRY_CODE_TO_LABEL[row.country] || row.country,
    status: row.status,
    certificationLevel: row.certification_level,
    linkedVenueId: row.linked_venue_id,
    profilePhotoUrl: row.profile_photo_url,
    coverPhotoUrl: row.cover_photo_url,
    submittedBy: row.submitted_by,
    submittedAt: row.submitted_at ? new Date(row.submitted_at).getTime() : null,
    pendingContributionsCount: row.pending_contributions_count || 0,
    streetName: row.street_name,
    streetNumber: row.street_number,
    postalCode: row.postal_code,
    city: row.city,
    village: row.village,
    lat: row.lat,
    lng: row.lng,
    producerTypes: row.producer_types || [],
    producerProfiles: row.producer_profiles || [],
    // Coordonnées : colonnes remplies depuis la plateforme de gestion, jamais écrites par l'app (voir breweryToRow).
    phone: row.phone,
    email: row.email,
    website: row.website,
    googleUrl: row.google_url,
    whatsappUrl: row.whatsapp_url,
    facebookUrl: row.facebook_url,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    snapchatUrl: row.snapchat_url,
    linkedinUrl: row.linkedin_url,
    youtubeUrl: row.youtube_url,
  };
}

function breweryToRow(b, partial = false) {
  const row = {
    name: b.name,
    created_via: b.createdVia,
    country: COUNTRY_LABEL_TO_CODE[b.country] || b.country,
    status: b.status,
    certification_level: b.certificationLevel,
    linked_venue_id: b.linkedVenueId,
    profile_photo_url: b.profilePhotoUrl,
    cover_photo_url: b.coverPhotoUrl,
    submitted_by: b.submittedBy,
    aliases: b.aliases,
    submitted_at: b.submittedAt ? new Date(b.submittedAt).toISOString() : undefined,
    street_name: b.streetName,
    street_number: b.streetNumber,
    postal_code: b.postalCode,
    city: b.city,
    village: b.village,
    lat: b.lat,
    lng: b.lng,
    producer_types: b.producerTypes,
    producer_profiles: b.producerProfiles,
  };
  if (!partial) row.id = b.id;
  Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
  return row;
}

/* ---------------- CODES-BARRES ---------------- */

// Un code-barres n'est jamais l'identité d'une boisson — plusieurs conditionnements (bouteille,
// canette, différents volumes) d'une même bière ont chacun leur propre code, tous rattachés à
// la même fiche. Le scan sert uniquement de raccourci vers une fiche existante, jamais à créer
// automatiquement un nouveau produit.

export async function lookupBarcode(barcode) {
  const { data, error } = await supabase.from("drink_barcodes").select("*").eq("barcode", barcode).maybeSingle();
  if (error) {
    console.error("lookupBarcode:", error);
    return null;
  }
  if (data) return { productId: data.product_id, container: data.container, volumeMl: data.volume_ml, verified: data.verified };

  // Repli — codes saisis depuis "Ajout rapide" côté plateforme de gestion, stockés directement
  // sur la fiche produit plutôt que dans drink_barcodes.
  const { data: drinkId, error: fallbackError } = await supabase.rpc("find_drink_by_json_barcode", { p_code: barcode });
  if (fallbackError) {
    console.error("lookupBarcode (repli):", fallbackError);
    return null;
  }
  if (!drinkId) return null;
  return { productId: drinkId, container: null, volumeMl: null, verified: true };
}

export async function associateBarcode({ barcode, productId, format, container, volumeMl, addedBy }) {
  const { error } = await supabase.from("drink_barcodes").insert({
    id: `barcode-${Date.now()}`,
    barcode,
    product_id: productId,
    format: format || null,
    container: container || null,
    volume_ml: volumeMl || null,
    added_by: addedBy || null,
    verified: false,
  });
  if (error) {
    console.error("associateBarcode:", error);
    return false;
  }
  return true;
}

/* ---------------- MARQUES ---------------- */

export async function loadBrandsDirectory() {
  const { data, error } = await supabase.from("brands_directory").select("*").in("status", APP_VISIBLE_STATUSES).order("name");
  if (error) {
    console.error("loadBrandsDirectory:", error);
    return [];
  }
  return data.map(rowToBrand);
}

export async function createBrand(brand) {
  const { data, error } = await supabase.from("brands_directory").insert(brandToRow(brand)).select().single();
  if (error) {
    console.error("createBrand:", error);
    return null;
  }
  return rowToBrand(data);
}

export async function updateBrand(id, patch) {
  const { error } = await supabase.from("brands_directory").update(brandToRow(patch, true)).eq("id", id);
  if (error) console.error("updateBrand:", error);
}

export async function deleteBrand(id) {
  const { error } = await supabase.from("brands_directory").delete().eq("id", id);
  if (error) console.error("deleteBrand:", error);
}

function rowToBrand(row) {
  return {
    // Nom d'utilisateur (@nom) : lu pour les liens de partage, jamais écrit par l'app (voir brandToRow).
    username: row.username,
    aliases: row.aliases || [],
    alternateName: row.alternate_name,
    translations: row.translations || [],
    id: row.id,
    name: row.name,
    producerIds: row.producer_ids || [],
    originCountry: COUNTRY_CODE_TO_LABEL[row.origin_country] || row.origin_country,
    originRegion: row.origin_region,
    originCity: row.origin_city,
    classifications: row.classifications || [],
    brandTypes: row.brand_types || [],
    status: row.status,
    certificationLevel: row.certification_level,
    logoUrl: row.logo_url,
    coverPhotoUrl: row.cover_photo_url,
    submittedBy: row.submitted_by,
    submittedAt: row.submitted_at ? new Date(row.submitted_at).getTime() : null,
    pendingContributionsCount: row.pending_contributions_count || 0,
    // Liens : colonnes remplies depuis la plateforme de gestion, jamais écrites par l'app (voir brandToRow).
    website: row.website,
    facebookUrl: row.facebook_url,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    snapchatUrl: row.snapchat_url,
    youtubeUrl: row.youtube_url,
  };
}

function brandToRow(b, partial = false) {
  const row = {
    name: b.name,
    created_via: b.createdVia,
    producer_ids: b.producerIds,
    // Garde l'ancien champ à un seul producteur approximativement à jour (le premier de la
    // liste), au cas où quelque chose le lirait encore ailleurs sans que ce soit encore repéré.
    producer_id: b.producerIds?.[0] || null,
    origin_country: COUNTRY_LABEL_TO_CODE[b.originCountry] || b.originCountry,
    origin_region: b.originRegion,
    origin_city: b.originCity,
    classifications: b.classifications,
    brand_types: b.brandTypes,
    status: b.status,
    certification_level: b.certificationLevel,
    logo_url: b.logoUrl,
    cover_photo_url: b.coverPhotoUrl,
    submitted_by: b.submittedBy,
    aliases: b.aliases,
    submitted_at: b.submittedAt ? new Date(b.submittedAt).toISOString() : undefined,
  };
  if (!partial) row.id = b.id;
  Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
  return row;
}

/* ---------------- BIBAPULSE ---------------- */

// Champs communs à get_pulse_feed et get_entity_pulse (mêmes colonnes, voir pulse-4.sql) —
// un seul mappage pour les deux, jamais dupliqué.
function rowToPulseEntry(row) {
  return {
    id: row.id,
    eventType: row.event_type,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorAvatarUrl: row.actor_avatar_url,
    actorLastName: row.actor_last_name,
    actorBibroCode: row.actor_bibro_code,
    objectType: row.object_type,
    objectId: row.object_id,
    venueId: row.venue_id,
    roomSalonCode: row.room_salon_code,
    visibility: row.visibility,
    metadata: row.metadata,
    bixCount: row.bix_count,
    commentsCount: row.comments_count,
    incomingCount: row.incoming_count,
    lastBixerName: row.last_bixer_name,
    santeCount: row.sante_count,
    iSaidSante: row.i_said_sante,
    createdAt: row.created_at,
    iBixed: row.i_bixed,
    iAmIncoming: row.i_am_incoming,
  };
}

// Carte « a rejoint le BibaClub Y » (club_joined) : le nom du club est inscrit dans la carte au moment de
// l'arrivée (metadata.club_name), l'identifiant du club est l'objet de la carte (objectId).
export function pulseClubName(entry) {
  const name = entry && entry.metadata && typeof entry.metadata.club_name === "string" ? entry.metadata.club_name.trim() : "";
  return name || null;
}

export async function loadPulseFeed(before = null, limit = 20) {
  const { data, error } = await supabase.rpc("get_pulse_feed", { p_limit: limit, p_before: before });
  if (error) {
    console.error("loadPulseFeed:", error);
    return [];
  }
  return data.map(rowToPulseEntry);
}

// Ajoute à chaque carte du fil de la page BibaPulse le @nom (`actorUsername`) et le surnom (`actorNickname`) de son auteur : ils s'affichent sur une 2e ligne, sous le nom, dans le bandeau de l'auteur
// (Mehdi, 2026-11-20). Les fonctions du fil ne les donnent pas ; une lecture groupée par la fonction `get_pulse_authors_lines` (script « bibamus-sql-pulse-auteur-lignes.sql ») rend le @nom (public) et le
// surnom seulement si son auteur le partage (`share_surnom`), si c'est un de mes Bibax ou si c'est moi. Les auteurs déjà lus pendant la session viennent de la mémoire (le fil se relit toutes les 10 s).
// Si la lecture échoue (par exemple tant que le script n'est pas lancé), on se replie sur le @nom seul (fonction `get_usernames_by_ids`, via `attachUsernames`), sans surnom, et on ne réessaie qu'après 60 s.
const pulseAuthorLinesCache = new Map();
let pulseAuthorLinesRetryAt = 0;
export async function attachPulseAuthorLines(entries) {
  if (!entries || entries.length === 0) return entries;
  const missing = [...new Set(entries.map((e) => e.actorId).filter((id) => id && !pulseAuthorLinesCache.has(id)))];
  let failed = false;
  if (missing.length > 0 && Date.now() >= pulseAuthorLinesRetryAt) {
    for (let i = 0; i < missing.length; i += 500) {
      const chunk = missing.slice(i, i + 500);
      const { data, error } = await supabase.rpc("get_pulse_authors_lines", { p_user_ids: chunk });
      if (error) {
        console.error("attachPulseAuthorLines:", error);
        pulseAuthorLinesRetryAt = Date.now() + 60000;
        failed = true;
        break;
      }
      const found = new Map((data || []).map((r) => [r.user_id, r]));
      for (const id of chunk) {
        const r = found.get(id);
        pulseAuthorLinesCache.set(id, { username: (r && r.username) || "", nickname: (r && r.nickname) || "" });
      }
    }
  } else if (missing.length > 0) {
    failed = true;
  }
  if (failed) {
    const withNames = await attachUsernames(entries.map((e) => ({ userId: e.actorId })));
    return entries.map((e, i) => {
      const hit = pulseAuthorLinesCache.get(e.actorId);
      return { ...e, actorUsername: hit ? hit.username : withNames[i].username || "", actorNickname: hit ? hit.nickname : "" };
    });
  }
  return entries.map((e) => {
    const hit = pulseAuthorLinesCache.get(e.actorId);
    return { ...e, actorUsername: hit ? hit.username : "", actorNickname: hit ? hit.nickname : "" };
  });
}

// Pulse d'une fiche (Produit, Lieu, Producteur, Marque) — mêmes cartes que le fil principal, filtrées à
// cette fiche. entityType : "drink" | "venue" | "producer" | "brand" (les cartes d'une marque portent sur
// les produits rattachés à cette marque, comme celles d'un producteur). scope : "all" (tout ce que je peux
// voir) ou "bibax" (mes Bibax seulement).
export async function loadEntityPulse(entityType, entityId, scope = "all", before = null, limit = 20) {
  const { data, error } = await supabase.rpc("get_entity_pulse", { p_entity_type: entityType, p_entity_id: entityId, p_scope: scope, p_limit: limit, p_before: before });
  if (error) {
    console.error("loadEntityPulse:", error);
    return [];
  }
  return data.map(rowToPulseEntry);
}

// Mes propres publications dans BibaPulse (onglet BibaPulse de Mon Profil) : toutes mes cartes visibles dans le fil (checks,
// découvertes, publications libres, lancements de BibaRoom, contributions, arrivées en BibaClub), les plus récentes d'abord.
// Fonction SQL get_my_pulse_posts : mêmes colonnes que get_entity_pulse, donc le même rowToPulseEntry.
export async function loadMyPulsePosts(before = null, limit = 20) {
  const { data, error } = await supabase.rpc("get_my_pulse_posts", { p_limit: limit, p_before: before });
  if (error) {
    console.error("loadMyPulsePosts:", error);
    return [];
  }
  return data.map(rowToPulseEntry);
}

export async function togglePulseBix(pulseEventId, alreadyBixed) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié." };
  if (alreadyBixed) {
    const { error } = await supabase.from("pulse_bix").delete().eq("pulse_event_id", pulseEventId).eq("user_id", user.id);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("pulse_bix").insert({ pulse_event_id: pulseEventId, user_id: user.id });
    if (error) return { error: error.message };
  }
  return { ok: true };
}

export async function toggleNotifyPulse(targetBibroCode) {
  const { data, error } = await supabase.rpc("toggle_notify_pulse", { p_target_code: targetBibroCode });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  return data;
}

// État réel de MA cloche « Suivre sur Pulse » sur un Bibax (fonction SQL get_notify_pulse, lecture seule). toggle_notify_pulse
// BASCULE la valeur enregistrée : la fiche doit donc partir de cet état, sinon un appui sur une cloche affichée « éteinte » mais
// allumée côté serveur l'éteint. Renvoie true / false, ou null si la lecture échoue (la fiche garde alors son comportement d'avant).
export async function loadNotifyPulse(targetBibroCode) {
  const { data, error } = await supabase.rpc("get_notify_pulse", { p_target_code: targetBibroCode });
  if (error || typeof data !== "boolean") {
    console.error("loadNotifyPulse:", error || "réponse inattendue");
    return null;
  }
  return data;
}

export async function toggleFollow(targetBibroCode) {
  const { data, error } = await supabase.rpc("toggle_follow", { p_target_code: targetBibroCode });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  return data;
}

// Cloche de notification sur une fiche lieu — même principe que "Suivre sur Pulse" pour un
// Bibax, mais pour un lieu : ses activités (aujourd'hui les check-ins de tes Bibax, demain ses
// événements/nouveaux produits) apparaissent dans ton fil Pulse.
export async function toggleFollowVenue(venueId) {
  const { data, error } = await supabase.rpc("toggle_follow_venue", { p_venue_id: venueId });
  if (error) return { error: error.message };
  return data;
}

export async function loadVenueFollowStatus(venueId) {
  const { data, error } = await supabase.rpc("get_venue_follow_status", { p_venue_id: venueId });
  if (error) {
    console.error("loadVenueFollowStatus:", error);
    return false;
  }
  return !!data;
}

// Même principe que toggleFollowVenue/loadVenueFollowStatus, mais pour un produit.
// BibaZERO et WaterAlert version solo — mêmes vrais concepts que dans un salon (voir
// BibaBobModal/WaterAlertModal), mais persistés sur le profil plutôt que sur un event.
export async function loadMyBibaZeroStatus(userId) {
  const { data, error } = await supabase.from("profiles").select("biba_zero_active, biba_zero_tolerance, biba_zero_joker_used, biba_zero_pin, biba_zero_strict").eq("id", userId).single();
  if (error) {
    console.error("loadMyBibaZeroStatus:", error);
    return null;
  }
  if (!data.biba_zero_active) return null;
  return { tolerance: data.biba_zero_tolerance, jokerUsed: data.biba_zero_joker_used, pin: data.biba_zero_pin, strict: data.biba_zero_strict === true };
}

export async function activateBibaZeroSolo(userId, tolerance, pin, strict = false) {
  const { error } = await supabase
    .from("profiles")
    .update({ biba_zero_active: true, biba_zero_tolerance: tolerance, biba_zero_joker_used: false, biba_zero_pin: pin, biba_zero_strict: strict })
    .eq("id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function deactivateBibaZeroSolo(userId, pin) {
  const { data: profile, error: readError } = await supabase.from("profiles").select("biba_zero_pin").eq("id", userId).single();
  if (readError) return { error: readError.message };
  if ((profile.biba_zero_pin || "") !== pin) return { error: "Code incorrect." };
  const { error } = await supabase.from("profiles").update({ biba_zero_active: false, biba_zero_tolerance: null, biba_zero_joker_used: false, biba_zero_pin: null, biba_zero_strict: false }).eq("id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function useBibaZeroJokerSolo(userId) {
  const { error } = await supabase.from("profiles").update({ biba_zero_joker_used: true }).eq("id", userId);
  if (error) console.error("useBibaZeroJokerSolo:", error);
}

export async function loadMyWaterAlertSoloSettings(userId) {
  const { data, error } = await supabase.from("profiles").select("water_alert_solo").eq("id", userId).single();
  if (error) {
    console.error("loadMyWaterAlertSoloSettings:", error);
    return { enabled: false };
  }
  return data.water_alert_solo || { enabled: false };
}

export async function saveWaterAlertSoloSettings(userId, settings) {
  const { error } = await supabase.from("profiles").update({ water_alert_solo: settings }).eq("id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function toggleFollowDrink(drinkId) {
  const { data, error } = await supabase.rpc("toggle_follow_drink", { p_drink_id: drinkId });
  if (error) return { error: error.message };
  return data;
}

export async function loadDrinkFollowStatus(drinkId) {
  const { data, error } = await supabase.rpc("get_drink_follow_status", { p_drink_id: drinkId });
  if (error) {
    console.error("loadDrinkFollowStatus:", error);
    return false;
  }
  return !!data;
}

// Cloche « Suivre sur Pulse » et cœur « Favoris » d'une MARQUE (depuis le 2026-11-05) : mêmes formes que celles d'un produit.
// toggleFollowBrand rend { ok, following } et toggleFavoriteBrand { ok, favorite } (ou { error } si la base refuse) ; les deux
// lectures rendent vrai/faux, faux si la lecture échoue. Pour l'instant, aucune des deux ne change le fil Pulse.
export async function toggleFollowBrand(brandId) {
  const { data, error } = await supabase.rpc("toggle_follow_brand", { p_brand_id: brandId });
  if (error) return { error: error.message };
  return data;
}

export async function loadBrandFollowStatus(brandId) {
  const { data, error } = await supabase.rpc("get_brand_follow_status", { p_brand_id: brandId });
  if (error) {
    console.error("loadBrandFollowStatus:", error);
    return false;
  }
  return !!data;
}

export async function toggleFavoriteBrand(brandId) {
  const { data, error } = await supabase.rpc("toggle_favorite_brand", { p_brand_id: brandId });
  if (error) return { error: error.message };
  return data;
}

export async function loadBrandFavoriteStatus(brandId) {
  const { data, error } = await supabase.rpc("get_brand_favorite_status", { p_brand_id: brandId });
  if (error) {
    console.error("loadBrandFavoriteStatus:", error);
    return false;
  }
  return !!data;
}

// Cloche « Suivre sur Pulse » et cœur « Favoris » d'un PRODUCTEUR : mêmes formes que ceux d'une marque (tables fermées producer_follows
// et producer_favorites ; scripts bibamus-sql-cloche-coeur-producteurs-1-cloche et -2-coeur). Pour l'instant, aucune des deux ne change le
// fil Pulse.
export async function toggleFollowProducer(producerId) {
  const { data, error } = await supabase.rpc("toggle_follow_producer", { p_producer_id: producerId });
  if (error) return { error: error.message };
  return data;
}

export async function loadProducerFollowStatus(producerId) {
  const { data, error } = await supabase.rpc("get_producer_follow_status", { p_producer_id: producerId });
  if (error) {
    console.error("loadProducerFollowStatus:", error);
    return false;
  }
  return !!data;
}

export async function toggleFavoriteProducer(producerId) {
  const { data, error } = await supabase.rpc("toggle_favorite_producer", { p_producer_id: producerId });
  if (error) return { error: error.message };
  return data;
}

export async function loadProducerFavoriteStatus(producerId) {
  const { data, error } = await supabase.rpc("get_producer_favorite_status", { p_producer_id: producerId });
  if (error) {
    console.error("loadProducerFavoriteStatus:", error);
    return false;
  }
  return !!data;
}

// Cœur « Favoris » d'un SHOP (table fermée shop_favorites, voir docs/DATABASE.md) : mêmes formes que celui d'un producteur. La bascule rend
// { ok, favorite } (ou { error } si la base refuse) ; l'état se lit à l'ouverture de la fiche. Pas de cloche pour l'instant : seulement le cœur.
export async function toggleFavoriteShop(shopId) {
  const { data, error } = await supabase.rpc("toggle_favorite_shop", { p_shop_id: String(shopId) });
  if (error) return { error: error.message };
  return data;
}

export async function loadShopFavoriteStatus(shopId) {
  const { data, error } = await supabase.rpc("get_shop_favorite_status", { p_shop_id: String(shopId) });
  if (error) {
    console.error("loadShopFavoriteStatus:", error);
    return false;
  }
  return !!data;
}

// « Mes Favoris » (2026-11-15) : les LIEUX et les BIBAX favoris vivent désormais dans le compte (tables fermées venue_favorites et bibax_favorites ;
// scripts bibamus-sql-favoris-1-lieux et -2-bibax), comme les cœurs des marques et des producteurs. Auparavant : l'étoile d'un lieu et le drapeau d'un
// Bibax n'étaient gardés que dans le navigateur. Les bascules rendent { ok, favorite } (ou { error } si la base refuse) ; add… reprend en bloc ce qui était
// gardé dans le navigateur et rend { ok, added } (ou { error }).
export async function toggleFavoriteVenue(venueId) {
  const { data, error } = await supabase.rpc("toggle_favorite_venue", { p_venue_id: venueId });
  if (error) return { error: error.message };
  return data;
}

export async function addFavoriteVenues(venueIds) {
  const { data, error } = await supabase.rpc("add_favorite_venues", { p_venue_ids: venueIds });
  if (error) return { error: error.message };
  return { ok: true, added: data };
}

// Cœur de la fiche d'un produit (table fermée drink_favorites, script bibamus-sql-favoris-4-produits) : rend { ok, favorite } ou { error }.
export async function toggleFavoriteDrink(drinkId) {
  const { data, error } = await supabase.rpc("toggle_favorite_drink", { p_drink_id: String(drinkId) });
  if (error) return { error: error.message };
  return data;
}

export async function toggleFavoriteBibax(bibaxUserId) {
  const { data, error } = await supabase.rpc("toggle_favorite_bibax", { p_bibax_user_id: bibaxUserId });
  if (error) return { error: error.message };
  return data;
}

export async function addFavoriteBibax(bibaxUserIds) {
  const { data, error } = await supabase.rpc("add_favorite_bibax", { p_bibax_user_ids: bibaxUserIds });
  if (error) return { error: error.message };
  return { ok: true, added: data };
}

// Tous mes favoris en une lecture (fonction get_my_favorites, script bibamus-sql-favoris-3-liste) : des identifiants seulement, du plus récent au plus
// ancien, rangés par sorte : { venues, brands, producers, shops, bibax, drinks } (bibax = identifiants de personnes). null si la lecture échoue.
export async function loadMyFavorites() {
  const { data, error } = await supabase.rpc("get_my_favorites");
  if (error || !Array.isArray(data)) {
    if (error) console.error("loadMyFavorites:", error);
    return null;
  }
  const idsOf = (kind) => data.filter((r) => r.kind === kind && r.item_id).map((r) => String(r.item_id));
  return { venues: idsOf("venue"), brands: idsOf("brand"), producers: idsOf("producer"), shops: idsOf("shop"), bibax: idsOf("bibax"), drinks: idsOf("drink") };
}

// Ma liste « À goûter » dans le compte (table fermée drink_wishlist, script bibamus-sql-mes-produits-1-a-gouter). Bouton « liste à goûter » de la fiche d'un
// produit : rend { ok, wishlist } ou { error }.
export async function toggleWishlistDrinkServer(drinkId) {
  const { data, error } = await supabase.rpc("toggle_wishlist_drink", { p_drink_id: String(drinkId) });
  if (error) return { error: error.message };
  return data;
}

// Reprise unique de la liste gardée dans le navigateur : rend { ok, added } ou { error }.
export async function addWishlistDrinks(drinkIds) {
  const { data, error } = await supabase.rpc("add_wishlist_drinks", { p_drink_ids: drinkIds.map(String) });
  if (error) return { error: error.message };
  return { ok: true, added: data };
}

// Ma liste « À goûter » : des identifiants de produits, du plus récent au plus ancien. null si la lecture échoue (ou si la fonction n'existe pas encore).
export async function loadMyWishlist() {
  const { data, error } = await supabase.rpc("get_my_wishlist");
  if (error || !Array.isArray(data)) {
    if (error) console.error("loadMyWishlist:", error);
    return null;
  }
  return data.filter((r) => r.drink_id).map((r) => String(r.drink_id));
}

// Mes produits notés (fonction get_my_rated_drinks, script bibamus-sql-mes-produits-2-notes) : [{ drinkId, rating, ratedAt }], du produit noté le plus
// récemment au plus ancien (ratedAt vide pour une très ancienne note sans date). null si la lecture échoue.
export async function loadMyRatedDrinks() {
  const { data, error } = await supabase.rpc("get_my_rated_drinks");
  if (error || !Array.isArray(data)) {
    if (error) console.error("loadMyRatedDrinks:", error);
    return null;
  }
  return data
    .filter((r) => r.drink_id && Number.isFinite(Number(r.rating)))
    .map((r) => ({ drinkId: String(r.drink_id), rating: Number(r.rating), ratedAt: r.rated_at || null }));
}

// Mes produits « Déjà goûtés » = tous ceux que j'ai déjà checkés, notés ou non (fonction get_my_checked_drinks, script bibamus-sql-mes-produits-3-goutes) :
// [{ drinkId, lastAt, rating }], du produit checké le plus récemment au plus ancien (rating vide si je ne l'ai pas noté). null si la lecture échoue.
export async function loadMyCheckedDrinks() {
  const { data, error } = await supabase.rpc("get_my_checked_drinks");
  if (error || !Array.isArray(data)) {
    if (error) console.error("loadMyCheckedDrinks:", error);
    return null;
  }
  return data
    .filter((r) => r.drink_id)
    .map((r) => ({ drinkId: String(r.drink_id), lastAt: r.last_at || null, rating: r.rating !== null && r.rating !== undefined && Number.isFinite(Number(r.rating)) ? Number(r.rating) : null }));
}

// Mes produits checkés (Mon Profil > DrinkChecks) : fonction get_my_drink_checks (script bibamus-sql-mes-drinkchecks-1-liste) :
// [{ drinkId, checks, lastAt }], un produit une seule fois, du produit checké le plus récemment au plus ancien (checks = mon nombre de DrinkChecks sur ce produit).
// Seuls comptent les DrinkChecks de fiche ou d'accueil (table drink_checkins), pas les verres de BibaSolo ni des salons. null si la lecture échoue
// (y compris tant que la fonction n'existe pas dans la base).
export async function loadMyDrinkChecks() {
  const { data, error } = await supabase.rpc("get_my_drink_checks");
  if (error || !Array.isArray(data)) {
    if (error) console.error("loadMyDrinkChecks:", error);
    return null;
  }
  return data.filter((r) => r.drink_id).map((r) => ({ drinkId: String(r.drink_id), checks: Number(r.checks) || 0, lastAt: r.last_at || null }));
}

// Mes lieux checkés (Mon Profil > PlaceChecks) : fonction get_my_checked_venues (script bibamus-sql-mes-lieux-1-liste) :
// [{ venueId, visits, lastAt }], un lieu une seule fois, du lieu checké le plus récemment au plus ancien (visits = mon nombre de visites dans ce lieu).
// Les lieux rapides (@home, @event) n'y figurent pas. null si la lecture échoue (y compris tant que la fonction n'existe pas dans la base).
export async function loadMyCheckedVenues() {
  const { data, error } = await supabase.rpc("get_my_checked_venues");
  if (error || !Array.isArray(data)) {
    if (error) console.error("loadMyCheckedVenues:", error);
    return null;
  }
  return data
    .filter((r) => r.venue_id)
    .map((r) => ({ venueId: String(r.venue_id), visits: Number.isFinite(Number(r.visits)) ? Number(r.visits) : 1, lastAt: r.last_at || null }));
}

// Les listes d'UN DE MES BIBAX (sa fiche : blocs Bibax, DrinkChecks, PlaceChecks — Mehdi, 2026-11-19). Trois fonctions de la base (scripts `bibamus-sql-bibax-listes-*`), qui ne
// répondent qu'à un Bibax confirmé de la personne dont on demande la liste, jamais en cas de blocage, et qui respectent les réglages de partage de cette personne :
//   - get_bibax_drink_checks(p_user_id)   -> (drink_id, checks, last_at)  — partage « Boissons » (`share_stats_drinks`)
//   - get_bibax_checked_venues(p_user_id) -> (venue_id, visits, last_at)  — partage « Lieux » (`share_stats_venues`)
//   - get_bibax_of(p_user_id)             -> les Bibax de cette personne — partage « Liste de Bibax » (`share_bibax_list`)
// Rend `{ list }`, ou `{ hidden: true }` quand la personne ne partage pas cette liste (la base répond « not_shared »), ou `null` si la lecture échoue
// (y compris tant que la fonction n'existe pas dans la base) : la page n'affiche alors qu'un message d'erreur avec « Réessayer ».
async function loadBibaxList(label, rpcName, userId, mapRows) {
  const { data, error } = await supabase.rpc(rpcName, { p_user_id: userId });
  if (error) {
    if (typeof error.message === "string" && error.message.includes("not_shared")) return { hidden: true };
    console.error(`${label}:`, error);
    return null;
  }
  if (!Array.isArray(data)) return null;
  return { list: mapRows(data) };
}

export const loadBibroDrinkChecks = (userId) =>
  loadBibaxList("loadBibroDrinkChecks", "get_bibax_drink_checks", userId, (rows) =>
    rows.filter((r) => r.drink_id).map((r) => ({ drinkId: String(r.drink_id), checks: Number(r.checks) || 0, lastAt: r.last_at || null }))
  );

export const loadBibroCheckedVenues = (userId) =>
  loadBibaxList("loadBibroCheckedVenues", "get_bibax_checked_venues", userId, (rows) =>
    rows.filter((r) => r.venue_id).map((r) => ({ venueId: String(r.venue_id), visits: Number.isFinite(Number(r.visits)) ? Number(r.visits) : 1, lastAt: r.last_at || null }))
  );

// Les BibaClub PUBLICS dont un de mes Bibax est membre actif (bloc « BibaClub » de sa fiche ; fonction `get_bibax_public_clubs`, script bibamus-sql-bibax-clubs-publics) : de quoi
// afficher une ligne (identifiant, nom, photo, catégorie, mode d'adhésion, nombre de membres actifs, rôle de la personne dans le club). Rend `{ list }`, `{ hidden: true }` quand la personne
// ne partage pas ses BibaClub (réglage « BibaClub publics », Paramètres > Fonctionnalités > BibaClubs : la base répond « clubs_not_shared »), ou `null` si la lecture échoue (y compris
// tant que la fonction n'existe pas dans la base).
export const loadBibroPublicClubs = (userId) =>
  loadBibaxList("loadBibroPublicClubs", "get_bibax_public_clubs", userId, (rows) =>
    rows
      .filter((r) => r.club_id)
      .map((r) => ({ id: r.club_id, name: r.name, photoUrl: r.photo_url || null, category: r.category || null, joinMode: r.join_mode, memberCount: Number(r.member_count) || 0, memberRole: r.member_role || "member" }))
  );

// Mêmes champs que `loadMutualBibaxList` (le @nom s'ajoute ensuite par `attachUsernames`).
export const loadBibroBibaxList = (userId) =>
  loadBibaxList("loadBibroBibaxList", "get_bibax_of", userId, (rows) =>
    rows.map((b) => ({
      userId: b.user_id,
      name: b.name,
      lastName: b.last_name,
      nickname: b.nickname,
      avatarUrl: b.avatar_url,
      code: b.bibro_code,
      city: b.city,
      locality: b.locality,
      country: prettifyCountry(b.country),
    }))
  );

export async function togglePulseIncoming(pulseEventId, alreadyIncoming) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié." };
  if (alreadyIncoming) {
    const { error } = await supabase.from("pulse_incoming").delete().eq("pulse_event_id", pulseEventId).eq("user_id", user.id);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("pulse_incoming").insert({ pulse_event_id: pulseEventId, user_id: user.id });
    if (error) return { error: error.message };
  }
  return { ok: true };
}

export async function toggleSanteReaction(pulseEventId) {
  const { error } = await supabase.rpc("toggle_pulse_sante", { p_pulse_event_id: pulseEventId });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function loadPulseReactors(pulseEventId) {
  const { data, error } = await supabase.rpc("get_pulse_reactors", { p_pulse_event_id: pulseEventId });
  if (error) {
    console.error("loadPulseReactors:", error);
    return { bix: [], incoming: [], sante: [] };
  }
  return {
    bix: data.filter((r) => r.kind === "bix").map((r) => ({ userId: r.user_id, name: r.name, lastName: r.last_name, avatarUrl: r.avatar_url })),
    incoming: data.filter((r) => r.kind === "incoming").map((r) => ({ userId: r.user_id, name: r.name, lastName: r.last_name, avatarUrl: r.avatar_url })),
    sante: data.filter((r) => r.kind === "sante").map((r) => ({ userId: r.user_id, name: r.name, lastName: r.last_name, avatarUrl: r.avatar_url })),
  };
}

export async function loadPulseComments(pulseEventId) {
  const { data, error } = await supabase.rpc("get_pulse_comments", { p_pulse_event_id: pulseEventId });
  if (error) {
    console.error("loadPulseComments:", error);
    return [];
  }
  return data.map((c) => ({ id: c.id, userId: c.user_id, userName: c.user_name, userAvatarUrl: c.user_avatar_url, body: c.body, createdAt: c.created_at }));
}

export async function postPulseComment(pulseEventId, body) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié." };
  const { error } = await supabase.from("pulse_comments").insert({ pulse_event_id: pulseEventId, user_id: user.id, body: body.trim() });
  if (error) return { error: error.message };
  return { ok: true };
}

/* ---------------- RELATIONS BIBAX (mutuelles, façon Facebook) ---------------- */

export async function sendBibaxRequest(targetBibroCode) {
  const { data, error } = await supabase.rpc("send_bibax_request", { p_target_code: targetBibroCode });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  return data;
}

export async function respondBibaxRequest(relationshipId, accept) {
  const { data, error } = await supabase.rpc("respond_bibax_request", { p_relationship_id: relationshipId, p_accept: accept });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  return data;
}

export async function removeBibax(relationshipId) {
  const { data, error } = await supabase.rpc("remove_bibax", { p_relationship_id: relationshipId });
  if (error) return { error: error.message };
  return data;
}

export async function removeBibaxByCode(bibroCode) {
  const { data, error } = await supabase.rpc("remove_bibax_by_code", { p_target_code: bibroCode });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  return data;
}

// Rend `null` quand la lecture échoue (la synchronisation de la liste de l'appareil ne doit alors rien retirer) ; `loadMyBibax` rend `[]` dans ce cas, comme avant.
export async function loadMyBibaxOrNull() {
  const { data, error } = await supabase.rpc("get_my_bibax");
  if (error) {
    console.error("loadMyBibax:", error);
    return null;
  }
  return data.map((r) => ({
    relationshipId: r.relationship_id,
    userId: r.user_id,
    name: r.name,
    lastName: r.last_name,
    nickname: r.nickname,
    avatarUrl: r.avatar_url,
    bibroCode: r.bibro_code,
    city: r.city,
    locality: r.locality,
    country: prettifyCountry(r.country),
    birthDate: r.birth_date,
    shareAge: r.share_age,
    bio: r.bio,
    registeredAt: r.registered_at,
    facebookUrl: r.facebook_url,
    instagramUrl: r.instagram_url,
    tiktokUrl: r.tiktok_url,
    snapchatUrl: r.snapchat_url,
    whatsappUrl: r.whatsapp_url,
    xUrl: r.x_url,
    threadsUrl: r.threads_url,
    linkedinUrl: r.linkedin_url,
  }));
}

export async function loadMyBibax() {
  return (await loadMyBibaxOrNull()) || [];
}

// Noms d'utilisateur (@nom) de mes Bibax confirmés : { [userId]: "nom" }. `get_my_bibax` ne les donne pas ; cette fonction (script « bibamus-sql-bibax-noms-d-utilisateur.sql ») ne rend que ceux
// de mes Bibax. Sert au tri « @nom » de la liste de Mes Bibax. Renvoie null si la lecture échoue (par exemple tant que le script n'a pas été lancé dans Supabase) : la liste se classe alors sur
// le code Bibax, qui est la valeur de départ du nom d'utilisateur.
export async function loadMyBibaxUsernames() {
  const { data, error } = await supabase.rpc("get_my_bibax_usernames");
  if (error) {
    console.error("loadMyBibaxUsernames:", error);
    return null;
  }
  const byUser = {};
  for (const r of data || []) if (r.username) byUser[r.user_id] = r.username;
  return byUser;
}

// Ajoute le @nom (`username`) à des lignes de Bibax qui ont un `userId` (Suggestions, Demandes, Bibax en commun, accueil) : `get_my_bibax` & co. ne le donnent pas. Le @nom d'un compte est public.
// Une lecture groupée par la fonction `get_usernames_by_ids` (script « bibamus-sql-bibax-noms-d-utilisateur-blocs.sql »), 500 comptes à la fois ; ceux déjà lus pendant la session viennent de la mémoire
// (les Demandes se relisent toutes les 15 s sans rappeler le serveur). Si la lecture échoue (par exemple tant que le script n'est pas lancé), les lignes reviennent sans @nom et on ne réessaie qu'après 60 s.
const usernameCache = new Map();
let usernamesRetryAt = 0;
export async function attachUsernames(rows) {
  if (!rows) return rows; // null (erreur de chargement) reste null : l'appelant sait la différence avec « aucun Bibax »
  const list = rows;
  const missing = [...new Set(list.map((r) => r.userId).filter((id) => id && !usernameCache.has(id)))];
  if (missing.length > 0 && Date.now() >= usernamesRetryAt) {
    for (let i = 0; i < missing.length; i += 500) {
      const chunk = missing.slice(i, i + 500);
      const { data, error } = await supabase.rpc("get_usernames_by_ids", { p_user_ids: chunk });
      if (error) {
        console.error("attachUsernames:", error);
        usernamesRetryAt = Date.now() + 60000;
        break;
      }
      const found = new Map((data || []).map((r) => [r.user_id, r.username]));
      for (const id of chunk) usernameCache.set(id, found.get(id) || "");
    }
  }
  return list.map((r) => ({ ...r, username: usernameCache.get(r.userId) || "" }));
}

// Même chose pour des Bibax repérés par leur CODE (écran « Ajouter un Bibax » : résultats de la recherche par nom, carte du Bibax trouvé), où l'on n'a pas leur compte (`userId`).
// Une lecture groupée par la fonction `get_usernames_by_bibro_codes` (script « bibamus-sql-bibax-noms-d-utilisateur-codes.sql »), 200 codes à la fois, avec la même mémoire de session et la même pause de 60 s en cas d'échec.
// Rend un objet { CODE: "@nom sans le @" } (les codes en majuscules) ; un Bibax sans @nom, ou bloqué, n'y figure pas.
const usernameByCodeCache = new Map();
let usernamesByCodeRetryAt = 0;
export async function loadUsernamesByBibroCodes(codes) {
  const wanted = [...new Set((codes || []).map((c) => (c || "").trim().toUpperCase()).filter(Boolean))];
  const missing = wanted.filter((c) => !usernameByCodeCache.has(c));
  if (missing.length > 0 && Date.now() >= usernamesByCodeRetryAt) {
    for (let i = 0; i < missing.length; i += 200) {
      const chunk = missing.slice(i, i + 200);
      const { data, error } = await supabase.rpc("get_usernames_by_bibro_codes", { p_codes: chunk });
      if (error) {
        console.error("loadUsernamesByBibroCodes:", error);
        usernamesByCodeRetryAt = Date.now() + 60000;
        break;
      }
      const found = new Map((data || []).map((r) => [String(r.bibro_code || "").toUpperCase(), r.username]));
      for (const c of chunk) usernameByCodeCache.set(c, found.get(c) || "");
    }
  }
  const byCode = {};
  for (const c of wanted) if (usernameByCodeCache.get(c)) byCode[c] = usernameByCodeCache.get(c);
  return byCode;
}

// Le nombre de Bibax en commun de personnes repérées par leur CODE Bibax (Demandes reçues et envoyées, résultats de la recherche par nom dans « Ajouter un Bibax »).
// Une lecture groupée par la fonction `get_mutual_bibax_counts_by_bibro_codes` (script « bibamus-sql-bibax-en-commun-par-codes.sql »), 200 codes à la fois. Le nombre change quand on ajoute des Bibax : il est gardé
// 5 minutes seulement (les Demandes se relisent toutes les 15 s sans rappeler le serveur). En cas d'échec (par exemple tant que le script n'est pas lancé) : pas de nombre, et on ne réessaie qu'après 60 s.
// Rend un objet { CODE: nombre } (les codes en majuscules), 0 compris : une personne sans Bibax en commun a bien 0 (les écrans écrivent « 0 Bibax en commun »). Un code absent de l'objet = inconnu (lecture échouée) : les écrans n'affichent rien.
const mutualByCodeCache = new Map();
let mutualsByCodeRetryAt = 0;
export async function loadMutualCountsByBibroCodes(codes) {
  const wanted = [...new Set((codes || []).map((c) => (c || "").trim().toUpperCase()).filter(Boolean))];
  const now = Date.now();
  const missing = wanted.filter((c) => !mutualByCodeCache.has(c) || now - mutualByCodeCache.get(c).at > 5 * 60 * 1000);
  if (missing.length > 0 && now >= mutualsByCodeRetryAt) {
    for (let i = 0; i < missing.length; i += 200) {
      const chunk = missing.slice(i, i + 200);
      const { data, error } = await supabase.rpc("get_mutual_bibax_counts_by_bibro_codes", { p_codes: chunk });
      if (error) {
        console.error("loadMutualCountsByBibroCodes:", error);
        mutualsByCodeRetryAt = Date.now() + 60000;
        break;
      }
      const found = new Map((data || []).map((r) => [String(r.bibro_code || "").toUpperCase(), r.mutual_bibax_count || 0]));
      for (const c of chunk) mutualByCodeCache.set(c, { n: found.get(c) || 0, at: Date.now() });
    }
  }
  const byCode = {};
  for (const c of wanted) if (mutualByCodeCache.has(c)) byCode[c] = mutualByCodeCache.get(c).n;
  return byCode;
}

// Ajoute `mutual` (nombre de Bibax en commun ; null si inconnu) à des lignes qui ont un `bibroCode` (les Demandes). Null reste null.
export async function attachMutualCounts(rows) {
  if (!rows) return rows;
  const byCode = await loadMutualCountsByBibroCodes(rows.map((r) => r.bibroCode));
  return rows.map((r) => {
    const n = byCode[(r.bibroCode || "").toUpperCase()];
    return { ...r, mutual: n === undefined ? null : n };
  });
}

export async function loadPendingBibaxRequests() {
  const { data, error } = await supabase.rpc("get_pending_bibax_requests");
  if (error) {
    console.error("loadPendingBibaxRequests:", error);
    return [];
  }
  return data.map((r) => ({ relationshipId: r.relationship_id, userId: r.user_id, name: r.name, lastName: r.last_name, nickname: r.nickname, avatarUrl: r.avatar_url, bibroCode: r.bibro_code, city: r.city, locality: r.locality, country: prettifyCountry(r.country), createdAt: r.created_at }));
}

export async function loadSentBibaxRequests() {
  const { data, error } = await supabase.rpc("get_sent_bibax_requests");
  if (error) {
    console.error("loadSentBibaxRequests:", error);
    return [];
  }
  return data.map((r) => ({ relationshipId: r.relationship_id, userId: r.user_id, name: r.name, lastName: r.last_name, nickname: r.nickname, avatarUrl: r.avatar_url, bibroCode: r.bibro_code, city: r.city, locality: r.locality, country: prettifyCountry(r.country), createdAt: r.created_at }));
}

export async function cancelBibaxRequest(relationshipId) {
  const { data, error } = await supabase.rpc("cancel_bibax_request", { p_relationship_id: relationshipId });
  if (error) return { error: error.message };
  return data;
}

export async function loadBibaxSuggestions(limit = 10) {
  const { data, error } = await supabase.rpc("get_bibax_suggestions", { p_limit: limit });
  if (error) {
    console.error("loadBibaxSuggestions:", error);
    return [];
  }
  return data.map((r) => ({ userId: r.user_id, name: r.name, lastName: r.last_name, nickname: r.nickname, avatarUrl: r.avatar_url, bibroCode: r.bibro_code, city: r.city, locality: r.locality, country: prettifyCountry(r.country), mutualCount: r.mutual_count, distanceKm: r.distance_km }));
}

// « Supprimer » une suggestion : la personne n'est plus jamais proposée à celui qui l'écarte (elle n'en est pas prévenue et reste trouvable par la recherche ou son code Bibax).
// L'écran retire la carte tout de suite ; si l'enregistrement échoue, la suggestion revient simplement à la prochaine lecture.
export async function dismissBibaxSuggestion(userId) {
  const { error } = await supabase.rpc("dismiss_bibax_suggestion", { p_user_id: userId });
  if (error) console.error("dismissBibaxSuggestion:", error);
}
