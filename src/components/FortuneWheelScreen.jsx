// ============================================================
// The Fortune Wheel (BibaPlay) : une roue à tranches, du style « Roue de la fortune ». Les roulettes (un thème, de 2 à 24 tranches avec leur texte) sont créées dans la
// plateforme de gestion (Fonctionnalités → BibaPlay → Roulettes, table `play_wheels`) ; ici la personne choisit une roulette dans la liste, puis touche la roue pour la lancer.
// La tranche gagnante est tirée au hasard avant l'animation (voir fortuneWheel.js), la roue tourne 6 secondes et s'arrête sous le pointeur ; le texte gagnant s'écrit sous la roue.
// Retour : depuis la roue on revient à la liste des roulettes, depuis la liste à la liste des jeux.
// Choix des tranches : une icône (une main qui touche, rangée du bas) permet de retirer des tranches de la roue (par exemple une tranche déjà sortie). Icône activée : la roue est entière, on touche une tranche pour la griser (on la retouche pour la reprendre) et la roue ne tourne pas ;
// icône désactivée : les tranches grisées ont disparu de la roue, qui ne tourne plus que sur les autres (il en reste 2 au moins). Rien n'est enregistré : en quittant la roulette, toutes les tranches reviennent.
// Une petite main qui « touche » la roue (TapHint) montre, en entrant dans le choix, qu'on peut toucher les tranches ; elle disparaît dès qu'on en touche une.
// La liste des roulettes est divisée en onglets-pastilles (décidé par Mehdi le 2026-01-01) : « Mes roulettes » (les roulettes personnelles de la personne, voir MyWheels.jsx) en premier et ouvert en arrivant,
// puis un onglet par thème réglé dans la Gestion (dans l'ordre de la Gestion, seulement ceux qui ont au moins une roulette active), puis « Autres » (les roulettes sans thème) tant qu'il y en a.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon, HAND_POINTER_PATH } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { usePlayGameName } from "../data/playGames.js";
import { usePlayWheels, useMyPlayWheels, deleteMyPlayWheel, reorderMyPlayWheels, loadMyPlayWheels, moveMyWheel } from "../data/playWheels.js";
import { clearHistory } from "../playHistory.js";
import { CategoryChips } from "./CheckListParts.jsx";
import { MyWheelCards, MyWheelEditor } from "./MyWheels.jsx";
import { fortunePlan, spinTickTimes, sliceAt, FORTUNE_EASING, FORTUNE_MIN_SLICES, slicePath, sliceTone, labelLayout, labelPlacement, HUB_R } from "../fortuneWheel.js";
import { playSpin, stopSpin, getFortuneSound, setFortuneSound } from "../fortuneSound.js";
import { useResultHistory, HistoryToggle, HistorySheet } from "./ResultHistory.jsx";

const NAVY = "#0D1B2A";
const NAVY_LIGHT = "#16304A";
const OFF_TONE = "#3A4048"; // une tranche grisée (retirée de la roue)
const OFF_TEXT = "#8A919C";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Le point à l'angle `deg` (0 = en haut, sens des aiguilles d'une montre) et à la distance `r` du centre, sur le carré de 200.
const pt = (deg, r) => `${(100 + r * Math.sin((deg * Math.PI) / 180)).toFixed(3)} ${(100 - r * Math.cos((deg * Math.PI) / 180)).toFixed(3)}`;

