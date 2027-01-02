// ============================================================
// BarLife (BibaPlay) : le dessin de la Salle de jeux (idée de Mehdi, 2026-12-31) : kicker, flipper, billard, borne d'arcade.
// Même principe que la pièce Bar (BarLifeScenes.jsx) : du SVG, l'aspect dépend du niveau, chaque jeu se touche.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { levelOf, priceOf } from "../barLife.js";
import { Person, Zone } from "./BarLifeScenes.jsx";

const GREEN = COLORS.amber;
const PINK = COLORS.pinkFluo;
const GOLD = "#F2C94C";
const DARK = "#0D1B2A";
const range = (n) => Array.from({ length: n }, (_, i) => i);

const ZONES = {
  arcade: [34, 112, 78, 166],
  pinball: [262, 112, 98, 172],
  kicker: [18, 296, 178, 122],
  pool: [206, 306, 174, 112],
};

function Kicker({ lvl }) {
  const rods = lvl >= 2 ? 6 : 4;
  return (
    <g>
      <path d="M44 366v44M170 366v44" stroke={lvl >= 4 ? "#C9D3E0" : "#4E3222"} strokeWidth="9" />
      <path d="M42 326h130l12 26H30z" fill="#1E7A46" />
      <path d="M107 326v26M96 339h22" stroke="#F2F2E8" strokeWidth="1.500" opacity="0.7" />
      <path d="M30 352h154v24H30z" fill={lvl >= 5 ? GOLD : lvl >= 3 ? "#A56A41" : "#7A4E33"} />
      <path d="M42 326h130l12 26M42 326l-12 26" fill="none" stroke={lvl >= 5 ? GOLD : "#D9A066"} strokeWidth="4" strokeLinejoin="round" />
      {range(rods).map((i) => {
        const x = 50 + (i * 114) / (rods - 1);
        const color = i % 2 ? "#00A5D6" : PINK;
        return (
          <g key={i}>
            <path d={`M${x} 320l${(x - 107) * 0.12} 44`} stroke="#C9D3E0" strokeWidth="2.500" />
            <rect x={x - 4 + (x - 107) * 0.03} y="326" width="7" height="11" rx="2.500" fill={color} />
            <rect x={x - 4 + (x - 107) * 0.08} y="340" width="7" height="11" rx="2.500" fill={color} />
            <circle cx={x + (x - 107) * 0.12} cy="365" r="4" fill={DARK} />
          </g>
        );
      })}
      {lvl >= 3 && <circle cx="112" cy="345" r="3.500" fill="#F2F2E8" />}
      {lvl >= 4 && <path d="M36 380h142" stroke={GREEN} strokeWidth="3" />}
    </g>
  );
}

function Pinball({ lvl }) {
  return (
    <g>
      {lvl >= 3 && <circle cx="311" cy="180" r="66" fill={PINK} opacity="0.12" />}
      <path d="M284 246v32M338 246v32" stroke="#C9D3E0" strokeWidth="6" />
      <rect x="276" y="122" width="70" height="58" rx="6" fill={lvl >= 5 ? GOLD : "#6B4FA0"} />
      <rect x="282" y="128" width="58" height="46" rx="3" fill={DARK} />
      <path d="M311 132l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill={lvl >= 2 ? GOLD : "#5B6880"} />
      <path d="M284 180h54l10 56H274z" fill={lvl >= 2 ? "#00A5D6" : "#35506B"} />
      <path d="M274 236h74v18h-74z" fill={lvl >= 5 ? GOLD : "#6B4FA0"} />
      <circle cx="300" cy="196" r="5" fill={PINK} />
      <circle cx="321" cy="196" r="5" fill={GOLD} />
      <circle cx="310" cy="208" r="5" fill={GREEN} />
      <path d="M296 224l12 5M326 224l-12 5" stroke="#F2F2E8" strokeWidth="4" strokeLinecap="round" />
      {lvl >= 4 && range(5).map((i) => <circle key={i} cx={283 + i * 14} cy="118" r="3.500" fill={i % 2 ? GREEN : GOLD} />)}
    </g>
  );
}

