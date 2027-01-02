// Un jeu en ligne entre deux Bibax, chacun sur son téléphone, chacun quand il veut (Dart Fever, The Pool Game). Même système que les dames (code à 6 caractères, invitation, reprise, revanche), dont les morceaux communs viennent de CheckersOnline.jsx.
// La partie commence dès que le deuxième joueur arrive. Chaque jeu donne son `kit` (DartOnline.jsx, PoolOnline.jsx) :
// { tag : "dart", prefix : "darts" (celui des erreurs du serveur), api : { create, join, get, play, resign, rematch, invite, mine, remove, watch }, Disc, Name, title, invites, label(vue) : un mot à droite du titre ou null, list(vue) : le début de sa ligne,
//   Play, End, playProps(vue, nom de l'adversaire), ended(vue, names, first) : la partie finie, rejouée }.
// Un jeu sans tour, où chacun joue de son côté (The Pinball Game), ajoute : alone : true, mine(vue) : j'ai fini ma partie, Wait : la page en attendant l'autre, endProps(vue, nom) : les deux scores, forget(vue), api.see, note(vue) : sa ligne dans la liste ou null.
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PageFooterNav, PageHeader, PrimaryButton } from "./ui.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { JoinRow, OnlineGamesList, WaitingBody } from "./CheckersOnline.jsx";
import { Full } from "./DartPlay.jsx";

const ERRORS = {
  not_found: "Ce code ne correspond à aucune partie",
  full: "Cette partie a déjà deux joueurs",
  bad_code: "Le code a 6 caractères",
  not_authenticated: "Connecte-toi pour jouer en ligne",
  network: "Connexion impossible",
  invite_refused: "Tu ne peux pas inviter cette personne",
  invite_limit: "Tu as envoyé trop d'invitations pour cette partie",
};
const errorText = (kit, code) => ERRORS[String(code).slice(kit.prefix.length + 1)] || "Une erreur est survenue";
const foeName = (g) => (g.me === "host" ? g.guest_name : g.host_name) || "Un Bibax";
const FULL_PAGE = { height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", padding: "10px 20px 18px" };
const sourceOf = (kit) => ({ mine: kit.api.mine, get: kit.api.get, remove: kit.api.remove, error: (code) => errorText(kit, code), note: (g) => { const own = kit.note?.(g); if (own) return own; const t = `${kit.list(g)}${g.status === "waiting" ? "en attente d'un adversaire" : g.my_turn ? "à toi de jouer" : "à son tour"}`; return t[0].toUpperCase() + t.slice(1); } });

// Sous « En ligne » : créer une partie, en rejoindre une, reprendre les miennes. `choice` : ce que `api.create` reçoit après mon nom (le jeu choisi à Dart Fever).
export function OnlineLobby({ kit, choice, myName, onOpen }) {
  const [source] = useState(() => sourceOf(kit));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (what) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await what();
    setBusy(false);
    if (res.error) setError(errorText(kit, res.error));
    else onOpen(res.game);
  };
  return (
    <div {...{ [`data-${kit.tag}-lobby`]: true }}>
      <PrimaryButton onClick={() => go(() => kit.api.create(myName || "Joueur", choice))} style={{ width: "100%", margin: "0 0 12px" }}>Créer une partie</PrimaryButton>
      <JoinRow busy={busy} onJoin={(code) => go(() => kit.api.join(code, myName || "Joueur"))} />
      {error && <div {...{ [`data-${kit.tag}-error`]: true }} style={{ fontSize: "13px", color: "#FF7FB6", margin: "-4px 0 10px 2px" }}>{error}</div>}
      <OnlineGamesList onOpen={onOpen} onError={setError} source={source} />
    </div>
  );
}

