// Dart Fever : les deux entrées (Mehdi, 2027-01-02). Un seul jeu, des adversaires différents selon l'endroit d'où on vient.
// Depuis BibaPlay (`DartFeverScreen`) : BibAI, un Bibax en ligne (OnlineDuel.jsx), seul ou à deux. Depuis les fléchettes de mon bar (`DartFeverBar`) : trois clients, et les battre rapporte une fois par jour.
// La partie elle-même : DartPlay.jsx.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { PageFooterNav, PageHeader, PrimaryButton, SectionTitle } from "./ui.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { NavIcon } from "./icons.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { HelpButton, RulesBook } from "./RulesBook.jsx";
import { BibAI, DartDisc, DartName, End, Face, Full, Play } from "./DartPlay.jsx";
import { OnlineLobby, OnlineMatch } from "./OnlineDuel.jsx";
import { DARTS_ONLINE } from "./DartOnline.jsx";
import { usePlayGames } from "../data/playGames.js";
import { CLIENTS, GAMES } from "../darts.js";

const GREEN = COLORS.amber;
const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const small = { fontSize: "13px", color: COLORS.inkSoft };
export const BIBAI = { easy: "Facile", medium: "Moyen", hard: "Difficile" };

// ---- Ce qui est gardé sur l'appareil : les derniers choix et mes records (le moins de fléchettes, par jeu). ----
const KEY = "bibamus.darts.v1";
function loadSave() {
  const s = { game: "g301", mode: "cpu", level: "easy", client: "tourist", best: {} };
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    if (GAMES[d.game]) s.game = d.game;
    if (["cpu", "online", "solo", "duo"].includes(d.mode)) s.mode = d.mode;
    if (BIBAI[d.level]) s.level = d.level;
    if (CLIENTS[d.client]) s.client = d.client;
    Object.keys(GAMES).forEach((k) => { if (d.best && Number.isInteger(d.best[k]) && d.best[k] > 0) s.best[k] = d.best[k]; });
  } catch {
    // stockage indisponible : les choix de départ
  }
  return s;
}
const keepSave = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sans importance */ } };

// ---- Les règles ----
const RULES = [
  ["Lancer", [
    ["Le geste", [
      "Pose le doigt sur l'écran : un viseur apparaît au-dessus.",
      "Ta main tremble, et elle fatigue après deux secondes.",
      "Lâche quand le viseur est petit et coloré : ta main est calme.",
      "S'il bouge vite au moment où tu lâches, ta fléchette s'écarte.",
      "Tu lances trois fléchettes par tour.",
    ]],
  ]],
  ["Les jeux", [
    ["301", ["Tu pars de 301 points et chaque fléchette en retire.", "Il faut arriver **exactement** à zéro.", "Si tu dépasses, ton tour est annulé.", "Le petit anneau compte triple, celui du bord compte double."]],
    ["501", ["Comme le 301, mais en partant de 501 points."]],
    ["Cricket", [
      "Seuls comptent les numéros de 15 à 20 et le centre.",
      "Touche un numéro trois fois pour le **fermer** : un double compte pour deux, un triple pour trois.",
      "Un numéro que tu as fermé te rapporte ses points, tant que ton adversaire ne l'a pas fermé aussi.",
      "Pour gagner, ferme tout et aie au moins autant de points que lui.",
      "Seul, il n'y a pas de points : ferme tout avec le moins de fléchettes.",
    ]],
    ["Around the World", ["Touche les numéros dans l'ordre, de 1 à 20, puis le centre.", "Un double avance de deux numéros, un triple de trois."]],
  ]],
];

