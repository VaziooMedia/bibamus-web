// ============================================================
// BibaPlay : l'historique des résultats, la partie qui se voit (les données sont dans playHistory.js). Réutilisé par chaque jeu :
//   const hist = useResultHistory("dice", "ce jeu");   // identifiant de la liste, et comment on la nomme dans la question de vidage
//   hist.add("3 + 5 = 8");                              // à l'arrêt du jeu, quand le résultat est vu
//   <HistoryToggle open={hist.open} onClick={hist.toggle} />   // l'icône horloge, dans la rangée du bas, à gauche du bouton son
//   {hist.open && <HistorySheet history={hist.history} onClear={hist.clear} />}   // la feuille, dans un conteneur « position: relative » qui recouvre la zone de jeu
// La feuille recouvre la zone de jeu (le jeu ne doit pas se lancer tant qu'elle est ouverte : `hist.open` sert à ça). Échap ou l'icône la referme.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { getHistory, addResult, clearHistory, formatWhen } from "../playHistory.js";

const NAVY = "#0D1B2A";

export function useResultHistory(listId, what = "ce jeu") {
  const [history, setHistory] = useState(() => getHistory(listId));
  const [open, setOpen] = useState(false);
  const confirmingRef = useRef(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !confirmingRef.current) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const add = (text) => setHistory(addResult(listId, text));
  const clear = async () => {
    confirmingRef.current = true;
    const yes = await askConfirm({ title: "Vider l'historique ?", message: `Les résultats de ${what} seront effacés de ton téléphone.`, confirmLabel: "Vider", danger: true });
    confirmingRef.current = false;
    if (yes) setHistory(clearHistory(listId));
  };
  return { history, open, toggle: () => setOpen((o) => !o), add, clear };
}

// L'icône horloge : 48 px, comme le bouton son (anneau discret et icône grise fermée ; anneau et icône verts ouverte).
export function HistoryToggle({ open, onClick }) {
  return (
    <button
      type="button"
      data-history-toggle
      aria-label="Historique"
      title="Historique"
      aria-expanded={open}
      onClick={onClick}
      style={{
        width: "48px",
        height: "48px",
        borderRadius: "50%",
        border: "none",
        padding: 0,
        background: NAVY,
        boxShadow: open ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      <NavIcon name="clock" size={22} color={open ? COLORS.amber : COLORS.inkSoft} />
    </button>
  );
}

// La feuille : elle recouvre la zone de jeu (son conteneur est en `position: relative`) ; `bottom` (px) la raccourcit par le bas quand l'icône est posée sur la zone et non dessous (The Coin Flip) et `top` (px) par le haut quand la zone touche l'élément du dessus (The Number Draw). Le titre porte une petite barre verte et le nombre de résultats gardés. Les résultats du plus récent au plus ancien, le plus récent en vert ; la croix vide la liste (avec confirmation).
export function HistorySheet({ history, onClear, top = 0, bottom = 0 }) {
  return (
    <div
      data-result-history
      role="region"
      aria-label="Historique des résultats"
      style={{ position: "absolute", top, bottom, left: 0, right: 0, width: "100%", maxWidth: "400px", margin: "0 auto", zIndex: 2, boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "12px 12px 8px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <span data-history-bar aria-hidden="true" style={{ width: "4px", height: "18px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
          <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: COLORS.ink }}>Historique</span>
          {history.length > 0 && (
            <span data-history-count aria-label={`${history.length} résultat${history.length > 1 ? "s" : ""}`} style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "15px", color: COLORS.inkSoft }}>
              {history.length}
            </span>
          )}
        </div>
        {history.length > 0 && (
          <button type="button" data-history-clear aria-label="Vider l'historique" title="Vider l'historique" onClick={onClear} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", background: "none", border: "none", padding: 0, cursor: "pointer" }}>
            <NavIcon name="x" size={18} color={COLORS.inkSoft} />
          </button>
        )}
      </div>
      {history.length === 0 ? (
        <div data-history-empty style={{ padding: "8px 16px", fontSize: "13.5px", color: COLORS.inkSoft }}>
          Aucun résultat pour le moment.
        </div>
      ) : (
        <ol data-history-list style={{ listStyle: "none", margin: 0, padding: "0 16px 8px", overflowY: "auto", flex: 1, minHeight: 0 }}>
          {history.map((h, i) => (
            <li key={h.at + ":" + i} data-history-item style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px", padding: "10px 0", borderTop: i === 0 ? "none" : `1px solid ${COLORS.paperAlt}` }}>
              <span style={{ fontSize: "15px", fontWeight: i === 0 ? 800 : 600, color: i === 0 ? COLORS.amber : COLORS.ink, overflowWrap: "anywhere", minWidth: 0 }}>{h.text}</span>
              <span style={{ fontSize: "12.5px", color: COLORS.inkSoft, flexShrink: 0 }}>{formatWhen(h.at)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