// Le texte d'une tranche, posé dans le sens du rayon (voir labelLayout et labelPlacement dans fortuneWheel.js).
function SliceLabel({ text, k, n, bright, dim = false, textScale }) {
  const { lines, fontSize } = labelLayout(text, n, textScale);
  const p = labelPlacement(k, n);
  const lh = 1.15;
  return (
    <text
      data-slice-label={k}
      transform={`rotate(${p.rotate.toFixed(3)} 100 100)`}
      fill={dim ? OFF_TEXT : bright ? COLORS.amber : COLORS.ink}
      fontFamily="'Work Sans', sans-serif"
      fontWeight="700"
      fontSize={fontSize}
      textAnchor={p.anchor}
      style={{ userSelect: "none" }}
    >
      {lines.map((line, i) => (
        <tspan key={i} x={p.x} y="100" dy={`${(-(lines.length - 1) / 2 + i) * lh + 0.35}em`}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

// La roue entière : les tranches, leurs traits, leurs textes, l'anneau et le disque du centre. `winner` : la tranche gagnante (elle s'éclaire), ou null.
// `textScale` : la taille du texte réglée pour la roulette dans la Gestion (en pourcentage, 100 par défaut). `off` : les tranches grisées (un Set d'indices), ou null.
export function FortuneWheelFace({ slices, winner = null, textScale = 100, off = null }) {
  const n = slices.length;
  const s = 360 / n;
  const isOff = (k) => !!off && off.has(k);
  return (
    <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      {slices.map((_, k) => (
        <path key={k} d={slicePath(k, n)} fill={isOff(k) ? OFF_TONE : sliceTone(k, n)} data-slice={k} data-off={isOff(k) ? "1" : undefined} />
      ))}
      {winner !== null && <path d={slicePath(winner, n)} fill={COLORS.amber} fillOpacity="0.28" data-winner-slice={winner} style={{ animation: "fortuneWinIn .35s ease-out both" }} />}
      {slices.map((_, k) => (
        <path key={`l${k}`} d={`M 100 100 L ${pt(k * s, 98)}`} stroke={COLORS.amber} strokeOpacity="0.55" strokeWidth="0.8" strokeLinecap="round" />
      ))}
      {slices.map((text, k) => (
        <SliceLabel key={`t${k}`} text={text} k={k} n={n} bright={winner === k} dim={isOff(k)} textScale={textScale} />
      ))}
      <circle cx="100" cy="100" r="98" fill="none" stroke={COLORS.amber} strokeWidth="4" />
      <circle cx="100" cy="100" r={HUB_R} fill={NAVY} stroke={COLORS.amber} strokeWidth="2.5" />
    </svg>
  );
}

// La roue à plat en petit (liste de BibaPlay, titre des écrans) : l'anneau, six séparations et le disque du centre.
export function FortuneWheelDisc({ size = 24 }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
        <circle cx="100" cy="100" r="95" fill="none" stroke={COLORS.amber} strokeWidth="9" />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <path key={k} d={`M 100 100 L ${pt(k * 60 + 30, 95)}`} stroke={COLORS.amber} strokeOpacity="0.7" strokeWidth="7" strokeLinecap="round" />
        ))}
        <circle cx="100" cy="100" r="24" fill={NAVY} stroke={COLORS.amber} strokeWidth="9" />
      </svg>
    </span>
  );
}

function TitleRow({ title }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <FortuneWheelDisc size={28} />
      </span>
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{title}</h1>
    </div>
  );
}

// La petite main qui montre qu'on peut toucher les tranches : une main qui appuie, avec un rond vert qui s'élargit sous le bout du doigt.
// Elle est posée sur la roue (en bas, le bout du doigt sur une tranche, le reste de la main hors des textes) et ne capte aucun toucher. Le dessin est tracé deux fois : un trait sombre épais dessous, un trait clair dessus, pour rester lisible sur toutes les tranches.
const HAND_PATH = HAND_POINTER_PATH; // le même dessin que l'icône du bouton (NavIcon « hand-pointer »)
const HAND_SIZE = 44; // en pixels
const HAND_TIP = [11.1 / 24, 3.2 / 24]; // le bout du doigt, dans le dessin (part de la largeur et de la hauteur)
function TapHint() {
  return (
    <div data-tap-hint aria-hidden="true" style={{ position: "absolute", left: "58%", top: "89%", width: 0, height: 0, pointerEvents: "none", zIndex: 2 }}>
      <span data-tap-ring style={{ position: "absolute", left: "-24px", top: "-24px", width: "48px", height: "48px", borderRadius: "50%", border: `3px solid ${COLORS.amber}`, boxSizing: "border-box", animation: "fortuneTapRing 1.8s ease-out infinite" }} />
      <svg
        data-tap-hand
        viewBox="0 0 24 24"
        width={HAND_SIZE}
        height={HAND_SIZE}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ position: "absolute", left: `${-HAND_TIP[0] * HAND_SIZE}px`, top: `${-HAND_TIP[1] * HAND_SIZE}px`, transformOrigin: `${HAND_TIP[0] * 100}% ${HAND_TIP[1] * 100}%`, animation: "fortuneTapHand 1.8s ease-in-out infinite", overflow: "visible" }}
      >
        <path d={HAND_PATH} stroke={NAVY} strokeWidth="5" />
        <path d={HAND_PATH} stroke={COLORS.ink} strokeWidth="2" />
      </svg>
    </div>
  );
}

