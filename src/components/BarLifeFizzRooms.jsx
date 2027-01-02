// ============================================================
// BarLife (BibaPlay) : les dessins des deux pièces ouvertes avec des Fizz, la Terrasse et la Cuisine (2026-12-31).
// Même principe que la pièce Bar (BarLifeScenes.jsx) : du SVG, l'aspect dépend du niveau, chaque objet se touche. La personne de la pièce : zone `crew_terrace` / `crew_kitchen`.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { ROOM_STAFF, levelOf, priceOf } from "../barLife.js";
import { Crew, Person, Zone } from "./BarLifeScenes.jsx";

const GREEN = COLORS.amber;
const PINK = COLORS.pinkFluo;
const GOLD = "#F2C94C";
const DARK = "#0D1B2A";
const range = (n) => Array.from({ length: n }, (_, i) => i);

function Zones({ zones, bar, selected, onSelect, names, available, room, crewZone, hiring }) {
  const hired = bar.crew[room] !== undefined;
  const id = `crew_${room}`;
  return (
    <>
      {Object.entries(zones).map(([key, box]) => {
        const empty = levelOf(bar, key) === 0;
        if (empty && !available(key)) return null;
        return <Zone key={key} id={key} box={box} free={empty} on={selected === key} label={names(key)} onSelect={onSelect} price={priceOf(bar, key)} cash={bar.cash} up />;
      })}
      {(hired || hiring) && <Zone id={id} box={crewZone} free={!hired} on={selected === id} label={names(id)} onSelect={onSelect} price={ROOM_STAFF[room].price} cash={bar.cash} />}
    </>
  );
}

