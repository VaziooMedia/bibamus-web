// ============================================================
// Paramètres > Fonctionnalités (Mehdi, 2026-11-19) : une ligne par fonctionnalité de l'app qui a ses propres réglages, chacune ouvrant sa page.
// Cinq : « BibaClubs » (ce que mes Bibax voient de mes clubs), « BibaCal » (les rappels des événements où j'ai répondu « Rappel ») « BibaFlash » (le Push et les catégories des anecdotes), « BibaCare » et « BibaMeet » (intentions, distance et présence ; la ligne n'existe que quand le bouton BibaMeet de l'accueil est Actif) (le rappel du soir). Mêmes lignes que « Sécurité & confidentialité » (`SecurityRow`).
// ============================================================
import React, { useState, useEffect, useRef } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { PageTitleWithBar } from "./AccountScreen.jsx";
import { SecurityRow } from "./SecurityScreen.jsx";
import { REMINDER_DELAYS, REMINDER_STYLES, REMINDER_DEFAULT_HOURS, REMINDER_DEFAULT_STYLE, reminderStyleHasPush, setBibaCalReminderSettings, setNotifEventInvitations, CAL_VIEWS, normalizeCalView, setBibaCalDefaultView, normalizeCalRadius, setBibaCalDefaultRadius, setBibaCalRadiusFollow, setBibaCalViewFollow } from "../data/bibaCal.js";
import { hasActivePushSubscription } from "../data/sharedDirectories.js";
import { RadiusRange } from "./RadiusRange.jsx";
import { FLASH_CATEGORIES, FLASH_CATEGORY_KEYS, orderFlashCategories, setFlashSettings } from "../data/bibaFlash.js";
import { loadMyCare, setCareReminder, deleteMyCare } from "../data/bibaCare.js";
import { CARE_DAY_RULE } from "./BibaCareScreen.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { venuePillStyle } from "./PillTabs.jsx";
import { loadMeetState, saveMeetSettings, MEET_INTENTS, MEET_RADIUS, MEET_FAILED } from "../data/bibaMeet.js";
import { getCachedHomeTiles, loadHomeTiles, HOME_TILE_DEFAULTS } from "../data/homeTiles.js";

