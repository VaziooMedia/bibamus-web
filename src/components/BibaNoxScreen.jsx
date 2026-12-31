// ============================================================
// BibaNox (BibaPlay) : un jeu de cartes solo où l'on tient un bar, soirée après soirée. Les règles sont dans bibaNox.js (calcul pur).
// Ici : l'accueil du jeu, la soirée (main, services, changements), le recrutement d'un Habitué, la fin de partie, les règles.
// La partie en cours et la progression (record, Habitués débloqués) restent sur l'appareil. On reprend une partie là où on l'a laissée.
// Rien ne se débloque en buvant : aucun lien avec les checks ni les tournées.
// Pour retirer le jeu : supprimer ce fichier et bibaNox.js, puis les lignes « nox » / « bibaNox » de App.jsx, bottomNav.js, playGames.js et BibaPlayHubScreen.jsx.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { COLORS, DRINK_CATEGORY_ICONS } from "../constants.js";
import { PageHeader, PageFooterNav, PrimaryButton, SectionTitle } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { COMBOS, EVENTS, LOCKED_IDS, MAX_SERVE, NIGHTS, REGULAR, REGULARS, change, familyOf, isOver, nameOf, newRun, nextUnlock, recruit, scoreServe, serve, valueOf } from "../bibaNox.js";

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
const fmt = (n) => Math.round(n).toLocaleString("fr-BE");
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
  return { unlocked: Array.isArray(p.unlocked) ? p.unlocked.filter((id) => LOCKED_IDS.includes(id)) : [], record: Number(p.record) || 0, games: Number(p.games) || 0, wins: Number(p.wins) || 0 };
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

