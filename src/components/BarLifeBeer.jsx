// BarLife, ta propre bière : la recette, l'étiquette, le brassin, la cuve, la gamme, et son étagère dans les bars. Calcul : src/barBeer.js et src/barLife.js.
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { publicName } from "../barCity.js";
import { BATCHES, DRAWINGS, DRAWING_COLORS, LABEL_COLORS, PACKS, RANGE_BOOST, SHAPES, STYLE, STYLES, TAPS, batchPrice, beerPending, beerSales, brewing, canBrew, rangeBoost, selling, stylePrice, styleOf, timeLeft, BREW_HOURS } from "../barBeer.js";
import { NAME_MAX, beerBars, cleanName } from "../barLife.js";
import { thousands } from "../thousands.js";
import { PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { Help } from "./BarLifeRules.jsx";

const GREEN = COLORS.amber;
const NAVY = COLORS.paper;
const CREAM = "#FFF1D6";
const HOUR = 3600 * 1000;
const fmt = (n) => thousands(Math.floor(n));
const small = { fontSize: "13px", color: COLORS.inkSoft, lineHeight: 1.4 };
const number = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900, color: GREEN, whiteSpace: "nowrap" };
const list = (words) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} et ${words[words.length - 1]}`);
// « 2 jours et 3 h », « 14 h 20 », « 12 min ».
export function beerTime(ms) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(min / 60);
  if (h > 24) return `${Math.floor(h / 24)} jour${h >= 48 ? "s" : ""}${h % 24 ? ` et ${h % 24} h` : ""}`;
  return h ? `${h} h${min % 60 ? ` ${String(min % 60).padStart(2, "0")}` : ""}` : `${min} min`;
}

// ---- Les dessins ----
const ICON = {
  moon: (c) => <path d="M5-9A10 10 0 1 0 9 5 8.500 8.500 0 0 1 5-9z" fill={c} />,
  star: (c) => <path d="M0-10l3 6.500 7 .8-5.200 4.800 1.400 7L0 5.600-6.200 9.100l1.400-7L-10-2.700l7-.8z" fill={c} />,
  hop: (c, b) => <><path d="M0-10c5 2 7 6 6 10 1 4-2 8-6 10-4-2-7-6-6-10-1-4 1-8 6-10z" fill={c} /><path d="M-6-2c3 0 5 1 6 4 1-3 3-4 6-4M-6 4c3 0 5 1 6 4 1-3 3-4 6-4" fill="none" stroke={b} strokeWidth="1.600" /></>,
  crown: (c) => <path d="M-10 7V-6l5 5 5-8 5 8 5-5V7z" fill={c} />,
  mountain: (c) => <path d="M-11 8L-3-7l4 7 3-4 7 12z" fill={c} />,
  bolt: (c) => <path d="M3-11L-7 2h6l-2 9L7-3H1z" fill={c} />,
  anchor: (c) => <><path d="M0-5V9M-5-1H5M-8 3c0 9 16 9 16 0" fill="none" stroke={c} strokeWidth="2.600" strokeLinecap="round" /><circle cy="-7.500" r="2.600" fill="none" stroke={c} strokeWidth="2.400" /></>,
  cat: (c, b) => <><path d="M-8-9l5 4h6l5-4V2c0 10-16 10-16 0z" fill={c} /><circle cx="-3.500" r="1.400" fill={b} /><circle cx="3.500" r="1.400" fill={b} /></>,
};
const DRAWING_NAME = { moon: "Lune", star: "Étoile", hop: "Houblon", crown: "Couronne", mountain: "Montagne", bolt: "Éclair", anchor: "Ancre", cat: "Chat" };
const SHAPE_NAME = { shield: "Écusson", round: "Rond", oval: "Ovale", square: "Carré" };
const COLOR_NAME = { "#1F4E8C": "bleu", "#B3262E": "rouge", "#1E6B45": "vert", "#5B2F6E": "violet", "#C8642B": "orange", "#FFF1D6": "crème", "#10161F": "noir", "#F2C94C": "jaune", "#39FF66": "vert fluo", "#EF007C": "rose", "#5FB2E2": "bleu clair", "#FF8A3D": "orange" };
function Shape({ shape, ...rest }) {
  return shape === "round" ? <circle r="21" {...rest} /> : shape === "oval" ? <ellipse rx="21" ry="26" {...rest} /> : shape === "square" ? <rect x="-21" y="-22" width="42" height="44" rx="3" {...rest} /> : <path d="M-20-21H20V4C20 14 8 20 0 24-8 20-20 14-20 4z" {...rest} />;
}
// Une bouteille (60 × 170) ou une canette (64 × 122), avec son étiquette. `look` : { shape, icon, bg, fg, pack, id }.
function Pack({ look }) {
  const { shape, icon, bg, fg, pack, id } = look;
  const label = <><Shape shape={shape} fill={bg} stroke={fg} strokeWidth="1.800" />{ICON[icon](fg, bg)}</>;
  if (pack === "can") {
    return (
      <>
        <path d="M12 6h40l6 12v88l-6 10H12l-6-10V18z" fill={bg} />
        <path d="M12 6h40l6 12H6zM6 106h52l-6 10H12z" fill="#C9D2DE" />
        <rect x="12" y="2" width="40" height="5" rx="2.500" fill="#E6EBF1" />
        <path d="M13 26v72" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="3.500" strokeLinecap="round" />
        <path d="M6 24h52M6 100h52" stroke={fg} strokeWidth="2" />
        <g transform="translate(33 62) scale(1.05)">{label}</g>
      </>
    );
  }
  return (
    <>
      <rect x="21.500" y="2" width="17" height="9" rx="2.500" fill={fg} />
      <path d="M23 11h14v34c0 12 17 15 17 34v82q0 7-7 7H13q-7 0-7-7V79c0-19 17-22 17-34z" fill={id === "zero" ? "#3B7FA6" : id === "ipa" ? "#2F6B3A" : "#7A4A22"} />
      <path d="M12 84v70" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="3" strokeLinecap="round" />
      <path d="M23 24h14v11H23z" fill={bg} />
      <g transform="translate(30 116)">{label}</g>
    </>
  );
}
const BOX = { can: [64, 122], bottle: [60, 170] };
export const BeerPack = ({ look, height }) => (
  <svg height={height} width={(height * BOX[look.pack][0]) / BOX[look.pack][1]} viewBox={`0 0 ${BOX[look.pack].join(" ")}`} aria-hidden="true" style={{ display: "block", flexShrink: 0 }}><Pack look={look} /></svg>
);
const lookOf = (beer, s) => ({ shape: beer.shape, icon: beer.icon, ...s });
// Son étagère dans un bar, dans le dessin (SVG) : les styles en vente, posés sur une planche. `x`, `y` : le coin de la zone ; `plank` : false si la planche est déjà dessinée.
export function BeerShelf({ beer, now, x, y, width = 80, high = 46, plank = true, on, onSelect }) {
  const shown = beer ? beer.styles.filter((s) => selling(s, now)) : [];
  if (!shown.length) return null;
  const floor = y + high + 4;
  return (
    <g data-bar-zone="beer" role="button" tabIndex={0} aria-label={beer.name} aria-pressed={on} onClick={onSelect} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }} style={{ cursor: "pointer", outline: "none" }}>
      <rect x={x} y={y} width={width} height={high + 14} rx="10" fill={GREEN} fillOpacity={on ? 0.1 : 0} stroke={on ? GREEN : "none"} strokeWidth="2.500" />
      {plank && <rect x={x + 4} y={floor} width={width - 8} height="5" rx="1.500" fill="#D9A066" />}
      {shown.map((s, i) => {
        const h = s.pack === "can" ? high * 0.8 : high;
        const k = h / BOX[s.pack][1];
        return <g key={s.id} transform={`translate(${x + width / 2 + (i - (shown.length - 1) / 2) * (width * 0.27) - (BOX[s.pack][0] * k) / 2} ${floor - h}) scale(${k})`}><Pack look={lookOf(beer, s)} /></g>;
      })}
    </g>
  );
}
// Ce que dit la bulle de l'étagère : les lignes sous le nom.
export const beerLines = (beer, now, group) => {
  const on = beer.styles.filter((s) => selling(s, now));
  return [`La bière de ${group}`, on.length > 1 ? list(on.map((s) => STYLE[s.id].name)) : on[0] && `${STYLE[on[0].id].name}, encore ${beerTime(timeLeft(selling(on[0], now), now))}`];
};
export const stylesText = (beer, now) => list(beer.styles.filter((s) => selling(s, now)).map((s) => STYLE[s.id].name));

const Mug = ({ color }) => (
  <svg width="28" height="32" viewBox="0 0 30 34" aria-hidden="true" style={{ flexShrink: 0 }}>
    <path d="M20 14h4q4 0 4 4v5q0 4-4 4h-4" fill="none" stroke={color} strokeWidth="3" />
    <rect x="3" y="9" width="17" height="23" rx="3" fill={color} />
    <rect x="1" y="3" width="21" height="9" rx="4.500" fill={CREAM} />
  </svg>
);
function Tank({ color }) {
  return (
    <svg width="200" height="217" viewBox="0 0 230 250" aria-hidden="true" style={{ display: "block", margin: "0 auto" }}>
      <ellipse cx="115" cy="238" rx="92" ry="9" fill="#050C14" />
      <path d="M62 190l-10 46M168 190l10 46M115 200v36" stroke="#8C5A2B" strokeWidth="9" strokeLinecap="round" />
      <rect x="42" y="46" width="146" height="150" rx="34" fill="#C9793A" />
      <path d="M42 82q0-36 34-36h78q34 0 34 36z" fill="#E09A55" />
      <rect x="100" y="22" width="30" height="26" rx="5" fill="#C9793A" />
      <path d="M130 34h34q12 0 12 12v6" fill="none" stroke="#C9793A" strokeWidth="9" />
      <path d="M58 92v72" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" />
      <circle cx="115" cy="122" r="43" fill={NAVY} stroke="#F0C08A" strokeWidth="6" />
      <clipPath id="beer-tank"><circle cx="115" cy="122" r="39" /></clipPath>
      <g clipPath="url(#beer-tank)">
        <rect x="70" y="106" width="90" height="62" fill={color} />
        <path d="M70 108q11-11 22 0t22 0 22 0 24 0v-8H70z" fill={CREAM} />
        <g fill="#FFFFFF">{[[98, 4, 0], [120, 3, 0.9], [132, 5, 1.7], [108, 3, 2.3]].map(([x, r, d]) => <circle key={x} className="beer-bubble" cx={x} cy="158" r={r} style={{ animationDelay: `${d}s` }} />)}</g>
      </g>
      <style>{`.beer-bubble { opacity: 0.5; animation: beerBubble 3s linear infinite; } @keyframes beerBubble { from { transform: translateY(0); } to { transform: translateY(-46px); } } @media (prefers-reduced-motion: reduce) { .beer-bubble { animation: none; } }`}</style>
    </svg>
  );
}

// ---- Les écrans ----
const Title = ({ children, side, top = 18 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: "9px", fontWeight: 700, fontSize: "15.5px", margin: `${top}px 0 10px` }}>
    <svg width="9" height="12" viewBox="0 0 9 12" aria-hidden="true"><path d="M0 0l9 6-9 6z" fill={GREEN} /></svg>
    {children}{side}
  </div>
);
const tile = (on) => ({ boxSizing: "border-box", border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, background: on ? COLORS.surface : "none", borderRadius: "12px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", cursor: "pointer" });
const Back = ({ title, onClick }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
    <span style={{ fontWeight: 700, fontSize: "17px" }}>{title}</span>
    <button type="button" aria-label="Fermer" onClick={onClick} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
  </div>
);
const Pay = ({ label, price, cash, onClick, ...rest }) => (
  <>
    <PrimaryButton disabled={cash < price} onClick={onClick} style={{ width: "100%" }}><span {...rest}>{label} <Fizz n={price} /></span></PrimaryButton>
    {cash < price && <div style={{ ...small, textAlign: "center", marginTop: "8px" }}>Il te manque {fmt(Math.ceil(price - cash))} Fizz</div>}
  </>
);

// 1. La recette : le nom (la première fois seulement) et le style.
function Recipe({ beer, name, setName, pick, setPick, onNext, onClose }) {
  const ok = !!pick && (!!beer || cleanName(name).length > 0);
  return (
    <div data-beer="recipe">
      {beer && <Back title="Un nouveau style" onClick={onClose} />}
      {!beer && (
        <>
          <Title top={0} side={<Help about="Ta propre bière" />}>Le nom de ta bière</Title>
          <input data-beer-name aria-label="Le nom de ta bière" value={name} placeholder={`${NAME_MAX} caractères max.`} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => setName(e.target.value)} style={{ width: "230px", maxWidth: "100%", boxSizing: "border-box", padding: "12px", fontSize: "16px", fontFamily: "'Work Sans', sans-serif", fontWeight: 600, color: COLORS.ink, background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px" }} />
          <div style={{ ...small, marginTop: "6px" }}>Il ne changera plus.</div>
          <Title>Son style</Title>
        </>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "9px", marginBottom: "18px" }}>
        {STYLES.filter((s) => !styleOf(beer, s.id)).map((s) => (
          <button key={s.id} type="button" data-beer-style={s.id} aria-pressed={pick === s.id} onClick={() => setPick(s.id)} style={{ ...tile(pick === s.id), display: "flex", alignItems: "center", gap: "10px", padding: "10px", textAlign: "left", minWidth: 0 }}>
            <Mug color={s.color} />
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: "15px" }}>{s.name}</span>
              <span style={{ ...small, display: "block", fontSize: "12.5px" }}>{s.people.map((p) => <span key={p} style={{ display: "block" }}>{publicName(p)}</span>)}</span>
            </span>
          </button>
        ))}
      </div>
      <PrimaryButton disabled={!ok} onClick={onNext} style={{ width: "100%" }}><span data-beer-next>Dessiner l'étiquette</span></PrimaryButton>
    </div>
  );
}
// `not` : la couleur déjà prise par l'autre, sinon le dessin ne se verrait plus.
const Swatches = ({ colors, value, onPick, what, not }) => (
  <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 5px", maxWidth: "340px" }}>
    {colors.map((c) => <button key={c} type="button" disabled={c === not} aria-label={`${what} ${COLOR_NAME[c]}`} aria-pressed={value === c} onClick={() => onPick(c)} style={{ width: "30px", height: "30px", padding: 0, borderRadius: "50%", background: c, border: `1px solid ${COLORS.paperAlt}`, boxShadow: value === c ? `0 0 0 3px ${NAVY}, 0 0 0 5.5px ${GREEN}` : "none", opacity: c === not ? 0.25 : 1, cursor: c === not ? "default" : "pointer" }} />)}
  </div>
);
// 2. L'étiquette. `fixed` : on la redessine, la canette ou la bouteille ne change plus.
function LabelEditor({ look, setLook, fixed, title, onClose, children }) {
  const set = (patch) => setLook({ ...look, ...patch });
  const grid = { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "9px" };
  const box = (on) => ({ ...tile(on), height: "52px", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" });
  return (
    <div data-beer="label">
      <Back title={title} onClick={onClose} />
      <div style={{ display: "flex", alignItems: "center", gap: "18px", justifyContent: fixed ? "center" : "flex-start" }}>
        <div style={{ width: "104px", flexShrink: 0, display: "flex", justifyContent: "center" }}><BeerPack look={look} height={look.pack === "can" ? 190 : 216} /></div>
        {!fixed && (
          <div style={{ flex: 1, minWidth: 0, display: "grid", gap: "9px" }}>
            {Object.entries(PACKS).map(([id, p]) => (
              <button key={id} type="button" data-beer-pack={id} aria-pressed={look.pack === id} onClick={() => set({ pack: id })} style={{ ...tile(look.pack === id), display: "flex", alignItems: "center", gap: "10px", padding: "9px 10px", textAlign: "left" }}>
                <span style={{ width: "28px", display: "flex", justifyContent: "center", flexShrink: 0 }}><BeerPack look={{ ...look, pack: id }} height={id === "can" ? 48 : 56} /></span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: "15px" }}>{p.name}</span>
                  <span style={{ ...small, display: "block", fontSize: "12.5px" }}>{p.people.map((x, i) => <span key={x}>{i > 0 && ", "}<span style={{ whiteSpace: "nowrap" }}>{publicName(x)}</span></span>)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <Title>Forme</Title>
      <div style={grid}>{SHAPES.map((s) => <button key={s} type="button" aria-label={SHAPE_NAME[s]} aria-pressed={look.shape === s} onClick={() => set({ shape: s })} style={box(look.shape === s)}><svg width="34" height="36" viewBox="-26 -28 52 56" aria-hidden="true"><Shape shape={s} fill={COLORS.ink} /></svg></button>)}</div>
      <Title>Fond</Title>
      <Swatches what="Fond" colors={LABEL_COLORS} not={look.fg} value={look.bg} onPick={(bg) => set({ bg })} />
      <Title>Dessin</Title>
      <Swatches what="Dessin" colors={DRAWING_COLORS} not={look.bg} value={look.fg} onPick={(fg) => set({ fg })} />
      <div style={{ ...grid, margin: "13px 0 18px" }}>{DRAWINGS.map((d) => <button key={d} type="button" aria-label={DRAWING_NAME[d]} aria-pressed={look.icon === d} onClick={() => set({ icon: d })} style={box(look.icon === d)}><svg width="28" height="28" viewBox="-13 -13 26 26" aria-hidden="true">{ICON[d](COLORS.ink, NAVY)}</svg></button>)}</div>
      {children}
    </div>
  );
}
// 3. Le brassin : sa durée, ce que chaque bar en vendra, son prix.
function Brew({ bar, s, now, barName, onBrew, onClose }) {
  const { beer } = bar.city;
  const [days, setDays] = useState(3);
  const bars = beerBars(bar);
  const sales = beerSales(beer, s.id, s.pack, bars);
  const price = batchPrice(bars, days);
  const total = sales.reduce((n, b) => n + b.rate, 0) * 24 * days;
  const wait = selling(s, now) ? Math.max(timeLeft(selling(s, now), now), BREW_HOURS * HOUR) : BREW_HOURS * HOUR;
  const row = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "10px 0", borderBottom: `1px solid ${COLORS.paperAlt}`, fontSize: "15px" };
  return (
    <div data-beer="brew">
      <Back title="Un brassin" onClick={onClose} />
      <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "14px" }}>
        <BeerPack look={lookOf(beer, s)} height={76} />
        <div><div style={{ fontWeight: 700, fontSize: "17px" }}>{beer.name}</div><div style={small}>{STYLE[s.id].name}, en {PACKS[s.pack].name.toLowerCase()}</div></div>
      </div>
      <div style={{ display: "flex", gap: "3px", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "3px", marginBottom: "6px" }}>
        {Object.keys(BATCHES).map(Number).map((d) => (
          <button key={d} type="button" data-beer-days={d} aria-pressed={days === d} onClick={() => setDays(d)} style={{ flex: 1, border: "none", borderRadius: "9px", padding: "9px 2px", background: days === d ? GREEN : "none", color: days === d ? NAVY : COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14.5px", cursor: "pointer" }}>
            {d} jour{d > 1 ? "s" : ""}
            <span style={{ display: "block", fontSize: "13px", marginTop: "3px" }}><Fizz n={batchPrice(bars, d)} size={13} /></span>
          </button>
        ))}
      </div>
      {sales.map((b) => (
        <div key={b.id} data-beer-bar={b.rate} style={row}>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{barName(b.id)}</span>
            {b.pct > 0 && <span style={{ ...small, display: "block", color: GREEN }}>{b.people.length ? b.people.map(publicName).join(", ") : PACKS[s.pack].name}, + {b.pct} %</span>}
          </span>
          <span style={{ ...number, fontSize: "16px" }}><Fizz n={b.rate} unit=" / h" /></span>
        </div>
      ))}
      <div style={row}><b>Ventes prévues</b><span data-beer-total={total} style={{ ...number, fontSize: "19px" }}><Fizz n={total} size={17} /></span></div>
      <div style={{ ...row, borderBottom: "none", marginBottom: "6px" }}><b>Bénéfice</b><span data-beer-profit={total - price} style={{ ...number, fontSize: "19px", color: total < price ? "#FF7FB6" : GREEN }}><Fizz n={Math.abs(total - price)} size={17} sign={total < price ? "−" : "+"} /></span></div>
      <Pay data-beer-brew={price} label="Brasser pour" price={price} cash={bar.cash} onClick={() => onBrew(days)} />
      <div style={{ ...small, textAlign: "center", marginTop: "8px" }}>En vente dans {beerTime(wait)}</div>
    </div>
  );
}

// L'onglet « Bière » de la Ville.
export function BeerTab({ bar, now, barName, onAdd, onRedraw, onBrew, onCollect }) {
  const { beer } = bar.city;
  const [step, setStep] = useState(beer ? null : "recipe"); // null, "recipe", "label", { brew: id }, { draw: id }
  const [name, setName] = useState("");
  const [pick, setPick] = useState(null);
  const fresh = () => ({ shape: beer ? beer.shape : SHAPES[0], icon: beer ? beer.icon : DRAWINGS[0], bg: LABEL_COLORS[beer ? beer.styles.length % LABEL_COLORS.length : 0], fg: beer ? beer.styles[0].fg : DRAWING_COLORS[0], pack: "can" });
  const [look, setLook] = useState(fresh);
  const top = useRef(null);
  const key = step && (typeof step === "string" ? step : Object.entries(step).join());
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (top.current) top.current.scrollIntoView({ block: "start" });
  }, [key]);
  const body = () => {
    if (step === "recipe") return <Recipe beer={beer} name={name} setName={setName} pick={pick} setPick={setPick} onNext={() => setStep("label")} onClose={() => setStep(null)} />;
    if (step === "label") {
      return (
        <LabelEditor look={{ ...look, id: pick }} setLook={setLook} title={beer ? STYLE[pick].name : cleanName(name)} onClose={() => setStep("recipe")}>
          <Pay data-beer-create={stylePrice(beer)} label={beer ? "Ajouter ce style pour" : "Créer ma bière pour"} price={stylePrice(beer)} cash={bar.cash} onClick={() => { if (onAdd({ id: pick, pack: look.pack, bg: look.bg, fg: look.fg }, { name, shape: look.shape, icon: look.icon })) setStep({ brew: pick }); }} />
        </LabelEditor>
      );
    }
    const s = step && styleOf(beer, step.brew || step.draw);
    if (s && step.brew) return <Brew bar={bar} s={s} now={now} barName={barName} onClose={() => setStep(null)} onBrew={(days) => onBrew(s.id, days) && setStep(null)} />;
    if (s) {
      return (
        <LabelEditor fixed look={look} setLook={setLook} title={STYLE[s.id].name} onClose={() => setStep(null)}>
          <PrimaryButton onClick={() => { onRedraw(s.id, look); setStep(null); }} style={{ width: "100%" }}><span data-beer-save>Valider</span></PrimaryButton>
          {beer.styles.length > 1 && <div style={{ ...small, textAlign: "center", marginTop: "8px" }}>La forme et le dessin changent pour toute la gamme</div>}
        </LabelEditor>
      );
    }
    return range();
  };
  const draw = (s) => { setLook(lookOf(beer, s)); setStep({ draw: s.id }); };
  const pencil = (s) => <button type="button" data-beer-draw={s.id} aria-label="Redessiner l'étiquette" title="Redessiner l'étiquette" onClick={() => draw(s)} style={{ background: "none", border: "none", padding: "8px", margin: "-8px 0", cursor: "pointer", display: "inline-flex" }}><NavIcon name="pencil" size={15} color={COLORS.inkSoft} /></button>;
  function range() {
    const pending = beerPending(beer, now);
    const only = beer.styles.length === 1 ? beer.styles[0] : null;
    const waiting = only && !selling(only, now) && brewing(only, now);
    const collect = <PrimaryButton onClick={onCollect} disabled={pending < 1} style={{ width: "100%", marginTop: "16px" }}><span data-beer-collect={pending}>{pending < 1 ? "La caisse se remplit" : <>Encaisser <Fizz n={pending} /></>}</span></PrimaryButton>;
    const anySale = beer.styles.some((s) => selling(s, now));
    if (waiting) {
      const left = timeLeft(waiting, now);
      const at = new Date(waiting.from);
      const today = at.toDateString() === new Date(now).toDateString();
      return (
        <div data-beer="tank" style={{ textAlign: "center" }}>
          <Tank color={STYLE[only.id].color} />
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", fontWeight: 700, fontSize: "19px", marginTop: "8px" }}>{beer.name}{pencil(only)}</div>
          <div style={small}>{only.made === 1 ? "Premier brassin" : `Brassin n° ${only.made}`}, {STYLE[only.id].name}</div>
          <div data-beer-left style={{ ...number, fontSize: "40px", lineHeight: 1.1, margin: "12px 0 10px" }}>{beerTime(left)}</div>
          <div style={{ height: "10px", borderRadius: "5px", background: COLORS.paperAlt, overflow: "hidden" }}><div style={{ width: `${Math.min(100, Math.max(2, 100 - (100 * left) / (BREW_HOURS * HOUR)))}%`, height: "100%", background: GREEN, borderRadius: "5px" }} /></div>
          <div style={{ ...small, marginTop: "10px" }}>En vente {today ? "aujourd'hui" : "demain"} à {at.getHours()} h {String(at.getMinutes()).padStart(2, "0")}</div>
          {pending > 0 && collect}
        </div>
      );
    }
    return (
      <div data-beer="range">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "6px" }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: "19px", display: "flex", alignItems: "center", gap: "8px" }}>{beer.name}<Help about="Ta propre bière" /></div>
            <div style={small}>{beer.styles.length} style{beer.styles.length > 1 ? "s" : ""} sur {STYLES.length}</div>
          </div>
          {rangeBoost(beer) > 0 && <div style={{ textAlign: "right", flexShrink: 0 }}><div style={{ ...number, fontSize: "22px", lineHeight: 1.1 }}>+ {Math.round(100 * rangeBoost(beer))} %</div><div style={small}>sur toute la gamme</div></div>}
        </div>
        {beer.styles.map((s) => {
          const on = selling(s, now);
          const next = brewing(s, now);
          const may = canBrew(beer, s, now);
          return (
            <div key={s.id} data-beer-row={s.id} style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
              <span style={{ width: "36px", display: "flex", justifyContent: "center", flexShrink: 0 }}><BeerPack look={lookOf(beer, s)} height={s.pack === "can" ? 64 : 74} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, display: "flex", alignItems: "center" }}>{STYLE[s.id].name}{pencil(s)}</div>
                <div style={small}>{on ? `En vente encore ${beerTime(timeLeft(on, now))}` : next ? `Prête dans ${beerTime(timeLeft(next, now))}` : may ? (s.made ? "Plus rien en stock" : "Pas encore brassée") : `Déjà ${TAPS} styles en route`}</div>
                {on && next && <div style={small}>Le suivant est prêt à prendre la relève</div>}
              </div>
              <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "8px" }}>
                {on && <span style={{ ...number, fontSize: "16px" }}><Fizz n={Object.values(on.by).reduce((n, r) => n + r, 0)} unit=" / h" /></span>}
                {may && <button type="button" data-beer-again={s.id} onClick={() => setStep({ brew: s.id })} style={{ background: on ? "none" : GREEN, color: on ? GREEN : NAVY, border: `2px solid ${GREEN}`, borderRadius: "9px", padding: "7px 12px", fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", cursor: "pointer" }}>{on ? "Suivant" : "Brasser"}</button>}
              </div>
            </div>
          );
        })}
        {beer.styles.length < STYLES.length && (
          <button type="button" data-beer-more={stylePrice(beer)} onClick={() => { setPick(null); setLook(fresh()); setStep("recipe"); }} style={{ display: "flex", alignItems: "center", gap: "14px", width: "100%", background: "none", border: "none", padding: "14px 0 0", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontSize: "15px", textAlign: "left", cursor: "pointer" }}>
            <span style={{ width: "36px", height: "50px", boxSizing: "border-box", border: `2px dashed ${COLORS.ink}`, borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", ...number, fontSize: "24px", flexShrink: 0 }}>+</span>
            <span style={{ flex: 1 }}><b>Un nouveau style</b><span style={{ ...small, display: "block" }}>+ {100 * RANGE_BOOST} % pour toute la gamme</span></span>
            <span style={{ ...number, fontSize: "16px" }}><Fizz n={stylePrice(beer)} /></span>
          </button>
        )}
        {(anySale || pending > 0) && collect}
      </div>
    );
  }
  return <div ref={top} style={{ paddingTop: "16px" }}>{body()}</div>;
}
