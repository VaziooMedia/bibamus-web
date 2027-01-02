// ============================================================
// The Checkers Game, mode « En ligne » : deux Bibax, chacun sur son téléphone, se retrouvent avec un code à 6 caractères.
// Les écrans d'avant la partie sont ici : l'écran des parties en ligne (créer, rejoindre avec le code, reprendre une partie en cours), la salle d'attente (le code à donner),
// la salle de réglage (les deux joueurs choisissent les règles ensemble et chacun touche « Prêt » : le serveur tire au sort qui commence). Une fois la partie lancée, le damier
// (CheckersScreen.jsx) prend le relais ; il est fourni par `renderBoard` pour que ce fichier n'ait pas à le connaître.
// Les données sont dans data/checkersGames.js (fonctions serveur, écoute en direct). Les règles ne se changent plus une fois la partie commencée.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav, EntityAvatar } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { loadMyBibaxOrNull, sendPushNotification } from "../data/sharedDirectories.js";
import { usePlayGameName } from "../data/playGames.js";
import { NAVY, SectionTitle, RoundButton, Switch, GameTitle } from "./CheckersParts.jsx";
import {
  createCheckersGame,
  joinCheckersGame,
  getCheckersGame,
  setCheckersRules,
  setCheckersReady,
  playCheckersMove,
  offerCheckersDraw,
  answerCheckersDraw,
  resignCheckersGame,
  reportCheckersResult,
  requestCheckersRematch,
  declineCheckersRematch,
  inviteCheckersBibax,
  myCheckersGames,
  deleteCheckersGame,
  watchCheckersGame,
} from "../data/checkersGames.js";

const ERRORS = {
  checkers_not_found: "Ce code ne correspond à aucune partie",
  checkers_full: "Cette partie a déjà deux joueurs",
  checkers_bad_code: "Le code a 6 caractères",
  checkers_not_authenticated: "Connecte-toi pour jouer en ligne",
  checkers_network: "Connexion impossible",
  checkers_invite_refused: "Tu ne peux pas inviter cette personne",
  checkers_invite_limit: "Tu as envoyé trop d'invitations pour cette partie",
  checkers_not_host: "Seul celui qui a créé la partie choisit les règles",
};
const errorText = (code) => ERRORS[code] || "Une erreur est survenue";

// Les règles qui se choisissent avant la partie, dans l'ordre des Réglages du damier.
const RULE_SECTIONS = [
  { title: "Partie", rules: [["mandatory", "Prise obligatoire", "Prise obligatoire : on doit prendre quand c'est possible"], ["suicide", "Mode suicide", "Mode suicide : celui qui perd toutes ses pièces ou ne peut plus jouer gagne"]] },
  { title: "Nulle automatique", rules: [["repetition", "Même position trois fois", "Nulle si la même position revient trois fois"], ["kings", "25 coups de dames sans prise", "Nulle après 25 coups de dames sans prise"]] },
];

