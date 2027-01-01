// ============================================================
// BibaNox (BibaPlay) : un jeu de cartes solo où l'on tient un bar, soirée après soirée. Les règles sont dans bibaNox.js (calcul pur).
// Ici : l'accueil du jeu, la soirée (main, services, changements), le recrutement d'un Habitué, la fin de partie, les règles.
// La partie en cours et la progression (record, Habitués débloqués) restent sur l'appareil. On reprend une partie là où on l'a laissée.
// Rien ne se débloque en buvant : aucun lien avec les checks ni les tournées.
// Pour retirer le jeu : supprimer ce fichier et bibaNox.js, puis les lignes « nox » / « bibaNox » de App.jsx, bottomNav.js, playGames.js et BibaPlayHubScreen.jsx.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { thousands } from "../thousands.js";
import { COLORS, DRINK_CATEGORY_ICONS } from "../constants.js";
import { PageHeader, PageFooterNav, PrimaryButton, SectionTitle } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { usePlayGames } from "../data/playGames.js";
import { askConfirm } from "./ConfirmDialog.jsx";
import { RoundButton } from "./CheckersScreen.jsx";
import { CHANGES, COMBOS, EVENTS, FAMILIES, HAND_SIZE, LOCKED_IDS, MAX_SERVE, NIGHTS, REGULAR, REGULARS, SERVICES, TARGETS, change, familyOf, guideStep, guidedRun, isOver, nameOf, newRun, nextUnlock, recruit, scoreServe, serve, valueOf } from "../bibaNox.js";

const NAVY = "#0D1B2A";
const RUN_KEY = "bibamus.nox.run.v1";
const PROFILE_KEY = "bibamus.nox.profile.v1";
const STEP_MS = 480; // chaque étape du score (combinaison, puis chaque Habitué)
const TOTAL_MS = 900; // le total reste affiché avant la suite

const FAMILY = {
  beer: { icon: DRINK_CATEGORY_ICONS["Bières & Cidres"], color: COLORS.bobYellow, label: "Bière" },
  wine: { icon: DRINK_CATEGORY_ICONS["Vins & Bulles"], color: "#FF5FAE", label: "Vin" },
  cocktail: { icon: DRINK_CATEGORY_ICONS["Cocktails / Mocktails"], color: COLORS.jetonFluo, label: "Cocktail" },
  soft: { icon: DRINK_CATEGORY_ICONS["Softs & Eaux"], color: COLORS.amber, label: "Soft" },
};
const fmt = (n) => thousands(Math.round(n));
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------- Appareil
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage indisponible : sans importance */
  }
}
function loadRun() {
  const r = read(RUN_KEY);
  const ok = r && ["play", "recruit"].includes(r.phase) && Array.isArray(r.hand) && Array.isArray(r.deck) && Array.isArray(r.regulars) && r.regulars.every((id) => REGULAR[id]) && r.night >= 0 && r.night < NIGHTS;
  return ok ? r : null;
}
function loadProfile() {
  const p = read(PROFILE_KEY) || {};
  return { unlocked: Array.isArray(p.unlocked) ? p.unlocked.filter((id) => LOCKED_IDS.includes(id)) : [], record: Number(p.record) || 0, games: Number(p.games) || 0, wins: Number(p.wins) || 0, guided: !!p.guided };
}
const availableIds = (profile) => REGULARS.filter((r) => !r.locked || profile.unlocked.includes(r.id)).map((r) => r.id);

// ---------------------------------------------------------------- Petits morceaux
export function NoxName() {
  return (
    <>
      Biba<span style={{ color: COLORS.amber }}>Nox</span>
    </>
  );
}

export function NoxDisc({ size = 24 }) {
  return (
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, borderRadius: "50%", background: NAVY, boxShadow: `inset 0 0 0 1.5px ${COLORS.amber}`, flexShrink: 0 }}>
      <NavIcon name="glass" size={Math.round(size * 0.58)} color={COLORS.amber} />
    </span>
  );
}

