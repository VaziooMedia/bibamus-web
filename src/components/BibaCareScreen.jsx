// ============================================================
// BibaCare (demandé par Mehdi le 2026-12-30) : une page par section, pour que l'accueil reste léger quand les fonctionnalités s'ajouteront.
//   - `view` "hub"   : l'accueil, une ligne par section (Pause alcool, Jours sans alcool ; Pause cigarette et Lendemain de sortie sont grisées « Soon ») ;
//   - `view` "pause" : la Pause alcool (choix de la durée, puis l'anneau de progression, puis le bilan) ;
//   - `view` "days"  : les Jours sans alcool (série, record, calendrier du mois), déplacés de Mes Statistiques.
// Le titre est un bandeau avec une ligne de pouls (choix B de Mehdi). Un verre alcoolisé encodé dans l'app marque le jour d'une chope et l'emporte sur la coche.
// L'accord (données de santé) est demandé une seule fois, à la première pause ou à la première coche ; la case n'est jamais cochée d'avance.
// ============================================================
import React, { useCallback, useEffect, useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, PrimaryButton } from "./ui.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { notify } from "./MessageToast.jsx";
import beerIconUrl from "../assets/brand/beer.svg";
import { loadMyCare, setCareFreeDays, startCarePause, closeCarePause, giveCareConsent, addDays, daysBetween, formatCareDay, isFreeDay, careStreaks, openCarePause } from "../data/bibaCare.js";

const FAILED = "Impossible pour le moment.\nRéessaie dans un instant.";
const cardStyle = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "16px" };
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

export const CARE_DAY_RULE = "Une journée va de 6 h à 6 h.\nUn verre à 2 h du matin compte pour la veille.";

