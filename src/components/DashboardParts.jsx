// ============================================================
// Sous-composants du tableau de bord d'un salon — copiés depuis
// le prototype Claude, avec les anciennes fonctions de stockage
// (fetchRoom/saveRoom/generateRoomCode, basées sur window.storage)
// remplacées par les équivalents Supabase (loadSalon/saveSalon/
// generateRoomCode) — mêmes noms côté salons.js pour un portage
// aussi fidèle que possible.
//
// Note : le QR code du salon est temporairement affiché en texte
// brut — le vrai générateur de QR code sera porté dans un bloc
// dédié plus tard (c'est un module autonome assez conséquent).
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon, TokenPinkIcon, TokenCyanIcon, TokenGreenIcon, WaterAlertIcon } from "./icons.jsx";

// Mémorise l'état déroulé/enroulé d'un bloc, par salon — un choix personnel à qui consulte la
// page, jamais synchronisé aux autres participants (contrairement à l'objet event lui-même,
// partagé en temps réel). Une nouvelle visite du même salon retrouve le même état ; un autre
// salon repart sur la valeur par défaut, grâce à la clé incluant eventId.
export function usePersistedToggle(eventId, key, defaultValue) {
  const storageKey = `bibaroom-${eventId}-${key}`;
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      return stored !== null ? JSON.parse(stored) : defaultValue;
    } catch {
      return defaultValue;
    }
  });
  const setPersisted = (next) => {
    setValue((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      try {
        localStorage.setItem(storageKey, JSON.stringify(resolved));
      } catch {
        // Stockage indisponible (navigation privée, quota plein...) — l'affichage reste
        // fonctionnel, seule la mémorisation d'une visite à l'autre est perdue.
      }
      return resolved;
    });
  };
  return [value, setPersisted];
}
import { MoneyAmount, PrimaryButton } from "./ui.jsx";
import { ZeroLimitChoice } from "./ZeroLimitChoice.jsx";
import { formatMoney, nextId, genderAgree } from "../utils.js";
import { loadSalon, saveSalon, generateRoomCode } from "../data/salons.js";

// Montant en euros : le sigle « € » est plus petit que le nombre (règle générale des prix) ; il garde la couleur du texte.
const euroNumber = (value) => formatMoney(value, "euro").replace(" €", "");
function SmallEuro() {
  return <span style={{ fontSize: "0.7em", fontWeight: 600, opacity: 0.8 }}> €</span>;
}
import { QRCodeSVG } from "./QRCodeSVG.jsx";

export function PotCard({ event, updateEvent, myName }) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showContributions, setShowContributions] = useState(false);
  const [contribName, setContribName] = useState(myName || "");
  const [contribAmount, setContribAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPot, setShowPot] = usePersistedToggle(event.id, "cagnottePot", false);

  const contributions = event.pot?.contributions || [];
  const potTotal = contributions.reduce((sum, c) => sum + c.amount, 0);
  const spent = event.rounds.filter((r) => r.paidByPot).reduce((sum, r) => sum + (r.offeredBy ? 0 : r.total) + (r.tip || 0), 0);
  const balance = potTotal - spent - (event.tip || 0);
  const unit = event.currency === "jeton" ? "jeton" : "euro";
  const attendeeNames = new Set();
  event.rounds.forEach((r) => r.friends.forEach((f) => attendeeNames.add(f.name.toLowerCase())));
  const attendeesCount = attendeeNames.size;

  const addContribution = () => {
    const amount = parseFloat(contribAmount.replace(",", "."));
    const name = contribName.trim();
    if (!name || !amount || amount <= 0) return;
    setSaving(true);
    const contribution = { id: nextId(), name, amount, timestamp: Date.now() };
    updateEvent(event.id, (e) => ({ ...e, pot: { contributions: [...(e.pot?.contributions || []), contribution] } }));
    setContribAmount("");
    setShowAddForm(false);
    setSaving(false);
  };

  return (
    <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, color: COLORS.chalkWhite, borderRadius: "14px", padding: "14px 16px", marginBottom: "16px" }}>
      <button
        onClick={() => setShowPot((s) => !s)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", marginBottom: showPot ? "4px" : 0 }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "16px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
          <span style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft }}>Solde de la cagnotte</span>
        </span>
        <span style={{ display: "inline-flex", transform: `rotate(${showPot ? -90 : 180}deg)`, transition: "transform 0.15s ease" }}>
          <NavIcon name="back-triangle" size={16} color={COLORS.amber} />
        </span>
      </button>
      {showPot && (
      <>
      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "42px", color: balance < 0 ? "#e08585" : COLORS.amber, lineHeight: 1.3, textAlign: "center" }}>
        <MoneyAmount value={balance} currency={unit} jetonIcon="cyan" jetonIconSize={34} />
      </div>
      <div style={{ fontSize: "12px", opacity: 0.75, marginTop: "2px", textAlign: "center" }}>
        {unit === "jeton" ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <TokenCyanIcon size={17} /> {potTotal} versés · <TokenPinkIcon size={17} /> {spent} dépensés · <TokenGreenIcon size={17} /> {balance} restants
          </span>
        ) : (
          <>
            {euroNumber(potTotal)}<SmallEuro /> versés · {euroNumber(spent)}<SmallEuro /> dépensés{event.tip > 0 && (<> · {euroNumber(event.tip)}<SmallEuro /> de pourboire</>)}
          </>
        )}
      </div>
      {balance < potTotal * 0.15 && potTotal > 0 && (
        <div style={{ fontSize: "12px", color: balance <= 0 ? "#e08585" : "#ef007c", fontWeight: 700, marginTop: "8px" }}>
          {balance <= 0 ? "⚠️ La cagnotte est à sec. Pense à remettre au pot !" : "Cagnotte presque vide"}
        </div>
      )}

      {contributions.length > 0 && (
        <button
          onClick={() => setShowContributions((s) => !s)}
          style={{ display: "flex", alignItems: "center", gap: "5px", background: "none", border: "none", color: COLORS.chalkWhite, opacity: 0.8, fontSize: "12px", fontWeight: 600, cursor: "pointer", padding: "10px 0 0 0" }}
        >
          Détails
          <span style={{ display: "inline-flex", transform: `rotate(${showContributions ? -90 : 180}deg)`, transition: "transform 0.15s ease" }}>
            <NavIcon name="back-triangle" size={11} color={COLORS.amber} />
          </span>
        </button>
      )}
      {showContributions && (
        <div style={{ marginTop: "6px", paddingTop: "6px", borderTop: `1px solid ${COLORS.chalkWhite}25` }}>
          {(() => {
            const byName = [];
            const indexByName = {};
            contributions.forEach((c) => {
              if (indexByName[c.name] === undefined) {
                indexByName[c.name] = byName.length;
                byName.push({ name: c.name, amount: c.amount });
              } else {
                byName[indexByName[c.name]].amount += c.amount;
              }
            });
            return byName.map((c) => (
              <div key={c.name} style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", padding: "2px 0" }}>
                <span style={{ opacity: 0.85 }}>{c.name}</span>
                <span style={{ fontWeight: 700 }}>
                  <MoneyAmount value={c.amount} currency={unit} jetonIcon="pink" />
                </span>
              </div>
            ));
          })()}
        </div>
      )}

      {showAddForm ? (
        <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: `1px solid ${COLORS.chalkWhite}25` }}>
          <div style={{ fontSize: "12px", opacity: 0.75, marginBottom: "8px" }}>Participants à la cagnotte</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
            {[myName, ...(event.knownFriends || [])].filter(Boolean).map((n) => (
              <button
                key={n}
                onClick={() => setContribName(n)}
                style={{
                  background: contribName === n ? COLORS.amber : "none",
                  color: contribName === n ? COLORS.paper : COLORS.chalkWhite,
                  border: `2px solid ${contribName === n ? COLORS.amber : `${COLORS.chalkWhite}40`}`,
                  borderRadius: "999px",
                  padding: "6px 12px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {n === myName ? `${n} (moi)` : n}
              </button>
            ))}
          </div>
          <input
            value={contribAmount}
            onChange={(e) => setContribAmount(e.target.value.replace(",", "."))}
            placeholder={unit === "jeton" ? "Nombre de jetons" : "Montant"}
            inputMode="decimal"
            style={{
              width: "140px",
              padding: "9px 10px",
              borderRadius: "8px",
              border: "none",
              fontSize: "13.5px",
              outline: "none",
              marginBottom: "10px",
              boxSizing: "border-box",
              background: COLORS.surfaceAlt,
              color: COLORS.ink,
            }}
          />
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              onClick={() => setShowAddForm(false)}
              style={{ flex: 1, padding: "9px", borderRadius: "8px", border: `1.5px solid ${COLORS.chalkWhite}40`, background: "none", color: COLORS.chalkWhite, fontSize: "13px", cursor: "pointer" }}
            >
              Annuler
            </button>
            <button
              onClick={addContribution}
              disabled={saving || !contribName.trim() || !contribAmount}
              style={{ flex: 1, padding: "9px", borderRadius: "8px", border: "none", background: COLORS.amber, color: COLORS.paper, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
            >
              Ajouter
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          style={{ marginTop: "12px", width: "100%", padding: "10px", borderRadius: "9px", border: `2px solid ${COLORS.chalkWhite}50`, background: "none", color: COLORS.amber, fontWeight: 700, fontSize: "13.5px", cursor: "pointer" }}
        >
          + Remettre dans la cagnotte
        </button>
      )}
      </>
      )}
    </div>
  );
}

