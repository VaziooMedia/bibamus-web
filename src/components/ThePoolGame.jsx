// The Pool Game : les deux entrées, comme Dart Fever (Mehdi, 2027-01-02). Depuis BibaPlay (`ThePoolGameScreen`) : BibAI, un Bibax en ligne (OnlineDuel.jsx), seul ou à deux.
// Depuis le billard de la Salle de jeux de mon bar (`PoolBar`) : trois clients, et les battre rapporte une fois par jour. La partie elle-même : PoolPlay.jsx.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { PageFooterNav, PageHeader, PrimaryButton, SectionTitle } from "./ui.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { NavIcon } from "./icons.jsx";
import { RulesBook } from "./RulesBook.jsx";
import { BibAI, Face, Full } from "./DartPlay.jsx";
import { BIBAI, ClientPick, RulesMark, tile, titleStyle } from "./DartFever.jsx";
import { End, Play, PoolDisc, PoolName } from "./PoolPlay.jsx";
import { OnlineLobby, OnlineMatch } from "./OnlineDuel.jsx";
import { POOL_ONLINE } from "./PoolOnline.jsx";
import { usePlayGames } from "../data/playGames.js";
import { CLIENTS } from "../darts.js";

const small = { fontSize: "13px", color: COLORS.inkSoft };

// ---- Ce qui est gardé sur l'appareil : les derniers choix et mon record (le moins de coups pour vider la table, seul). ----
const KEY = "bibamus.pool.v1";
function loadSave() {
  const s = { mode: "cpu", level: "easy", client: "tourist", best: 0 };
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    if (["cpu", "online", "solo", "duo"].includes(d.mode)) s.mode = d.mode;
    if (BIBAI[d.level]) s.level = d.level;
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
    ["Viser", ["Glisse le doigt sur la table : la visée tourne autour de la blanche.", "Plus ton doigt est loin d'elle, plus c'est précis.", "Touche une bille pour la viser directement.", "Le trait vert montre où part la bille touchée."]],
    ["Tirer", ["Tire la queue vers le bas, dans la colonne de droite, puis lâche.", "Plus tu la tires, plus le coup est fort.", "Remonte-la tout en haut pour annuler."]],
    ["Donner de l'effet", ["Touche la boule blanche en haut à droite et choisis où la frapper.", "En haut, la blanche continue après le choc.", "En bas, elle revient vers toi.", "Sur un côté, elle tourne en touchant la bande."]],
  ]],
  ["Les règles", [
    ["Le but", ["Rentre toutes tes billes, puis la **noire**.", "La première bille rentrée après la casse décide qui a les vertes et qui a les roses.", "Quand tu rentres une de tes billes, tu rejoues."]],
    ["Les fautes", ["La blanche tombe dans une poche.", "Tu ne touches aucune bille.", "Tu touches d'abord une bille qui n'est pas à toi.", "Après une faute, ton adversaire place la blanche où il veut."]],
    ["La noire", ["Si elle tombe avant tes autres billes, tu perds.", "Si elle tombe en même temps qu'une faute, tu perds aussi.", "À la casse, elle revient sur la table."]],
    ["Seul", ["Vide la table avec le moins de coups.", "Les vertes et les roses se jouent dans l'ordre que tu veux, la noire en dernier."]],
  ]],
];

// Ce que les deux entrées partagent : les choix gardés, la partie en cours, sa fin.
// `foeOf(save)` : l'adversaire choisi ; `onWin(save)` : rend les Fizz gagnés (BarLife).
function usePool(foeOf, onWin) {
  const [save, setSave] = useState(loadSave);
  const [step, setStep] = useState("menu"); // "menu", "play", "end"
  const [round, setRound] = useState(0);
  const [first, setFirst] = useState(0);
  const [result, setResult] = useState(null);
  const change = (patch) => setSave((s) => { const n = { ...s, ...patch }; keepSave(n); return n; });
  const foe = foeOf(save);
  const play = () => { setRound((n) => n + 1); setFirst(foe && Math.random() < 0.5 ? 1 : 0); setStep("play"); };
  const finish = (g) => {
    const won = g.winner === 0 && foe !== "duo";
    const record = won && !foe && (!save.best || g.players[0].shots < save.best);
    if (record) change({ best: g.players[0].shots });
    setResult({ g, foe, record, prize: won && onWin ? onWin(save) : 0 });
    setStep("end");
  };
  const names = foe === "duo" ? ["Joueur 1", "Joueur 2"] : foe ? ["Toi", foe.client ? CLIENTS[foe.client].name : "BibAI"] : ["Toi"];
  const faces = foe === "duo" ? ["me", "me"] : ["me", foe && (foe.client || "cpu")];
  const level = foe && foe !== "duo" ? (foe.client ? CLIENTS[foe.client].level : foe.level) : null;
  const table = step === "play" && <Full><Play key={round} names={names} faces={faces} level={level} first={first} onEnd={finish} onQuit={() => setStep("menu")} /></Full>;
  return { save, change, step, setStep, play, table, result };
}

