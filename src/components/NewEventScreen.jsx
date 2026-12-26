// ============================================================
// Écran de création d'un nouvel événement/salon — copié tel
// quel depuis le prototype Claude.
// ============================================================
import React, { useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon, TokenPinkIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, PrimaryButton, SectionTitle, EntityAvatar } from "./ui.jsx";
import { ParticipantsEditor, PublicVenueSearchPicker } from "./Pickers.jsx";
import { NearbyVenueSuggestions } from "./NearbyVenueSuggestions.jsx";
import { capitalizeFirst, todayISO } from "../utils.js";
import { loadMyClubs } from "../data/sharedDirectories.js";
import { venuePillStyle, VENUE_PILL_AVATAR } from "./PillTabs.jsx";

// `prefill` (facultatif, BibaRoom créé depuis la fiche d'un événement privé, décidé par Mehdi le 2026-12-25) : { name (le titre de l'événement), date (son jour, AAAA-MM-JJ), venueId et venueName (son Lieu, seulement
// si c'est un Lieu du répertoire), invited ([{ userId, code, name }] : les Bibax « On Fire ! » ou « Rappel », qui reçoivent l'invitation habituelle et peuvent être retirés avant de créer) }.
// Le Lieu de l'événement est montré en tête de la section « Lieu » (décidé par Mehdi le 2026-12-26) : un lieu du répertoire en pastille déjà choisie (avec sa photo ; un favori garde sa pastille habituelle dans « Favoris »), un lieu écrit à la main (`placeText`) en simple rappel : il ne peut pas devenir le lieu du salon, on choisit @Home, @Event ou un lieu.
// `prefill.venue` (le lieu du répertoire, pour sa photo et sa devise par défaut) et `prefill.placeText` (le lieu écrit à la main, sinon vide).
// Tout se modifie comme d'habitude ; la case « Publier dans BibaPulse » démarre décochée (une carte de lancement montrerait le titre d'un événement privé aux relations de l'organisateur).
export function NewEventScreen({ mode: screenKind = "solo", onCreate, onCancel, venues = [], onResolvePublicVenue, bibros = [], myUserId, prefill = null }) {
  const [name, setName] = useState(prefill ? prefill.name || "" : "");
  // Le lieu du répertoire de l'événement (favori ou non) : mêmes réglages par défaut (devise, valeur du jeton) que quand on le choisit à la main.
  const prefillVenue = prefill && prefill.venueId ? venues.find((v) => v.id === prefill.venueId) || prefill.venue || null : null;
  const [currency, setCurrency] = useState(prefillVenue && prefillVenue.defaultCurrency ? prefillVenue.defaultCurrency : "euro");
  const [date, setDate] = useState(prefill && prefill.date ? prefill.date : todayISO());
  const [jetonUnitValue, setJetonUnitValue] = useState(prefillVenue && prefillVenue.defaultCurrency === "jeton" && prefillVenue.jetonUnitValue ? String(prefillVenue.jetonUnitValue) : "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedVenueId, setSelectedVenueId] = useState(prefill && prefill.venueId ? prefill.venueId : null);
  const [eventMode, setEventMode] = useState("tournees");
  const [participants, setParticipants] = useState([]);
  // Bibax choisis dans « Participants » d'un BibaRoom : ils reçoivent une vraie invitation (et un push)
  // une fois le salon créé, comme depuis le tableau de bord de l'event. Un événement solo, lui, n'a pas
  // de salon : le nom choisi y reste un simple nom.
  const [invitedBibros, setInvitedBibros] = useState(prefill && Array.isArray(prefill.invited) ? prefill.invited : []);
  const [myClubs, setMyClubs] = useState(null);
  const [selectedClubId, setSelectedClubId] = useState(null);
  const [directoryOpenCount, setDirectoryOpenCount] = useState(0);
  // Carte « Lancement d'un BibaRoom » dans BibaPulse (visible par les relations de l'organisateur seulement) : cochée par défaut, BibaRoom seulement.
  const [publishToPulse, setPublishToPulse] = useState(!prefill);

  const isSalon = screenKind === "salon";
  const canCreate = name.trim().length > 0;

  React.useEffect(() => {
    if (isSalon && myUserId) loadMyClubs(myUserId).then(setMyClubs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSalon, myUserId]);

  // Le titre de la session est librement modifiable — sans ce repère, personnaliser le titre
  // faisait perdre toute trace visible du lieu réellement lié.
  const linkedVenueLabel =
    selectedVenueId === "@home" ? "@Home" : selectedVenueId === "@event" ? "@Event" : selectedVenueId ? venues.find((v) => v.id === selectedVenueId)?.name || (prefill && prefill.venueId === selectedVenueId ? prefill.venueName : null) : null;

  // BibaRoom créé depuis un événement : le titre est celui de l'événement, choisir ou changer de lieu ne le remplace jamais (sinon @Home ou @Event effaceraient le nom de l'événement).
  const keepTitle = !!prefill;
  const eventVenueNotFavorite = !!(prefill && prefill.venueId && prefill.venueName && !venues.some((v) => v.id === prefill.venueId));
  const eventPlaceText = prefill && !prefill.venueId && typeof prefill.placeText === "string" ? prefill.placeText.trim() : "";

  const pickVenue = (venue) => {
    if (selectedVenueId === venue.id) {
      setSelectedVenueId(null);
      return;
    }
    if (selectedVenueId === "@home") {
      setEventMode("tournees");
    }
    setSelectedVenueId(venue.id);
    if (!keepTitle) setName(venue.name);
    if (venue.defaultCurrency) {
      setCurrency(venue.defaultCurrency);
      setJetonUnitValue(venue.defaultCurrency === "jeton" && venue.jetonUnitValue ? String(venue.jetonUnitValue) : "");
    }
  };

  // La pastille du lieu de l'événement (quand ce lieu n'est pas dans mes favoris) : un appui la choisit ou la retire ; le titre de la session n'est jamais remplacé (c'est celui de l'événement).
  const pickPrefillVenue = () => {
    if (selectedVenueId === prefill.venueId) {
      setSelectedVenueId(null);
      return;
    }
    if (selectedVenueId === "@home") {
      setEventMode("tournees");
    }
    setSelectedVenueId(prefill.venueId);
    if (prefillVenue && prefillVenue.defaultCurrency) {
      setCurrency(prefillVenue.defaultCurrency);
      setJetonUnitValue(prefillVenue.defaultCurrency === "jeton" && prefillVenue.jetonUnitValue ? String(prefillVenue.jetonUnitValue) : "");
    }
  };

  const pickHome = () => {
    if (selectedVenueId === "@home") {
      setSelectedVenueId(null);
      setEventMode("tournees");
      return;
    }
    setSelectedVenueId("@home");
    if (!keepTitle) setName("@Home");
    setEventMode("openbar");
    setCurrency("euro");
  };

  const pickEventPlace = () => {
    if (selectedVenueId === "@event") {
      setSelectedVenueId(null);
      return;
    }
    if (selectedVenueId === "@home") {
      setEventMode("tournees");
    }
    setSelectedVenueId("@event");
    if (!keepTitle) setName("@Event");
  };

  const pickFromDirectory = (publicVenueOrDraft) => {
    const resolved = onResolvePublicVenue(publicVenueOrDraft);
    pickVenue(resolved);
  };

  const clearVenue = () => {
    if (selectedVenueId === "@home") {
      setEventMode("tournees");
    }
    setSelectedVenueId(null);
    if (!keepTitle) setName("");
  };

  const handleSubmit = async () => {
    if (!canCreate) return;
    setLoading(true);
    setError("");
    try {
      await onCreate(name.trim(), currency, date, parseFloat(jetonUnitValue) || 0, selectedVenueId, eventMode, participants, selectedClubId, isSalon ? invitedBibros : [], isSalon && publishToPulse);
    } catch (e) {
      setError("Un problème est survenu.\nRéessaie.");
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onCancel} />
      {/* Taille standard pour ce type de grand titre — à répliquer sur tous les titres équivalents de l'app. */}
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: "0 0 24px 0" }}>
        {isSalon ? (
          <>
            Nouveau Biba<span style={{ color: COLORS.amber }}>Room</span>
          </>
        ) : (
          "Nouvel événement"
        )}
      </h1>

      <SectionTitle>Lieu</SectionTitle>
      {eventVenueNotFavorite && (
        <div data-prefill-venue style={{ marginBottom: "16px" }}>
          <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "8px", display: "block" }}>Lieu de l'événement</label>
          <button onClick={pickPrefillVenue} style={venuePillStyle(selectedVenueId === prefill.venueId, true)}>
            <EntityAvatar photoUrl={prefill.venue ? prefill.venue.profilePhotoUrl : null} photoEmoji={prefill.venue ? prefill.venue.avatarEmoji : null} size={VENUE_PILL_AVATAR} />
            {prefill.venueName}
          </button>
        </div>
      )}
      {eventPlaceText && (
        <div data-prefill-place-text style={{ marginBottom: "16px" }}>
          <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Lieu de l'événement</label>
          <p style={{ margin: 0, fontSize: "13.5px", color: COLORS.ink, overflowWrap: "anywhere" }}>{eventPlaceText}</p>
        </div>
      )}
      <div style={{ marginBottom: "16px" }}>
        <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "8px", display: "block" }}>Favoris</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <button onClick={pickHome} style={venuePillStyle(selectedVenueId === "@home")}>
            @Home
          </button>
          <button onClick={pickEventPlace} style={venuePillStyle(selectedVenueId === "@event")}>
            @Event
          </button>
          {venues.map((v) => (
            <button key={v.id} onClick={() => pickVenue(v)} style={venuePillStyle(selectedVenueId === v.id, true)}>
              <EntityAvatar photoUrl={v.profilePhotoUrl} photoEmoji={v.avatarEmoji} size={VENUE_PILL_AVATAR} />
              {v.name}
            </button>
          ))}
        </div>
        {selectedVenueId === "@event" && (
          <p style={{ fontSize: "11.5px", color: COLORS.amber, marginTop: "8px" }}>
            Pour un lieu ponctuel sans fiche répertoriée (festival, mariage, fête d'entreprise...)
            <br />
            Tu composeras la carte boissons toi-même.
          </p>
        )}
      </div>

      <div style={{ marginBottom: "16px" }}>
        <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "8px", display: "block" }}>
          Autres lieux
        </label>
        <NearbyVenueSuggestions onPick={pickFromDirectory} selectedVenueId={selectedVenueId} forceCollapseKey={directoryOpenCount} />
        <PublicVenueSearchPicker myVenues={venues} onPick={pickFromDirectory} onOpen={() => setDirectoryOpenCount((n) => n + 1)} />
      </div>

      <div style={{ height: "1px", background: COLORS.paperAlt, margin: "18px 0 16px" }} />
      <SectionTitle>Titre de la session</SectionTitle>
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <input
          value={name}
          onChange={(e) => setName(capitalizeFirst(e.target.value))}
          placeholder="Titre de la session"
          style={{
            flex: 1,
            minWidth: 0,
            padding: "13px 14px",
            borderRadius: "10px",
            border: `2px solid ${COLORS.paperAlt}`,
            fontSize: "13.5px",
            outline: "none",
            background: COLORS.surface,
            color: COLORS.ink,
          }}
        />
        {selectedVenueId && (
          <button
            onClick={clearVenue}
            style={{ background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "0 14px", fontSize: "13px", color: COLORS.inkSoft, cursor: "pointer" }}
          >
            Changer
          </button>
        )}
      </div>
      {linkedVenueLabel && (
        <p style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", color: COLORS.amber, fontWeight: 600, marginTop: "-10px", marginBottom: "16px" }}>
          <NavIcon name="map-pin" size={13} color={COLORS.amber} />
          Lieu lié : {linkedVenueLabel}
        </p>
      )}

      <div style={{ height: "1px", background: COLORS.paperAlt, margin: "18px 0 16px" }} />
      <SectionTitle>Participants</SectionTitle>
      <div style={{ marginBottom: "20px" }}>
        <ParticipantsEditor
          names={participants}
          onChange={setParticipants}
          bibros={bibros}
          pendingInvites={isSalon ? invitedBibros.map((b) => ({ userId: b.userId, name: b.name })) : []}
          onCancelInvite={isSalon ? (userId) => setInvitedBibros((prev) => prev.filter((b) => b.userId !== userId)) : undefined}
          onInviteBibax={
            isSalon
              ? (b) =>
                  setInvitedBibros((prev) =>
                    prev.some((x) => x.userId === b.userId) ? prev : [...prev, { userId: b.userId, code: b.code, name: capitalizeFirst(b.alias || b.name) }]
                  )
              : undefined
          }
        />
      </div>
      <p style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "-14px", marginBottom: "20px" }}>
        Tu pourras toujours en ajouter plus tard.
      </p>

      {isSalon && myClubs && myClubs.length > 0 && (
        <>
          <div style={{ height: "1px", background: COLORS.paperAlt, margin: "2px 0 16px" }} />
          <SectionTitle>Lier à un BibaClub (optionnel)</SectionTitle>
          <select
            value={selectedClubId || ""}
            onChange={(e) => setSelectedClubId(e.target.value || null)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "12px 14px",
              borderRadius: "12px",
              border: `2px solid ${COLORS.paperAlt}`,
              background: COLORS.surface,
              color: COLORS.ink,
              fontSize: "13.5px",
              marginBottom: "8px",
            }}
          >
            <option value="">Aucun</option>
            {myClubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <p style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginBottom: "20px" }}>
            Pré-remplit les participants avec les membres du club, et rattache ce salon à ses statistiques.
          </p>
        </>
      )}

      <div style={{ height: "1px", background: COLORS.paperAlt, margin: "18px 0 16px" }} />
      {/* Les 4 blocs du mode (ORBIS, ARCA, PARTES, LIBER) et les 2 du type de paiement : plus fins (contour de 1,5 px, rayon de 10 px, marges et textes réduits) — Mehdi, 2026-11-19. */}
      <SectionTitle>Choix du mode</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "20px" }}>
        {[
          { key: "tournees", label: "Mode ORBIS", desc: "Tournées" },
          { key: "cagnotte", label: "Mode ARCA", desc: "Cagnotte" },
          { key: "addition", label: "Mode PARTES", desc: "Addition partagée" },
          { key: "openbar", label: "Mode LIBER", desc: "Open bar" },
        ].map((m) => (
          <button
            key={m.key}
            onClick={() => {
              setEventMode(m.key);
              if (m.key === "addition" || m.key === "openbar") setCurrency("euro");
            }}
            style={{
              textAlign: "left",
              background: eventMode === m.key ? COLORS.amber : COLORS.surface,
              color: eventMode === m.key ? COLORS.paper : COLORS.ink,
              border: `1.5px solid ${eventMode === m.key ? COLORS.amber : COLORS.paperAlt}`,
              borderRadius: "10px",
              padding: "8px 12px",
              cursor: "pointer",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: "13.5px" }}>{m.label}</div>
            <div style={{ fontSize: "11.5px", marginTop: "1px", opacity: eventMode === m.key ? 0.85 : 0.65 }}>{m.desc}</div>
          </button>
        ))}
      </div>

      {eventMode !== "openbar" && (
        <>
          {eventMode === "tournees" || eventMode === "cagnotte" ? (
            <>
              <div style={{ height: "1px", background: COLORS.paperAlt, margin: "2px 0 16px" }} />
              <SectionTitle>Type de paiement</SectionTitle>
              <div style={{ display: "flex", gap: "10px", marginBottom: currency === "jeton" ? "16px" : "auto" }}>
                <button
                  onClick={() => setCurrency("euro")}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "10px",
                    border: `1.5px solid ${currency === "euro" ? COLORS.amber : COLORS.paperAlt}`,
                    background: currency === "euro" ? COLORS.amber : COLORS.surface,
                    color: currency === "euro" ? COLORS.paper : COLORS.ink,
                    fontWeight: 700,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  € Euros
                </button>
                <button
                  onClick={() => setCurrency("jeton")}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "10px",
                    border: `1.5px solid ${currency === "jeton" ? COLORS.amber : COLORS.paperAlt}`,
                    background: currency === "jeton" ? COLORS.amber : COLORS.surface,
                    color: currency === "jeton" ? COLORS.paper : COLORS.ink,
                    fontWeight: 700,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                    <TokenPinkIcon size={17} />
                    Jetons
                  </span>
                </button>
              </div>
            </>
          ) : (
            <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginBottom: "16px" }}>L'addition partagée se règle en €.</p>
          )}
        </>
      )}

      {eventMode !== "openbar" && currency === "jeton" && (
        <div style={{ marginBottom: "auto" }}>
          <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>
            Valeur du jeton
          </label>
          <p style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "-2px", marginBottom: "10px" }}>
            Tu pourras toujours l'ajouter ou le modifier dans la gestion des produits.
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <input
              type="text"
              inputMode="decimal"
              value={jetonUnitValue}
              onChange={(e) => setJetonUnitValue(e.target.value.replace(",", "."))}
              placeholder="0.00"
              style={{
                width: "80px",
                padding: "12px 14px",
                borderRadius: "10px",
                border: `2px solid ${COLORS.paperAlt}`,
                fontSize: "15px",
                outline: "none",
                fontFamily: "'Urbanist', sans-serif",
                textAlign: "center",
              }}
            />
            <span style={{ fontSize: "13px", color: COLORS.inkSoft }}>€ par jeton acheté</span>
          </div>
        </div>
      )}

      {error && <p style={{ whiteSpace: "pre-line", fontSize: "12px", color: COLORS.wine, marginTop: "12px" }}>{error}</p>}

      {isSalon && (
        <>
          <div style={{ height: "1px", background: COLORS.paperAlt, margin: "18px 0 16px" }} />
          <button
            type="button"
            onClick={() => setPublishToPulse((v) => !v)}
            aria-pressed={publishToPulse}
            style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13.5px", color: COLORS.ink, cursor: "pointer", background: "none", border: "none", padding: 0, textAlign: "left" }}
          >
            <span
              style={{
                width: "18px",
                height: "18px",
                flexShrink: 0,
                borderRadius: "4px",
                background: publishToPulse ? COLORS.amber : "none",
                border: `2px solid ${publishToPulse ? COLORS.amber : COLORS.paperAlt}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {publishToPulse && <NavIcon name="check" size={13} color="#000" />}
            </span>
            <span>
              Publier dans{" "}
              <strong style={{ fontWeight: 800 }}>
                Biba<span style={{ color: COLORS.amber }}>Pulse</span>
              </strong>
            </span>
          </button>
        </>
      )}

      <div style={{ height: "1px", background: COLORS.paperAlt, margin: "18px 0 0" }} />
      <PrimaryButton onClick={handleSubmit} disabled={!canCreate || loading} withCheck={isSalon && !loading} style={{ marginTop: "24px", width: "100%" }}>
        {loading ? "..." : isSalon ? "Créer le BibaRoom" : "Créer l'événement →"}
      </PrimaryButton>
      <PageFooterNav onBack={onCancel} />
    </div>
  );
}
