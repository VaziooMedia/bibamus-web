// La feuille « Comment jouer » des jeux de Bibamus, née avec BarLife et reprise telle quelle par GlowMap (Mehdi, 2027-01-02, 12:37 : « Copie le design de BarLife »).
// Un nouveau jeu qui a des règles écrit ses chapitres et utilise `RulesBook`. Un texte = une phrase par ligne ; **mot** = en gras.
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { SectionTitle } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { Switch } from "./CheckersParts.jsx";
import { BrandWords } from "./BrandWords.jsx";

export const Text = ({ lines, before }) => (
  <div data-rule-text style={{ fontSize: "13.5px", lineHeight: 1.5 }}>
    {before}
    {lines.map((l, k) => <Fragment key={l}>{k > 0 && <br />}<BrandWords>{l.split("**").map((x, n) => (n % 2 ? <strong key={n} style={{ fontWeight: 700 }}>{x}</strong> : <Fragment key={n}>{x}</Fragment>))}</BrandWords></Fragment>)}
  </div>
);
export const Title = ({ children }) => <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0, display: "flex", alignItems: "center", gap: "10px", flex: 1 }}><span aria-hidden="true" style={{ width: "4px", height: "18px", borderRadius: "2px", background: COLORS.amber }} /><span><BrandWords title>{children}</BrandWords></span></h2>;

// Le petit « ? » posé là où la question se pose : il montre ce chapitre-là des règles, et rien d'autre. `parts` : une fonction qui rend les parties du livre.
export function HelpButton({ about, parts, size = 17 }) {
  const [open, setOpen] = useState(false);
  const chapter = open && parts().flatMap(([, chapters]) => chapters).find(([title]) => title === about);
  return (
    <>
      <button type="button" data-help={about} aria-label={`Aide : ${about}`} onClick={(e) => { e.stopPropagation(); setOpen(true); }} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "inline-flex", flexShrink: 0, verticalAlign: "middle" }}>
        <NavIcon name="help-circle" size={size} color={COLORS.inkSoft} />
      </button>
      {chapter && createPortal(
        <div onClick={(e) => { e.stopPropagation(); setOpen(false); }} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 70, display: "flex", alignItems: "flex-end", justifyContent: "center", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}>
          <div role="dialog" aria-label={about} data-help-sheet onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", overflowY: "auto", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "14px 20px calc(24px + env(safe-area-inset-bottom, 0px))" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: "12px" }}>
              <Title>{about}</Title>
              <button type="button" aria-label="Fermer l'aide" onClick={() => setOpen(false)} style={{ background: "none", border: "none", padding: "6px", marginRight: "-6px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
            </div>
            <Text lines={chapter[1]} before={chapter[2]} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

// `parts` : [[partie, [[chapitre, [une phrase par ligne], dessin facultatif], ...]], ...]. Un toucher ouvre un chapitre à la fois, un interrupteur ouvre une partie, un autre ouvre tout.
export function RulesBook({ parts, onClose }) {
  const titles = parts.flatMap(([, chapters]) => chapters.map(([title]) => title));
  const [opened, setOpened] = useState(["Le but"]); // un chapitre à la fois, sauf avec les interrupteurs
  const last = opened.length > 1 ? null : opened[0];
  const isOn = (list) => list.every((t) => opened.includes(t));
  const flip = (list) => setOpened(isOn(list) ? opened.filter((t) => !list.includes(t)) : [...new Set([...opened, ...list])]);
  const tap = (title) => setOpened((list) => (list.includes(title) ? list.filter((t) => t !== title) : list.length > 1 ? [...list, title] : [title]));
  const row = useRef(null);
  useEffect(() => {
    if (row.current) row.current.scrollIntoView({ block: "nearest" }); // le chapitre du dessus vient de se fermer : garder celui-ci sous les yeux
  }, [last]);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Comment jouer" data-bar-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", height: "90dvh", display: "flex", flexDirection: "column", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px 8px", flexShrink: 0 }}>
          <Title>Comment jouer</Title>
          <span data-rules-all style={{ display: "flex", marginRight: "12px" }}><Switch on={isOn(titles)} onClick={() => flip(titles)} label="Ouvrir toutes les sections" /></span>
          <button type="button" aria-label="Fermer les règles" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <div style={{ overflowY: "auto", overscrollBehavior: "contain", padding: "4px 20px calc(14px + env(safe-area-inset-bottom, 0px))" }}>
          {parts.map(([part, chapters]) => {
            const own = chapters.map(([title]) => title);
            return (
            <div key={part} style={{ marginBottom: "18px" }}>
              <div data-rules-part={part} onClick={() => flip(own)} style={{ cursor: "pointer" }}>
                <SectionTitle>
                  <span style={{ flex: 1 }}>{part}</span>
                  <span style={{ display: "flex", transform: "scale(0.8)", margin: "-2px -6px -2px 0" }}><Switch on={isOn(own)} label={`Ouvrir la section ${part}`} /></span>
                </SectionTitle>
              </div>
              {chapters.map(([title, lines, before], i) => (
                <div key={title} ref={last === title ? row : null} style={{ borderTop: i ? `1px solid ${COLORS.paperAlt}` : "none" }}>
                  <button type="button" data-rule={title} aria-expanded={opened.includes(title)} onClick={() => tap(title)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", width: "100%", background: "none", border: "none", padding: "11px 2px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 600, fontSize: "15px", textAlign: "left", cursor: "pointer" }}>
                    <span><BrandWords title>{title}</BrandWords></span>
                    <span style={{ display: "flex", flexShrink: 0, transform: opened.includes(title) ? "rotate(-90deg)" : "rotate(90deg)" }}><NavIcon name="chevron-right" size={16} color={opened.includes(title) ? COLORS.amber : COLORS.inkSoft} /></span>
                  </button>
                  {opened.includes(title) && (
                    <div style={{ padding: "0 2px 14px" }}><Text lines={lines} before={before} /></div>
                  )}
                </div>
              ))}
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