const TERRACE = { parasols: [16, 142, 230, 146], lights: [16, 22, 358, 62], decktables: [16, 296, 230, 118], brazier: [300, 312, 80, 104] };
export function TerraceScene(props) {
  const { bar, onSelect } = props;
  const L = (id) => levelOf(bar, id);
  const total = Object.keys(TERRACE).reduce((n, id) => n + L(id), 0);
  const night = total >= 12;
  const places = range(L("decktables") >= 3 ? 2 : L("decktables") ? 1 : 0).map((i) => 76 + i * 114);
  const top = L("decktables") >= 5 ? GOLD : L("decktables") >= 2 ? "#F2F2E8" : "#C9A27A";
  return (
    <svg viewBox="0 0 390 430" style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label="La Terrasse">
      <g onClick={() => onSelect(null)} data-bar-decor>
        <rect width="390" height="430" fill={night ? "#1B2350" : "#2F7FA8"} />
        <circle cx="318" cy="118" r="20" fill={night ? "#F2F2E8" : GOLD} />
        {night && [[40, 110], [96, 128], [170, 104], [236, 122], [268, 150]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.800" fill="#F2F2E8" />)}
        <path d="M0 214Q70 150 150 200T300 184T390 196V270H0z" fill={night ? "#143A34" : "#2B7A50"} />
        <rect y="240" width="390" height="34" fill={night ? "#2A3F78" : "#5BB4D6"} />
        <path d="M30 252h40M150 260h52M280 250h46" stroke="#F2F2E8" strokeWidth="2" opacity="0.5" />
        <rect y="272" width="390" height="158" fill="#A8794E" />
        <path d="M0 272h390M0 296h390M0 324h390M0 356h390M0 392h390" stroke="#8F6440" strokeWidth="2" />
        <path d="M0 250h390M0 268h390" stroke={DARK} strokeWidth="3" />
        {range(9).map((i) => <path key={i} d={`M${10 + i * 46} 246v28`} stroke={DARK} strokeWidth="4" />)}
      </g>
      {/* guirlande lumineuse */}
      {L("lights") > 0 && (
        <g>
          <path d="M20 90V30M370 90V30" stroke={DARK} strokeWidth="4" />
          {range(L("lights") >= 4 ? 2 : 1).map((r) => (
            <g key={r}>
              <path d={`M20 ${32 + r * 20}Q108 ${72 + r * 20} 195 ${32 + r * 20}Q282 ${72 + r * 20} 370 ${32 + r * 20}`} fill="none" stroke={DARK} strokeWidth="2" />
              {range(L("lights") >= 2 ? 11 : 6).map((i, _, a) => {
                const t = (i + 0.5) / a.length;
                const x = 20 + 350 * t;
                const u = (t * 2) % 1;
                const y = 29 + r * 20 + 80 * u * (1 - u); // les ampoules suivent les deux creux du fil
                const c = L("lights") >= 3 ? [GREEN, PINK, GOLD, "#00A5D6"][i % 4] : GOLD;
                return (
                  <g key={i}>
                    <circle cx={x} cy={y + 5} r="11" fill={c} opacity="0.16" />
                    <circle cx={x} cy={y + 5} r={L("lights") >= 5 ? 6 : 4.5} fill={c} />
                  </g>
                );
              })}
            </g>
          ))}
        </g>
      )}
      {/* tables, parasols et clients */}
      {places.map((x, i) => (
        <g key={x}>
          <path d={`M${x - 46} 372h22M${x - 43} 372v34M${x - 27} 372v34M${x + 24} 372h22M${x + 27} 372v34M${x + 43} 372v34`} stroke={L("decktables") >= 4 ? GREEN : "#5B6880"} strokeWidth="4" />
          <Person x={x - 35} y={372} who={i ? 0 : 1} s={1.15} />
          {L("decktables") >= 2 && <Person x={x + 35} y={372} who={i ? 3 : 4} s={1.15} />}
          <path d={`M${x} 352v54M${x - 15} 408h30`} stroke={DARK} strokeWidth="5" />
          <rect x={x - 25} y="342" width="50" height="8" rx="4" fill={top} />
          <path d={`M${x - 14} 342v-13h7v13zM${x + 7} 342v-13h7v13z`} fill={i ? "#F27A45" : GOLD} />
        </g>
      ))}
      {L("parasols") > 0 && (places.length ? places : [76]).slice(0, L("parasols") >= 3 ? 2 : 1).map((x, i) => {
        const c = L("parasols") >= 2 ? [PINK, "#00A5D6"][i] : "#C9A27A";
        return (
          <g key={x}>
            <path d={`M${x} 190v152`} stroke="#F2F2E8" strokeWidth="4" />
            <path d={`M${x - 54} 222Q${x} 128 ${x + 54} 222z`} fill={c} />
            {L("parasols") >= 2 && <path d={`M${x - 18} 222Q${x - 16} 172 ${x} 172Q${x + 16} 172 ${x + 18} 222z`} fill="#F2F2E8" />}
            {L("parasols") >= 5 && range(7).map((k) => <circle key={k} cx={x - 48 + k * 16} cy="226" r="4" fill={GOLD} />)}
            {L("parasols") >= 4 && <circle cx={x} cy="170" r="5" fill={GREEN} />}
          </g>
        );
      })}
      {/* brasero */}
      {L("brazier") > 0 && (
        <g transform="translate(22 0)">
          {L("brazier") >= 2 && <circle cx="318" cy="352" r="50" fill="#F27A45" opacity="0.18" />}
          <path d="M300 384l-8 26M336 384l8 26M318 386v26" stroke={DARK} strokeWidth="5" />
          <path d={`M318 ${L("brazier") >= 3 ? 318 : 334}q22 26 14 44h-28q-8-18 14-44z`} fill="#F27A45" />
          <path d="M318 344q11 14 7 22h-14q-4-8 7-22z" fill={GOLD} />
          <path d="M288 364h60q-4 24-30 24t-30-24z" fill={L("brazier") >= 5 ? GOLD : L("brazier") >= 4 ? "#5B6880" : DARK} />
        </g>
      )}
      {bar.crew.terrace !== undefined && <Crew x={272} y={318} skin="#E9B48C" hair="#B5432B" long tray />}
      <Zones {...props} zones={TERRACE} room="terrace" crewZone={[246, 240, 52, 104]} />
    </svg>
  );
}

const KITCHEN = { stove: [14, 172, 92, 134], fryer: [110, 186, 58, 120], oven: [240, 166, 74, 140], fridge: [318, 104, 64, 202] };
const PLATES = [GOLD, "#B5432B", "#2BA35A", "#F27A45", PINK];
export function KitchenScene(props) {
  const { bar, onSelect } = props;
  const L = (id) => levelOf(bar, id);
  const total = Object.keys(KITCHEN).reduce((n, id) => n + L(id), 0);
  const steel = (id) => (L(id) >= 5 ? GOLD : L(id) >= 3 ? "#DCE4EC" : "#8792A6");
  return (
    <svg viewBox="0 0 390 430" style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label="La Cuisine">
      <g onClick={() => onSelect(null)} data-bar-decor>
        <rect width="390" height="430" fill={total >= 12 ? "#2F7F78" : "#3D5F78"} />
        <path d={range(8).map((i) => `M0 ${34 + i * 34}h390`).join("") + range(9).map((i) => `M${38 + i * 40} 0v304`).join("")} stroke="#F2F2E8" strokeWidth="1.500" opacity="0.16" />
        <rect y="304" width="390" height="126" fill="#59606E" />
        {range(3).map((r) => range(7).map((c) => (r + c) % 2 === 0 && <rect key={`${r}-${c}`} x={c * 56} y={304 + r * 42} width="56" height="42" fill="#666E7D" />))}
        {/* étagère d'épices et ustensiles */}
        <rect x="24" y="86" width="150" height="5" fill="#D9A066" />
        {range(7).map((i) => <rect key={i} x={32 + i * 20} y={66 + (i % 2) * 4} width="12" height={20 - (i % 2) * 4} rx="2" fill={["#B5432B", GOLD, "#2BA35A", "#F27A45"][i % 4]} />)}
        <path d="M196 60h104" stroke="#C9D3E0" strokeWidth="4" />
        <path d="M212 60v34M238 60v24M266 60v34" stroke="#C9D3E0" strokeWidth="3" />
        <circle cx="212" cy="102" r="10" fill="#C9D3E0" />
        <path d="M230 84h16v20h-16z" fill="#C9D3E0" />
        <circle cx="266" cy="104" r="12" fill={DARK} />
      </g>
      {/* fourneau */}
      {L("stove") > 0 && (
        <g>
          <rect x="18" y="222" width="84" height="82" rx="4" fill={steel("stove")} />
          <rect x="27" y="248" width="66" height="42" rx="4" fill={DARK} />
          {L("stove") >= 2 && <rect x="33" y="254" width="54" height="30" rx="3" fill="#F27A45" opacity="0.8" />}
          {range(4).map((i) => <circle key={i} cx={30 + i * 20} cy="236" r="4" fill={i % 2 ? PINK : DARK} />)}
          <path d="M26 222v-22h30v22z" fill="#5B6880" />
          <path d="M22 200h38" stroke={DARK} strokeWidth="4" />
          {L("stove") >= 2 && <path d="M64 222v-10h30v10zM94 214h12" fill={DARK} stroke={DARK} strokeWidth="3" />}
          {L("stove") >= 3 && <path d="M34 192q-6-8 0-16M48 192q-6-8 0-16" fill="none" stroke="#F2F2E8" strokeWidth="3" strokeLinecap="round" opacity="0.8" />}
          {L("stove") >= 4 && <path d="M24 296h72" stroke={GREEN} strokeWidth="3" />}
        </g>
      )}
      {/* friteuse */}
      {L("fryer") > 0 && (
        <g>
          <rect x="114" y="236" width="50" height="68" rx="4" fill={steel("fryer")} />
          <rect x="120" y="230" width="38" height="12" fill={GOLD} />
          <path d="M122 218h34l-4 20h-26z" fill="none" stroke={DARK} strokeWidth="3" />
          {range(Math.min(5, 1 + L("fryer"))).map((i) => <path key={i} d={`M${127 + i * 6} 236v-${20 + (i % 2) * 6}`} stroke="#F2C94C" strokeWidth="4" />)}
          <circle cx="139" cy="262" r="7" fill={DARK} />
          <path d="M139 262v-5" stroke={GREEN} strokeWidth="2.500" />
          {L("fryer") >= 4 && <path d="M120 292h38" stroke={GREEN} strokeWidth="3" />}
        </g>
      )}
      {/* four à pizza */}
      {L("oven") > 0 && (
        <g>
          <path d="M244 304v-76a33 38 0 0 1 66 0v76z" fill={L("oven") >= 5 ? GOLD : L("oven") >= 3 ? "#B5432B" : "#8A5A3B"} />
          <path d="M254 262v-22a23 24 0 0 1 46 0v22z" fill={DARK} />
          <path d="M260 262q6-22 12-8 6-20 12 0 5-10 10 8z" fill="#F27A45" />
          {L("oven") >= 2 && <g><ellipse cx="277" cy="260" rx="18" ry="5" fill={GOLD} /><circle cx="270" cy="259" r="2" fill="#B5432B" /><circle cx="282" cy="260" r="2" fill="#B5432B" /></g>}
          <path d="M244 276h66M244 290h66M266 276v14M288 276v14M277 290v14" stroke="#F2F2E8" strokeWidth="1.500" opacity="0.4" />
          {L("oven") >= 4 && <path d="M254 238a23 24 0 0 1 46 0" fill="none" stroke={GREEN} strokeWidth="3" />}
        </g>
      )}
      {/* frigo */}
      {L("fridge") > 0 && (
        <g>
          <rect x="322" y="110" width="56" height="194" rx="6" fill={L("fridge") >= 5 ? GOLD : L("fridge") >= 2 ? "#E5484D" : "#DCE4EC"} />
          <path d="M322 182h56" stroke={DARK} strokeWidth="3" />
          <path d="M331 136v26M331 198v34" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
          {L("fridge") >= 3 && <g><rect x="344" y="126" width="16" height="20" fill="#F2F2E8" /><circle cx="352" cy="124" r="3" fill={GREEN} /></g>}
          {L("fridge") >= 4 && <path d="M346 200h20v28h-20z" fill={PINK} />}
        </g>
      )}
      {bar.crew.kitchen !== undefined && (
        <g>
          <Crew x={204} y={352} skin="#C98A5E" hair="#20140E" beard />
          <path transform="translate(0 -9)" d="M190 292q-10-6-4-14 2-8 10-6 8-8 16 0 8-2 10 6 6 8-4 14z" fill="#FFFFFF" stroke="#C9D3E0" strokeWidth="1.500" />
        </g>
      )}
      {/* plan de travail et assiettes : plus de plats quand la cuisine grandit */}
      <rect x="0" y="346" width="390" height="12" rx="4" fill="#D9A066" />
      <rect x="10" y="358" width="370" height="72" fill="#8A5A3B" />
      {range(Math.min(5, Math.ceil(total / 4))).map((i) => (
        <g key={i} transform={`translate(${[40, 350, 90, 300, 140][i]} 344)`}>
          <ellipse rx="20" ry="5" fill="#F2F2E8" />
          <path d="M-12-2q12-20 24 0z" fill={PLATES[i]} />
        </g>
      ))}
      <Zones {...props} zones={KITCHEN} room="kitchen" crewZone={[174, 258, 60, 86]} />
    </svg>
  );
}
