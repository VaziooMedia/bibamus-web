// ============================================================
// BarLife (BibaPlay) : les dessins. `BarRoomScene` = la pièce « Bar » vue de face, où chaque objet se touche ; `BarPlanScene` = le domaine vu du haut.
// Tout est dessiné en SVG ici, sans image. L'aspect d'un objet dépend de son niveau (0 = pas encore là).
// ============================================================
import React from "react";
import { thousands } from "../thousands.js";
import { BeerShelf } from "./BarLifeBeer.jsx";
import { COLORS } from "../constants.js";
import { fitText } from "../textFit.js";
import { FIZZ_ROOMS, GAMES_ROOM, OBJECTS, STAFF, hasRoom, levelOf, priceOf, upgradesDone } from "../barLife.js";

const GREEN = COLORS.amber;
const DARK = "#0D1B2A";
const BOTTLES = ["#8A4B22", "#D98236", "#2B7A50", "#7A1F36", "#00A5D6", "#F2C94C", "#EF007C", "#B79BE8"];
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Les clients : peau, cheveux, habit.
const PEOPLE = [
  ["#E9B48C", "#F2C94C", "#00A5D6"],
  ["#C98A5E", "#20140E", "#EF007C"],
  ["#A86B45", "#17110E", "#F2F2E8"],
  ["#E9B48C", "#B5432B", "#6B4FA0"],
  ["#C98A5E", "#3B2418", "#F27A45"],
  ["#E9B48C", "#5B6880", "#2BA35A"],
  ["#A86B45", "#17110E", "#F2C94C"],
];
export function Person({ x, y, who, s = 1 }) {
  const [skin, hair, cloth] = PEOPLE[who % PEOPLE.length];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="0" cy="-44" r="10" fill={skin} />
      <path d="M-10-45a10 10 0 0 1 20 0z" fill={hair} />
      <rect x="-12" y="-33" width="24" height="33" rx="9" fill={cloth} />
    </g>
  );
}

// Où se trouve chaque objet (zone à toucher), dans un dessin de 390 × 430.
const ZONES = {
  shelf: [52, 44, 178, 98],
  darts: [262, 48, 56, 60],
  coffee: [44, 176, 52, 54],
  tap: [176, 172, 50, 58],
  counter: [38, 232, 202, 78],
  stools: [36, 312, 206, 58],
  jukebox: [322, 188, 58, 124],
  tables: [250, 314, 130, 106],
};

// Le personnel : place dans la pièce et allure. Les deux premiers derrière le comptoir, le troisième en salle avec son plateau.
const CREW = [
  { x: 111, y: 246, skin: "#E9B48C", hair: "#8A4B22", beard: true, zone: [90, 168, 42, 62] },
  { x: 158, y: 246, skin: "#C98A5E", hair: "#20140E", long: true, zone: [137, 168, 42, 62] },
  { x: 276, y: 300, skin: "#A86B45", hair: "#17110E", tray: true, zone: [244, 214, 60, 106] },
];
export function Crew({ x, y, skin, hair, beard, long, tray }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {long && <path d="M-14-61a14 14 0 0 1 28 0v17h-28z" fill={hair} />}
      <circle cx="0" cy="-60" r="13" fill={skin} />
      <path d="M-13-61a13 13 0 0 1 26 0z" fill={hair} />
      {beard && <path d="M-9-54q9 8 18 0v5q-9 8-18 0z" fill={hair} />}
      {tray && <path d="M-7 0v22M7 0v22" stroke={DARK} strokeWidth="8" />}
      <rect x="-17" y="-46" width="34" height="46" rx="11" fill="#F2F2E8" />
      <rect x="-10" y="-34" width="20" height="36" fill={DARK} />
      {tray && (
        <g>
          <path d="M-14-34l-12-6" stroke="#F2F2E8" strokeWidth="7" strokeLinecap="round" />
          <rect x="-42" y="-46" width="26" height="4" rx="2" fill="#C9D3E0" />
          <path d="M-38-46v-11h7v11zM-27-46v-9h7v9z" fill="#F2C94C" />
        </g>
      )}
    </g>
  );
}