function Card({ card, selected, onClick, dimmed, pointed, locked }) {
  const f = FAMILY[familyOf(card)];
  return (
    <button
      type="button"
      data-nox-card={card}
      aria-pressed={selected}
      aria-label={`${f.label} ${valueOf(card)}, ${nameOf(card)}`}
      onClick={locked ? undefined : onClick}
      disabled={locked}
      style={{ width: "calc((100% - 24px) / 4)", height: "94px", boxSizing: "border-box", padding: "6px 4px", borderRadius: "10px", border: `2px solid ${selected ? COLORS.amber : COLORS.paperAlt}`, background: selected ? COLORS.surfaceAlt : COLORS.surface, transform: selected ? "translateY(-7px)" : "none", transition: "transform .12s, border-color .12s", opacity: dimmed ? 0.35 : 1, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", color: COLORS.ink, animation: pointed ? "noxPoint 1.1s ease-in-out infinite" : "noxDeal .22s ease-out backwards" }}
    >
      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "24px", lineHeight: 1, color: f.color }}>{valueOf(card)}</span>
      <span aria-hidden="true" style={{ fontSize: "22px", lineHeight: 1 }}>{f.icon}</span>
      <span style={{ fontSize: "10.5px", fontWeight: 600, color: COLORS.ink, whiteSpace: "nowrap" }}>{nameOf(card)}</span>
    </button>
  );
}

function RegularRow({ id, onClick, locked, isNew }) {
  const r = REGULAR[id];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button", onClick, "data-nox-offer": id } : { "data-nox-regular": id })}
      style={{ display: "block", width: "100%", boxSizing: "border-box", textAlign: "left", background: COLORS.surface, border: `2px solid ${isNew ? COLORS.amber : COLORS.paperAlt}`, borderRadius: "12px", padding: onClick ? "15px 14px" : "10px 14px", marginBottom: onClick ? "10px" : "8px", opacity: locked ? 0.5 : 1, cursor: onClick ? "pointer" : "default" }}
    >
      <div style={{ fontSize: "15px", fontWeight: 700, color: COLORS.ink }}>{locked ? "À débloquer" : r.name}</div>
      {!locked && <div style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "2px" }}>{r.rule}</div>}
    </Tag>
  );
}

// Une petite carte d'exemple pour les règles (non cliquable).
function MiniCard({ card, small }) {
  const f = FAMILY[familyOf(card)];
  return (
    <span aria-label={`${f.label} ${valueOf(card)}`} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: small ? "1px" : "3px", width: small ? "26px" : "44px", height: small ? "36px" : "58px", borderRadius: small ? "5px" : "8px", border: `1.5px solid ${COLORS.paperAlt}`, background: COLORS.surfaceAlt, flexShrink: 0 }}>
      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: small ? "13px" : "19px", lineHeight: 1, color: f.color }}>{valueOf(card)}</span>
      <span aria-hidden="true" style={{ fontSize: small ? "11px" : "16px", lineHeight: 1 }}>{f.icon}</span>
    </span>
  );
}

// Les exemples des règles. Une carte = famille × 10 + (nombre - 1) ; les totaux sont calculés par le moteur, jamais écrits à la main.
const ex = (family, value) => FAMILIES.indexOf(family) * 10 + value - 1;
const EXAMPLE = [ex("beer", 6), ex("beer", 9), ex("beer", 10)];
const EXAMPLE_PLUS = [...EXAMPLE, ex("wine", 7)];
const exampleRun = (regulars) => ({ regulars, event: null, services: 3, served: 1, tales: 0 });
const COMBO_EXAMPLES = {
  royale: [ex("beer", 5), ex("beer", 6), ex("beer", 7), ex("beer", 8)],
  carre: [ex("beer", 7), ex("wine", 7), ex("cocktail", 7), ex("soft", 7)],
  suite4: [ex("beer", 5), ex("wine", 6), ex("soft", 7), ex("beer", 8)],
  tournee4: [ex("wine", 2), ex("wine", 5), ex("wine", 8), ex("wine", 9)],
  brelan: [ex("beer", 8), ex("wine", 8), ex("soft", 8)],
  doublepaire: [ex("beer", 4), ex("soft", 4), ex("wine", 9), ex("cocktail", 9)],
  suite3: [ex("cocktail", 5), ex("beer", 6), ex("wine", 7)],
  tournee3: [ex("cocktail", 3), ex("cocktail", 6), ex("cocktail", 10)],
  plateau: [ex("beer", 2), ex("wine", 5), ex("cocktail", 8), ex("soft", 10)],
  paire: [ex("wine", 6), ex("cocktail", 6)],
  service: [ex("soft", 10)],
};

function RulesExample({ cards, regulars = [], title }) {
  const s = scoreServe(exampleRun(regulars), cards);
  return (
    <div data-nox-example={s.total} style={{ background: NAVY, borderRadius: "12px", padding: "11px 12px", margin: "10px 0" }}>
      <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "8px" }}>{title}</div>
      <div style={{ display: "flex", gap: "6px" }}>{cards.map((c) => <MiniCard key={c} card={c} />)}</div>
      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", marginTop: "9px", display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "6px" }}>
        <span>{fmt(s.points)}</span>
        <span style={{ fontSize: "12px", color: COLORS.inkSoft }}>points ×</span>
        <span style={{ color: COLORS.pinkFluo }}>{fmt(s.mult)}</span>
        <span style={{ fontSize: "12px", color: COLORS.inkSoft }}>d'Ambiance</span>
        <span style={{ color: COLORS.amber }}>= {fmt(s.total)}</span>
      </div>
    </div>
  );
}

