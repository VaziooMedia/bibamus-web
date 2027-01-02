// ============================================================
// BibaPing — écran d'une conversation.
//
// Les messages arrivent du serveur du plus récent au plus ancien (c'est
// l'ordre de l'index) ; on les retourne ici pour l'affichage, le plus récent
// en bas, comme dans n'importe quelle messagerie.
//
// Photos volontairement absentes pour l'instant : on les ajoutera une fois le
// texte éprouvé.
// ============================================================
import React, { useState, useEffect, useRef, useCallback } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, EntityAvatar } from "./ui.jsx";
import {
  loadMessages,
  sendMessage,
  markConversationRead,
  subscribeToConversation,
  loadConversationProfiles,
  uploadMessagePhoto,
  getMessagePhotoUrl,
  loadMessageReactions,
  setMessageReaction,
  subscribeToReactions,
  REACTION_EMOJIS,
} from "../data/messaging.js";
import bibaPingIconUrl from "../assets/brand/bibaping.svg";
import { notify } from "./MessageToast.jsx";
import { BibaRoundOrderCard } from "./BibaRoundOrderCard.jsx";
import { parseOrderPayload, openOrderInBibaRound } from "../bibaRoundOrder.js";
import { loadMeetChatInfo, MEET_CHAT_CLOSED, MEET_CHAT_CLOSED_TOAST } from "../data/bibaMeet.js";
import { ReportModal, ReportIcon } from "./ReportModal.jsx";
import { RoundIcon } from "./BibaMeetParts.jsx";
import { BibaMeetReportPick } from "./BibaMeetReportPick.jsx";

const PAGE_SIZE = 40;

function messageTime(iso) {
  try {
    return new Intl.DateTimeFormat("fr-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "";
  }
}

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  if (sameDay(d, today)) return "Aujourd'hui";
  if (sameDay(d, yesterday)) return "Hier";
  return new Intl.DateTimeFormat("fr-BE", { weekday: "long", day: "numeric", month: "long" }).format(d);
}

