import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { submitReport, trackEvent, searchDrinks, searchVenues, searchShops } from "../data/sharedDirectories.js";
import { makeSearchMatcher, entityNames } from "../utils.js";
import { MEET_REPORT_REASONS, MEET_REPORT_COMMENT_MAX, reportMeet, meetErrorText } from "../data/bibaMeet.js";

// Icône moderne (cercle + point d'exclamation), remplace l'ancien drapeau — cohérente avec le
// style trait fin utilisé ailleurs dans l'app.
function ReportIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="7.5" x2="12" y2="13" />
      <circle cx="12" cy="16.5" r="0.5" fill="currentColor" />
    </svg>
  );
}

// Raisons disponibles selon le type de fiche — "Établissement fermé définitivement" n'a de
// sens que pour un établissement, et "Shop fermé définitivement" que pour un shop avec Magasin
// (`canBeClosed`) : une boutique en ligne seule n'a pas de local qui ferme.
function reasonsFor(entityType, canBeClosed = false) {
  // Une rencontre de BibaMeet (décidé par Mehdi le 2027-01-02, SQL 4) : trois raisons, commentaire obligatoire dans tous les cas.
  if (entityType === "meet_proposal") return MEET_REPORT_REASONS.map((r) => ({ ...r, commentRequired: true }));
  // Publications et commentaires du Pulse : d'autres raisons que pour une fiche (pas de "fiche en double").
  if (entityType === "pulse_event" || entityType === "pulse_comment") {
    return [
      { key: "inappropriate", label: "Contenu inapproprié", commentRequired: false },
      { key: "spam", label: "Spam ou publicité", commentRequired: false },
      { key: "harassment", label: "Harcèlement ou propos blessants", commentRequired: false },
      { key: "personal_info", label: "Photo ou information personnelle sans accord", commentRequired: false },
      { key: "other", label: "Autre raison", commentRequired: true },
    ];
  }
  // Un événement de BibaCal (décidé par Mehdi le 2026-12-22) : surtout « annulé » ou « pas les bonnes infos » ; pas de « fiche en double » (rien à chercher), ni de suggestion (même chose que « incorrect »).
  if (entityType === "event") {
    return [
      { key: "cancelled", label: "Événement annulé", commentRequired: false },
      { key: "wrong_info", label: "Information(s) incorrecte(s)", commentRequired: true },
      { key: "inappropriate", label: "Contenu inapproprié", commentRequired: true },
      { key: "other", label: "Autre raison", commentRequired: true },
    ];
  }
  // Un événement PRIVÉ (SQL 33, décidé par Mehdi le 2026-12-26) : seulement « Contenu inapproprié » et « Autre raison », commentaire obligatoire dans les deux cas.
  if (entityType === "private_event") {
    return [
      { key: "inappropriate", label: "Contenu inapproprié", commentRequired: true },
      { key: "other", label: "Autre raison", commentRequired: true },
    ];
  }
  const base = [
    { key: "suggestion", label: "Suggestion de modification", commentRequired: true },
    { key: "wrong_info", label: "Information(s) incorrecte(s)", commentRequired: true },
    { key: "duplicate", label: "Fiche en double", commentRequired: false },
    { key: "inappropriate", label: "Contenu inapproprié", commentRequired: true },
    { key: "other", label: "Autre raison", commentRequired: true },
  ];
  if (entityType === "venue") {
    return [{ key: "closed_permanently", label: "Établissement fermé définitivement", commentRequired: false }, ...base];
  }
  if (entityType === "shop" && canBeClosed) {
    return [{ key: "closed_permanently", label: "Shop fermé définitivement", commentRequired: false }, ...base];
  }
  return base;
}

