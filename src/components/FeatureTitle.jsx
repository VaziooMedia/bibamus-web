// ============================================================
// Le bandeau de titre d'une fonctionnalité (choisi par Mehdi pour BibaCare le 2026-12-30, puis étendu aux autres : « le design du titre de BibaCare est vraiment super, il faut adapter les autres »).
// Même bandeau partout (dégradé vert, icône dans un rond, titre) ; seul le dessin de droite change, un par fonctionnalité, et il reprend l'icône du rond en plus grand :
//   - "pulse"   : le cardiogramme (BibaPulse, comme dans la barre d'accès rapide ; d'abord dessiné pour BibaCare) ;
//   - "sprout"  : une jeune pousse sur la ligne (BibaCare) ;
//   - "network" : les points reliés (BibaClub) ;
//   - "calendar" : une ligne qui forme un calendrier (BibaCal) ;
//   - "flash" : une bulle avec un éclair, posée sur la ligne (BibaFlash) ;
//   - "playPause" : les boutons Play et Pause, reliés par la ligne (BibaPlay) ;
//   - "order" : une ligne qui forme un bloc-note (BibaRound) ;
//   - "send" : la flèche du logo, avec sa trajectoire en pointillés (BibaPing) ;
//   - "notices" : deux notifications empilées (Notifications ; seul cas où le rond garde une autre icône, la cloche) ;
//   - "go" : le logo « GO » avec sa flèche et son « + », traversé par la ligne (BibaGo) ;
//   - "atlas" : le globe du logo, avec son anneau et le repère à bouteille (BibAtlas) ;
//   - "mapPin" : une carte dépliée avec un repère posé dessus (BibaMap) ;
//   - "meet" : deux profils reliés par la ligne, avec une étincelle (BibaMeet) ;
//   - "solo" : une personne avec un « + », comme le logo de BibaSolo.
// Pleine largeur (Mehdi, 2026-12-31 : « vachement plus beau et plus propre ») : le bandeau sort de la marge de 20 px de la page et touche les deux bords de l'écran, sans coins arrondis, avec un filet en haut et en bas.
// `iconSize` : l'icône du rond (22 px d'habitude, un peu plus pour les points reliés et Play / Pause, dessinés plus larges que hauts).
// `small` : un titre long, un peu plus petit pour laisser sa place au dessin. `onClose` / `closeLabel` : une croix facultative à droite ; `action` : un bouton à droite (le « + » de BibaCal).
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";

const NODES = [
  [8, 40, 4],
  [32, 17, 5],
  [55, 43, 6],
  [78, 14, 5],
  [102, 38, 4],
];
const MOTIFS = {
  pulse: { strokeWidth: 1.6, draw: <path d="M-200 32H18l7-8 8 8h8l6 7 10-32 12 44 8-19h10l7-7 7 7H200" /> },
  calendar: { strokeWidth: 1.8, draw: <path d="M-200 48H36a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5h38a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H200M31 23h48M43 7v9M67 7v9M48 35l5 5 10-10" /> },
  flash: { strokeWidth: 1.8, draw: <path d="M-200 52H40l-1-9h-3a6 6 0 0 1-6-6V11a6 6 0 0 1 6-6h40a6 6 0 0 1 6 6v26a6 6 0 0 1-6 6H51L40 52H200M59 11L48 26h7l-3 11 12-15h-7z" /> },
  playPause: {
    strokeWidth: 1.8,
    draw: (
      <>
        <path d="M-200 30H12M52 30H60M100 30H200" />
        <circle cx="32" cy="30" r="20" />
        <circle cx="80" cy="30" r="20" />
        <path d="M27 21l14 9-14 9z" fill={COLORS.amber} />
        <path d="M75 22v16M85 22v16" strokeWidth="4.5" />
      </>
    ),
  },
  order: { strokeWidth: 1.8, draw: <path d="M-200 52H32V15a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5v37H200M43 5v9M55 5v9M67 5v9M41 24h3M50 24h19M41 33h3M50 33h13M41 42h3M50 42h19" /> },
  solo: {
    strokeWidth: 1.8,
    draw: (
      <>
        <path d="M-200 52H26c0-13 7-20 20-20s20 7 20 20H200M68 6.5v14M61 13.5h14" />
        <circle cx="46" cy="17" r="9.5" />
      </>
    ),
  },
  sprout: { strokeWidth: 1.8, draw: <><path d="M-200 53H200" /><g transform="translate(28 3) scale(2.4)" strokeWidth="0.75"><path d="M12 21V10.5M12 14.5c0-4.5-3-7-8-7 0 4.7 3 7 8 7zM12 10.5c0-4.7 3-7.5 8-7.5 0 5-3 7.5-8 7.5z" /></g></> },
  send: { strokeWidth: 1.8, draw: <><path d="M-200 50H22c20 0 32-5 42-17" strokeDasharray="7 6" /><g transform="translate(44 1) scale(2.1)" strokeWidth="0.86"><path d="M21 3L3.5 9.4c-.8.3-.8 1.4 0 1.7l7 2.4 2.4 7c.3.8 1.4.8 1.7 0L21 3zM10.5 13.5L14 10" /></g></> },
  notices: { strokeWidth: 1.8, draw: <><path d="M-200 43H24M88 43H200M44 17H78M44 43H70" /><rect x="24" y="7" width="64" height="20" rx="6" /><rect x="24" y="33" width="64" height="20" rx="6" /><circle cx="34" cy="17" r="3" fill={COLORS.amber} /><circle cx="34" cy="43" r="3" fill={COLORS.amber} /></> },
  go: { strokeWidth: 1.8, draw: <path d="M-200 32H19M48 20a17 17 0 1 0 5 12M89 32a17 17 0 1 1-34 0 17 17 0 0 1 34 0M40 32H79M72 25l7 7-7 7M89 32H200M96 6v12M90 12h12" /> },
  atlas: { strokeWidth: 1.6, draw: <><circle cx="52" cy="37" r="16" /><path d="M-200 43H22M82 31H200M36 37h32M39 28h26M39 46h26M52 21c5 4 7.5 10 7.5 16s-2.5 12-7.5 16c-5-4-7.5-10-7.5-16s2.5-12 7.5-16zM47 13l-2-6M40 16l-4-5M34 22l-5-3" /><path d="M61.5 23.5c-1-3-6-6-6-12a8.5 8.5 0 0 1 17 0c0 6-8 8-11 12z" /><path d="M63.2 5.5h1.8v3l1.6 2v6h-5v-6l1.6-2z" strokeWidth="1.2" /><path d="M-17-3c-10 2-13 5-13 7 0 5 14 8 30 8s30-3 30-8c0-2-3-5-13-7" transform="translate(52 37) rotate(-12)" /></> },
  mapPin: { strokeWidth: 1.8, draw: <><path d="M-200 53H26M86 45H200M46 22L26 30v23l20-8 20 8 20-8V22l-9 3.6M46 22l6 2.4M46 22v23M66 40v13M65 38c-3-6-11-11-11-19a11 11 0 0 1 22 0c0 8-8 13-11 19z" /><circle cx="65" cy="18.5" r="3.5" /></> },
  meet: { strokeWidth: 1.8, draw: <><path d="M-200 30H12M46 30H64M98 30H200M18.5 41c2-5 6-7 10.5-7s8.5 2 10.5 7M70.5 41c2-5 6-7 10.5-7s8.5 2 10.5 7" /><circle cx="29" cy="30" r="17" /><circle cx="81" cy="30" r="17" /><circle cx="29" cy="25" r="5.5" /><circle cx="81" cy="25" r="5.5" /><path d="M55 5c.7 4 2.3 5.6 6 6.5-3.7.9-5.3 2.5-6 6.5-.7-4-2.3-5.6-6-6.5 3.7-.9 5.3-2.5 6-6.5z" fill={COLORS.amber} /></> },
  network: {
    strokeWidth: 2,
    draw: (
      <>
        <path d="M8 40L32 17 55 43 78 14l24 24M32 17l46-3M8 40l47 3 47-5" />
        {NODES.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#153a36" />
        ))}
      </>
    ),
  },
};

