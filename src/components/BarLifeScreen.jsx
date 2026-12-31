// ============================================================
// BarLife (BibaPlay) : l'essai du jeu du bar qui grandit (Mehdi, 2026-12-31). Règles : docs/JEU-DU-BAR.md ; calcul : barLife.js ; dessins : BarLifeScenes.jsx.
// Deux vues (Plan, Bar), la caisse qui se remplit même app fermée, 8 objets à améliorer. Ni Fizz ni serveur : la partie reste sur l'appareil.
// Jeu CACHÉ : il n'apparaît dans BibaPlay que sur un appareil où on a maintenu le doigt 2 secondes sur le titre « BibaPlay » (voir BibaPlayHubScreen.jsx).
// Pour le retirer : supprimer ce fichier, BarLifeScenes.jsx et barLife.js, puis les lignes « barLife » / « BarLife » de App.jsx, bottomNav.js et BibaPlayHubScreen.jsx.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav, PrimaryButton } from "./ui.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { BarPlanScene, BarRoomScene } from "./BarLifeScenes.jsx";
import { MAX_LEVEL, OBJECT, barLevel, buy, canBuy, collect, isAvailable, isComplete, isFull, levelOf, newBar, pendingAt, priceOf, ratePerHour, readBar } from "../barLife.js";

const NAVY = "#0D1B2A";
const YELLOW = COLORS.bobYellow;
const BAR_KEY = "bibamus.barlife.v1";
const SHOWN_KEY = "bibamus.barlife.shown";
const fmt = (n) => Math.floor(n).toLocaleString("fr-BE");

const safe = (fn, fallback) => {
  try {
    return fn();
  } catch {
    return fallback; // stockage indisponible : sans importance
  }
};
export const isBarLifeShown = () => safe(() => localStorage.getItem(SHOWN_KEY) === "1", false);
export const setBarLifeShown = (on) => safe(() => (on ? localStorage.setItem(SHOWN_KEY, "1") : localStorage.removeItem(SHOWN_KEY)));
const load = () => safe(() => readBar(JSON.parse(localStorage.getItem(BAR_KEY)), Date.now()), null);
const save = (bar) => safe(() => localStorage.setItem(BAR_KEY, JSON.stringify(bar)));

export function BarLifeName() {
  return (
    <>
      Bar<span style={{ color: COLORS.amber }}>Life</span>
    </>
  );
}
export function BarLifeDisc({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <circle cx="14" cy="14" r="13" fill={NAVY} stroke={COLORS.amber} strokeWidth="1.600" />
      <path d="M7 12h14v9H7zM6 12l2-4h12l2 4M12 21v-5h4v5" fill="none" stroke={COLORS.amber} strokeWidth="1.600" strokeLinejoin="round" />
    </svg>
  );
}