// La flèche verte : ma société peut améliorer cet objet tout de suite. Rien si les Fizz manquent, au niveau 5, ou en visite.
// C'est elle, et elle seule, qu'on touche pour ouvrir la bulle de l'objet (Mehdi, 2027-01-02, 00:43) ; le grand rond invisible aide le doigt.
export const UpArrow = ({ x, y, label, onClick }) => (
  <g data-bar-up role="button" tabIndex={0} aria-label={`Améliorer : ${label}`} transform={`translate(${x} ${y})`} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } }} style={{ cursor: "pointer", outline: "none" }}>
    <circle r="20" fill="transparent" />
    <circle r="10" fill={GREEN} stroke={DARK} strokeWidth="2.500" />
    <path d="M0 5v-9M-4-0.500l4-4 4 4" fill="none" stroke={DARK} strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

// Sa place quand le coin de la zone est trop loin du dessin.
const UP_AT = { counter: [214, 268], stools: [57, 326], tables: [314, 372], parasols: [118, 198], decktables: [75, 384], stove: [100, 222], fryer: [165, 240], kicker: [178, 322] };

// Une zone à toucher : en pointillé avec un « + » si l'emplacement est libre, cadre vert si elle est choisie.
// `price` : le prix sous le « + » (jaune si j'ai assez, gris sinon), pour comparer sans tout toucher (Mehdi, 2027-01-01).
export function Zone({ id, box: [x, y, w, h], free, on, label, onSelect, price, cash, up = false }) {
  const cy = y + h / 2 - (price ? 9 : 0);
  // Un objet déjà installé ne se touche pas lui-même, seulement sa flèche ; en visite (pas de caisse), il montre son niveau.
  const still = up && !free && cash !== undefined;
  const touch = still ? {} : { role: "button", tabIndex: 0, "aria-label": label, "aria-pressed": on, onClick: () => onSelect(id), onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(id); } }, style: { cursor: "pointer", outline: "none" } };
  return (
    <g data-bar-zone={id} {...touch}>
      <rect x={x} y={y} width={w} height={h} rx="10" pointerEvents={still ? "none" : undefined} fill={free ? DARK : GREEN} fillOpacity={free ? 0.5 : on ? 0.1 : 0} stroke={on ? GREEN : free ? "#F2F2E8" : "none"} strokeWidth={on ? 2.5 : 1.5} strokeDasharray={free && !on ? "6 5" : "none"} />
      {free && <path d={`M${x + w / 2} ${cy - 8}v16M${x + w / 2 - 8} ${cy}h16`} stroke={GREEN} strokeWidth="3.500" strokeLinecap="round" />}
      {free && price > 0 && <text data-bar-tag={price} x={x + w / 2} y={cy + 25} textAnchor="middle" fontFamily="'Urbanist', sans-serif" fontSize={w < 50 ? 12 : 14} fontWeight="900" fill={cash >= price ? GREEN : "#B9C3D3"}>{thousands(price)}</text>}
      {still && !on && price > 0 && cash >= price && <UpArrow label={label} onClick={() => onSelect(id)} x={UP_AT[id] ? UP_AT[id][0] : x + w - 9} y={UP_AT[id] ? UP_AT[id][1] : y + 9} />}
    </g>
  );
}