export function FeaturesScreen({ onBack, goToSubScreen }) {
  // La ligne BibaMeet n'apparaît que quand le bouton BibaMeet de l'accueil est « Actif » (réglé dans la plateforme de gestion) : avant, la fonctionnalité n'existe pas pour la personne.
  const [tiles, setTiles] = useState(() => getCachedHomeTiles() || HOME_TILE_DEFAULTS);
  useEffect(() => {
    let alive = true;
    loadHomeTiles().then((t) => {
      if (alive && t) setTiles(t);
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="grid" size={22} color={COLORS.amber} />}>Fonctionnalités</PageTitleWithBar>
      <div style={{ margin: "0 -20px 22px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        <div style={{ borderBottom: "none" }}>
          <SecurityRow icon={<NavIcon name="network" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Clubs</span></>} subtitle="Ce que tes Bibax voient de tes clubs" onClick={() => goToSubScreen("clubs")} />
          <SecurityRow icon={<NavIcon name="calendar" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Cal</span></>} subtitle="L'affichage et les rappels" onClick={() => goToSubScreen("bibacal")} />
          <SecurityRow icon={<NavIcon name="flash" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Flash</span></>} subtitle="Le Push et les catégories des anecdotes" onClick={() => goToSubScreen("bibaflash")} />
          <SecurityRow icon={<NavIcon name="sprout" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Care</span></>} subtitle="Le rappel du soir" onClick={() => goToSubScreen("bibacare")} />
          {tiles.status.meet === "active" && (
            <SecurityRow icon={<NavIcon name="meet" size={17} color={COLORS.amber} />} title={<><span style={{ color: COLORS.ink }}>Biba</span><span style={{ color: COLORS.amber }}>Meet</span></>} subtitle="Tes intentions, ta distance et ta présence" onClick={() => goToSubScreen("bibameet")} />
          )}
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
      <PageTitleWithBar icon={<NavIcon name="network" size={22} color={COLORS.amber} />}>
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

// « BibaCal » : le rappel des événements où j'ai répondu « Rappel » (décidé par Mehdi le 2026-12-23). Deux choix, enregistrés tout de suite par `set_bibacal_reminder_settings`
// (le serveur reprogramme alors les rappels pas encore envoyés) : « Délai du rappel » (une semaine, 3 jours ou 24 heures avant) et « Notification » (dans l'app, Push seul, ou les deux).
// Un échec remet le choix d'avant. Un Push choisi sans notifications push activées sur l'appareil le dit, en une ligne.
// Dernier bloc (décidé par Mehdi le 2026-12-27) : « Événements privés », un interrupteur « Alerte push » (invitation, modification ou annulation), le même réglage que dans Paramètres > Notifications (`notif_event_invitations`, `set_notif_event_invitations`) ; grisé et éteint tant que le push n'est pas actif sur l'appareil.
// Premier bloc (décidé par Mehdi le 2026-12-24) : « Affichage par défaut » (Liste ou Carte), réglage du compte enregistré tout de suite par `set_bibacal_default_view` (SQL 20) ; BibaCal s'ouvre alors sur cette vue.
// Sous le choix et sous le curseur, un interrupteur « Reprendre le dernier … sélectionné » (décidé par Mehdi le 2026-12-24 ; SQL 22) : allumé, BibaCal enregistre chaque nouveau choix comme valeur par défaut.
// Deuxième bloc (décidé par Mehdi le 2026-12-24) : « Rayon par défaut », le même curseur que dans BibaCal (5 à 100 km, par pas de 5), enregistré une fraction de seconde après le dernier mouvement par `set_bibacal_default_radius` (SQL 21) ; BibaCal s'ouvre alors avec ce rayon.
export function FeaturesBibaCalScreen({ profile, onSaveProfile, onBack }) {
  const [hours, setHours] = useState(profile.bibacalReminderHours || REMINDER_DEFAULT_HOURS);
  const [style, setStyle] = useState(profile.bibacalReminderStyle || REMINDER_DEFAULT_STYLE);
  const [view, setView] = useState(normalizeCalView(profile.bibacalDefaultView));
  const [radius, setRadius] = useState(normalizeCalRadius(profile.bibacalDefaultRadiusKm));
  const [viewFollow, setViewFollow] = useState(profile.bibacalViewFollow === true);
  const [radiusFollow, setRadiusFollow] = useState(profile.bibacalRadiusFollow === true);
  const [eventAlerts, setEventAlerts] = useState(profile.notifEventInvitations !== false);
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
  const chooseView = async (nextView) => {
    const before = view;
    setError(false);
    setView(nextView);
    const result = await setBibaCalDefaultView(nextView);
    if (result.error) {
      setView(before);
      setError(true);
      return;
    }
    onSaveProfile({ bibacalDefaultView: nextView });
  };
  const chooseRadius = async (nextRadius) => {
    const before = radius;
    setError(false);
    setRadius(nextRadius);
    const result = await setBibaCalDefaultRadius(nextRadius);
    if (result.error) {
      setRadius(before);
      setError(true);
      return;
    }
    onSaveProfile({ bibacalDefaultRadiusKm: nextRadius });
  };
  const toggleViewFollow = async () => {
    const before = viewFollow;
    setError(false);
    setViewFollow(!before);
    const result = await setBibaCalViewFollow(!before);
    if (result.error) {
      setViewFollow(before);
      setError(true);
      return;
    }
    onSaveProfile({ bibacalViewFollow: !before });
  };
  const toggleRadiusFollow = async () => {
    const before = radiusFollow;
    setError(false);
    setRadiusFollow(!before);
    const result = await setBibaCalRadiusFollow(!before);
    if (result.error) {
      setRadiusFollow(before);
      setError(true);
      return;
    }
    onSaveProfile({ bibacalRadiusFollow: !before });
  };
  // « Événements privés » (décidé par Mehdi le 2026-12-27) : le même réglage que dans Paramètres > Notifications (`notif_event_invitations`, enregistré par `set_notif_event_invitations`) ; les deux écrans lisent le profil de l'App, donc restent d'accord. Un échec remet l'interrupteur à sa place.
  const toggleEventAlerts = async () => {
    const before = eventAlerts;
    setError(false);
    setEventAlerts(!before);
    const result = await setNotifEventInvitations(!before);
    if (result.error) {
      setEventAlerts(before);
      setError(true);
      return;
    }
    onSaveProfile({ notifEventInvitations: !before });
  };
  // La ligne « Reprendre le dernier … sélectionné » : le texte à gauche, l'interrupteur à droite (comme les lignes de BibaFlash).
  const followRow = (label, on, onClick, dataKey) => (
    <div data-follow={dataKey} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginTop: "6px", paddingTop: "8px" }}>
      <span style={{ fontSize: "13px", color: COLORS.inkSoft }}>{label}</span>
      <AmberSwitch on={on} onClick={onClick} label={label} />
    </div>
  );
  const pushOff = reminderStyleHasPush(style) && (pushRegistered === false || profile.notifEnabled === false);
  // Comme dans Notifications : tant que le push n'est pas actif sur l'appareil, l'interrupteur « Événements privés » est grisé et affiché éteint.
  const pushActive = pushRegistered === true && profile.notifEnabled !== false;
  const eventPushOff = pushRegistered === false || profile.notifEnabled === false;
  // `bar` = false : pas de trait sous le bloc (« Délai du rappel » et « Notification » forment un seul groupe sous la phrase d'introduction : un trait entre les deux laissait croire qu'elle ne valait que pour le délai).
  const group = (title, options, current, onPick, dataKey, bar = true, extra = null) => (
    <div style={{ padding: "14px", borderBottom: bar ? `1px solid ${COLORS.paperAlt}` : "none" }}>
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
      {extra && <div style={{ marginLeft: "12px" }}>{extra}</div>}
    </div>
  );
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="calendar" size={22} color={COLORS.amber} />}>
        <span style={{ color: COLORS.ink }}>Biba</span>
        <span style={{ color: COLORS.amber }}>Cal</span>
      </PageTitleWithBar>
      <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        {group("Affichage par défaut", CAL_VIEWS.map((v) => ({ value: v.key, label: v.label })), view, chooseView, "view", true, followRow("Reprendre le dernier affichage sélectionné", viewFollow, toggleViewFollow, "view"))}
        <div data-default-radius style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
          <RadiusRange
            value={radius}
            onCommit={chooseRadius}
            title={
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                <span style={{ fontWeight: 700, fontSize: "14px" }}>Rayon par défaut</span>
              </div>
            }
          />
          {followRow("Reprendre le dernier rayon sélectionné", radiusFollow, toggleRadiusFollow, "radius")}
        </div>
        <p data-reminder-intro style={{ fontSize: "12.5px", color: COLORS.inkSoft, margin: 0, padding: "14px 14px 0" }}>Pour les événements où tu es en « Rappel ».</p>
        {group("Délai du rappel", REMINDER_DELAYS.map((d) => ({ value: d.hours, label: d.label })), hours, (v) => choose(v, style), "hours", false)}
        {group("Notification", REMINDER_STYLES.map((o) => ({ value: o.key, label: o.label })), style, (v) => choose(hours, v), "style")}
        <div data-event-alerts style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
            <span style={{ fontWeight: 700, fontSize: "14px" }}>Événements privés</span>
          </div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "0 0 4px 12px" }}>Invitation, modification ou annulation.</div>
          <div style={{ marginLeft: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "8px 0", opacity: pushActive ? 1 : 0.55 }}>
            <span style={{ fontSize: "14px", color: COLORS.ink }}>Alerte push</span>
            <AmberSwitch on={pushActive && eventAlerts} onClick={() => pushActive && toggleEventAlerts()} label="Alerte push des événements privés" disabled={!pushActive} />
          </div>
        </div>
      </div>
      {(pushOff || eventPushOff) && (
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

// L'interrupteur ambre des réglages (même dessin que « BibaClub publics »).
function AmberSwitch({ on, onClick, label, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
      style={{ width: "42px", height: "24px", borderRadius: "999px", border: "none", background: on ? COLORS.amber : COLORS.paperAlt, position: "relative", cursor: disabled ? "not-allowed" : "pointer", padding: 0, flexShrink: 0 }}
    >
      <span style={{ position: "absolute", top: "3px", left: on ? "21px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
    </button>
  );
}

// « BibaFlash » (décidé par Mehdi le 2026-12-23) : le Push des anecdotes (actif d'avance) et les trois catégories qui t'intéressent (toutes choisies d'avance) ; les catégories valent pour le Push ET
// pour la pastille « nouveau » de l'accueil. Enregistré tout de suite par `set_flash_settings` ; un échec remet le choix d'avant. Un Push choisi sans notifications push activées sur l'appareil le dit, en une ligne.
export function FeaturesBibaFlashScreen({ profile, onSaveProfile, onBack }) {
  const [push, setPush] = useState(profile.flashPush !== false);
  const [categories, setCategories] = useState(Array.isArray(profile.flashCategories) ? profile.flashCategories : FLASH_CATEGORY_KEYS);
  const [error, setError] = useState(false);
  const [pushRegistered, setPushRegistered] = useState(null); // null = pas encore vérifié
  useEffect(() => {
    hasActivePushSubscription().then(setPushRegistered);
  }, []);
  const save = async (nextPush, nextCategories) => {
    const before = { push, categories };
    const ordered = orderFlashCategories(nextCategories);
    setError(false);
    setPush(nextPush);
    setCategories(ordered);
    const result = await setFlashSettings(nextPush, ordered);
    if (result.error) {
      setPush(before.push);
      setCategories(before.categories);
      setError(true);
      return;
    }
    onSaveProfile({ flashPush: nextPush, flashCategories: ordered });
  };
  const toggleCategory = (key) => save(push, categories.includes(key) ? categories.filter((c) => c !== key) : [...categories, key]);
  const pushOff = push && categories.length > 0 && (pushRegistered === false || profile.notifEnabled === false);
  const heading = (text) => (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
      <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
      <span style={{ fontWeight: 700, fontSize: "14px" }}>{text}</span>
    </div>
  );
  const row = (label, on, onClick, dataKey) => (
    <div data-flash-setting={dataKey} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "8px 0" }}>
      <span style={{ fontSize: "14px", color: COLORS.ink }}>{label}</span>
      <AmberSwitch on={on} onClick={onClick} label={label} />
    </div>
  );
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="flash" size={22} color={COLORS.amber} />}>
        <span style={{ color: COLORS.ink }}>Biba</span>
        <span style={{ color: COLORS.amber }}>Flash</span>
      </PageTitleWithBar>
      <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        <div style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
          {heading("Notification")}
          <div style={{ marginLeft: "12px" }}>{row("Push à chaque nouvelle anecdote", push, () => save(!push, categories), "push")}</div>
        </div>
        <div style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
          {heading("Catégories")}
          <div style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "0 0 4px 12px" }}>Pour le Push et la pastille « nouveau ».</div>
          <div style={{ marginLeft: "12px" }}>{FLASH_CATEGORIES.map((c) => row(c.plural, categories.includes(c.key), () => toggleCategory(c.key), c.key))}</div>
        </div>
      </div>
      {pushOff && (
        <p data-flash-push-hint style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "12px 0 0" }}>
          Active d'abord les notifications push dans Paramètres, Notifications.
        </p>
      )}
      {error && (
        <p data-flash-error style={{ fontSize: "12px", color: "#FF3B3B", margin: "12px 0 0", whiteSpace: "pre-line" }}>{"Impossible pour le moment.\nRéessaie dans un instant."}</p>
      )}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// « BibaCare » (décidé par Mehdi le 2026-12-30) : le Push qui rappelle de cocher sa journée pendant une pause (coupé d'avance) et son heure (22 h d'avance, au choix de la personne) ;