export function FeatureTitle({ icon, iconSize = 22, motif, small = false, children, onClose, closeLabel, action }) {
  const { strokeWidth, draw } = MOTIFS[motif];
  const edge = !action && !onClose; // rien à droite : la ligne du dessin continue jusqu'au bord de l'écran
  return (
    <div data-feature-title={motif} style={{ display: "flex", alignItems: "center", gap: "12px", margin: "4px -20px 18px", padding: "16px 20px", borderTop: `2px solid ${COLORS.paperAlt}`, borderBottom: `2px solid ${COLORS.paperAlt}`, background: `linear-gradient(100deg, ${COLORS.surface} 35%, #14493a)`, overflow: "hidden" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, boxShadow: "0 0 0 4px rgba(57,255,102,0.12)", flexShrink: 0 }}>
        <NavIcon name={icon} size={iconSize} color={COLORS.amber} />
      </span>
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: small ? "clamp(18px, 5.6vw, 22px)" : "clamp(21px, 6.6vw, 26px)", margin: 0, whiteSpace: "nowrap" }}>{children}</h1>
      <svg aria-hidden="true" viewBox="0 0 110 60" preserveAspectRatio="xMaxYMid meet" style={{ ...(edge ? { overflow: "visible", clipPath: "inset(0 -20px 0 0)" } : null), flex: 1, minWidth: 0, height: "54px", margin: "-8px 0", opacity: 0.6 }} fill="none" stroke={COLORS.amber} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap={motif === "pulse" ? undefined : "round"}>
        {draw}
      </svg>
      {action}
      {onClose && (
        <button type="button" onClick={onClose} aria-label={closeLabel} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "flex", flexShrink: 0 }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={COLORS.ink} strokeWidth="2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

// Le titre d'une section à l'intérieur d'une fonctionnalité (Pause alcool, Pause cigarette…) : sobre, comme les jeux de BibaPlay, sans bandeau (Mehdi, 2026-12-31).
export function SectionTitle({ icon, iconSize = 22, children, onClose, closeLabel }) {
  return (
    <div data-section-title style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 22px 0" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <NavIcon name={icon} size={iconSize} color={COLORS.amber} />
      </span>
      <h1 style={{ flex: 1, minWidth: 0, fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "clamp(22px, 6.7vw, 26px)", lineHeight: 1.1, margin: 0 }}>{children}</h1>
      {onClose && (
        <button type="button" onClick={onClose} aria-label={closeLabel} style={{ background: "none", border: "none", padding: "8px", marginRight: "-8px", display: "flex", flexShrink: 0, cursor: "pointer" }}>
          <NavIcon name="x" size={20} color={COLORS.ink} />
        </button>
      )}
    </div>
  );
}

// Le rond vert « + » d'un bandeau : le même partout (BibaCal, BibaPulse, BibaPing), choisi par Mehdi le 2026-12-30.
export function TitlePlusButton({ onClick, label, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "42px", height: "42px", flexShrink: 0, padding: 0, borderRadius: "50%", border: "none", background: COLORS.amber, cursor: "pointer" }}
      {...rest}
    >
      <NavIcon name="plus-bold" size={20} color={COLORS.paper} />
    </button>
  );
}