function RulesSheet({ onClose, available, onTutorial }) {
  const [regularsOpen, setRegularsOpen] = useState(false);
  const text = { fontSize: "13.5px", lineHeight: 1.5, color: COLORS.ink, margin: "0 0 10px" };
  const block = { marginTop: "22px" };
  const strong = { fontWeight: 700, color: COLORS.amber };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Comment jouer" data-nox-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", display: "flex", flexDirection: "column", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px 8px", flexShrink: 0 }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0 }}>Comment jouer</h2>
          <button type="button" aria-label="Fermer les règles" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <div data-nox-rules-scroll style={{ overflowY: "auto", overscrollBehavior: "contain", padding: "4px 20px calc(24px + env(safe-area-inset-bottom, 0px))" }}>
          <PrimaryButton onClick={onTutorial} style={{ display: "block", width: "auto", margin: "0 auto 18px", padding: "12px 28px" }}>Tutoriel</PrimaryButton>
          <SectionTitle>Le but</SectionTitle>
          <p style={text}>
            Tu tiens un bar pendant {NIGHTS} soirées.
            <br />
            Chaque soirée a un objectif de points, de plus en plus haut ({fmt(TARGETS[0])} pour la première).
            <br />
            Objectif atteint : tu passes à la soirée suivante.
            <br />
            Objectif manqué : la partie est finie.
          </p>

          <div style={block}>
            <SectionTitle>À toi de jouer</SectionTitle>
            <p style={text}>
              Tu as {HAND_SIZE} cartes en main.
              <br />
              Touche de 1 à {MAX_SERVE} cartes, puis choisis :
            </p>
            <p style={text}>
              <span style={strong}>Servir</span> : tu marques les points de ces cartes.
              <br />
              Tu as {SERVICES} services par soirée.
            </p>
            <p style={text}>
              <span style={{ ...strong, color: COLORS.jetonFluo }}>Changer</span> : tu jettes ces cartes et tu en reçois d'autres.
              <br />
              Tu ne marques rien, mais tu ne perds pas de service.
              <br />
              Tu as {CHANGES} changements par soirée.
            </p>
            <p style={{ ...text, margin: 0 }}>Le nombre entre parenthèses sur chaque bouton dit combien il t'en reste.</p>
          </div>

          <div style={block}>
            <SectionTitle>Compter les points</SectionTitle>
            <p style={text}>
              Le nombre sur une carte, ce sont ses points.
              <br />
              On les additionne, puis on multiplie par l'Ambiance.
              <br />
              Plus tes boissons vont bien ensemble, plus l'Ambiance est haute.
            </p>
            <RulesExample cards={EXAMPLE} title="3 bières : une Tournée" />
            <RulesExample cards={EXAMPLE_PLUS} title="La même, avec un vin en plus" />
            <p style={{ ...text, margin: 0 }}>
              Toutes les cartes servies comptent : s'il te reste de la place, ajoute une carte haute.
              <br />
              Le total s'affiche avant de servir : essaie plusieurs choix et garde le meilleur.
            </p>
          </div>

          <div style={block}>
            <SectionTitle>Ce qui va ensemble</SectionTitle>
            <p style={text}>
              De la plus forte à la plus faible.
              <br />
              Seule la meilleure compte.
              <br />
              Pour débuter, vise les Tournées : ce sont les plus faciles.
            </p>
            {COMBOS.map((c) => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderTop: `1px solid ${COLORS.paperAlt}` }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "13.5px", fontWeight: 700 }}>{c.name}</div>
                  <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>{c.rule}</div>
                </div>
                <span style={{ display: "flex", gap: "3px" }}>{COMBO_EXAMPLES[c.id].map((k) => <MiniCard key={k} card={k} small />)}</span>
                <span style={{ width: "34px", textAlign: "right", fontWeight: 800, fontSize: "14px", color: COLORS.amber, whiteSpace: "nowrap", flexShrink: 0 }}>× {c.mult}</span>
              </div>
            ))}
          </div>

          <div style={block}>
            <SectionTitle>Les Habitués</SectionTitle>
            <p style={text}>
              Après chaque soirée réussie, tu recrutes un Habitué parmi 3.
              <br />
              Il reste jusqu'à la fin de la partie et t'aide tout seul.
              <br />
              Joue ensuite les cartes qui vont avec lui.
            </p>
            <RulesExample cards={EXAMPLE} regulars={["brasseur"]} title="Les 3 mêmes bières, avec Le Brasseur" />
            <p style={text}>Touche le nom d'un Habitué pendant la soirée pour relire ce qu'il fait.</p>
            <button type="button" data-nox-regulars-toggle aria-expanded={regularsOpen} onClick={() => setRegularsOpen((o) => !o)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", boxSizing: "border-box", padding: "12px 14px", marginBottom: regularsOpen ? "6px" : 0, borderRadius: "10px", border: `1px solid ${COLORS.paperAlt}`, background: NAVY, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}>
              Les {REGULARS.length} Habitués
              <span style={{ display: "flex", transform: `rotate(${regularsOpen ? -90 : 90}deg)`, transition: "transform .15s" }}>
                <NavIcon name="chevron-right" size={14} color={COLORS.amber} />
              </span>
            </button>
            {regularsOpen && REGULARS.map((h, i) => (
              <div key={h.id} data-nox-rule-regular={h.id} style={{ padding: "9px 0", borderTop: i ? `1px solid ${COLORS.paperAlt}` : "none" }}>
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700 }}>{h.name}</span>
                  {!available.includes(h.id) && <span style={{ fontSize: "11.5px", color: COLORS.inkSoft }}>À débloquer</span>}
                </div>
                <div style={{ fontSize: "13px", color: COLORS.amber, marginTop: "1px" }}>{h.rule}</div>
                <div style={{ fontSize: "12.5px", lineHeight: 1.4, color: COLORS.inkSoft, marginTop: "2px", whiteSpace: "pre-line" }}>{h.tip}</div>
              </div>
            ))}
          </div>

          <div style={block}>
            <SectionTitle>Les soirées spéciales</SectionTitle>
            <p style={{ ...text, margin: 0 }}>
              Les soirées 3 et 6 ont une règle en plus.
              <br />
              Elle est annoncée quand tu recrutes : choisis ton Habitué en conséquence.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// La soirée guidée : une bulle à la fois, une phrase par ligne. Les clés viennent de guideStep (bibaNox.js).
