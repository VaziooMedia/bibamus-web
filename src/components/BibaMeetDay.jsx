// ============================================================
// BibaMeet : le jour J d'une rencontre (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md, c7 et c8).
// Une fenêtre plein écran posée sur « Mes propositions », ouverte par le petit rond du lieu sur la carte d'une rencontre (ou par une alerte « arrivé » ou « rappel ») :
//   - le lieu et le moment ;
//   - les autres personnes (photo, prénom, « Arrivé à 19:32 ») : un petit rond « Signaler » (fenêtre commune, type « meet_proposal »), et, une fois le rendez-vous passé,
//     un petit « + » pour s'ajouter en Bibax (c8 : aucune note ni avis sur les personnes) ;
//   - les gestes, lus avec `meet_day_state` (le serveur dit ce qui est possible maintenant) : « Je suis arrivé », « Prévenir un Bibax de confiance » (2 au plus), « Tout s'est bien passé »,
//     et « Annuler » (avant le rendez-vous : l'annulation de l'auteur, ou le retrait d'un partant).
// Après chaque geste on relit l'état au serveur ; seuls les refus du serveur affichent un message.
// ============================================================
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, BlockTitle } from "./ui.jsx";
import { notify } from "./MessageToast.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { PrivateEventInvitePicker } from "./PrivateEventInvitePicker.jsx";
import { ReportModal, ReportIcon } from "./ReportModal.jsx";
import { cardStyle, Avatar, RoundIcon, WhereWhen } from "./BibaMeetParts.jsx";
import { loadMeetDay, meetArrive, meetWarnTrusted, meetDone, cancelMeetProposal, withdrawMeet, meetErrorText, meetTime, meetArrivedText, MEET_FAILED } from "../data/bibaMeet.js";
import { loadBibaxRelationStatus, loadBibroCodes } from "../data/profiles.js";
import { sendBibaxRequest } from "../data/sharedDirectories.js";

const TRUSTED_MAX = 2;

