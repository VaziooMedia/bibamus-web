// ============================================================
// BibaCare (demandé par Mehdi le 2026-12-30) : une page par section, pour que l'accueil reste léger quand les fonctionnalités s'ajouteront.
//   - `view` "hub"   : l'accueil, une ligne par section (Pause alcool, Jours sans alcool, Pause cigarette, Lendemain de sortie) ;
//   - `view` "pause" : la Pause alcool (choix de la durée, puis l'anneau de progression, puis le bilan) ;
//   - `view` "days"  : les Jours sans alcool (série, record, calendrier du mois), déplacés de Mes Statistiques ;
//   - `view` "tobacco" : la Pause cigarette (2026-12-31) : durée, consommation et prix du paquet, puis l'anneau, l'argent économisé et le calendrier de la pause ;
//   - `view` "caffeine" : la Pause caféine (2026-12-31) : comme la Pause alcool ; café, thé, cola et energy drink encodés se notent tout seuls, la réponse de la personne l'emporte ;
//   - `view` "dayafter" : le Lendemain de sortie (2026-12-31) : les verres de la veille (déjà encodés ailleurs), les kcal en simple information, l'eau et la forme du jour ;
//   - `view` "reminder" : l'arrivée depuis le Push du soir, qui mène à la pause dont la journée manque (l'accueil si les deux manquent).
// Seul l'accueil a le bandeau (jeune pousse) ; les sections ont un titre sobre, comme les jeux de BibaPlay (Mehdi, 2026-12-31). Un verre alcoolisé encodé dans l'app marque le jour d'une chope et l'emporte sur la coche.
// L'accord (données de santé) est demandé une seule fois, à la première pause ou à la première coche ; la case n'est jamais cochée d'avance.
// ============================================================
import React, { useCallback, useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { BibaName } from "./BibaName.jsx";
import { ZeroLimitChoice } from "./ZeroLimitChoice.jsx";
import { FeatureTitle, SectionTitle } from "./FeatureTitle.jsx";
import { PageHeader, PageFooterNav, PrimaryButton } from "./ui.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { notify } from "./MessageToast.jsx";
import { CalendarPanel } from "./DatePicker.jsx";
import { formatMoney, parsePriceText, sanitizeDigitsText, sanitizeDecimalText, formatQuantity } from "../utils.js";
import { derivativeName } from "../beerDerivatives.js";
import { useBeerDerivativeList } from "../hooks/useBeerDerivatives.js";
import beerIconUrl from "../assets/brand/beer.svg";
import { loadMyCare, setCareFreeDays, startCarePause, closeCarePause, giveCareConsent, addDays, daysBetween, formatCareDay, isFreeDay, careStreaks, openCarePause, startTobaccoPause, setCareSmokeDay, tobaccoValue, suspendCarePause, resumeCarePause, isSuspendedDay, activePart, loadDayAfter, setDayAfter, careWeekday, startCaffeinePause, setCareCaffeineDay, caffeineOn } from "../data/bibaCare.js";

const FAILED = "Impossible pour le moment.\nRéessaie dans un instant.";
const cardStyle = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "16px" };
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

export const CARE_DAY_RULE = "Une journée va de 6 h à 6 h.\nUn verre à 2 h du matin compte pour la veille.";

const CARE_SMOKE_RULE = "Une journée va de 6 h à 6 h.\nUne cigarette à 2 h du matin compte pour la veille.";

const CARE_CAFFEINE_RULE = "Une journée va de 6 h à 6 h.\nUn café à 2 h du matin compte pour la veille.";

// Un montant : le sigle « € » plus petit que le nombre.
const Euros = ({ value }) => (
  <span style={{ whiteSpace: "nowrap" }}>
    {formatMoney(value, "euro").replace(/\s?€/, "")}
    <span style={{ fontSize: "0.7em", marginLeft: "0.2em" }}>€</span>
  </span>
);

// « Sans alcool » = 0,5 % ou moins, pas strictement 0,0 % (demande de Mehdi, 2026-12-31 : à signaler clairement, certains se lancent le défi du 0,0 % strict).
// « 0.0% » est la pastille des produits à 0,0 % (getAlcoholTierBadge, utils.js).
// `zero` : au démarrage d'une pause, la même note annonce aussi que BibaZERO s'active tout seul.
// `strict` : le défi « 0,0 % strict » ; `onStrict` : au démarrage, les deux limites se choisissent en haut du bloc.
function AlcoholFreeNote({ zero = false, strict = false, onStrict, style }) {
  const note = { fontSize: "12.5px", lineHeight: 1.5 };
  const limit = strict ? "0,0 %" : "≤ 0,5 %";
  return (
    <div data-care-alcohol-free style={{ background: COLORS.paper, border: `2px solid ${COLORS.amber}`, borderRadius: "12px", padding: "12px 14px", textAlign: "left", ...style }}>
      {onStrict && (
        <ZeroLimitChoice strict={strict} onChange={onStrict} style={{ marginBottom: "11px" }} />
      )}
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        {!onStrict && <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "21px", lineHeight: 1, color: COLORS.amber, whiteSpace: "nowrap", flexShrink: 0 }}>{limit}</span>}
        <span style={{ ...note, ...(onStrict && { minHeight: "57px" }) }}>
          <b>{strict ? "Ton défi : 0,0 % strict." : "« Sans alcool » veut dire 0,5 % ou moins, pas strictement 0,0 %."}</b>
          <br />
          <span style={{ color: COLORS.inkSoft }}>{strict ? "Une bière à 0,3 % ne te sera pas proposée." : onStrict ? "Une bière à 0,3 % reste permise." : "Ton défi est à 0,0 % ? Choisis les produits avec la pastille « 0.0% »."}</span>
        </span>
      </div>
      {zero && (
        <p data-care-zero-info style={{ ...note, margin: "11px 0 0", paddingTop: "11px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <BibaName name="BibaZERO" /> s'active tout seul dans <BibaName name="BibaSolo" /> et tes <BibaName name="BibaRoom" />.
        </p>
      )}
    </div>
  );
}

