// ============================================================
// Écran "Apparence" — accessible depuis Paramètres. Suit les
// mêmes conventions que Notifications/Préférences : seuls les
// vrais ON/OFF restent en ligne, tout choix à options va sur sa
// propre page. Ici, les deux réglages n'ont qu'une seule option
// pour l'instant — grisés en attendant une vraie alternative.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { PageTitleWithBar } from "./AccountScreen.jsx";
import { APP_ICONS, getAppIcon, setAppIcon, appIconUrl } from "../appIcon.js";

// Groupe de réglages « à plat » (convention de DESIGN-SYSTEM.md) : pleine largeur, sans bloc, traits de bord à bord entre les lignes.
function AppearanceGroup({ title, children }) {
  return (
    <div style={{ margin: "0 -20px 22px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "0 0 8px", padding: "0 14px" }}>
        <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
        <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "13px", margin: 0 }}>{title}</h2>
      </div>
      <div style={{ borderTop: `1px solid ${COLORS.paperAlt}` }}>{children}</div>
    </div>
  );
}

function AppearanceRow({ icon, title, value, disabled, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      style={{
        ...(onClick ? { background: "none", border: "none", textAlign: "left", cursor: "pointer", color: COLORS.ink } : null),
        display: "flex",
        alignItems: "center",
        gap: "12px",
        width: "100%",
        boxSizing: "border-box",
        padding: "14px",
        borderBottom: `1px solid ${COLORS.paperAlt}`,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>{icon}</span>
      <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "14px" }}>{title}</span>
      {value && <span style={{ fontSize: "13px", color: COLORS.inkSoft, marginRight: "2px" }}>{value}</span>}
      <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
    </Tag>
  );
}

export function AppearanceScreen({ onBack, goToAppIcon }) {
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="brush" size={22} color={COLORS.amber} />}>Apparence</PageTitleWithBar>

      <AppearanceGroup title="Couleurs & style">
        <AppearanceRow
          icon={<NavIcon name="palette" size={17} color={COLORS.amber} />}
          title="Couleur d'accent"
          value={<span style={{ display: "inline-block", width: "18px", height: "18px", borderRadius: "50%", background: COLORS.amber, border: `2px solid ${COLORS.ink}` }} />}
          disabled
        />
        <AppearanceRow
          icon={<NavIcon name="bibamus-monogram" size={17} color={COLORS.amber} />}
          title="Icône de l'app"
          value={<img src={appIconUrl(getAppIcon(), 192)} alt="" data-testid="appearance-app-icon-value" style={{ width: "26px", height: "26px", borderRadius: "5px", boxShadow: `0 0 0 1px ${COLORS.paperAlt}`, display: "block" }} />}
          onClick={goToAppIcon}
        />
      </AppearanceGroup>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Page « Icône de l'app » : les quatre icônes du bureau côte à côte sur une seule ligne (Mehdi, 2026-12-29, 16:31 : « Mets-les plutôt les uns à côté des autres, sur une ligne »), sans texte
// (16:27 : « L'icône suffit ») ; celle choisie a un anneau vert fluo et un ✓ dessous. Le choix s'applique tout de suite (pas de bouton « Enregistrer »).
// Le nom de chaque icône reste dans le texte alternatif de l'image, pour les lecteurs d'écran.
export function AppIconScreen({ onBack }) {
  const [icon, setIcon] = React.useState(getAppIcon);
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="bibamus-monogram" size={22} color={COLORS.amber} />}>Icône de l'app</PageTitleWithBar>

      <div style={{ margin: "0 -20px", padding: "22px 20px 14px", borderTop: `1px solid ${COLORS.paperAlt}`, borderBottom: `1px solid ${COLORS.paperAlt}`, display: "flex", justifyContent: "center", gap: "12px" }}>
        {APP_ICONS.map((o) => {
          const selected = icon === o.id;
          return (
            <button
              key={o.id}
              type="button"
              data-app-icon-choice={o.id}
              aria-label={o.label}
              aria-pressed={selected}
              onClick={() => {
                setAppIcon(o.id);
                setIcon(o.id);
              }}
              style={{ flex: "1 1 0", minWidth: 0, maxWidth: "80px", background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}
            >
              <img
                src={appIconUrl(o.id, 192)}
                alt={o.label}
                data-app-icon={o.id}
                style={{ width: "100%", aspectRatio: "1 / 1", borderRadius: "17.6%", display: "block", boxShadow: selected ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}` }}
              />
              <span style={{ height: "16px", display: "flex", alignItems: "center" }}>{selected && <NavIcon name="check" size={16} color={COLORS.amber} />}</span>
            </button>
          );
        })}
      </div>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
