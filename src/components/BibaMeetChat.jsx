// ============================================================
// BibaMeet : la conversation d'une rencontre, ouverte depuis « Mes propositions » (2027-01-02, voir docs/BIBAMEET.md).
// Une fenêtre plein écran posée sur « Mes propositions » : l'écran d'une conversation de BibaPing (ConversationScreen), type « meet ».
// Le serveur crée la conversation au premier partant accepté ; ici on ne connaît que son identifiant, on lit donc ses membres avant d'afficher.
// `chatOpen` : vrai tant que la rencontre est ouverte, faux en lecture seule (voir ConversationScreen).
// ============================================================
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader } from "./ui.jsx";
import { ConversationScreen } from "./ConversationScreen.jsx";
import { loadConversationMembers } from "../data/messaging.js";
import { MEET_FAILED } from "../data/bibaMeet.js";

// `proposalId` : la proposition de cette conversation (« Signaler » vise une personne de la rencontre).
export function BibaMeetChat({ conversationId, title, chatOpen, proposalId = null, onClose }) {
  const [info, setInfo] = useState(null); // null : lecture en cours ; "failed" ; { myUserId, memberIds, clearedAt }
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setInfo(null);
    loadConversationMembers(conversationId).then((r) => {
      if (alive) setInfo(r.error ? "failed" : r);
    });
    return () => {
      alive = false;
    };
  }, [conversationId, attempt]);

  return createPortal(
    <div
      role="dialog"
      aria-label={title}
      data-meet-chat
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3050, background: COLORS.paper, color: COLORS.ink, display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", height: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        {info && info !== "failed" ? (
          <ConversationScreen
            conversation={{ id: conversationId, kind: "meet", memberIds: info.memberIds, clearedAt: info.clearedAt, chatOpen, proposalId }}
            myUserId={info.myUserId}
            title={title}
            photoUrl={null}
            onBack={onClose}
          />
        ) : (
          <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
            <PageHeader onBack={onClose} />
            {info === "failed" && (
              <div data-meet-chat-failed style={{ textAlign: "center", margin: "24px 0" }}>
                <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
                <button type="button" aria-label="Réessayer" onClick={() => setAttempt((n) => n + 1)} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
                  <NavIcon name="refresh" size={22} color={COLORS.amber} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