// Depuis BibaPlay. `openGame` : une partie en ligne à ouvrir tout de suite (invitation acceptée, alerte « À toi de jouer »).
export function ThePoolGameScreen({ onBack, myName, openGame, onOpenGameUsed }) {
  const gameName = usePlayGames().names.pool;
  const d = usePool((s) => (s.mode === "cpu" ? { level: s.level } : s.mode === "duo" ? "duo" : null));
  const [rules, setRules] = useState(false);
  const [online, setOnline] = useState(openGame || null); // la partie en ligne ouverte
  useEffect(() => {
    if (openGame) onOpenGameUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { save, change } = d;
  if (online) return <OnlineMatch kit={POOL_ONLINE} key={online.code} initial={online} myName={myName} gameName={gameName} onSwitch={setOnline} onLeave={() => { change({ mode: "online" }); setOnline(null); }} isRecord={() => false} />;
  const back = d.step === "end" ? () => d.setStep("menu") : onBack;
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={back} />
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
        <PoolDisc size={40} />
        <h1 style={titleStyle}><span>{gameName || <PoolName />}</span><RulesMark onClick={() => setRules(true)} /></h1>
      </div>
      {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Changer de partie" /> : (
        <>
          <SectionTitle>Ton adversaire</SectionTitle>
          <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
            {[["cpu", <BibAI key="a" />], ["online", "En ligne"], ["solo", "Seul"], ["duo", "À deux"]].map(([k, label]) => <button key={k} type="button" data-pool-mode={k} aria-pressed={save.mode === k} onClick={() => change({ mode: k })} style={tile(save.mode === k)}><Face who={k === "solo" ? "me" : k} size={40} /><span style={{ marginTop: "8px" }}>{label}</span></button>)}
          </div>
          {save.mode === "cpu" ? <div data-pool-level={save.level}><PillTabs tabs={Object.entries(BIBAI).map(([key, label]) => ({ key, label }))} active={save.level} onChange={(level) => change({ level })} /></div> : save.mode === "online" ? <OnlineLobby kit={POOL_ONLINE} myName={myName} onOpen={setOnline} /> : (
            <div data-pool-about style={{ ...small, minHeight: "20px", marginBottom: "14px" }}>
              {save.mode === "duo" ? "Chacun son tour, sur ce téléphone" : "Vide la table avec le moins de coups"}
              {save.mode === "solo" && save.best > 0 && <div style={{ color: COLORS.ink, fontWeight: 600, marginTop: "3px" }}>Ton record : {save.best} coups</div>}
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

// Depuis le billard de mon bar. `prizes` : { client : Fizz } ; `won` : les clients déjà battus aujourd'hui ; `onWin(client)` : verse le gain et le rend.
export function PoolBar({ prizes, won, onWin, onClose }) {
  const d = usePool((s) => ({ client: s.client }), (s) => onWin(s.client));
  const [rules, setRules] = useState(false);
  return (
    <>
      <Full>
        <div style={{ height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", padding: "10px 20px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
            <PoolDisc size={40} />
            <h1 style={{ ...titleStyle, flex: 1, whiteSpace: "nowrap" }}><span><PoolName /></span><RulesMark onClick={() => setRules(true)} /></h1>
            <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "8px", marginRight: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
          </div>
          {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Défier un autre client" /> : (
            <>
              <ClientPick tag="pool" client={d.save.client} onPick={(client) => d.change({ client })} prizes={prizes} won={won} />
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
