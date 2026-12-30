// ============================================================
// BibaCal : créer ou modifier un événement privé (décidé par Mehdi le 2026-12-24 ; cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md, SQL 23).
// Une surcouche plein écran par-dessus BibaCal, comme la fiche d'un événement. Champs : Titre, Date, Début, Fin (facultative), Lieu (un Lieu de BibAtlas
// ou un texte libre, OBLIGATOIRE depuis le 2026-12-27 : « sur Zoom », « Lieu à venir »…), Invités (facultatif : ses Bibax confirmés, SQL 24), Description (facultative), Image (facultative, SQL 28).
// Les heures se lisent à l'heure de Bruxelles. Début (décidé par Mehdi le 2026-12-27) : les jours passés sont grisés dans le calendrier, et l'heure de début s'ouvre sur 20:00 pour un nouvel événement. Les dates se choisissent dans notre petit calendrier (`DatePicker.jsx`, champ « dim. 27/12/2026 ») et non dans le calendrier natif, car celui de Safari sur iPhone ignore `min` et ne grise rien ; les heures restent natives. Début = une date et une heure ; Fin (facultative) = une date et une heure, donc un événement peut finir un autre jour (décidé par Mehdi le 2026-12-25).
// Quand on tape seulement l'heure de fin, la date de fin se remplit toute seule (le même jour, ou le lendemain si l'heure est avant ou égale à l'heure de début : une soirée qui finit après minuit) ;
// on peut la changer. Une petite croix retire la fin (date et heure) : un champ de date ou d'heure ne peut pas se vider autrement sur un téléphone.
// Modifier (décidé par Mehdi le 2026-12-25, SQL 26) : le crayon de la fiche rouvre ce même formulaire avec les valeurs de l'événement (`event`), bouton « Enregistrer », sans la ligne des invités
// (on invite depuis la fiche). Inviter un BibaClub à la création : choisi dans le sélecteur, invité juste après la création (un appel par club).
// Image (décidé par Mehdi le 2026-12-25, SQL 28) : un cadre 3:1 en dernier champ ; « + » dans le cadre vide, petite croix sur la ligne du libellé pour la retirer (rien n'est perdu avant « Enregistrer »,
// donc pas de confirmation). Le fichier choisi s'ouvre d'abord dans l'écran de cadrage (ImageCropper, décidé par Mehdi le 2026-12-25) : on fait glisser l'image pour choisir la partie visible, ✓ valide, ✕ annule
// sans rien envoyer ; une image qui a déjà le format 3:1 est prise telle quelle. Après ✓, l'image est recadrée là où on l'a placée en 1200 × 400, réduite sous 150 Ko et envoyée tout de suite à la vérification de
// contenu (uploadPrivateEventImage) ; elle n'est rattachée à l'événement qu'à « Créer » / « Enregistrer » (setPrivateEventImage), sans prévenir personne. Une image déjà enregistrée ne se recadre pas : on la
// remplace (✕ puis « + »). Une image envoyée mais jamais enregistrée est effacée plus tard par le nettoyage (SQL 29).
// ============================================================
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { searchVenues, uploadPrivateEventImage } from "../data/sharedDirectories.js";
import { PRIVATE_EVENT_LIMITS, brusselsDateTime, todayInputDate, dayKey, formatTime, createPrivateEvent, updatePrivateEvent, setPrivateEventImage, inviteToPrivateEvent, inviteClubToPrivateEvent } from "../data/bibaCal.js";
import { PrivateEventInvitePicker } from "./PrivateEventInvitePicker.jsx";
import { ImageCropper } from "./ImageCropper.jsx";
import { DateField, CalendarPanel } from "./DatePicker.jsx";

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: "12px",
  border: `2px solid ${COLORS.paperAlt}`,
  background: COLORS.surface,
  color: COLORS.ink,
  fontSize: "16px",
  fontFamily: "inherit",
};
// Un champ de date ou d'heure : de la largeur de son contenu, deux par ligne (la ligne tient à 340 px).
const dateTimeStyle = { ...fieldStyle, width: "auto", minWidth: 0, flex: "0 1 auto", padding: "12px 10px", fontSize: "16px", colorScheme: "dark" };
const labelStyle = { display: "block", fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, margin: "0 0 6px" };

