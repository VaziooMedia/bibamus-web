// BarLife, BibaCity : le plan de la ville, l'ouverture d'un bar à thème et l'intérieur d'un bar à places. Calcul : src/barCity.js et src/barLife.js.
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { thousands } from "../thousands.js";
import { fitText, textWidth } from "../textFit.js";
import { PrimaryButton } from "./ui.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { UpArrow } from "./BarLifeScenes.jsx";
import { OpenPayment } from "./BarLifeCompany.jsx";
import { Help } from "./BarLifeRules.jsx";
import { BubbleHead, SceneBubble } from "./SceneBubble.jsx";
import { NavIcon } from "./icons.jsx";
import { BeerPack, BeerShelf, beerLines } from "./BarLifeBeer.jsx";
import { beerRate, selling } from "../barBeer.js";
import { Crest } from "./ClubCrest.jsx";
import { FOOTBALL_CREDIT } from "../data/football.js";
import { Fizz } from "./FizzAmount.jsx";
import { CREW, CREW_IDS, POSTS, crewSales, hiredIn, roleName } from "../barCity.js";
import { CITY_MAX_LEVEL, CITY_OBJECT, DISTRICT, DISTRICTS, PLACES, PUBLICS, publicName, THEME, THEMES, barRate, barSales, barWorth, boosts, catalogue, cityLevel, daysOpen, daysToSell, fitOf, itemPrice, itemRefund, itemSales, openPrice, placed } from "../barCity.js";
import { startRate, wallsPrice, wallsWorth } from "../barCity.js";
import { BET, BOOST_HOURS, BOOST_PCT, LONGER_HOURS, RENOWN_PCT } from "../barDaily.js";
import { ANSWER_HOURS, GUARDS, GUARD_DAYS, SLOW_HOURS, SLOW_PCT, TROUBLE } from "../barTrouble.js";
import { HOME, PLAIN, READY, WIN_PCT, factorOf, isReady, liveMatch, matchGain, matchToCollect, nextMatch, prepPrice, scoreAt } from "../barMatch.js";
import { districtOpen, CLASSIC_RENT, canBuyWalls, wallsPriceOf, companyName, nextOpening, barCount, betOf, priceOfGuard, canHireCity, canSellBar, dailyCash, classicWorth, ratePerHour, tenantOf } from "../barLife.js";

const NAVY = "#0D1B2A";

const GREEN = COLORS.amber;
const CREAM = "#F2F2E8";
export const LOSS = "#FF7FB6"; // un rose lisible en petit, pour ce qui coûte
const fmt = (n) => thousands(Math.floor(n));
export const signed = (n) => `${n < 0 ? "− " : ""}${fmt(Math.abs(n))}`;
const small = { fontSize: "13px", color: COLORS.inkSoft };
export const FIT_TEXT = { 1: "peu adapté", 2: "adapté", 3: "idéal ici" };
const THEME_COLOR = { beer: "#FFC145", wine: "#E0527A", coffee: "#D9A066", spirits: "#5BC8C0" };
// Ce que ma bière rapporte dans un bar, à droite de son nom dans la bulle.
export const BeerGain = ({ n }) => <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: GREEN, whiteSpace: "nowrap" }}><Fizz n={n} unit=" / h" /></span>;
const days = (n) => `${n} jour${n > 1 ? "s" : ""}`;
const since = (ms) => new Date(ms).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
export const groupName = (bar, firstName) => companyName(bar.city, firstName || "Ma société");

