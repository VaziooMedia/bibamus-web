// ============================================================
// BibaMeet : « Mes propositions » (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md).
// Une fenêtre plein écran posée sur la page, deux parties :
//   - « Mes propositions » : mes verres proposés (lieu, moment, mot, places), avec les demandes reçues : un petit ✓ pour accepter, une petite croix (avec confirmation)
//     pour refuser ; une petite croix (avec confirmation) pour annuler la proposition ;
//   - « Mes demandes » : les propositions des autres auxquelles j'ai répondu « Je suis partant » (demande envoyée ou « Tu es accepté »), avec la croix pour la retirer.
// Le petit rond du lieu (le jour J, de 24 h avant à 10 jours après) ouvre le jour J d'une rencontre acceptée (voir BibaMeetDay.jsx).
// Après chaque geste on relit tout au serveur (accepter la dernière place refuse les autres demandes d'elles-mêmes) ; seuls les refus du serveur affichent un message.
// ============================================================
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, BlockTitle } from "./ui.jsx";
import { notify } from "./MessageToast.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { loadMyProposals, loadMyRequests, acceptMeetRequest, declineMeetRequest, cancelMeetProposal, withdrawMeet, meetPendingCount, meetWhen, meetErrorText, meetChatTitle, meetDayOpen, meetAcceptedText, MEET_FAILED, MEET_INTENTS } from "../data/bibaMeet.js";
import { BibaMeetChat } from "./BibaMeetChat.jsx";
import { BibaMeetDay } from "./BibaMeetDay.jsx";
import { cardStyle, Avatar, RoundIcon, Pill, WhereWhen } from "./BibaMeetParts.jsx";

const intentLabel = (key) => MEET_INTENTS.find((i) => i.key === key)?.label || key;

// Le jour J d'une rencontre : une personne est acceptée, la rencontre n'est ni annulée ni masquée, et on est dans la fenêtre du jour J (le serveur juge ensuite chaque geste).
const dayAvailableProposal = (p) => p.requests.some((r) => r.status === "accepted") && (p.status === "open" || p.status === "full") && !p.hidden && meetDayOpen(p.startsAt);
const dayAvailableRequest = (q) => q.requestStatus === "accepted" && q.proposalStatus !== "cancelled" && meetDayOpen(q.startsAt);
// « Annuler » au jour J : comme sur les cartes, avant le rendez-vous seulement.
const canCancelProposal = (p) => p.startsAt > new Date() && (p.status === "open" || p.status === "full");
const canCancelRequest = (q) => q.startsAt > new Date() && q.proposalStatus !== "cancelled";