function Card({ card, selected, onClick, dimmed }) {
  const f = FAMILY[familyOf(card)];
  return (
    <button
      type="button"
      data-nox-card={card}
      aria-pressed={selected}
      aria-label={`${f.label} ${valueOf(card)}, ${nameOf(card)}`}
      onClick={onClick}
      style={{ width: "calc((100% - 24px) / 4)", height: "94px", boxSizing: "border-box", padding: "6px 4px", borderRadius: "10px", border: `2px solid ${selected ? COLORS.amber : COLORS.paperAlt}`, background: selected ? COLORS.surfaceAlt : COLORS.surface, transform: selected ? "translateY(-7px)" : "none", transition: "transform .12s, border-color .12s", opacity: dimmed ? 0.35 : 1, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", touchAction: "manipulation", WebkitTapHighlightColor: "transparent", animation: "noxDeal .22s ease-out both" }}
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

function RulesSheet({ onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Règles" data-nox-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "86dvh", overflowY: "auto", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "16px 20px calc(18px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", margin: 0 }}>Règles</h2>
          <button type="button" aria-label="Fermer les règles" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <p style={{ fontSize: "13px", lineHeight: 1.5, color: COLORS.ink, margin: "0 0 16px" }}>
          Sers de 1 à {MAX_SERVE} cartes.
          <br />
          Leurs points s'additionnent, puis sont multipliés par l'Ambiance.
          <br />
          Atteins l'objectif avant ton dernier service.
        </p>
        <SectionTitle>Ambiance de départ</SectionTitle>
        {COMBOS.map((c) => (
          <div key={c.id} style={{ display: "flex", alignItems: "baseline", gap: "8px", padding: "5px 0", fontSize: "13px" }}>
            <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{c.name}</span>
            <span style={{ flex: 1, color: COLORS.inkSoft, fontSize: "12px" }}>{c.rule}</span>
            <span style={{ fontWeight: 800, color: COLORS.amber, whiteSpace: "nowrap" }}>× {c.mult}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// La bande du score d'un service : combinaison, points × Ambiance, total. `by` : l'Habitué qui vient d'agir.
function ScorePanel({ scoring, step, preview, event }) {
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
          "Touche de 1 à 4 cartes"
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
  const start = () => {
    const next = newRun(Math.floor(Math.random() * 2 ** 31), availableIds(profile));
    store(next);
    setEndInfo(null);
    setSel([]);
    setOpenRegular(null);
    setRun(next);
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

  const doServe = () => {
    if (scoring || !sel.length) return;
    const next = serve(run, sel);
    if (next === run) return;
    store(next); // tout de suite : quitter pendant le comptage ne change rien au résultat
    if (isOver(next)) {
      const unlocked = nextUnlock(next, profile.unlocked);
      const record = next.total > profile.record;
      const p = { unlocked: unlocked ? [...profile.unlocked, unlocked] : profile.unlocked, record: Math.max(profile.record, next.total), games: profile.games + 1, wins: profile.wins + (next.phase === "won" ? 1 : 0) };
      write(PROFILE_KEY, p);
      setProfile(p);
      setEndInfo({ unlocked, record });
    }
    setStep(reducedMotion() ? 99 : 0);
    setScoring({ s: scoreServe(run, sel), next });
  };
  const doChange = () => {
    if (scoring || !sel.length) return;
    const next = change(run, sel);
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
    if (!(await askConfirm({ title: "Abandonner la partie ?", message: "Ta soirée en cours sera perdue.", confirmLabel: "Abandonner", danger: true }))) return;
    write(RUN_KEY, null);
    setSel([]);
    setRun(null);
  };

  const iconButton = { background: "none", border: "none", padding: "8px", cursor: "pointer", display: "flex", flexShrink: 0 };
  const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };

  let body;
  if (!run) {
    body = (
      <>
        <p style={{ fontSize: "14px", lineHeight: 1.5, margin: "4px 0 18px" }}>
          Tiens ton bar pendant {NIGHTS} soirées.
          <br />
          Recrute des Habitués et fais monter l'Ambiance.
        </p>
        <PrimaryButton onClick={start} style={{ width: "100%" }}>Ouvrir le bar</PrimaryButton>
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
        <PrimaryButton onClick={start} style={{ width: "100%" }}>Rejouer</PrimaryButton>
      </>
    );
  } else {
    const preview = !scoring && sel.length ? scoreServe(run, sel) : null;
    const counted = scoring && step >= scoring.s.steps.length;
    const shown = counted ? scoring.next.score : run.score;
    const acting = scoring && !counted ? scoring.s.steps[step].by : null;
    const actionStyle = (on) => ({ flex: 1, padding: "14px 8px", borderRadius: "10px", fontWeight: 700, fontSize: "15.5px", cursor: on ? "pointer" : "default", fontFamily: "'Work Sans', sans-serif" });
    const canChange = !scoring && sel.length > 0 && run.changes > 0;
    const canServe = !scoring && sel.length > 0;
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
        <ScorePanel scoring={scoring && scoring.s} step={step} preview={preview} event={run.event} />
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px" }}>
          {run.hand.map((c) => <Card key={`${run.night}-${c}`} card={c} selected={sel.includes(c)} dimmed={!!scoring && !sel.includes(c)} onClick={() => toggle(c)} />)}
        </div>
        <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
          <button type="button" data-nox-change disabled={!canChange} onClick={doChange} style={{ ...actionStyle(canChange), background: "none", border: `2px solid ${canChange ? COLORS.jetonFluo : COLORS.paperAlt}`, color: canChange ? COLORS.jetonFluo : COLORS.inkSoft }}>Changer ({run.changes})</button>
          <button type="button" data-nox-serve disabled={!canServe} onClick={doServe} style={{ ...actionStyle(canServe), border: "2px solid transparent", background: canServe ? COLORS.amber : COLORS.paperAlt, color: canServe ? COLORS.paper : COLORS.inkSoft }}>Servir ({left})</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={topRef} style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 12px" }}>
        <NoxDisc size={40} />
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0, flex: 1 }}><NoxName /></h1>
        <button type="button" aria-label="Règles" title="Règles" onClick={() => setRules(true)} style={iconButton}>
          <NavIcon name="help-circle" size={22} color={COLORS.inkSoft} />
        </button>
        {run && !isOver(run) && !scoring && (
          <button type="button" aria-label="Abandonner la partie" title="Abandonner la partie" onClick={quit} style={iconButton}>
            <NavIcon name="x" size={22} color={COLORS.inkSoft} />
          </button>
        )}
      </div>
      <div style={{ flex: 1 }}>{body}</div>
      {rules && <RulesSheet onClose={() => setRules(false)} />}
      <style>{`
        @keyframes noxDeal { from { opacity: 0; } to { opacity: 1; } }
        @keyframes noxPop { 0% { transform: scale(0.7); } 60% { transform: scale(1.18); } 100% { transform: scale(1); } }
        @media (prefers-reduced-motion: reduce) { [data-nox-card], [data-nox-score] * { animation: none !important; } }
      `}</style>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
