// The Pinball Game : les deux entrées (Mehdi, 2027-01-02). Depuis BibaPlay (`ThePinballGameScreen`) : seul, un Bibax en ligne (chacun joue quand il veut, le meilleur score gagne) ou à deux (une bille chacun). Pas de BibAI ici : elle ne pourrait rien changer à ma partie (choix de Mehdi, 21:07).
// Depuis le flipper de la Salle de jeux de mon bar (`PinballBar`) : trois clients, chacun avec un score à battre, qui rapportent une fois par jour. La partie elle-même : PinballPlay.jsx.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { PageFooterNav, PageHeader, PrimaryButton, SectionTitle } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { RulesBook } from "./RulesBook.jsx";
import { Face, Full } from "./DartPlay.jsx";
import { ClientPick, RulesMark, tile, titleStyle } from "./DartFever.jsx";
import { End, PinballDisc, PinballName, Play } from "./PinballPlay.jsx";
import { OnlineLobby, OnlineMatch } from "./OnlineDuel.jsx";
import { PINBALL_ONLINE } from "./PinballOnline.jsx";
import { usePlayGames } from "../data/playGames.js";
import { CLIENTS } from "../darts.js";
import { TARGET_SCORES, num } from "../pinball.js";

const small = { fontSize: "13px", color: COLORS.inkSoft };

// ---- Ce qui est gardé sur l'appareil : les derniers choix et mon record. ----
const KEY = "bibamus.pinball.v1";
function loadSave() {
  const s = { mode: "solo", client: "tourist", best: 0 };
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    if (["solo", "online", "duo"].includes(d.mode)) s.mode = d.mode;
    if (CLIENTS[d.client]) s.client = d.client;
    if (Number.isInteger(d.best) && d.best > 0) s.best = d.best;
  } catch {
    // stockage indisponible : les choix de départ
  }
  return s;
}
const keepSave = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sans importance */ } };

// ---- Les règles ----
const RULES = [
  ["Jouer", [
    ["Lancer la bille", ["Tire vers le bas sur la droite de l'écran, puis lâche.", "Si c'est trop faible, la bille revient."]],
    ["Les batteurs", ["Touche à gauche ou à droite de l'écran pour lever un batteur.", "Tu peux utiliser les deux pouces.", "Lever le batteur quand la bille est au bout l'envoie plus fort."]],
    ["Tes billes", ["Tu as trois billes.", "Une bille perdue juste après le lancer t'est rendue, une fois."]],
  ]],
  ["Les points", [
    ["Les lettres", ["Chaque cible allume une lettre de **BIBAMUS**.", "Quand le mot est complet, tu gagnes 5.000 points et une bille en plus arrive."]],
    ["Le trou jaune", ["Il donne 1.000 points.", "Avec deux billes en jeu, c'est le **jackpot** : 10.000 points."]],
    ["Les trois portes", ["Passe par les trois portes du haut pour multiplier tes points, jusqu'à 5.", "Le multiplicateur repart à zéro avec la bille suivante."]],
    ["Le reste", ["Les ronds roses donnent 100 points.", "Chaque tour du tourniquet donne 50 points."]],
  ]],
  ["À plusieurs", [
    ["À deux", ["Une bille chacun, à tour de rôle, sur ce téléphone.", "Le meilleur score gagne."]],
    ["En ligne", ["Chacun joue ses trois billes quand il veut.", "Le meilleur score gagne.", "Tu reçois une alerte quand ton adversaire a joué."]],
  ]],
];

// Ce que les deux entrées partagent : les choix gardés, la partie en cours, sa fin.
// `foeOf(save)` : null (seul), "duo" ou { client, target } ; `onWin(save)` : rend les Fizz gagnés (BarLife).
function usePinball(foeOf, onWin) {
  const [save, setSave] = useState(loadSave);
  const [step, setStep] = useState("menu"); // "menu", "play", "end"
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(null);
  const change = (patch) => setSave((s) => { const n = { ...s, ...patch }; keepSave(n); return n; });
  const foe = foeOf(save);
  const isRecord = (g) => {
    if (g.score <= save.best) return false;
    change({ best: g.score });
    return true;
  };
  const play = () => { setRound((n) => n + 1); setStep("play"); };
  const finish = (games) => {
    const won = !!foe && foe !== "duo" && games[0].score > foe.target;
    setResult({ games, foe, won, record: foe !== "duo" && isRecord(games[0]), prize: won && onWin ? onWin(save) : 0 });
    setStep("end");
  };
  const client = foe && foe.client ? CLIENTS[foe.client] : null;
  const table = step === "play" && <Full><Play key={round} names={foe === "duo" ? ["Joueur 1", "Joueur 2"] : ["Toi"]} faces={["me", "me"]} target={client ? { score: foe.target, name: client.the } : null} onEnd={finish} onQuit={() => setStep("menu")} /></Full>;
  return { save, change, step, setStep, play, table, result, isRecord };
}