// Une partie ouverte : la salle d'attente, le jeu, puis la fin. `onSwitch(vue)` : la revanche acceptée ; `isRecord(g)` : est-ce mon record ?
export function OnlineMatch({ kit, initial, myName, gameName, onLeave, onSwitch, isRecord }) {
  const { api, Disc, Name, Play, End } = kit;
  const { code } = initial;
  const [view, setView] = useState(initial);
  const latest = useRef(initial);
  const [over, setOver] = useState(null); // { g, record } : la partie finie sur mon écran
  const [failing, setFailing] = useState(false); // mon coup n'arrive pas au serveur
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  const line = useRef(Promise.resolve()); // mes coups partent l'un après l'autre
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
    const stop = api.watch(code, (g) => (g === null ? leave.current() : apply({ game: g })));
    return () => {
      alive.current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Réseau coupé : on réessaie toutes les 2 secondes. « Pas à jour » : il était déjà arrivé, la relecture le montre.
  const send = (n, ...shot) => {
    line.current = line.current.then(async () => {
      while (alive.current) {
        const res = apply(await api.play(code, n, ...shot));
        if (res.error !== `${kit.prefix}_network`) {
          setFailing(false);
          if (res.error) apply(await api.get(code));
          return;
        }
        setFailing(true);
        await new Promise((ok) => setTimeout(ok, 2000));
      }
    });
  };
  const nextCode = view.next_code;
  useEffect(() => {
    if (!nextCode || !(over || initial.status === "finished" || (kit.alone && view.status === "finished"))) return undefined; // je vois d'abord la fin de celle-ci
    let stopped = false;
    let timer = null;
    const go = async () => {
      const res = await api.get(nextCode);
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

  const settled = view.status === "finished";
  useEffect(() => {
    if (!settled) return;
    kit.forget?.(latest.current);
    api.see?.(code); // le résultat est à l'écran : l'alerte ne part pas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  if (view.status === "waiting") {
    const invite = async (b) => {
      const res = apply(await api.invite(code, b.userId, b.name));
      return res.error ? { error: errorText(kit, res.error) } : res;
    };
    return (
      <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
        <PageHeader onBack={onLeave} />
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
          <Disc size={40} />
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, flex: 1 }}>{gameName || <Name />}</h1>
          {kit.label(view) && <span style={{ fontSize: "14px", color: COLORS.inkSoft }}>{kit.label(view)}</span>}
        </div>
        <WaitingBody view={view} onInvite={invite} myName={myName} gameName={kit.title} invites={kit.invites} />
        <PageFooterNav onBack={onLeave} />
      </div>
    );
  }

  const name = foeName(view);
  const names = ["Toi", name];
  const first = view.host_first === (view.me === "host") ? 0 : 1;
  const lost = failing && <div {...{ [`data-${kit.tag}-failing`]: true }} role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(14px + env(safe-area-inset-bottom, 0px))", background: COLORS.ink, color: COLORS.paper, fontWeight: 600, fontSize: "14px", borderRadius: "10px", padding: "8px 14px", whiteSpace: "nowrap" }}>Connexion perdue, je réessaie</div>;
  const finish = (g) => setOver({ g, record: kit.alone ? isRecord(g[0]) : g.winner === 0 && isRecord(g) });
  if (kit.alone && view.status !== "finished" && (over || kit.mine(view))) return <Full><div style={FULL_PAGE}><kit.Wait view={view} g={over && over.g} name={name} record={over && over.record} failing={failing} onBack={onLeave} /></div></Full>;
  const done = kit.alone ? (view.status === "finished" ? over || {} : null) : over || (initial.status === "finished" ? { g: kit.ended(view, names, first) } : null);
  if (done) {
    const won = view.winner ? view.winner === view.me : !kit.alone && done.g.winner === 0;
    const asked = view.rematch && view.rematch !== view.me;
    const rematch = async () => {
      if (busy) return;
      setBusy(true);
      setError("");
      const res = apply(await api.rematch(code));
      setBusy(false);
      if (res.error) setError(errorText(kit, res.error));
    };
    const waiting = view.rematch === view.me;
    return (
      <Full>
        <div style={FULL_PAGE}>
          <End {...(kit.alone ? kit.endProps(view, name) : { g: done.g, foe: { name } })} won={won} gaveUp={view.ending === "resign"} record={done.record} again={waiting || view.status !== "finished" ? null : asked ? "Accepter la revanche" : "Revanche"} note={error || (asked ? `${name} propose une revanche` : waiting ? `Revanche proposée à ${name}` : null)} onAgain={rematch} onBack={onLeave} backLabel="Retour" />
        </div>
      </Full>
    );
  }
  const resign = async () => {
    if (!(await askConfirm({ title: "Abandonner la partie ?", message: `${name} gagne.`, confirmLabel: "Abandonner", danger: true }))) return;
    apply(await api.resign(code));
  };
  return (
    <Full>
      <Play {...kit.playProps(view, name)} names={names} faces={["me", "me"]} online={{ view: latest, first, send, onLeave, onResign: resign }} onEnd={finish} onQuit={onLeave} />
      {lost}
    </Full>
  );
}
