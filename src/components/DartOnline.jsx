// Dart Fever en ligne : deux Bibax, chacun sur son téléphone, chacun quand il veut. Même système que les dames (code à 6 caractères, invitation, reprise, revanche), dont les morceaux communs viennent de CheckersOnline.jsx.
// Le jeu se choisit avant de créer la partie ; elle commence dès que le deuxième joueur arrive. Données : data/dartsGames.js.
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PageFooterNav, PageHeader, PrimaryButton } from "./ui.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { JoinRow, OnlineGamesList, WaitingBody } from "./CheckersOnline.jsx";
import { DartDisc, DartName, End, Full, Play } from "./DartPlay.jsx";
import { createDartsGame, deleteDartsGame, getDartsGame, inviteDartsBibax, joinDartsGame, myDartsGames, requestDartsRematch, resignDartsGame, throwDart, watchDartsGame } from "../data/dartsGames.js";
import { GAMES, newMatch, replay } from "../darts.js";

const ERRORS = {
  darts_not_found: "Ce code ne correspond à aucune partie",
  darts_full: "Cette partie a déjà deux joueurs",
  darts_bad_code: "Le code a 6 caractères",
  darts_not_authenticated: "Connecte-toi pour jouer en ligne",
  darts_network: "Connexion impossible",
  darts_invite_refused: "Tu ne peux pas inviter cette personne",
  darts_invite_limit: "Tu as envoyé trop d'invitations pour cette partie",
};
const errorText = (code) => ERRORS[code] || "Une erreur est survenue";
const foeName = (g) => (g.me === "host" ? g.guest_name : g.host_name) || "Un Bibax";
const SOURCE = { mine: myDartsGames, get: getDartsGame, remove: deleteDartsGame, error: errorText, note: (g) => `${GAMES[g.game].name}, ${g.status === "waiting" ? "en attente d'un adversaire" : g.my_turn ? "à toi de jouer" : "à son tour"}` };

// Sous « En ligne » : créer une partie au jeu choisi, en rejoindre une, reprendre les miennes.
export function OnlineLobby({ game, myName, onOpen }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (what) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await what();
    setBusy(false);
    if (res.error) setError(errorText(res.error));
    else onOpen(res.game);
  };
  return (
    <div data-dart-lobby>
      <PrimaryButton onClick={() => go(() => createDartsGame(myName || "Joueur", game))} style={{ width: "100%", margin: "0 0 12px" }}>Créer une partie</PrimaryButton>
      <JoinRow busy={busy} onJoin={(code) => go(() => joinDartsGame(code, myName || "Joueur"))} />
      {error && <div data-dart-error style={{ fontSize: "13px", color: "#FF7FB6", margin: "-4px 0 10px 2px" }}>{error}</div>}
      <OnlineGamesList onOpen={onOpen} onError={setError} source={SOURCE} />
    </div>
  );
}

// Une partie ouverte : la salle d'attente, la cible, puis la fin. `onSwitch(vue)` : la revanche acceptée ; `isRecord(g)` : est-ce mon record ?
export function OnlineMatch({ initial, myName, gameName, onLeave, onSwitch, isRecord }) {
  const { code } = initial;
  const [view, setView] = useState(initial);
  const latest = useRef(initial);
  const [over, setOver] = useState(null); // { g, record } : la partie finie sur mon écran
  const [failing, setFailing] = useState(false); // ma fléchette n'arrive pas au serveur
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  const line = useRef(Promise.resolve()); // mes fléchettes partent l'une après l'autre
  const apply = (res) => {
    if (res.game && res.game.code === code && res.game.rev >= latest.current.rev) {
      latest.current = res.game;
      setView(res.game);
    }
    return res;
  };
  const leave = useRef(onLeave);
  leave.current = onLeave;
  useEffect(() => {
    alive.current = true;
    const stop = watchDartsGame(code, (g) => (g === null ? leave.current() : apply({ game: g })));
    return () => {
      alive.current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Réseau coupé : on réessaie toutes les 2 secondes. « Pas à jour » : elle était déjà arrivée, la relecture le montre.
  const send = (n, shot) => {
    line.current = line.current.then(async () => {
      while (alive.current) {
        const res = apply(await throwDart(code, n, shot));
        if (res.error !== "darts_network") {
          setFailing(false);
          if (res.error) apply(await getDartsGame(code));
          return;
        }
        setFailing(true);
        await new Promise((ok) => setTimeout(ok, 2000));
      }
    });
  };
  const nextCode = view.next_code;
  useEffect(() => {
    if (!nextCode || !(over || initial.status === "finished")) return undefined; // je vois d'abord la fin de celle-ci
    let stopped = false;
    let timer = null;
    const go = async () => {
      const res = await getDartsGame(nextCode);
      if (stopped) return;
      if (res.error) timer = setTimeout(go, 3000);
      else if (res.game) onSwitch(res.game);
    };
    go();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextCode, over]);

  if (view.status === "waiting") {
    const invite = async (b) => {
      const res = apply(await inviteDartsBibax(code, b.userId, b.name));
      return res.error ? { error: errorText(res.error) } : res;
    };
    return (
      <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
        <PageHeader onBack={onLeave} />
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
          <DartDisc size={40} />
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, flex: 1 }}>{gameName || <DartName />}</h1>
          <span style={{ fontSize: "14px", color: COLORS.inkSoft }}>{GAMES[view.game].name}</span>
        </div>
        <WaitingBody view={view} onInvite={invite} myName={myName} gameName="Dart Fever" invites="t'invite à une partie de fléchettes" />
        <PageFooterNav onBack={onLeave} />
      </div>
    );
  }

  const name = foeName(view);
  const names = ["Toi", name];
  const first = view.host_first === (view.me === "host") ? 0 : 1;
  const finish = (g) => setOver({ g, record: g.winner === 0 && isRecord(g) });
  const done = over || (initial.status === "finished" ? { g: replay(newMatch(view.game, names, first), view.darts) } : null);
  if (done) {
    const won = view.winner ? view.winner === view.me : done.g.winner === 0;
    const asked = view.rematch && view.rematch !== view.me;
    const rematch = async () => {
      if (busy) return;
      setBusy(true);
      setError("");
      const res = apply(await requestDartsRematch(code));
      setBusy(false);
      if (res.error) setError(errorText(res.error));
    };
    const waiting = view.rematch === view.me;
    return (
      <Full>
        <div style={{ height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", padding: "10px 20px 18px" }}>
          <End g={done.g} foe={{ name }} won={won} gaveUp={view.ending === "resign"} record={done.record} again={waiting || view.status !== "finished" ? null : asked ? "Accepter la revanche" : "Revanche"} note={error || (asked ? `${name} propose une revanche` : waiting ? `Revanche proposée à ${name}` : null)} onAgain={rematch} onBack={onLeave} backLabel="Retour" />
        </div>
      </Full>
    );
  }
  const resign = async () => {
    if (!(await askConfirm({ title: "Abandonner la partie ?", message: `${name} gagne.`, confirmLabel: "Abandonner", danger: true }))) return;
    apply(await resignDartsGame(code));
  };
  return (
    <Full>
      <Play game={view.game} names={names} faces={["me", "me"]} online={{ view: latest, first, send, onLeave, onResign: resign }} onEnd={finish} onQuit={onLeave} />
      {failing && <div data-dart-failing role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(14px + env(safe-area-inset-bottom, 0px))", background: COLORS.ink, color: COLORS.paper, fontWeight: 600, fontSize: "14px", borderRadius: "10px", padding: "8px 14px", whiteSpace: "nowrap" }}>Connexion perdue, je réessaie</div>}
    </Full>
  );
}