function Tick({ size = 15, color = COLORS.amber }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
const Beer = ({ size = 16 }) => <img src={beerIconUrl} alt="" style={{ width: `${size}px`, height: `${size}px`, flexShrink: 0 }} />;
const Bar = ({ height = 14 }) => <span style={{ width: "4px", height: `${height}px`, borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />;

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

// La fenêtre de démarrage d'une pause (`endDay` ; `plan` pour la cigarette), ou de la seule demande d'accord (première coche, sans pause).
function StartSheet({ care, endDay, plan, caffeine = false, title = "Jours sans alcool", busy, onConfirm, onCancel }) {
  const [accepted, setAccepted] = useState(false);
  const [strict, setStrict] = useState(false);
  const needConsent = !care.consent;
  const ready = !busy && (!needConsent || accepted);
  const text = { fontSize: "13.5px", lineHeight: 1.5, margin: "0 0 14px", whiteSpace: "pre-line" };
  const days = endDay ? daysBetween(care.today, endDay) + 1 : 0;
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
          {endDay ? `Pause ${plan ? "cigarette" : caffeine ? "caféine" : "alcool"} de ${plural(days, "jour")}` : title}
        </h2>
        {endDay && (
          <p style={text}>
            Du {formatCareDay(care.today)} au {formatCareDay(endDay)}.
            {plan && (
              <span data-care-potential>
                <br />À la clé : <b style={{ color: COLORS.amber }}><Euros value={tobaccoValue(plan, plan.perDay * days)} /></b> économisés.
              </span>
            )}
          </p>
        )}
        <p style={{ ...text, color: COLORS.inkSoft }}>{plan ? CARE_SMOKE_RULE : caffeine ? CARE_CAFFEINE_RULE : CARE_DAY_RULE}</p>
        {!plan && !caffeine && title !== "Lendemain de sortie" && <AlcoholFreeNote zero={!!endDay} strict={strict} onStrict={endDay ? setStrict : undefined} style={{ marginBottom: "14px" }} />}
        {plan && <p style={{ ...text, color: COLORS.inkSoft }}>{"Besoin d'un coup de main ?\nTon médecin ou ton pharmacien peut t'aider."}</p>}
        {caffeine && <CaffeineNote style={{ marginBottom: "14px" }} />}
        {caffeine && <p data-care-caffeine-tip style={{ ...text, borderLeft: `3px solid ${COLORS.pinkFluo}`, paddingLeft: "11px" }}>{"Maux de tête ou fatigue les premiers jours\u00a0?\nC'est fréquent quand on arrête d'un coup.\nDiminuer petit à petit peut aider."}</p>}
        {endDay && !plan && !caffeine && (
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
          <PrimaryButton onClick={() => onConfirm(strict)} disabled={!ready} style={{ padding: "12px 22px", fontSize: "15px" }}>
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
// `children` : les champs en plus (Pause cigarette) ; `ready` : faux tant qu'ils ne sont pas remplis.
function PauseChoice({ care, onStart, ready = true, children }) {
  const [days, setDays] = useState(30); // un nombre de jours, ou "free" (Libre : une date de fin)
  const [end, setEnd] = useState(addDays(care.today, 30));
  const maxEnd = addDays(care.today, 365);
  const endDay = days === "free" ? end : addDays(care.today, days - 1);
  return (
    <div style={cardStyle}>
      <div role="radiogroup" aria-label="Durée de la pause" style={{ display: "flex", flexWrap: "wrap", gap: "7px", marginBottom: "16px" }}>
        {[...DURATIONS, "free"].map((d) => (
          <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} style={{ background: days === d ? COLORS.amber : "transparent", color: days === d ? COLORS.paper : COLORS.ink, border: `2px solid ${days === d ? COLORS.amber : COLORS.paperAlt}`, borderRadius: "999px", padding: "7px 14px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
            {d === "free" ? "Libre" : `${d} j.`}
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
      {children}
      <div style={{ textAlign: "center" }}>
        <PrimaryButton onClick={() => onStart(endDay)} disabled={!ready} style={{ padding: "12px 22px", fontSize: "15px" }}>
          Commencer
        </PrimaryButton>
      </div>
    </div>
  );
}

// En bas à droite : mettre en pause (ou reprendre) et arrêter. La croix n'est plus dans le titre, où elle semblait fermer l'écran (Mehdi, 2026-12-31).
function CareActions({ suspended, onSuspend, onStop }) {
  const round = (color) => ({ width: "46px", height: "46px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${color}`, background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" });
  return (
    <div data-care-actions style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "auto", paddingTop: "20px" }}>
      {onSuspend && !suspended && (
        <button type="button" onClick={onSuspend} title="Mettre en pause" aria-label="Mettre en pause" style={round(COLORS.amber)}>
          <NavIcon name="pause" size={18} color={COLORS.amber} />
        </button>
      )}
      <button type="button" onClick={onStop} title="Arrêter la pause" aria-label="Arrêter la pause" style={round(COLORS.pinkFluo)}>
        <NavIcon name="x" size={20} color={COLORS.pinkFluo} />
      </button>
    </div>
  );
}

// Pause en suspens : depuis quand, et le bouton pour reprendre.
function Suspended({ care, pause, busy, onResume }) {
  return (
    <div data-care-suspended style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", marginTop: "18px" }}>
      <span style={{ fontSize: "14px", color: COLORS.inkSoft, textAlign: "center" }}>En pause depuis {pause.suspendedFrom >= care.today ? "aujourd'hui" : <span style={{ whiteSpace: "nowrap" }}>le {formatCareDay(pause.suspendedFrom)}</span>}</span>
      <PrimaryButton onClick={onResume} disabled={busy} style={{ padding: "10px 20px", fontSize: "14px" }}>
        Reprendre
      </PrimaryButton>
    </div>
  );
}

function Ring({ value, total, off = false }) {
  const r = 50;
  const length = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={`Jour ${value} sur ${total}`} style={{ position: "relative", width: "120px", height: "120px", flexShrink: 0 }}>
      <svg width="120" height="120" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="60" cy="60" r={r} fill="none" stroke={COLORS.paperAlt} strokeWidth="9" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={off ? COLORS.inkSoft : COLORS.amber} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(length * value) / total} ${length}`} />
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

function PauseProgress({ care, pause, busy, onToggle, onNew, onResume }) {
  const yesterday = addDays(care.today, -1);
  const askYesterday = yesterday >= pause.start && yesterday <= pause.end && !isSuspendedDay(pause, yesterday) && !care.freeDays.has(yesterday) && !care.alcoholDays.has(yesterday);
  const line = { display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" };
  return (
    <>
      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <Ring value={pause.dayNumber} total={pause.total} off={!!pause.suspendedFrom} />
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
        </div>
        </div>
        {pause.suspendedFrom ? (
          <Suspended care={care} pause={pause} busy={busy} onResume={onResume} />
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 14px", marginTop: "18px" }}>
            {askYesterday && <DayPill care={care} day={yesterday} label="Hier" onToggle={onToggle} />}
            {pause.finished ? (
              <PrimaryButton onClick={onNew} style={{ padding: "10px 16px", fontSize: "14px" }}>
                Nouvelle pause
              </PrimaryButton>
            ) : (
              <DayPill care={care} day={care.today} label="Aujourd'hui" onToggle={onToggle} />
            )}
          </div>
        )}
      </div>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", margin: "12px 0 0" }}>
        Du {formatCareDay(pause.start)} au {formatCareDay(pause.end)}
      </p>
      {!pause.finished && <AlcoholFreeNote strict={pause.strict === true} style={{ marginTop: "16px" }} />}
    </>
  );
}

const SUSPENDED_CELL = { background: COLORS.paperAlt, color: COLORS.inkSoft, opacity: 1 }; // un jour suspendu, en gris
const monthOf = (day) => day.slice(0, 7);
const shiftMonth = (month, n) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
// Les deux calendriers de BibaCare sont celui de BibaCal (`CalendarPanel`), adapté.
function Calendar({ care, onToggle }) {
  const thisMonth = monthOf(care.today);
  const open = openCarePause(care);
  const pauses = care.pauses.filter((p) => p.kind === "alcohol").map((p) => (open && p.id === open.id ? open : p));
  return (
    <CalendarPanel
      bare
      label="Jours sans alcool"
      value={null}
      min={null}
      today={care.today}
      firstMonth={shiftMonth(thisMonth, -36)}
      lastMonth={pauses.reduce((max, p) => (monthOf(p.end) > max ? monthOf(p.end) : max), thisMonth)}
      onPick={onToggle}
      bandOf={(d) => {
        for (const p of pauses) {
          const part = activePart(p, d);
          if (part) return part;
        }
        return null;
      }}
      dayLook={(d) => {
        const drank = care.alcoholDays.has(d);
        const free = isFreeDay(care, d);
        const future = d > care.today;
        return {
          content: drank ? <Beer size={18} /> : free ? <Tick size={17} /> : undefined,
          disabled: future || drank,
          pressed: free,
          label: drank ? "avec alcool" : free ? "sans alcool" : "",
          attrs: { "data-care-cell": d },
          style: { display: "flex", alignItems: "center", justifyContent: "center", ...(drank ? { background: "#3D2C14", opacity: 1, cursor: "default" } : free ? { background: "#16301F" } : pauses.some((p) => d <= care.today && isSuspendedDay(p, d)) ? SUSPENDED_CELL : null), ...(d === care.today ? { border: `1.5px solid ${COLORS.amber}` } : null) },
        };
      }}
    />
  );
}

// « Libre » : la date de fin de la pause, touchée dans le calendrier (demandé par Mehdi le 2026-12-30, à la place du sélecteur de date de l'iPhone).
function EndDayCalendar({ today, value, maxDay, onChange }) {
  return <CalendarPanel bare label="Fin de la pause" value={value} min={today} max={maxDay} today={today} onPick={onChange} bandOf={(d) => (d >= today && d <= value ? { start: today, end: value } : null)} />;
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
      <AlcoholFreeNote style={{ marginTop: "14px" }} />
    </>
  );
}

/* ---------- Pause cigarette ---------- */
const smokedOn = (care, day) => care.smokeDays[day]; // undefined = pas encore renseigné
const cigarettes = (n) => plural(n, "cigarette");
const Cigarette = ({ size = 17, color = COLORS.pinkFluo }) => <NavIcon name="cigarette" size={size} color={color} />;

function PlanField({ id, label, value, onChange, unit, ...input }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "10px", fontSize: "14px" }}>
      <label htmlFor={id}>{label}</label>
      <span style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} autoComplete="off" style={{ width: "68px", boxSizing: "border-box", padding: "9px 6px", borderRadius: "10px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.paper, color: COLORS.ink, fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "16px", textAlign: "center" }} {...input} />
        <span aria-hidden="true" style={{ width: "18px", textAlign: "right", fontSize: "13px", color: COLORS.inkSoft }}>{unit}</span>
      </span>
    </div>
  );
}

// Les valeurs de la dernière pause sont reprises ; la première fois, seul le nombre par paquet (20) est rempli.
function TobaccoChoice({ care, onStart }) {
  const last = [...care.pauses].reverse().find((p) => p.kind === "tobacco");
  const [perDay, setPerDay] = useState(last ? String(last.per_day) : "");
  const [price, setPrice] = useState(last ? (last.pack_cents / 100).toFixed(2).replace(".", ",") : "");
  const [size, setSize] = useState(String(last?.pack_size ?? 20));
  const plan = { perDay: parseInt(perDay, 10) || 0, packCents: Math.round(parsePriceText(price) * 100), packSize: parseInt(size, 10) || 0 };
  const ready = plan.perDay >= 1 && plan.perDay <= 200 && plan.packCents >= 1 && plan.packCents <= 100000 && plan.packSize >= 1 && plan.packSize <= 200;
  return (
    <PauseChoice care={care} ready={ready} onStart={(endDay) => onStart(endDay, plan)}>
      <div style={{ margin: "2px 0 18px" }}>
        <PlanField id="care-per-day" label="Cigarettes par jour" value={perDay} onChange={(v) => setPerDay(sanitizeDigitsText(v))} inputMode="numeric" />
        <PlanField id="care-pack-price" label="Prix du paquet" value={price} onChange={(v) => setPrice(sanitizeDecimalText(v, 6))} inputMode="decimal" unit="€" />
        <PlanField id="care-pack-size" label="Cigarettes par paquet" value={size} onChange={(v) => setSize(sanitizeDigitsText(v))} inputMode="numeric" />
      </div>
    </PauseChoice>
  );
}

// Une journée de la pause : la coche (sans fumer) et, à côté, la petite cigarette pour noter combien on en a fumé.
function SmokePill({ care, day, label, onSet, onCount }) {
  const n = smokedOn(care, day);
  const free = n === 0;
  if (n > 0) {
    return (
      <button type="button" data-care-smoke={label} onClick={() => onCount(day)} style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "transparent", color: COLORS.ink, border: `2px solid ${COLORS.pinkFluo}`, borderRadius: "999px", padding: "7px 14px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
        <Cigarette />
        {label} : {n}
      </button>
    );
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
      <button type="button" data-care-smoke={label} aria-pressed={free} onClick={() => onSet(day, free ? null : 0)} style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: free ? COLORS.amber : "transparent", color: free ? COLORS.paper : COLORS.ink, border: `2px solid ${COLORS.amber}`, borderRadius: "999px", padding: "7px 14px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
        <Tick size={14} color={free ? COLORS.paper : COLORS.amber} />
        {label}
      </button>
      {!free && (
        <button type="button" data-care-smoke-count={label} title="J'ai fumé" aria-label={`J'ai fumé : ${label}`} onClick={() => onCount(day)} style={{ width: "34px", height: "34px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${COLORS.paperAlt}`, background: "transparent", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <Cigarette />
        </button>
      )}
    </span>
  );
}

function SmokeCalendar({ care, pause, onCount }) {
  return (
    <CalendarPanel
      bare
      label="Jours de la pause"
      value={null}
      min={null}
      today={pause.finished ? pause.end : care.today}
      firstMonth={monthOf(pause.start)}
      lastMonth={monthOf(pause.end)}
      onPick={onCount}
      bandOf={(d) => activePart(pause, d)}
      dayLook={(d) => {
        const inside = d >= pause.start && d <= pause.end;
        const off = isSuspendedDay(pause, d);
        const n = inside && !off ? smokedOn(care, d) : undefined;
        return {
          content: n > 0 ? <b style={{ color: COLORS.pinkFluo }}>{n}</b> : n === 0 ? <Tick size={17} /> : undefined,
          disabled: !inside || off || d > care.today,
          label: off && d <= care.today ? "suspendu" : n > 0 ? cigarettes(n) : n === 0 ? "sans fumer" : "",
          attrs: { "data-care-smoke-cell": d },
          style: { display: "flex", alignItems: "center", justifyContent: "center", ...(n > 0 ? { background: "#3A1530" } : n === 0 ? { background: "#16301F" } : off && d <= care.today ? SUSPENDED_CELL : null), ...(pause.finished ? { border: "none" } : d === care.today ? { border: `1.5px solid ${COLORS.amber}` } : null) },
        };
      }}
    />
  );
}

function TobaccoProgress({ care, pause, busy, onSet, onCount, onNew, onResume }) {
  const yesterday = addDays(care.today, -1);
  const askYesterday = yesterday >= pause.start && yesterday <= pause.end && !isSuspendedDay(pause, yesterday) && smokedOn(care, yesterday) === undefined;
  const line = { display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" };
  return (
    <>
      <div style={{ ...cardStyle, marginBottom: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <Ring value={pause.dayNumber} total={pause.total} off={!!pause.suspendedFrom} />
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "7px" }}>
            <div data-care-saved style={{ marginBottom: "4px" }}>
              <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "clamp(21px, 6.9vw, 27px)", lineHeight: 1.1, color: COLORS.amber }}>
                <Euros value={pause.saved} />
              </div>
              <div style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft }}>économisés</div>
            </div>
            <div style={line}>
              <Tick />
              <span>
                <b>{pause.free}</b> sans fumer
              </span>
            </div>
            {pause.smoked > 0 && (
              <div style={line}>
                <Cigarette size={16} />
                <span>
                  <b>{pause.smoked}</b> cigarette{pause.smoked > 1 ? "s" : ""}
                </span>
              </div>
            )}
          </div>
        </div>
        {pause.suspendedFrom ? (
          <Suspended care={care} pause={pause} busy={busy} onResume={onResume} />
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 14px", marginTop: "18px" }}>
            {askYesterday && <SmokePill care={care} day={yesterday} label="Hier" onSet={onSet} onCount={onCount} />}
            {pause.finished ? (
              <PrimaryButton onClick={onNew} style={{ padding: "10px 16px", fontSize: "14px" }}>
                Nouvelle pause
              </PrimaryButton>
            ) : (
              <SmokePill care={care} day={care.today} label="Aujourd'hui" onSet={onSet} onCount={onCount} />
            )}
          </div>
        )}
      </div>
      <div style={cardStyle}>
        <SmokeCalendar care={care} pause={pause} onCount={(d) => onCount(d, true)} />
      </div>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", margin: "12px 0 0" }}>
        Du {formatCareDay(pause.start)} au {formatCareDay(pause.end)}
      </p>
    </>
  );
}

// Combien de cigarettes ce jour-là (0 = sans fumer).
function SmokeSheet({ care, day, start, busy, onSave, onCancel }) {
  const known = smokedOn(care, day);
  const [text, setText] = useState(String(known ?? start));
  const n = Math.min(200, parseInt(text, 10) || 0);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  const round = (disabled) => ({ width: "44px", height: "44px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${COLORS.paperAlt}`, background: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.4 : 1 });
  const title = day === care.today ? "Aujourd'hui" : day === addDays(care.today, -1) ? "Hier" : formatCareDay(day);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="care-smoke-title" onClick={onCancel} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 3100 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "20px 20px calc(24px + env(safe-area-inset-bottom, 0px))", width: "100%", maxWidth: "480px", boxSizing: "border-box" }}>
        <h2 id="care-smoke-title" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", margin: "0 0 18px", display: "flex", alignItems: "center", gap: "10px" }}>
          <Bar height={18} />
          {title}
        </h2>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "16px" }}>
          <button type="button" aria-label="Une cigarette de moins" disabled={n === 0} onClick={() => setText(String(n - 1))} style={round(n === 0)}>
            <NavIcon name="minus" size={18} color={COLORS.amber} />
          </button>
          <input aria-label="Nombre de cigarettes" value={text} onChange={(e) => setText(sanitizeDigitsText(e.target.value))} onFocus={(e) => e.target.select()} inputMode="numeric" autoComplete="off" style={{ width: "76px", boxSizing: "border-box", padding: "4px 0", border: "none", background: "none", color: COLORS.ink, fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "38px", textAlign: "center" }} />
          <button type="button" aria-label="Une cigarette de plus" disabled={n >= 200} onClick={() => setText(String(n + 1))} style={round(n >= 200)}>
            <NavIcon name="plus" size={18} color={COLORS.amber} />
          </button>
        </div>
        <p data-care-smoke-word style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "7px", fontSize: "13.5px", color: n === 0 ? COLORS.amber : COLORS.inkSoft, margin: "4px 0 18px" }}>
          {n === 0 ? <><Tick size={14} />sans fumer</> : n > 1 ? "cigarettes" : "cigarette"}
        </p>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
          <PrimaryButton onClick={() => onSave(day, n)} disabled={busy} style={{ padding: "12px 22px", fontSize: "15px" }}>
            Enregistrer
          </PrimaryButton>
          <button type="button" onClick={() => (known === undefined ? onCancel() : onSave(day, null))} disabled={busy} style={{ background: "none", border: "none", padding: "10px", fontSize: "14px", fontWeight: 700, color: COLORS.inkSoft, cursor: "pointer" }}>
            {known === undefined ? "Annuler" : "Effacer"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Pause caféine (Mehdi, 2026-12-31) ---------- */
const Coffee = ({ size = 17, color = COLORS.pinkFluo }) => <NavIcon name="coffee" size={size} color={color} />;

// Ce que Bibamus reconnaît tout seul (selon le type de la boisson encodée) ; la personne peut toujours corriger sa journée.
function CaffeineNote({ style }) {
  return (
    <div data-care-caffeine-note style={{ background: COLORS.paper, border: `2px solid ${COLORS.amber}`, borderRadius: "12px", padding: "12px 14px", display: "flex", alignItems: "center", gap: "14px", fontSize: "12.5px", lineHeight: 1.5, textAlign: "left", ...style }}>
      <span style={{ display: "flex", flexShrink: 0 }}>
        <Coffee size={28} color={COLORS.amber} />
      </span>
      <span>
        <b>Café, thé, cola et energy drink comptent.</b>
        <br />
        <span style={{ color: COLORS.inkSoft, whiteSpace: "pre-line" }}>{"Encodés dans Bibamus, ils se notent tout seuls.\nC'était un déca\u00a0? Corrige ta journée."}</span>
      </span>
    </div>
  );
}

// Une journée : la coche (sans caféine) et, à côté, la tasse (avec). Toucher à nouveau retire la réponse ; une boisson encodée se corrige en « sans ».
function CaffeinePill({ care, day, label, onSet }) {
  const had = caffeineOn(care, day);
  const pill = { display: "inline-flex", alignItems: "center", gap: "8px", borderRadius: "999px", padding: "7px 14px", fontSize: "13px", fontWeight: 700, cursor: "pointer" };
  if (had) {
    return (
      <button type="button" data-care-caffeine={label} aria-label={`${label} : avec caféine`} onClick={() => onSet(day, care.caffeineDrunk.has(day) ? false : null)} style={{ ...pill, background: "transparent", color: COLORS.ink, border: `2px solid ${COLORS.pinkFluo}` }}>
        <Coffee />
        {label}
      </button>
    );
  }
  const free = had === false;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
      <button type="button" data-care-caffeine={label} aria-pressed={free} onClick={() => onSet(day, free ? null : false)} style={{ ...pill, background: free ? COLORS.amber : "transparent", color: free ? COLORS.paper : COLORS.ink, border: `2px solid ${COLORS.amber}` }}>
        <Tick size={14} color={free ? COLORS.paper : COLORS.amber} />
        {label}
      </button>
      {!free && (
        <button type="button" data-care-caffeine-had={label} title="Avec caféine" aria-label={`Avec caféine : ${label}`} onClick={() => onSet(day, true)} style={{ width: "34px", height: "34px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${COLORS.paperAlt}`, background: "transparent", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <Coffee />
        </button>
      )}
    </span>
  );
}

// Toucher un jour : sans, puis avec, puis plus rien ; un jour noté tout seul passe d'abord à « sans ».
const nextCaffeine = (care, day) => {
  const had = caffeineOn(care, day);
  if (care.caffeineDrunk.has(day)) return had ? false : null;
  return had === undefined ? false : had === false ? true : null;
};

function CaffeineCalendar({ care, pause, onSet }) {
  return (
    <CalendarPanel
      bare
      label="Jours de la pause"
      value={null}
      min={null}
      today={pause.finished ? pause.end : care.today}
      firstMonth={monthOf(pause.start)}
      lastMonth={monthOf(pause.end)}
      onPick={(d) => onSet(d, nextCaffeine(care, d))}
      bandOf={(d) => activePart(pause, d)}
      dayLook={(d) => {
        const inside = d >= pause.start && d <= pause.end;
        const off = isSuspendedDay(pause, d);
        const had = inside && !off ? caffeineOn(care, d) : undefined;
        return {
          content: had ? <Coffee size={18} /> : had === false ? <Tick size={17} /> : undefined,
          disabled: !inside || off || d > care.today,
          label: off && d <= care.today ? "suspendu" : had ? "avec caféine" : had === false ? "sans caféine" : "",
          attrs: { "data-care-caffeine-cell": d },
          style: { display: "flex", alignItems: "center", justifyContent: "center", ...(had ? { background: "#3A1530" } : had === false ? { background: "#16301F" } : off && d <= care.today ? SUSPENDED_CELL : null), ...(pause.finished ? { border: "none" } : d === care.today ? { border: `1.5px solid ${COLORS.amber}` } : null) },
        };
      }}
    />
  );
}

function CaffeineProgress({ care, pause, busy, onSet, onNew, onResume }) {
  const yesterday = addDays(care.today, -1);
  const askYesterday = yesterday >= pause.start && yesterday <= pause.end && !isSuspendedDay(pause, yesterday) && caffeineOn(care, yesterday) === undefined;
  const line = { display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" };
  return (
    <>
      <div style={{ ...cardStyle, marginBottom: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <Ring value={pause.dayNumber} total={pause.total} off={!!pause.suspendedFrom} />
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "9px" }}>
            <div style={line}>
              <Tick />
              <span>
                <b>{pause.free}</b> sans caféine
              </span>
            </div>
            {pause.had > 0 && (
              <div style={line}>
                <Coffee size={16} />
                <span>
                  <b>{pause.had}</b> avec
                </span>
              </div>
            )}
          </div>
        </div>
        {pause.suspendedFrom ? (
          <Suspended care={care} pause={pause} busy={busy} onResume={onResume} />
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 14px", marginTop: "18px" }}>
            {askYesterday && <CaffeinePill care={care} day={yesterday} label="Hier" onSet={onSet} />}
            {pause.finished ? (
              <PrimaryButton onClick={onNew} style={{ padding: "10px 16px", fontSize: "14px" }}>
                Nouvelle pause
              </PrimaryButton>
            ) : (
              <CaffeinePill care={care} day={care.today} label="Aujourd'hui" onSet={onSet} />
            )}
          </div>
        )}
      </div>
      <div style={cardStyle}>
        <CaffeineCalendar care={care} pause={pause} onSet={onSet} />
      </div>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", margin: "12px 0 0" }}>
        Du {formatCareDay(pause.start)} au {formatCareDay(pause.end)}
      </p>
      {!pause.finished && <CaffeineNote style={{ marginTop: "16px" }} />}
    </>
  );
}

/* ---------- Lendemain de sortie ---------- */
const WATER_BLUE = "#00C8FF";
const Drop = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill={WATER_BLUE} aria-hidden="true">
    <path d="M12 3c4 4.6 6.5 8 6.5 11.3a6.5 6.5 0 0 1-13 0C5.5 11 8 7.6 12 3z" />
  </svg>
);
const MOODS = [
  { value: 1, label: "Pas bien", mouth: "M8 16.5c2-2.5 6-2.5 8 0" },
  { value: 2, label: "Bof", mouth: "M8 15.5h8" },
  { value: 3, label: "Bien", mouth: "M8 14.5c2 2.7 6 2.7 8 0" },
];
const BlockTitle = ({ children }) => (
  <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, fontSize: "14px", margin: "0 0 14px" }}>
    <Bar />
    {children}
  </h2>
);