// Une roulette choisie : la roue, qu'on touche pour la lancer, et le résultat dessous.
function WheelPlay({ wheel }) {
  const [off, setOff] = useState(() => new Set()); // les tranches retirées (leurs rangs dans wheel.slices) ; rien n'est gardé en quittant la roulette
  const [editing, setEditing] = useState(false); // le choix des tranches est actif : la roue est entière, on touche les tranches à griser
  const [hintDone, setHintDone] = useState(false); // la petite main n'est montrée que jusqu'au premier toucher d'une tranche (ou jusqu'à la sortie du choix), une fois par ouverture de la roulette
  const kept = wheel.slices.filter((_, i) => !off.has(i)); // les tranches qui tournent
  const shown = editing ? wheel.slices : kept; // ce que la roue dessine
  const n = shown.length;
  const canChoose = wheel.slices.length > FORTUNE_MIN_SLICES; // avec 2 tranches on n'en retire aucune
  const rotRef = useRef(0); // angle actuel de la roue, en degrés ; il grandit à chaque lancer
  const spinRef = useRef(null);
  const timerRef = useRef(null);
  const busyRef = useRef(false);
  const [phase, setPhase] = useState("idle"); // idle | spinning | landed
  const [winner, setWinner] = useState(null);
  const [resultText, setResultText] = useState(""); // le dernier résultat, écrit sous la roue jusqu'au lancer suivant
  const [stopAt, setStopAt] = useState(null);
  const [sound, setSoundState] = useState(getFortuneSound); // le bruit de la roue : activé ou coupé, gardé sur l'appareil
  const hist = useResultHistory("fortune:" + wheel.id, "cette roulette"); // les derniers résultats de cette roulette, gardés sur l'appareil

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      stopSpin(); // on quitte la roue : plus aucun tic
    },
    []
  );

  const toggleSound = () => {
    const on = !sound;
    setFortuneSound(on);
    setSoundState(on);
    if (!on) stopSpin(); // couper le son en plein lancer fait taire les tics restants
  };

  const land = (target, index, text) => {
    busyRef.current = false;
    setStopAt(target);
    setWinner(index);
    setResultText(text);
    setPhase("landed");
    hist.add(text); // le résultat entre dans l'historique de la roulette
  };

  const spin = () => {
    if (busyRef.current || hist.open || editing) return;
    busyRef.current = true;
    const from = rotRef.current;
    const plan = fortunePlan(from, kept.length);
    const text = kept[plan.index]; // le résultat est lu dans les tranches gardées, avant l'animation
    rotRef.current = plan.to;
    setWinner(null);
    setResultText("");
    setPhase("spinning");
    const el = spinRef.current;
    if (reducedMotion() || !el) {
      if (el) {
        el.style.transition = "none";
        el.style.transform = `rotate(${plan.to}deg)`;
      }
      timerRef.current = setTimeout(() => land(plan.target, plan.index, text), 250);
      return;
    }
    el.style.transition = `transform ${plan.duration}ms cubic-bezier(${FORTUNE_EASING.join(", ")})`;
    el.style.transform = `rotate(${plan.to}deg)`;
    if (sound) playSpin(spinTickTimes(from, plan.to, kept.length, plan.duration)); // un tic à chaque trait qui passe sous le pointeur, sur la même courbe que l'animation
    timerRef.current = setTimeout(() => land(plan.target, plan.index, text), plan.duration + 30);
  };

  // La roue change de tranches (on entre dans le choix ou on en sort) : elle revient à sa position de départ, sans animation, et la tranche gagnante n'est plus éclairée.
  const resetWheel = () => {
    rotRef.current = 0;
    const el = spinRef.current;
    if (el) {
      el.style.transition = "none";
      el.style.transform = "rotate(0deg)";
    }
    setWinner(null);
    setStopAt(null);
    setPhase("idle");
  };

  const toggleEditing = () => {
    if (busyRef.current) return;
    if (hist.open) hist.toggle(); // la feuille de l'historique recouvrirait la roue
    resetWheel();
    if (editing) setHintDone(true);
    setEditing(!editing);
  };

  // On touche la roue pendant le choix : la tranche touchée se grise, ou revient si elle l'était. Il en reste 2 au moins.
  const pickSlice = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dist = (Math.hypot(dx, dy) / (r.width / 2)) * 100; // la distance au centre, sur le carré de 200 du dessin
    if (dist > 98 || dist < HUB_R) return;
    const a = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360; // l'angle touché, depuis le haut, dans le sens des aiguilles d'une montre
    const k = sliceAt(rotRef.current - a, wheel.slices.length);
    setHintDone(true);
    setOff((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else if (wheel.slices.length - prev.size > FORTUNE_MIN_SLICES) next.add(k);
      return next;
    });
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minHeight: "380px" }}>
      <div data-play-area style={{ position: "relative", flex: 1, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ flex: 1, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: "22px 0 10px" }}>
          <div
            role="button"
            tabIndex={0}
            onClick={editing ? pickSlice : spin}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                spin();
              }
            }}
            aria-label={editing ? "Toucher les tranches à retirer de la roue" : "Faire tourner la roue"}
            data-fortune-wheel
            data-phase={phase}
            data-slices={n}
            data-kept={kept.length}
            data-choosing={editing ? "1" : "0"}
            data-stop={stopAt === null ? "" : stopAt.toFixed(3)}
            data-winner={winner === null ? "" : winner}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "400px",
              aspectRatio: "1 / 1",
              borderRadius: "50%",
              background: `radial-gradient(circle at 50% 42%, ${NAVY_LIGHT} 0%, ${NAVY} 72%)`,
              cursor: phase === "spinning" ? "default" : "pointer",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
            }}
          >
            <div ref={spinRef} data-fortune-rotor style={{ position: "absolute", inset: 0, transform: "rotate(0deg)", willChange: "transform" }}>
              <FortuneWheelFace slices={shown} winner={editing ? null : winner} textScale={wheel.textScale} off={editing ? off : null} />
            </div>
            {/* Le pointeur, fixe, en haut : sa pointe entre dans la roue. */}
            <svg viewBox="0 0 200 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }} aria-hidden="true">
              <path d="M 100 17 L 90 -6 L 110 -6 Z" fill={COLORS.pinkFluo} stroke={COLORS.pinkFluo} strokeWidth="3" strokeLinejoin="round" data-fortune-pointer />
            </svg>
            {editing && !hintDone && <TapHint />}
          </div>
        </div>

        {/* Le résultat : la place est gardée pour que la roue ne bouge pas quand il apparaît. */}
        <div
          data-fortune-result
          aria-live="polite"
          style={{ minHeight: "84px", width: "100%", maxWidth: "400px", marginTop: "18px", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.2, color: COLORS.amber, overflowWrap: "anywhere" }}
        >
          {resultText}
        </div>

        {/* L'historique : une feuille qui recouvre la roue et le résultat (la rangée du bas reste visible, l'icône horloge la referme). */}
        {hist.open && <HistorySheet history={hist.history} onClear={hist.clear} />}
      </div>

      {/* La rangée du bas, à droite : le choix des tranches (la main ; activé : anneau doré), l'historique (horloge), puis le bouton du son, à la même place et de la même façon que sur l'écran des dés (activé : anneau doré ; coupé : barré). */}
      <div data-controls-row style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "12px", width: "100%", maxWidth: "400px", marginTop: "28px" }}>
        {canChoose && (
          <button
            type="button"
            data-slice-choose
            aria-label="Choisir les tranches"
            title="Choisir les tranches"
            aria-pressed={editing}
            disabled={phase === "spinning"}
            onClick={toggleEditing}
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              border: "none",
              padding: 0,
              background: NAVY,
              boxShadow: editing ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: phase === "spinning" ? "default" : "pointer",
              opacity: phase === "spinning" ? 0.45 : 1,
              flexShrink: 0,
            }}
          >
            <NavIcon name="hand-pointer" size={22} color={editing ? COLORS.amber : COLORS.inkSoft} />
          </button>
        )}
        <HistoryToggle open={hist.open} onClick={hist.toggle} />
        <button
          type="button"
          data-sound-toggle
          aria-label={sound ? "Son activé" : "Son coupé"}
          aria-pressed={sound}
          onClick={toggleSound}
          style={{
            position: "relative",
            width: "48px",
            height: "48px",
            borderRadius: "50%",
            border: "none",
            padding: 0,
            background: NAVY,
            boxShadow: sound ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <NavIcon name="speaker" size={22} color={sound ? COLORS.amber : COLORS.inkSoft} />
          {!sound && (
            <svg viewBox="0 0 24 24" width="22" height="22" style={{ position: "absolute", left: "13px", top: "13px" }} aria-hidden="true" data-sound-slash>
              <path d="M4 4.5L20 20" stroke={COLORS.inkSoft} strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

const MY_TAB = "mine";
const OTHERS_TAB = "others";

export function FortuneWheelScreen({ onBack }) {
  const gameTitle = usePlayGameName("fortune"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Fortune Wheel »
  const { wheels, themes } = usePlayWheels(0); // la liste relit la table à chacune de ses ouvertures
  const mine = useMyPlayWheels(); // mes roulettes personnelles
  const [selected, setSelected] = useState(null); // la roulette choisie (copie au moment du choix : une relecture n'y change rien pendant qu'on joue)
  const [tab, setTab] = useState(MY_TAB); // l'onglet ouvert : « Mes roulettes » en arrivant
  const [editor, setEditor] = useState(null); // l'éditeur d'une roulette personnelle : { wheel } (wheel vide = une neuve), ou null
  const [notice, setNotice] = useState(null); // un message sous la liste de mes roulettes (suppression ou tri impossible)
  const leaveRef = useRef(null); // « quitter l'éditeur » (avec la question s'il y a des changements), posé par l'éditeur
  const back = editor ? () => leaveRef.current && leaveRef.current() : selected ? () => setSelected(null) : onBack;

  // Les onglets : « Mes roulettes », les thèmes qui ont au moins une roulette, « Autres » (les roulettes dont le thème est vide ou inconnu).
  const themeIds = new Set(themes.map((t) => t.id));
  const others = wheels.filter((w) => !w.themeId || !themeIds.has(w.themeId));
  const chips = [
    { key: MY_TAB, label: "Mes roulettes" },
    ...themes.filter((t) => wheels.some((w) => w.themeId === t.id)).map((t) => ({ key: `theme:${t.id}`, label: t.name })),
    ...(others.length > 0 ? [{ key: OTHERS_TAB, label: "Autres" }] : []),
  ];
  const activeTab = chips.some((c) => c.key === tab) ? tab : MY_TAB; // un thème qui n'a plus de roulette (relecture) : retour à « Mes roulettes »
  const shown = activeTab === MY_TAB ? [] : activeTab === OTHERS_TAB ? others : wheels.filter((w) => `theme:${w.themeId}` === activeTab);
  const mineReady = mine.loaded || mine.settled;

  const removeMine = async (w) => {
    setNotice(null);
    const result = await deleteMyPlayWheel(w.id);
    if (result.error) {
      setNotice("La roulette n'a pas pu être supprimée.");
      return;
    }
    clearHistory(`fortune:${w.id}`); // ses résultats gardés sur le téléphone s'en vont avec elle
    mine.set((prev) => (prev || []).filter((x) => x.id !== w.id));
  };
  // Trier à la main : l'ordre affiché change tout de suite pendant le glissement ; au lâcher il est enregistré (s'il ne peut pas l'être, on relit l'ordre du serveur et on le dit).
  const moveMine = (fromId, toId) => mine.set((prev) => moveMyWheel(prev || [], fromId, toId));
  const orderMine = async (ids) => {
    setNotice(null);
    const result = await reorderMyPlayWheels(ids);
    if (result.error) {
      setNotice("L'ordre n'a pas pu être enregistré.");
      const fresh = await loadMyPlayWheels();
      if (fresh) mine.set(fresh);
    }
  };
  const saved = (wheel, isNew) => {
    mine.set((prev) => (isNew ? [...(prev || []), wheel] : (prev || []).map((x) => (x.id === wheel.id ? wheel : x))));
    setEditor(null);
    setTab(MY_TAB);
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={back} />
      <TitleRow title={editor ? (editor.wheel ? "Ma roulette" : "Nouvelle roulette") : selected ? selected.title : gameTitle} />

      {editor ? (
        <MyWheelEditor key={editor.wheel ? editor.wheel.id : "new"} wheel={editor.wheel} Face={FortuneWheelFace} leaveRef={leaveRef} onClose={() => setEditor(null)} onSaved={saved} />
      ) : selected ? (
        <WheelPlay key={selected.id} wheel={selected} />
      ) : (
        <div style={{ marginTop: "8px" }}>
          <CategoryChips
            chips={chips}
            active={activeTab}
            onChange={(key) => {
              setTab(key);
              setNotice(null);
            }}
          />
          <div style={{ marginTop: "6px" }}>
            {activeTab === MY_TAB
              ? mineReady && (
                  <>
                    <MyWheelCards wheels={mine.wheels} onPlay={setSelected} onEdit={(w) => setEditor({ wheel: w })} onDelete={removeMine} onCreate={() => setEditor({ wheel: null })} onMove={moveMine} onOrderDone={orderMine} />
                    {notice && (
                      <p role="alert" data-my-wheels-notice style={{ fontSize: "13px", color: COLORS.pinkFluo, textAlign: "center", margin: "14px 0 0" }}>
                        {notice}
                      </p>
                    )}
                  </>
                )
              : shown.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    data-wheel-card={w.id}
                    onClick={() => setSelected(w)}
                    style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px", marginBottom: "12px", cursor: "pointer", textAlign: "left" }}
                  >
                    <span aria-hidden="true" data-wheel-bar style={{ width: "4px", height: "18px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
                    <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>{w.title}</div>
                  </button>
                ))}
          </div>
        </div>
      )}
      <style>{`
        @keyframes fortuneWinIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fortuneTapHand { 0%, 100% { transform: translateY(0) scale(1); } 35% { transform: translateY(7px) scale(0.9); } 55% { transform: translateY(0) scale(1); } }
        @keyframes fortuneTapRing { 0%, 30% { transform: scale(0.3); opacity: 0; } 35% { transform: scale(0.3); opacity: 1; } 85%, 100% { transform: scale(1.3); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { [data-tap-hand] { animation: none !important; } [data-tap-ring] { display: none; } }
      `}</style>

      <PageFooterNav onBack={back} />
    </div>
  );
}