const GUIDE_TEXT = {
  round: ["Touche les 3 bières.", "3 boissons de la même famille, c'est une Tournée."],
  extra: ["25 points × 3 d'Ambiance = 75.", "Ajoute le vin 7 : ses points comptent aussi."],
  "extra-serve": ["Le total monte à 96.", "Touche Servir pour marquer ces points."],
  discard: ["Ici, pas de Tournée.", "Touche ces 4 petites cartes pour t'en débarrasser."],
  "discard-change": ["Touche Changer.", "Tu reçois 4 nouvelles cartes, sans perdre de service."],
  second: ["3 vins : encore une Tournée !", "Touche-les, avec le soft 9 en plus."],
  "second-serve": ["26 points × 3 d'Ambiance = 78.", "Touche Servir."],
};
function GuideBubble({ id, lines, onSkip }) {
  return (
    <div style={{ margin: "0 0 14px" }}>
      <div data-nox-guide={id} role="status" style={{ boxSizing: "border-box", minHeight: "85px", padding: "11px 13px", borderRadius: "12px", border: `2px solid ${COLORS.amber}`, background: COLORS.surface, fontSize: "13.5px", lineHeight: 1.45 }}>
        {lines.map((l, i) => <div key={l} style={{ fontWeight: i ? 400 : 700 }}>{l}</div>)}
      </div>
      {/* Sous la bulle, avec son nom entier : « Passer » dans la bulle donnait l'impression de passer à la bulle suivante (Mehdi, 2026-12-31). */}
      {onSkip && <button type="button" data-nox-skip onClick={onSkip} style={{ display: "block", margin: "4px auto 0", background: "none", border: "none", padding: "7px 12px", fontSize: "12.5px", fontWeight: 600, color: COLORS.inkSoft, cursor: "pointer", fontFamily: "'Work Sans', sans-serif" }}>Passer le tutoriel</button>}
    </div>
  );
}