// Depuis BibaPlay. `openGame` : une partie en ligne à ouvrir tout de suite (invitation acceptée, alerte).
export function ThePinballGameScreen({ onBack, myName, openGame, onOpenGameUsed }) {
  const gameName = usePlayGames().names.pinball;
  const d = usePinball((s) => (s.mode === "duo" ? "duo" : null));
  const [rules, setRules] = useState(false);
  const [online, setOnline] = useState(openGame || null); // la partie en ligne ouverte
  useEffect(() => {
    if (openGame) onOpenGameUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { save, change } = d;
  if (online) return <OnlineMatch kit={PINBALL_ONLINE} key={online.code} initial={online} myName={myName} gameName={gameName} onSwitch={setOnline} onLeave={() => { change({ mode: "online" }); setOnline(null); }} isRecord={d.isRecord} />;
  const back = d.step === "end" ? () => d.setStep("menu") : onBack;
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={back} />
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
        <PinballDisc size={40} />
        <h1 style={titleStyle}><span>{gameName || <PinballName />}</span><RulesMark onClick={() => setRules(true)} /></h1>
      </div>
      {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Changer de partie" /> : (
        <>
          <SectionTitle>Ta partie</SectionTitle>
          <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
            {[["solo", "Seul"], ["online", "En ligne"], ["duo", "À deux"]].map(([k, label]) => <button key={k} type="button" data-pinball-mode={k} aria-pressed={save.mode === k} onClick={() => change({ mode: k })} style={tile(save.mode === k)}><Face who={k === "solo" ? "me" : k} size={40} /><span style={{ marginTop: "8px" }}>{label}</span></button>)}
          </div>
          {save.mode === "online" ? <OnlineLobby kit={PINBALL_ONLINE} myName={myName} onOpen={setOnline} /> : (
            <div data-pinball-about style={{ ...small, minHeight: "20px", marginBottom: "14px" }}>
              {save.mode === "duo" ? "Une bille chacun, sur ce téléphone" : "Trois billes pour faire le meilleur score"}
              {save.mode === "solo" && save.best > 0 && <div style={{ color: COLORS.ink, fontWeight: 600, marginTop: "3px" }}>Ton record : {num(save.best)}</div>}
            </div>
          )}
          {save.mode !== "online" && <PrimaryButton onClick={d.play} style={{ width: "100%", marginTop: "6px" }}>Jouer</PrimaryButton>}
        </>
      )}
      {d.table}
      {rules && <RulesBook parts={RULES} onClose={() => setRules(false)} />}
      <PageFooterNav onBack={back} />
    </div>
  );
}

// Depuis le flipper de mon bar. `prizes` : { client : Fizz } ; `won` : les clients déjà battus aujourd'hui ; `onWin(client)` : verse le gain et le rend.
export function PinballBar({ prizes, won, onWin, onClose }) {
  const d = usePinball((s) => ({ client: s.client, target: TARGET_SCORES[s.client] }), (s) => onWin(s.client));
  const [rules, setRules] = useState(false);
  return (
    <>
      <Full>
        <div style={{ height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", padding: "10px 20px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
            <PinballDisc size={40} />
            <h1 style={{ ...titleStyle, flex: 1, whiteSpace: "nowrap" }}><span><PinballName /></span><RulesMark onClick={() => setRules(true)} /></h1>
            <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "8px", marginRight: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
          </div>
          {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Défier un autre client" /> : (
            <>
              <ClientPick tag="pinball" client={d.save.client} onPick={(client) => d.change({ client })} prizes={prizes} won={won} textOf={(k) => <>À battre<br /><b style={{ color: COLORS.ink, fontSize: "14px" }}>{num(TARGET_SCORES[k])}</b></>} />
              <PrimaryButton onClick={d.play} style={{ width: "100%", marginTop: "auto" }}>Jouer</PrimaryButton>
            </>
          )}
        </div>
      </Full>
      {d.table}
      {rules && createPortal(<div style={{ position: "relative", zIndex: 56, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}><RulesBook parts={RULES} onClose={() => setRules(false)} /></div>, document.body)}
    </>
  );
}
