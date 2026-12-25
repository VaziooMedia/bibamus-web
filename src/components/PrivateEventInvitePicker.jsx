// ============================================================
// BibaCal : choisir les Bibax à inviter à un événement privé (décidé par Mehdi le 2026-12-25 ; cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md, SQL 24).
// Une surcouche plein écran par-dessus le formulaire de création et la fiche. On ne peut inviter que ses Bibax confirmés (lus par `get_my_bibax`) ;
// ceux qui sont déjà invités (`excludeIds`) n'apparaissent pas. Une case ronde à droite de chaque ligne ; le bouton du bas dit combien sont choisis.
// `maxCount` : le nombre de personnes qu'on peut encore ajouter (300 invités au plus, sans compter le créateur).
// `onConfirm(people)` reçoit les Bibax choisis ({ userId, name, lastName, avatarUrl }).
// ============================================================
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { ScreenTitle } from "./MyFavoritesScreen.jsx";
import { loadMyBibax } from "../data/sharedDirectories.js";

const SEARCH_FROM = 7; // le champ de recherche apparaît quand il y a plus de 6 Bibax à choisir

const fullName = (b) => [b.name, b.lastName].filter(Boolean).join(" ") || "Bibax";
const normalize = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function PrivateEventInvitePicker({ title = "Inviter des Bibax", confirmLabel = "Inviter", excludeIds = null, initialSelected = [], maxCount = 300, busy = false, error = "", onConfirm, onClose }) {
  const [people, setPeople] = useState(null);
  const [selected, setSelected] = useState(() => new Set(initialSelected.map((p) => p.userId)));
  const [query, setQuery] = useState("");
  const [limitHit, setLimitHit] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadMyBibax().then((list) => {
      if (cancelled) return;
      const skip = excludeIds || new Set();
      const seen = new Set();
      const kept = list.filter((b) => b.userId && !skip.has(b.userId) && !seen.has(b.userId) && seen.add(b.userId));
      kept.sort((a, b) => fullName(a).localeCompare(fullName(b), "fr", { sensitivity: "base" }));
      setPeople(kept);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (userId) => {
    setLimitHit(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
        return next;
      }
      if (next.size >= maxCount) {
        setLimitHit(true);
        return prev;
      }
      next.add(userId);
      return next;
    });
  };

  const q = normalize(query.trim());
  const shown = people === null ? [] : q ? people.filter((b) => normalize(fullName(b)).includes(q)) : people;
  const count = selected.size;
  const confirm = () => {
    if (busy || !people) return;
    onConfirm(people.filter((b) => selected.has(b.userId)).map((b) => ({ userId: b.userId, name: b.name, lastName: b.lastName, avatarUrl: b.avatarUrl })));
  };

  return createPortal(
    <div
      role="dialog"
      aria-label={title}
      data-invite-picker
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3200, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <ScreenTitle>{title}</ScreenTitle>

          {people === null && <p style={{ fontSize: "14px", color: COLORS.inkSoft }}>Chargement...</p>}
          {people !== null && people.length === 0 && <p data-invite-empty style={{ fontSize: "14px", color: COLORS.inkSoft }}>Aucun Bibax à inviter.</p>}

          {people !== null && people.length >= SEARCH_FROM && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", boxSizing: "border-box", width: "100%", padding: "10px 14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, margin: "0 0 12px" }}>
              <NavIcon name="search" size={17} color={COLORS.inkSoft} />
              <input
                data-invite-search
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Chercher un Bibax"
                style={{ flex: 1, minWidth: 0, border: "none", background: "none", outline: "none", color: COLORS.ink, fontSize: "16px", fontFamily: "inherit", padding: 0 }}
              />
            </div>
          )}

          {shown.length > 0 && (
            <div style={{ background: COLORS.surfaceAlt, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
              {shown.map((b, i) => {
                const on = selected.has(b.userId);
                return (
                  <button
                    key={b.userId}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    data-invite-row={b.userId}
                    data-selected={on ? "1" : "0"}
                    onClick={() => toggle(b.userId)}
                    style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", background: "none", border: "none", borderTop: i === 0 ? "none" : `1px solid ${COLORS.paperAlt}`, textAlign: "left", color: "inherit", fontFamily: "inherit", cursor: "pointer" }}
                  >
                    <EntityAvatar photoUrl={b.avatarUrl} photoEmoji={null} size={44} />
                    <span style={{ flex: 1, minWidth: 0, fontSize: "14.5px", fontWeight: 700, overflowWrap: "anywhere" }}>{fullName(b)}</span>
                    <span
                      aria-hidden
                      style={{ width: "24px", height: "24px", borderRadius: "50%", flexShrink: 0, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", border: on ? "none" : `2px solid ${COLORS.inkSoft}88`, background: on ? COLORS.amber : "none" }}
                    >
                      {on && <NavIcon name="check" size={14} color={COLORS.paper} />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {people !== null && people.length > 0 && shown.length === 0 && <p style={{ fontSize: "14px", color: COLORS.inkSoft }}>Aucun résultat.</p>}

          {limitHit && <p data-invite-limit style={{ margin: "12px 0 0", fontSize: "13px", color: COLORS.alert, whiteSpace: "pre-line" }}>{maxCount >= 300 ? "Tu ne peux pas inviter plus de 300 personnes." : maxCount <= 0 ? "Tu as déjà invité 300 personnes." : `Tu ne peux plus inviter que ${maxCount} personne${maxCount > 1 ? "s" : ""}.`}</p>}
          {error && <p data-invite-error style={{ margin: "12px 0 0", fontSize: "13px", color: COLORS.alert, whiteSpace: "pre-line" }}>{error}</p>}

          <div style={{ marginTop: "auto", paddingTop: "18px" }}>
            <PrimaryButton onClick={confirm} disabled={busy || people === null || (count === 0 && initialSelected.length === 0)} style={{ width: "100%" }}>
              {busy ? "Envoi..." : count > 0 ? `${confirmLabel} (${count})` : confirmLabel}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