// L'aide-mémoire, toujours visible sous les boutons : ce qu'il faut réunir (pas le nom de la combinaison) et l'Ambiance que ça donne.
// En plein : ce que font les cartes choisies. Rien ne signale ce que la main permet : ce serait donner la réponse (Mehdi, 2026-12-31).
const MEMO = [
  ["tournee3", "3 de même famille"], ["paire", "2 nombres égaux"],
  ["tournee4", "4 de même famille"], ["brelan", "3 nombres égaux"],
  ["suite3", "3 qui se suivent"], ["carre", "4 nombres égaux"],
  ["suite4", "4 qui se suivent"], ["doublepaire", "2 paires"],
  ["plateau", "Les 4 familles"], ["royale", "Suite, même famille"],
];
const MULT = Object.fromEntries(COMBOS.map((c) => [c.id, c.mult]));
function Memo({ current }) {
  return (
    <div data-nox-memo style={{ position: "relative", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "2px 11px", marginTop: "14px", padding: "8px 6px", border: `1px solid ${COLORS.paperAlt}`, borderRadius: "12px", background: NAVY }}>
      <span aria-hidden="true" data-nox-memo-bar style={{ position: "absolute", top: "10px", bottom: "10px", left: "50%", width: "1px", marginLeft: "-0.5px", background: COLORS.paperAlt }} />
      {MEMO.map(([id, label]) => {
        const on = current === id;
        return (
          <div key={id} data-nox-memo-row={id} data-state={on ? "on" : "off"} style={{ display: "flex", justifyContent: "space-between", gap: "4px", padding: "3px 6px", borderRadius: "6px", fontSize: "clamp(10.5px, 3.1vw, 12px)", whiteSpace: "nowrap", background: on ? COLORS.amber : "transparent", color: on ? COLORS.paper : COLORS.ink, fontWeight: on ? 600 : 400 }}>
            <span>{label}</span>
            <span style={{ fontWeight: 800, color: on ? COLORS.paper : COLORS.amber }}>× {MULT[id]}</span>
          </div>
        );
      })}
    </div>
  );
}