// `now` : pour savoir quels styles de ma bière sont en vente (son étagère, sous l'enseigne).
// `onDarts` : toucher les fléchettes installées ouvre Dart Fever.
export function BarRoomScene({ onDarts, bar, selected, onSelect, names, available, hiring, party, now }) {
  const sign = fitText(bar.name || "", { size: 16, max: 124, family: "'Urbanist', sans-serif", weight: 900, small: 13 }); // l'enseigne : 18 caractères au plus
  const L = (id) => levelOf(bar, id);
  const total = OBJECTS.reduce((n, o) => n + (o.room ? 0 : L(o.id)), 0); // la pièce Bar seulement
  const stools = Math.min(5, L("stools"));
  const seatsAtBar = range(stools).map((i) => 58 + i * 41);
  const seatsAtTable = L("tables") ? [[272, 402], [358, 402]].slice(0, L("tables") >= 2 ? 2 : 1) : [];
  const guests = party ? 99 : Math.min(seatsAtBar.length + seatsAtTable.length, 1 + Math.floor(total / 5)); // un événement : toutes les places sont prises
  const atTable = Math.min(seatsAtTable.length, Math.floor(guests / 3));
  const atBar = Math.min(seatsAtBar.length, guests - atTable);
  const barSeats = [1, 3, 0, 4, 2].filter((i) => i < stools).slice(0, atBar);
  const wood = ["#6B452F", "#7A4E33", "#8A5A3B", "#96613D", "#A56A41"][Math.max(0, L("counter") - 1)];
  const top = ["#A87B4F", "#B98755", "#D9A066", "#E0AE72", "#F2C94C"][Math.max(0, L("counter") - 1)];
  const wall = total >= 28 ? "#5B2F4A" : total >= 14 ? "#5A3530" : "#46302D";
  const wallLow = total >= 28 ? "#472339" : total >= 14 ? "#472925" : "#382623";
  const seat = L("stools") >= 5 ? GREEN : L("stools") >= 3 ? "#F2C94C" : "#8792A6";
  return (
    <svg viewBox="0 0 390 430" style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label="La pièce Bar">
      {/* toucher le décor referme l'objet choisi */}
      <g onClick={() => onSelect(null)} data-bar-decor>
      <rect width="390" height="430" fill={wall} />
      <rect y="230" width="390" height="85" fill={wallLow} />
      <rect y="312" width="390" height="118" fill="#74492F" />
      <path d="M0 312h390M0 338h390M0 366h390M0 396h390" stroke="#5D3A25" strokeWidth="2" />
      <path d="M70 312v26M210 312v26M330 312v26M130 338v28M280 338v28M50 366v30M200 366v30M320 366v30M120 396v34M250 396v34" stroke="#5D3A25" strokeWidth="2" />
      </g>
      {/* lampes : une ampoule, puis de vraies suspensions */}
      {(total >= 8 ? [100, 200, 300] : [200]).map((x) => (
        <g key={x}>
          <path d={`M${x} 0v18`} stroke={DARK} strokeWidth="2" />
          {total >= 8 ? <path d={`M${x - 15} 30a15 13 0 0 1 30 0z`} fill="#F2C94C" /> : <circle cx={x} cy="23" r="6" fill="#F2C94C" />}
          <circle cx={x} cy="30" r="34" fill="#F2C94C" opacity="0.1" />
        </g>
      ))}

      {/* étagère : plus de bouteilles à chaque niveau, puis une deuxième planche */}
      {L("shelf") > 0 && (
        <g>
          {range(L("shelf") >= 3 ? 2 : 1).map((r) => (
            <g key={r}>
              <rect x="60" y={92 + r * 44} width="162" height="5" fill="#D9A066" />
              {range(L("shelf") >= 3 ? (r === 0 || L("shelf") >= 5 ? 9 : L("shelf") === 4 ? 6 : 3) : L("shelf") * 4).map((i) => (
                <path key={i} d={`M${66 + i * 17} ${92 + r * 44}v-19q0-5 3-7v-9h5v9q3 2 3 7v19z`} fill={BOTTLES[(i * 3 + r * 2) % BOTTLES.length]} />
              ))}
            </g>
          ))}
        </g>
      )}

      {/* fléchettes */}
      {L("darts") > 0 && (
        <g {...(onDarts ? { "data-bar-play": "darts", role: "button", tabIndex: 0, "aria-label": "Jouer aux fléchettes", onClick: onDarts, onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onDarts(); } }, style: { cursor: "pointer", outline: "none" } } : {})}>
          <rect x="258" y="44" width="64" height="68" fill="transparent" />
          {L("darts") >= 3 && <rect x="265" y="50" width="50" height="56" rx="4" fill={L("darts") >= 5 ? "#F2C94C" : "#8A5A3B"} />}
          <circle cx="290" cy="78" r="21" fill={DARK} />
          <circle cx="290" cy="78" r="16" fill={COLORS.pinkFluo} />
          <circle cx="290" cy="78" r="11" fill="#F2F2E8" />
          <circle cx="290" cy="78" r="6" fill="#2BA35A" />
          <circle cx="290" cy="78" r="2.500" fill={COLORS.pinkFluo} />
          {range(Math.min(3, L("darts") - 1)).map((i) => <path key={i} d={`M${286 + i * 6} ${74 + i * 5}l11-9`} stroke="#F2C94C" strokeWidth="2.500" strokeLinecap="round" />)}
        </g>
      )}

      {/* juke-box */}
      {L("jukebox") > 0 && (
        <g>
          {L("jukebox") >= 3 && <circle cx="351" cy="245" r="54" fill={COLORS.pinkFluo} opacity="0.12" />}
          <path d="M328 312v-84a23 26 0 0 1 46 0v84z" fill="#7A1F36" />
          <path d="M334 306v-76a17 20 0 0 1 34 0v76z" fill={L("jukebox") >= 2 ? COLORS.pinkFluo : "#9C3450"} />
          <path d="M340 262v-30a11 14 0 0 1 22 0v30z" fill={L("jukebox") >= 4 ? GREEN : "#F2C94C"} />
          <circle cx="351" cy="240" r="7" fill={DARK} />
          <circle cx="351" cy="240" r="2" fill="#F2F2E8" />
          <path d="M340 272h22M340 280h22M340 288h22" stroke={DARK} strokeWidth="3" />
          {L("jukebox") >= 5 && <path d="M331 200l3 7M351 192v8M371 200l-3 7" stroke="#F2C94C" strokeWidth="3" strokeLinecap="round" />}
        </g>
      )}

      {/* un événement BibaCal en cours : guirlande et clients debout */}
      {party && (
        <g data-bar-party onClick={() => onSelect(null)}>
          <path d="M0 8Q65 40 130 10T260 10T390 8" fill="none" stroke={DARK} strokeWidth="2" />
          {range(13).map((i) => {
            const x = 15 + i * 30;
            const y = [15, 23, 25, 19, 11, 6, 2, 2, 6, 12, 17, 18, 13][i];
            return <path key={i} d={`M${x - 8} ${y}h16l-8 15z`} fill={[GREEN, COLORS.pinkFluo, "#F2C94C", "#00A5D6"][i % 4]} />;
          })}
        </g>
      )}

      {/* l'enseigne : le nom du bar */}
      {bar.name && (
        <g data-bar-sign onClick={() => onSelect(null)}>
          <rect x="240" y="122" width="140" height="34" rx="8" fill={DARK} stroke={GREEN} strokeWidth="2" />
          {sign.lines.map((l, i) => <text key={i} x="310" y={sign.lines.length > 1 ? 136 + i * 14 : 139 + sign.size * 0.34} textAnchor="middle" fontFamily="'Urbanist', sans-serif" fontWeight="900" fontSize={sign.size} fill={GREEN}>{l}</text>)}
        </g>
      )}

      {/* le personnel derrière le comptoir */}
      {bar.staff.slice(0, 2).map((_, k) => <Crew key={k} {...CREW[k]} />)}

      {/* comptoir */}
      <rect x="38" y="230" width="202" height="10" rx="4" fill={top} />
      <rect x="45" y="240" width="188" height="72" fill={wood} />
      <path d="M92 240v72M139 240v72M186 240v72" stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
      {L("counter") >= 3 && <path d="M45 302h188" stroke={top} strokeWidth="4" />}
      {L("counter") >= 5 && <path d="M45 244h188" stroke={GREEN} strokeWidth="3" />}

      {/* machine à café */}
      {L("coffee") > 0 && (
        <g>
          <rect x="50" y={L("coffee") >= 3 ? 186 : 196} width="40" height={L("coffee") >= 3 ? 44 : 34} rx="4" fill={["#8792A6", "#A3AEC0", "#C9D3E0", "#E2564F", "#F2C94C"][L("coffee") - 1]} />
          <rect x="55" y="206" width="30" height="16" rx="2" fill={DARK} />
          <path d="M64 206v5M76 206v5" stroke="#C9D3E0" strokeWidth="3" />
          <path d="M60 214h8v6h-8zM72 214h8v6h-8z" fill="#F2F2E8" />
          {L("coffee") >= 2 && <path d="M62 180q-4-5 0-10M76 180q-4-5 0-10" fill="none" stroke="#F2F2E8" strokeWidth="2" strokeLinecap="round" opacity="0.6" />}
        </g>
      )}

      {/* pompe : un bec de plus à chaque niveau, jusqu'à 4 */}
      {L("tap") > 0 && (
        <g>
          <path d="M183 230v-26h36v26" fill="none" stroke={L("tap") >= 5 ? "#F2C94C" : "#C9D3E0"} strokeWidth="6" />
          {range(Math.min(4, L("tap"))).map((i) => {
            const n = Math.min(4, L("tap"));
            const x = 201 + (i - (n - 1) / 2) * 10;
            return <path key={i} d={`M${x} 202v-13`} stroke={[GREEN, "#F2C94C", COLORS.pinkFluo, COLORS.jetonFluo][i]} strokeWidth="6" strokeLinecap="round" />;
          })}
        </g>
      )}

      <BeerShelf beer={bar.city.beer} now={now} x={240} y={160} on={selected === "beer"} onSelect={() => onSelect("beer")} />
      {bar.staff.length > 2 && <Crew {...CREW[2]} />}

      {/* tabourets et clients */}
      {seatsAtBar.map((x) => (
        <g key={x}>
          <path d={`M${x - 8} 326l-4 40M${x + 8} 326l4 40M${x - 10} 350h20`} stroke="#C9D3E0" strokeWidth="3" />
          <rect x={x - 15} y="320" width="30" height="7" rx="3" fill={seat} />
        </g>
      ))}
      {barSeats.map((i, n) => <Person key={i} x={seatsAtBar[i]} y={321} who={n} s={1.15} />)}
      {barSeats.map((i, n) => (i === 1 || i === 2) && <path key={i} d={`M${seatsAtBar[i] + 13} 230v-13h8v13z`} fill={["#F2C94C", "#F27A45", "#F2F2E8"][n % 3]} />)}

      {/* tables */}
      {L("tables") > 0 && (
        <g>
          <path d="M315 372v42M299 416h32" stroke="#8A5A3B" strokeWidth="6" />
          {seatsAtTable.map(([x]) => <path key={x} d={`M${x - 13} 398h26M${x - 10} 398v22M${x + 10} 398v22`} stroke={L("tables") >= 4 ? "#F2C94C" : "#8792A6"} strokeWidth="4" />)}
          {seatsAtTable.slice(0, atTable).map(([x], n) => <Person key={x} x={x} y={398} who={n + 5} s={1.1} />)}
          <rect x="284" y="364" width="62" height="8" rx="4" fill={L("tables") >= 3 ? "#D9A066" : "#A87B4F"} />
          {L("tables") >= 3 && <path d="M311 364v-9h8v9z" fill="#F2F2E8" />}
          {L("tables") >= 3 && <path d="M315 355q-4-5 0-10 4 5 0 10z" fill="#F27A45" />}
          {L("tables") >= 5 && <path d="M284 372h62l-5 12h-52z" fill={COLORS.pinkFluo} />}
        </g>
      )}

      {party && <g data-bar-crowd />}
      {party && [24, 68, 112, 156, 200, 234].map((x, i) => <Person key={x} x={x} y={424 - (i % 2) * 8} who={[4, 2, 0, 6, 3, 1][i]} s={1.25} />)}

      {/* zones du personnel : toucher quelqu'un pour voir son prénom ; en pointillé, la prochaine personne à engager */}
      {CREW.map((c, k) => {
        const free = k === bar.staff.length;
        if (k > bar.staff.length || (free && !hiring)) return null;
        const id = `staff${k}`;
        return <Zone key={id} id={id} box={c.zone} free={free} on={selected === id} label={names(id)} onSelect={onSelect} price={STAFF[Number(id.slice(5))].price} cash={bar.cash} />;
      })}

      {/* zones à toucher : emplacement libre en pointillé pour le prochain objet, cadre vert pour l'objet choisi */}
      {Object.entries(ZONES).map(([id, box]) => {
        const empty = L(id) === 0;
        if (empty && !available(id)) return null;
        return <Zone key={id} id={id} box={box} free={empty} on={selected === id} label={names(id)} onSelect={onSelect} price={priceOf(bar, id)} cash={bar.cash} up />;
      })}
    </svg>
  );
}