export function SalonSection({ event, updateEvent, myName, profile, myBibroCode, bibros, onLeaveSalon, onCloseEvent }) {
  // Calcule le nom d'affichage dans ce salon selon la préférence de l'utilisateur (prénom ou
  // surnom), en ajoutant automatiquement l'initiale du nom de famille si ce nom est déjà pris
  // par un autre participant présent dans ce même salon.
  const resolveSalonDisplayName = (existingParticipants) => {
    const mode = profile?.salonDisplayMode || "firstName";
    const base = (mode === "nickname" && profile?.nickname ? profile.nickname : myName) || myName;
    const collision = (existingParticipants || []).some((p) => p.name === base && p.code !== myBibroCode);
    if (!collision) return base;
    const initial = profile?.lastName ? ` ${profile.lastName.charAt(0).toUpperCase()}.` : "";
    return `${base}${initial}`;
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState(null); // null | 'join'
  const [codeInput, setCodeInput] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [leaveChoiceOpen, setLeaveChoiceOpen] = useState(false);
  // Seuls les vrais comptes comptent ici — un invité sans compte n'a aucun pouvoir sur le
  // salon, il n'existe que de nom pour la logistique (compter ses tournées, ses stats...).
  const isAlone = (event.participants || []).filter((p) => p.code !== myBibroCode).length === 0;
  const [showSuggestion, setShowSuggestion] = usePersistedToggle(event.id, "suggestionTournee", false);

  const salonCode = event.salonCode;
  const participants = event.participants || [];

  // Filet de sécurité : en plus de la synchronisation en temps réel (gérée au niveau de
  // App.jsx), on revérifie ici périodiquement auprès du serveur — et on fusionne par union
  // plutôt que d'écraser, pour ne jamais faire "disparaître" quelqu'un par erreur de timing.
  // Vérifie aussi si l'événement a été clôturé par un autre participant — sans ça, seule la
  // personne ayant elle-même cliqué "Fin" le voyait disparaître, jamais les autres.
  React.useEffect(() => {
    if (!salonCode) return;
    const refresh = async () => {
      try {
        const latest = await loadSalon(salonCode);
        if (!latest) return;
        const latestParticipants = latest.participants || [];
        const byCode = new Map();
        [...participants, ...latestParticipants].forEach((p) => {
          if (p && p.code) byCode.set(p.code, { ...byCode.get(p.code), ...p });
        });
        const merged = Array.from(byCode.values());
        const participantsChanged = merged.length !== participants.length;
        const closedRemotely = latest.closed && !event.closed;
        if (participantsChanged || closedRemotely) {
          updateEvent(event.id, (e) => ({
            ...e,
            participants: merged,
            ...(closedRemotely ? { closed: true, closedAt: latest.closedAt } : {}),
          }));
        }
      } catch (e) {
        // silent fail on background refresh
      }
    };
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salonCode, participants.length, event.closed]);

  const createSalon = async () => {
    setLoading(true);
    setError("");
    try {
      const code = await generateRoomCode();
      const updated = { ...event, salonCode: code, participants: [{ code: myBibroCode, name: resolveSalonDisplayName([]), joinedAt: Date.now() }] };
      await saveSalon(code, updated);
      updateEvent(event.id, (e) => ({ ...e, salonCode: code, participants: updated.participants }));
    } catch (e) {
      setError("Impossible de créer le BibaRoom.\nRéessaie.");
    }
    setLoading(false);
  };

  const joinSalon = async () => {
    const code = codeInput.trim().toUpperCase();
    if (!code) return;
    setLoading(true);
    setError("");
    try {
      const existing = await loadSalon(code);
      if (!existing) {
        setError("Code introuvable.\nVérifie auprès de tes amis.");
        setLoading(false);
        return;
      }
      const existingParticipants = existing.participants || [];
      const already = existingParticipants.some((p) => p.code === myBibroCode);
      const myDisplayName = resolveSalonDisplayName(existingParticipants);
      const nextParticipants = already ? existingParticipants : [...existingParticipants, { code: myBibroCode, name: myDisplayName, joinedAt: Date.now() }];
      if (!already) {
        await saveSalon(code, {
          ...existing,
          participants: nextParticipants,
          systemNotices: [...(existing.systemNotices || []), { id: `notice-${Date.now()}`, type: "joined", name: myDisplayName, at: Date.now() }].slice(-10),
        });
      }
      // On rejoint le salon complet de l'autre Bibax — remplace notre propre événement local par le sien.
      updateEvent(event.id, () => ({ ...existing, participants: nextParticipants }));
      setMode(null);
    } catch (e) {
      setError("Impossible de rejoindre le BibaRoom.\nRéessaie.");
    }
    setLoading(false);
  };

  const leaveSalon = (noticeType) => {
    onLeaveSalon?.(noticeType);
    setMode(null);
  };

  // Self-pause: a Bibax stepping away temporarily (joining another group for a bit, say) without
  // leaving the room. Paused people are skipped for "next up" and can't be picked as a drinker
  // when composing a round — either for themselves or by someone else ordering on their behalf.
  const togglePauseSelf = () => {
    updateEvent(event.id, (e) => ({
      ...e,
      participants: (e.participants || []).map((p) => (p.code === myBibroCode ? { ...p, paused: !p.paused, awaitingSafe: p.paused ? false : p.awaitingSafe } : p)),
    }));
  };

  // Alternative à "Quitter" proposée au moment de partir : se mettre en pause en attendant de
  // confirmer son retour, plutôt que quitter tout de suite. Le bouton devient alors "Safe" —
  // rien ici ne vérifie réellement que la personne est bien rentrée, c'est un signal qu'elle
  // envoie elle-même quand elle le décide.
  const goSafePending = () => {
    updateEvent(event.id, (e) => ({
      ...e,
      participants: (e.participants || []).map((p) => (p.code === myBibroCode ? { ...p, paused: true, awaitingSafe: true } : p)),
    }));
    setLeaveChoiceOpen(false);
  };

  if (!salonCode) {
    return (
      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px 16px", marginBottom: "16px" }}>
        <div style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "4px" }}>BibaRoom partagé</div>
        <p style={{ fontSize: "12px", color: COLORS.inkSoft, marginBottom: "10px" }}>
          Tu le rejoindras en tant que <strong>{myName}</strong>.
        </p>
        {!mode && (
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              onClick={createSalon}
              disabled={loading}
              style={{ flex: 1, background: COLORS.amber, border: "none", borderRadius: "9px", padding: "11px", fontWeight: 700, fontSize: "13.5px", cursor: "pointer", color: COLORS.paper }}
            >
              {loading ? "..." : "Créer un BibaRoom"}
            </button>
            <button
              onClick={() => setMode("join")}
              style={{ flex: 1, background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "9px", padding: "9px", fontWeight: 700, fontSize: "13.5px", cursor: "pointer", color: COLORS.ink }}
            >
              Rejoindre
            </button>
          </div>
        )}
        {mode === "join" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^23456789ABCDEFGHJKMNPQRSTUVWXYZ]/g, "").slice(0, 6))}
              onKeyDown={(e) => e.key === "Enter" && joinSalon()}
              placeholder="Code du BibaRoom (6 caractères)"
              autoFocus
              maxLength={6}
              style={{ padding: "10px 12px", borderRadius: "8px", border: `2px solid ${COLORS.paperAlt}`, fontSize: "14px", fontFamily: "'Urbanist', sans-serif", letterSpacing: "2px" }}
            />
            <div style={{ display: "flex", gap: "8px" }}>
              <button onClick={() => setMode(null)} style={{ flex: 1, background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "10px", fontSize: "13px", cursor: "pointer" }}>
                Annuler
              </button>
              <button
                onClick={joinSalon}
                disabled={!codeInput.trim() || loading}
                style={{ flex: 1, background: COLORS.amber, border: "none", borderRadius: "8px", padding: "10px", fontWeight: 700, fontSize: "13px", cursor: "pointer", color: COLORS.paper }}
              >
                {loading ? "..." : "Rejoindre"}
              </button>
            </div>
          </div>
        )}
        {error && <p style={{ whiteSpace: "pre-line", fontSize: "12px", color: COLORS.wine, marginTop: "8px" }}>{error}</p>}
      </div>
    );
  }

  // Deux sources de personnes : les vrais comptes Bibax ayant rejoint le salon (participants,
  // avec un code) et les invités sans compte ajoutés manuellement (knownFriends, de simples
  // noms) — une tournée achetée par l'un ou l'autre compte de la même façon, donc les deux
  // doivent apparaître ici, pas seulement les vrais comptes.
  const guestNames = (event.knownFriends || []).filter((n) => !participants.some((p) => p.name === n));
  const isCagnotte = event.mode === "cagnotte";
  const isAddition = event.mode === "addition";
  // En Cagnotte ou Addition partagée, personne n'achète individuellement — c'est le pot commun
  // (ou le partage final) qui règle chaque tournée, donc la rotation entre Bibax n'a pas de sens
  // ici. On l'affiche comme un participant à part entière dans le classement.
  const potEntry = isCagnotte ? { code: "__pot__", name: "Cagnotte", isPot: true } : isAddition ? { code: "__addition__", name: "Addition partagée", isPot: true } : null;
  const order = [...[...participants].sort((a, b) => a.joinedAt - b.joinedAt), ...guestNames.map((name) => ({ code: null, name })), ...(potEntry ? [potEntry] : [])];
  const activeOrder = order.filter((p) => !p.paused);
  const rounds = event.rounds || [];
  // Se base sur qui a réellement acheté la dernière tournée, puis suggère la personne suivante
  // dans l'ordre actuel — un simple calcul par comptage de tournées (rounds.length % N) casse
  // dès que quelqu'un rejoint, se met en pause, ou que l'ordre change entre deux tournées.
  const lastRound = rounds.length > 0 ? rounds[rounds.length - 1] : null;
  let currentParticipant = null;
  if (potEntry) {
    currentParticipant = potEntry;
  } else if (activeOrder.length > 0) {
    if (lastRound && lastRound.buyerName) {
      const lastBuyerIndex = activeOrder.findIndex((p) => (p.name || "").trim().toLowerCase() === (lastRound.buyerName || "").trim().toLowerCase());
      currentParticipant = lastBuyerIndex === -1 ? activeOrder[0] : activeOrder[(lastBuyerIndex + 1) % activeOrder.length];
    } else {
      currentParticipant = activeOrder[0];
    }
  }
  const myEntry = participants.find((p) => p.code === myBibroCode);
  const roundsBought = (p) => (p.isPot ? rounds.filter((r) => !r.buyerName && !r.offeredBy).length : rounds.filter((r) => r.buyerName === p.name).length);

  const resolvedName = (p) => {
    const bibro = p.code && !p.isPot ? (bibros || []).find((b) => b.code === p.code) : null;
    return bibro && bibro.alias ? bibro.alias : p.name;
  };

  // Same resolved label used by more than one participant: add a short code suffix so they stay distinguishable.
  const nameCounts = {};
  order.forEach((p) => {
    const key = resolvedName(p).toLowerCase();
    nameCounts[key] = (nameCounts[key] || 0) + 1;
  });
  const labelFor = (p) => {
    const base = resolvedName(p);
    return nameCounts[base.toLowerCase()] > 1 && p.code && !p.isPot ? `${base} ·${p.code.slice(-2)}` : base;
  };

  return (
    <>
    {/* Chez soi, il n'y a pas de tournée à suggérer : chacun se sert. */}
    {!event.isHome && (
    <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px 16px", marginBottom: "16px" }}>
      <button
        onClick={() => setShowSuggestion((s) => !s)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", marginBottom: showSuggestion ? "12px" : 0 }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "16px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
          <span style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft }}>Suggestion pour la prochaine tournée</span>
        </span>
        <span style={{ display: "inline-flex", transform: `rotate(${showSuggestion ? -90 : 180}deg)`, transition: "transform 0.15s ease" }}>
          <NavIcon name="back-triangle" size={16} color={COLORS.amber} />
        </span>
      </button>
      {showSuggestion && (
      <>
      <div style={{ background: COLORS.paperAlt, borderRadius: "10px", padding: "12px 14px", marginBottom: "12px", textAlign: "center" }}>
        <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>
          {currentParticipant ? labelFor(currentParticipant) : "?"}
          {currentParticipant && currentParticipant.code === myBibroCode ? (
            <span style={{ fontFamily: "'Work Sans', sans-serif", fontWeight: 500, fontSize: "13px", color: COLORS.inkSoft }}> (toi)</span>
          ) : (
            ""
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "10px" }}>
        {order.map((p, i) => {
          const isMe = p.code === myBibroCode;
          const isCurrent = currentParticipant && (p.code ? p.code === currentParticipant.code : !currentParticipant.code && p.name === currentParticipant.name);
          return (
            <div
              key={p.code || p.name}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13.5px", padding: "6px 8px", borderRadius: "8px", background: isCurrent ? COLORS.paperAlt : "transparent", opacity: p.paused ? 0.55 : 1 }}
            >
              <span style={{ fontWeight: isMe ? 700 : 500, display: "flex", alignItems: "center", gap: "6px" }}>
                {i + 1}. {labelFor(p)}
                {isMe && <span style={{ fontSize: "11px", fontWeight: 500, color: COLORS.inkSoft }}> (toi)</span>}
                {p.paused && <NavIcon name="pause" size={12} color={COLORS.bobYellow} />}
              </span>
              <span style={{ fontSize: "12px", color: COLORS.inkSoft }}>
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, color: COLORS.amber }}>{roundsBought(p)}</span> tournée{roundsBought(p) > 1 ? "s" : ""}
              </span>
            </div>
          );
        })}
      </div>
      </>
      )}
    </div>
    )}

    <div style={{ display: "flex", gap: "12px", marginBottom: "16px", alignItems: "stretch" }}>
      <div
        style={{
          flex: 1,
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "14px",
          padding: "14px 16px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <QRCodeSVG value={salonCode} size={72} color={COLORS.paper} background={COLORS.ink} />
        <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "22px", letterSpacing: "3px", marginTop: "8px" }}>{salonCode}</div>
      </div>

      <div
        style={{
          flex: 1,
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "14px",
          padding: "14px 16px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div style={{ fontSize: "11.5px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "8px", textAlign: "center" }}>
          <span style={{ color: COLORS.amber }}>{myName}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <button
            onClick={togglePauseSelf}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "5px",
              background: "none",
              border: `2px solid ${myEntry && myEntry.paused ? COLORS.amber : COLORS.paperAlt}`,
              borderRadius: "8px",
              padding: "9px 10px",
            color: myEntry && myEntry.paused ? COLORS.amber : COLORS.ink,
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
          title="S'absenter un moment sans quitter le BibaRoom : bloque ton nom dans les tournées le temps de ta pause"
        >
          <NavIcon name={myEntry && myEntry.paused ? "play" : "pause"} size={13} color={COLORS.amber} />
          {myEntry && myEntry.paused ? "Je reviens" : "Ma pause"}
        </button>
        <button
          onClick={() => {
            if (isAlone) return;
            if (myEntry?.awaitingSafe) {
              confirmLeave ? leaveSalon("safe") : setConfirmLeave(true);
            } else {
              setLeaveChoiceOpen(true);
            }
          }}
          disabled={isAlone}
          title={isAlone ? "Tu es seul·e ici : utilise « Fin » pour clôturer le salon" : undefined}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "5px",
            background: "none",
            border: `2px solid ${isAlone ? COLORS.paperAlt : COLORS.pinkFluo}`,
            borderRadius: "8px",
            padding: "9px 10px",
            color: isAlone ? COLORS.ink : COLORS.pinkFluo,
            fontSize: "12px",
            fontWeight: 600,
            cursor: isAlone ? "not-allowed" : "pointer",
            opacity: isAlone ? 0.4 : 1,
          }}
        >
          <NavIcon name="stop" size={13} color={isAlone ? COLORS.amber : COLORS.pinkFluo} />
          {myEntry?.awaitingSafe ? (confirmLeave ? "Confirmer ?" : "Safe") : "Quitter"}
        </button>
        <button
          onClick={() => isAlone && (confirmClose ? onCloseEvent?.() : setConfirmClose(true))}
          disabled={!isAlone}
          title={!isAlone ? "D'autres personnes sont encore dans ce salon : quitte plutôt avec « Quitter »" : undefined}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "5px",
            background: "none",
            border: `2px solid ${!isAlone ? COLORS.paperAlt : COLORS.pinkFluo}`,
            borderRadius: "8px",
            padding: "9px 10px",
            color: !isAlone ? COLORS.ink : COLORS.pinkFluo,
            fontSize: "12px",
            fontWeight: 600,
            cursor: !isAlone ? "not-allowed" : "pointer",
            opacity: !isAlone ? 0.4 : 1,
          }}
        >
          <NavIcon name="stop" size={13} color={!isAlone ? COLORS.amber : COLORS.pinkFluo} />
          {confirmClose ? "Confirmer ?" : "Fin"}
        </button>
        </div>
      </div>
      </div>
      {leaveChoiceOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "20px" }}>
          <div style={{ background: COLORS.surface, borderRadius: "20px", padding: "28px 24px", width: "100%", maxWidth: "340px", textAlign: "center" }}>
            <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: "0 0 8px 0", color: COLORS.ink }}>Tu rentres ?</h2>
            <p style={{ fontSize: "13.5px", color: COLORS.inkSoft, marginBottom: "22px" }}>Mets-toi en pause et confirme lorsque tu es bien {genderAgree(profile.gender, "arrivé", "arrivée")} à destination.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <button
                onClick={goSafePending}
                style={{ background: "none", border: `2px solid ${COLORS.amber}`, borderRadius: "10px", padding: "11px 10px", color: COLORS.amber, fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
              >
                Pause
              </button>
              <button
                onClick={() => (confirmLeave ? leaveSalon("left") : setConfirmLeave(true))}
                style={{ background: "none", border: `2px solid ${COLORS.pinkFluo}`, borderRadius: "10px", padding: "11px 10px", color: COLORS.pinkFluo, fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
              >
                {confirmLeave ? "Confirmer ?" : "Quitter"}
              </button>
              <button
                onClick={() => {
                  setLeaveChoiceOpen(false);
                  setConfirmLeave(false);
                }}
                style={{ background: "none", border: "none", color: COLORS.inkSoft, textDecoration: "underline", fontSize: "11.5px", cursor: "pointer", padding: "4px 0 0" }}
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmLeave && !leaveChoiceOpen && (
        <p style={{ fontSize: "11px", color: COLORS.pinkFluo, marginTop: "8px", textAlign: "center" }}>
          {myEntry?.awaitingSafe ? (
            <>
              Tu vas confirmer être bien {genderAgree(profile.gender, "arrivé", "arrivée")} et quitter ce BibaRoom.
              <br />
              Un message sera envoyé aux autres.
            </>
          ) : (
            <>
              Tu vas quitter ce BibaRoom.
              <br />
              Tes tournées déjà offertes restent enregistrées.
            </>
          )}{" "}
          <button
            onClick={() => setConfirmLeave(false)}
            style={{ background: "none", border: "none", color: COLORS.inkSoft, textDecoration: "underline", fontSize: "11px", cursor: "pointer", padding: 0 }}
          >
            Annuler
          </button>
        </p>
      )}
      {confirmClose && (
        <p style={{ fontSize: "11px", color: COLORS.pinkFluo, marginTop: "8px", textAlign: "center" }}>
          Sortira de tes événements en cours.
          <br />
          Reste consultable dans ton historique.{" "}
          <button
            onClick={() => setConfirmClose(false)}
            style={{ background: "none", border: "none", color: COLORS.inkSoft, textDecoration: "underline", fontSize: "11px", cursor: "pointer", padding: 0 }}
          >
            Annuler
          </button>
        </p>
      )}
    </>
  );
}

export function FinalTotalCard({ event, updateEvent, roundsSum, onPayTabAmount, buyerName }) {
  const [value, setValue] = useState(event.finalTotal != null ? String(event.finalTotal) : "");
  const [tipValue, setTipValue] = useState(event.tabTipsByBuyer?.[buyerName] ? String(event.tabTipsByBuyer[buyerName]) : "");
  const [showFinalTotal, setShowFinalTotal] = usePersistedToggle(event.id, "noteFinale", false);

  // Le composant reste monté tout au long de la session — sans ceci, un finalTotal remis à null
  // depuis l'extérieur (nouvelle tournée sur la note après un paiement) ne rafraîchirait jamais
  // le formulaire, et l'ancien montant resterait affiché indéfiniment. Ne réagit qu'à cette
  // remise à zéro précise (pas à toute mise à jour) — sinon, notre propre sauvegarde du montant
  // qu'on vient de payer réécrirait aussitôt le champ qu'on cherche justement à vider.
  useEffect(() => {
    if (event.finalTotal == null) {
      setValue("");
      setTipValue("");
    }
  }, [event.finalTotal]);

  const pay = () => {
    const parsedTotal = parseFloat(value);
    const parsedTip = parseFloat(tipValue);
    updateEvent(event.id, (e) => ({
      ...e,
      finalTotal: isNaN(parsedTotal) ? null : parsedTotal,
      // Par personne, cumulé — plusieurs personnes réglant chacune leur propre note (mode
      // Tournées) ne doivent jamais s'écraser mutuellement leur pourboire, contrairement à un
      // champ unique partagé comme pour la Cagnotte ou l'Addition, où un seul pourboire commun
      // a du sens.
      tabTipsByBuyer: {
        ...(e.tabTipsByBuyer || {}),
        [buyerName]: (e.tabTipsByBuyer?.[buyerName] || 0) + (isNaN(parsedTip) ? 0 : parsedTip),
      },
    }));
    // Le montant encodé est celui réellement payé — un paiement partiel (ex. 1€ sur 18€) ne
    // règle que ce montant-là ; la tournée reste sur la note pour le solde restant. Champ vide
    // = payer tout le solde actuel, comme avant.
    const amountPaid = isNaN(parsedTotal) ? roundsSum : Math.min(parsedTotal, roundsSum);
    if (amountPaid > 0) onPayTabAmount(amountPaid);
    // Vide juste l'affichage du formulaire — la vraie donnée (finalTotal/tip) reste sauvegardée
    // pour l'écart affiché dans l'historique de la sortie. Sans ça, une nouvelle tournée sur la
    // note plus tard réafficherait par erreur le montant du paiement précédent.
    setValue("");
    setTipValue("");
  };

  const clear = () => {
    setValue("");
    updateEvent(event.id, (e) => ({ ...e, finalTotal: null }));
  };

  return (
    <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px 16px", marginBottom: "16px" }}>
      <button
        onClick={() => setShowFinalTotal((s) => !s)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", marginBottom: showFinalTotal ? "4px" : 0 }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "16px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
          <span style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft }}>Note finale du bar</span>
        </span>
        <span style={{ display: "inline-flex", transform: `rotate(${showFinalTotal ? -90 : 180}deg)`, transition: "transform 0.15s ease" }}>
          <NavIcon name="back-triangle" size={16} color={COLORS.amber} />
        </span>
      </button>
      {showFinalTotal && (
      roundsSum <= 0 ? (
        <p style={{ fontSize: "13px", color: COLORS.inkSoft, fontStyle: "italic", margin: "6px 0 0" }}>Toutes tes tournées ont déjà été réglées.</p>
      ) : (
        <>
          <p style={{ fontSize: "12px", color: COLORS.inkSoft, marginBottom: "10px" }}>
            Le montant total sur ta note est de{" "}
            <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, color: COLORS.amber }}>
              {formatMoney(roundsSum, "euro").replace(" €", "")}
            </span>{" "}
            €.
            <br />
            Encode le montant réel annoncé.
            <br />
            Les tournées déjà réglées sont déjà traitées.
          </p>
          <style>{`
        .final-total-input::placeholder { font-size: 11px; }
      `}</style>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", height: "42px", width: "88px", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "0 8px", boxSizing: "border-box" }}>
                <input
                  className="final-total-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.10"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="Addition"
                  style={{ width: "100%", minWidth: 0, border: "none", padding: 0, fontSize: "14px", fontFamily: "'Urbanist', sans-serif", outline: "none", textAlign: "center" }}
                />
                {value && <span style={{ fontSize: "12px", color: COLORS.inkSoft, flexShrink: 0 }}>€</span>}
              </div>
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", height: "42px", width: "88px", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "0 8px", boxSizing: "border-box" }}>
                <input
                  className="final-total-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.10"
                  value={tipValue}
                  onChange={(e) => setTipValue(e.target.value)}
                  placeholder="Pourboire"
                  style={{ width: "100%", minWidth: 0, border: "none", padding: 0, fontSize: "14px", fontFamily: "'Urbanist', sans-serif", outline: "none", textAlign: "center" }}
                />
                {tipValue && <span style={{ fontSize: "12px", color: COLORS.inkSoft, flexShrink: 0 }}>€</span>}
              </div>
            </div>
            <button onClick={pay} style={{ height: "42px", boxSizing: "border-box", background: COLORS.amber, border: "none", borderRadius: "8px", padding: "0 16px", fontWeight: 700, fontSize: "13px", cursor: "pointer", color: COLORS.paper, flexShrink: 0 }}>
              Payer
            </button>
          </div>
          {event.finalTotal != null && (
            <button onClick={clear} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "12px", cursor: "pointer", padding: "8px 0 0 0" }}>
              Effacer la note finale
            </button>
          )}
        </>
      )
      )}
    </div>
  );
}