// `dayFirst` : l'identifiant d'une proposition quand on arrive depuis une alerte du jour J (« arrivé », « rappel ») : son jour J s'ouvre tout de suite par-dessus.
export function BibaMeetMine({ onClose, onCount, focusId = null, dayFirst = null, myGender = null }) {
  const [data, setData] = useState(null); // null : lecture en cours ; "failed" ; { proposals, requests }
  // Ouverte depuis une alerte (2027-01-02) : la carte de cette proposition est mise en avant (bordure verte) et amenée à l'écran ; si elle n'existe plus, un message le dit.
  const rootRef = useRef(null);
  const focusDone = useRef(false);
  // La conversation d'une rencontre ouverte par-dessus : { id, title, open } ou null.
  const [chat, setChat] = useState(null);
  // Le jour J d'une rencontre ouvert par-dessus : { id, venueName, startsAt, canCancel } ou null.
  const [day, setDay] = useState(null);
  const dayFirstDone = useRef(false);
  const [busy, setBusy] = useState(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(
    async (quiet) => {
      if (!quiet) setData(null);
      const [a, b] = await Promise.all([loadMyProposals(), loadMyRequests()]);
      if (!alive.current) return;
      if (a.error || b.error) {
        if (quiet) notify(MEET_FAILED, "error");
        else setData("failed");
        return;
      }
      setData({ proposals: a.proposals, requests: b.requests });
      onCount(meetPendingCount(a.proposals));
    },
    [onCount]
  );
  useEffect(() => {
    load(false);
  }, [load]);
  useEffect(() => {
    if (!focusId || focusDone.current || !data || data === "failed") return;
    focusDone.current = true;
    const card = rootRef.current && [...rootRef.current.querySelectorAll("[data-mine-proposal], [data-mine-myrequest]")].find((el) => el.getAttribute("data-mine-proposal") === focusId || el.getAttribute("data-mine-myrequest") === focusId);
    if (card) card.scrollIntoView({ block: "center" });
    else notify("Cette proposition\nn'est plus disponible.", "error");
  }, [data, focusId]);
  // Une alerte du jour J ouvre le jour J de la rencontre quand il existe (rencontre avec une personne acceptée, dans la fenêtre du jour J) ; sinon « Mes propositions » reste sur la carte.
  useEffect(() => {
    if (!dayFirst || dayFirstDone.current || !data || data === "failed") return;
    dayFirstDone.current = true;
    const p = data.proposals.find((x) => x.id === dayFirst);
    if (p && dayAvailableProposal(p)) {
      setDay({ id: p.id, venueName: p.venueName, startsAt: p.startsAt, canCancel: canCancelProposal(p) });
      return;
    }
    const q = data.requests.find((x) => x.proposalId === dayFirst);
    if (q && dayAvailableRequest(q)) setDay({ id: q.proposalId, venueName: q.venueName, startsAt: q.startsAt, canCancel: canCancelRequest(q) });
  }, [data, dayFirst]);

  // Un geste : une seule action à la fois ; le serveur répond, puis on relit tout (même après un refus : ce qui a changé s'affiche).
  const act = async (key, run, context) => {
    if (busy) return;
    setBusy(key);
    const result = await run();
    if (!alive.current) return;
    if (result.error) notify(meetErrorText(result.error, context), "error");
    await load(true);
    if (alive.current) setBusy(null);
  };

  const accept = (r) => act("accept:" + r.requestId, () => acceptMeetRequest(r.requestId), "request");
  const decline = async (r) => {
    const ok = await askConfirm({ title: `Refuser ${r.firstName || "cette personne"} ?`, message: "La personne n'est pas prévenue.", confirmLabel: "Refuser", danger: true });
    if (ok) act("decline:" + r.requestId, () => declineMeetRequest(r.requestId), "request");
  };
  const cancel = async (p) => {
    const accepted = p.requests.filter((r) => r.status === "accepted").length;
    const ok = await askConfirm({
      title: "Annuler ta proposition ?",
      message: accepted > 0 ? "Les personnes acceptées\nsont prévenues." : "Elle ne sera plus visible.",
      confirmLabel: "Oui, annuler",
      cancelLabel: "Non, la garder",
      danger: true,
    });
    if (ok) act("cancel:" + p.id, () => cancelMeetProposal(p.id));
  };
  const withdraw = async (q) => {
    const ok = await askConfirm({
      title: "Retirer ta demande ?",
      message: q.requestStatus === "accepted" ? "Tu quittes cette rencontre.\nL'auteur est prévenu." : "L'auteur ne verra plus ta demande.",
      confirmLabel: "Retirer",
      danger: true,
    });
    if (ok) act("withdraw:" + q.proposalId, () => withdrawMeet(q.proposalId));
  };

  const now = new Date();
  const proposals = data && data !== "failed" ? data.proposals.filter((p) => p.status !== "cancelled") : [];
  const requests = data && data !== "failed" ? data.requests : [];

  const proposalCard = (p) => {
    const past = p.startsAt <= now;
    const canCancel = !past && (p.status === "open" || p.status === "full");
    const canAnswer = p.status === "open" && !p.hidden && !past;
    const seatsText = p.intent === "rencard" ? null : p.status === "full" || p.seatsLeft === 0 ? "Complet" : `${p.seatsLeft} ${p.seatsLeft > 1 ? "places" : "place"}`;
    return (
      <div key={p.id} data-mine-proposal={p.id} data-mine-focus={focusId === p.id ? "1" : undefined} style={{ ...cardStyle, ...(focusId === p.id ? { borderColor: COLORS.amber } : null), display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <WhereWhen venue={p.venueName} startsAt={p.startsAt} />
          </div>
          <span style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            {dayAvailableProposal(p) && <RoundIcon name="map-pin-check" accent label="Le jour J" dataKey={"day:" + p.id} onClick={() => setDay({ id: p.id, venueName: p.venueName, startsAt: p.startsAt, canCancel: canCancelProposal(p) })} />}
            {p.conversationId && <RoundIcon name="send" iconColor={COLORS.amber} label="Ouvrir la conversation" dataKey={"chat:" + p.id} onClick={() => setChat({ id: p.conversationId, title: meetChatTitle(p.venueName), open: p.chatOpen, proposalId: p.id })} />}
            {canCancel && <RoundIcon name="x" label="Annuler ma proposition" dataKey={"cancel:" + p.id} disabled={!!busy} onClick={() => cancel(p)} />}
          </span>
        </div>
        {p.note && (
          <div data-mine-note style={{ fontSize: "13.5px", lineHeight: 1.45, color: COLORS.ink, fontStyle: "italic", overflowWrap: "anywhere" }}>{`« ${p.note} »`}</div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
          <span style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <Pill dataKey="intent">{intentLabel(p.intent)}</Pill>
            {p.noAlcohol && <Pill accent dataKey="noalcohol">Sans alcool</Pill>}
          </span>
          {seatsText && <span data-mine-seats style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>{seatsText}</span>}
        </div>
        {p.hidden && (
          <div data-mine-hidden style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", color: COLORS.ink }}>
            <span style={{ display: "flex", flexShrink: 0 }}><NavIcon name="eye-off" size={15} color={COLORS.pinkFluo} /></span>
            Masquée
          </div>
        )}
        <div style={{ height: "1px", background: COLORS.paperAlt }} />
        {p.requests.length === 0 ? (
          <div data-mine-norequest style={{ fontSize: "13px", color: COLORS.inkSoft }}>Pas encore de demande.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {p.requests.map((r) => (
              <div key={r.requestId} data-mine-request={r.requestId} data-mine-request-status={r.status} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Avatar url={r.avatarUrl} size={38} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div data-mine-who style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {r.age != null ? `${r.firstName}, ${r.age}` : r.firstName}
                  </div>
                  {r.commonBibax > 0 && <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{`${r.commonBibax} Bibax en commun`}</div>}
                </div>
                {r.status === "accepted" ? (
                  <span data-mine-accepted title="Accepté" style={{ display: "flex", flexShrink: 0, paddingRight: "8px" }}>
                    <NavIcon name="check" size={20} color={COLORS.amber} />
                  </span>
                ) : canAnswer ? (
                  <span style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                    <RoundIcon name="x" label={`Refuser ${r.firstName}`} dataKey={"decline:" + r.requestId} disabled={!!busy} onClick={() => decline(r)} />
                    <RoundIcon name="check" label={`Accepter ${r.firstName}`} accent dataKey={"accept:" + r.requestId} disabled={!!busy} onClick={() => accept(r)} />
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const requestCard = (q) => {
    const past = q.startsAt <= now;
    const cancelled = q.proposalStatus === "cancelled";
    return (
      <div key={q.proposalId} data-mine-myrequest={q.proposalId} data-mine-myrequest-status={cancelled ? "cancelled" : q.requestStatus} data-mine-focus={focusId === q.proposalId ? "1" : undefined} style={{ ...cardStyle, ...(focusId === q.proposalId ? { borderColor: COLORS.amber } : null), display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Avatar url={q.avatarUrl} size={46} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div data-mine-who style={{ fontSize: "15.5px", fontWeight: 700, color: COLORS.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {q.age != null ? `${q.firstName}, ${q.age}` : q.firstName}
            </div>
            <div data-mine-state style={{ fontSize: "12.5px", marginTop: "2px", fontWeight: q.requestStatus === "accepted" && !cancelled ? 700 : 400, color: q.requestStatus === "accepted" && !cancelled ? COLORS.amber : COLORS.inkSoft }}>
              {cancelled ? "Annulée" : q.requestStatus === "accepted" ? meetAcceptedText(myGender) : "Demande envoyée"}
            </div>
          </div>
          <span style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            {dayAvailableRequest(q) && <RoundIcon name="map-pin-check" accent label="Le jour J" dataKey={"day:" + q.proposalId} onClick={() => setDay({ id: q.proposalId, venueName: q.venueName, startsAt: q.startsAt, canCancel: canCancelRequest(q) })} />}
            {q.conversationId && <RoundIcon name="send" iconColor={COLORS.amber} label="Ouvrir la conversation" dataKey={"chat:" + q.proposalId} onClick={() => setChat({ id: q.conversationId, title: meetChatTitle(q.venueName), open: q.chatOpen, proposalId: q.proposalId })} />}
            {!cancelled && !past && <RoundIcon name="x" label="Retirer ma demande" dataKey={"withdraw:" + q.proposalId} disabled={!!busy} onClick={() => withdraw(q)} />}
          </span>
        </div>
        <div style={{ height: "1px", background: COLORS.paperAlt }} />
        <WhereWhen venue={q.venueName} startsAt={q.startsAt} />
      </div>
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-label="Mes propositions"
      data-meet-mine
      ref={rootRef}
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <div style={{ height: "12px" }} />
          {data === "failed" && (
            <div data-mine-failed style={{ textAlign: "center", margin: "24px 0" }}>
              <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
              <button type="button" aria-label="Réessayer" onClick={() => load(false)} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
                <NavIcon name="refresh" size={22} color={COLORS.amber} />
              </button>
            </div>
          )}
          {data && data !== "failed" && proposals.length === 0 && requests.length === 0 && (
            <p data-mine-empty style={{ fontSize: "14px", color: COLORS.inkSoft, textAlign: "center", margin: "24px 0", whiteSpace: "pre-line" }}>Rien pour l'instant.</p>
          )}
          {proposals.length > 0 && (
            <div data-mine-section="proposals" style={{ marginBottom: "22px" }}>
              <BlockTitle>Mes propositions</BlockTitle>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>{proposals.map(proposalCard)}</div>
            </div>
          )}
          {requests.length > 0 && (
            <div data-mine-section="requests" style={{ marginBottom: "22px" }}>
              <BlockTitle>Mes demandes</BlockTitle>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>{requests.map(requestCard)}</div>
            </div>
          )}
          <div style={{ flex: 1 }} />
          <PageFooterNav onBack={onClose} />
        </div>
      </div>
      {chat && <BibaMeetChat conversationId={chat.id} title={chat.title} chatOpen={chat.open} proposalId={chat.proposalId} onClose={() => setChat(null)} />}
      {day && (
        <BibaMeetDay
          myGender={myGender}
          proposalId={day.id}
          venueName={day.venueName}
          startsAt={day.startsAt}
          canCancel={day.canCancel}
          onClose={(changed) => {
            setDay(null);
            if (changed) load(true);
          }}
        />
      )}
    </div>,
    document.body
  );
}