// Un client vu du haut.
const Top = ({ x, y, who, turn }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn ? 90 : 0})`}>
    <ellipse rx="11" ry="6" fill={PEOPLE[who % 7][2]} />
    <circle r="6" fill={PEOPLE[who % 7][1]} />
  </g>
);

export function BarPlanScene({ bar, onOpenBar, onGames, gamesReady, selected, onFizzRoom }) {
  const L = (id) => levelOf(bar, id);
  const total = upgradesDone(bar);
  const guests = 1 + Math.floor(total / 5);
  const stools = L("stools");
  const lots = [
    ["Brasserie", 12, 14, 88, 150],
    ["Cuisine", 112, 14, 80, 150],
    ["Jeux", 198, 14, 80, 150],
    ["Concerts", 290, 14, 88, 150],
    ["Jardin", 12, 176, 88, 190],
    ["Terrasse", 290, 176, 88, 190],
  ];
  return (
    <svg viewBox="0 0 390 460" style={{ display: "block", width: "100%", height: "auto" }} role="group" aria-label="Le plan, vu du haut">
      <rect width="390" height="460" fill="#12332C" />
      {lots.filter(([n]) => (n === "Jeux" ? !bar.games && !gamesReady : n !== "Terrasse" && n !== "Cuisine")).map(([n, x, y, w, h]) => (
        <g key={n}>
          <rect x={x} y={y} width={w} height={h} rx="6" fill="#0E2824" stroke="#8FB3A6" strokeWidth="1.500" strokeDasharray="6 5" />
          <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="600" fill="#C4D6CF">{n}</text>
        </g>
      ))}
      {/* la Terrasse et la Cuisine : à ouvrir depuis le Plan, dessinées une fois ouvertes */}
      {hasRoom(bar, "terrace") && (
        <g>
          <rect x="290" y="176" width="88" height="190" fill="#A8794E" stroke="#C9D3E0" strokeWidth="4" />
          <path d={range(8).map((i) => `M292 ${198 + i * 22}h84`).join("")} stroke="#8F6440" strokeWidth="1.500" />
          {range(L("decktables") >= 3 ? 3 : L("decktables") ? 2 : 0).map((i) => (
            <g key={i}>
              {L("parasols") > 0 ? <path d={`M${334} ${204 + i * 44}m-18 0a18 18 0 1 0 36 0a18 18 0 1 0-36 0`} fill={["#EF007C", "#F2C94C", "#00A5D6"][i]} stroke="#F2F2E8" strokeWidth="2" /> : <circle cx="334" cy={204 + i * 44} r="12" fill="#F2F2E8" />}
              <Top x={308} y={204 + i * 44} who={i + 2} turn />
            </g>
          ))}
          {L("brazier") > 0 && <circle cx="362" cy="322" r="8" fill="#F27A45" stroke={DARK} strokeWidth="3" />}
        </g>
      )}
      {hasRoom(bar, "kitchen") && (
        <g>
          <rect x="112" y="14" width="80" height="150" fill="#C4CEDA" stroke="#C9D3E0" strokeWidth="5" />
          <path d={range(3).map((i) => `M${132 + i * 20} 16v146`).join("") + range(6).map((i) => `M114 ${36 + i * 20}h76`).join("")} stroke="#A9B5C4" strokeWidth="1" />
          {L("stove") > 0 && <g><rect x="116" y="20" width="32" height="22" fill={DARK} /><circle cx="125" cy="31" r="5" fill="#F27A45" /><circle cx="139" cy="31" r="5" fill="#F27A45" /></g>}
          {L("fryer") > 0 && <rect x="152" y="20" width="18" height="22" fill="#F2C94C" stroke="#5B6880" strokeWidth="3" />}
          {L("oven") > 0 && <rect x="166" y="50" width="22" height="30" fill="#B5432B" />}
          {L("fridge") > 0 && <rect x="116" y="50" width="20" height="26" fill="#F2F2E8" stroke="#5B6880" strokeWidth="2" />}
          {bar.crew.kitchen !== undefined && <g transform="translate(152 66)"><ellipse rx="12" ry="6" fill="#F2F2E8" /><circle r="7" fill="#FFFFFF" /></g>}
          <rect x="124" y="98" width="56" height="22" rx="3" fill="#8A5A3B" />
        </g>
      )}
      {[["terrace", 290, 176, 88, 190], ["kitchen", 112, 14, 80, 150]].map(([room, x, y, w, h]) => {
        const name = FIZZ_ROOMS[room].name;
        if (!hasRoom(bar, room)) {
          return (
            <g key={room}>
              <Zone id={room} box={[x, y, w, h]} free on={selected === room} label={name} onSelect={() => onFizzRoom(room)} />
              <text x={x + w / 2} y={y + h / 2 + 33} textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="600" fill="#F2F2E8" pointerEvents="none">{name}</text>
            </g>
          );
        }
        return (
          <g key={room}>
            <rect x={x + 7} y={y + h - 28} width="66" height="20" rx="6" fill={COLORS.paper} />
            <text x={x + 40} y={y + h - 13.5} textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="700" fill="#F2F2E8">{name}</text>
            <rect x={x} y={y} width={w} height={h} fill="transparent" role="button" tabIndex={0} aria-label={`Ouvrir ${name}`} data-bar-plan-room={room} onClick={() => onFizzRoom(room)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onFizzRoom(room)} style={{ cursor: "pointer", outline: "none" }} />
          </g>
        );
      })}

      {/* la Salle de jeux : en pointillé avec un « + » quand on peut l'ouvrir, dessinée une fois ouverte */}
      {bar.games && (
        <g>
          <rect x="198" y="14" width="80" height="150" fill="#454B6B" stroke="#C9D3E0" strokeWidth="5" />
          {L("kicker") > 0 && <g><rect x="206" y="104" width="32" height="20" rx="2" fill="#1E7A46" stroke="#D9A066" strokeWidth="3" /><path d="M213 101v26M222 101v26M231 101v26" stroke="#F2F2E8" strokeWidth="1.500" /></g>}
          {L("pool") > 0 && <g><rect x="244" y="78" width="26" height="46" rx="2" fill="#1C5FA8" stroke="#A56A41" strokeWidth="4" /><circle cx="254" cy="92" r="2.500" fill="#F2C94C" /><circle cx="260" cy="106" r="2.500" fill="#F2F2E8" /></g>}
          {L("pinball") > 0 && <rect x="250" y="22" width="18" height="34" rx="3" fill="#00A5D6" stroke="#6B4FA0" strokeWidth="3" />}
          {L("arcade") > 0 && <rect x="208" y="22" width="20" height="24" rx="3" fill={COLORS.pinkFluo} />}
          {L("kicker") > 0 && <Top x={222} y={92} who={1} />}
          <rect x="206" y="136" width="44" height="20" rx="6" fill={COLORS.paper} />
          <text x="228" y="150.500" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="700" fill="#F2F2E8">Jeux</text>
          <rect x="198" y="14" width="80" height="150" fill="transparent" role="button" tabIndex={0} aria-label="Ouvrir la Salle de jeux" data-bar-plan-games onClick={onGames} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onGames()} style={{ cursor: "pointer", outline: "none" }} />
        </g>
      )}
      {!bar.games && gamesReady && <Zone id="games" box={[198, 14, 80, 150]} free on={selected === "games"} label="Salle de jeux" onSelect={onGames} price={GAMES_ROOM.price} cash={bar.cash} />}
      {!bar.games && gamesReady && <text x="238" y="122" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="600" fill="#F2F2E8" pointerEvents="none">Jeux</text>}
      <g role="button" tabIndex={0} aria-label="Ouvrir le Bar" data-bar-plan onClick={onOpenBar} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onOpenBar()} style={{ cursor: "pointer", outline: "none" }}>
        <rect x="112" y="176" width="166" height="190" fill="#8A5A3B" />
        <path d={range(9).map((i) => `M112 ${195 + i * 19}h166`).join("")} stroke="#7A4E33" strokeWidth="1.500" />
        {L("shelf") > 0 && <rect x="122" y="181" width="106" height="9" fill="#4E3222" />}
        {range(Math.min(10, L("shelf") * 2)).map((i) => <circle key={i} cx={129 + i * 10} cy="185.500" r="3" fill={BOTTLES[(i * 3) % 8]} />)}
        <path d="M118 214h118v-34h14v48H118z" fill={L("counter") >= 5 ? "#F2C94C" : "#D9A066"} />
        {bar.staff.map((_, k) => (
          <g key={k} transform={`translate(${[158, 196, 250][k]} ${[203, 203, 262][k]})`}>
            <ellipse rx="12" ry="6" fill="#F2F2E8" />
            <circle r="6.500" fill={CREW[k].hair} />
          </g>
        ))}
        {L("coffee") > 0 && <rect x="123" y="216" width="18" height="9" rx="2" fill="#C9D3E0" />}
        {L("tap") > 0 && <rect x="196" y="217" width="18" height="7" rx="2" fill={GREEN} />}
        {range(stools).map((i) => <circle key={i} cx={130 + i * 25} cy="239" r="6" fill="#F2C94C" />)}
        {[1, 3, 0, 4, 2].filter((i) => i < stools).slice(0, guests).map((i, n) => <Top key={i} x={130 + i * 25} y={239} who={n} />)}
        {range(L("tables") >= 3 ? 2 : L("tables") ? 1 : 0).map((i) => (
          <g key={i} transform={`translate(${158 + i * 72} ${294 + i * 6})`}>
            <path d="M-29-6h11v12h-11zM18-6h11v12H18z" fill="#4E3222" />
            <circle r="15" fill="#D9A066" />
            <circle cx="-4" cy="-3" r="3.500" fill="#F2C94C" />
            {guests >= 4 + i && <Top x={-24} y={0} who={5 + i} turn />}
          </g>
        ))}
        {L("darts") > 0 && <rect x="272" y="258" width="5" height="22" fill={COLORS.pinkFluo} />}
        {L("jukebox") > 0 && <rect x="252" y="330" width="20" height="26" rx="5" fill={COLORS.pinkFluo} />}
        <path d="M109 173h172v196h-50M109 173v196h84" fill="none" stroke="#C9D3E0" strokeWidth="6" />
        <rect x="122" y="336" width="40" height="22" rx="6" fill={COLORS.paper} />
        <text x="142" y="351.500" textAnchor="middle" fontFamily="'Work Sans', sans-serif" fontSize="13" fontWeight="700" fill="#F2F2E8">Bar</text>
      </g>
      <rect y="378" width="390" height="18" fill="#5B6880" />
      <rect y="396" width="390" height="64" fill="#202B3C" />
      <path d="M0 428h390" stroke="#F2F2E8" strokeWidth="3" strokeDasharray="24 18" opacity="0.7" />
      <g fill={DARK}>
        <rect x="262" y="400" width="58" height="24" rx="8" fill="#00A5D6" />
        <rect x="274" y="403" width="10" height="18" rx="3" />
        <rect x="302" y="403" width="8" height="18" rx="3" />
      </g>
      <Top x={214} y={387} who={1} />
    </svg>
  );
}