export function SplitBillCard({ event, updateEvent }) {
  const [newName, setNewName] = useState("");
  const [tipValue, setTipValue] = useState(event.tip ? String(event.tip) : "");
  const [editingAmountName, setEditingAmountName] = useState(null);
  const [editingAmountValue, setEditingAmountValue] = useState("");
  const [splitMethod, setSplitMethod] = useState(null); // null | "equal" | "proportional"
  const [showSplitBill, setShowSplitBill] = usePersistedToggle(event.id, "additionPartagee", false);

  // Seules les tournées pas encore validées comptent ici — une fois "Valider l'addition"
  // cliqué, elles passent en vert et ne doivent plus alourdir ce qui reste à répartir. Idem
  // pour une tournée déjà réglée directement AVANT le passage en addition partagée.
  const total = event.rounds
    .filter((r) => !r.offeredBy && !r.additionValidated && !(r.createdInMode && r.createdInMode !== "addition" && r.settledDirectly === true))
    .reduce((sum, r) => sum + r.total, 0);
  const totalWithTip = total + (event.tip || 0);

  // Now {name, amount}[] instead of plain names — each share is independently editable, e.g.
  // for someone who arrived late and wants to pay less than an equal split.
  const participants = event.splitParticipants || [];

  const suggested = [];
  const seen = new Set();
  event.rounds.forEach((r) =>
    r.friends.forEach((f) => {
      const key = f.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        suggested.push(f.name);
      }
    })
  );
  const suggestable = suggested.filter((name) => !participants.some((p) => p.name.toLowerCase() === name.toLowerCase()));

  // Round-up-to-a-clean-number-per-person proposals, based on how many people are splitting.
  // Three increasingly generous options — round up to the next 10c, 50c, then whole euro per
  // person — so the smallest one barely changes anything (just kills the coins) and the largest
  // is a proper round tip. Each total tip shown is for the whole group, not per person.
  const tipProposals = (() => {
    const n = participants.length;
    if (n === 0) return [];
    const baseShare = total / n;
    const steps = [0.1, 0.5, 1];
    const proposals = [];
    const seenShares = new Set();
    steps.forEach((step) => {
      let share = Math.ceil((baseShare - 0.001) / step) * step;
      if (share <= baseShare + 0.001) share += step;
      share = Math.round(share * 100) / 100;
      const key = share.toFixed(2);
      if (seenShares.has(key)) return;
      seenShares.add(key);
      const proposedTotal = Math.round(share * n * 100) / 100;
      const tip = Math.round((proposedTotal - total) * 100) / 100;
      if (tip > 0.001) proposals.push({ share, tip });
    });
    return proposals;
  })();

  // What each known name actually drank across every round, used for the proportional split.
  const consumptionByName = {};
  event.rounds.forEach((r) => {
    r.orders.forEach((o) => {
      const friend = r.friends.find((f) => f.id === o.friendId);
      if (!friend) return;
      const drink = event.menu.find((d) => d.id === o.drinkId);
      const price = drink ? drink.price : 0;
      consumptionByName[friend.name] = (consumptionByName[friend.name] || 0) + price;
    });
  });

  const setParticipants = (list) => updateEvent(event.id, (e) => ({ ...e, splitParticipants: list }));

  const saveTip = () => {
    const parsed = parseFloat(tipValue.replace(",", "."));
    const newTip = isNaN(parsed) ? 0 : parsed;
    const newTotalWithTip = total + newTip;
    updateEvent(event.id, (e) => {
      if (stillEqualSplit && participants.length > 0) {
        const share = Math.round((newTotalWithTip / participants.length) * 100) / 100;
        return { ...e, tip: newTip, splitParticipants: participants.map((p) => ({ ...p, amount: share })) };
      }
      if (splitMethod === "proportional" && participants.length > 0) {
        const sumConsumption = participants.reduce((s, p) => s + (consumptionByName[p.name] || 0), 0);
        if (sumConsumption > 0) {
          return {
            ...e,
            tip: newTip,
            splitParticipants: participants.map((p) => ({ ...p, amount: Math.round(((consumptionByName[p.name] || 0) / sumConsumption) * newTotalWithTip * 100) / 100 })),
          };
        }
      }
      return { ...e, tip: newTip };
    });
  };

  const applyTipProposal = (proposal) => {
    updateEvent(event.id, (e) => ({ ...e, tip: proposal.tip, splitParticipants: participants.map((p) => ({ ...p, amount: proposal.share })) }));
    setTipValue(String(proposal.tip));
    setSplitMethod("equal");
  };

  // True while every current participant still has the same amount — i.e. nobody has manually
  // customized a share yet, so it's safe to keep auto-recalculating as people join or leave.
  const stillEqualSplit = participants.length === 0 || participants.every((p) => Math.abs(p.amount - participants[0].amount) < 0.02);

  const addParticipant = (name) => {
    const trimmed = name.trim();
    if (!trimmed || participants.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) return;
    const nextCount = participants.length + 1;
    const equalShare = Math.round((totalWithTip / nextCount) * 100) / 100;
    const updatedExisting = stillEqualSplit ? participants.map((p) => ({ ...p, amount: equalShare })) : participants;
    setParticipants([...updatedExisting, { name: trimmed, amount: equalShare }]);
  };

  const removeParticipant = (name) => {
    const remaining = participants.filter((p) => p.name !== name);
    if (stillEqualSplit && remaining.length > 0) {
      const equalShare = Math.round((totalWithTip / remaining.length) * 100) / 100;
      setParticipants(remaining.map((p) => ({ ...p, amount: equalShare })));
    } else {
      setParticipants(remaining);
    }
  };

  const updateAmount = (name, rawValue) => {
    const amount = parseFloat(rawValue.replace(",", "."));
    setParticipants(participants.map((p) => (p.name === name ? { ...p, amount: isNaN(amount) ? 0 : amount } : p)));
    setSplitMethod(null);
  };

  const applyEqualSplit = () => {
    if (participants.length === 0) return;
    const share = Math.round((totalWithTip / participants.length) * 100) / 100;
    setParticipants(participants.map((p) => ({ ...p, amount: share })));
    setSplitMethod("equal");
  };

  const applyProportionalSplit = () => {
    if (participants.length === 0) return;
    const sumConsumption = participants.reduce((s, p) => s + (consumptionByName[p.name] || 0), 0);
    if (sumConsumption <= 0) return;
    setParticipants(
      participants.map((p) => ({ ...p, amount: Math.round(((consumptionByName[p.name] || 0) / sumConsumption) * totalWithTip * 100) / 100 }))
    );
    setSplitMethod("proportional");
  };

  const distributed = participants.reduce((s, p) => s + (p.amount || 0), 0);
  const matches = Math.abs(distributed - totalWithTip) < 0.01;

  return (
    <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px 16px", marginBottom: "16px" }}>
      <button
        onClick={() => setShowSplitBill((s) => !s)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", marginBottom: showSplitBill ? "14px" : 0 }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "16px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
          <span style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft }}>Addition partagée</span>
        </span>
        <span style={{ display: "inline-flex", transform: `rotate(${showSplitBill ? -90 : 180}deg)`, transition: "transform 0.15s ease" }}>
          <NavIcon name="back-triangle" size={16} color={COLORS.amber} />
        </span>
      </button>

      {showSplitBill && (
      <>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
        <span style={{ flex: 1 }} />
        <strong style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", color: COLORS.amber }}>
          <MoneyAmount value={totalWithTip} currency="euro" />
        </strong>
      </div>
      {participants.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "10px" }}>
          {participants.map((p) => (
            <div key={p.name} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ flex: 1, fontSize: "13.5px", fontWeight: 600, color: COLORS.ink }}>{p.name}</span>
              <div style={{ display: "flex", alignItems: "center", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "0 8px" }}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editingAmountName === p.name ? editingAmountValue : p.amount.toFixed(2).replace(".", ",")}
                  onFocus={() => {
                    setEditingAmountName(p.name);
                    setEditingAmountValue(p.amount.toFixed(2).replace(".", ","));
                  }}
                  onChange={(e) => {
                    setEditingAmountValue(e.target.value);
                    updateAmount(p.name, e.target.value);
                  }}
                  onBlur={() => setEditingAmountName(null)}
                  style={{ width: "68px", border: "none", padding: "7px 0", fontSize: "13.5px", fontFamily: "'Urbanist', sans-serif", outline: "none", textAlign: "right" }}
                />
              </div>
              <span style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>€</span>
              <button onClick={() => removeParticipant(p.name)} style={{ background: "none", border: "none", color: COLORS.pinkFluo, fontSize: "18px", cursor: "pointer", padding: "0 2px 0 6px", lineHeight: 1 }}>
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {suggestable.length > 0 && (
        <div style={{ marginBottom: "10px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {suggestable.map((name) => {
              return (
                <button
                  key={name}
                  onClick={() => addParticipant(name)}
                  style={{ background: COLORS.surface, border: `2px dashed ${COLORS.paperAlt}`, borderRadius: "999px", padding: "5px 12px", fontSize: "12.5px", fontWeight: 600, color: "#ef007c", cursor: "pointer" }}
                >
                  + {name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: "8px" }}>
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && newName.trim()) {
              addParticipant(newName);
              setNewName("");
            }
          }}
          placeholder="Ajouter un nom"
          style={{ flex: 1, padding: "10px 12px", borderRadius: "8px", border: `2px solid ${COLORS.paperAlt}`, fontSize: "13.5px", outline: "none" }}
        />
        <button
          onClick={() => {
            addParticipant(newName);
            setNewName("");
          }}
          disabled={!newName.trim()}
          style={{ background: COLORS.amber, border: "none", borderRadius: "8px", padding: "10px 16px", fontWeight: 700, fontSize: "13px", cursor: "pointer", color: COLORS.paper }}
        >
          Ajouter
        </button>
      </div>

      {participants.length > 0 && (
        <>
          <div style={{ display: "flex", gap: "8px", marginTop: "14px" }}>
            <button
              onClick={applyEqualSplit}
              style={{ flex: 1, background: "none", border: `2px solid ${stillEqualSplit ? COLORS.amber : "#fff"}`, borderRadius: "8px", padding: "9px", fontWeight: 600, fontSize: "12.5px", color: COLORS.ink, cursor: "pointer" }}
            >
              À parts égales
            </button>
            <button
              onClick={applyProportionalSplit}
              disabled={Object.keys(consumptionByName).length === 0}
              style={{ flex: 1, background: "none", border: `2px solid ${splitMethod === "proportional" ? COLORS.amber : "#fff"}`, borderRadius: "8px", padding: "9px", fontWeight: 600, fontSize: "12.5px", color: COLORS.ink, cursor: "pointer" }}
            >
              Selon consommation
            </button>
          </div>

          <div style={{ marginTop: "14px", paddingTop: "14px", borderTop: `1px dashed ${COLORS.paperAlt}`, textAlign: "center" }}>
            <div style={{ fontSize: "12px", fontWeight: 600 }}>
              <span style={{ color: COLORS.chalkWhite }}>Réparti : </span>
              <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, color: matches ? COLORS.amber : COLORS.redFluo }}>
                <MoneyAmount value={distributed} currency="euro" />
              </span>
              <span style={{ color: COLORS.chalkWhite }}> / </span>
              <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, color: matches ? COLORS.amber : COLORS.redFluo }}>
                <MoneyAmount value={totalWithTip} currency="euro" />
              </span>
              {matches ? (
                <span style={{ color: COLORS.amber }}> ✓</span>
              ) : (
                <span style={{ color: COLORS.chalkWhite }}>
                  {" "}
                  (écart de <span style={{ color: COLORS.redFluo, fontFamily: "'Urbanist', sans-serif", fontWeight: 800 }}>
                    <MoneyAmount value={Math.abs(distributed - total)} currency="euro" />
                  </span>
                  )
                </span>
              )}
            </div>
          </div>

          <div style={{ marginTop: "14px", paddingTop: "14px", borderTop: `1px dashed ${COLORS.paperAlt}` }}>
            <label style={{ fontSize: "12.5px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Pourboire</label>

            {tipProposals.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
                {tipProposals.map((p) => {
                  const isSelected = Math.abs((event.tip || 0) - p.tip) < 0.005;
                  return (
                    <button
                      key={p.share}
                      onClick={() => (isSelected ? applyTipProposal({ share: total / (participants.length || 1), tip: 0 }) : applyTipProposal(p))}
                      style={{
                        background: isSelected ? COLORS.amber : COLORS.surface,
                        color: isSelected ? COLORS.paper : COLORS.ink,
                        border: `2px solid ${COLORS.paperAlt}`,
                        borderRadius: "10px",
                        padding: "8px 12px",
                        cursor: "pointer",
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: "13.5px" }}>{euroNumber(p.share)}<SmallEuro />/pers.</div>
                      <div style={{ fontSize: "10.5px", opacity: 0.75 }}>+{euroNumber(p.tip)}<SmallEuro /> au total</div>
                    </button>
                  );
                })}
              </div>
            )}

            <p style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "6px" }}>Montant précis :</p>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <div style={{ display: "flex", alignItems: "center", width: "60px", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "0 6px" }}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={tipValue}
                  onChange={(e) => setTipValue(e.target.value)}
                  placeholder="0,00"
                  style={{ width: "100%", minWidth: 0, border: "none", padding: "7px 0", fontSize: "13px", fontFamily: "'Urbanist', sans-serif", outline: "none" }}
                />
              </div>
              <span style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginRight: "6px" }}>€</span>
              <button
                onClick={saveTip}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", background: COLORS.amber, border: "none", borderRadius: "8px", cursor: "pointer" }}
              >
                <NavIcon name="check" size={16} color={COLORS.paper} />
              </button>
            </div>
          </div>

          {event.rounds.some((r) => !r.additionValidated) && (
            <button
              onClick={() => {
                updateEvent(event.id, (e) => ({
                  ...e,
                  rounds: e.rounds.map((r) => ({ ...r, additionValidated: true })),
                  tipsCollected: (e.tipsCollected || 0) + (e.tip || 0),
                  tip: 0,
                  splitParticipants: [],
                }));
                setTipValue("");
                setSplitMethod(null);
              }}
              style={{ width: "100%", marginTop: "14px", background: COLORS.amber, border: "none", borderRadius: "10px", padding: "11px", fontWeight: 700, fontSize: "13.5px", color: COLORS.paper, cursor: "pointer" }}
            >
              Valider l'addition
            </button>
          )}
        </>
      )}
      </>
      )}
    </div>
  );
}

