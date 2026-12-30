// ============================================================
// Sous-composants de BibaMe — en-tête de profil, contrôle de réinitialisation
// de statistique. Copiés tels quels depuis le prototype Claude.
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon, FacebookIcon, InstagramIcon, TiktokIcon, SnapchatIcon, WhatsappIcon, XIcon, ThreadsIcon, LinkedinIcon, PinterestIcon, TwitchIcon, CountryFlagImg } from "./icons.jsx";
import birthdayIconUrl from "../assets/brand/birthday-icon.png";
import residenceIconUrl from "../assets/brand/residence-icon.png";
import { formatMemberSince, normalizeUrl, formatDDMMYYYY, formatSharedBirthDate, computeAgeFromBirthDate, formatCount } from "../utils.js";
import { loadMyProfileStats, loadMyStories } from "../data/sharedDirectories.js";

// Bloc du rond de profil (photo, prénom, nom, surnom). Le rond s'entoure de rose quand la personne a une Story active.
export function ProfileHeader({ myName, profile, myUserId, onOpenMyStory }) {
  const [activeStories, setActiveStories] = useState([]);
  useEffect(() => {
    loadMyStories().then((list) => setActiveStories(list.filter((s) => new Date(s.expiresAt) > new Date())));
  }, [myUserId]);
  const hasActiveStory = activeStories.length > 0;

  const openMyStory = () => {
    if (!hasActiveStory || !onOpenMyStory) return;
    onOpenMyStory(
      activeStories.map((s) => ({ ...s, authorId: myUserId, authorName: myName, authorLastName: profile.lastName, authorAvatarUrl: profile.avatarUrl }))
    );
  };

  return (
    <>
      <div style={{ position: "relative", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "16px", padding: "10px 16px", marginTop: "4px", marginBottom: "10px" }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
            <button
              onClick={hasActiveStory ? openMyStory : undefined}
              style={{
                width: "112px",
                height: "112px",
                borderRadius: "50%",
                border: `3px solid ${hasActiveStory ? "#FF2C8F" : "transparent"}`,
                padding: "2px",
                flexShrink: 0,
                background: "none",
                cursor: hasActiveStory ? "pointer" : "default",
              }}
            >
              <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: COLORS.paperAlt, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <NavIcon name="user" size={48} color={COLORS.amber} />}
              </div>
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.25, margin: 0 }}>{myName}</h1>
              {profile.lastName && <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.25, margin: 0 }}>{profile.lastName}</h1>}
              {profile.nickname && <p style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13.5px", color: COLORS.amber, margin: "3px 0 0" }}>{profile.nickname}</p>}
            </div>
          </div>
        </div>
      </div>

    </>
  );
}