// Un geste : un petit rond (icône) et son texte, à toucher ensemble.
function Gesture({ dataKey, name, label, onClick, disabled }) {
  return (
    <button
      type="button"
      data-day-act={dataKey}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: 0, background: "none", border: "none", textAlign: "left", fontFamily: "inherit", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1 }}
    >
      <span style={{ width: "36px", height: "36px", borderRadius: "50%", border: `2px solid ${name === "x" ? COLORS.paperAlt : COLORS.amber}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <NavIcon name={name} size={name === "x" ? 14 : 17} color={name === "x" ? COLORS.inkSoft : COLORS.amber} />
      </span>
      <span style={{ flex: 1, minWidth: 0, fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>{label}</span>
    </button>
  );
}

// Ce qui est déjà fait : le même rond, sans bordure, avec un check vert fluo.
function Done({ dataKey, name = "check", label, sub }) {
  return (
    <div data-day-done={dataKey} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
      <span style={{ width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <NavIcon name={name} size={20} color={COLORS.amber} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14.5px", fontWeight: 700, color: COLORS.ink, overflowWrap: "anywhere" }}>{label}</span>
        {sub && <span style={{ display: "block", fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "2px" }}>{sub}</span>}
      </span>
    </div>
  );
}

// `canCancel` : la carte de la rencontre dit si on peut encore l'annuler (avant le rendez-vous, rencontre non annulée).
// `onClose(changed)` : `changed` est vrai quand un geste a changé quelque chose que « Mes propositions » doit relire (l'annulation, une rencontre disparue).
export function BibaMeetDay({ proposalId, venueName, startsAt, canCancel = false, myGender = null, onClose }) {
  const [data, setData] = useState(null); // null : lecture en cours ; "failed" ; l'état du jour J
  const [busy, setBusy] = useState(null);
  const [picking, setPicking] = useState(false);
  const [pickBusy, setPickBusy] = useState(false);
  const [reporting, setReporting] = useState(null); // la personne signalée : { userId } ou null
  const [relations, setRelations] = useState({}); // « none » | « sent » | « received » | « accepted » par personne (lu une fois le rendez-vous passé)
  const alive = useRef(true);
  const relationsFor = useRef("");
  // `onClose` change à chaque affichage de « Mes propositions » : on le garde à part pour que la lecture ne se relance pas à chaque fois.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(
    async (quiet) => {
      if (!quiet) setData(null);
      const result = await loadMeetDay(proposalId);
      if (!alive.current) return;
      if (result.error) {
        if (result.error === "meet_not_found") {
          notify(meetErrorText(result.error, "day"), "error");
          closeRef.current(true);
          return;
        }
        if (quiet) notify(MEET_FAILED, "error");
        else setData("failed");
        return;
      }
      setData(result.day);
    },
    [proposalId]
  );
  useEffect(() => {
    load(false);
  }, [load]);

  // « + » pour s'ajouter en Bibax : seulement une fois le rendez-vous passé (c8). On lit où en est la relation avec chaque personne, une fois par liste de personnes.
  const started = !!data && data !== "failed" && data.startsAt.getTime() <= Date.now();
  const otherIds = data && data !== "failed" ? data.others.map((o) => o.userId) : [];
  const otherKey = otherIds.join(",");
  useEffect(() => {
    if (!started || !otherKey || relationsFor.current === otherKey) return;
    relationsFor.current = otherKey;
    let cancelled = false;
    Promise.all(otherKey.split(",").map((id) => loadBibaxRelationStatus(id).then((r) => [id, r.status]))).then((pairs) => {
      if (!cancelled && alive.current) setRelations(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [started, otherKey]);

  // Un geste : un seul à la fois ; le serveur répond, puis on relit l'état (même après un refus : ce qui a changé s'affiche).
  const act = async (key, run) => {
    if (busy) return;
    setBusy(key);
    const result = await run();
    if (!alive.current) return;
    if (result.error) {
      notify(meetErrorText(result.error, "day"), "error");
      if (result.error === "meet_not_found") {
        closeRef.current(true);
        return;
      }
    }
    await load(true);
    if (alive.current) setBusy(null);
  };

  const arrive = () => act("arrive", () => meetArrive(proposalId));
  const done = async () => {
    // Les Bibax de confiance déjà prévenus le sont aussi : on demande avant, ce geste ne se reprend pas.
    if (data.trusted.length > 0) {
      const ok = await askConfirm({ title: "Tout s'est bien passé ?", message: "Tes Bibax de confiance\nsont prévenus.", confirmLabel: "Oui" });
      if (!ok) return;
    }
    act("done", () => meetDone(proposalId));
  };
  const cancel = async () => {
    const author = data.role === "author";
    const ok = await askConfirm({
      title: author ? "Annuler ta proposition ?" : "Annuler ta venue ?",
      message: author ? "Les personnes acceptées\nsont prévenues." : "L'auteur est prévenu.",
      confirmLabel: "Oui, annuler",
      cancelLabel: author ? "Non, la garder" : "Non",
      danger: true,
    });
    if (!ok || busy) return;
    setBusy("cancel");
    const result = author ? await cancelMeetProposal(proposalId) : await withdrawMeet(proposalId);
    if (!alive.current) return;
    if (result.error) notify(meetErrorText(result.error, "day"), "error");
    closeRef.current(true);
  };

  // Prévenir les Bibax choisis (un appel par personne), puis relire : une réponse refusée s'affiche après la fenêtre de choix.
  const warn = async (people) => {
    if (pickBusy) return;
    setPickBusy(true);
    let failure = null;
    for (const person of people) {
      const result = await meetWarnTrusted(proposalId, person.userId);
      if (result.error) {
        failure = result.error;
        break;
      }
    }
    if (!alive.current) return;
    setPickBusy(false);
    setPicking(false);
    if (failure) notify(meetErrorText(failure, "day"), "error");
    await load(true);
  };

  const addBibax = async (person) => {
    if (busy) return;
    setBusy("bibax:" + person.userId);
    const codes = await loadBibroCodes([person.userId]);
    const code = codes[person.userId];
    if (!alive.current) return;
    if (!code) {
      notify(MEET_FAILED, "error");
      setBusy(null);
      return;
    }
    const result = await sendBibaxRequest(code);
    if (!alive.current) return;
    if (result.error) notify(result.error, "error");
    else setRelations((prev) => ({ ...prev, [person.userId]: result.status === "accepted" || result.status === "already_bibax" ? "accepted" : "sent" }));
    setBusy(null);
  };

  const day = data && data !== "failed" ? data : null;
  const trustedLeft = day ? TRUSTED_MAX - day.trusted.length : 0;
  const pickerExclude = day ? new Set([...day.others.map((o) => o.userId), ...day.trusted.map((t) => t.userId)]) : new Set();
  const hasGestures = !!day && (day.arrivedAt || day.canArrive || day.trusted.length > 0 || day.canWarn || day.doneAt || day.canDone || canCancel);

  const personRow = (o) => {
    const rel = relations[o.userId];
    return (
      <div key={o.userId} data-day-person={o.userId} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <Avatar url={o.avatarUrl} size={42} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div data-day-who style={{ fontSize: "15px", fontWeight: 700, color: COLORS.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.firstName}</div>
          {o.arrivedAt && <div data-day-arrived style={{ fontSize: "12.5px", color: COLORS.amber, marginTop: "2px", fontWeight: 700 }}>{`Arrivé à ${meetTime(o.arrivedAt)}`}</div>}
        </div>
        <span style={{ display: "flex", gap: "8px", flexShrink: 0, alignItems: "center" }}>
          <RoundIcon dataAttr="data-day-act" dataKey={"report:" + o.userId} label={`Signaler ${o.firstName}`} icon={<ReportIcon size={16} />} onClick={() => setReporting({ userId: o.userId })} />
          {started && (rel === "none" || rel === "received") && (
            <RoundIcon dataAttr="data-day-act" dataKey={"bibax:" + o.userId} name="plus-bold" accent label={`Ajouter ${o.firstName} en Bibax`} disabled={!!busy} onClick={() => addBibax(o)} />
          )}
          {started && rel === "sent" && (
            <span data-day-bibax-sent={o.userId} title="Demande envoyée" style={{ display: "flex", width: "36px", justifyContent: "center" }}>
              <NavIcon name="check" size={20} color={COLORS.amber} />
            </span>
          )}
        </span>
      </div>
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-label="Le jour J"
      data-meet-day
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3050, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={() => onClose(false)} />
          <div style={{ height: "12px" }} />
          <div style={{ ...cardStyle, marginBottom: "22px" }}>
            <WhereWhen venue={venueName} startsAt={startsAt} />
          </div>
          {data === "failed" && (
            <div data-day-failed style={{ textAlign: "center", margin: "24px 0" }}>
              <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
              <button type="button" aria-label="Réessayer" onClick={() => load(false)} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
                <NavIcon name="refresh" size={22} color={COLORS.amber} />
              </button>
            </div>
          )}
          {day && day.others.length > 0 && (
            <div data-day-section="others" style={{ marginBottom: "22px" }}>
              <BlockTitle>{day.others.length > 1 ? "Les autres" : "L'autre"}</BlockTitle>
              <div style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "14px" }}>{day.others.map(personRow)}</div>
            </div>
          )}
          {day && hasGestures && (
            <div data-day-section="gestures" style={{ marginBottom: "22px" }}>
              <BlockTitle>Le jour J</BlockTitle>
              <div style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "14px" }}>
                {day.arrivedAt ? (
                  <Done dataKey="arrive" name="map-pin-check" label={meetArrivedText(myGender)} sub={`À ${meetTime(day.arrivedAt)}`} />
                ) : day.canArrive ? (
                  <Gesture dataKey="arrive" name="map-pin-check" label="Je suis arrivé" disabled={!!busy} onClick={arrive} />
                ) : null}
                {day.trusted.map((t) => (
                  <Done key={t.userId} dataKey={"trusted:" + t.userId} name="shield-check" label={t.firstName} sub="Bibax de confiance" />
                ))}
                {day.canWarn && trustedLeft > 0 && <Gesture dataKey="warn" name="shield-check" label="Prévenir un Bibax de confiance" disabled={!!busy} onClick={() => setPicking(true)} />}
                {day.doneAt ? (
                  <Done dataKey="done" label="Tout s'est bien passé" />
                ) : day.canDone ? (
                  <Gesture dataKey="done" name="check" label="Tout s'est bien passé" disabled={!!busy} onClick={done} />
                ) : null}
                {canCancel && <Gesture dataKey="cancel" name="x" label={day.role === "author" ? "Annuler ma proposition" : "Annuler ma venue"} disabled={!!busy} onClick={cancel} />}
              </div>
            </div>
          )}
          <div style={{ flex: 1 }} />
          <PageFooterNav onBack={() => onClose(false)} />
        </div>
      </div>
      {picking && day && (
        <PrivateEventInvitePicker
          title="Prévenir un Bibax"
          confirmLabel="Prévenir"
          excludeIds={pickerExclude}
          allowClubs={false}
          maxCount={trustedLeft}
          limitText={trustedLeft > 1 ? `Tu peux prévenir ${trustedLeft} Bibax au plus.` : "Tu ne peux prévenir\nqu'un seul Bibax."}
          emptyText="Aucun Bibax à prévenir."
          busy={pickBusy}
          onConfirm={warn}
          onClose={() => setPicking(false)}
        />
      )}
      {reporting && <ReportModal entityType="meet_proposal" entityId={proposalId} reportedUserId={reporting.userId} onClose={() => setReporting(null)} />}
    </div>,
    document.body
  );
}