// hideHeader : utilisé quand l'écran est intégré dans un onglet, qui porte déjà son propre
// en-tête — inutile d'en empiler deux.
export function ConversationScreen({ conversation, myUserId, title, photoUrl, onOpenProfile, onBack, hideHeader = false }) {
  const [messages, setMessages] = useState(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [profilesById, setProfilesById] = useState({});
  // Bucket privé : chaque photo est affichée via une URL signée, résolue une fois puis gardée
  // en mémoire le temps de l'écran.
  const [photoUrls, setPhotoUrls] = useState({});
  // Photo choisie mais pas encore envoyée : { file, previewUrl, path }. `path` se remplit une fois
  // la photo téléversée, pour qu'un nouvel essai après un échec d'envoi ne la renvoie pas.
  const [pendingPhoto, setPendingPhoto] = useState(null);
  // Réactions des messages affichés : { [messageId]: [{ emoji, userIds }] }.
  const [reactions, setReactions] = useState({});
  // Message dont la palette est ouverte (appui long).
  const [reactingTo, setReactingTo] = useState(null);
  const longPressTimer = useRef(null);
  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  const isGroup = conversation.kind !== "direct";

  // La conversation d'une rencontre (2027-01-02) se ferme : 24 h après le rendez-vous, ou dès que la proposition est annulée ou masquée. On la relit alors sans pouvoir écrire.
  // Celui qui ouvre sait parfois déjà si elle est ouverte (`conversation.chatOpen`) ; sinon (depuis la liste de BibaPing) on le lit dans mes propositions et mes demandes.
  // Et si le serveur refuse un envoi (code 42501), c'est qu'elle vient de se fermer.
  const isMeet = conversation.kind === "meet";
  const [closed, setClosed] = useState(isMeet && conversation.chatOpen === false);
  // « Signaler » (2027-01-02) vise une personne de la rencontre : il faut la proposition de cette conversation (donnée par celui qui ouvre, ou lue avec « ouverte ou fermée »).
  const [meetProposalId, setMeetProposalId] = useState(conversation.proposalId || null);
  const [reportPick, setReportPick] = useState(false); // la feuille « Qui signaler ? »
  const [reporting, setReporting] = useState(null); // la personne signalée : { userId } ou null
  useEffect(() => {
    setClosed(isMeet && conversation.chatOpen === false);
    setMeetProposalId(conversation.proposalId || null);
    if (!isMeet || (conversation.chatOpen !== undefined && conversation.proposalId)) return undefined;
    let alive = true;
    loadMeetChatInfo(conversation.id).then((info) => {
      if (!alive || !info) return;
      if (conversation.chatOpen === undefined && info.open === false) setClosed(true);
      if (!conversation.proposalId && info.proposalId) setMeetProposalId(info.proposalId);
    });
    return () => {
      alive = false;
    };
  }, [conversation.id, isMeet, conversation.chatOpen, conversation.proposalId]);

  // L'aperçu d'une photo en attente est un lien local : on le libère dès que la photo change,
  // part, est retirée, ou que l'écran se ferme.
  const pendingPreviewUrl = pendingPhoto?.previewUrl;
  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    };
  }, [pendingPreviewUrl]);

  // Changer de conversation abandonne la photo en attente : elle ne doit jamais partir dans une autre.
  useEffect(() => {
    setPendingPhoto(null);
  }, [conversation.id]);

  // Chargement initial, puis marquage comme lu.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await loadMessages(conversation.id, PAGE_SIZE, null, conversation.clearedAt || null);
      if (cancelled) return;
      if (list === null) {
        setFailed(true);
        return;
      }
      setHasMore(list.length === PAGE_SIZE);
      setMessages(list.slice().reverse());
      markConversationRead(conversation.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [conversation.id]);

  // Noms et avatars des participants — seulement utiles dans un groupe, où
  // plusieurs personnes différentes écrivent.
  useEffect(() => {
    if (!isGroup) return;
    const ids = (conversation.memberIds || []).filter((id) => id !== myUserId);
    if (ids.length === 0) return;
    loadConversationProfiles(ids).then(setProfilesById);
  }, [conversation.id, isGroup, conversation.memberIds, myUserId]);

  // Temps réel — un message envoyé par quelqu'un d'autre apparaît sans rien
  // rafraîchir. Le doublon est écarté au cas où l'insertion locale et
  // l'événement temps réel se croisent.
  useEffect(() => {
    const unsubscribe = subscribeToConversation(conversation.id, (message) => {
      setMessages((prev) => {
        if (!prev) return prev;
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
      markConversationRead(conversation.id);
    });
    return unsubscribe;
  }, [conversation.id]);

  // Signe les photos pas encore résolues, au fur et à mesure qu'elles apparaissent.
  useEffect(() => {
    const missing = (messages || [])
      .filter((m) => m.mediaUrl && !photoUrls[m.mediaUrl])
      .map((m) => m.mediaUrl);
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(missing.map(async (path) => [path, await getMessagePhotoUrl(path)]));
      if (!cancelled) setPhotoUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    })();
    return () => {
      cancelled = true;
    };
  }, [messages, photoUrls]);

  // Réactions des messages chargés, rechargées dès qu'une réaction bouge quelque part.
  const messageIdsKey = (messages || []).map((m) => m.id).join(",");
  const refreshReactions = useCallback(() => {
    const ids = messageIdsKey ? messageIdsKey.split(",") : [];
    if (ids.length === 0) return;
    loadMessageReactions(ids).then(setReactions);
  }, [messageIdsKey]);

  useEffect(() => {
    refreshReactions();
  }, [refreshReactions]);

  useEffect(() => {
    const unsubscribe = subscribeToReactions(refreshReactions);
    return unsubscribe;
  }, [refreshReactions]);

  // Appui long : ouvre la palette. Annulé si le doigt bouge (l'utilisateur fait défiler) ou
  // si le contact se termine avant le délai.
  const startLongPress = (message) => {
    clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => setReactingTo(message), 450);
  };
  const cancelLongPress = () => clearTimeout(longPressTimer.current);

  const myReactionFor = (messageId) => (reactions[messageId] || []).find((r) => r.userIds.includes(myUserId))?.emoji || null;

  const applyReaction = async (emoji) => {
    const target = reactingTo;
    setReactingTo(null);
    if (!target) return;
    const result = await setMessageReaction(target.id, emoji, myReactionFor(target.id));
    if (result?.error) {
      notify(result.error);
      return;
    }
    refreshReactions();
  };

  // Toujours en bas à l'arrivée d'un message, comme une vraie messagerie.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const loadOlder = async () => {
    if (!messages || messages.length === 0) return;
    setLoadingMore(true);
    const oldest = messages[0].createdAt;
    const older = await loadMessages(conversation.id, PAGE_SIZE, oldest, conversation.clearedAt || null);
    setLoadingMore(false);
    if (!older) return;
    setHasMore(older.length === PAGE_SIZE);
    setMessages((prev) => [...older.slice().reverse(), ...(prev || [])]);
  };

  // Envoie le texte, avec la photo en attente s'il y en a une (le texte devient sa légende).
  const handleSend = async () => {
    const text = draft.trim();
    if ((!text && !pendingPhoto) || sending) return;
    setSending(true);
    let photoPath = null;
    if (pendingPhoto) {
      photoPath = pendingPhoto.path;
      if (!photoPath) {
        const uploaded = await uploadMessagePhoto(conversation.id, pendingPhoto.file);
        if (uploaded?.error) {
          setSending(false);
          notify(uploaded.error);
          return;
        }
        photoPath = uploaded.path;
        setPendingPhoto((prev) => (prev ? { ...prev, path: photoPath } : prev));
      }
    }
    const result = await sendMessage(conversation.id, text, photoPath);
    setSending(false);
    if (result?.error) {
      if (isMeet && result.code === "42501") {
        setClosed(true);
        notify(MEET_CHAT_CLOSED_TOAST, "error");
        return;
      }
      notify(result.error);
      return;
    }
    setDraft("");
    setPendingPhoto(null);
    setMessages((prev) => {
      if (!prev) return [result.message];
      if (prev.some((m) => m.id === result.message.id)) return prev;
      return [...prev, result.message];
    });
  };

  // Choisir une photo ne l'envoie plus : elle est mise en attente, avec un aperçu, jusqu'à l'appui
  // sur le bouton d'envoi. Choisir une autre photo remplace la précédente.
  const handlePickPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPendingPhoto({ file, previewUrl: URL.createObjectURL(file), path: null });
  };

  // Les autres personnes de la rencontre (on signale une personne, c18) : photo et prénom lus avec les noms de la conversation.
  const meetOthers = isMeet ? (conversation.memberIds || []).filter((id) => id !== myUserId).map((id) => ({ userId: id, firstName: profilesById[id]?.displayName || "", avatarUrl: profilesById[id]?.avatarUrl || null })) : [];
  const visible = (messages || []).filter((m) => !m.deletedAt);
  // On peut envoyer s'il y a du texte ou une photo en attente.
  const canSend = !!draft.trim() || !!pendingPhoto;

  return (
    <div style={{ padding: hideHeader ? "0" : "8px 20px 0", display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      {!hideHeader && <PageHeader onBack={onBack} />}

      {!hideHeader && (
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "8px 0 14px 0" }}>
        {onOpenProfile ? (
          <button
            onClick={onOpenProfile}
            title={`Voir la fiche de ${title}`}
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", flexShrink: 0, lineHeight: 0 }}
          >
            <EntityAvatar photoUrl={photoUrl} size={34} />
          </button>
        ) : (
          <span style={{ display: "flex", flexShrink: 0, lineHeight: 0 }}>
            <EntityAvatar photoUrl={photoUrl} size={34} />
          </span>
        )}
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {title}
        </span>
        {(conversation.kind === "salon" || isMeet) && (
          <span style={{ fontSize: "9px", fontWeight: 700, color: COLORS.paper, background: COLORS.amber, borderRadius: "999px", padding: "1px 6px", flexShrink: 0 }}>
            {isMeet ? "BibaMeet" : "BibaRoom"}
          </span>
        )}
        {isMeet && meetProposalId && meetOthers.length > 0 && (
          <span style={{ marginLeft: "auto", display: "flex", flexShrink: 0 }}>
            <RoundIcon dataAttr="data-conversation-act" dataKey="report" label="Signaler" icon={<ReportIcon size={16} />} onClick={() => (meetOthers.length === 1 ? setReporting({ userId: meetOthers[0].userId }) : setReportPick(true))} />
          </span>
        )}
      </div>
      )}

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          // Intégrée dans un onglet, cette zone n'a pas de hauteur à remplir et retomberait
          // à zéro : on lui en garantit une.
          minHeight: hideHeader ? "320px" : 0,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          paddingBottom: "12px",
        }}
      >
        {failed ? (
          <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, textAlign: "center", padding: "24px 0" }}>
            Les messages n'ont pas pu être chargés. Réessaie plus tard.
          </p>
        ) : messages === null ? (
          <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, textAlign: "center", padding: "24px 0" }}>Chargement...</p>
        ) : (
          <>
            {hasMore && (
              <button
                onClick={loadOlder}
                disabled={loadingMore}
                style={{
                  alignSelf: "center",
                  background: "none",
                  border: `2px solid ${COLORS.paperAlt}`,
                  borderRadius: "999px",
                  padding: "6px 14px",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  color: COLORS.inkSoft,
                  cursor: loadingMore ? "default" : "pointer",
                }}
              >
                {loadingMore ? "..." : "Messages précédents"}
              </button>
            )}

            {visible.length === 0 && (
              <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, fontStyle: "italic", textAlign: "center", padding: "24px 0" }}>
                Aucun message. À toi d'ouvrir le bal.
              </p>
            )}

            {visible.map((m, index) => {
              const mine = m.senderId === myUserId;
              const previous = index > 0 ? visible[index - 1] : null;
              const newDay = !previous || new Date(previous.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
              const sender = profilesById[m.senderId];
              // Une commande BibaRound (envoyée depuis le ticket) : la bulle montre la commande, pas le texte qui l'accompagne.
              const order = m.payload ? parseOrderPayload(m.payload) : null;
              const showSender = isGroup && !mine && (!previous || previous.senderId !== m.senderId);
              return (
                <React.Fragment key={m.id}>
                  {newDay && (
                    <div style={{ alignSelf: "center", fontSize: "10.5px", color: COLORS.inkSoft, background: COLORS.surface, border: `1px solid ${COLORS.paperAlt}`, borderRadius: "999px", padding: "3px 10px", margin: "6px 0" }}>
                      {dayLabel(m.createdAt)}
                    </div>
                  )}
                  {/* Dans un groupe ou un salon, l'avatar est posé à côté de la bulle : au-delà
                      de deux participants, le nom seul ne suffit plus à savoir qui parle. Il
                      n'apparaît que sur le premier message d'une suite du même auteur, un
                      espace réservé gardant l'alignement pour les suivants. */}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      gap: "8px",
                      alignItems: "flex-start",
                      justifyContent: mine ? "flex-end" : "flex-start",
                      width: "100%",
                    }}
                  >
                    {isGroup && !mine && (
                      <span style={{ width: "28px", flexShrink: 0, display: "flex", justifyContent: "center", paddingTop: showSender ? "17px" : "2px" }}>
                        {showSender && <EntityAvatar photoUrl={sender?.avatarUrl} size={28} />}
                      </span>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start", flex: 1, minWidth: 0 }}>
                    {showSender && (
                      <span style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "3px", paddingLeft: "4px" }}>
                        {sender ? [sender.displayName, sender.lastName].filter(Boolean).join(" ") : "Quelqu'un"}
                      </span>
                    )}
                    <div
                      onPointerDown={() => startLongPress(m)}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                      onContextMenu={(e) => {
                        // Empêche le menu contextuel du navigateur, qui s'ouvrirait par-dessus
                        // la palette sur un appui long.
                        e.preventDefault();
                      }}
                      style={{
                        maxWidth: "78%",
                        userSelect: "none",
                        WebkitUserSelect: "none",
                        WebkitTouchCallout: "none",
                        background: mine ? COLORS.amber : COLORS.surface,
                        color: mine ? COLORS.paper : COLORS.ink,
                        border: mine ? "none" : `2px solid ${COLORS.paperAlt}`,
                        borderRadius: mine ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                        padding: "8px 12px",
                        fontSize: "14px",
                        lineHeight: 1.45,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {m.mediaUrl && (
                        <img
                          src={photoUrls[m.mediaUrl] || undefined}
                          alt=""
                          style={{
                            display: "block",
                            maxWidth: "100%",
                            borderRadius: "10px",
                            marginBottom: m.body ? "6px" : 0,
                            background: COLORS.surfaceAlt,
                            minHeight: photoUrls[m.mediaUrl] ? undefined : "120px",
                          }}
                        />
                      )}
                      {order ? <BibaRoundOrderCard order={order} mine={mine} onOpen={() => openOrderInBibaRound(order)} /> : m.body}
                    </div>
                    {(reactions[m.id] || []).length > 0 && (
                      <span style={{ display: "flex", flexWrap: "wrap", gap: "4px", margin: "3px 4px 0" }}>
                        {(reactions[m.id] || []).map((r) => {
                          const mineHere = r.userIds.includes(myUserId);
                          return (
                            <button
                              key={r.emoji}
                              onClick={() => setMessageReaction(m.id, r.emoji, myReactionFor(m.id)).then(refreshReactions)}
                              title={mineHere ? "Retirer ma réaction" : "Réagir"}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                background: COLORS.surface,
                                border: `1.5px solid ${mineHere ? COLORS.amber : COLORS.paperAlt}`,
                                borderRadius: "999px",
                                padding: "1px 7px",
                                fontSize: "12px",
                                lineHeight: 1.6,
                                color: COLORS.ink,
                                cursor: "pointer",
                              }}
                            >
                              {r.emoji}
                              {r.userIds.length > 1 && <span style={{ fontSize: "10.5px", color: COLORS.inkSoft }}>{r.userIds.length}</span>}
                            </button>
                          );
                        })}
                      </span>
                    )}
                    <span style={{ fontSize: "10px", color: COLORS.inkSoft, margin: "2px 4px 0" }}>{messageTime(m.createdAt)}</span>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {reactingTo && (
        <div
          onClick={() => setReactingTo(null)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 1000 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: COLORS.surface, borderRadius: "20px 20px 0 0", padding: "10px 16px 28px", width: "100%", maxWidth: "480px" }}
          >
            <div style={{ width: "36px", height: "4px", borderRadius: "2px", background: COLORS.paperAlt, margin: "0 auto 16px" }} />
            <div style={{ display: "flex", justifyContent: "space-around", alignItems: "center" }}>
              {REACTION_EMOJIS.map((emoji) => {
                const mineHere = myReactionFor(reactingTo.id) === emoji;
                return (
                  <button
                    key={emoji}
                    onClick={() => applyReaction(emoji)}
                    style={{
                      background: "none",
                      border: `2px solid ${mineHere ? COLORS.amber : "transparent"}`,
                      borderRadius: "50%",
                      width: "48px",
                      height: "48px",
                      fontSize: "26px",
                      lineHeight: 1,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {closed ? (
        <div
          data-conversation-closed
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "14px 0 calc(16px + env(safe-area-inset-bottom, 0px))", borderTop: `1px solid ${COLORS.paperAlt}`, background: COLORS.paper, fontSize: "13px", color: COLORS.inkSoft }}
        >
          <span style={{ display: "flex", flexShrink: 0 }}>
            <NavIcon name="lock" size={15} color={COLORS.inkSoft} />
          </span>
          {MEET_CHAT_CLOSED}
        </div>
      ) : (
        <>
      {pendingPhoto && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "10px 0 0",
            borderTop: `1px solid ${COLORS.paperAlt}`,
            background: COLORS.paper,
          }}
        >
          {/* Deux zones de même largeur de part et d'autre : l'aperçu est centré, la croix reste à droite. */}
          <div style={{ flex: 1, minWidth: 0 }} />
          <img
            src={pendingPhoto.previewUrl}
            alt="Photo à envoyer"
            style={{ height: "72px", maxWidth: "40%", objectFit: "cover", borderRadius: "10px", background: COLORS.surfaceAlt }}
          />
          <div style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end" }}>
            <button
              onClick={() => setPendingPhoto(null)}
              disabled={sending}
              title="Retirer la photo"
              style={{ flexShrink: 0, background: "none", border: "none", padding: "8px", cursor: sending ? "default" : "pointer", opacity: sending ? 0.5 : 1 }}
            >
              <NavIcon name="x" size={16} color={COLORS.inkSoft} />
            </button>
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: "8px",
          padding: "10px 0 calc(14px + env(safe-area-inset-bottom, 0px))",
          borderTop: pendingPhoto ? "none" : `1px solid ${COLORS.paperAlt}`,
          background: COLORS.paper,
        }}
      >
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePickPhoto} style={{ display: "none" }} />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          title="Envoyer une photo"
          style={{
            flexShrink: 0,
            width: "40px",
            height: "40px",
            borderRadius: "50%",
            background: "none",
            border: `2px solid ${COLORS.paperAlt}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: sending ? "default" : "pointer",
            opacity: sending ? 0.5 : 1,
            padding: 0,
          }}
        >
          <NavIcon name="camera" size={18} color={COLORS.amber} />
        </button>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Entrée envoie, Maj+Entrée saute une ligne — convention habituelle.
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={pendingPhoto ? "Ajouter un texte..." : "Ton message..."}
          rows={1}
          style={{
            flex: 1,
            minWidth: 0,
            resize: "none",
            maxHeight: "120px",
            padding: "10px 14px",
            borderRadius: "18px",
            border: `2px solid ${COLORS.paperAlt}`,
            background: COLORS.surface,
            color: COLORS.ink,
            fontSize: "14px",
            fontFamily: "inherit",
            lineHeight: 1.4,
            outline: "none",
          }}
        />
        <button
          onClick={handleSend}
          disabled={!canSend || sending}
          title="Envoyer"
          style={{
            flexShrink: 0,
            width: "40px",
            height: "40px",
            borderRadius: "50%",
            background: canSend ? COLORS.amber : COLORS.surfaceAlt,
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: canSend && !sending ? "pointer" : "default",
            opacity: sending ? 0.5 : 1,
            padding: 0,
          }}
        >
          {/* Noire sur le fond vert du bouton prêt à envoyer : bien plus lisible que du blanc.
              Le SVG de la marque est une image (sa couleur n'est pas modifiable directement) :
              brightness(0) ramène n'importe quelle couleur source au noir pur. Au repos,
              l'icône garde sa couleur d'origine, atténuée. */}
          <img
            src={bibaPingIconUrl}
            alt=""
            style={{ height: "20px", filter: canSend ? "brightness(0)" : "none", opacity: canSend ? 1 : 0.5 }}
          />
        </button>
      </div>
        </>
      )}
      {reportPick && <BibaMeetReportPick people={meetOthers} onPick={(o) => { setReportPick(false); setReporting({ userId: o.userId }); }} onClose={() => setReportPick(false)} />}
      {reporting && meetProposalId && <ReportModal entityType="meet_proposal" entityId={meetProposalId} reportedUserId={reporting.userId} onClose={() => setReporting(null)} />}
    </div>
  );
}