// Bloc des infos de la personne (citation, date de naissance, ville, ancienneté, réseaux). Rien si elle n'a rien renseigné.
export function ProfileInfoBlock({ profile }) {
  return (
    <>
      {(profile.birthDate ||
        profile.city ||
        profile.registeredAt ||
        profile.bio ||
        profile.facebookUrl ||
        profile.instagramUrl ||
        profile.tiktokUrl ||
        profile.snapchatUrl ||
        profile.whatsappUrl ||
        profile.xUrl ||
        profile.threadsUrl ||
        profile.linkedinUrl) && (
        <div
          style={{
            background: COLORS.surface,
            border: `2px solid ${COLORS.paperAlt}`,
            borderRadius: "12px",
            padding: "12px 14px",
            marginBottom: "14px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            fontSize: "12.5px",
            color: COLORS.inkSoft,
          }}
        >
          {profile.bio && <p style={{ fontSize: "13px", color: COLORS.ink, fontStyle: "italic", lineHeight: 1.5, margin: 0 }}>"{profile.bio}"</p>}
          {(profile.birthDate || profile.city) && (
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              {profile.birthDate && (
                <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <img src={birthdayIconUrl} alt="" style={{ width: "14px", height: "14px" }} />
                  {formatSharedBirthDate(profile.birthDate)}
                  {profile.shareAge !== false && computeAgeFromBirthDate(profile.birthDate) != null && ` (${computeAgeFromBirthDate(profile.birthDate)} ans)`}
                </span>
              )}
              {profile.birthDate && profile.city && <span style={{ fontSize: "18px", lineHeight: 1, color: COLORS.paperAlt }}>|</span>}
              {profile.city && (
                <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <img src={residenceIconUrl} alt="" style={{ width: "14px", height: "14px" }} />
                  {profile.city}{" "}
                  {profile.country && <CountryFlagImg country={profile.country} size={16} />}
                </span>
              )}
            </div>
          )}
          {profile.registeredAt && <div>Sur Bibamus depuis {formatMemberSince(profile.registeredAt)}</div>}
          {(profile.facebookUrl ||
            profile.instagramUrl ||
            profile.tiktokUrl ||
            profile.snapchatUrl ||
            profile.whatsappUrl ||
            profile.xUrl ||
            profile.threadsUrl ||
            profile.linkedinUrl ||
            profile.pinterestUrl ||
            profile.twitchUrl) && (
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              {profile.whatsappUrl && (
                <a href={normalizeUrl(profile.whatsappUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <WhatsappIcon size={24} />
                </a>
              )}
              {profile.facebookUrl && (
                <a href={normalizeUrl(profile.facebookUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <FacebookIcon size={24} />
                </a>
              )}
              {profile.instagramUrl && (
                <a href={normalizeUrl(profile.instagramUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <InstagramIcon size={24} />
                </a>
              )}
              {profile.tiktokUrl && (
                <a href={normalizeUrl(profile.tiktokUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <TiktokIcon size={24} />
                </a>
              )}
              {profile.snapchatUrl && (
                <a href={normalizeUrl(profile.snapchatUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <SnapchatIcon size={24} />
                </a>
              )}
              {profile.xUrl && (
                <a href={normalizeUrl(profile.xUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <XIcon size={24} />
                </a>
              )}
              {profile.threadsUrl && (
                <a href={normalizeUrl(profile.threadsUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <ThreadsIcon size={24} />
                </a>
              )}
              {profile.linkedinUrl && (
                <a href={normalizeUrl(profile.linkedinUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <LinkedinIcon size={24} />
                </a>
              )}
              {profile.pinterestUrl && (
                <a href={normalizeUrl(profile.pinterestUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <PinterestIcon size={24} />
                </a>
              )}
              {profile.twitchUrl && (
                <a href={normalizeUrl(profile.twitchUrl)} target="_blank" rel="noreferrer" style={{ lineHeight: 0 }}>
                  <TwitchIcon size={24} />
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

// Largeur de la barre de séparation entre le texte et le chiffre des trois blocs : toute la largeur du bloc, marges comprises (choix de Mehdi).
const STAT_BAR_WIDTH = "100%";

function StatCard({ label, value, onClick }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        background: COLORS.surface,
        border: `2px solid ${COLORS.paperAlt}`,
        borderRadius: "12px",
        padding: "8px",
        textAlign: "center",
        cursor: onClick ? "pointer" : "default",
      }}
    >
      <span style={{ fontSize: "11px", fontWeight: 700, color: COLORS.ink, lineHeight: 1.2 }}>{label}</span>
      <span data-stat-bar style={{ width: STAT_BAR_WIDTH, height: "2px", borderRadius: "1px", background: COLORS.paperAlt, flexShrink: 0 }} />
      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", color: COLORS.amber, lineHeight: 1 }}>{formatCount(value)}</span>
    </button>
  );
}

// Les trois blocs Bibax / Drink Checks / Place Checks, entre deux traits fins.
export function ProfileStatCards({ bibros, myUserId, goToBibros, goToDrinkChecks, goToVenues }) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    if (myUserId) loadMyProfileStats(myUserId).then(setStats);
  }, [myUserId]);

  return (
    <>
      <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 18px 0" }} />

      <div style={{ display: "flex", gap: "10px", marginBottom: "18px" }}>
        <StatCard label={<>Biba<span style={{ color: COLORS.amber }}>x</span></>} value={bibros.length} onClick={goToBibros} />
        <StatCard label={<>Drink<span style={{ color: COLORS.amber }}>Checks</span></>} value={stats ? stats.tastedDrinksCount : "…"} onClick={goToDrinkChecks} />
        <StatCard label={<>Place<span style={{ color: COLORS.amber }}>Checks</span></>} value={stats ? stats.venueCheckinsCount : "…"} onClick={goToVenues} />
      </div>

      <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 18px 0" }} />
    </>
  );
}

export function StatResetControl({ field, resetDate, isConfirming, onRequestConfirm, onConfirm, onCancel, dark }) {
  const dimColor = dark ? "rgba(242,239,230,0.55)" : COLORS.inkSoft;
  const linkColor = dark ? COLORS.chalkWhite : COLORS.wine;
  if (isConfirming) {
    return (
      <div style={{ display: "flex", gap: "6px", alignItems: "center", marginTop: "2px" }}>
        <span style={{ fontSize: "9.5px", color: dimColor }}>Sûr ?</span>
        <button onClick={() => onConfirm(field)} style={{ background: "none", border: "none", color: linkColor, fontSize: "9.5px", fontWeight: 700, textDecoration: "underline", cursor: "pointer", padding: 0 }}>
          Oui
        </button>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: dimColor, fontSize: "9.5px", cursor: "pointer", padding: 0 }}>
          Annuler
        </button>
      </div>
    );
  }
  return (
    <div style={{ marginTop: "2px" }}>
      {resetDate && <div style={{ fontSize: "9.5px", color: dimColor }}>Depuis le {formatDDMMYYYY(resetDate)}</div>}
      <button onClick={() => onRequestConfirm(field)} style={{ background: "none", border: "none", color: dimColor, fontSize: "9.5px", cursor: "pointer", padding: 0, textDecoration: "underline" }}>
        🔄 Réinitialiser
      </button>
    </div>
  );
}