const page = { padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" };
const column = { width: "100%", maxWidth: "420px", margin: "0 auto" };

// Une règle est-elle active ? (Le mode suicide est éteint par défaut, les autres allumées.)
const ruleOn = (rules, key) => (key === "suicide" ? rules.suicide === true : rules[key] !== false);

const opponentName = (g) => (g.me === "host" ? g.guest_name : g.host_name);

// Garde la vue la plus récente : une réponse plus ancienne (qui arrive en retard) ne remplace jamais une plus récente.
function newerView(prev, next) {
  if (!next) return prev;
  if (!prev) return next;
  if (next.rev < prev.rev) return prev;
  return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
}

// ---------------------------------------------------------------- Le point d'entrée : l'écran des parties en ligne, ou la partie ouverte

export function CheckersOnline({ onBack, myName, renderBoard, initialGame }) {
  const [opened, setOpened] = useState(initialGame || null); // la vue de la partie ouverte (la salle ou le damier), sinon null : l'écran des parties en ligne ; `initialGame` : l'invitation acceptée depuis le centre de notifications
  // Une partie ouverte d'avance (depuis la première page du jeu ou depuis une invitation) : en la quittant, on revient à la première page ; sinon à l'écran des parties en ligne.
  if (opened) return <OnlineGame key={opened.code} initial={opened} myName={myName} onLeave={() => (initialGame ? onBack() : setOpened(null))} onSwitch={setOpened} renderBoard={renderBoard} />;
  return <OnlineHome onBack={onBack} myName={myName} onOpen={setOpened} />;
}

// ---------------------------------------------------------------- L'écran des parties en ligne

const ROW_STYLE = { display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px", marginBottom: "12px", textAlign: "left", fontSize: "14.5px", fontWeight: 700, color: COLORS.ink };
const BAR = <span aria-hidden="true" style={{ width: "4px", height: "18px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />;
const STATUS_TEXT = { waiting: "En attente d'un adversaire", setup: "Réglage des règles", playing: "Partie en cours" };

// « Parties en cours » : mes parties pas finies (reprendre, ou supprimer celles qui n'ont pas commencé). Sur la première page du jeu et sur l'écran « En ligne » ; rien tant qu'il n'y en a pas.
// `onOpen(vue)` ouvre la partie ; `onError(texte)` reçoit les messages d'erreur (la page les affiche où elle veut).
// `source` : d'où viennent les parties (les dames, ou Dart Fever qui reprend cette liste).
const CHECKERS = { mine: myCheckersGames, get: getCheckersGame, remove: deleteCheckersGame, error: (code) => errorText(code), note: (g) => STATUS_TEXT[g.status] };
export function OnlineGamesList({ onOpen, onError, source = CHECKERS }) {
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const res = await source.mine();
    setList(res.games || []);
  };
  useEffect(() => {
    load();
  }, []);
  const resume = async (g) => {
    if (busy) return;
    setBusy(true);
    onError?.("");
    const res = await source.get(g.code);
    setBusy(false);
    if (res.error) onError?.(source.error(res.error));
    else if (!res.game) {
      onError?.("Cette partie n'existe plus");
      load();
    } else onOpen(res.game);
  };
  const remove = async (g) => {
    const ok = await askConfirm({ title: "Supprimer cette partie ?", message: g.status === "waiting" ? "" : `${opponentName(g)} ne pourra plus la rejoindre.`, confirmLabel: "Supprimer", danger: true });
    if (!ok) return;
    const res = await source.remove(g.code);
    if (res.error) onError?.(source.error(res.error));
    load();
  };
  if (!list || list.length === 0) return null;
  return (
    <>
      <SectionTitle margin="14px 0 10px">Parties en cours</SectionTitle>
      {list.map((g) => (
        <div
          key={g.code}
          role="button"
          tabIndex={0}
          data-checkers-online-game={g.code}
          onClick={() => resume(g)}
          onKeyDown={(e) => {
            if (e.key === "Enter") resume(g);
          }}
          style={{ ...ROW_STYLE, padding: "12px 12px 12px 16px", cursor: "pointer" }}
        >
          {BAR}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.status === "waiting" ? "Ta partie" : opponentName(g)}</div>
            <div style={{ fontSize: "11.5px", fontWeight: 600, color: COLORS.inkSoft, marginTop: "2px" }}>{source.note(g)}</div>
          </div>
          <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "14px", letterSpacing: "3px", color: COLORS.inkSoft, flexShrink: 0 }}>{g.code}</span>
          {g.status !== "playing" && (
            <button
              type="button"
              data-checkers-online-delete={g.code}
              aria-label="Supprimer cette partie"
              title="Supprimer"
              onClick={(e) => {
                e.stopPropagation();
                remove(g);
              }}
              style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex", flexShrink: 0 }}
            >
              <NavIcon name="x" size={18} color={COLORS.inkSoft} />
            </button>
          )}
        </div>
      ))}
    </>
  );
}