export function BarLifeScreen({ onBack, firstName }) {
  const [bar, setBar] = useState(() => load() || newBar(Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState("bar");
  const [selected, setSelected] = useState(null);
  const [gain, setGain] = useState(null); // { n, key } : le montant qui vient d'être encaissé
  const gainTimer = useRef(null);

  useEffect(() => save(bar), [bar]);
  // La caisse avance chaque seconde à l'écran ; au retour dans l'app, elle rattrape le temps passé.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      clearTimeout(gainTimer.current);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const pending = pendingAt(bar, now);
  const full = isFull(bar, now);
  const doCollect = () => {
    const t = Date.now();
    const next = collect(bar, t);
    if (next === bar) return;
    setGain({ n: next.cash - bar.cash, key: t });
    clearTimeout(gainTimer.current);
    gainTimer.current = setTimeout(() => setGain(null), 1100);
    setBar(next);
    setNow(t);
  };
  const doBuy = () => {
    const t = Date.now();
    setBar(buy(bar, selected, t));
    setNow(t);
  };

  const obj = selected && OBJECT[selected];
  const lvl = obj ? levelOf(bar, obj.id) : 0;
  const price = obj ? priceOf(bar, obj.id) : null;
  const ok = obj ? canBuy(bar, obj.id) : false;
  const small = { fontSize: "13px", color: COLORS.inkSoft };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", margin: "0 0 12px" }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0 }}><BarLifeName /></h1>
          <div style={{ ...small, marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{firstName ? `Chez ${firstName}, niveau ${barLevel(bar)}` : `Niveau ${barLevel(bar)}`}</div>
        </div>
        <div style={{ position: "relative", textAlign: "right", flexShrink: 0 }}>
          <div data-bar-cash={Math.floor(bar.cash)} style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "24px", lineHeight: 1.1, color: YELLOW }}>{fmt(bar.cash)}</div>
          <div style={small}>{fmt(ratePerHour(bar))} par heure</div>
          {gain && <div key={gain.key} aria-hidden="true" style={{ position: "absolute", right: 0, top: "-4px", fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "20px", color: COLORS.amber, animation: "barGain 1.1s ease-out both", pointerEvents: "none" }}>+ {fmt(gain.n)}</div>}
        </div>
      </div>
      <PillTabs tabs={[{ key: "plan", label: "Plan" }, { key: "bar", label: "Bar" }]} active={view} onChange={(v) => { setView(v); setSelected(null); }} marginBottom="0" />
      <div style={{ margin: "0 -20px" }}>
        {view === "plan" ? (
          <BarPlanScene bar={bar} onOpenBar={() => setView("bar")} />
        ) : (
          <BarRoomScene bar={bar} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} names={(id) => OBJECT[id].name} available={(id) => isAvailable(bar, id)} />
        )}
      </div>

      <div style={{ minHeight: "122px", paddingTop: "14px" }}>
        {obj ? (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "16px" }}>{obj.name}</div>
                <div style={{ ...small, marginTop: "2px" }}>{lvl === 0 ? `Rapporte ${obj.base} par heure` : price === null ? `Rapporte ${obj.base * lvl} par heure` : `Rapporte ${obj.base * lvl} par heure, puis ${obj.base * (lvl + 1)}`}</div>
              </div>
              <div role="img" aria-label={`Niveau ${lvl} sur ${MAX_LEVEL}`} style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
                {Array.from({ length: MAX_LEVEL }, (_, i) => <span key={i} style={{ width: "10px", height: "10px", borderRadius: "50%", background: i < lvl ? COLORS.amber : COLORS.paperAlt }} />)}
              </div>
            </div>
            {price === null ? (
              <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14.5px", color: COLORS.amber, padding: "13px 0" }}>Niveau maximum</div>
            ) : (
              <button type="button" data-bar-buy={price} disabled={!ok} onClick={doBuy} style={{ width: "100%", padding: "14px", borderRadius: "10px", border: "none", background: ok ? YELLOW : COLORS.paperAlt, color: ok ? COLORS.paper : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15.5px", cursor: ok ? "pointer" : "default" }}>
                {ok ? `${lvl === 0 ? "Installer" : "Améliorer"} pour ${fmt(price)}` : `Il manque ${fmt(Math.ceil(price - bar.cash))}`}
              </button>
            )}
          </>
        ) : (
          <>
            <div style={{ ...small, textAlign: "center", marginBottom: "10px", color: full ? COLORS.pinkFluo : COLORS.inkSoft, fontWeight: full ? 700 : 400 }}>
              {full ? "La caisse est pleine !" : isComplete(bar) ? "Ton bar est au maximum !" : view === "bar" ? "Touche un objet pour l'améliorer" : "Touche le Bar pour y entrer"}
            </div>
            <PrimaryButton onClick={doCollect} disabled={pending < 1} style={{ width: "100%" }}><span data-bar-pending={pending}>{pending < 1 ? "La caisse se remplit" : `Encaisser ${fmt(pending)}`}</span></PrimaryButton>
          </>
        )}
      </div>
      <style>{`
        @keyframes barGain { 0% { opacity: 0; transform: translateY(8px); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px); } }
        @media (prefers-reduced-motion: reduce) { @keyframes barGain { 0%, 90% { opacity: 1; } 100% { opacity: 0; } } }
      `}</style>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