function DayAfterView({ data, onChange }) {
  const { drinks, water, mood } = data;
  const derivatives = useBeerDerivativeList();
  const labelOf = (d) => [d.name, d.variantCode && derivativeName(derivatives, d.variantCode)].filter(Boolean).join(" · ");
  const sum = (list) => list.reduce((total, d) => total + d.n, 0);
  const stat = (value, label, color = COLORS.ink) => (
    <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "28px", lineHeight: 1.1, color }}>{value}</div>
      <div style={{ fontSize: "11.5px", fontWeight: 600, color: COLORS.inkSoft, marginTop: "2px" }}>{label}</div>
    </div>
  );
  const separator = <span style={{ width: "1px", height: "34px", background: COLORS.paperAlt, flexShrink: 0 }} />;
  const round = (disabled) => ({ width: "42px", height: "42px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${COLORS.paperAlt}`, background: "none", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.4 : 1 });
  if (drinks.length === 0) {
    return (
      <div data-care-no-outing style={{ ...cardStyle, textAlign: "center" }}>
        <p style={{ fontWeight: 700, fontSize: "14px", margin: "0 0 6px" }}>Pas de sortie hier</p>
        <p style={{ fontSize: "13px", lineHeight: 1.5, color: COLORS.inkSoft, margin: 0 }}>Le bilan apparaît le lendemain, avec les verres encodés dans Bibamus.</p>
      </div>
    );
  }
  return (
    <>
      <p data-care-outing style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "-8px 0 16px" }}>
        Sortie du {careWeekday(data.day)} {formatCareDay(data.day)}
      </p>
      <div style={{ ...cardStyle, marginBottom: "14px", paddingBottom: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: "14px" }}>
          {stat(sum(drinks), sum(drinks) > 1 ? "verres" : "verre")}
          {separator}
          {stat(sum(drinks.filter((d) => d.alcohol)), "avec alcool", COLORS.amber)}
          {data.kcal !== null && separator}
          {data.kcal !== null && stat(formatQuantity(data.kcal), data.kcalMissing > 0 ? "kcal connues" : "kcal")}
        </div>
        {drinks.map((d) => (
          <div key={d.key} data-care-drink style={{ display: "flex", alignItems: "baseline", gap: "10px", fontSize: "14px", padding: "8px 0", borderTop: `1px solid ${COLORS.paperAlt}` }}>
            <b style={{ fontFamily: "'Urbanist', sans-serif", color: COLORS.amber, minWidth: "26px", whiteSpace: "nowrap" }}>{d.n} ×</b>
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              {labelOf(d)}
            </span>
            {d.volumeCl != null && <span style={{ fontSize: "12.5px", color: COLORS.inkSoft, whiteSpace: "nowrap" }}>{formatQuantity(d.volumeCl)} cl</span>}
          </div>
        ))}
      </div>
      <div style={{ ...cardStyle, marginBottom: "14px" }}>
        <BlockTitle>Comment te sens-tu ?</BlockTitle>
        <div role="radiogroup" aria-label="Comment te sens-tu ?" style={{ display: "flex", justifyContent: "center", gap: "20px" }}>
          {MOODS.map((m) => {
            const on = mood === m.value;
            return (
              <button key={m.value} type="button" role="radio" aria-checked={on} aria-label={m.label} title={m.label} data-care-mood={m.value} onClick={() => onChange({ mood: on ? null : m.value })} style={{ width: "50px", height: "50px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${on ? COLORS.amber : COLORS.paperAlt}`, background: on ? `${COLORS.amber}22` : "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={on ? COLORS.amber : COLORS.inkSoft} strokeWidth="2" strokeLinecap="round">
                  <path d={`M8.5 9v.5M15.5 9v.5${m.mouth}`} />
                </svg>
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ ...cardStyle, marginBottom: "16px" }}>
        <BlockTitle>Eau aujourd'hui</BlockTitle>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button type="button" aria-label="Un verre d'eau de moins" disabled={water === 0} onClick={() => onChange({ water: water - 1 })} style={round(water === 0)}>
            <NavIcon name="minus" size={18} color={COLORS.amber} />
          </button>
          <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
            {water > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px", marginBottom: "4px" }}>
                {Array.from({ length: water }, (_, i) => (
                  <Drop key={i} />
                ))}
              </div>
            )}
            <span data-care-water style={{ fontSize: "13px", color: COLORS.inkSoft }}>
              <b style={{ color: COLORS.ink }}>{water}</b> verre{water > 1 ? "s" : ""}
            </span>
          </div>
          <button type="button" aria-label="Un verre d'eau de plus" disabled={water >= 30} onClick={() => onChange({ water: water + 1 })} style={round(water >= 30)}>
            <NavIcon name="plus" size={18} color={COLORS.amber} />
          </button>
        </div>
      </div>
      {/* Ni taux d'alcool ni heure de reprise du volant : trop peu fiable, quelqu'un pourrait s'y fier. */}
      <p data-care-driving style={{ fontSize: "13px", lineHeight: 1.5, whiteSpace: "pre-line", borderLeft: `3px solid ${COLORS.pinkFluo}`, paddingLeft: "11px", margin: 0 }}>{"Le matin, l'alcool n'est pas toujours parti.\nEn cas de doute, ne prends pas le volant."}</p>
    </>
  );
}

export function BibaCareScreen({ view = "hub", onNavigate, onBack }) {
  const [care, setCare] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [smokeSheet, setSmokeSheet] = useState(null); // { day, start } : le nombre de cigarettes d'une journée
  const [sheet, setSheet] = useState(null); // { endDay, plan } (la Pause cigarette), { endDay } (une pause à lancer) ou { day } (une première coche : l'accord d'abord)

  const [dayAfter, setDayAfterState] = useState(null);
  const pendingDay = useRef(null); // l'eau et la forme touchées mais pas encore enregistrées : { water, mood }
  const dayTimer = useRef(null);

  const reload = useCallback(async () => {
    const [next, after] = await Promise.all([loadMyCare(), loadDayAfter()]);
    if (after) setDayAfterState(pendingDay.current ? { ...after, ...pendingDay.current } : after);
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

  // L'eau et la forme : tout de suite à l'écran, enregistrées après un court arrêt (ou en quittant la page).
  const flushDay = useCallback(async () => {
    clearTimeout(dayTimer.current);
    const next = pendingDay.current;
    if (!next) return;
    const result = await setDayAfter(next.water, next.mood);
    if (pendingDay.current !== next) return; // touché entre-temps : le prochain envoi dira la suite
    pendingDay.current = null;
    if (result.error) {
      notify(FAILED, "error");
      reload();
    }
  }, [reload]);
  useEffect(() => () => void flushDay(), [flushDay]);
  const changeDay = (patch) => {
    const next = { water: dayAfter.water, mood: dayAfter.mood, ...patch };
    if (!care.consent) {
      setSheet({ dayAfter: next });
      return;
    }
    setDayAfterState({ ...dayAfter, ...next });
    pendingDay.current = next;
    clearTimeout(dayTimer.current);
    dayTimer.current = setTimeout(flushDay, 500);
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

  const confirmSheet = async (strict = false) => {
    const { endDay, plan, caffeine, day, dayAfter: firstDay } = sheet;
    const ok = await run(async () => {
      if (!care.consent) {
        const consent = await giveCareConsent(care.today);
        if (consent.error) return consent;
      }
      if (firstDay) return setDayAfter(firstDay.water, firstDay.mood);
      if (plan) return startTobaccoPause(endDay, plan);
      if (caffeine) return startCaffeinePause(endDay);
      return endDay ? startCarePause(endDay, strict) : setCareFreeDays([day], true);
    });
    if (ok) setSheet(null);
  };
  const cancelSheet = useCallback(() => setSheet(null), []);

  const setSmokeDay = async (day, smoked) => {
    if (busy) return false;
    const smokeDays = { ...care.smokeDays };
    if (smoked === null) delete smokeDays[day];
    else smokeDays[day] = smoked;
    setCare({ ...care, smokeDays });
    return run(() => setCareSmokeDay(day, smoked));
  };
  const setCaffeineDay = async (day, had) => {
    if (busy) return;
    const caffeineDays = { ...care.caffeineDays };
    if (had === null) delete caffeineDays[day];
    else caffeineDays[day] = had;
    setCare({ ...care, caffeineDays });
    await run(() => setCareCaffeineDay(day, had));
  };
  const cancelSmoke = useCallback(() => setSmokeSheet(null), []);

  const pause = care ? openCarePause(care) : null;
  const tobacco = care ? openCarePause(care, "tobacco") : null;
  const caffeine = care ? openCarePause(care, "caffeine") : null;
  const closePause = async (target, message) => {
    if (!target.finished && !(await askConfirm({ title: "Arrêter la pause ?", message, confirmLabel: "Arrêter", danger: true }))) return;
    await run(() => closeCarePause(target.id));
  };

  // Arrivée depuis le Push du soir : la pause dont la journée manque ; l'accueil si plusieurs manquent (ou aucune).
  useEffect(() => {
    if (view !== "reminder" || !(care || failed)) return;
    const missing = [];
    if (care) {
      const inside = (p) => p && !p.finished && !p.suspendedFrom;
      if (inside(pause) && !care.freeDays.has(care.today) && !care.alcoholDays.has(care.today)) missing.push("pause");
      if (inside(tobacco) && smokedOn(care, care.today) === undefined) missing.push("tobacco");
      if (inside(caffeine) && caffeineOn(care, care.today) === undefined) missing.push("caffeine");
      const open = [pause && "pause", tobacco && "tobacco", caffeine && "caffeine"].filter(Boolean);
      if (missing.length === 0 && open.length === 1) missing.push(open[0]);
    }
    onNavigate(missing.length === 1 ? missing[0] : "hub");
  }, [view, care, failed]);

  const streak = care ? careStreaks(care).current : 0;
  const lineOf = (p) => (!care ? "" : !p ? "7, 14, 30 jours ou plus" : p.suspendedFrom ? "En pause" : p.finished ? "Terminée" : `Jour ${p.dayNumber} sur ${p.total}`);
  const back = view === "hub" ? onBack : () => onNavigate("hub");

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={back} />
      {view === "hub" && (
        <FeatureTitle motif="sprout" icon="sprout" iconSize={26}>
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: COLORS.amber }}>Care</span>
        </FeatureTitle>
      )}
      {view === "pause" && (
        <SectionTitle icon="pause">
          {pause?.finished ? "Terminée !" : "Pause alcool"}
        </SectionTitle>
      )}
      {view === "tobacco" && (
        <SectionTitle icon="cigarette-off" iconSize={27}>
          {tobacco?.finished ? "Terminée !" : "Pause cigarette"}
        </SectionTitle>
      )}
      {view === "caffeine" && (
        <SectionTitle icon="coffee-off" iconSize={27}>
          {caffeine?.finished ? "Terminée !" : "Pause caféine"}
        </SectionTitle>
      )}
      {view === "dayafter" && <SectionTitle icon="sunrise" iconSize={24}>Lendemain de sortie</SectionTitle>}
      {view === "days" && <SectionTitle icon="calendar">Jours sans alcool</SectionTitle>}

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
          <SectionRow dataKey="pause" title="Pause alcool" subtitle={lineOf(pause)} onClick={() => onNavigate("pause")} />
          <SectionRow dataKey="days" title="Jours sans alcool" subtitle={care ? `${plural(streak, "jour")} d'affilée` : ""} onClick={() => onNavigate("days")} />
          <SectionRow dataKey="tobacco" title="Pause cigarette" subtitle={tobacco && tobacco.saved > 0 ? <>{lineOf(tobacco)} · <Euros value={tobacco.saved} /></> : lineOf(tobacco)} onClick={() => onNavigate("tobacco")} />
          <SectionRow dataKey="caffeine" title="Pause caféine" subtitle={lineOf(caffeine)} onClick={() => onNavigate("caffeine")} />
          <SectionRow dataKey="dayafter" title="Lendemain de sortie" subtitle={dayAfter?.drinks.length > 0 ? `Sortie du ${formatCareDay(dayAfter.day)}` : "Le bilan de ta soirée"} onClick={() => onNavigate("dayafter")} />
        </>
      )}
      {view === "pause" && care && (pause ? <PauseProgress care={care} pause={pause} busy={busy} onResume={() => run(() => resumeCarePause(pause.id))} onToggle={toggleDay} onNew={() => run(() => closeCarePause(pause.id))} /> : <PauseChoice care={care} onStart={(endDay) => setSheet({ endDay })} />)}
      {view === "tobacco" && care && (tobacco ? (
        <TobaccoProgress care={care} pause={tobacco} busy={busy} onResume={() => run(() => resumeCarePause(tobacco.id))} onSet={setSmokeDay} onCount={(day, fromCalendar) => setSmokeSheet({ day, start: fromCalendar ? 0 : 1 })} onNew={() => run(() => closeCarePause(tobacco.id))} />
      ) : (
        <TobaccoChoice care={care} onStart={(endDay, plan) => setSheet({ endDay, plan })} />
      ))}
      {view === "caffeine" && care && (caffeine ? (
        <CaffeineProgress care={care} pause={caffeine} busy={busy} onResume={() => run(() => resumeCarePause(caffeine.id))} onSet={setCaffeineDay} onNew={() => run(() => closeCarePause(caffeine.id))} />
      ) : (
        <PauseChoice care={care} onStart={(endDay) => setSheet({ endDay, caffeine: true })} />
      ))}
      {view === "caffeine" && caffeine && !caffeine.finished && <CareActions suspended={!!caffeine.suspendedFrom} onSuspend={() => run(() => suspendCarePause(caffeine.id))} onStop={() => closePause(caffeine, "Tes jours notés restent.")} />}
      {view === "pause" && pause && !pause.finished && <CareActions suspended={!!pause.suspendedFrom} onSuspend={() => run(() => suspendCarePause(pause.id))} onStop={() => closePause(pause, "Tes jours cochés restent.")} />}
      {view === "tobacco" && tobacco && !tobacco.finished && <CareActions suspended={!!tobacco.suspendedFrom} onSuspend={() => run(() => suspendCarePause(tobacco.id))} onStop={() => closePause(tobacco, "Tes économies repartent de zéro.")} />}
      {view === "dayafter" && care && dayAfter && <DayAfterView data={dayAfter} onChange={changeDay} />}
      {view === "days" && care && <DaysView care={care} onToggle={toggleDay} />}

      {sheet && care && <StartSheet care={care} endDay={sheet.endDay} plan={sheet.plan} caffeine={sheet.caffeine} title={sheet.dayAfter ? "Lendemain de sortie" : undefined} busy={busy} onConfirm={confirmSheet} onCancel={cancelSheet} />}
      {smokeSheet && care && <SmokeSheet key={smokeSheet.day} care={care} {...smokeSheet} busy={busy} onSave={async (day, n) => (await setSmokeDay(day, n)) && setSmokeSheet(null)} onCancel={cancelSmoke} />}
      <PageFooterNav onBack={back} />
    </div>
  );
}