// « Rejoindre une partie » : un toucher ouvre le champ du code. `onJoin(code)`.
export function JoinRow({ busy, onJoin }) {
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (!busy && code.length === 6) onJoin(code);
  };
    return joining ? (
      <form onSubmit={submit} data-checkers-online="join-form" style={{ ...ROW_STYLE, cursor: "default" }}>
        {BAR}
        <input
          data-checkers-online="code"
          aria-label="Code de la partie"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
          autoFocus
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={6}
          style={{ width: "9.4em", boxSizing: "border-box", background: NAVY, border: `1px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "8px 10px", color: COLORS.amber, fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", letterSpacing: "5px", outline: "none" }}
        />
        <button
          type="submit"
          data-checkers-online="join-go"
          aria-label="Rejoindre la partie"
          title="Rejoindre"
          disabled={code.length !== 6 || busy}
          style={{ marginLeft: "auto", width: "40px", height: "40px", borderRadius: "50%", border: "none", padding: 0, background: NAVY, boxShadow: code.length === 6 ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: code.length === 6 ? "pointer" : "default", opacity: code.length === 6 ? 1 : 0.4, flexShrink: 0 }}
        >
          <NavIcon name="check" size={20} color={code.length === 6 ? COLORS.amber : COLORS.inkSoft} />
        </button>
      </form>
    ) : (
      <button type="button" data-checkers-online="join" onClick={() => setJoining(true)} style={{ ...ROW_STYLE, cursor: "pointer" }}>
        {BAR}
        <span>Rejoindre une partie</span>
      </button>
    );
}

function OnlineHome({ onBack, myName, onOpen }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const name = myName || "Joueur";

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await createCheckersGame(name);
    setBusy(false);
    if (res.error) setError(errorText(res.error));
    else onOpen(res.game);
  };
  const join = async (code) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await joinCheckersGame(code, name);
    setBusy(false);
    if (res.error) setError(errorText(res.error));
    else onOpen(res.game);
  };
  const row = ROW_STYLE;
  const bar = BAR;

  return (
    <div style={page}>
      <PageHeader onBack={onBack} />
      <GameTitle />
      <div data-checkers-online-home style={column}>
        <button type="button" data-checkers-online="create" onClick={create} style={{ ...row, cursor: "pointer" }}>
          {bar}
          <span>Créer une partie</span>
        </button>
        <JoinRow busy={busy} onJoin={join} />
        <div data-checkers-online="error" style={{ minHeight: "18px", fontSize: "12.5px", color: COLORS.pinkFluo, margin: "-4px 0 8px 2px" }}>{error}</div>

        <OnlineGamesList onOpen={onOpen} onError={setError} />
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// ---------------------------------------------------------------- Une partie ouverte : la salle d'attente, la salle de réglage, puis le damier

function OnlineGame({ initial, myName, onLeave, onSwitch, renderBoard }) {
  const code = initial.code;
  const [view, setView] = useState(initial);
  const apply = (res) => {
    if (res && res.game) setView((prev) => newerView(prev, res.game));
    return res;
  };
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const leaveRef = useRef(onLeave);
  leaveRef.current = onLeave;

  // En direct : chaque changement de la partie (l'autre joueur rejoint, règle changée, « Prêt », coup joué…) met la vue à jour. Si la partie a disparu, on revient à l'écran des parties.
  useEffect(
    () =>
      watchCheckersGame(code, (g) => {
        if (g === null) leaveRef.current();
        else applyRef.current({ game: g });
      }),
    [code]
  );

  // La revanche acceptée : la nouvelle partie existe déjà (en cours), on passe dessus, sur les deux téléphones. Réseau coupé : on réessaie toutes les 3 s.
  const nextCode = view.next_code;
  useEffect(() => {
    if (!nextCode) return undefined;
    let stopped = false;
    let timer = null;
    const go = async () => {
      const res = await getCheckersGame(nextCode);
      if (stopped) return;
      if (res.error) timer = setTimeout(go, 3000);
      else if (res.game) onSwitch(res.game);
    };
    go();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [nextCode]);

  const api = {
    view,
    setRule: async (key, value) => {
      setView((v) => ({ ...v, rules: { ...v.rules, [key]: value }, host_ready: false, guest_ready: false })); // tout de suite à l'écran ; un changement de règle annule les deux « Prêt »
      return apply(await setCheckersRules(code, { [key]: value }));
    },
    setReady: async (ready) => {
      const mine = view.me === "host" ? "host_ready" : "guest_ready";
      setView((v) => ({ ...v, [mine]: ready }));
      return apply(await setCheckersReady(code, ready));
    },
    play: async (expectedLen, path) => apply(await playCheckersMove(code, expectedLen, path)),
    refresh: async () => {
      const res = await getCheckersGame(code);
      apply(res);
      return res.game || null;
    },
    offerDraw: async () => apply(await offerCheckersDraw(code)),
    answerDraw: async (accept) => apply(await answerCheckersDraw(code, accept)),
    resign: async () => apply(await resignCheckersGame(code)),
    report: async (reason, winner) => apply(await reportCheckersResult(code, reason, winner)),
    rematch: async () => apply(await requestCheckersRematch(code)),
    declineRematch: async () => apply(await declineCheckersRematch(code)),
    invite: async (bibax) => apply(await inviteCheckersBibax(code, bibax.userId, bibax.name)),
  };

  if (view.status === "playing" || view.status === "finished") return renderBoard({ key: code, online: api, onBack: onLeave, onNewGame: onLeave });
  if (view.status === "setup") return <SetupRoom view={view} api={api} onBack={onLeave} />;
  return <WaitingRoom view={view} api={api} myName={myName} onBack={onLeave} />;
}

// La salle d'attente : le code à donner à l'adversaire (un toucher le copie), ou l'invitation directe d'un de ses Bibax (le petit rond « Inviter »).
function WaitingRoom({ view, api, myName, onBack }) {
  const gameName = usePlayGameName("checkers");
  const invite = async (bibax) => {
    const res = await api.invite(bibax);
    return res.error ? { error: errorText(res.error) } : res;
  };
  return (
    <div style={page}>
      <PageHeader onBack={onBack} />
      <GameTitle />
      <WaitingBody view={view} onInvite={invite} myName={myName} gameName={gameName} invites="t'invite à une partie de Dames" />
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
// Son contenu, repris par Dart Fever. `onInvite(bibax)` : rend { error } (un texte) si l'invitation est refusée ; `gameName` et `invites` : le titre et la fin du texte de l'alerte.
export function WaitingBody({ view, onInvite, myName, gameName, invites }) {
  const [copied, setCopied] = useState(false);
  const [picking, setPicking] = useState(false); // la liste de mes Bibax est ouverte
  const copy = () => {
    navigator.clipboard?.writeText(view.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  // La personne choisie reçoit la ligne du centre de notifications (créée par le serveur) ; ici l'alerte sur son téléphone, sans attendre. Un échec de l'alerte ne gêne jamais l'invitation.
  const pick = async (bibax) => {
    const res = await onInvite(bibax);
    if (res.error) return res.error;
    setPicking(false);
    if (bibax.bibroCode) {
      Promise.resolve(sendPushNotification([bibax.bibroCode], gameName, `${myName || "Un de tes Bibax"} ${invites}`)).catch(() => {});
    }
    return null;
  };
  const invited = view.invite_status === "pending" ? `Invitation envoyée à ${view.invite_name}` : view.invite_status === "declined" ? `${view.invite_name} a refusé` : null;
  return (
    <div data-checkers-online-waiting style={column}>
      <button
        type="button"
        data-checkers-online="copy"
        onClick={copy}
        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", width: "100%", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "18px 16px", cursor: "pointer" }}
      >
        <span style={{ fontSize: "11px", color: COLORS.inkSoft, fontWeight: 600 }}>Code de la partie</span>
        <span data-checkers-online="game-code" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "34px", letterSpacing: "7px", paddingLeft: "7px", color: COLORS.amber }}>{view.code}</span>
        <span style={{ fontSize: "11px", color: COLORS.inkSoft }}>{copied ? "Copié !" : "Touche pour copier"}</span>
      </button>
      <div style={{ textAlign: "center", fontSize: "13px", color: COLORS.inkSoft, marginTop: "16px" }}>En attente de ton adversaire</div>
      <div data-checkers-invite-line style={{ textAlign: "center", fontSize: "13px", fontWeight: 600, color: view.invite_status === "pending" ? COLORS.amber : COLORS.inkSoft, marginTop: "6px", minHeight: "18px" }}>{invited}</div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: "14px" }}>
        <RoundButton dataKey="invite" icon="user-plus" label="Inviter" title="Inviter un Bibax" onClick={() => setPicking((v) => !v)} active={picking} />
      </div>
      {picking && <InvitePicker onPick={pick} />}
    </div>
  );
}

const FILTER_FROM = 6; // au-delà de ce nombre de Bibax, un champ de recherche apparaît
const norm = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// La liste de mes Bibax confirmés : toucher une ligne invite la personne. Les règles (Bibax confirmé, pas de blocage) sont contrôlées par le serveur.
function InvitePicker({ onPick }) {
  const [list, setList] = useState(null); // null : chargement ; "error" : lecture impossible
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stopped = false;
    loadMyBibaxOrNull().then((rows) => {
      if (stopped) return;
      setList(rows === null ? "error" : rows.filter((b) => b.userId));
    });
    return () => {
      stopped = true;
    };
  }, []);
  const fullName = (b) => [b.name, b.lastName].filter(Boolean).join(" ") || "Un Bibax";
  const shown = Array.isArray(list) ? list.filter((b) => !query.trim() || norm(fullName(b)).includes(norm(query.trim())) || norm(b.nickname).includes(norm(query.trim()))) : [];
  const choose = async (b) => {
    if (busyId) return;
    setBusyId(b.userId);
    setError("");
    const message = await onPick(b);
    setBusyId(null);
    if (message) setError(message);
  };
  const note = { textAlign: "center", fontSize: "12.5px", color: COLORS.inkSoft, margin: "4px 0" };
  return (
    <div data-checkers-invite-picker style={{ marginTop: "14px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "6px 14px" }}>
      {list === null && <p style={note}>Chargement...</p>}
      {list === "error" && <p style={{ ...note, color: "#FF3B3B" }}>Impossible de charger tes Bibax</p>}
      {Array.isArray(list) && list.length === 0 && <p style={note}>Tu n'as pas encore de Bibax</p>}
      {Array.isArray(list) && list.length > FILTER_FROM && (
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Chercher parmi tes Bibax"
          aria-label="Chercher parmi tes Bibax"
          maxLength={60}
          autoCorrect="off"
          style={{ width: "100%", boxSizing: "border-box", padding: "9px 12px", borderRadius: "10px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.paper, color: COLORS.ink, fontSize: "13.5px", margin: "8px 0 2px" }}
        />
      )}
      {Array.isArray(list) && list.length > 0 && shown.length === 0 && <p style={note}>Aucun Bibax ne correspond</p>}
      <div style={{ maxHeight: "300px", overflowY: "auto" }}>
        {shown.map((b, i) => (
          <button
            key={b.userId}
            type="button"
            data-checkers-invite-row={b.userId}
            onClick={() => choose(b)}
            disabled={busyId !== null}
            aria-label={`Inviter ${fullName(b)}`}
            style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "none", border: "none", borderBottom: i === shown.length - 1 ? "none" : `1px solid ${COLORS.paperAlt}`, padding: "10px 0", cursor: busyId !== null ? "default" : "pointer", textAlign: "left", color: COLORS.ink, opacity: busyId !== null && busyId !== b.userId ? 0.5 : 1 }}
          >
            <EntityAvatar photoUrl={b.avatarUrl} size={34} />
            <span style={{ flex: 1, minWidth: 0, fontSize: "14px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullName(b)}</span>
            {busyId === b.userId ? <span style={{ fontSize: "12px", color: COLORS.inkSoft }}>...</span> : <NavIcon name="plus" size={18} color={COLORS.amber} />}
          </button>
        ))}
      </div>
      {error && <p style={{ ...note, color: "#FF3B3B", marginBottom: "8px" }}>{error}</p>}
    </div>
  );
}

// La salle de réglage : les deux joueurs voient les mêmes règles et les changent ensemble ; chacun touche « Prêt » quand il est d'accord. Un changement de règle annule les deux « Prêt ».
function SetupRoom({ view, api, onBack }) {
  const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "44px" };
  const label = { fontSize: "13.5px", fontWeight: 600, color: COLORS.ink };
  const myReady = view.me === "host" ? view.host_ready : view.guest_ready;
  const isHost = view.me === "host"; // celui qui a créé la partie choisit seul les règles ; l'autre les voit changer en direct (interrupteurs grisés) et touche « Prêt » quand il est d'accord
  const players = [
    { who: "host", name: view.host_name, ready: view.host_ready },
    { who: "guest", name: view.guest_name, ready: view.guest_ready },
  ];
  return (
    <div style={page}>
      <PageHeader onBack={onBack} />
      <GameTitle />
      <div data-checkers-online-setup style={column}>
        <SectionTitle margin="0 0 6px">Joueurs</SectionTitle>
        {players.map((p) => (
          <div key={p.who} data-checkers-online-player={p.who} data-ready={p.ready ? "1" : "0"} style={row}>
            <span style={{ ...label, fontSize: "15px", fontWeight: 700, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
            {p.ready ? <NavIcon name="check" size={20} color={COLORS.amber} /> : <span aria-hidden="true" style={{ width: "16px", height: "16px", boxSizing: "border-box", borderRadius: "50%", border: `2px solid ${COLORS.paperAlt}`, margin: "0 2px" }} />}
          </div>
        ))}
        <div data-checkers-rules-owner style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "4px 0 0" }}>{isHost ? "Tu choisis les règles" : `${view.host_name} choisit les règles`}</div>
        {RULE_SECTIONS.map((section) => (
          <React.Fragment key={section.title}>
            <SectionTitle margin="22px 0 6px">{section.title}</SectionTitle>
            {section.rules.map(([key, text, aria]) => (
              <div key={key} style={row}>
                <span style={label}>{text}</span>
                <Switch on={ruleOn(view.rules, key)} onClick={() => api.setRule(key, !ruleOn(view.rules, key))} label={aria} locked={!isHost} />
              </div>
            ))}
          </React.Fragment>
        ))}
        <div style={{ textAlign: "center", fontSize: "12px", color: COLORS.inkSoft, margin: "16px 0 14px" }}>Après le départ, les règles ne changent plus.</div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <RoundButton dataKey="ready" icon="check" label="Prêt" onClick={() => api.setReady(!myReady)} active={myReady} size={68} labelSize={13} labelColor={COLORS.ink} />
        </div>
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
