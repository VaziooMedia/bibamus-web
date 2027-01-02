// ============================================================
// BibaCal : choisir les Bibax à inviter à un événement privé (décidé par Mehdi le 2026-12-25 ; cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md, SQL 24).
// Une surcouche plein écran par-dessus le formulaire de création et la fiche. On ne peut inviter que ses Bibax confirmés (lus par `get_my_bibax`) ;
// ceux qui sont déjà invités (`excludeIds`) n'apparaissent pas. Une case ronde à droite de chaque ligne ; le bouton du bas dit combien sont choisis.
// `maxCount` : le nombre de personnes qu'on peut encore ajouter (300 invités au plus, sans compter le créateur).
// `limitText` et `emptyText` : d'autres textes pour le message de limite et pour « aucun Bibax » (BibaMeet, « Prévenir un Bibax de confiance », 2027-01-02 : 2 Bibax au plus).
// Inviter un BibaClub (décidé par Mehdi le 2026-12-25, SQL 26) : quand je suis membre actif d'au moins un BibaClub, deux pastilles « Bibax » et « BibaClub » apparaissent en haut ; on peut choisir
// des Bibax et des BibaClubs ensemble (les choix se gardent d'une pastille à l'autre). Sans BibaClub, rien ne change. `initialClubs` : les BibaClubs déjà choisis ; `allowClubs={false}` les masque.
// `onConfirm(people, clubs)` reçoit les Bibax choisis ({ userId, name, lastName, avatarUrl }) et les BibaClubs choisis ({ id, name, photoUrl }).
// ============================================================
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { ScreenTitle } from "./MyFavoritesScreen.jsx";
import { loadMyBibax } from "../data/sharedDirectories.js";
import { loadMyClubsToInvite } from "../data/bibaCal.js";

const SEARCH_FROM = 7; // le champ de recherche apparaît quand il y a plus de 6 Bibax à choisir, et de même quand il y a plus de 6 BibaClubs (Mehdi, 2026-12-27 : « une barre de recherche pour les 2 cas »)