function Tick({ size = 15, color = COLORS.amber }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
const Beer = ({ size = 16 }) => <img src={beerIconUrl} alt="" style={{ width: `${size}px`, height: `${size}px`, flexShrink: 0 }} />;
const Bar = ({ height = 14 }) => <span style={{ width: "4px", height: `${height}px`, borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />;

// Le bandeau de titre : icône dans un rond, titre, ligne de pouls, et une croix facultative.
function CareTitle({ icon, children, onClose, closeLabel }) {
  return (
    <div data-care-title style={{ display: "flex", alignItems: "center", gap: "12px", margin: "4px 0 18px", padding: "16px", borderRadius: "14px", border: `2px solid ${COLORS.paperAlt}`, background: `linear-gradient(100deg, ${COLORS.surface} 35%, #14493a)`, overflow: "hidden" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, boxShadow: "0 0 0 4px rgba(57,255,102,0.12)", flexShrink: 0 }}>
        <NavIcon name={icon} size={22} color={COLORS.amber} />
      </span>
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "clamp(21px, 6.6vw, 26px)", margin: 0, whiteSpace: "nowrap" }}>{children}</h1>
      <svg aria-hidden="true" viewBox="0 0 110 60" preserveAspectRatio="xMaxYMid meet" style={{ flex: 1, minWidth: 0, height: "54px", margin: "-8px 0", opacity: 0.6 }} fill="none" stroke={COLORS.amber} strokeWidth="1.6" strokeLinejoin="round">
        <path d="M-200 32H18l7-8 8 8h8l6 7 10-32 12 44 8-19h10l7-7 7 7H140" />
      </svg>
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

function SectionRow({ title, subtitle, onClick, dataKey }) {
  const soon = !onClick;
  return (
    <div style={{ position: "relative", marginBottom: "14px" }}>
      <button
        type="button"
        data-care-section={dataKey}
        onClick={onClick}
        disabled={soon}
        style={{ ...cardStyle, borderRadius: "12px", padding: "14px", width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "12px", textAlign: "left", font: "inherit", color: COLORS.ink, cursor: soon ? "default" : "pointer", opacity: soon ? 0.55 : 1 }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, fontSize: "15px" }}>
            <Bar />
            {title}
          </span>
          <span style={{ display: "block", fontSize: "12.5px", color: COLORS.inkSoft, margin: "3px 0 0 12px", minHeight: "15px" }}>{subtitle}</span>
        </span>
        {!soon && (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={COLORS.inkSoft} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        )}
      </button>
      {soon && <span style={{ position: "absolute", top: "-7px", right: "12px", fontSize: "9px", fontWeight: 700, letterSpacing: "0.5px", color: COLORS.pinkFluo, background: COLORS.paperAlt, borderRadius: "999px", padding: "3px 8px" }}>Soon</span>}
    </div>
  );
}

// La fenêtre de démarrage d'une pause (`endDay`), ou de la seule demande d'accord (première coche, sans pause).
function StartSheet({ care, endDay, busy, onConfirm, onCancel }) {
  const [accepted, setAccepted] = useState(false);
  const needConsent = !care.consent;
  const ready = !busy && (!needConsent || accepted);
  const text = { fontSize: "13.5px", lineHeight: 1.5, margin: "0 0 14px", whiteSpace: "pre-line" };
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="care-sheet-title" onClick={onCancel} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 3100 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "20px 20px calc(24px + env(safe-area-inset-bottom, 0px))", width: "100%", maxWidth: "480px", maxHeight: "90vh", overflowY: "auto", boxSizing: "border-box" }}>
        <h2 id="care-sheet-title" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", margin: "0 0 12px", display: "flex", alignItems: "center", gap: "10px" }}>
          <Bar height={18} />
          {endDay ? `Pause alcool de ${plural(daysBetween(care.today, endDay) + 1, "jour")}` : "Jours sans alcool"}
        </h2>
        {endDay && (
          <p style={text}>
            Du {formatCareDay(care.today)} au {formatCareDay(endDay)}.
          </p>
        )}
        <p style={{ ...text, color: COLORS.inkSoft }}>{CARE_DAY_RULE}</p>
        {endDay && (
          <p data-care-warning style={{ ...text, borderLeft: `3px solid ${COLORS.pinkFluo}`, paddingLeft: "11px" }}>{"Tu bois tous les jours ou presque ?\nParles-en à ton médecin avant d'arrêter.\nUn arrêt brutal peut être dangereux."}</p>
        )}
        {needConsent && (
          <button type="button" role="checkbox" aria-checked={accepted} onClick={() => setAccepted((a) => !a)} style={{ display: "flex", alignItems: "flex-start", gap: "11px", background: "none", border: "none", padding: 0, margin: "0 0 18px", font: "inherit", color: COLORS.ink, textAlign: "left", cursor: "pointer" }}>
            <span style={{ width: "22px", height: "22px", boxSizing: "border-box", borderRadius: "6px", border: `2px solid ${accepted ? COLORS.amber : COLORS.inkSoft}`, background: accepted ? COLORS.amber : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{accepted && <Tick size={14} color={COLORS.paper} />}</span>
            <span style={{ fontSize: "13.5px", lineHeight: 1.5 }}>
              J'accepte que Bibamus enregistre ces données de santé.
              <br />
              <span style={{ color: COLORS.inkSoft }}>Toi seul peux les voir.</span>
            </span>
          </button>
        )}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
          <PrimaryButton onClick={onConfirm} disabled={!ready} style={{ padding: "12px 22px", fontSize: "15px" }}>
            {endDay ? "Commencer" : "Continuer"}
          </PrimaryButton>
          <button type="button" onClick={onCancel} style={{ background: "none", border: "none", padding: "10px", fontSize: "14px", fontWeight: 700, color: COLORS.inkSoft, cursor: "pointer" }}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

const DURATIONS = [7, 14, 30];
function PauseChoice({ care, onStart }) {
  const [days, setDays] = useState(30); // un nombre de jours, ou "free" (Libre : une date de fin)
  const [end, setEnd] = useState(addDays(care.today, 30));
  const maxEnd = addDays(care.today, 365);
  const endDay = days === "free" ? end : addDays(care.today, days - 1);
  return (
    <div style={cardStyle}>
      <div role="radiogroup" aria-label="Durée de la pause" style={{ display: "flex", flexWrap: "wrap", gap: "7px", marginBottom: "16px" }}>
        {[...DURATIONS, "free"].map((d) => (
          <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} style={{ background: days === d ? COLORS.amber : "transparent", color: days === d ? COLORS.paper : COLORS.ink, border: `2px solid ${days === d ? COLORS.amber : COLORS.paperAlt}`, borderRadius: "999px", padding: "7px 14px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
            {d === "free" ? "Libre" : `${d} j`}
          </button>
        ))}
      </div>
      {days === "free" && (
        <div style={{ marginBottom: "16px" }}>
          <EndDayCalendar today={care.today} value={end} maxDay={maxEnd} onChange={setEnd} />
          <p data-care-end-text style={{ fontSize: "14px", textAlign: "center", margin: "14px 0 0" }}>
            Jusqu'au <b>{formatCareDay(end, end.slice(0, 4) !== care.today.slice(0, 4))}</b> <span style={{ color: COLORS.inkSoft }}>({plural(daysBetween(care.today, end) + 1, "jour")})</span>
          </p>
        </div>
      )}
      <div style={{ textAlign: "center" }}>
        <PrimaryButton onClick={() => onStart(endDay)} style={{ padding: "12px 22px", fontSize: "15px" }}>
          Commencer
        </PrimaryButton>
      </div>
    </div>
  );
}

function Ring({ value, total }) {
  const r = 50;
  const length = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={`Jour ${value} sur ${total}`} style={{ position: "relative", width: "120px", height: "120px", flexShrink: 0 }}>
      <svg width="120" height="120" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="60" cy="60" r={r} fill="none" stroke={COLORS.paperAlt} strokeWidth="9" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={COLORS.amber} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(length * value) / total} ${length}`} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "34px", lineHeight: 1 }}>{value}</span>
        <span style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginTop: "3px" }}>sur {plural(total, "jour")}</span>
      </div>
    </div>
  );
}

// « Aujourd'hui » (ou « Hier », tant qu'il n'est pas renseigné) : cocher ou décocher la journée ; une chope quand un verre est encodé.
function DayPill({ care, day, label, onToggle }) {
  const drank = care.alcoholDays.has(day);
  const free = isFreeDay(care, day);
  return (
    <button type="button" data-care-day={label} aria-pressed={free} disabled={drank} onClick={() => onToggle(day)} style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: free ? COLORS.amber : "transparent", color: free ? COLORS.paper : COLORS.ink, border: `2px solid ${drank ? COLORS.paperAlt : COLORS.amber}`, borderRadius: "999px", padding: "7px 14px", fontSize: "13px", fontWeight: 700, cursor: drank ? "default" : "pointer" }}>
      {drank ? <Beer /> : <Tick size={14} color={free ? COLORS.paper : COLORS.amber} />}
      {label}
    </button>
  );
}

function PauseProgress({ care, pause, onToggle, onNew }) {
  const yesterday = addDays(care.today, -1);
  const askYesterday = yesterday >= pause.start && yesterday <= pause.end && !care.freeDays.has(yesterday) && !care.alcoholDays.has(yesterday);
  const line = { display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" };
  return (
    <>
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: "20px" }}>
        <Ring value={pause.dayNumber} total={pause.total} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "9px" }}>
          <div style={line}>
            <Tick />
            <span>
              <b>{pause.free}</b> sans alcool
            </span>
          </div>
          {pause.alcohol > 0 && (
            <div style={line}>
              <Beer />
              <span>
                <b>{pause.alcohol}</b> avec
              </span>
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "5px" }}>
            {askYesterday && <DayPill care={care} day={yesterday} label="Hier" onToggle={onToggle} />}
            {pause.finished ? (
              <PrimaryButton onClick={onNew} style={{ padding: "10px 16px", fontSize: "14px" }}>
                Nouvelle pause
              </PrimaryButton>
            ) : (
              <DayPill care={care} day={care.today} label="Aujourd'hui" onToggle={onToggle} />
            )}
          </div>
        </div>
      </div>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", margin: "12px 0 0" }}>
        Du {formatCareDay(pause.start)} au {formatCareDay(pause.end)}
      </p>
    </>
  );
}

const monthOf = (day) => day.slice(0, 7);
const shiftMonth = (month, n) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const cellStyle = { width: "32px", height: "32px", boxSizing: "border-box", borderRadius: "50%", margin: "0 auto", padding: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "inherit", fontSize: "12px" };

// La grille d'un mois (lundi en premier), commune aux Jours sans alcool et au choix de la date de fin : `bandOf(jour)` rend la période { start, end } à souligner d'une bande verte, `renderDay(jour)` le bouton du jour.
function MonthGrid({ initialMonth, firstMonth, lastMonth, bandOf, renderDay }) {
  const [month, setMonth] = useState(initialMonth);
  const first = `${month}-01`;
  const count = daysBetween(first, `${shiftMonth(month, 1)}-01`);
  const days = Array.from({ length: count }, (_, i) => addDays(first, i));
  const weekday = (d) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7; // lundi = 0
  const title = new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${first}T12:00:00Z`));
  const arrow = (direction, enabled) => (
    <button type="button" aria-label={direction < 0 ? "Mois précédent" : "Mois suivant"} disabled={!enabled} onClick={() => setMonth(shiftMonth(month, direction))} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", display: "flex", cursor: enabled ? "pointer" : "default" }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={enabled ? COLORS.amber : COLORS.paperAlt} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={direction < 0 ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
      </svg>
    </button>
  );
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
        {arrow(-1, month > firstMonth)}
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "15px" }}>{title.charAt(0).toUpperCase() + title.slice(1)}</span>
        {arrow(1, month < lastMonth)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: "7px", textAlign: "center" }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((l, i) => (
          <span key={i} style={{ fontSize: "11px", fontWeight: 700, color: COLORS.inkSoft }}>
            {l}
          </span>
        ))}
        {days.map((d, i) => {
          const band = bandOf(d);
          const roundLeft = band && (d === band.start || weekday(d) === 0 || i === 0) ? 19 : 0;
          const roundRight = band && (d === band.end || weekday(d) === 6 || i === count - 1) ? 19 : 0;
          return (
            <div key={d} style={{ gridColumnStart: i === 0 ? weekday(d) + 1 : "auto", padding: "3px 0", background: band ? "rgba(57,255,102,0.13)" : "transparent", borderRadius: `${roundLeft}px ${roundRight}px ${roundRight}px ${roundLeft}px` }}>
              {renderDay(d)}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Calendar({ care, onToggle }) {
  const thisMonth = monthOf(care.today);
  return (
    <MonthGrid
      initialMonth={thisMonth}
      firstMonth={shiftMonth(thisMonth, -36)}
      lastMonth={care.pauses.reduce((max, p) => (monthOf(p.end) > max ? monthOf(p.end) : max), thisMonth)}
      bandOf={(d) => care.pauses.find((p) => p.kind === "alcohol" && d >= p.start && d <= p.end)}
      renderDay={(d) => {
        const drank = care.alcoholDays.has(d);
        const free = isFreeDay(care, d);
        const editable = d <= care.today && !drank;
        return (
          <button
            type="button"
            data-care-cell={d}
            disabled={!editable}
            aria-pressed={free}
            aria-label={`${formatCareDay(d)}${drank ? ", avec alcool" : free ? ", sans alcool" : ""}`}
            onClick={() => onToggle(d)}
            style={{ ...cellStyle, fontWeight: d === care.today ? 700 : 400, color: d === care.today ? COLORS.ink : COLORS.inkSoft, background: drank ? "#3D2C14" : free ? "#16301F" : "transparent", border: d === care.today ? `2px solid ${COLORS.amber}` : "none", opacity: d > care.today ? 0.6 : 1, cursor: editable ? "pointer" : "default" }}
          >
            {drank ? <Beer /> : free ? <Tick /> : Number(d.slice(8))}
          </button>
        );
      }}
    />
  );
}

// « Libre » : la date de fin de la pause, touchée dans le calendrier (demandé par Mehdi le 2026-12-30, à la place du sélecteur de date de l'iPhone).
function EndDayCalendar({ today, value, maxDay, onChange }) {
  return (
    <MonthGrid
      initialMonth={monthOf(value)}
      firstMonth={monthOf(today)}
      lastMonth={monthOf(maxDay)}
      bandOf={(d) => (d >= today && d <= value ? { start: today, end: value } : null)}
      renderDay={(d) => {
        const allowed = d >= today && d <= maxDay;
        const chosen = d === value;
        return (
          <button
            type="button"
            data-care-end={d}
            disabled={!allowed}
            aria-pressed={chosen}
            aria-label={formatCareDay(d, true)}
            onClick={() => onChange(d)}
            style={{ ...cellStyle, fontWeight: chosen || d === today ? 700 : 400, color: chosen ? COLORS.paper : allowed ? COLORS.ink : COLORS.inkSoft, background: chosen ? COLORS.amber : "transparent", border: d === today && !chosen ? `2px solid ${COLORS.amber}` : "none", opacity: allowed ? 1 : 0.45, cursor: allowed ? "pointer" : "default" }}
          >
            {Number(d.slice(8))}
          </button>
        );
      }}
    />
  );
}

function DaysView({ care, onToggle }) {
  const { current, best } = careStreaks(care);
  const stat = (value, label, color) => (
    <div style={{ flex: 1, textAlign: "center" }}>
      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, color }}>{value}</div>
      <div style={{ fontSize: "11px", fontWeight: 600, color: COLORS.inkSoft }}>{label}</div>
    </div>
  );
  return (
    <>
      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: "16px" }}>
          {stat(current, `jour${current > 1 ? "s" : ""} d'affilée`, COLORS.amber)}
          <span style={{ width: "1px", height: "32px", background: COLORS.paperAlt }} />
          {stat(best, "record", COLORS.ink)}
        </div>
        <Calendar care={care} onToggle={onToggle} />
      </div>
      <p data-care-day-rule style={{ fontSize: "12px", lineHeight: 1.5, color: COLORS.inkSoft, whiteSpace: "pre-line", textAlign: "center", margin: "12px 0 0" }}>
        {CARE_DAY_RULE}
      </p>
    </>
  );
}