export function WaterAlertModal({ onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "20px" }}>
      <div style={{ background: COLORS.surface, borderRadius: "20px", padding: "28px 24px", width: "100%", maxWidth: "340px", textAlign: "center" }}>
        <WaterAlertIcon size={56} />
        <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", margin: "14px 0 8px 0" }}>
          <span style={{ color: COLORS.ink }}>Water</span><span style={{ color: COLORS.amber }}>Alert</span>
        </h2>
        <p style={{ fontSize: "13.5px", color: COLORS.inkSoft, marginBottom: "20px" }}>
          Pense à boire un verre d'eau entre deux verres d'alcool.
        </p>
        <button
          onClick={onClose}
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            background: COLORS.amber,
            border: "none",
            cursor: "pointer",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <NavIcon name="check" size={24} color={COLORS.paper} />
        </button>
      </div>
    </div>
  );
}

export function BibaBobModal({ friendName, storedPin, mode, onActivate, onDeactivate, onClose }) {
  const [code, setCode] = useState("");
  const [tolerance, setTolerance] = useState(null);
  const [strict, setStrict] = useState(false); // « 0,0 % strict » au lieu de « ≤ 0,5 % »
  const [error, setError] = useState("");
  const codeInputRef = React.useRef([]);

  // Ne force le clavier que si on est en désactivation (pas de choix à lire avant), ou une fois
  // qu'une option de tolérance a été choisie en activation — sinon le clavier s'ouvre trop tôt et
  // empêche de lire le texte au-dessus.
  React.useEffect(() => {
    if (mode !== "activate" || tolerance) {
      codeInputRef.current[0]?.focus();
    }
  }, [mode, tolerance]);

  const setDigit = (index, digit) => {
    const chars = code.padEnd(4, " ").split("");
    chars[index] = digit || " ";
    setCode(chars.join(""));
    setError("");
    if (digit && index < 3) codeInputRef.current[index + 1]?.focus();
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === "Enter") {
      submit();
    } else if (e.key === "Backspace" && (!code[index] || code[index] === " ") && index > 0) {
      codeInputRef.current[index - 1]?.focus();
    }
  };

  const submit = () => {
    if (!/^\d{4}$/.test(code)) {
      setError("Entre les 4 chiffres.");
      return;
    }
    if (mode === "activate") {
      if (!tolerance) {
        setError("Choisis une option.");
        return;
      }
      onActivate(tolerance, code.trim(), strict);
    } else {
      if (code.trim() !== (storedPin || "")) {
        setError("Code incorrect.");
        return;
      }
      onDeactivate();
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "20px" }}>
      <div style={{ background: COLORS.surface, borderRadius: "20px", padding: "24px 20px", width: "100%", maxWidth: "380px" }}>
        <div style={{ textAlign: "center", marginBottom: "16px" }}>
          <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "32px", lineHeight: 1 }}>
            <span style={{ color: COLORS.ink }}>Biba</span>
            <span style={{ color: COLORS.amber }}>ZERO</span>
          </span>
        </div>

        {mode === "activate" && (
          <>
            <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, textAlign: "center", marginBottom: "14px" }}>
              Tant que ce mode est actif, seules les boissons {strict ? "à\u00a00,0\u00a0%" : "≤\u00a00,5\u00a0%"} seront proposées pour <span style={{ color: COLORS.amber, fontWeight: 700 }}>{friendName}</span>.
            </p>
            <ZeroLimitChoice strict={strict} onChange={setStrict} style={{ justifyContent: "center", marginBottom: "14px" }} />
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
              <button
                onClick={() => setTolerance("zero")}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: "10px",
                  border: `2px solid ${tolerance === "zero" ? COLORS.bobBlue : COLORS.paperAlt}`,
                  background: tolerance === "zero" ? COLORS.surfaceAlt : COLORS.surface,
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "14px" }}>Tolérance zéro</div>
                <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "2px" }}>Aucune exception possible lors de cette session.</div>
              </button>
              <button
                onClick={() => setTolerance("joker")}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: "10px",
                  border: `2px solid ${tolerance === "joker" ? COLORS.bobBlue : COLORS.paperAlt}`,
                  background: tolerance === "joker" ? COLORS.surfaceAlt : COLORS.surface,
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "14px" }}>Avec 1 joker</div>
                <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "2px" }}>
                  Un verre alcoolisé exceptionnel possible.
                  <br />
                  Une fois utilisé, retour à la tolérance zéro.
                </div>
              </button>
            </div>
          </>
        )}

        {mode === "deactivate" && (
          <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, textAlign: "center", marginBottom: "14px" }}>
            Le mode BibaZERO sera désactivé pour <span style={{ color: COLORS.amber, fontWeight: 700 }}>{friendName}</span>.
          </p>
        )}

        <label style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>
          {mode === "activate" ? "Code PIN" : "Entre le même code PIN utilisé lors de l'activation"}
        </label>
        <div style={{ display: "flex", gap: "10px", marginBottom: "6px" }}>
          {[0, 1, 2, 3].map((i) => (
            <input
              key={i}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={code[i]?.trim() || ""}
              onChange={(e) => {
                const digit = e.target.value.replace(/[^0-9]/g, "").slice(-1);
                setDigit(i, digit);
              }}
              onKeyDown={(e) => handleDigitKeyDown(i, e)}
              ref={(el) => (codeInputRef.current[i] = el)}
              style={{
                width: "48px",
                flexShrink: 0,
                boxSizing: "border-box",
                padding: "12px 0",
                borderRadius: "10px",
                border: `2px solid ${error ? COLORS.wine : COLORS.paperAlt}`,
                fontSize: "20px",
                textAlign: "center",
                outline: "none",
                fontFamily: "'Urbanist', sans-serif",
              }}
            />
          ))}
        </div>
        {error && <p style={{ fontSize: "12px", color: COLORS.wine, fontWeight: 600, margin: "0 0 10px 0" }}>{error}</p>}
        {mode === "activate" && (
          <p style={{ fontSize: "11px", color: COLORS.inkSoft, marginTop: "-2px", marginBottom: "10px" }}>
            Ce code PIN sera nécessaire pour désactiver le mode.
          </p>
        )}

        <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
          <button
            onClick={onClose}
            style={{ flex: 1, padding: "13px", borderRadius: "10px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontWeight: 700, fontSize: "14px", cursor: "pointer" }}
          >
            Annuler
          </button>
          <PrimaryButton onClick={submit} style={{ flex: 1 }}>
            {mode === "activate" ? "Activer" : "Désactiver"}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