const fullName = (b) => [b.name, b.lastName].filter(Boolean).join(" ") || "Bibax";
const normalize = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function PrivateEventInvitePicker({ title = null, confirmLabel = "Inviter", excludeIds = null, initialSelected = [], initialClubs = [], allowClubs = true, maxCount = 300, limitText = null, emptyText = null, busy = false, error = "", onConfirm, onClose }) {
  const [people, setPeople] = useState(null);
  const [selected, setSelected] = useState(() => new Set(initialSelected.map((p) => p.userId)));
  // Mes BibaClubs : null (lecture en cours) ou la liste ; la pastille « BibaClub » n'existe que s'il y en a au moins un.
  const [clubs, setClubs] = useState(null);
  const [selectedClubs, setSelectedClubs] = useState(() => new Set(initialClubs.map((c) => c.id)));
  const [tab, setTab] = useState("bibax");
  const [query, setQuery] = useState("");
  const [clubQuery, setClubQuery] = useState(""); // la recherche de la pastille BibaClub est à part : changer de pastille ne garde pas le texte de l'autre
  const [limitHit, setLimitHit] = useState(false);
  const searchRef = useRef(null); // le champ de recherche affiché (un seul à la fois) : la croix d'effacement lui rend le focus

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

  useEffect(() => {
    if (!allowClubs) {
      setClubs([]);
      return undefined;
    }
    let cancelled = false;
    loadMyClubsToInvite().then((list) => {
      if (!cancelled) setClubs(list);
    });
    return () => {
      cancelled = true;
    };
  }, [allowClubs]);

  const toggleClub = (clubId) => {
    setSelectedClubs((prev) => {
      const next = new Set(prev);
      if (next.has(clubId)) next.delete(clubId);
      else next.add(clubId);
      return next;
    });
  };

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
  const cq = normalize(clubQuery.trim());
  const shownClubs = clubs === null ? [] : cq ? clubs.filter((c) => normalize(c.name).includes(cq)) : clubs;
  const hasClubs = clubs !== null && clubs.length > 0;
  // Le titre : « Inviter des Bibax » ; dès que je peux aussi inviter un BibaClub, simplement « Inviter ».
  const heading = title || (hasClubs ? "Inviter" : "Inviter des Bibax");
  const showClubs = hasClubs && tab === "club";
  const count = selected.size + selectedClubs.size;
  const confirm = () => {
    if (busy || !people || clubs === null) return;
    // Les BibaClubs choisis, tels que la liste les a lus (un club dont je ne suis plus membre n'y est plus : il ne part pas).
    const chosenClubs = clubs.filter((c) => selectedClubs.has(c.id)).map((c) => ({ id: c.id, name: c.name, photoUrl: c.photoUrl }));
    onConfirm(people.filter((b) => selected.has(b.userId)).map((b) => ({ userId: b.userId, name: b.name, lastName: b.lastName, avatarUrl: b.avatarUrl })), chosenClubs);
  };
  // Le champ de recherche (petite loupe, sans texte d'exemple, petite croix pour tout effacer d'un coup, demandée par Mehdi le 2026-12-27 ; la même que celle des autres barres de recherche de l'app), le même pour les deux pastilles.
  const searchField = (value, onChange, label, dataKey) => (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", boxSizing: "border-box", width: "100%", padding: "10px 14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, margin: "0 0 12px" }}>
      <NavIcon name="search" size={17} color={COLORS.inkSoft} />
      <input
        {...{ [dataKey]: true }}
        ref={searchRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        style={{ flex: 1, minWidth: 0, border: "none", background: "none", outline: "none", color: COLORS.ink, fontSize: "16px", fontFamily: "inherit", padding: 0 }}
      />
      <button
        type="button"
        data-invite-search-clear
        onClick={() => {
          onChange("");
          searchRef.current?.focus();
        }}
        aria-label="Effacer la recherche"
        style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", margin: "-4px", flexShrink: 0, display: value.length > 0 ? "flex" : "none" }}
      >
        <NavIcon name="x" size={15} color={COLORS.inkSoft} />
      </button>
    </div>
  );
  // Onglet non sélectionné : le texte reste clair, mais le « x » de Bibax et le « Club » de BibaClub restent en vert fluo (écriture habituelle des marques) ; sélectionné : tout le mot est en vert fluo (décidé par Mehdi le 2026-12-26).
  const tabButton = (key, label, n) => {
    const on = tab === key;
    return (
      <button
        key={key}
        type="button"
        role="tab"
        aria-selected={on}
        data-invite-tab={key}
        onClick={() => setTab(key)}
        style={{ flex: "1 1 0", minWidth: 0, padding: "9px 6px", borderRadius: "10px", border: `2px solid ${on ? COLORS.amber : COLORS.paperAlt}`, background: COLORS.surfaceAlt, cursor: "pointer", fontFamily: "inherit", fontSize: "13.5px", fontWeight: 700, color: on ? COLORS.amber : COLORS.ink, whiteSpace: "nowrap" }}
      >
        {label}
        {n > 0 && <span style={{ color: COLORS.inkSoft, fontWeight: 600 }}>{` (${n})`}</span>}
      </button>
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-label={heading}
      data-invite-picker
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3200, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <ScreenTitle>{heading}</ScreenTitle>

          {hasClubs && (
            <div role="tablist" aria-label="Qui inviter" style={{ display: "flex", gap: "8px", margin: "0 0 14px" }}>
              {tabButton("bibax", <>Biba<span style={{ color: COLORS.amber }}>x</span></>, selected.size)}
              {tabButton("club", <>Biba<span style={{ color: COLORS.amber }}>Club</span></>, selectedClubs.size)}
            </div>
          )}

          {showClubs && clubs.length >= SEARCH_FROM && searchField(clubQuery, setClubQuery, "Chercher un BibaClub", "data-invite-club-search")}
          {showClubs && shownClubs.length > 0 && (
            <div data-invite-clubs style={{ background: COLORS.surfaceAlt, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
              {shownClubs.map((c, i) => {
                const on = selectedClubs.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    data-invite-club={c.id}
                    data-selected={on ? "1" : "0"}
                    onClick={() => toggleClub(c.id)}
                    style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", background: "none", border: "none", borderTop: i === 0 ? "none" : `1px solid ${COLORS.paperAlt}`, textAlign: "left", cursor: "pointer", color: COLORS.ink, fontFamily: "inherit" }}
                  >
                    <EntityAvatar photoUrl={c.photoUrl} size={44} fallbackIcon="network" />
                    <span style={{ flex: 1, minWidth: 0, fontSize: "14.5px", fontWeight: 700, overflowWrap: "anywhere" }}>{c.name}</span>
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
          {showClubs && shownClubs.length === 0 && <p data-invite-club-no-result style={{ fontSize: "14px", color: COLORS.inkSoft }}>Aucun résultat.</p>}
          {showClubs && <p data-invite-clubs-note style={{ margin: "10px 2px 0", fontSize: "12.5px", color: COLORS.inkSoft }}>Tous les membres du club sont invités.</p>}

          {!showClubs && people === null && <p style={{ fontSize: "14px", color: COLORS.inkSoft }}>Chargement...</p>}
          {!showClubs && people !== null && people.length === 0 && <p data-invite-empty style={{ fontSize: "14px", color: COLORS.inkSoft }}>{emptyText || "Aucun Bibax à inviter."}</p>}

          {!showClubs && people !== null && people.length >= SEARCH_FROM && searchField(query, setQuery, "Chercher un Bibax", "data-invite-search")}

          {!showClubs && shown.length > 0 && (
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
          {!showClubs && people !== null && people.length > 0 && shown.length === 0 && <p style={{ fontSize: "14px", color: COLORS.inkSoft }}>Aucun résultat.</p>}

          {limitHit && <p data-invite-limit style={{ margin: "12px 0 0", fontSize: "13px", color: COLORS.alert, whiteSpace: "pre-line" }}>{limitText ? limitText : maxCount >= 300 ? "Tu ne peux pas inviter plus de 300 personnes." : maxCount <= 0 ? "Tu as déjà invité 300 personnes." : `Tu ne peux plus inviter que ${maxCount} personne${maxCount > 1 ? "s" : ""}.`}</p>}
          {error && <p data-invite-error style={{ margin: "12px 0 0", fontSize: "13px", color: COLORS.alert, whiteSpace: "pre-line" }}>{error}</p>}

          <div style={{ marginTop: "auto", paddingTop: "18px" }}>
            <PrimaryButton onClick={confirm} disabled={busy || people === null || clubs === null || (count === 0 && initialSelected.length === 0 && initialClubs.length === 0)} style={{ width: "100%" }}>
              {busy ? "Envoi..." : count > 0 ? `${confirmLabel} (${count})` : confirmLabel}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