export function BibaCareScreen({ view = "hub", onNavigate, onBack }) {
  const [care, setCare] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(null); // { endDay } (une pause à lancer) ou { day } (une première coche : l'accord d'abord)

  const reload = useCallback(async () => {
    const next = await loadMyCare();
    if (next) setCare(next);
    setFailed(!next);
    return !!next;
  }, []);
  // Relu en revenant au premier plan : le jour a pu changer (6 h), un verre a pu être encodé ailleurs.
  useEffect(() => {
    reload();
    const onVisible = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const run = async (action) => {
    if (busy) return false;
    setBusy(true);
    const result = await action();
    if (result.error) notify(FAILED, "error");
    await reload();
    setBusy(false);
    return !result.error;
  };

  const toggleDay = async (day) => {
    if (busy) return;
    if (!care.consent) {
      setSheet({ day });
      return;
    }
    const free = !care.freeDays.has(day);
    const freeDays = new Set(care.freeDays);
    if (free) freeDays.add(day);
    else freeDays.delete(day);
    setCare({ ...care, freeDays }); // tout de suite à l'écran ; la relecture remet la vérité du compte
    await run(() => setCareFreeDays([day], free));
  };

  const confirmSheet = async () => {
    const { endDay, day } = sheet;
    const ok = await run(async () => {
      if (!care.consent) {
        const consent = await giveCareConsent(care.today);
        if (consent.error) return consent;
      }
      return endDay ? startCarePause(endDay) : setCareFreeDays([day], true);
    });
    if (ok) setSheet(null);
  };
  const cancelSheet = useCallback(() => setSheet(null), []);

  const pause = care ? openCarePause(care) : null;
  const closePause = async () => {
    if (!pause.finished && !(await askConfirm({ title: "Arrêter la pause ?", message: "Tes jours cochés restent.", confirmLabel: "Arrêter", danger: true }))) return;
    await run(() => closeCarePause(pause.id));
  };

  const streak = care ? careStreaks(care).current : 0;
  const pauseLine = !care ? "" : !pause ? "7, 14, 30 jours ou plus" : pause.finished ? "Terminée" : `Jour ${pause.dayNumber} sur ${pause.total}`;
  const back = view === "hub" ? onBack : () => onNavigate("hub");

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={back} />
      {view === "hub" && (
        <CareTitle icon="activity">
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: COLORS.amber }}>Care</span>
        </CareTitle>
      )}
      {view === "pause" && (
        <CareTitle icon="pause" onClose={pause ? closePause : undefined} closeLabel={pause?.finished ? "Fermer le bilan" : "Arrêter la pause"}>
          {pause?.finished ? "Terminée !" : "Pause alcool"}
        </CareTitle>
      )}
      {view === "days" && <CareTitle icon="calendar">Jours sans alcool</CareTitle>}

      {failed && !care && (
        <div data-care-failed style={{ fontSize: "13px", color: COLORS.inkSoft }}>
          <p style={{ whiteSpace: "pre-line", margin: "0 0 10px" }}>{FAILED}</p>
          <button type="button" onClick={reload} style={{ background: "none", border: "none", padding: 0, color: COLORS.amber, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}>
            Réessayer
          </button>
        </div>
      )}

      {view === "hub" && !(failed && !care) && (
        <>
          <SectionRow dataKey="pause" title="Pause alcool" subtitle={pauseLine} onClick={() => onNavigate("pause")} />
          <SectionRow dataKey="days" title="Jours sans alcool" subtitle={care ? `${plural(streak, "jour")} d'affilée` : ""} onClick={() => onNavigate("days")} />
          <SectionRow dataKey="tobacco" title="Pause cigarette" subtitle="Ta période sans fumer" />
          <SectionRow dataKey="dayafter" title="Lendemain de sortie" subtitle="Le bilan de ta soirée" />
        </>
      )}
      {view === "pause" && care && (pause ? <PauseProgress care={care} pause={pause} onToggle={toggleDay} onNew={() => run(() => closeCarePause(pause.id))} /> : <PauseChoice care={care} onStart={(endDay) => setSheet({ endDay })} />)}
      {view === "days" && care && <DaysView care={care} onToggle={toggleDay} />}

      {sheet && care && <StartSheet care={care} endDay={sheet.endDay} busy={busy} onConfirm={confirmSheet} onCancel={cancelSheet} />}
      <PageFooterNav onBack={back} />
    </div>
  );
}