// entityType: "venue" | "drink" | "brand" | "producer" | "shop" | "event" (un événement de BibaCal) | "private_event" (un événement privé de BibaCal). directory: liste des fiches du même
// type ({id, name}[]), pour identifier précisément quelle fiche est dupliquée. canBeClosed : pour un
// shop, vrai s'il a un Magasin (propose alors « Shop fermé définitivement »).
// `reportedUserId` : pour une rencontre (« meet_proposal »), la personne signalée (l'identifiant du compte).
export function ReportModal({ entityType, entityId, myBibroCode, directory = [], onClose, initialReason = null, canBeClosed = false, reportedUserId = null }) {
  const [reason, setReason] = useState(initialReason);
  const [comment, setComment] = useState("");
  const [duplicateQuery, setDuplicateQuery] = useState("");
  const [duplicateTarget, setDuplicateTarget] = useState(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  // SQL 35 : la personne avait déjà signalé cet événement (un seul signalement par personne et par événement, même après son traitement).
  const [alreadyReported, setAlreadyReported] = useState(false);
  const [error, setError] = useState(null);

  const REASONS = reasonsFor(entityType, canBeClosed);
  const selectedReason = REASONS.find((r) => r.key === reason);
  const commentRequired = selectedReason?.commentRequired;
  const isDuplicate = reason === "duplicate";

  const [drinkDuplicateMatches, setDrinkDuplicateMatches] = useState([]);
  useEffect(() => {
    if (entityType !== "drink" || !isDuplicate || duplicateQuery.trim().length < 2) {
      setDrinkDuplicateMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      searchDrinks(duplicateQuery.trim(), 5).then((results) => setDrinkDuplicateMatches(results.filter((d) => d.id !== entityId)));
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, isDuplicate, duplicateQuery]);

  const [venueDuplicateMatches, setVenueDuplicateMatches] = useState([]);
  useEffect(() => {
    if (entityType !== "venue" || !isDuplicate || duplicateQuery.trim().length < 2) {
      setVenueDuplicateMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      searchVenues(duplicateQuery.trim(), 5).then((results) => setVenueDuplicateMatches(results.filter((v) => v.id !== entityId)));
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, isDuplicate, duplicateQuery]);

  const [shopDuplicateMatches, setShopDuplicateMatches] = useState([]);
  useEffect(() => {
    if (entityType !== "shop" || !isDuplicate || duplicateQuery.trim().length < 2) {
      setShopDuplicateMatches([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchShops(duplicateQuery.trim(), 6).then((results) => {
        if (!cancelled && results) setShopDuplicateMatches(results.filter((s) => s.id !== entityId).slice(0, 5));
      });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, isDuplicate, duplicateQuery]);

  // Pour "brand"/"producer" (pas encore migrés vers une recherche serveur), directory
  // reste la liste déjà chargée en mémoire par l'appelant.
  const matchesDuplicate = makeSearchMatcher(duplicateQuery);
  const duplicateMatches =
    entityType === "drink"
      ? drinkDuplicateMatches
      : entityType === "venue"
      ? venueDuplicateMatches
      : entityType === "shop"
      ? shopDuplicateMatches
      : isDuplicate && duplicateQuery.trim().length >= 2
      ? directory.filter((d) => d.id !== entityId && matchesDuplicate(entityNames(d))).slice(0, 5)
      : [];

  const canSubmit = reason && (!commentRequired || comment.trim().length > 0) && (!isDuplicate || duplicateTarget);

  const handleSubmit = async () => {
    setSending(true);
    setError(null);
    const result =
      entityType === "meet_proposal"
        ? await reportMeet(entityId, reason, comment.trim(), reportedUserId)
        : await submitReport(entityType, entityId, reason, comment, myBibroCode, isDuplicate ? duplicateTarget : null);
    setSending(false);
    if (result.alreadyReported) {
      setAlreadyReported(true);
      return;
    }
    if (result.error) {
      setError(entityType === "meet_proposal" ? meetErrorText(result.error, "day") : "Une erreur est survenue.\nRéessaie.");
      return;
    }
    trackEvent("report_submitted", entityType, myBibroCode, { reason });
    setDone(true);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 110 }}>
      <div
        style={{
          background: COLORS.surface,
          borderRadius: "20px 20px 0 0",
          padding: "24px 20px calc(32px + env(safe-area-inset-bottom, 0px)) 20px",
          width: "100%",
          maxWidth: "480px",
          maxHeight: "80vh",
          overflowY: "auto",
          boxSizing: "border-box",
        }}
      >
        {alreadyReported ? (
          <>
            <p data-report-already style={{ fontSize: "15px", color: COLORS.ink, fontWeight: 700, marginBottom: "20px" }}>
              {entityType === "event" || entityType === "private_event" ? "Tu as déjà signalé cet événement." : entityType === "meet_proposal" ? "Tu as déjà signalé cette rencontre." : "Tu as déjà fait ce signalement."}
            </p>
            <button
              onClick={onClose}
              style={{ width: "100%", background: COLORS.amber, border: "none", borderRadius: "10px", padding: "13px", fontWeight: 700, color: COLORS.paper, cursor: "pointer" }}
            >
              Fermer
            </button>
          </>
        ) : done ? (
          <>
            <p style={{ fontSize: "15px", color: COLORS.ink, fontWeight: 700, marginBottom: "8px" }}>Merci, ton signalement a bien été transmis.</p>
            <p data-report-done-note style={{ fontSize: "13px", color: COLORS.inkSoft, marginBottom: "20px", whiteSpace: "pre-line" }}>
              {"Un membre de l'équipe va l'examiner.\nPour des raisons de confidentialité, le résultat du traitement de ce signalement ne te sera pas notifié."}
            </p>
            <button
              onClick={onClose}
              style={{ width: "100%", background: COLORS.amber, border: "none", borderRadius: "10px", padding: "13px", fontWeight: 700, color: COLORS.paper, cursor: "pointer" }}
            >
              Fermer
            </button>
          </>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.ink, margin: 0, display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "4px", height: "20px", background: COLORS.amber, borderRadius: "2px", display: "inline-block" }} />
                {entityType === "pulse_event" ? "Signaler cette publication" : entityType === "pulse_comment" ? "Signaler ce commentaire" : entityType === "event" || entityType === "private_event" ? "Signaler cet événement" : entityType === "meet_proposal" ? "Signaler cette rencontre" : "Signaler cette fiche"}
              </h2>
              <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "20px", cursor: "pointer" }}>
                ✕
              </button>
            </div>

            <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, fontWeight: 600, marginBottom: "8px" }}>Quelle est la raison ?</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
              {REASONS.map((r) => (
                <button
                  key={r.key}
                  onClick={() => {
                    setReason(r.key);
                    setDuplicateTarget(null);
                    setDuplicateQuery("");
                  }}
                  style={{
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    border: `2px solid ${reason === r.key ? COLORS.amber : COLORS.paperAlt}`,
                    background: reason === r.key ? COLORS.surfaceAlt : "none",
                    color: COLORS.ink,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {isDuplicate && (
              <div style={{ marginBottom: "16px" }}>
                <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, fontWeight: 600, marginBottom: "8px" }}>De quelle fiche s'agit-il ? *</p>
                {duplicateTarget ? (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 14px",
                      borderRadius: "10px",
                      border: `2px solid ${COLORS.amber}`,
                      background: COLORS.surfaceAlt,
                    }}
                  >
                    <span style={{ fontSize: "14px", color: COLORS.ink }}>{duplicateTarget.name}</span>
                    <button onClick={() => setDuplicateTarget(null)} style={{ background: "none", border: "none", color: COLORS.inkSoft, cursor: "pointer" }}>
                      ✕
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      value={duplicateQuery}
                      onChange={(e) => setDuplicateQuery(e.target.value)}
                      placeholder="Rechercher par nom..."
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: `2px solid ${COLORS.paperAlt}`,
                        fontSize: "14px",
                        color: COLORS.ink,
                        background: "none",
                        boxSizing: "border-box",
                      }}
                    />
                    {duplicateMatches.length > 0 && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "8px" }}>
                        {duplicateMatches.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setDuplicateTarget(m)}
                            style={{ textAlign: "left", padding: "10px 12px", borderRadius: "8px", border: `1px solid ${COLORS.paperAlt}`, background: "none", color: COLORS.ink, fontSize: "13.5px", cursor: "pointer" }}
                          >
                            {m.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, fontWeight: 600, marginBottom: "8px" }}>
              Commentaire {commentRequired ? "*" : "(optionnel)"}
            </p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={entityType === "meet_proposal" ? MEET_REPORT_COMMENT_MAX : undefined}
              placeholder={commentRequired ? "Merci de préciser le problème rencontré." : ""}
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: "10px",
                border: `2px solid ${COLORS.paperAlt}`,
                fontSize: "14px",
                color: COLORS.ink,
                background: "none",
                boxSizing: "border-box",
                marginBottom: "16px",
                fontFamily: "inherit",
                resize: "none",
              }}
            />

            {error && <p style={{ whiteSpace: "pre-line", color: COLORS.wine, fontSize: "13px", marginBottom: "12px" }}>{error}</p>}

            <button
              onClick={handleSubmit}
              disabled={!canSubmit || sending}
              style={{
                width: "100%",
                background: COLORS.amber,
                border: "none",
                borderRadius: "10px",
                padding: "13px",
                fontWeight: 700,
                color: COLORS.paper,
                cursor: "pointer",
                opacity: !canSubmit || sending ? 0.5 : 1,
              }}
            >
              {sending ? "Envoi..." : "Envoyer le signalement"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export { ReportIcon };