// avant midi, le rappel concerne la veille. Le même interrupteur est dans Paramètres > Notifications (« Rappel BibaCare »). Enregistrés tout de suite par `set_care_reminder`, jamais dans le profil.
// Dernière ligne, seulement après l'accord : effacer ses données BibaCare (retirer son accord doit être aussi simple que le donner).
export function FeaturesBibaCareScreen({ profile, onBack }) {
  const [care, setCare] = useState(null);
  const [error, setError] = useState(false);
  const [pushRegistered, setPushRegistered] = useState(null); // null = pas encore vérifié
  const saved = useRef(null); // le dernier réglage confirmé par le serveur
  const timer = useRef(null);
  const load = async () => {
    const next = await loadMyCare();
    if (!next) return setError(true);
    saved.current = { reminderOn: next.reminderOn, reminderTime: next.reminderTime };
    setCare(next);
  };
  useEffect(() => {
    load();
    hasActivePushSubscription().then(setPushRegistered);
  }, []);
  const pending = useRef(null);
  const flush = async () => {
    clearTimeout(timer.current);
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    const result = await setCareReminder(next.reminderOn, next.reminderTime);
    if (result.error) {
      setCare((c) => ({ ...c, ...saved.current }));
      setError(true);
      return;
    }
    saved.current = next;
  };
  // La roue de l'iPhone change la valeur à chaque cran : on n'enregistre qu'après un court arrêt, ou en quittant la page.
  const change = (patch, delay = 0) => {
    const next = { reminderOn: care.reminderOn, reminderTime: care.reminderTime, ...patch };
    setError(false);
    setCare({ ...care, ...patch });
    pending.current = next;
    clearTimeout(timer.current);
    if (delay) timer.current = setTimeout(flush, delay);
    else flush();
  };
  useEffect(() => () => void flush(), []);
  const erase = async () => {
    if (!(await askConfirm({ title: "Effacer tes données BibaCare ?", message: "Tes pauses, tes jours cochés et ton rappel disparaissent. Tes verres encodés restent.", confirmLabel: "Effacer", danger: true }))) return;
    setError(false);
    const result = await deleteMyCare();
    if (result.error) return setError(true);
    load();
  };
  const pushActive = pushRegistered === true && profile.notifEnabled !== false;
  const on = pushActive && care?.reminderOn === true;
  const line = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "44px", fontSize: "14px", color: COLORS.ink };
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="sprout" size={22} color={COLORS.amber} />}>
        <span style={{ color: COLORS.ink }}>Biba</span>
        <span style={{ color: COLORS.amber }}>Care</span>
      </PageTitleWithBar>
      {care && (
        <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <div style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
              <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
              <span style={{ fontWeight: 700, fontSize: "14px" }}>Rappel pendant une pause</span>
            </div>
            <div style={{ marginLeft: "12px" }}>
              <div style={{ ...line, opacity: pushActive ? 1 : 0.55 }}>
                <span>Push si ma journée n'est pas cochée</span>
                <AmberSwitch on={on} onClick={() => change({ reminderOn: !care.reminderOn })} label="Push si ma journée n'est pas cochée" disabled={!pushActive} />
              </div>
              {on && (
                <div style={line}>
                  <label htmlFor="care-reminder-time">Heure du rappel</label>
                  <input
                    id="care-reminder-time"
                    type="time"
                    value={care.reminderTime}
                    onChange={(e) => e.target.value && change({ reminderTime: e.target.value.slice(0, 5) }, 700)}
                    style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "7px 10px", color: COLORS.ink, fontSize: "16px", fontWeight: 600, fontFamily: "inherit", colorScheme: "dark" }}
                  />
                </div>
              )}
              {on && care.reminderTime < "12:00" && <p data-care-morning style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "4px 0 0" }}>Le matin, il concerne la veille.</p>}
              <p style={{ fontSize: "12px", lineHeight: 1.5, color: COLORS.inkSoft, whiteSpace: "pre-line", margin: "8px 0 0" }}>{CARE_DAY_RULE}</p>
            </div>
          </div>
          {care.consent && (
            <button type="button" data-care-erase onClick={erase} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", boxSizing: "border-box", background: "none", border: "none", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "16px 14px 16px 26px", font: "inherit", fontSize: "14px", color: COLORS.ink, textAlign: "left", cursor: "pointer" }}>
              Effacer mes données BibaCare
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={COLORS.pinkFluo} strokeWidth="2.4" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      )}
      {pushRegistered !== null && !pushActive && (
        <p data-care-push-hint style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "12px 0 0" }}>
          Active d'abord les notifications push dans Paramètres, Notifications.
        </p>
      )}
      {error && (
        <p data-care-error style={{ fontSize: "12px", color: "#FF3B3B", margin: "12px 0 0", whiteSpace: "pre-line" }}>{"Impossible pour le moment.\nRéessaie dans un instant."}</p>
      )}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// « BibaMeet » (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md) : les trois réglages de la personne, enregistrés tout de suite par `meet_save_settings` (un échec remet le choix d'avant) :