// Choisir son jeu : quatre pastilles, une phrase, mon record.
function GamePick({ save, onPick }) {
  const best = save.best[save.game];
  return (
    <>
      <SectionTitle>Le jeu</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
        {Object.entries(GAMES).map(([k, x]) => {
          const on = save.game === k;
          return <button key={k} type="button" data-dart-game={k} aria-pressed={on} onClick={() => onPick(k)} style={{ minHeight: "42px", padding: "4px 8px", borderRadius: "999px", border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, background: on ? GREEN : "none", color: on ? COLORS.paper : COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", cursor: "pointer" }}>{x.name}</button>;
        })}
      </div>
      <div data-dart-about style={{ ...small, marginBottom: "22px" }}>
        {GAMES[save.game].text}<span style={{ marginLeft: "8px" }}><HelpButton about={GAMES[save.game].name} parts={() => RULES} size={15} /></span>
        {best && <div style={{ color: COLORS.ink, fontWeight: 600, marginTop: "3px" }}>Ton record : {best} fléchettes</div>}
      </div>
    </>
  );
}
export const tile = (on) => ({ position: "relative", flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", boxSizing: "border-box", padding: "12px 4px 10px", background: COLORS.surface, border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, borderRadius: "12px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", lineHeight: 1.3, cursor: "pointer" });

// Les trois clients de mon bar et ce qu'ils rapportent (Dart Fever et The Pool Game). `won` : ceux déjà battus aujourd'hui.
// `textOf(client)` : ce qui remplace sa phrase (le score à battre du flipper).
export function ClientPick({ tag, client, onPick, prizes, won, textOf }) {
  return (
    <>
      <SectionTitle>Un client te défie</SectionTitle>
      <div style={{ display: "flex", gap: "9px" }}>
        {Object.entries(CLIENTS).map(([k, c]) => (
          <button key={k} type="button" {...{ [`data-${tag}-client`]: k }} aria-pressed={client === k} onClick={() => onPick(k)} style={tile(client === k)}>
            <Face who={k} size={58} />
            <span style={{ marginTop: "8px" }}>{c.name}</span>
            <span style={{ ...small, fontWeight: 400, fontSize: "12px", lineHeight: 1.3, margin: "2px 0 8px", flex: 1 }}>{textOf ? textOf(k) : c.text}</span>
            {won.includes(k) ? <NavIcon name="check" size={20} color={GREEN} /> : <span style={{ ...big, fontSize: "15px", color: GREEN, display: "flex" }}><Fizz n={prizes[k]} size={14} sign="+" /></span>}
          </button>
        ))}
      </div>
      <div style={{ ...small, margin: "10px 0 20px" }}>Battre un client rapporte une fois par jour</div>
    </>
  );
}

// Ce que les deux entrées partagent : les choix gardés, la partie en cours, sa fin.
// `foeOf(save)` : l'adversaire choisi ; `onWin(save, g)` : rend les Fizz gagnés (BarLife).
function useDarts(foeOf, onWin) {
  const [save, setSave] = useState(loadSave);
  const [step, setStep] = useState("menu"); // "menu", "play", "end"
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(null);
  const change = (patch) => setSave((s) => { const n = { ...s, ...patch }; keepSave(n); return n; });
  const foe = foeOf(save);
  // Une partie gagnée : est-ce mon record à ce jeu ? Au Cricket à deux, on marque aussi des points : rien à comparer.
  const isRecord = (g) => {
    const n = g.players[0].darts;
    if ((g.game === "cricket" && g.players.length > 1) || (save.best[g.game] && n >= save.best[g.game])) return false;
    change({ best: { ...save.best, [g.game]: n } });
    return true;
  };
  const play = () => { setRound((n) => n + 1); setStep("play"); };
  const finish = (g) => {
    const won = g.winner === 0 && foe !== "duo";
    const record = won && isRecord(g);
    setResult({ g, foe, record, prize: won && onWin ? onWin(save, g) : 0 });
    setStep("end");
  };
  const names = foe === "duo" ? ["Joueur 1", "Joueur 2"] : foe ? ["Toi", foe.client ? CLIENTS[foe.client].name : "BibAI"] : ["Toi"];
  const faces = foe === "duo" ? ["me", "me"] : ["me", foe && (foe.client || "cpu")];
  const level = foe && foe !== "duo" ? (foe.client ? CLIENTS[foe.client].level : foe.level) : null;
  const board = step === "play" && <Full><Play key={round} game={save.game} names={names} faces={faces} level={level} onEnd={finish} onQuit={() => setStep("menu")} /></Full>;
  return { save, change, step, setStep, play, board, result, isRecord };
}
export const RulesMark = ({ onClick }) => (
  <button type="button" aria-label="Règles" title="Règles" onClick={onClick} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "flex" }}>
    <NavIcon name="help-circle" size={20} color={COLORS.inkSoft} />
  </button>
);
export const titleStyle = { fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, display: "flex", alignItems: "center", gap: "2px" };

// Depuis BibaPlay. `openGame` : une partie en ligne à ouvrir tout de suite (invitation acceptée depuis le centre de notifications).
export function DartFeverScreen({ onBack, myName, openGame, onOpenGameUsed }) {
  const gameName = usePlayGames().names.darts;
  const d = useDarts((s) => (s.mode === "cpu" ? { level: s.level } : s.mode === "duo" ? "duo" : null));
  const [rules, setRules] = useState(false);
  const [online, setOnline] = useState(openGame || null); // la partie en ligne ouverte
  useEffect(() => {
    if (openGame) onOpenGameUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { save, change } = d;
  if (online) return <OnlineMatch kit={DARTS_ONLINE} key={online.code} initial={online} myName={myName} gameName={gameName} onSwitch={setOnline} onLeave={() => { change({ mode: "online" }); setOnline(null); }} isRecord={d.isRecord} />;
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={d.step === "end" ? () => d.setStep("menu") : onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
        <DartDisc size={40} />
        <h1 style={titleStyle}><span>{gameName || <DartName />}</span><RulesMark onClick={() => setRules(true)} /></h1>
      </div>
      {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Changer de partie" /> : (
        <>
          <GamePick save={save} onPick={(game) => change({ game })} />
          <SectionTitle>Ton adversaire</SectionTitle>
          <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
            {[["cpu", <BibAI key="a" />], ["online", "En ligne"], ["solo", "Seul"], ["duo", "À deux"]].map(([k, label]) => <button key={k} type="button" data-dart-mode={k} aria-pressed={save.mode === k} onClick={() => change({ mode: k })} style={tile(save.mode === k)}><Face who={k === "solo" ? "me" : k} size={40} /><span style={{ marginTop: "8px" }}>{label}</span></button>)}
          </div>
          {save.mode === "cpu" ? <div data-dart-level={save.level}><PillTabs tabs={Object.entries(BIBAI).map(([key, label]) => ({ key, label }))} active={save.level} onChange={(level) => change({ level })} /></div> : save.mode === "online" ? <OnlineLobby kit={DARTS_ONLINE} choice={save.game} myName={myName} onOpen={setOnline} /> : <div style={{ ...small, minHeight: "20px", marginBottom: "14px" }}>{save.mode === "duo" ? "Chacun son tour, sur ce téléphone" : "Finis avec le moins de fléchettes"}</div>}
          {save.mode !== "online" && <PrimaryButton onClick={d.play} style={{ width: "100%", marginTop: "6px" }}>Jouer</PrimaryButton>}
        </>
      )}
      {d.board}
      {rules && <RulesBook parts={RULES} onClose={() => setRules(false)} />}
      <PageFooterNav onBack={d.step === "end" ? () => d.setStep("menu") : onBack} />
    </div>
  );
}

// Depuis les fléchettes de mon bar. `prizes` : { client : Fizz } ; `won` : les clients déjà battus aujourd'hui ; `onWin(client)` : verse le gain et le rend.
export function DartFeverBar({ prizes, won, onWin, onClose }) {
  const d = useDarts((s) => ({ client: s.client }), (s) => onWin(s.client));
  const [rules, setRules] = useState(false);
  const { save, change } = d;
  return (
    <>
      <Full>
        <div style={{ height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", padding: "10px 20px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
            <DartDisc size={40} />
            <h1 style={{ ...titleStyle, flex: 1 }}><span><DartName /></span><RulesMark onClick={() => setRules(true)} /></h1>
            <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "8px", marginRight: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
          </div>
          {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Défier un autre client" /> : (
            <>
              <GamePick save={save} onPick={(game) => change({ game })} />
              <ClientPick tag="dart" client={save.client} onPick={(client) => change({ client })} prizes={prizes} won={won} />
              <PrimaryButton onClick={d.play} style={{ width: "100%", marginTop: "auto" }}>Jouer</PrimaryButton>
            </>
          )}
        </div>
      </Full>
      {d.board}
      {rules && createPortal(<div style={{ position: "relative", zIndex: 56, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}><RulesBook parts={RULES} onClose={() => setRules(false)} /></div>, document.body)}
    </>
  );
}
