// ============================================================
// Choix d'une date dans un petit calendrier à nous (décidé par Mehdi le 2026-12-27, pour le formulaire d'événement privé).
// Pourquoi : le calendrier natif de Safari sur iPhone ignore l'attribut `min` (aucun jour passé n'y est grisé) ; ici, les jours avant `min` sont grisés et ne se touchent pas, quel que soit l'appareil.
// Deux pièces : `DateField` (le champ, qui écrit la date « dim. 27/12/2026 ») et `CalendarPanel` (le mois, qui s'ouvre sous la rangée du champ). Les dates se passent et se rendent en « AAAA-MM-JJ » (jour de Bruxelles, sans heure).
// Le mois s'ouvre sur la date choisie (sinon sur `min`) ; ‹ › changent de mois, mais on ne remonte pas avant le mois de `min`. Un toucher sur un jour le choisit et ferme le calendrier (pas de bouton « OK »).
// Jour choisi : rond plein ambre ; aujourd'hui : rond contour ambre (sauf s'il est grisé) ; jours avant `min` : grisés, désactivés. La semaine commence le lundi.
// Le même calendrier sert à BibaCare depuis le 2026-12-30 (demandé par Mehdi : « que ça soit les mêmes, adapté »), avec des options que le formulaire n'utilise pas :
//   `max` (dernier jour permis), `firstMonth` / `lastMonth` (« AAAA-MM », bornes des flèches quand elles ne suivent pas min / max), `bandOf(jour)` (la période { start, end } à souligner d'une bande verte),
//   `dayLook(jour)` ({ content, style, disabled, pressed, label, attrs } pour adapter un jour : une coche, une chope), `bare` (sans cadre, quand il est déjà dans une carte).
// ============================================================
import React, { useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MONTHS_LOWER = MONTHS.map((m) => m.toLowerCase());
const DAY_SHORT = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const WEEK_HEAD = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

const pad = (n) => String(n).padStart(2, "0");
const toKey = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const parse = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return { y, m, d };
};
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m de 1 à 12
const weekdayOf = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = dimanche

// « 2026-12-27 » -> « dim. 27/12/2026 » ; vide si pas de date.
export function formatInputDate(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const { y, m, d } = parse(value);
  return `${DAY_SHORT[weekdayOf(y, m, d)]} ${pad(d)}/${pad(m)}/${y}`;
}

// Le champ : un bouton qui a l'allure des champs du formulaire ; un toucher ouvre ou ferme le calendrier. Sans date : « --/--/---- » en gris (comme « --:-- » d'un champ d'heure vide).
export function DateField({ id, dataKey, ariaLabel, value, open, onToggle, style }) {
  const text = formatInputDate(value);
  return (
    <button
      type="button"
      id={id}
      data-pev={dataKey}
      data-pev-datepicker
      data-value={value || ""}
      aria-label={`${ariaLabel}${text ? " : " + text : ""}`}
      aria-haspopup="dialog"
      aria-expanded={!!open}
      onClick={onToggle}
      style={{ ...style, display: "block", textAlign: "left", cursor: "pointer", whiteSpace: "nowrap", ...(open ? { borderColor: COLORS.amber } : {}) }}
    >
      {text || <span style={{ color: COLORS.inkSoft }}>--/--/----</span>}
    </button>
  );
}