// Le prix est toujours affiché, même quand il manque de l'argent (demande de Mehdi, 2027-01-01).
export const Missing = ({ children }) => <span data-bar-missing style={{ display: "block", fontSize: "13px", fontWeight: 600, color: GREEN, marginTop: "3px" }}>Il te manque {children}</span>;
export function MoneyButton({ price, cash, label, onClick, ...rest }) {
  const ok = cash >= price;
  return (
    <button type="button" disabled={!ok} onClick={onClick} {...rest} style={{ width: "100%", padding: ok ? "14px" : "9px 14px", borderRadius: "10px", border: "none", background: ok ? GREEN : COLORS.paperAlt, color: ok ? COLORS.paper : COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15.5px", cursor: ok ? "pointer" : "default" }}>
      {label} pour <Fizz n={price} />
      {!ok && <Missing>{fmt(Math.ceil(price - cash))} Fizz</Missing>}
    </button>
  );
}
export const QuietButton = ({ children, style, ...rest }) => (
  <button type="button" {...rest} style={{ width: "100%", padding: "12px", marginTop: "10px", borderRadius: "10px", border: `2px solid ${COLORS.paperAlt}`, background: "none", color: rest.disabled ? COLORS.inkSoft : COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", cursor: rest.disabled ? "default" : "pointer", ...style }}>{children}</button>
);
export const Dots = ({ n, max, label }) => (
  <span role="img" aria-label={label} style={{ display: "inline-flex", gap: "5px", flexShrink: 0 }}>
    {Array.from({ length: max }, (_, i) => <span key={i} style={{ width: "10px", height: "10px", borderRadius: "50%", background: i < n ? GREEN : COLORS.paperAlt }} />)}
  </span>
);

// ---- La ville ----
const SPOTS = { old: [93, 74], station: [297, 74], market: [93, 276], campus: [297, 276] };
function House({ x, y, wall, roof, awning }) {
  return (
    <g transform={`translate(${x - 31} ${y})`}>
      <ellipse cx="31" cy="50" rx="38" ry="6" fill="#000" opacity="0.25" />
      <rect width="62" height="48" rx="3" fill={wall} />
      <path d="M-5 2L31-22 67 2z" fill={roof} />
      <rect x="9" y="8" width="15" height="11" rx="1.5" fill="#FFE9A8" />
      <rect x="38" y="8" width="15" height="11" rx="1.5" fill="#FFE9A8" />
      <rect x="25" y="31" width="12" height="17" rx="1.5" fill="#3A2418" />
      <path d="M-3 22h68l-4 9H1z" fill={awning} />
    </g>
  );
}
const TREES = [[24, 48], [158, 44], [152, 150], [236, 150], [228, 44], [368, 152], [22, 250], [156, 246], [232, 246], [370, 250], [152, 352], [236, 354], [24, 356], [370, 350]];
const HOUSE = { beer: ["#D9A066", "#8A5A33"], wine: ["#8E6A86", "#4E2F4B"], coffee: ["#C9B79A", "#6B4A33"], spirits: ["#4F7F86", "#24474D"] };
// `lake` : le bar commun sur le Lac ({ name, sub, open, alert }), ou null tant que le serveur ne répond pas.
// `visit` : la ville d'un autre (BarLifeVisit.jsx), rien à louer.
// Le Stade (Mehdi, 2027-01-02) : allumé et plein pendant un match ; l'étiquette rose dit quand est le prochain.
const SHORE = 146;
export const matchDay = (m, now) => {
  const d = new Date(m.from);
  const today = new Date(now).toDateString() === d.toDateString();
  return `${today ? "Aujourd'hui" : d.toLocaleDateString("fr-BE", { weekday: "long" }).replace(/^./, (c) => c.toUpperCase())}, ${d.getHours()} h`;
};
const SEATS = Array.from({ length: 36 }, (_, i) => [195 + 88 * Math.cos((i / 18) * Math.PI), 458 + 24.5 * Math.sin((i / 18) * Math.PI), ["#F2C94C", CREAM, COLORS.amber][i % 3]]);
function Stadium({ bar, on, onSelect, visit, now }) {
  const b = tenantOf(bar, "stadium");
  const live = !visit && liveMatch(now);
  const won = b && !visit && matchToCollect(b, now);
  const next = visit ? null : nextMatch(now);
  const locked = !b && !visit && !districtOpen(bar, "stadium");
  const title = b ? b.name || THEME[b.theme].name : visit ? "Libre" : locked ? "Le Stade" : "À louer";
  const sub = b ? THEME[b.theme].name : visit ? "" : locked ? "dès 3 bars" : `loyer ${DISTRICT.stadium.rent} Fizz`;
  const color = b ? THEME_COLOR[b.theme] : locked ? COLORS.inkSoft : CREAM;
  const fit = fitText(title, { size: 13.5, max: 158, family: "'Work Sans', sans-serif", weight: 700 });
  const width = Math.max(textWidth(title, fit.size, "'Work Sans', sans-serif", 700), textWidth(sub, 11.5, "'Work Sans', sans-serif", 700)) + 24;
  const tag = won ? (won.won ? "Victoire !" : "Match fini") : live ? "Match en cours" : next && !locked ? matchDay(next, now) : null;
  const wide = tag ? textWidth(tag, 12, "'Work Sans', sans-serif", 700) + 20 : 0;
  return (
    <g data-city="stadium" role="button" tabIndex="0" aria-label={`Le Stade : ${title}`} onClick={() => onSelect("stadium")} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect("stadium")} style={{ cursor: "pointer", outline: "none" }}>
      <rect x="62" y="392" width="266" height="152" rx="14" fill={on ? "#FFFFFF" : "transparent"} opacity={on ? 0.12 : 1} />
      {!locked && <text x="195" y="412" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="700" fill="#CFE7DA">Le Stade</text>}
      <ellipse cx="195" cy="467" rx="103" ry="32" fill="#1B2A3D" />
      <ellipse cx="195" cy="458" rx="103" ry="32" fill="#8FA0B8" />
      <ellipse cx="195" cy="458" rx="93" ry="27" fill={live ? COLORS.pinkFluo : "#5B6B84"} />
      {live && SEATS.map(([x, y, c], i) => <circle key={i} cx={x} cy={y} r="3" fill={c} />)}
      <ellipse cx="195" cy="458" rx="80" ry="21" fill="#2F8F5B" />
      <path d="M195 437v42M116 452h12v12h-12M274 452h-12v12h12" stroke="#FFFFFF" strokeWidth="1.5" fill="none" />
      <ellipse cx="195" cy="458" rx="15" ry="5" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
      {[[92, 1], [298, -1]].map(([x, way]) => (
        <g key={x}>
          {live && <path d={`M${x - 8} 426L${x + way * 26} 478H${x + way * 70}L${x + 8} 422z`} fill="#FFF6B0" opacity="0.2" />}
          <path d={`M${x} 430v36`} stroke="#C9D2DE" strokeWidth="3" />
          <rect x={x - 11} y="414" width="22" height="17" rx="3" fill="#26374C" />
          {[-6, 0, 6].flatMap((dx) => [0, 7].map((dy) => <circle key={`${dx}${dy}`} cx={x + dx} cy={419 + dy} r="2.6" fill={live ? "#FFF6B0" : "#8792A6"} />))}
        </g>
      ))}
      {tag && (
        <g data-city-match={live ? "live" : won ? "won" : "next"}>
          <rect x={312 - wide / 2} y="384" width={wide} height="23" rx="11.5" fill={COLORS.pinkFluo} />
          <text x="312" y="400" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="12" fontWeight="700" fill="#FFFFFF">{tag}</text>
        </g>
      )}
      <rect x={195 - width / 2} y="497" width={width} height={sub ? 40 : 27} rx="10" fill={NAVY} stroke={color} strokeWidth={on ? 3 : 2} />
      <text x="195" y="514" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize={fit.size} fontWeight="700" fill={CREAM}>{title}</text>
      <text x="195" y="529" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="11.5" fontWeight="700" fill={color}>{sub}</text>
    </g>
  );
}
// Un match : à encaisser, en cours, ou à préparer. Le même bloc dans le bar du Stade et dans la Ville (`short` : seulement ce qui se passe maintenant).
const Badge = ({ club }) => club.real ? <Crest name={club.name} size={46} /> : (
  <svg width="46" height="52" viewBox="0 0 46 52" aria-hidden="true">
    <path d="M3 4h40v22c0 13-10 20-20 24C13 46 3 39 3 26z" fill={club.colors[0]} stroke={CREAM} strokeWidth="2.5" />
    <path d="M17 5h12v42l-6 2.500-6-2.500z" fill={club.colors[1]} />
  </svg>
);
function Versus({ m, children }) {
  const side = (club) => <div style={{ width: "108px", textAlign: "center", fontWeight: 700, fontSize: "13.5px", lineHeight: 1.25 }}><div style={{ display: "flex", justifyContent: "center" }}><Badge club={club} /></div><div style={{ marginTop: "4px" }}>{club.name}</div></div>;
  return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "2px 0 12px" }}>{side(m.home)}<div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "24px", whiteSpace: "nowrap", textAlign: "center" }}>{children}</div>{side(m.away)}</div>;
}
const inTime = (ms) => {
  const min = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(min / 60);
  return h >= 24 ? `${Math.floor(h / 24)} jour${h >= 48 ? "s" : ""}` : h ? `${h} h ${String(min % 60).padStart(2, "0")}` : `${min} min`;
};
export function MatchCard({ b, now, cash, club = null, short = false, onPrepare, onCollect, onClub }) {
  const ended = matchToCollect(b, now);
  const live = liveMatch(now);
  const playing = live && live.from >= b.opened ? live : null;
  const next = nextMatch(now);
  const sales = barSales(b);
  const [plan, setPlan] = useState(true);
  const mine = (m) => (m.home.real ? club : m.home.name);
  if (short && !ended && !playing) return null;
  const top = (left, right) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", fontSize: "13px", marginBottom: "10px" }}><b style={{ color: LOSS, display: "flex", alignItems: "center", gap: "8px" }}>{left}<Help about="Les matchs du Stade" size={16} /></b><span style={{ color: COLORS.inkSoft }}>{right}</span></div>;
  const option = (on, title, factor, side, pick) => (
    <button type="button" data-match-plan={factor} aria-pressed={on} onClick={pick} style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", textAlign: "left", border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, background: on ? COLORS.surface : "none", borderRadius: "12px", padding: "10px 14px", marginBottom: "8px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", cursor: "pointer" }}>
      <span><span style={{ display: "block", fontWeight: 700, fontSize: "14.5px" }}>{title}</span><span style={small}>ventes × {factor}</span></span>{side}
    </button>
  );
  return (
    <div data-match={ended ? "ended" : playing ? "live" : "next"} style={{ border: `2px solid ${COLORS.pinkFluo}`, borderRadius: "14px", padding: "12px 14px 14px", background: NAVY, marginBottom: "12px" }}>
      {ended ? (
        <>
          {top("Match fini", matchDay(ended, 0))}
          <Versus m={ended}>{ended.score ? ended.score.join(" - ") : "-"}</Versus>
          <div style={{ textAlign: "center", fontWeight: 700, fontSize: "15.5px" }}>{ended.won ? `Victoire de ${mine(ended)} !` : !ended.score ? "Résultat inconnu" : ended.score[0] === ended.score[1] ? "Match nul" : `Défaite de ${mine(ended)}`}</div>
          <div style={{ ...small, textAlign: "center", margin: "3px 0 12px" }}>{ended.won ? `Les supporters fêtent ça chez toi, + ${WIN_PCT} %` : "Les supporters sont quand même venus"}</div>
          <PrimaryButton onClick={onCollect} style={{ width: "100%" }}><span data-match-gain={matchGain(b, ended, sales)}>Encaisser <Fizz n={matchGain(b, ended, sales)} /></span></PrimaryButton>
        </>
      ) : playing ? (
        <>
          {top(`Match en cours, ventes × ${factorOf(b, playing)}`, `encore ${inTime(playing.to - now)}`)}
          <Versus m={playing}><span data-match-score>{scoreAt(playing, now) ? scoreAt(playing, now).join(" - ") : "-"}</span></Versus>
          <div style={{ height: "8px", borderRadius: "4px", background: COLORS.paperAlt, overflow: "hidden" }}><div style={{ width: `${(100 * (now - playing.from)) / (playing.to - playing.from)}%`, height: "100%", background: COLORS.pinkFluo, borderRadius: "4px" }} /></div>
          <div style={{ ...small, textAlign: "center", marginTop: "10px" }}>Le gain s'encaisse à la fin du match</div>
        </>
      ) : !next ? (
        <div style={{ ...small, textAlign: "center" }}>Les matchs de ton club arrivent...</div>
      ) : (
        <>
          {top("Prochain match", `dans ${inTime(next.from - now)}`)}
          <Versus m={next}><span style={{ display: "block", fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "13px", color: COLORS.inkSoft }}>{matchDay(next, now).split(",")[0]}</span>{new Date(next.from).getHours()} h</Versus>
          {isReady(b, next) ? (
            <div data-match-ready style={{ textAlign: "center", fontWeight: 700, fontSize: "14.5px", color: GREEN }}>Tout est prêt, ventes × {READY}</div>
          ) : (
            <>
              {option(!plan, "Comme d'habitude", PLAIN, <span style={{ ...small, fontWeight: 700 }}>gratuit</span>, () => setPlan(false))}
              {option(plan, "Renforts et stock en plus", READY, <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: GREEN }}><Fizz n={prepPrice(sales)} /></span>, () => setPlan(true))}
              {plan && <MoneyButton data-match-prepare={prepPrice(sales)} price={prepPrice(sales)} cash={cash} label="Préparer" onClick={onPrepare} />}
            </>
          )}
          {onClub && (
            <button type="button" data-match-club={club || ""} onClick={onClub} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", background: "none", border: "none", padding: "12px 0 0", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontSize: "13.5px", cursor: "pointer" }}>
              Ton club : <b style={{ color: COLORS.ink }}>{club || HOME.name}</b><NavIcon name="pencil" size={15} color={COLORS.inkSoft} />
            </button>
          )}
        </>
      )}
    </div>
  );
}
// Choisir son club : FC BibaCity, ou un vrai club qui joue bientôt.
export function ClubSheet({ club, clubs, now, onPick, onClose }) {
  const [find, setFind] = useState("");
  const plain = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const list = clubs.filter((c) => plain(c.name).includes(plain(find.trim())));
  const row = (name, text, crest) => (
    <button key={name || "home"} type="button" data-club={name || ""} aria-pressed={club === name} onClick={() => onPick(name)} style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", border: `2px solid ${club === name ? GREEN : COLORS.paperAlt}`, background: club === name ? NAVY : "none", borderRadius: "12px", padding: "8px 12px", marginBottom: "8px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", textAlign: "left", cursor: "pointer" }}>
      {crest}<span style={{ minWidth: 0 }}><span style={{ display: "block", fontWeight: 700, fontSize: "15px" }}>{name || HOME.name}</span><span style={small}>{text}</span></span>
    </button>
  );
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Ton club" data-club-sheet onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", height: "80dvh", display: "flex", flexDirection: "column", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "16px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>Ton club<Help about="Les matchs du Stade" /></h2>
          <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", marginRight: "-6px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "0 12px", marginBottom: "12px", flexShrink: 0 }}>
          <NavIcon name="search" size={17} color={COLORS.inkSoft} />
          <input data-club-find aria-label="Chercher un club" value={find} onChange={(e) => setFind(e.target.value)} autoComplete="off" style={{ flex: 1, minWidth: 0, background: "none", border: "none", outline: "none", padding: "11px 0", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontSize: "16px" }} />
        </div>
        <div style={{ overflowY: "auto", flex: 1, paddingBottom: "20px" }}>
          {!find.trim() && row(null, "Deux matchs inventés par semaine", <span style={{ display: "flex", transform: "scale(0.78)", margin: "-5px" }}><Badge club={HOME} /></span>)}
          {list.map((c) => row(c.name, c.next ? `Joue ${matchDay({ from: c.next }, now).replace(/^./, (x) => x.toLowerCase())}` : "Pas de match prévu", <Crest name={c.name} size={36} />))}
          {list.length === 0 && <p style={{ ...small, textAlign: "center" }}>Aucun club trouvé</p>}
        </div>
        <div data-club-credit style={{ fontSize: "11px", color: COLORS.inkSoft, textAlign: "center", padding: "10px 0 calc(12px + env(safe-area-inset-bottom))", flexShrink: 0 }}>{FOOTBALL_CREDIT}</div>
      </div>
    </div>
  );
}
// Les supporters, devant tout le reste pendant un match.
function Fans() {
  return (
    <g data-bar-fans pointerEvents="none">
      {Array.from({ length: 10 }, (_, i) => {
        const [x, y] = [22 + i * 38, 240 + (i % 2) * 6];
        const skin = ["#E8B58C", "#B97A52", "#F1C9A5", "#7A4A2E"][i % 4];
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {i % 2 === 1 && <path d="M-11 20L-17-8M11 20L17-8" stroke={skin} strokeWidth="5" strokeLinecap="round" />}
            <path d="M-14 46V22a12 12 0 0 1 12-12h4a12 12 0 0 1 12 12v24z" fill={[GREEN, "#0E8F48", GREEN, "#E9F7EC"][i % 4]} />
            <circle r="11" fill={skin} />
            <path d="M-11-1a11 11 0 0 1 22 0c-4-4-18-4-22 0z" fill={["#1F1A18", "#8A4B22", "#C9A35B", "#1F1A18"][(i * 3) % 4]} />
            {i % 4 === 1 && <><path d="M17-6V-30" stroke="#D9A066" strokeWidth="2.500" /><path d="M17-30l17 6-17 6z" fill={GREEN} /></>}
          </g>
        );
      })}
    </g>
  );
}
// `onBeer` : ma bière, sur le rond-point (à partir du stade « Group »).
export function CityScene({ bar, barName, selected, onSelect, lake = null, visit = false, onBeer = null, now = Date.now() }) {
  const { beer } = bar.city;
  const high = (lake ? 490 : 440) + SHORE; // le Stade tient entre le Campus et le Lac
  return (
    <svg viewBox={`0 0 390 ${high}`} style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label="BibaCity">
      <rect width="390" height={high} fill="#24503F" />
      <g transform={`translate(0 ${SHORE})`}>
      <path d="M0 400C70 380 130 424 210 408S330 430 390 412V490H0z" fill="#1F6FA8" />
      <path d="M0 410C70 390 130 434 210 418S330 440 390 422" fill="none" stroke="#5FB2E2" strokeWidth="3" opacity="0.6" />
      </g>
      <Stadium bar={bar} on={selected === "stadium"} onSelect={onSelect} visit={visit} now={now} />
      <path d="M195 0V396M0 200H390" stroke="#3B4657" strokeWidth="30" />
      <path d="M195 0V396M0 200H390" stroke="#E8E3C8" strokeWidth="2" strokeDasharray="10 9" />
      <circle cx="195" cy="200" r="33" fill="#3B4657" />
      <circle cx="195" cy="200" r="17" fill="#2F8F5B" />
      {onBeer && (
        <g data-city-beer role="button" tabIndex="0" aria-label={beer ? beer.name : "Crée ta bière"} onClick={onBeer} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onBeer()} style={{ cursor: "pointer", outline: "none" }}>
          <circle cx="195" cy="200" r="33" fill={NAVY} stroke={GREEN} strokeWidth="2.500" />
          {beer ? <svg x="171" y="174" width="48" height="52" viewBox={beer.styles[0].pack === "can" ? "0 0 64 122" : "0 0 60 170"}><BeerPack look={{ shape: beer.shape, icon: beer.icon, ...beer.styles[0] }} height={beer.styles[0].pack === "can" ? 122 : 170} /></svg> : <svg x="176" y="180" width="38" height="38" viewBox="0 0 40 40"><ThemeIcon id="beer" size={40} /></svg>}
          {!beer && <><circle cx="219" cy="177" r="10" fill={GREEN} stroke={NAVY} strokeWidth="2.500" /><path d="M219 172v10M214 177h10" stroke={NAVY} strokeWidth="2.500" strokeLinecap="round" /></>}
        </g>
      )}
      {TREES.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x - 1.5} y={y} width="3" height="9" fill="#6B452F" />
          <circle cx={x} cy={y - 3} r="9" fill="#2F8F5B" />
          <circle cx={x - 3} cy={y - 5} r="4.5" fill="#45B376" />
        </g>
      ))}
      {DISTRICTS.filter((d) => SPOTS[d.id]).map((d) => {
        const [x, y] = SPOTS[d.id];
        const t = tenantOf(bar, d.id);
        const classic = t === "classic";
        const title = classic ? barName : t ? t.name || THEME[t.theme].name : visit ? "Libre" : "À louer";
        const sub = classic ? "Classique" : t ? THEME[t.theme].name : visit ? "" : `loyer ${d.rent} Fizz`;
        const color = classic ? GREEN : t ? THEME_COLOR[t.theme] : CREAM;
        const fit = fitText(title, { size: 13.5, max: 158, family: "'Work Sans', sans-serif", weight: 700 });
        const width = Math.max(textWidth(title, fit.size, "'Work Sans', sans-serif", 700), textWidth(sub, 11.5, "'Work Sans', sans-serif", 700)) + 24;
        const on = selected === d.id;
        return (
          <g key={d.id} data-city={d.id} role="button" tabIndex="0" aria-label={`${d.name} : ${title}`} onClick={() => onSelect(d.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(d.id)} style={{ cursor: "pointer", outline: "none" }}>
            <rect x={x - 88} y={y - 62} width="176" height="172" rx="14" fill={on ? "#FFFFFF" : "transparent"} opacity={on ? 0.12 : 1} />
            <text x={x} y={y - 40} textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="700" fill="#CFE7DA">{d.name}</text>
            {t ? (
              <House x={x} y={y} wall={classic ? "#B9654A" : HOUSE[t.theme][0]} roof={classic ? "#6E3326" : HOUSE[t.theme][1]} awning={color} />
            ) : (
              <>
                <rect x={x - 39} y={y - 8} width="78" height="54" rx="8" fill="none" stroke={CREAM} strokeWidth="2.5" strokeDasharray="7 6" />
                {!visit && <circle cx={x} cy={y + 19} r="15" fill={GREEN} />}
                {!visit && <path d={`M${x} ${y + 11}v16M${x - 8} ${y + 19}h16`} stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />}
              </>
            )}
            <rect x={x - width / 2} y={y + 58} width={width} height={sub ? 40 : 27} rx="10" fill={NAVY} stroke={color} strokeWidth={on ? 3 : 2} />
            <text x={x} y={y + 75} textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize={fit.size} fontWeight="700" fill={CREAM}>{title}</text>
            <text x={x} y={y + 90} textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="11.5" fontWeight="700" fill={color}>{sub}</text>
          </g>
        );
      })}
      {lake && (
        <g data-city="lake" transform={`translate(0 ${SHORE})`} role="button" tabIndex="0" aria-label={`Le Lac : ${lake.name}`} onClick={() => onSelect("lake")} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect("lake")} style={{ cursor: "pointer", outline: "none" }}>
          <rect y="398" width="390" height="92" fill="transparent" />
          <path d="M72 466v18M104 466v20M136 466v18M160 466v16" stroke="#6B452F" strokeWidth="6" />
          <rect x="58" y="458" width="116" height="11" rx="2" fill="#D9A066" />
          {lake.open ? (
            <g transform="translate(64 0) scale(0.86)"><House x={60} y={484} wall="#3E7C94" roof="#24506A" awning={COLORS.pinkFluo} /></g>
          ) : (
            <>
              <circle cx="116" cy="438" r="14" fill={GREEN} />
              <path d="M116 431v14M109 438h14" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
            </>
          )}
          <rect x={268 - Math.max(lake.name.length * 7.9, lake.sub.length * 6.5) / 2 - 12} y="430" width={Math.max(lake.name.length * 7.9, lake.sub.length * 6.5) + 24} height="40" rx="10" fill={NAVY} stroke={COLORS.pinkFluo} strokeWidth={selected === "lake" ? 3 : 2} />
          <text x="268" y="447" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13.5" fontWeight="700" fill={CREAM}>{lake.name}</text>
          <text x="268" y="462" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="11.5" fontWeight="700" fill="#FF8CC4">{lake.sub}</text>
          {lake.alert && <circle data-lake-alert cx={268 + Math.max(lake.name.length * 7.9, lake.sub.length * 6.5) / 2 + 10} cy="431" r="6" fill={COLORS.pinkFluo} stroke={NAVY} strokeWidth="2" />}
        </g>
      )}
    </svg>
  );
}

