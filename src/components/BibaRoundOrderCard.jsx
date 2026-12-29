// ============================================================
// BibaRound : la commande reçue dans une conversation de BibaPing (Mehdi, 2026-12-29).
//
// Le contenu d'une bulle de message : le lieu, le nombre de consos, les lignes (« 3 × Jupiler · Mazout 25 cl »), le total quand toutes les lignes ont un prix, et, chez celui qui la reçoit,
// « Ouvrir dans BibaRound ». Celui qui l'a envoyée la voit aussi, sans bouton.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { MoneyAmount } from "./ui.jsx";
import { drinkTypeLabel, volumeUnit, formatQuantity } from "../utils.js";
import { orderCount } from "../bibaRoundOrder.js";

// « Jupiler · Mazout » : le point entre le produit et le dérivé est en vert fluo (Mehdi, 2026-12-29, 12:00). Sur un fond vert, il prend la couleur du texte (`dotColor`).
export function DrinkName({ entry, dotColor = COLORS.amber }) {
  if (!entry?.variantName) return <>{entry?.name}</>;
  return (
    <>
      {entry.name}
      <span data-variant-dot style={{ color: dotColor }}>{" · "}</span>
      {entry.variantName}
    </>
  );
}

const currencyOf = (c) => (c === "jeton" ? "jeton" : "euro");
const volumeText = (l) => (l.volumeCl != null && drinkTypeLabel(l.type) === "Bières & Cidres" ? ` ${formatQuantity(l.volumeCl)} ${volumeUnit(l.type)}` : "");

export function BibaRoundOrderCard({ order, mine, onOpen }) {
  const total = orderCount(order.lines);
  const everyLinePriced = order.lines.every((l) => l.price != null);
  const currencies = new Set(order.lines.map((l) => currencyOf(l.currency || order.venue?.defaultCurrency)));
  const totalCurrency = everyLinePriced && currencies.size === 1 ? [...currencies][0] : null;
  const totalPrice = totalCurrency ? Math.round(order.lines.reduce((sum, l) => sum + l.qty * l.price, 0) * 100) / 100 : null;
  const soft = mine ? "rgba(0,0,0,0.55)" : COLORS.inkSoft;
  const rule = mine ? "rgba(0,0,0,0.18)" : COLORS.paperAlt;

  return (
    <div data-testid="biba-round-order-card" style={{ minWidth: "190px", whiteSpace: "normal", textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "14px" }}>
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "14px" }}>
          <span>Biba</span>
          <span style={{ color: mine ? COLORS.paper : COLORS.amber }}>Round</span>
        </span>
        <span data-order-count style={{ fontSize: "11.5px", color: soft, whiteSpace: "nowrap" }}>
          {total} conso{total > 1 ? "s" : ""}
        </span>
      </div>
      {order.venue && (
        <div data-order-venue style={{ fontSize: "12px", color: soft, marginTop: "1px" }}>
          {order.venue.name}
        </div>
      )}
      <div style={{ borderTop: `1px solid ${rule}`, margin: "8px 0" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        {order.lines.map((l) => (
          <div key={l.key} data-order-line style={{ display: "flex", alignItems: "baseline", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
            <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, minWidth: "26px", whiteSpace: "nowrap" }}>{l.qty} ×</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <DrinkName entry={l} dotColor={mine ? COLORS.paper : COLORS.amber} />
              {volumeText(l) && <span style={{ color: soft, fontSize: "12px", whiteSpace: "nowrap" }}>{volumeText(l)}</span>}
            </span>
          </div>
        ))}
      </div>
      {totalPrice != null && (
        <div data-order-total style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: "10px", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "15px" }}>
          <span>Total</span>
          <span style={{ whiteSpace: "nowrap" }}>
            <MoneyAmount jetonIcon="pink" value={totalPrice} currency={totalCurrency} jetonIconSize={14} />
          </span>
        </div>
      )}
      {!mine && onOpen && (
        <button
          onClick={onOpen}
          data-testid="biba-round-order-open"
          style={{ marginTop: "12px", width: "100%", background: COLORS.amber, color: COLORS.paper, border: "none", borderRadius: "999px", padding: "7px 12px", fontSize: "12.5px", fontWeight: 700, cursor: "pointer" }}
        >
          Ouvrir dans BibaRound
        </button>
      )}
    </div>
  );
}