const ERRORS = {
  ended: "Cet événement est déjà terminé.\nChoisis une date à venir.",
  limit: "Tu as déjà 20 événements à venir.\nAttends qu'un événement se termine.",
  venue: "Ce lieu n'est plus disponible.\nChoisis-en un autre.",
  login: "Connecte-toi pour créer un événement.",
  failed: "Impossible pour le moment.\nRéessaie dans un instant.",
};
// Les refus de la modification (SQL 26) qui ne sont pas ceux de la création.
const EDIT_ERRORS = {
  ...ERRORS,
  login: "Connecte-toi pour modifier cet événement.",
  missing: "Cet événement n'est plus disponible.",
  cancelled: "Cet événement est annulé.",
  oldEnded: "Cet événement est terminé.",
};

// Le lendemain d'une date « AAAA-MM-JJ » (calcul sur le calendrier, sans heure).
const nextDay = (dateText) => {
  const [y, m, d] = dateText.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

// Les valeurs de départ du formulaire quand on modifie un événement (heures lues à Bruxelles). La date de fin n'est « choisie à la main » que si elle diffère de celle que le formulaire aurait mise tout seul.
function editStart(event) {
  const date = dayKey(event.startsAt);
  const start = formatTime(event.startsAt);
  const end = event.endsAt ? formatTime(event.endsAt) : "";
  const auto = end && end <= start ? nextDay(date) : date;
  const endDay = event.endsAt ? dayKey(event.endsAt) : "";
  // Un Lieu de BibAtlas qu'on n'a pas pu relire garde quand même son identifiant (sinon l'enregistrement l'effacerait sans le dire).
  const hasVenue = !!event.venueId;
  const venue = hasVenue ? (event.venue && event.venue.name ? event.venue : { id: event.venueId, name: "Lieu", city: "", profilePhotoUrl: null, avatarEmoji: null }) : null;
  return {
    title: event.title || "",
    date,
    start,
    end,
    endDate: endDay && endDay !== auto ? endDay : "",
    description: event.description || "",
    placeText: hasVenue ? "" : event.placeText || "",
    venue,
    imageUrl: event.imageUrl || null,
  };
}

const DEFAULT_START_TIME = "20:00";

// `event` (facultatif) : un événement privé à modifier. Sans lui, c'est une création.
// `onCreated(id, { inviteFailed, imageFailed })` : l'événement est créé (l'écran se ferme tout seul après l'appel) ; `inviteFailed` vaut vrai si les invitations choisies n'ont pas pu partir
// (l'événement existe quand même : on peut inviter depuis sa fiche), `imageFailed` si l'image n'a pas pu être rattachée (on peut la remettre avec le crayon). Création, image et invitations sont des appels séparés au serveur (SQL 24, 26 et 28).
// `onSaved({ imageFailed })` : la modification est enregistrée (l'écran se ferme tout seul après l'appel) ; `imageFailed` vaut vrai si seul le changement d'image n'a pas pu être enregistré.
export function PrivateEventForm({ event = null, onClose, onCreated, onSaved }) {
  const editing = !!event;
  const [initial] = useState(() => (event ? editStart(event) : null));
  const [title, setTitle] = useState(initial ? initial.title : "");
  const [date, setDate] = useState(initial ? initial.date : todayInputDate());
  // Un nouvel événement s'ouvre avec 20:00 comme heure de début (décidé par Mehdi le 2026-12-27) : la plupart commencent vers là, et ajuster est plus rapide que de partir de l'heure de l'instant (17:08 ne ressemble jamais à une heure d'événement).
  const [start, setStart] = useState(initial ? initial.start : DEFAULT_START_TIME);
  const [end, setEnd] = useState(initial ? initial.end : "");
  // Le petit calendrier ouvert sous la rangée du début ou de la fin (un seul à la fois) : "start", "end" ou null.
  const [openPicker, setOpenPicker] = useState(null);
  // La date de fin choisie à la main ; vide = automatique (voir plus bas).
  const [endDate, setEndDate] = useState(initial ? initial.endDate : "");
  const [description, setDescription] = useState(initial ? initial.description : "");
  // Le lieu : le texte tapé, et (une fois choisi dans la liste) le Lieu de BibAtlas, qui remplace le texte.
  const [placeText, setPlaceText] = useState(initial ? initial.placeText : "");
  const [venue, setVenue] = useState(initial ? initial.venue : null);
  const [suggestions, setSuggestions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Les Bibax invités (facultatif) : { userId, name, lastName, avatarUrl }, choisis dans l'écran de sélection.
  const [invitees, setInvitees] = useState([]);
  // Les BibaClubs invités (facultatif) : { id, name, photoUrl }.
  const [clubs, setClubs] = useState([]);
  const [picking, setPicking] = useState(false);
  // L'image (facultative) : son adresse une fois envoyée, l'envoi en cours, le refus éventuel, et « n'a pas pu se charger » (le cadre se présente alors comme vide).
  const [imageUrl, setImageUrl] = useState(initial ? initial.imageUrl : null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [imageBroken, setImageBroken] = useState(false);
  const [cropFile, setCropFile] = useState(null); // le fichier choisi, le temps du cadrage
  const fileRef = useRef(null);

  // La recherche dans BibAtlas, 0,3 s après la dernière frappe (rien tant qu'un Lieu est choisi ou que le champ est vide).
  useEffect(() => {
    const q = placeText.trim();
    if (venue || q.length < 2) {
      setSuggestions([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchVenues(q, 6).then((found) => {
        if (!cancelled) setSuggestions(found.slice(0, 6));
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placeText, venue]);

  // Les jours passés sont grisés dans le calendrier (décidé par Mehdi le 2026-12-27) : début à partir d'aujourd'hui, fin à partir du jour du début. En modification d'un événement dont le jour est déjà passé, ce jour reste choisissable (sinon le champ afficherait une date interdite). « Aujourd'hui mais une heure passée » ne se grise pas : le message « déjà terminé » reste le filet.
  const today = todayInputDate();
  const minStartDate = editing && initial.date < today ? initial.date : today;
  const startsAt = brusselsDateTime(date, start);
  // Date de fin : celle qu'on a choisie ; sinon, dès qu'une heure de fin est tapée, le jour du début (ou le lendemain si l'heure de fin est avant ou égale à l'heure de début).
  const autoEndDate = end && start && end <= start ? nextDay(date) : date;
  const endDateValue = endDate || (end ? autoEndDate : "");
  const endsAt = startsAt && end && endDateValue ? brusselsDateTime(endDateValue, end) : null;
  const endIncomplete = !!endDateValue && !end; // une date de fin sans heure
  const endBeforeStart = !!(startsAt && endsAt && endsAt <= startsAt);
  // Le lieu est obligatoire (décidé par Mehdi le 2026-12-27 : une visio s'écrit « sur Zoom », un lieu pas encore décidé « Lieu à venir ») : un Lieu de BibAtlas choisi, ou au moins un texte libre. Le serveur, lui, accepte toujours un lieu vide (anciens événements).
  const hasPlace = !!venue || placeText.trim().length > 0;
  const ready = title.trim().length > 0 && hasPlace && !!startsAt && !endIncomplete && !endBeforeStart && !busy && !imageBusy;

  // Le fichier choisi s'ouvre d'abord dans l'écran de cadrage ; après ✓, il part tout de suite à la vérification et l'adresse rendue est gardée jusqu'à « Créer » / « Enregistrer ».
  const pickImage = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setImageError(null);
    setCropFile(file);
  };
  const sendImage = async (file, focus) => {
    setCropFile(null);
    setImageBusy(true);
    setImageError(null);
    const result = await uploadPrivateEventImage(file, focus);
    setImageBusy(false);
    if (result.error) {
      setImageError(result.error);
      return;
    }
    setImageUrl(result.url);
    setImageBroken(false);
  };
  const shownImage = imageUrl && !imageBroken ? imageUrl : null;

  const submit = async () => {
    if (!ready) return;
    if ((endsAt || new Date(startsAt.getTime() + 6 * 60 * 60 * 1000)) <= new Date()) {
      setError(ERRORS.ended);
      return;
    }
    setBusy(true);
    setError(null);
    if (editing) {
      const saved = await updatePrivateEvent(event.id, {
        title: title.trim(),
        description: description.trim(),
        startsAt,
        endsAt,
        venueId: venue ? venue.id : null,
        placeText: venue ? "" : placeText.trim(),
      });
      if (saved.error) {
        setBusy(false);
        setError(EDIT_ERRORS[saved.error === "ended" ? "oldEnded" : saved.error === "newEnded" ? "ended" : saved.error] || EDIT_ERRORS.failed);
        return;
      }
      // L'image n'est touchée que si elle a changé (envoyée, remplacée ou retirée).
      let imageFailed = false;
      if ((imageUrl || null) !== (initial.imageUrl || null)) {
        const attached = await setPrivateEventImage(event.id, imageUrl);
        imageFailed = !!attached.error;
      }
      setBusy(false);
      onSaved({ imageFailed });
      return;
    }
    const result = await createPrivateEvent({
      title: title.trim(),
      description: description.trim(),
      startsAt,
      endsAt,
      venueId: venue ? venue.id : null,
      placeText: venue ? "" : placeText.trim(),
    });
    setBusy(false);
    if (result.error) {
      setError(ERRORS[result.error] || ERRORS.failed);
      return;
    }
    let imageFailed = false;
    if (imageUrl) {
      const attached = await setPrivateEventImage(result.id, imageUrl);
      imageFailed = !!attached.error;
    }
    let inviteFailed = false;
    if (invitees.length > 0) {
      const invited = await inviteToPrivateEvent(result.id, invitees.map((p) => p.userId));
      inviteFailed = !!invited.error;
    }
    for (const club of clubs) {
      const invited = await inviteClubToPrivateEvent(result.id, club.id);
      if (invited.error) inviteFailed = true;
    }
    onCreated(result.id, { inviteFailed, imageFailed });
  };

  return createPortal(
    <div
      role="dialog"
      aria-label={editing ? "Modifier l'événement privé" : "Nouvel événement privé"}
      data-private-event-form
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div onFocus={(e) => { if (openPicker && !e.target.closest("[data-pev-datepicker]")) setOpenPicker(null); }} style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <h1 style={{ display: "flex", alignItems: "center", gap: "8px", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.15, margin: "4px 0 18px" }}>
            <NavIcon name="lock" size={20} color={COLORS.amber} />
            Événement privé
          </h1>

          <label style={labelStyle} htmlFor="pev-title">Titre</label>
          <input id="pev-title" data-pev="title" value={title} maxLength={PRIVATE_EVENT_LIMITS.title} onChange={(e) => setTitle(e.target.value)} style={{ ...fieldStyle, marginBottom: "16px" }} />

          <label style={labelStyle} htmlFor="pev-date">Début</label>
          <div style={{ display: "flex", gap: "10px", marginBottom: openPicker === "start" ? "8px" : "16px" }}>
            <DateField id="pev-date" dataKey="date" ariaLabel="Date de début" value={date} open={openPicker === "start"} onToggle={() => setOpenPicker(openPicker === "start" ? null : "start")} style={dateTimeStyle} />
            <input id="pev-start" data-pev="start" type="time" aria-label="Heure de début" value={start} onChange={(e) => setStart(e.target.value)} style={dateTimeStyle} />
          </div>
          {openPicker === "start" && (
            <CalendarPanel key="start" label="Date de début" value={date} min={minStartDate} today={today} onPick={(k) => { setDate(k); setOpenPicker(null); }} style={{ marginBottom: "16px" }} />
          )}

          {/* La croix qui retire la fin est sur la ligne du libellé, à droite : elle ne rétrécit pas les champs (à 340 px, « 03:00 AM » serait coupé). */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 0 6px", minHeight: "16px" }}>
            <label style={{ ...labelStyle, margin: 0 }} htmlFor="pev-end-date">Fin (facultatif)</label>
            {(endDate || end) && (
              <button type="button" data-pev="end-clear" title="Retirer la fin" aria-label="Retirer la fin" onClick={() => { setEndDate(""); setEnd(""); }} style={{ background: "none", border: "none", cursor: "pointer", padding: "8px", margin: "-8px -8px -8px 0", display: "flex", flexShrink: 0 }}>
                <NavIcon name="x" size={16} color={COLORS.inkSoft} />
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: "10px", marginBottom: openPicker === "end" ? "8px" : endIncomplete || endBeforeStart ? "6px" : "16px" }}>
            <DateField id="pev-end-date" dataKey="end-date" ariaLabel="Date de fin" value={endDateValue} open={openPicker === "end"} onToggle={() => setOpenPicker(openPicker === "end" ? null : "end")} style={dateTimeStyle} />
            <input id="pev-end" data-pev="end" type="time" aria-label="Heure de fin" value={end} onChange={(e) => setEnd(e.target.value)} style={dateTimeStyle} />
          </div>
          {openPicker === "end" && (
            <CalendarPanel key="end" label="Date de fin" value={endDateValue} min={date} today={today} onPick={(k) => { setEndDate(k); setOpenPicker(null); }} style={{ marginBottom: endIncomplete || endBeforeStart ? "6px" : "16px" }} />
          )}
          {(endIncomplete || endBeforeStart) && (
            <p data-pev="end-error" style={{ margin: "0 0 16px", fontSize: "12.5px", color: COLORS.alert, whiteSpace: "pre-line" }}>
              {endIncomplete ? "Ajoute l'heure de fin,\nou retire la fin." : "La fin doit être après le début."}
            </p>
          )}

          <label style={labelStyle} htmlFor="pev-place">Lieu</label>
          {venue ? (
            <div data-pev="venue" style={{ display: "flex", alignItems: "center", gap: "10px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "8px 10px", marginBottom: "16px" }}>
              <EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={36} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: "14px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{venue.name}</span>
                {venue.city && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft }}>{venue.city}</span>}
              </span>
              <button type="button" data-pev="venue-clear" title="Retirer le lieu" aria-label="Retirer le lieu" onClick={() => { setVenue(null); setPlaceText(""); }} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex" }}>
                <NavIcon name="x" size={16} color={COLORS.inkSoft} />
              </button>
            </div>
          ) : (
            <div style={{ marginBottom: "16px" }}>
              <input id="pev-place" data-pev="place" value={placeText} maxLength={PRIVATE_EVENT_LIMITS.place} onChange={(e) => setPlaceText(e.target.value)} style={fieldStyle} />
              {suggestions.length > 0 && (
                <div data-pev="suggestions" style={{ marginTop: "6px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
                  {suggestions.map((v, i) => (
                    <button
                      key={v.id}
                      type="button"
                      data-pev-suggestion={v.id}
                      onClick={() => { setVenue(v); setSuggestions([]); }}
                      style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "none", border: "none", borderTop: i === 0 ? "none" : `1px solid ${COLORS.paperAlt}`, padding: "8px 10px", textAlign: "left", cursor: "pointer", color: COLORS.ink }}
                    >
                      <EntityAvatar photoUrl={v.profilePhotoUrl} photoEmoji={v.avatarEmoji} size={32} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "13.5px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</span>
                        {v.city && <span style={{ display: "block", fontSize: "11.5px", color: COLORS.inkSoft }}>{v.city}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!editing && <span style={labelStyle}>Invités (facultatif)</span>}
          {!editing && (
          <button
            type="button"
            data-pev="invitees"
            onClick={() => setPicking(true)}
            style={{ ...fieldStyle, display: "flex", alignItems: "center", gap: "10px", textAlign: "left", cursor: "pointer", marginBottom: "16px" }}
          >
            {invitees.length === 0 && clubs.length === 0 ? (
              <>
                <NavIcon name="plus" size={16} color={COLORS.amber} />
                <span style={{ flex: 1, fontSize: "15px", fontWeight: 600 }}>Ajouter des Bibax</span>
              </>
            ) : (
              <>
                <span style={{ display: "flex", alignItems: "center", paddingLeft: "7px" }}>
                  {invitees.slice(0, 5).map((p) => (
                    <span key={p.userId} style={{ marginLeft: "-7px", display: "flex", borderRadius: "50%", boxShadow: `0 0 0 2px ${COLORS.surface}` }}>
                      <EntityAvatar photoUrl={p.avatarUrl} photoEmoji={null} size={28} />
                    </span>
                  ))}
                  {clubs.slice(0, Math.max(0, 5 - invitees.length)).map((c) => (
                    <span key={c.id} style={{ marginLeft: "-7px", display: "flex", borderRadius: "50%", boxShadow: `0 0 0 2px ${COLORS.surface}` }}>
                      <EntityAvatar photoUrl={c.photoUrl} size={28} fallbackIcon="network" />
                    </span>
                  ))}
                </span>
                <span data-pev="invitees-count" style={{ flex: 1, minWidth: 0, fontSize: "15px", fontWeight: 600 }}>
                  {[invitees.length > 0 ? (invitees.length === 1 ? "1 Bibax" : `${invitees.length} Bibax`) : "", clubs.length > 0 ? (clubs.length === 1 ? "1 BibaClub" : `${clubs.length} BibaClubs`) : ""].filter(Boolean).join(" · ")}
                </span>
              </>
            )}
            <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
          </button>
          )}

          <label style={labelStyle} htmlFor="pev-description">Description (facultatif)</label>
          <textarea id="pev-description" data-pev="description" rows={4} value={description} maxLength={PRIVATE_EVENT_LIMITS.description} onChange={(e) => setDescription(e.target.value)} style={{ ...fieldStyle, resize: "none", lineHeight: 1.4, marginBottom: "16px" }} />

          {/* L'image : la croix qui la retire est sur la ligne du libellé, comme celle de la fin ; le « + » est dans le cadre vide. */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 0 6px", minHeight: "16px" }}>
            <span style={{ ...labelStyle, margin: 0 }}>Image (facultatif)</span>
            {shownImage && !imageBusy && (
              <button type="button" data-pev="image-clear" title="Retirer l'image" aria-label="Retirer l'image" onClick={() => { setImageUrl(null); setImageError(null); setImageBroken(false); }} style={{ background: "none", border: "none", cursor: "pointer", padding: "8px", margin: "-8px -8px -8px 0", display: "flex", flexShrink: 0 }}>
                <NavIcon name="x" size={16} color={COLORS.inkSoft} />
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" data-pev="image-file" onChange={pickImage} style={{ display: "none" }} />
          <div data-pev="image-frame" style={{ position: "relative", width: "100%", aspectRatio: "3 / 1", boxSizing: "border-box", borderRadius: "12px", overflow: "hidden", background: COLORS.surface, border: shownImage ? "none" : `2px dashed ${COLORS.paperAlt}`, marginBottom: imageError ? "6px" : "20px" }}>
            {shownImage ? (
              <img data-pev="image-preview" src={shownImage} alt="" onError={() => setImageBroken(true)} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <button type="button" data-pev="image-add" aria-label="Ajouter une image" disabled={imageBusy} onClick={() => fileRef.current && fileRef.current.click()} style={{ position: "absolute", inset: 0, width: "100%", border: "none", background: "none", cursor: imageBusy ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.inkSoft, fontFamily: "inherit", fontSize: "13px" }}>
                {imageBusy ? "Envoi de l'image..." : <NavIcon name="plus" size={22} color={COLORS.inkSoft} />}
              </button>
            )}
          </div>
          {imageError && <p data-pev="image-error" style={{ margin: "0 0 20px", fontSize: "12.5px", color: COLORS.alert, whiteSpace: "pre-line" }}>{imageError}</p>}

          {error && <p data-pev="error" style={{ whiteSpace: "pre-line", fontSize: "13px", color: COLORS.alert, margin: "0 0 10px" }}>{error}</p>}
          <PrimaryButton onClick={submit} disabled={!ready} style={{ width: "100%" }}>
            {busy ? (editing ? "Enregistrement..." : "Création...") : editing ? "Enregistrer" : "Créer"}
          </PrimaryButton>
        </div>
      </div>
      {cropFile && (
        <ImageCropper
          file={cropFile}
          ratio={3}
          onCancel={() => setCropFile(null)}
          onError={() => { setCropFile(null); setImageError("Ce fichier ne se lit pas comme une image."); }}
          onConfirm={(focus) => sendImage(cropFile, focus)}
        />
      )}
      {picking && !editing && (
        <PrivateEventInvitePicker
          confirmLabel="Valider"
          initialSelected={invitees}
          initialClubs={clubs}
          onClose={() => setPicking(false)}
          onConfirm={(people, chosenClubs) => {
            setInvitees(people);
            setClubs(chosenClubs || []);
            setPicking(false);
          }}
        />
      )}
    </div>,
    document.body
  );
}