export const ThemeIcon = ({ id, size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}>
    {id === "beer" ? (
      <>
        <path d="M28 15h4a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-4" fill="none" stroke="#F2A93B" strokeWidth="3" />
        <rect x="8" y="9" width="20" height="28" rx="3" fill="#F2A93B" />
        <rect x="6" y="4" width="24" height="10" rx="5" fill="#FFF6E0" />
      </>
    ) : id === "wine" ? (
      <>
        <path d="M9 4h22c0 14-3 19-11 19S9 18 9 4" fill="#E0527A" />
        <path d="M20 23v12M12 36h16" stroke="#DDE6F2" strokeWidth="2.6" strokeLinecap="round" />
      </>
    ) : id === "spirits" ? (
      <>
        <path d="M7 8h26l-3 27a3 3 0 0 1-3 2H13a3 3 0 0 1-3-2z" fill="#DDE6F2" opacity="0.35" />
        <path d="M9 20h22l-2 14H11z" fill="#D98A4E" />
        <rect x="12" y="14" width="9" height="9" rx="2" fill="#E9F7FA" transform="rotate(-10 16 18)" />
        <rect x="20" y="17" width="9" height="9" rx="2" fill="#BFE6F2" transform="rotate(12 24 21)" />
      </>
    ) : (
      <>
        <path d="M7 15h22v11a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9z" fill={CREAM} />
        <path d="M29 19h3a4 4 0 0 1 0 8h-3" fill="none" stroke={CREAM} strokeWidth="2.6" />
        <path d="M14 11c-3-4 3-5 0-9M22 11c-3-4 3-5 0-9" stroke={COLORS.inkSoft} strokeWidth="2" fill="none" />
      </>
    )}
  </svg>
);