function Pool({ lvl }) {
  const balls = [["#F2C94C", 262, 351], [PINK, 296, 345], ["#00A5D6", 318, 355], ["#F27A45", 340, 347], ["#6B4FA0", 280, 358], ["#F2F2E8", 240, 354]].slice(0, 2 + lvl);
  return (
    <g>
      <path d="M226 378v32M360 378v32" stroke={lvl >= 4 ? "#C9D3E0" : "#4E3222"} strokeWidth="10" />
      <path d="M232 338h122l16 28H216z" fill={lvl >= 3 ? "#1C5FA8" : "#1E7A46"} />
      <path d="M232 338h122l16 28H216z" fill="none" stroke={lvl >= 5 ? GOLD : lvl >= 2 ? "#A56A41" : "#7A4E33"} strokeWidth="7" strokeLinejoin="round" />
      <path d="M212 368h162v14H212z" fill={lvl >= 5 ? GOLD : lvl >= 2 ? "#A56A41" : "#7A4E33"} />
      {[[232, 338], [293, 337], [354, 338], [217, 366], [293, 367], [369, 366]].map(([x, y]) => <circle key={x + "-" + y} cx={x} cy={y} r="4" fill={DARK} />)}
      {balls.map(([c, x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={c} />)}
      {lvl >= 2 && <path d="M208 330l28 22" stroke="#D9A066" strokeWidth="3.500" strokeLinecap="round" />}
      {lvl >= 4 && <path d="M222 388h142" stroke={GREEN} strokeWidth="3" />}
    </g>
  );
}

function Arcade({ lvl }) {
  return (
    <g>
      {lvl >= 3 && <circle cx="73" cy="180" r="62" fill={GREEN} opacity="0.1" />}
      <path d="M42 122h62v44l-6 10v26l8 12v58H42z" fill={lvl >= 5 ? GOLD : lvl >= 2 ? PINK : "#7A1F36"} />
      <rect x="48" y="128" width="50" height="12" rx="3" fill={lvl >= 4 ? GREEN : GOLD} />
      <rect x="49" y="146" width="46" height="36" rx="3" fill={DARK} />
      {/* un petit jeu inventé : des bulles à attraper avec un verre */}
      <circle cx="59" cy="155" r="3" fill={GREEN} />
      <circle cx="73" cy="163" r="3" fill={GOLD} />
      {lvl >= 2 && <circle cx="86" cy="154" r="3" fill="#00A5D6" />}
      <path d="M67 170h12l-2 9h-8z" fill="#F2F2E8" />
      <path d="M46 202h56l4 12H42z" fill={DARK} />
      <path d="M59 208v-9" stroke="#C9D3E0" strokeWidth="3" />
      <circle cx="59" cy="198" r="4" fill={PINK} />
      <circle cx="80" cy="207" r="3.500" fill={GREEN} />
      <circle cx="91" cy="207" r="3.500" fill={GOLD} />
      <rect x="62" y="232" width="24" height="18" rx="3" fill={DARK} />
    </g>
  );
}

// `onPlay(id)` : toucher un jeu installé ouvre sa partie (le billard : The Pool Game ; le flipper : The Pinball Game).
export function GamesRoomScene({ onPlay, bar, selected, onSelect, names, available }) {
  const L = (id) => levelOf(bar, id);
  const playing = (id, label) => ({ "data-bar-play": id, role: "button", tabIndex: 0, "aria-label": label, onClick: () => onPlay(id), onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPlay(id); } }, style: { cursor: "pointer", outline: "none" } });
  const total = ["kicker", "pinball", "pool", "arcade"].reduce((n, id) => n + L(id), 0);
  const wall = total >= 14 ? "#2B2560" : total >= 7 ? "#262A55" : "#22304A";
  return (
    <svg viewBox="0 0 390 430" style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label="La Salle de jeux">
      <g onClick={() => onSelect(null)} data-bar-decor>
        <rect width="390" height="430" fill={wall} />
        <rect y="236" width="390" height="50" fill={DARK} opacity="0.35" />
        <rect y="284" width="390" height="146" fill="#3A3F5C" />
        {range(4).map((r) => range(5).map((c) => (r + c) % 2 === 0 && <rect key={`${r}-${c}`} x={c * 78} y={284 + r * 36.5} width="78" height="36.500" fill="#454B6B" />))}
        <rect x="120" y="44" width="150" height="38" rx="10" fill={DARK} stroke={PINK} strokeWidth="2.500" />
        <text x="195" y="69" textAnchor="middle" fontFamily="'Urbanist', sans-serif" fontWeight="900" fontSize="19" fill={PINK}>Salle de jeux</text>
        {[70, 320].map((x) => (
          <g key={x}>
            <path d={`M${x} 0v18`} stroke={DARK} strokeWidth="2" />
            <path d={`M${x - 15} 30a15 13 0 0 1 30 0z`} fill={total >= 7 ? GREEN : GOLD} />
            <circle cx={x} cy="30" r="36" fill={total >= 7 ? GREEN : GOLD} opacity="0.1" />
          </g>
        ))}
        {/* affiches au mur */}
        <path d="M140 118h40v54h-40z" fill="#F27A45" />
        <circle cx="160" cy="142" r="12" fill="#F2F2E8" />
        <path d="M196 118h40v54h-40z" fill="#2BA35A" />
        <path d="M206 160l10-28 10 28z" fill={GOLD} />
      </g>
      {L("arcade") > 0 && <Arcade lvl={L("arcade")} />}
      {L("arcade") >= 2 && <Person x={124} y={278} who={2} s={1.3} />}
      {L("pinball") > 0 && <g {...playing("pinball", "Jouer au flipper")}><Pinball lvl={L("pinball")} /></g>}
      {L("pinball") >= 2 && <Person x={252} y={280} who={4} s={1.3} />}
      {/* les joueurs derrière les tables, plus nombreux à chaque niveau */}
      {range(Math.min(3, Math.ceil(L("kicker") / 2))).map((i) => <Person key={i} x={[78, 140, 109][i]} y={332} who={[1, 0, 3][i]} s={1.2} />)}
      {range(Math.min(2, Math.floor(L("pool") / 2))).map((i) => <Person key={i} x={[318, 266][i]} y={344} who={[6, 5][i]} s={1.2} />)}
      {L("kicker") > 0 && <Kicker lvl={L("kicker")} />}
      {L("pool") > 0 && <g {...playing("pool", "Jouer au billard")}><Pool lvl={L("pool")} /></g>}
      {Object.entries(ZONES).map(([id, box]) => {
        const empty = L(id) === 0;
        if (empty && !available(id)) return null;
        return <Zone key={id} id={id} box={box} free={empty} on={selected === id} label={names(id)} onSelect={onSelect} price={priceOf(bar, id)} cash={bar.cash} up />;
      })}
    </svg>
  );
}