// La bande du score d'un service : combinaison, points × Ambiance, total. `by` : l'Habitué qui vient d'agir.
function ScorePanel({ scoring, step, preview, event, guided }) {
  const s = scoring || preview;
  const box = { height: "92px", boxSizing: "border-box", borderRadius: "12px", background: NAVY, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", margin: "10px 0 18px", textAlign: "center", padding: "0 10px" };
  if (!s)
    return (
      <div style={{ ...box, color: COLORS.inkSoft, fontSize: "13px" }}>
        {event ? (
          <>
            <span style={{ color: COLORS.pinkFluo, fontWeight: 700, fontSize: "14px" }}>{EVENTS[event].name}</span>
            <span>{EVENTS[event].rule}</span>
          </>
        ) : (
          guided ? "Ton score s'affiche ici" : "Touche de 1 à 4 cartes"
        )}
      </div>
    );
  const done = scoring && step >= s.steps.length;
  const cur = scoring ? s.steps[Math.min(step, s.steps.length - 1)] : { points: s.points, mult: s.mult, by: null };
  return (
    <div data-nox-score={s.total} style={box}>
      <span style={{ fontSize: "13px", fontWeight: 700, color: cur.by && !done ? COLORS.amber : COLORS.ink }}>{cur.by && !done ? REGULAR[cur.by].name : s.combo.name}</span>
      {done ? (
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "38px", lineHeight: 1.05, color: COLORS.amber, animation: "noxPop .3s ease-out both" }}>+ {fmt(s.total)}</span>
      ) : (
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "27px", lineHeight: 1.1, display: "flex", alignItems: "baseline", gap: "8px" }}>
          <span key={`p${cur.points}`} style={{ animation: scoring ? "noxPop .25s ease-out both" : "none" }}>{fmt(cur.points)}</span>
          <span style={{ color: COLORS.inkSoft, fontSize: "19px" }}>×</span>
          <span key={`m${cur.mult}`} style={{ color: COLORS.pinkFluo, animation: scoring ? "noxPop .25s ease-out both" : "none" }}>{fmt(cur.mult)}</span>
          {!scoring && <span style={{ color: COLORS.amber, fontSize: "21px" }}>= {fmt(s.total)}</span>}
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- L'écran
export function BibaNoxScreen({ onBack }) {
  const gameName = usePlayGames().names.nox; // le nom réglé dans la Gestion, s'il y en a un
  const [profile, setProfile] = useState(loadProfile);
  const [run, setRun] = useState(loadRun);
  const [sel, setSel] = useState([]);
  const [rules, setRules] = useState(false);
  const [openRegular, setOpenRegular] = useState(null);
  const [scoring, setScoring] = useState(null); // { s, cards, next } : un service en train d'être compté
  const [step, setStep] = useState(0);
  const [endInfo, setEndInfo] = useState(null); // { unlocked, record } de la partie qui vient de finir
  const topRef = useRef(null);

  const phase = run ? run.phase : "home";
  useEffect(() => {
    if (topRef.current) topRef.current.scrollIntoView({ block: "start" });
  }, [phase, run && run.night]);

  const store = (next) => write(RUN_KEY, isOver(next) ? null : next);
  // La toute première partie est guidée. Ensuite, « Tutoriel » en haut du « ? » permet de la revoir.
  const start = (guided) => {
    const next = (guided ? guidedRun : newRun)(Math.floor(Math.random() * 2 ** 31), availableIds(profile));
    store(next);
    if (guided && !profile.guided) {
      const p = { ...profile, guided: true };
      write(PROFILE_KEY, p);
      setProfile(p);
    }
    setEndInfo(null);
    setScoring(null);
    setSel([]);
    setOpenRegular(null);
    setRun(next);
  };

  // « Tutoriel », en haut du « ? » : on prévient seulement si une partie est en cours.
  const openTutorial = async () => {
    setRules(false);
    if (run && !isOver(run) && !(await askConfirm({ title: "Lancer le tutoriel ?", message: "Ta partie en cours sera perdue.", confirmLabel: "Lancer", danger: true }))) return;
    start(true);
  };

  const finishScoring = () => {
    if (!scoring) return;
    setRun(scoring.next);
    setScoring(null);
    setSel([]);
  };
  // Le score se compte étape par étape. Un toucher sur l'écran passe directement à la suite.
  useEffect(() => {
    if (!scoring) return undefined;
    const done = step >= scoring.s.steps.length;
    const t = setTimeout(() => (done ? finishScoring() : setStep(step + 1)), done ? TOTAL_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [scoring, step]);

  const toggle = (card) => {
    if (scoring) return;
    setSel((list) => (list.includes(card) ? list.filter((c) => c !== card) : list.length < MAX_SERVE ? [...list, card] : list));
  };

  // Après la dernière bulle (« À toi ! »), la première action la fait disparaître.
  const guideOff = (r) => (r.guide === 1 && r.served >= 2 ? { ...r, guide: 2 } : r);
  const skipGuide = () => {
    const next = { ...run, guide: 0 };
    store(next);
    setRun(next);
  };

  const doServe = () => {
    if (scoring || !sel.length) return;
    const next = serve(guideOff(run), sel);
    if (next === run) return;
    store(next); // tout de suite : quitter pendant le comptage ne change rien au résultat
    if (isOver(next)) {
      const unlocked = nextUnlock(next, profile.unlocked);
      const record = next.total > profile.record;
      const p = { ...profile, unlocked: unlocked ? [...profile.unlocked, unlocked] : profile.unlocked, record: Math.max(profile.record, next.total), games: profile.games + 1, wins: profile.wins + (next.phase === "won" ? 1 : 0) };
      write(PROFILE_KEY, p);
      setProfile(p);
      setEndInfo({ unlocked, record });
    }
    setStep(reducedMotion() ? 99 : 0);
    setScoring({ s: scoreServe(run, sel), next });
  };
  const doChange = () => {
    if (scoring || !sel.length) return;
    const next = change(guideOff(run), sel);
    if (next === run) return;
    store(next);
    setRun(next);
    setSel([]);
  };
  const doRecruit = (id) => {
    const next = recruit(run, id);
    store(next);
    setOpenRegular(null);
    setRun(next);
  };
  const quit = async () => {
    if (!(await askConfirm({ title: "Abandonner la partie ?", message: "Toute la partie sera perdue.", confirmLabel: "Abandonner", danger: true }))) return;
    write(RUN_KEY, null);
    setSel([]);
    setRun(null);
  };

  const iconButton = { background: "none", border: "none", padding: "8px", cursor: "pointer", display: "flex", flexShrink: 0 };
  const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };

  const firstTime = !profile.guided && profile.games === 0;
  let body;
  if (!run) {
    body = (
      <>
        <p style={{ fontSize: "14px", lineHeight: 1.5, margin: "4px 0 18px" }}>
          Tiens ton bar pendant {NIGHTS} soirées.
          <br />
          Recrute des Habitués et fais monter l'Ambiance.
        </p>
        <PrimaryButton onClick={() => start(firstTime)} style={{ width: "100%" }}>Ouvrir le bar</PrimaryButton>
        {profile.games > 0 && (
          <div style={{ display: "flex", justifyContent: "space-around", margin: "20px 0 0", textAlign: "center" }}>
            {[["Record", fmt(profile.record)], ["Parties", profile.games], ["Gagnées", profile.wins]].map(([l, v]) => (
              <div key={l}>
                <div style={{ ...big, fontSize: "24px", color: COLORS.amber }}>{v}</div>
                <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>{l}</div>
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: "24px" }}>
          <SectionTitle>{`Habitués (${availableIds(profile).length}/${REGULARS.length})`}</SectionTitle>
          {availableIds(profile).map((id) => <RegularRow key={id} id={id} />)}
          {profile.unlocked.length < LOCKED_IDS.length && (
            <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, margin: "12px 0 0", textAlign: "center" }}>Atteins la soirée 3 pour en débloquer un nouveau.</p>
          )}
        </div>
      </>
    );
  } else if (run.phase === "recruit") {
    const nextEvent = run.events[run.night + 1];
    body = (
      <>
        <div style={{ textAlign: "center", margin: "6px 0 20px" }}>
          <div style={{ ...big, fontSize: "26px", color: COLORS.amber }}>Soirée {run.night + 1} réussie !</div>
          <div style={{ fontSize: "13px", color: COLORS.inkSoft, marginTop: "4px" }}>{fmt(run.score)} points sur {fmt(run.target)}</div>
        </div>
        {run.guide > 0 && <GuideBubble id="recruit" lines={["Choisis un Habitué.", "Il reste au bar et t'aide tout seul jusqu'à la fin.", "Sers ensuite les boissons qui vont avec lui."]} />}
        <SectionTitle>Recrute un Habitué</SectionTitle>
        {run.offer.map((id) => <RegularRow key={id} id={id} onClick={() => doRecruit(id)} />)}
        {nextEvent && (
          <div style={{ textAlign: "center", fontSize: "13px", marginTop: "14px", color: COLORS.inkSoft }}>
            Prochaine soirée : <span style={{ color: COLORS.pinkFluo, fontWeight: 700 }}>{EVENTS[nextEvent].name}</span>
            <br />
            {EVENTS[nextEvent].rule}
          </div>
        )}
        {run.regulars.length > 0 && (
          <div style={{ marginTop: "24px" }}>
            <SectionTitle>Déjà au bar</SectionTitle>
            {run.regulars.map((id) => <RegularRow key={id} id={id} />)}
          </div>
        )}
      </>
    );
  } else if (isOver(run)) {
    const won = run.phase === "won";
    body = (
      <>
        <div data-nox-end={run.phase} style={{ textAlign: "center", margin: "22px 0 24px" }}>
          <div style={{ ...big, fontSize: "28px", color: won ? COLORS.amber : COLORS.ink }}>{won ? "Bar de légende !" : "Le bar ferme…"}</div>
          <div style={{ fontSize: "13.5px", color: COLORS.inkSoft, marginTop: "6px" }}>{won ? `${NIGHTS} soirées sur ${NIGHTS}` : `Soirée ${run.night + 1} : il manquait ${fmt(run.target - run.score)} points`}</div>
          <div style={{ ...big, fontSize: "46px", marginTop: "18px", lineHeight: 1 }}>{fmt(run.total)}</div>
          <div style={{ fontSize: "12.5px", color: endInfo && endInfo.record ? COLORS.amber : COLORS.inkSoft, marginTop: "6px", fontWeight: 600 }}>{endInfo && endInfo.record ? "Nouveau record !" : `Record : ${fmt(profile.record)}`}</div>
          <div style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "4px" }}>Meilleur service : {fmt(run.best)}</div>
        </div>
        {endInfo && endInfo.unlocked && (
          <div style={{ marginBottom: "14px" }}>
            <SectionTitle>Nouvel Habitué débloqué</SectionTitle>
            <RegularRow id={endInfo.unlocked} isNew />
          </div>
        )}
        <PrimaryButton onClick={() => start(false)} style={{ width: "100%" }}>Rejouer</PrimaryButton>
      </>
    );
  } else {
    const preview = !scoring && sel.length ? scoreServe(run, sel) : null;
    const counted = scoring && step >= scoring.s.steps.length;
    const shown = counted ? scoring.next.score : run.score;
    const acting = scoring && !counted ? scoring.s.steps[step].by : null;
    const actionStyle = (on) => ({ flex: 1, padding: "14px 8px", borderRadius: "10px", fontWeight: 700, fontSize: "15.5px", cursor: on ? "pointer" : "default", fontFamily: "'Work Sans', sans-serif" });
    const guide = scoring ? null : guideStep(run, sel);
    const strict = guide && guide.id !== "free"; // le guide ne laisse faire que ce qu'il montre
    const canChange = !scoring && sel.length > 0 && run.changes > 0 && (!strict || guide.action === "change");
    const canServe = !scoring && sel.length > 0 && (!strict || guide.action === "serve");
    const guideLines = guide && (strict ? GUIDE_TEXT[guide.id] : ["À toi !", `Il te manque ${fmt(run.target - run.score)} points, avec ${run.services} services et ${run.changes} changements.`]);
    const left = scoring ? scoring.next.services : run.services;
    body = (
      <div onClick={scoring ? finishScoring : undefined}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft }}>
          <span>Soirée <span style={{ color: COLORS.ink }}>{run.night + 1}/{NIGHTS}</span></span>
          <span data-nox-progress><span style={{ ...big, fontSize: "21px", color: COLORS.amber }}>{fmt(shown)}</span> / {fmt(run.target)}</span>
        </div>
        <div style={{ height: "8px", borderRadius: "4px", background: COLORS.paperAlt, overflow: "hidden", margin: "5px 0 10px" }}>
          <div style={{ width: `${Math.min(100, (100 * shown) / run.target)}%`, height: "100%", background: COLORS.amber, borderRadius: "4px", transition: "width .5s ease-out" }} />
        </div>
        {run.regulars.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {run.regulars.map((id) => {
              const lit = acting === id || openRegular === id;
              return (
                <button key={id} type="button" data-nox-chip={id} onClick={(e) => { if (!scoring) { e.stopPropagation(); setOpenRegular(openRegular === id ? null : id); } }} style={{ border: `1px solid ${lit ? COLORS.amber : COLORS.paperAlt}`, background: acting === id ? COLORS.amber : COLORS.surface, color: acting === id ? COLORS.paper : lit ? COLORS.amber : COLORS.ink, borderRadius: "999px", padding: "5px 9px", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", transition: "background .15s" }}>
                  {REGULAR[id].name}{id === "conteur" && run.tales > 0 ? ` +${run.tales}` : ""}
                </button>
              );
            })}
          </div>
        )}
        {openRegular && <div style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "7px" }}>{REGULAR[openRegular].rule}</div>}
        <ScorePanel scoring={scoring && scoring.s} step={step} preview={preview} event={run.event} guided={!!strict} />
        {guide && <GuideBubble id={guide.id} lines={guideLines} onSkip={strict ? skipGuide : null} />}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px" }}>
          {run.hand.map((c) => <Card key={`${run.night}-${c}`} card={c} selected={sel.includes(c)} dimmed={scoring ? !sel.includes(c) : !!strict && !sel.includes(c) && !(guide.cards || []).includes(c)} pointed={!!strict && (guide.cards || []).includes(c)} locked={!!strict && !(guide.cards || []).includes(c)} onClick={() => toggle(c)} />)}
        </div>
        <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
          <button type="button" data-nox-change disabled={!canChange} onClick={doChange} style={{ ...actionStyle(canChange), animation: strict && canChange ? "noxPoint 1.1s ease-in-out infinite" : "none", background: "none", border: `2px solid ${canChange ? COLORS.jetonFluo : COLORS.paperAlt}`, color: canChange ? COLORS.jetonFluo : COLORS.inkSoft }}>Changer ({run.changes})</button>
          <button type="button" data-nox-serve disabled={!canServe} onClick={doServe} style={{ ...actionStyle(canServe), animation: strict && canServe ? "noxPoint 1.1s ease-in-out infinite" : "none", border: "2px solid transparent", background: canServe ? COLORS.amber : COLORS.paperAlt, color: canServe ? COLORS.paper : COLORS.inkSoft }}>Servir ({left})</button>
        </div>
        <Memo current={scoring ? scoring.s.combo.id : preview ? preview.combo.id : null} />
      </div>
    );
  }

  return (
    <div ref={topRef} style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 12px" }}>
        <NoxDisc size={40} />
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0, flex: 1 }}>{gameName || <NoxName />}</h1>
        <button type="button" aria-label="Règles" title="Règles" onClick={() => setRules(true)} style={iconButton}>
          <NavIcon name="help-circle" size={22} color={COLORS.inkSoft} />
        </button>
      </div>
      <div style={{ flex: 1 }}>{body}</div>
      {/* Abandonner : en bas, avec son titre, le même bouton que dans The Checkers Game. En haut à droite, la croix donnait l'impression de fermer la fenêtre (Mehdi, 2026-12-31). */}
      {run && !isOver(run) && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: "22px" }}>
          <RoundButton dataKey="nox-quit" icon="x" label="Abandon" title="Abandonner la partie" onClick={quit} disabled={!!scoring} />
        </div>
      )}
      {rules && <RulesSheet onTutorial={openTutorial} available={availableIds(profile)} onClose={() => setRules(false)} />}
      <style>{`
        @keyframes noxDeal { from { opacity: 0; } }
        @keyframes noxPoint { 0%, 100% { box-shadow: 0 0 0 0 rgba(57,255,102,0.75); } 50% { box-shadow: 0 0 0 5px rgba(57,255,102,0.25); } }
        @keyframes noxPop { 0% { transform: scale(0.7); } 60% { transform: scale(1.18); } 100% { transform: scale(1); } }
        @media (prefers-reduced-motion: reduce) { [data-nox-card], [data-nox-score] * { animation: none !important; } }
      `}</style>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