// Le mois. `value` = jour choisi (ou ""), `min` = premier jour permis (ou ""), `today` = aujourd'hui (pour le contour).
export function CalendarPanel({ label, value, min, max, today, onPick, style, firstMonth, lastMonth, bandOf, dayLook, bare = false }) {
  const start = value && (!min || value >= min) ? value : min || today;
  const [view, setView] = useState(() => {
    const { y, m } = parse(start);
    return { y, m };
  });
  const viewMonth = `${view.y}-${pad(view.m)}`;
  const lowest = firstMonth || (min ? min.slice(0, 7) : "");
  const highest = lastMonth || (max ? max.slice(0, 7) : "");
  const canGoBack = !lowest || viewMonth > lowest;
  const canGoOn = !highest || viewMonth < highest;
  const go = (delta) => {
    setView((v) => {
      const idx = v.y * 12 + (v.m - 1) + delta;
      return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
    });
  };
  const lead = (weekdayOf(view.y, view.m, 1) + 6) % 7; // cases vides avant le 1er (semaine du lundi)
  const total = daysInMonth(view.y, view.m);
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(<span key={"b" + i} />);
  for (let d = 1; d <= total; d++) {
    const k = toKey(view.y, view.m, d);
    const look = dayLook ? dayLook(k) : null;
    const disabled = look?.disabled ?? ((!!min && k < min) || (!!max && k > max));
    const selected = k === value;
    const isToday = k === today;
    const dayButton = (
      <button
        key={k}
        type="button"
        data-pev-day={k}
        data-pev-datepicker
        disabled={disabled}
        aria-pressed={look?.pressed ?? selected}
        aria-label={`${d} ${MONTHS_LOWER[view.m - 1]} ${view.y}${look?.label ? `, ${look.label}` : ""}`}
        {...look?.attrs}
        onClick={() => onPick(k)}
        style={{
          width: "100%",
          maxWidth: "38px",
          height: "38px",
          margin: "0 auto",
          padding: 0,
          borderRadius: "50%",
          boxSizing: "border-box",
          border: !selected && !disabled && isToday ? `1.5px solid ${COLORS.amber}` : "1.5px solid transparent",
          background: selected ? COLORS.amber : "none",
          color: selected ? COLORS.paper : COLORS.ink,
          fontFamily: "inherit",
          fontSize: "15px",
          fontWeight: selected ? 700 : 500,
          opacity: disabled ? 0.3 : 1,
          cursor: disabled ? "not-allowed" : "pointer",
          ...look?.style,
        }}
      >
        {look?.content ?? d}
      </button>
    );
    if (!bandOf) {
      cells.push(dayButton);
      continue;
    }
    const band = bandOf(k);
    const column = (lead + d - 1) % 7;
    const left = band && (k === band.start || column === 0 || d === 1) ? "19px" : "0";
    const right = band && (k === band.end || column === 6 || d === total) ? "19px" : "0";
    cells.push(
      <span key={k} data-band={band ? "1" : undefined} style={{ display: "flex", background: band ? "rgba(57,255,102,0.13)" : "none", borderRadius: `${left} ${right} ${right} ${left}` }}>
        {dayButton}
      </span>
    );
  }
  const arrow = { background: "none", border: "none", padding: "8px", display: "flex", flexShrink: 0 };
  return (
    <div role={bare ? "group" : "dialog"} aria-label={label} data-pev-calendar data-pev-datepicker style={{ ...(bare ? null : { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "8px 8px 10px" }), boxSizing: "border-box", ...style }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
        <button type="button" data-pev-month="prev" data-pev-datepicker aria-label="Mois précédent" disabled={!canGoBack} onClick={() => go(-1)} style={{ ...arrow, opacity: canGoBack ? 1 : 0.3, cursor: canGoBack ? "pointer" : "not-allowed" }}>
          <span style={{ display: "flex", transform: "rotate(180deg)" }}>
            <NavIcon name="chevron-right" size={18} color={COLORS.inkSoft} />
          </span>
        </button>
        <span data-pev-month-title style={{ fontWeight: 700, fontSize: "14px" }}>
          {MONTHS[view.m - 1]} {view.y}
        </span>
        <button type="button" data-pev-month="next" data-pev-datepicker aria-label="Mois suivant" disabled={!canGoOn} onClick={() => go(1)} style={{ ...arrow, ...(canGoOn ? null : { opacity: 0.3 }), cursor: canGoOn ? "pointer" : "not-allowed" }}>
          <NavIcon name="chevron-right" size={18} color={COLORS.inkSoft} />
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: bandOf ? "5px" : "2px", textAlign: "center" }}>
        {WEEK_HEAD.map((w) => (
          <span key={w} style={{ fontSize: "11.5px", fontWeight: 600, color: COLORS.inkSoft, padding: "4px 0" }}>
            {w}
          </span>
        ))}
        {cells}
      </div>
    </div>
  );
}