const Ball = () => (
  <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}>
    <circle cx="20" cy="20" r="17" fill={CREAM} />
    <path d="M20 12l7 5-3 8h-8l-3-8z" fill={NAVY} />
    <path d="M20 12V4M27 17l8-3M24 25l5 7M16 25l-5 7M13 17l-8-3" stroke={NAVY} strokeWidth="2.2" />
  </svg>
);
// Le quartier choisi : ouvrir un bar, ou entrer dans le sien (et le vendre).
// `pay` : { balance, company, openPaid, amounts, name } : mon portefeuille privé, ma société, et si l'apport est déjà payé.
export function DistrictPanel({ bar, district, barName, now, pay, onOpen, onEnter, onSell, onWalls }) {
  const closed = !districtOpen(bar, district);
  const [theme, setTheme] = useState(null);
  const [buy, setBuy] = useState(false); // acheter les murs en ouvrant
  const box = useRef(null);
  useEffect(() => {
    if (box.current) box.current.scrollIntoView({ block: "nearest", behavior: "smooth" }); // sur un petit écran, le panneau est sous la ville
  }, [theme]);
  const d = DISTRICT[district];
  const t = tenantOf(bar, district);
  if (!t) {
    return (
      <div ref={box}>
        <div style={{ fontWeight: 700, fontSize: "16px", display: "flex", alignItems: "center", gap: "8px" }}>{d.name}<Help about="Ouvrir d'autres bars" /></div>
        <div style={{ ...small, margin: "2px 0 12px" }}>{publicName(d.people)}, {publicName(d.also)}</div>
        {d.group && (
          <div data-match-days style={{ display: "flex", alignItems: "center", gap: "12px", border: `2px solid ${COLORS.pinkFluo}`, borderRadius: "12px", padding: "10px 14px", marginBottom: "10px" }}>
            <Ball />
            <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: "15px", display: "flex", alignItems: "center", gap: "8px" }}>Deux matchs par semaine<Help about="Les matchs du Stade" size={16} /></div><div style={small}>Mercredi à 20 h, samedi à 18 h</div></div>
          </div>
        )}
        {closed && <div data-city-closed style={{ textAlign: "center", fontWeight: 700, fontSize: "14.5px", padding: "8px 0" }}>Ouvre quand ta société a trois bars</div>}
        {!closed && THEMES.map((x) => (
          <button key={x.id} type="button" data-city-theme={x.id} aria-pressed={theme === x.id} onClick={() => setTheme(x.id)} style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "14px", background: COLORS.surface, border: `2px solid ${theme === x.id ? GREEN : COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 14px", marginBottom: "8px", color: COLORS.ink, cursor: "pointer", textAlign: "left", fontFamily: "'Work Sans', sans-serif" }}>
            <ThemeIcon id={x.id} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: "15px", marginBottom: "5px" }}>{x.name}</span>
              <span style={{ display: "flex", alignItems: "center", gap: "8px", ...small, fontSize: "12.5px" }}><Dots n={x.fits[district]} max={3} label={FIT_TEXT[x.fits[district]]} />{FIT_TEXT[x.fits[district]]}</span>
              <span data-city-start={startRate(x.id, district, buy && theme === x.id)} style={{ display: "block", ...small, fontSize: "12.5px", marginTop: "4px", whiteSpace: "nowrap", color: startRate(x.id, district, buy && theme === x.id) < 0 ? LOSS : COLORS.inkSoft }}>Vide : {signed(startRate(x.id, district, buy && theme === x.id))} Fizz / h</span>
            </span>
            <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: GREEN }}><Fizz n={openPrice(x.id, bar.city.bars.length)} /></span>
          </button>
        ))}
        {theme && <OpenPayment total={pay.amounts[`open_${nextOpening(bar)}`]} bar={openPrice(theme, bar.city.bars.length)} rent={d.rent} walls={wallsPrice(district)} buy={buy} onBuy={setBuy} cash={bar.cash} balance={pay.balance} debt={pay.company ? pay.company.debt : 0} paid={pay.openPaid} maxRate={pay.amounts.loan_rate} company={pay.name} onOpen={(own) => onOpen(theme, own, buy)} />}
      </div>
    );
  }
  const classic = t === "classic";
  const id = classic ? "classic" : t.id;
  const opened = classic ? bar.born : t.opened;
  const name = classic ? barName : t.name || THEME[t.theme].name;
  const worth = classic ? classicWorth(bar, now) : barWorth(t, now);
  const { walls } = classic ? bar : t;
  const rent = classic ? CLASSIC_RENT : DISTRICT[t.district].rent;
  const buyWalls = async () => {
    if (await askConfirm({ title: `Acheter les murs pour ${fmt(wallsPriceOf(bar, id))} Fizz ?`, message: "Tu ne paieras plus de loyer pour ce bar.\nLes murs prennent de la valeur et se revendent avec lui.", confirmLabel: "Acheter" })) onWalls(id);
  };
  const wait = daysToSell(opened, now);
  const sell = async () => {
    const age = daysOpen(opened, now);
    const story = classic
      ? `Ton premier bar, ouvert le ${since(opened)}.${age > 0 ? `\n${days(age)} d'histoire.` : ""}${bar.rooms.length ? "\nSes pièces ouvertes partent avec lui." : ""}${walls ? "\nLes murs aussi." : ""}\nTu ne pourras pas le racheter.`
      : `Ouvert le ${since(opened)}.\nTous ses objets partent avec lui.${walls ? "\nLes murs aussi." : ""}${hiredIn(t).length ? "\nTon équipe aussi." : ""}`;
    if (await askConfirm({ title: `Vendre ${name} pour ${fmt(worth)} Fizz ?`, message: story, confirmLabel: "Vendre" })) onSell(id);
  };
  return (
    <div ref={box}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: "16px" }}>{name}</div>
          <div style={{ ...small, marginTop: "2px" }}>Ouvert le {since(opened)}</div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "20px", lineHeight: 1.1, color: !classic && barRate(t) < 0 ? LOSS : GREEN }}>{signed(classic ? ratePerHour(bar) : barRate(t))}</div>
          <div style={small}>Fizz par heure</div>
        </div>
      </div>
      <BarEffects b={classic ? bar : t} now={now} />
      <div data-city-walls={!walls ? "rent" : wallsWorth({ walls }, now)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", fontSize: "14px", marginBottom: "12px" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {walls ? `Murs achetés le ${new Date(walls.at).toLocaleDateString("fr-BE", { day: "numeric", month: "long" }).replace(/^1 /, "1er ")}` : "Loyer"}
          <Help about="Louer ou acheter" size={16} />
        </span>
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: walls ? GREEN : LOSS }}>{walls ? <Fizz n={wallsWorth({ walls }, now)} /> : <Fizz n={rent} unit=" par heure" />}</span>
      </div>
      {!walls && (
        <button type="button" data-city-buy-walls={wallsPriceOf(bar, id)} disabled={!canBuyWalls(bar, id)} onClick={buyWalls} style={{ width: "100%", padding: "11px 12px", borderRadius: "10px", border: `2px solid ${canBuyWalls(bar, id) ? GREEN : COLORS.paperAlt}`, background: "none", color: canBuyWalls(bar, id) ? GREEN : COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14.5px", marginBottom: "10px", cursor: canBuyWalls(bar, id) ? "pointer" : "default" }}>
          Acheter les murs pour <Fizz n={wallsPriceOf(bar, id)} size={15} />
          {!canBuyWalls(bar, id) && <Missing>{fmt(Math.ceil(wallsPriceOf(bar, id) - bar.cash))} Fizz</Missing>}
        </button>
      )}
      <PrimaryButton onClick={() => onEnter(id)} style={{ width: "100%" }}><span data-city-enter={id}>Entrer</span></PrimaryButton>
      {barCount(bar) > 1 && (
        <QuietButton data-city-sell={worth} disabled={!canSellBar(bar, id, now)} onClick={sell}>
          {wait > 0 ? `Se vend dans ${days(wait)}` : <>Vendre pour <span style={{ color: GREEN }}><Fizz n={worth} size={15} /></span></>}
        </QuietButton>
      )}
    </div>
  );
}

// Un choix : ce qu'on fait, puis ce que ça change.
const Choice = ({ text, children, ...rest }) => (
  <button type="button" {...rest} style={{ display: "block", width: "100%", boxSizing: "border-box", textAlign: "left", background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "10px 12px", marginBottom: "8px", cursor: rest.disabled ? "default" : "pointer", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}>
    <span style={{ display: "block", fontWeight: 700, fontSize: "14.5px" }}>{text}</span>
    <span style={{ display: "block", fontSize: "13px", color: GREEN, marginTop: "3px" }}>{children}</span>
  </button>
);
const ChoiceCard = ({ title, help, color, name, text, children, ...rest }) => (
  <div {...rest} style={{ marginTop: "16px", background: COLORS.surface, border: `2px solid ${color === GREEN ? COLORS.paperAlt : color}`, borderRadius: "14px", padding: "12px 14px 6px" }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "13px", marginBottom: "4px" }}>
      <span style={{ fontWeight: 700, color: color === GREEN ? GREEN : LOSS, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "8px" }}>{title}<Help about={help} size={16} /></span>
      <span style={{ color: COLORS.inkSoft, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
    </div>
    <div style={{ fontWeight: 700, fontSize: "15px", lineHeight: 1.35, marginBottom: "10px" }}>{text}</div>
    {children}
  </div>
);
// La décision du jour : un choix prudent, un choix risqué (ses chances et ses montants sont affichés).
export function DailyCard({ bar, daily, name, onDecide }) {
  const effect = (kind) => (kind === "cash" ? `+ ${fmt(dailyCash(bar, daily.barId))} Fizz tout de suite` : kind === "boost" ? `+ ${BOOST_PCT} % de ventes pendant ${BOOST_HOURS} h` : kind === "longer" ? `La caisse tourne ${LONGER_HOURS} h de plus, une fois` : `+ ${RENOWN_PCT} % sur le prix du bar, pour toujours`);
  const { win, lose } = betOf(bar, daily.barId);
  return (
    <ChoiceCard data-daily={daily.barId} title="Décision du jour" help="La décision du jour" color={GREEN} name={name} text={daily.text}>
      {["a", "b"].map((c) => (
        <Choice key={c} data-daily-choice={daily[c][1]} onClick={() => onDecide(c)} text={daily[c][0]}>
          {daily[c][1] === "bet" ? (
            <>
              {BET.chance * 10} chances sur 10 : + {fmt(win)} Fizz
              <span style={{ display: "block", color: LOSS, marginTop: "2px" }}>Sinon : − {fmt(lose)} Fizz</span>
            </>
          ) : effect(daily[c][1])}
        </Choice>
      ))}
    </ChoiceCard>
  );
}
// Un imprévu : payer, ou vendre moins pendant un jour.
export function TroubleCard({ bar, name, now, onAnswer }) {
  const { issue } = bar.city.trouble;
  const t = TROUBLE[issue.id];
  const ok = bar.cash >= issue.cost;
  const left = Math.min(ANSWER_HOURS, Math.max(1, Math.ceil((issue.at + ANSWER_HOURS * 3600000 - now) / 3600000)));
  return (
    <ChoiceCard data-trouble={issue.id} title={`Imprévu, encore ${left} h`} help="Les imprévus" color={COLORS.pinkFluo} name={name} text={t.text}>
      <Choice data-trouble-answer="pay" disabled={!ok} onClick={() => onAnswer("pay")} text={t.pay[0]}>
        <span style={{ color: LOSS }}>− {fmt(issue.cost)} Fizz</span>
        {!ok && <Missing>{fmt(Math.ceil(issue.cost - bar.cash))} Fizz</Missing>}
      </Choice>
      <Choice data-trouble-answer="skip" onClick={() => onAnswer("skip")} text={t.skip}>
        <span style={{ color: LOSS }}>− {SLOW_PCT} % de ventes pendant {SLOW_HOURS} h</span>
      </Choice>
    </ChoiceCard>
  );
}
// Les contrats de protection et les derniers imprévus.
const Row = ({ children, ...rest }) => <div {...rest} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "8px 0", borderTop: `1px solid ${COLORS.paperAlt}`, fontSize: "13.5px" }}>{children}</div>;
const OUT = { paid: LOSS, loss: LOSS, slow: LOSS, shield: GREEN, win: GREEN };
export const Guards = ({ bar, now, onBuy }) => <GuardList price={priceOfGuard(bar)} cash={bar.cash} guards={bar.city.trouble.guards} now={now} onBuy={onBuy} />;
// `onPropose` : au bar à trois, un contrat se vote au lieu de se signer. `blocked` : un vote est déjà en cours.
export function GuardList({ price, cash, guards, now, onBuy, onPropose, blocked = false }) {
  const buy = async (g) => {
    if (onPropose) return onPropose(g.id);
    if (await askConfirm({ title: `${g.name} pour ${fmt(price)} Fizz ?`, message: `${g.text} évités pendant ${GUARD_DAYS} jours, dans tous tes bars.`.replace("Pannes et fuites évités", "Pannes et fuites évitées"), confirmLabel: "Signer" })) onBuy(g.id);
  };
  return (
    <div style={{ marginTop: "20px" }}>
      <div style={{ fontWeight: 700, fontSize: "14.5px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "8px" }}>Protections<Help about="Les imprévus" size={16} /></div>
      {GUARDS.map((g) => {
        const on = (guards[g.id] || 0) > now;
        const ok = cash >= price && !blocked;
        return (
          <Row key={g.id} data-guard={g.id}>
            <span style={{ minWidth: 0 }}>
              {g.name}
              <span style={{ display: "block", color: COLORS.inkSoft, fontSize: "12.5px", marginTop: "1px" }}>{g.text}</span>
            </span>
            {on ? (
              <span style={{ color: GREEN, fontWeight: 700, whiteSpace: "nowrap" }}>encore {days(Math.ceil((guards[g.id] - now) / 86400000))}</span>
            ) : (
              <button type="button" data-guard-buy={price} disabled={!ok} aria-label={`${g.name}, ${GUARD_DAYS} jours pour ${fmt(price)} Fizz`} onClick={() => buy(g)} style={{ flexShrink: 0, padding: "8px 12px", borderRadius: "9px", border: `2px solid ${ok ? GREEN : COLORS.paperAlt}`, background: "none", color: ok ? GREEN : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "13.5px", cursor: ok ? "pointer" : "default", whiteSpace: "nowrap" }}><Fizz n={price} size={14} /></button>
            )}
          </Row>
        );
      })}
    </div>
  );
}
export function TroubleLog({ log, barName }) {
  if (log.length === 0) return null;
  return (
    <div style={{ marginTop: "20px" }}>
      <div style={{ fontWeight: 700, fontSize: "14.5px", marginBottom: "6px" }}>Derniers imprévus</div>
      {[...log].reverse().map((l, i) => (
        <Row key={`${l.at}-${i}`} data-trouble-log={l.out}>
          <span style={{ minWidth: 0 }}>
            {l.text}
            <span style={{ display: "block", color: COLORS.inkSoft, fontSize: "12.5px", marginTop: "1px" }}>{l.bar || barName}</span>
          </span>
          <span style={{ color: OUT[l.out], fontWeight: 700, whiteSpace: "nowrap" }}>{l.out === "shield" ? "évité" : l.out === "slow" ? `− ${SLOW_PCT} % de ventes` : <Fizz n={l.n} size={14} sign={l.out === "win" ? "+" : "−"} />}</span>
        </Row>
      ))}
    </div>
  );
}
// Ce que les décisions ont changé dans un bar : une ligne, seulement s'il y a quelque chose.
export function BarEffects({ b, now }) {
  const hours = (x) => (x ? Math.ceil((x.to - now) / 3600000) : 0);
  const left = hours(b.boost);
  const slow = hours(b.slow);
  const list = [left > 0 && `Ventes + ${BOOST_PCT} % encore ${left} h`, b.longer > 0 && `Caisse + ${b.longer} h`, b.renown > 0 && `Renommée + ${b.renown} %`].filter(Boolean);
  const line = { fontSize: "13px", fontWeight: 700, color: GREEN, textAlign: "center", marginBottom: "10px" };
  return (
    <>
      {list.length > 0 && <div data-bar-effects style={line}>{list.join(", ")}</div>}
      {slow > 0 && <div data-bar-slow style={{ ...line, color: LOSS }}>Ventes − {SLOW_PCT} % encore {slow} h</div>}
    </>
  );
}

// Les bars vendus : le souvenir reste.
export function SoldBars({ sold }) {
  if (sold.length === 0) return null;
  return (
    <div style={{ marginTop: "20px" }}>
      <div style={{ fontWeight: 700, fontSize: "14.5px", marginBottom: "6px" }}>Tes anciens bars</div>
      {[...sold].reverse().map((s) => (
        <div key={`${s.opened}-${s.at}`} data-city-sold style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "7px 0", borderTop: `1px solid ${COLORS.paperAlt}`, fontSize: "13.5px" }}>
          <span style={{ minWidth: 0 }}>{s.name || (s.theme ? THEME[s.theme].name : "Mon bar")}<span style={{ color: COLORS.inkSoft }}>, {days(Math.max(1, daysOpen(s.opened, s.at)))}</span></span>
          <span style={{ color: GREEN, fontWeight: 700, whiteSpace: "nowrap" }}><Fizz n={s.price} size={14} /></span>
        </div>
      ))}
    </div>
  );
}

// ---- L'intérieur d'un bar à places ----
// Les dessins des objets, dans une case de 80 × 80 (le sol est en y = 76).
const W = "#8A5A33";
const M = "#C9D3DF";
const ART = {
  espresso: <><rect x="10" y="52" width="60" height="24" rx="3" fill={W} /><rect x="17" y="20" width="46" height="32" rx="5" fill="#C8434B" /><rect x="22" y="25" width="36" height="8" rx="2" fill={CREAM} /><path d="M30 33v8M50 33v8" stroke={M} strokeWidth="5" /><rect x="26" y="44" width="9" height="8" rx="2" fill={CREAM} /><rect x="46" y="44" width="9" height="8" rx="2" fill={CREAM} /></>,
  cakes: <><rect x="8" y="24" width="64" height="52" rx="5" fill={W} /><rect x="13" y="28" width="54" height="34" rx="3" fill="#BFE6F2" /><path d="M13 45h54" stroke={W} strokeWidth="3" /><path d="M20 43v-8h13v8zM44 43v-7h15v7z" fill="#F5A3B7" /><path d="M20 35h13M44 36h15" stroke={CREAM} strokeWidth="4" /><circle cx="26" cy="56" r="5" fill="#D9A066" /><circle cx="40" cy="56" r="5" fill="#6B3A22" /><circle cx="54" cy="56" r="5" fill="#D9A066" /></>,
  roaster: <><path d="M26 76V58M54 76V58" stroke="#2E3642" strokeWidth="5" /><rect x="15" y="26" width="50" height="34" rx="15" fill="#5B6675" /><circle cx="40" cy="43" r="12" fill="#2E3642" /><circle cx="40" cy="43" r="8" fill="#8A5A33" /><path d="M30 26l4-14h12l4 14z" fill={M} /><path d="M66 40h7v-26" fill="none" stroke="#5B6675" strokeWidth="5" /></>,
  tasting: <><rect x="6" y="48" width="68" height="7" rx="3" fill="#D9A066" /><path d="M16 55v21M64 55v21" stroke={W} strokeWidth="5" />{["#FFD36B", "#F2A93B", "#B9654A", "#5A2F1A"].map((c, i) => <g key={c}><rect x={11 + i * 15.5} y="31" width="11" height="17" rx="2" fill={c} /><rect x={11 + i * 15.5} y="28" width="11" height="5" rx="2" fill="#FFF6E0" /></g>)}</>,
  taps: <><rect x="6" y="14" width="68" height="30" rx="4" fill="#3A2418" />{[COLORS.amber, "#FFC145", "#FF2C8F", "#00C8FF", CREAM].map((c, i) => <g key={c}><rect x={12 + i * 12.5} y="18" width="6" height="14" rx="2.5" fill={c} /><path d={`M${15 + i * 12.5} 32v10`} stroke={M} strokeWidth="4" /></g>)}<rect x="4" y="54" width="72" height="22" rx="3" fill={W} /><rect x="2" y="50" width="76" height="7" rx="3" fill="#D9A066" /></>,
  tanks: <>{[22, 58].map((x) => <g key={x}><path d={`M${x - 9} 70v6M${x + 9} 70v6`} stroke="#8A5230" strokeWidth="4" /><path d={`M${x - 15} 30c0-16 30-16 30 0v32c0 12-30 12-30 0z`} fill="#D98A4E" /><path d={`M${x - 15} 34h30M${x - 15} 58h30`} stroke="#A8602F" strokeWidth="2.5" /><circle cx={x} cy="46" r="6" fill={CREAM} /><path d={`M${x} 46l3-3`} stroke="#C8434B" strokeWidth="2" /><path d={`M${x} 18V8`} stroke="#A8602F" strokeWidth="5" /></g>)}</>,
  cheese: <><rect x="8" y="58" width="64" height="18" rx="3" fill={W} /><rect x="6" y="52" width="68" height="7" rx="3" fill="#D9A066" /><path d="M14 51l26-16v16z" fill="#FFC94D" /><circle cx="30" cy="47" r="2.5" fill="#D9982B" /><circle cx="36" cy="42" r="2" fill="#D9982B" /><rect x="46" y="40" width="22" height="11" rx="5" fill={CREAM} />{[[52, 33], [58, 33], [55, 28]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="#8E4B9E" />)}</>,
  barrels: <>{[[22, 60], [58, 60], [40, 31]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="16" fill="#A8683C" /><circle cx={x} cy={y} r="16" fill="none" stroke="#5B6675" strokeWidth="3" /><path d={`M${x - 11} ${y - 6}h22M${x - 12} ${y + 5}h24`} stroke="#7A4526" strokeWidth="2" /><circle cx={x} cy={y} r="3" fill="#3A2418" /></g>)}</>,
  cellar: <><rect x="8" y="8" width="64" height="68" rx="4" fill="#5A3520" />{[0, 1, 2].map((r) => [0, 1, 2].map((c) => <g key={`${r}${c}`}><circle cx={21 + c * 19} cy={21 + r * 21} r="8" fill="#2A1710" /><circle cx={21 + c * 19} cy={21 + r * 21} r="5" fill={(r + c) % 2 ? "#3E7A4E" : "#A3274B"} /></g>))}</>,
  shaker: <><rect x="6" y="52" width="68" height="24" rx="3" fill={W} /><rect x="4" y="47" width="72" height="7" rx="3" fill="#D9A066" /><path d="M14 27h18l-3 20H17z" fill={M} /><path d="M16 27l3-10h8l3 10z" fill="#9AA5B8" /><rect x="20" y="12" width="6" height="6" rx="2" fill={M} /><path d="M42 22h26L55 36z" fill="#5BC8C0" /><path d="M55 36v9M48 46h14" stroke={CREAM} strokeWidth="3" strokeLinecap="round" /><circle cx="64" cy="20" r="5" fill="#7CC242" /></>,
  library: <><rect x="8" y="6" width="64" height="70" rx="3" fill="#5A3520" />{[0, 1, 2].map((r) => <g key={r}><rect x="12" y={10 + r * 22} width="56" height="18" fill="#2A1710" />{["#5BC8C0", "#D98A4E", "#E9F0F2", "#7CC242", "#FFC145"].map((c, i) => <g key={c} fill={["#5BC8C0", "#D98A4E", "#E9F0F2", "#7CC242", "#FFC145"][(i + r * 2) % 5]}><rect x={15 + i * 10.5} y={17 + r * 22} width="7" height="11" rx="1.5" /><rect x={17 + i * 10.5} y={12 + r * 22} width="3" height="6" /></g>)}</g>)}<path d="M62 8l10 68M68 8l8 68M64 26h7M66 44h8M69 62h7" stroke="#D9A066" strokeWidth="2.5" /></>,
  still: <><path d="M12 76h34" stroke="#2E3642" strokeWidth="6" /><path d="M11 72c-5-22 6-32 18-32s23 10 18 32z" fill="#D98A4E" /><path d="M22 41l3-15h8l3 15z" fill="#C0743C" /><path d="M29 27c0-16 32-14 32 6v14" fill="none" stroke="#D98A4E" strokeWidth="6" strokeLinecap="round" /><rect x="51" y="46" width="21" height="30" rx="3" fill="#8C97A8" /><path d="M54 54h15M54 61h15M54 68h15" stroke="#D98A4E" strokeWidth="3" /><path d="M11 60h36" stroke="#A8602F" strokeWidth="2.5" /></>,
  scarves: <><path d="M6 14h68" stroke="#D9A066" strokeWidth="5" strokeLinecap="round" />{[[COLORS.amber, "#08131F", 22, 40], ["#F2F2E8", "#B3262E", 58, 40]].map(([a, c, x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M0-26v8" stroke="#8792A6" strokeWidth="2" /><path d="M-7-18L-17-11l4 9 5-3v26H8V-5l5 3 4-9L7-18q-7 6-14 0z" fill={a} /><path d="M-2.5-14h5v35h-5z" fill={c} /></g>)}<path d="M14 72h52" stroke="#6B452F" strokeWidth="4" strokeLinecap="round" /></>,
  mugs: <><rect x="6" y="10" width="68" height="62" rx="4" fill="#6B452F" /><path d="M10 39h60M29 14v54M51 14v54" stroke="#4A2E1E" strokeWidth="3" />{[[12, 18], [34, 18], [56, 18], [12, 47], [34, 47], [56, 47]].map(([x, y], k) => <g key={k}><path d={`M${x + 11} ${y + 5}h3v9h-3`} fill="none" stroke="#DDE6F2" strokeWidth="2" /><rect x={x} y={y} width="11" height="18" rx="2" fill={["#DDE6F2", "#F2C94C", "#DDE6F2", "#F2A93B", "#DDE6F2", "#F2C94C"][k]} /><rect x={x - 1} y={y} width="13" height="5" rx="2" fill="#FFF6E0" /></g>)}</>,
  stovewood: <><path d="M40 22V2" stroke="#3B4657" strokeWidth="9" /><rect x="14" y="22" width="52" height="46" rx="6" fill="#26303D" /><rect x="21" y="31" width="38" height="27" rx="4" fill="#0D1B2A" stroke="#8792A6" strokeWidth="2" /><path d="M40 34c7 7 10 11 10 15a10 8 0 0 1-20 0c0-4 4-6 5-10 3 2 4 4 4 6 2-3 2-7 1-11z" fill="#FF7A45" /><path d="M40 45c3 3 5 5 5 7a5 5 0 0 1-10 0c0-2 3-4 5-7z" fill="#F2C94C" /><path d="M21 68v8M59 68v8" stroke="#26303D" strokeWidth="6" /></>,
  boards: <><path d="M12 56v20M68 56v20" stroke="#6B452F" strokeWidth="5" /><rect x="4" y="50" width="72" height="8" rx="3" fill="#D9A066" /><rect x="10" y="40" width="60" height="9" rx="4" fill="#8A5A33" /><path d="M14 40a9 9 0 0 1 18 0z" fill="#F2C94C" /><circle cx="21" cy="36" r="1.5" fill="#B98A1E" /><circle cx="26" cy="37.5" r="1.500" fill="#B98A1E" /><g fill="#E0527A"><circle cx="38" cy="36" r="4.500" /><circle cx="45" cy="37" r="4" /></g><path d="M51 40c0-9 4-9 4 0M57 40c0-12 4-12 4 0" stroke="#8FBF4D" strokeWidth="4" fill="none" /><path d="M60 22h10l-3 11v6h-4v-6z" fill="#F2A93B" opacity="0.9" /></>,
  decks: <><path d="M14 58v18M66 58v18" stroke="#26374C" strokeWidth="5" /><rect x="3" y="32" width="74" height="28" rx="4" fill="#26374C" />{[21, 59].map((x) => <g key={x}><circle cx={x} cy="46" r="12" fill="#05080D" /><circle cx={x} cy="46" r="7.500" fill="none" stroke="#3B4657" strokeWidth="1.500" /><circle cx={x} cy="46" r="3.500" fill={x === 21 ? COLORS.pinkFluo : "#00C8FF"} /></g>)}<path d="M37 39v14M43 39v14" stroke="#8792A6" strokeWidth="2" /><path d="M35 44h4M41 50h4" stroke={COLORS.amber} strokeWidth="3" /><path d="M25 26a15 15 0 0 1 30 0" fill="none" stroke="#DDE6F2" strokeWidth="4" /><rect x="21" y="22" width="8" height="12" rx="3" fill={COLORS.pinkFluo} /><rect x="51" y="22" width="8" height="12" rx="3" fill={COLORS.pinkFluo} /></>,
  cards: <><path d="M40 52v22M26 75h28" stroke="#6B452F" strokeWidth="6" strokeLinecap="round" /><ellipse cx="40" cy="46" rx="35" ry="12" fill="#8A5A33" /><ellipse cx="40" cy="44" rx="31" ry="9.500" fill="#1E6B45" />{[[-20, 24, "#B3262E"], [0, 33, "#10161F"], [20, 42, "#B3262E"]].map(([r, x, c]) => <g key={r} transform={`translate(${x + 4} 32) rotate(${r})`}><rect x="-7" y="-20" width="14" height="21" rx="2" fill="#FFFFFF" stroke="#C9D2DE" /><path d="M0-15c3 3 4 4 4 6a2.200 2.200 0 0 1-4 1 2.200 2.200 0 0 1-4-1c0-2 1-3 4-6z" fill={c} /></g>)}</>,
  armchairs: <><rect x="6" y="26" width="40" height="36" rx="10" fill="#7A4A3A" /><rect x="2" y="42" width="12" height="26" rx="6" fill="#945C48" /><rect x="38" y="42" width="12" height="26" rx="6" fill="#945C48" /><rect x="12" y="50" width="28" height="18" rx="4" fill="#945C48" /><path d="M10 68v7M42 68v7" stroke="#4A2E1E" strokeWidth="4" /><path d="M66 56v18M58 75h16" stroke="#6B452F" strokeWidth="4" strokeLinecap="round" /><ellipse cx="66" cy="54" rx="12" ry="4" fill="#D9A066" /><path d="M56 40l18-3v14l-18 3z" fill="#F2F2E8" /><path d="M59 43l12-2M59 47l5-1M67 45l4-.7M59 50l5-1" stroke="#8792A6" strokeWidth="1.500" /></>,
  trophies: <><rect x="8" y="6" width="64" height="70" rx="4" fill="#6B452F" /><rect x="13" y="11" width="54" height="60" fill="#22344B" /><path d="M13 42h54" stroke="#D9A066" strokeWidth="4" />{[[27, 15, 1, "#F2C94C"], [53, 18, 0.85, "#C9D2DE"], [40, 46, 0.95, "#F2C94C"]].map(([x, y, k, c]) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill={c}><path d="M-8 0H8c0 9-3 13-8 13S-8 9-8 0z" /><path d="M-8 2h-4c0 5 2 7 5 7M8 2h4c0 5-2 7-5 7" fill="none" stroke={c} strokeWidth="2" /><path d="M-1.500 12h3v6h-3z" /><rect x="-6" y="18" width="12" height="5" rx="1" /></g>)}</>,
  banquet: <><path d="M10 52v24M70 52v24" stroke="#6B452F" strokeWidth="6" /><rect x="2" y="46" width="76" height="8" rx="3" fill="#D9A066" /><path d="M8 66h64" stroke="#8A5A33" strokeWidth="5" />{[[10, "#F2A93B"], [56, "#F2A93B"]].map(([x, c]) => <g key={x}><path d={`M${x + 11} 31h4v9h-4`} fill="none" stroke={c} strokeWidth="2.500" /><rect x={x} y="27" width="11" height="19" rx="2" fill={c} /><rect x={x - 1} y="25" width="13" height="6" rx="3" fill="#FFF6E0" /></g>)}<path d="M28 46a12 9 0 0 1 24 0z" fill="#E0A04A" /><path d="M29 41h22" stroke="#7CC242" strokeWidth="3" /><circle cx="40" cy="19" r="9" fill="#F2F2E8" /><path d="M40 14l4 3-1.500 5h-5L36 17z" fill="#0D1B2A" /></>,
  quiz: <><path d="M22 58L14 76M58 58l8 18" stroke="#8A5A33" strokeWidth="5" strokeLinecap="round" /><rect x="5" y="10" width="70" height="50" rx="3" fill="#8A5A33" /><rect x="10" y="15" width="60" height="40" fill="#1E4B3B" /><path d="M33 27a7 7 0 1 1 10 6q-3 2-3 5" fill="none" stroke="#F2F2E8" strokeWidth="4" strokeLinecap="round" /><circle cx="40" cy="45" r="2.600" fill="#F2F2E8" /><path d="M15 24h10M15 31h7M55 24h10M58 31h7M15 47h8M56 47h9" stroke="#8FC7AE" strokeWidth="2" strokeLinecap="round" /></>,
  reading: <><rect x="4" y="8" width="44" height="68" rx="3" fill="#6B452F" />{[14, 36, 58].map((y, r) => <g key={y}><rect x="8" y={y - 2} width="36" height="17" fill="#3A2418" />{["#B3262E", "#F2C94C", "#1F6FA8", "#45B376", "#E0B078"].map((c, k) => <rect key={k} x={10 + k * 6.500} y={y + ((k + r) % 3)} width="5" height={15 - ((k + r) % 3)} fill={["#B3262E", "#F2C94C", "#1F6FA8", "#45B376", "#E0B078"][(k + r * 2) % 5]} />)}</g>)}<path d="M64 34v40M56 75h16" stroke="#C9D2DE" strokeWidth="3" strokeLinecap="round" /><path d="M54 36l4-15h12l4 15z" fill="#F2C94C" /><path d="M54 36h20l3 10H51z" fill="#F2C94C" opacity="0.25" /></>,
  screen: <><path d="M40 60v14M26 75h28" stroke="#26374C" strokeWidth="6" strokeLinecap="round" /><rect x="4" y="14" width="72" height="46" rx="4" fill="#05080D" stroke="#26374C" strokeWidth="3" /><rect x="9" y="19" width="62" height="36" fill="#2F8F5B" /><path d="M40 19v36M9 30h8v14H9M71 30h-8v14h8" stroke="#FFFFFF" strokeWidth="1.5" fill="none" /><circle cx="40" cy="37" r="6" fill="none" stroke="#FFFFFF" strokeWidth="1.5" /><circle cx="52" cy="31" r="2.5" fill="#FFFFFF" /></>,
  foosball: <><path d="M18 52l-5 24M62 52l5 24" stroke={W} strokeWidth="6" /><rect x="10" y="34" width="60" height="20" rx="3" fill={W} /><rect x="14" y="30" width="52" height="10" fill="#2F8F5B" /><path d="M4 42h72M4 48h72" stroke={M} strokeWidth="2.5" />{[24, 40, 56].map((x, i) => <rect key={x} x={x - 2.5} y="26" width="5" height="13" rx="2" fill={i % 2 ? "#00C8FF" : "#FF2C8F"} />)}</>,
  music: <><path d="M16 76V32a24 24 0 0 1 48 0v44z" fill="#7B3FA0" /><path d="M23 62V33a17 17 0 0 1 34 0v29z" fill="#FFC145" /><path d="M28 56V35a12 12 0 0 1 24 0v21z" fill="#2A1740" /><circle cx="40" cy="38" r="8" fill="#FF2C8F" /><circle cx="40" cy="38" r="2.5" fill={CREAM} /><path d="M30 68h20" stroke={COLORS.amber} strokeWidth="4" strokeLinecap="round" /></>,
  photos: <>{[[10, 12, 26, 32], [42, 8, 28, 24], [42, 38, 28, 32], [10, 50, 26, 20]].map(([x, y, w, h]) => <g key={`${x}${y}`}><rect x={x} y={y} width={w} height={h} fill="#D9A066" /><rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} fill="#E8DCC0" /><path d={`M${x + 3} ${y + h - 3}l${(w - 6) / 2} ${-(h - 6) / 1.8} ${(w - 6) / 2} ${(h - 6) / 1.8}z`} fill="#8C7A5C" /></g>)}</>,
  piano: <><rect x="10" y="18" width="60" height="50" rx="3" fill="#26201E" /><rect x="6" y="44" width="68" height="9" rx="2" fill={CREAM} /><path d="M14 44v5M22 44v5M34 44v5M42 44v5M50 44v5M62 44v5" stroke="#26201E" strokeWidth="3" /><path d="M14 53v23M66 53v23" stroke="#26201E" strokeWidth="5" /><rect x="29" y="23" width="22" height="15" fill={CREAM} /><path d="M33 28h14M33 32h14" stroke="#8792A6" strokeWidth="1.5" /></>,
  playroom: <><path d="M8 76h64" stroke="#00C8FF" strokeWidth="6" strokeLinecap="round" /><rect x="12" y="52" width="20" height="20" rx="3" fill="#FF7A59" /><rect x="34" y="52" width="20" height="20" rx="3" fill="#FFC145" /><rect x="23" y="31" width="20" height="20" rx="3" fill="#45B376" /><circle cx="63" cy="64" r="9" fill="#FF2C8F" /><path d="M54 64h18M63 55v18" stroke={CREAM} strokeWidth="2" /></>,
  sofas: <><rect x="6" y="32" width="68" height="30" rx="8" fill="#2F7F8F" /><rect x="4" y="46" width="14" height="24" rx="6" fill="#3E9BAE" /><rect x="62" y="46" width="14" height="24" rx="6" fill="#3E9BAE" /><rect x="17" y="52" width="46" height="18" rx="4" fill="#3E9BAE" /><path d="M40 34v34" stroke="#256573" strokeWidth="2" /><path d="M14 70v6M66 70v6" stroke={W} strokeWidth="5" /></>,
  takeaway: <><rect x="8" y="48" width="64" height="28" rx="3" fill={W} /><rect x="14" y="20" width="52" height="28" fill="#26374C" /><path d="M8 12h64l4 12H4z" fill={CREAM} /><path d="M21 12h12l-2 12H17zM46 12h12l5 12H49z" fill="#FF7A59" /><path d="M24 34h12l-2 14h-8z" fill={CREAM} /><rect x="23" y="31" width="14" height="4" rx="1.5" fill="#6B3A22" /><path d="M46 36h12v12H46z" fill="#D9A066" /></>,
  chargers: <><rect x="26" y="14" width="28" height="62" rx="6" fill="#26374C" /><rect x="31" y="20" width="18" height="18" rx="3" fill={COLORS.amber} /><path d="M41 22l-6 8h4l-1 6 6-8h-4z" fill={NAVY} /><path d="M26 46H14v16M54 46h12v16" fill="none" stroke={M} strokeWidth="3" /><rect x="8" y="60" width="12" height="16" rx="2" fill="#00C8FF" /><rect x="60" y="60" width="12" height="16" rx="2" fill="#FF2C8F" /></>,
};
export const CITY_ART = ART;
const SLOT = [[148, 30], [226, 30], [304, 30], [148, 168], [226, 168], [304, 168]];
const ROOM = { beer: ["#5A2F2A", "#8A5A33", "#B9774A"], wine: ["#3D2740", "#6B4A3A", "#7E4B5E"], coffee: ["#2F4A48", "#A67B52", "#C79A6B"], spirits: ["#1F3345", "#5B4636", "#3F6B72"] };
const BOTTLES = { beer: ["#F2A93B", "#B9654A", "#FFD36B", "#6E3326", "#F2A93B"], wine: ["#A3274B", "#3E7A4E", "#E8DCA0", "#A3274B", "#3E7A4E"], spirits: ["#5BC8C0", "#D98A4E", "#E9F0F2", "#B9654A", "#7CC242"] };
const Person = ({ x, hair, shirt, skin = "#E8B58C" }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-15 172v-14a12 12 0 0 1 12-12h6a12 12 0 0 1 12 12v14z" fill={shirt} />
    <circle cy="132" r="11" fill={skin} />
    <path d="M-11 131a11 11 0 0 1 22 0c-4-4-18-4-22 0z" fill={hair} />
  </g>
);
const LOOK = { specialist: { hair: "#8A4B22", shirt: CREAM }, host: { hair: "#1F1A18", shirt: "#FF7A59", skin: "#B97A52" }, manager: { hair: "#C9A35B", shirt: "#3A4B63" } };
export function ThemeScene({ b, slot, onSlot, team, onTeam, visit = false, cash = 0, beer = null, now = 0 }) {
  const match = b.district === "stadium" && !visit ? liveMatch(now) : null;
  const mine = !!beer && beer.styles.some((s) => selling(s, now)); // ma bière prend la planche du bas
  const hired = hiredIn(b);
  const spots = { 0: [70], 1: [48, 92], 2: [34, 70, 106] }[hired.length];
  const [wall, floor, desk] = ROOM[b.theme];
  return (
    <svg viewBox="0 0 390 270" style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label={THEME[b.theme].name}>
      <rect width="390" height="270" fill={wall} />
      <rect y="214" width="390" height="56" fill={floor} />
      <path d="M0 232h390M0 251h390" stroke="#000" opacity="0.14" strokeWidth="2" />
      <rect x="18" y="46" width="104" height="7" rx="2" fill="#D9A066" />
      <rect x="18" y="92" width="104" height="7" rx="2" fill="#D9A066" />
      {mine && <BeerShelf beer={beer} now={now} x={16} y={55} width={108} high={34} plank={false} on={slot === "beer"} onSelect={() => onSlot("beer")} />}
      {[0, 1, 2, 3, 4].map((i) => (mine ? [22] : [22, 68]).map((y) => (b.theme === "coffee" ? (
        <path key={`${i}${y}`} d={`M${23 + i * 20} ${y + 10}h13v9a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5z`} fill={[CREAM, "#E0B078", "#45B376", CREAM, "#FF7A59"][i]} />
      ) : (
        <g key={`${i}${y}`} fill={BOTTLES[b.theme][i]}>
          <rect x={24 + i * 20} y={y + 6} width="11" height="18" rx="3" />
          <rect x={27 + i * 20} y={y} width="5" height="9" />
        </g>
      ))))}
      <g data-city-team={hired.length} role="button" tabIndex="0" aria-label={`Équipe, ${hired.length} sur ${POSTS}`} onClick={onTeam} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTeam()} style={{ cursor: "pointer", outline: "none" }}>
        <rect x="6" y="106" width="128" height="132" fill="transparent" />
        <Person x={spots[0]} hair="#3A2418" shirt={THEME_COLOR[b.theme]} />
        {hired.map((r, i) => <Person key={r} x={spots[i + 1]} {...LOOK[r]} />)}
        <rect x="14" y="174" width="112" height="62" rx="4" fill={desk} />
        <rect x="8" y="166" width="124" height="12" rx="4" fill="#E0B078" />
        <rect x="22" y="191" width="96" height="28" rx="9" fill={NAVY} stroke={team || (!visit && hired.length < POSTS) ? GREEN : COLORS.paperAlt} strokeWidth="2" />
        <text x="70" y="210" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="700" fill={CREAM}>Équipe {hired.length} / {POSTS}</text>
      </g>
      {SLOT.map(([x, y], i) => {
        const id = b.slots[i];
        const on = slot === i;
        if (visit && !id) return null;
        // Avec une flèche, c'est elle qu'on touche. Sans flèche, l'objet reste touchable : on doit pouvoir le revendre.
        const up = id && !visit && itemPrice(b, id) !== null && cash >= itemPrice(b, id);
        const touch = up ? {} : { role: "button", tabIndex: "0", "aria-label": id ? `${CITY_OBJECT[id].name}, niveau ${cityLevel(b, id)}` : `Place ${i + 1}, libre`, onClick: () => onSlot(i), onKeyDown: (e) => (e.key === "Enter" || e.key === " ") && onSlot(i) };
        return (
          <g key={i} data-city-slot={i} {...touch} transform={`translate(${x} ${y - 4})`} style={{ cursor: up ? undefined : "pointer", outline: "none" }}>
            <rect x="0" y="-8" width="70" height="102" rx="10" fill={on ? "#FFFFFF" : NAVY} opacity={on ? 0.18 : id ? 0 : 0.5} />
            {id ? (
              <>
                <g transform="translate(1 2) scale(0.85)">{ART[id]}</g>
                {visit && Array.from({ length: CITY_MAX_LEVEL }, (_, k) => <circle key={k} cx={15 + k * 10} cy="81" r="3.6" fill={k < cityLevel(b, id) ? GREEN : NAVY} opacity={k < cityLevel(b, id) ? 1 : 0.55} />)}
                {up && !on && <UpArrow x={61} y={1} label={CITY_OBJECT[id].name} onClick={() => onSlot(i)} />}
              </>
            ) : (
              <>
                <rect x="0" y="-8" width="70" height="102" rx="10" fill="none" stroke={on ? GREEN : CREAM} strokeWidth="2" strokeDasharray="7 6" />
                <path d="M35 34v18M26 43h18" stroke={GREEN} strokeWidth="4" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      })}
      {match && <Fans />}
      {match && (
        <g data-bar-board pointerEvents="none">
          <rect x="196" y="127" width="136" height="27" rx="6" fill="#05080D" stroke={COLORS.pinkFluo} strokeWidth="2" />
          <text x="264" y="146" textAnchor="middle" fontFamily="'Urbanist', sans-serif" fontSize="16" fontWeight="900" fill={CREAM}>{match.home.short} {scoreAt(match, now) ? scoreAt(match, now).join(" - ") : "-"} {match.away.short}</text>
        </g>
      )}
    </svg>
  );
}

// Pourquoi un objet rapporte plus ici.
const likes = (p) => (p === "colleagues" ? "Plaît à l'after-work" : `Plaît aux ${PUBLICS[p]}`);
export const why = (b, id) => {
  const x = boosts(b, id);
  const o = CITY_OBJECT[id];
  if (x.theme || x.people) return { good: true, text: `${x.theme ? THEME[b.theme].name : likes(o.people)}, + 50 %` };
  return { good: false, text: likes(o.people) };
};
// L'équipe : 3 profils pour 2 postes.
export const SKILL = { specialist: "Objets du thème : + 30 %", host: "Autres objets : + 30 %", manager: "Tous : + 10 %, caisse + 6 h" };
function TeamPanel({ bar, b, onHire, onDismiss, onRename }) {
  const hired = hiredIn(b);
  const dismiss = async (r) => {
    if (await askConfirm({ title: `Te séparer de ${b.crew[r] || roleName(b.theme, r)} ?`, message: "Son poste redevient libre.\nLe prix payé n'est pas rendu.", confirmLabel: "Me séparer" })) onDismiss(r);
  };
  return CREW_IDS.map((r) => {
    const here = hired.includes(r);
    const sales = crewSales(b, r);
    const { wage, price } = CREW[r];
    const profit = sales - wage;
    const open = canHireCity(b, r);
    const blocked = hired.length >= POSTS ? "Équipe complète" : profit <= 0 ? "Pas encore rentable" : null;
    return (
      <div key={r} data-city-role={r} style={{ background: COLORS.surface, border: `2px solid ${here ? GREEN : COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 14px", marginBottom: "8px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "2px", fontWeight: 700, fontSize: "15px" }}>
              <span>{here && b.crew[r] ? `${b.crew[r]}, ${roleName(b.theme, r).toLowerCase()}` : roleName(b.theme, r)}</span>
              {here && !b.crew[r] && <button type="button" aria-label="Donner un prénom" title="Donner un prénom" onClick={() => onRename(r)} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "inline-flex" }}><NavIcon name="pencil" size={15} color={COLORS.inkSoft} /></button>}
            </div>
            <div style={{ ...small, marginTop: "2px" }}>{SKILL[r]}</div>
            <div style={{ ...small, marginTop: "2px" }}>Rapporte {fmt(sales)}, coûte {wage}</div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div data-city-profit={profit} style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "18px", lineHeight: 1.1, color: profit > 0 ? GREEN : COLORS.pinkFluo }}>{profit > 0 ? "+" : "−"} {fmt(Math.abs(profit))}</div>
            <div style={{ ...small, fontSize: "12px" }}>Fizz par heure</div>
            {here && <button type="button" data-city-dismiss={r} aria-label="Te séparer de cette personne" title="Te séparer de cette personne" onClick={() => dismiss(r)} style={{ background: "none", border: "none", padding: "6px", margin: "4px -6px -6px 0", cursor: "pointer", display: "inline-flex" }}><NavIcon name="x" size={17} color={COLORS.inkSoft} /></button>}
          </div>
        </div>
        {!here && (open ? <div style={{ marginTop: "10px" }}><MoneyButton data-city-hire={r} price={price} cash={bar.cash} label="Engager" onClick={() => onHire(r)} /></div> : <div style={{ ...small, fontWeight: 700, marginTop: "8px" }}>{blocked}</div>)}
      </div>
    );
  });
}
// Un objet à acheter : son dessin, pourquoi il rapporte ici, son prix. Grisé s'il est trop cher.
export function ItemCard({ b, o, cash, selected = false, onClick }) {
  const p = itemPrice(b, o.id);
  const ok = cash >= p;
  const w = why(b, o.id);
  return (
    <button type="button" data-city-item={o.id} aria-pressed={selected} disabled={!ok} onClick={onClick} style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "12px", background: COLORS.surface, border: `2px solid ${selected ? GREEN : COLORS.paperAlt}`, borderRadius: "12px", padding: "8px 14px 8px 10px", marginBottom: "8px", color: COLORS.ink, cursor: ok ? "pointer" : "default", textAlign: "left", fontFamily: "'Work Sans', sans-serif" }}>
      <svg width="42" height="42" viewBox="0 0 80 80" aria-hidden="true" style={{ flexShrink: 0, opacity: ok ? 1 : 0.5 }}>{ART[o.id]}</svg>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 700, fontSize: "14.5px" }}>{o.name}</span>
        <span style={{ display: "block", fontSize: "12.5px", color: w.good ? GREEN : COLORS.inkSoft, marginTop: "2px" }}>{w.text}</span>
      </span>
      <span style={{ textAlign: "right", flexShrink: 0 }}>
        <span style={{ display: "block", fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: ok ? GREEN : COLORS.inkSoft }}><Fizz n={p} /></span>
        <span style={{ display: "block", ...small, fontSize: "12px" }}>+ {fmt(itemSales(b, o.id, 1))} / h</span>
      </span>
    </button>
  );
}
// Les objets pour une place vide : ceux qui plaisent ici d'abord, les autres derrière un « + » (la liste est longue depuis les nouveaux publics).
function Catalogue({ b, cash, onPick }) {
  const [all, setAll] = useState(false);
  const free = catalogue(b.theme).filter((o) => cityLevel(b, o.id) === 0).sort((x, y) => itemPrice(b, x.id) - itemPrice(b, y.id));
  const good = free.filter((o) => why(b, o.id).good);
  const rest = free.filter((o) => !why(b, o.id).good);
  const card = (o) => <ItemCard key={o.id} b={b} o={o} cash={cash} onClick={() => onPick(o.id)} />;
  return (
    <>
      {good.map(card)}
      {rest.length > 0 && !all && good.length > 0 ? <QuietButton data-city-others={rest.length} onClick={() => setAll(true)}>Les autres objets <span style={{ color: GREEN }}>+ {rest.length}</span></QuietButton> : rest.map(card)}
    </>
  );
}
export function ThemeBar({ trouble = null, match = null, group, bar, b, now, pending, full, onBuy, onSellItem, onCollect, onHire, onDismiss, onRename }) {
  const [slot, setSlot] = useState(null);
  const [team, setTeam] = useState(false);
  const id = slot === null ? null : b.slots[slot];
  const price = id ? itemPrice(b, id) : null;
  const lvl = id ? cityLevel(b, id) : 0;
  const refund = id ? itemRefund(b, id) : 0;
  const fit = fitOf(b.theme, b.district);
  const sell = async () => {
    if (!(await askConfirm({ title: `Revendre ${CITY_OBJECT[id].name} ?`, message: `Tu récupères ${fmt(refund)} Fizz, la moitié de son prix.\nLa place redevient libre.`, confirmLabel: "Revendre" }))) return;
    onSellItem(id);
    setSlot(null);
  };
  const beerOn = slot === "beer" && beerRate(bar.city.beer, now) > 0;
  const bubble = beerOn ? <BubbleHead name={bar.city.beer.name} side={<BeerGain n={beerRate(bar.city.beer, now, b.id)} />} lines={beerLines(bar.city.beer, now, group)} /> : id && (
    <>
      <BubbleHead
        name={CITY_OBJECT[id].name}
        side={<Dots n={lvl} max={CITY_MAX_LEVEL} label={`Niveau ${lvl} sur ${CITY_MAX_LEVEL}`} />}
        lines={[`Rapporte ${fmt(itemSales(b, id, lvl))} Fizz / h${price !== null ? `, puis ${fmt(itemSales(b, id, lvl + 1))}` : ""}`, <span key="why" style={{ color: why(b, id).good ? GREEN : COLORS.inkSoft }}>{why(b, id).text}</span>]}
      />
      {price === null ? <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14px", color: GREEN }}>Niveau maximum</div> : <MoneyButton data-city-up={price} price={price} cash={bar.cash} label="Améliorer" onClick={() => onBuy(id, slot)} />}
      <QuietButton data-city-refund={refund} onClick={sell}>Revendre pour <span style={{ color: GREEN }}><Fizz n={refund} size={15} /></span></QuietButton>
    </>
  );
  return (
    <>
      <SceneBubble target={beerOn ? `[data-bar-zone="beer"]` : id ? `[data-city-slot="${slot}"]` : null} bubble={bubble} onClose={() => setSlot(null)}><ThemeScene b={b} beer={bar.city.beer} now={now} cash={bar.cash} slot={slot} team={team} onTeam={() => { setSlot(null); setTeam(!team); }} onSlot={(i) => { setTeam(false); setSlot(slot === i ? null : i); }} /></SceneBubble>
      <div style={{ minHeight: "122px", paddingTop: "14px" }}>
        {team ? (
          <TeamPanel bar={bar} b={b} onHire={onHire} onDismiss={onDismiss} onRename={onRename} />
        ) : slot !== null && slot !== "beer" && !id ? (
          <Catalogue b={b} cash={bar.cash} onPick={(id) => onBuy(id, slot)} />
        ) : (
          <>
            <div style={{ ...small, display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginBottom: "10px", color: full ? COLORS.pinkFluo : COLORS.inkSoft, fontWeight: full ? 700 : 400 }}>
              {full ? "La caisse est pleine !" : <><Dots n={fit} max={3} label={FIT_TEXT[fit]} />{FIT_TEXT[fit]}, {placed(b).length} place{placed(b).length > 1 ? "s" : ""} sur {PLACES}<Help about="Les bars à thème" size={15} /></>}
            </div>
            <BarEffects b={b} now={now} />
            {match}
            <PrimaryButton onClick={onCollect} disabled={pending < 1} style={{ width: "100%" }}><span data-city-pending={pending}>{pending < 1 ? (barRate(b) < 0 ? "Ce bar perd de l'argent" : "La caisse se remplit") : <>Encaisser <Fizz n={pending} /></>}</span></PrimaryButton>
            {trouble}
          </>
        )}
      </div>
    </>
  );
}
