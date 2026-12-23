// ============================================================
// Paramètres > Fonctionnalités (Mehdi, 2026-11-19) : une ligne par fonctionnalité de l'app qui a ses propres réglages, chacune ouvrant sa page.
// Deux : « BibaClubs » (ce que mes Bibax voient de mes clubs) et « BibaCal » (les rappels des événements où j'ai répondu « Rappelle-moi »). Mêmes lignes que « Sécurité & confidentialité » (`SecurityRow`).
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { PageTitleWithBar } from "./AccountScreen.jsx";
import { SecurityRow } from "./SecurityScreen.jsx";
import { REMINDER_DELAYS, REMINDER_STYLES, REMINDER_DEFAULT_HOURS, REMINDER_DEFAULT_STYLE, reminderStyleHasPush, setBibaCalReminderSettings } from "../data/bibaCal.js";
import { hasActivePushSubscription } from "../data/sharedDirectories.js";

export function FeaturesScreen({ onBack, goToSubScreen }) {
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="grid" size={22} color={COLORS.amber} />}>Fonctionnalités</PageTitleWithBar>
      <div style={{ margin: "0 -20px 22px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        <div style={{ borderBottom: "none" }}>
          <SecurityRow icon={<NavIcon name="crown" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Clubs</span></>} subtitle="Ce que tes Bibax voient de tes clubs" onClick={() => goToSubScreen("clubs")} />
          <SecurityRow icon={<NavIcon name="calendar" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Cal</span></>} subtitle="Les rappels de tes événements" onClick={() => goToSubScreen("bibacal")} />
        </div>
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// « BibaClubs » : l'interrupteur « BibaClub publics » (`profiles.share_clubs`, actif par défaut comme les réglages de « Mes statistiques » : c'est à la personne de faire la démarche de masquer).
// Coupé, ses Bibax ne voient plus la liste de ses clubs sur sa fiche (« <prénom> ne partage pas ses BibaClub »). Un club privé n'est jamais visible, quel que soit ce réglage.
export function FeaturesClubsScreen({ profile, onSaveProfile, onBack }) {
  const [p, setP] = useState(profile);
  const update = (patch) => {
    setP((prev) => ({ ...prev, ...patch }));
    onSaveProfile(patch);
  };
  const isOn = p.shareClubs !== false;
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="crown" size={22} color={COLORS.amber} />}>
        <span style={{ color: COLORS.ink }}>Biba</span>
        <span style={{ color: COLORS.amber }}>Clubs</span>
      </PageTitleWithBar>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, marginBottom: "18px" }}>Choisis ce que tes Bibax peuvent voir de tes BibaClub.</p>
      <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        <div style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
            <span style={{ fontWeight: 700, fontSize: "14px" }}>BibaClub publics</span>
          </div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginBottom: "8px", marginLeft: "12px" }}>
            La liste de tes BibaClub publics (nom, catégorie, nombre de membres et ton rôle), que tes Bibax ouvrent depuis le bloc « BibaClub » de ton profil. Un club privé reste toujours invisible.
          </div>
          <div style={{ marginLeft: "12px", display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              onClick={() => update({ shareClubs: !isOn })}
              aria-pressed={isOn}
              aria-label="BibaClub publics visibles par mes Bibax"
              style={{ width: "42px", height: "24px", borderRadius: "999px", border: "none", background: isOn ? COLORS.amber : COLORS.paperAlt, position: "relative", cursor: "pointer", padding: 0, flexShrink: 0 }}
            >
              <span style={{ position: "absolute", top: "3px", left: isOn ? "21px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
            </button>
            <span style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>Visible par mes Bibax</span>
          </div>
        </div>
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// « BibaCal » : le rappel des événements où j'ai répondu « Rappelle-moi » (décidé par Mehdi le 2026-12-23). Deux choix, enregistrés tout de suite par `set_bibacal_reminder_settings`
// (le serveur reprogramme alors les rappels pas encore envoyés) : « Délai du rappel » (une semaine, 3 jours ou 24 heures avant) et « Notification » (dans l'app, Push seul, ou les deux).
// Un échec remet le choix d'avant. Un Push choisi sans notifications push activées sur l'appareil le dit, en une ligne.
export function FeaturesBibaCalScreen({ profile, onSaveProfile, onBack }) {
  const [hours, setHours] = useState(profile.bibacalReminderHours || REMINDER_DEFAULT_HOURS);
  const [style, setStyle] = useState(profile.bibacalReminderStyle || REMINDER_DEFAULT_STYLE);
  const [error, setError] = useState(false);
  const [pushRegistered, setPushRegistered] = useState(null); // null = pas encore vérifié
  useEffect(() => {
    hasActivePushSubscription().then(setPushRegistered);
  }, []);
  const choose = async (nextHours, nextStyle) => {
    const before = { hours, style };
    setError(false);
    setHours(nextHours);
    setStyle(nextStyle);
    const result = await setBibaCalReminderSettings(nextHours, nextStyle);
    if (result.error) {
      setHours(before.hours);
      setStyle(before.style);
      setError(true);
      return;
    }
    onSaveProfile({ bibacalReminderHours: nextHours, bibacalReminderStyle: nextStyle });
  };
  const pushOff = reminderStyleHasPush(style) && (pushRegistered === false || profile.notifEnabled === false);
  const group = (title, options, current, onPick, dataKey) => (
    <div style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
        <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
        <span style={{ fontWeight: 700, fontSize: "14px" }}>{title}</span>
      </div>
      <div role="radiogroup" aria-label={title} style={{ marginLeft: "12px", display: "flex", flexDirection: "column" }}>
        {options.map((o) => {
          const selected = o.value === current;
          return (
            <button
              key={o.value}
              role="radio"
              aria-checked={selected}
              data-reminder-choice={`${dataKey}:${o.value}`}
              onClick={() => !selected && onPick(o.value)}
              style={{ display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", padding: "8px 0", cursor: "pointer", color: COLORS.ink, fontSize: "14px", textAlign: "left" }}
            >
              <span style={{ width: "18px", height: "18px", borderRadius: "50%", border: `2px solid ${selected ? COLORS.amber : COLORS.inkSoft}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxSizing: "border-box" }}>
                {selected && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber }} />}
              </span>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="calendar" size={22} color={COLORS.amber} />}>
        <span style={{ color: COLORS.ink }}>Biba</span>
        <span style={{ color: COLORS.amber }}>Cal</span>
      </PageTitleWithBar>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, marginBottom: "18px" }}>Pour les événements où tu es en « Rappelle-moi ».</p>
      <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        {group("Délai du rappel", REMINDER_DELAYS.map((d) => ({ value: d.hours, label: d.label })), hours, (v) => choose(v, style), "hours")}
        {group("Notification", REMINDER_STYLES.map((o) => ({ value: o.key, label: o.label })), style, (v) => choose(hours, v), "style")}
      </div>
      {pushOff && (
        <p data-reminder-push-hint style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "12px 0 0" }}>
          Active d'abord les notifications push dans Paramètres, Notifications.
        </p>
      )}
      {error && (
        <p data-reminder-error style={{ fontSize: "12px", color: "#FF3B3B", margin: "12px 0 0", whiteSpace: "pre-line" }}>{"Impossible pour le moment.\nRéessaie dans un instant."}</p>
      )}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