// les intentions (au moins une), la distance (de 10 à 50 km) et « Apparaître dans BibaMeet » (coupé : ses propositions n'apparaissent plus aux autres et elle ne peut plus proposer ni répondre).
// Avant la première ouverture de BibaMeet, il n'y a rien à régler : une ligne le dit.
export function FeaturesBibaMeetScreen({ onBack }) {
  const [state, setState] = useState(null); // null : lecture en cours ; "failed" ; { opened, intents, radiusKm, visible, ... }
  const [error, setError] = useState(false);
  const load = async () => {
    setState(null);
    const result = await loadMeetState();
    setState(result.error ? "failed" : result.state);
  };
  useEffect(() => {
    load();
  }, []);
  const save = async (patch) => {
    const before = state;
    const next = { ...state, ...patch };
    setError(false);
    setState(next);
    const result = await saveMeetSettings(next.intents, next.radiusKm, next.visible);
    if (result.error) {
      setState((cur) => ({ ...cur, ...Object.fromEntries(Object.keys(patch).map((k) => [k, before[k]])) }));
      setError(true);
    }
  };
  const toggleIntent = (key) => {
    const has = state.intents.includes(key);
    if (has && state.intents.length === 1) return; // au moins une intention
    const next = has ? state.intents.filter((k) => k !== key) : [...state.intents, key];
    save({ intents: MEET_INTENTS.map((i) => i.key).filter((k) => next.includes(k)) });
  };
  const ready = state && state !== "failed" && state.opened;
  // Les intentions proposées : celles que la Gestion laisse disponibles, et celles que la personne avait déjà choisies (elle peut les retirer, plus les remettre).
  const offered = ready ? MEET_INTENTS.filter((i) => state.available.includes(i.key) || state.intents.includes(i.key)) : [];
  const heading = (text) => (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
      <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
      <span style={{ fontWeight: 700, fontSize: "14px" }}>{text}</span>
    </div>
  );
  return (
    <div data-features-meet style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="meet" size={22} color={COLORS.amber} />}>
        <span style={{ color: COLORS.ink }}>Biba</span>
        <span style={{ color: COLORS.amber }}>Meet</span>
      </PageTitleWithBar>
      {state === "failed" && (
        <div data-meet-settings-failed style={{ textAlign: "center", margin: "24px 0" }}>
          <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
          <button type="button" aria-label="Réessayer" onClick={load} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
            <NavIcon name="refresh" size={22} color={COLORS.amber} />
          </button>
        </div>
      )}
      {state && state !== "failed" && !state.opened && (
        <p data-meet-settings-closed style={{ fontSize: "13.5px", color: COLORS.inkSoft, margin: "12px 0", whiteSpace: "pre-line", lineHeight: 1.45 }}>{"Tes réglages apparaissent\nune fois BibaMeet ouvert."}</p>
      )}
      {ready && (
        <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <div data-meet-settings="intents" style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
            {heading("Intentions")}
            <div role="group" aria-label="Intentions" style={{ marginLeft: "12px", display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {offered.map((i) => (
                <button key={i.key} type="button" data-meet-setting-intent={i.key} aria-pressed={state.intents.includes(i.key)} onClick={() => toggleIntent(i.key)} style={venuePillStyle(state.intents.includes(i.key))}>
                  {i.label}
                </button>
              ))}
            </div>
          </div>
          <div data-meet-settings="radius" style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
            <RadiusRange
              value={state.radiusKm}
              onCommit={(km) => save({ radiusKm: km })}
              range={MEET_RADIUS}
              title={
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                  <span style={{ fontWeight: 700, fontSize: "14px" }}>Distance</span>
                </div>
              }
            />
          </div>
          <div data-meet-settings="visible" style={{ padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
            {heading("Présence")}
            <div style={{ marginLeft: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "4px 0" }}>
              <span style={{ fontSize: "14px", color: COLORS.ink }}>Apparaître dans BibaMeet</span>
              <AmberSwitch on={state.visible} onClick={() => save({ visible: !state.visible })} label="Apparaître dans BibaMeet" />
            </div>
            {!state.visible && (
              <p data-meet-settings-hidden style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "6px 0 0 12px", whiteSpace: "pre-line", lineHeight: 1.45 }}>{"Tes propositions ne sont plus visibles.\nTu ne peux plus proposer ni répondre."}</p>
            )}
          </div>
        </div>
      )}
      {error && (
        <p data-meet-settings-error style={{ fontSize: "12px", color: "#FF3B3B", margin: "12px 0 0", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
      )}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
