// ============================================================
// Écran "Compte" — accessible depuis Paramètres. Liste des
// informations du profil, chacune ouvrant un petit éditeur dédié
// (au lieu de l'ancien grand formulaire d'un seul tenant, `MyProfileScreen`, retiré du code le 2026-11-26).
// ============================================================
import React, { useState, useRef, useEffect } from "react";
import { COLORS, COUNTRIES, PHONE_PREFIXES, COUNTRY_FLAGS } from "../constants.js";
import { notify } from "./MessageToast.jsx";
import { NavIcon, FacebookIcon, InstagramIcon, TiktokIcon, SnapchatIcon, WhatsappIcon, XIcon, ThreadsIcon, LinkedinIcon, PinterestIcon, TwitchIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, PrimaryButton } from "./ui.jsx";
import { PhotoCropModal } from "./PhotoCropModal.jsx";
import { CityAutocomplete } from "./CityAutocomplete.jsx";
import { formatDDMMYYYY } from "../utils.js";
import { loadMyStories, checkMyUsername, setMyUsername } from "../data/sharedDirectories.js";
import { shareEntity, canShareEntity } from "../shareEntity.js";
import { usernameLinkUrl } from "../usernameLinks.js";
import { askConfirm } from "./ConfirmDialog.jsx";
import { loadMeetBirthLocked, MEET_BIRTH_LOCKED } from "../data/bibaMeet.js";

const FLUO_BLUE = "#2E9EFF";
const FLUO_RED = "#FF3B3B";

const GENDER_OPTIONS = [
  { value: "male", label: "Homme" },
  { value: "female", label: "Femme" },
  { value: "non_binary", label: "Non-binaire" },
  { value: "gender_fluid", label: "Gender fluid" },
  { value: "custom", label: "Je préfère me définir autrement" },
  { value: "undisclosed", label: "Je préfère ne pas préciser" },
];
const GENDER_LABELS = Object.fromEntries(GENDER_OPTIONS.map((o) => [o.value, o.label]));

// Sépare un numéro déjà stocké ("+352 691 234 567") en indicatif + reste, pour pré-remplir
// les deux champs de l'éditeur téléphone.
function splitPhone(stored) {
  if (!stored) return { prefix: "", number: "" };
  const match = PHONE_PREFIXES.find((p) => stored.startsWith(p.value));
  if (match) return { prefix: match.value, number: stored.slice(match.value.length).trim() };
  return { prefix: "", number: stored };
}

export function PageTitleWithBar({ children, size = "20px", icon }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "4px 0 20px 0" }}>
      {icon ? (
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "36px",
            height: "36px",
            borderRadius: "50%",
            background: COLORS.paperAlt,
            flexShrink: 0,
          }}
        >
          {icon}
        </span>
      ) : (
        <span style={{ width: "5px", height: "24px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
      )}
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: size, margin: 0 }}>{children}</h1>
    </div>
  );
}

function capitalizeFirst(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Réseaux sociaux — préfixe fixe non modifiable par réseau (le lien complet stocké =
// préfixe + ce que l'utilisateur tape). L'ordre ici fixe aussi l'ordre affiché.
const SOCIAL_NETWORKS = [
  { key: "whatsapp", field: "whatsappUrl", label: "WhatsApp", prefix: "https://wa.me/", icon: <WhatsappIcon size={20} /> },
  { key: "facebook", field: "facebookUrl", label: "Facebook", prefix: "https://www.facebook.com/", icon: <FacebookIcon size={20} /> },
  { key: "instagram", field: "instagramUrl", label: "Instagram", prefix: "https://www.instagram.com/", icon: <InstagramIcon size={20} /> },
  { key: "tiktok", field: "tiktokUrl", label: "TikTok", prefix: "https://www.tiktok.com/@", icon: <TiktokIcon size={20} /> },
  { key: "snapchat", field: "snapchatUrl", label: "Snapchat", prefix: "https://www.snapchat.com/add/", icon: <SnapchatIcon size={20} /> },
  { key: "x", field: "xUrl", label: "X", prefix: "https://x.com/", icon: <XIcon size={20} /> },
  { key: "threads", field: "threadsUrl", label: "Threads", prefix: "https://www.threads.net/@", icon: <ThreadsIcon size={20} /> },
  { key: "linkedin", field: "linkedinUrl", label: "LinkedIn", prefix: "https://www.linkedin.com/in/", icon: <LinkedinIcon size={20} /> },
  { key: "pinterest", field: "pinterestUrl", label: "Pinterest", prefix: "https://www.pinterest.com/", icon: <PinterestIcon size={20} /> },
  { key: "twitch", field: "twitchUrl", label: "Twitch", prefix: "https://www.twitch.tv/", icon: <TwitchIcon size={20} /> },
];

function stripPrefix(value, prefix) {
  if (!value) return "";
  return value.startsWith(prefix) ? value.slice(prefix.length) : value;
}

// `locked` : la valeur ne peut plus changer (le cadenas remplace la flèche ; toucher la ligne dit pourquoi, voir la date de naissance depuis l'ouverture de BibaMeet).
function AccountRow({ icon, title, value, onClick, titleColor, disabled, locked = false }) {
  return (
    <button
      data-locked={locked ? "1" : undefined}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        background: "none",
        border: "none",
        borderBottom: `1px solid ${COLORS.paperAlt}`,
        padding: "14px",
        boxSizing: "border-box",
        textAlign: "left",
        cursor: disabled ? "not-allowed" : "pointer",
        width: "100%",
        color: COLORS.ink,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "28px", flexShrink: 0 }}>{icon}</span>
      <span style={{ fontWeight: 600, fontSize: "14px", flexShrink: 0, color: titleColor || COLORS.ink }}>{title}</span>
      <span style={{ flex: 1, minWidth: 0, textAlign: "right", fontSize: "13px", color: COLORS.inkSoft, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
      <NavIcon name={locked ? "lock" : "chevron-right"} size={14} color={COLORS.inkSoft} />
    </button>
  );
}

// Groupe de réglages « à plat » (convention de DESIGN-SYSTEM.md) : pleine largeur, sans bloc, traits de bord à bord entre les lignes.
function AccountGroup({ title, children }) {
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

export function AccountScreen({ myName, profile, myUserId, onOpenMyStory, onBack, goToField, goToDeactivate, goToDeleteAccount }) {
  const [activeStories, setActiveStories] = useState([]);
  useEffect(() => {
    loadMyStories().then((list) => setActiveStories(list.filter((s) => new Date(s.expiresAt) > new Date())));
  }, []);
  const hasActiveStory = activeStories.length > 0;
  // La date de naissance est verrouillée depuis l'entrée dans BibaMeet (le serveur refuse de la changer) : un cadenas à la place de la flèche.
  const [birthLocked, setBirthLocked] = useState(false);
  useEffect(() => {
    let alive = true;
    loadMeetBirthLocked().then((locked) => {
      if (alive) setBirthLocked(locked);
    });
    return () => {
      alive = false;
    };
  }, []);

  const openMyStory = () => {
    if (!hasActiveStory || !onOpenMyStory) return;
    onOpenMyStory(activeStories.map((s) => ({ ...s, authorId: myUserId, authorName: myName, authorLastName: profile.lastName, authorAvatarUrl: profile.avatarUrl })));
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="user" size={22} color={COLORS.amber} />}>Compte</PageTitleWithBar>

      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "16px", padding: "16px", marginTop: "4px", marginBottom: "18px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <button
            onClick={hasActiveStory ? openMyStory : undefined}
            style={{
              width: "72px",
              height: "72px",
              borderRadius: "50%",
              border: `2px solid ${hasActiveStory ? "#FF2C8F" : "transparent"}`,
              padding: "2px",
              flexShrink: 0,
              background: "none",
              cursor: hasActiveStory ? "pointer" : "default",
            }}
          >
            <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: COLORS.paperAlt, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <NavIcon name="user" size={32} color={COLORS.amber} />}
            </div>
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", lineHeight: 1.25, margin: 0 }}>{myName}</h1>
            {profile.lastName && <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", lineHeight: 1.25, margin: 0 }}>{profile.lastName}</h1>}
            {profile.nickname && <p style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", color: COLORS.amber, margin: "3px 0 0" }}>{profile.nickname}</p>}
          </div>
        </div>
      </div>

      <AccountGroup title="Profil">
        <AccountRow icon={<NavIcon name="camera" size={17} color={COLORS.amber} />} title="Photo de profil" value="" onClick={() => goToField("photo")} />
        <AccountRow icon={<NavIcon name="at" size={17} color={COLORS.amber} />} title="Nom d'utilisateur" value={profile.username ? `@${profile.username}` : "—"} onClick={() => goToField("username")} />
        <AccountRow icon={<NavIcon name="user" size={17} color={COLORS.amber} />} title="Prénom" value={profile.name || "—"} onClick={() => goToField("name")} />
        <AccountRow icon={<NavIcon name="user" size={17} color={COLORS.amber} />} title="Nom" value={profile.lastName || "—"} onClick={() => goToField("lastName")} />
        <AccountRow icon={<NavIcon name="tag" size={17} color={COLORS.amber} />} title="Surnom" value={profile.nickname || "—"} onClick={() => goToField("nickname")} />
        <AccountRow icon={<NavIcon name="user" size={17} color={COLORS.amber} />} title="Genre" value={profile.gender === "custom" ? profile.genderCustom || "—" : GENDER_LABELS[profile.gender] || "—"} onClick={() => goToField("gender")} />
        <div style={{ borderBottom: "none" }}>
          <AccountRow icon={<NavIcon name="align-left" size={17} color={COLORS.amber} />} title="Bio" value={profile.bio || "—"} onClick={() => goToField("bio")} />
        </div>
      </AccountGroup>

      <AccountGroup title="Informations personnelles">
        <AccountRow icon={<NavIcon name="calendar" size={17} color={COLORS.amber} />} title="Date de naissance" value={profile.birthDate ? formatDDMMYYYY(profile.birthDate) : "—"} locked={birthLocked} onClick={() => (birthLocked ? notify(MEET_BIRTH_LOCKED, "error") : goToField("birthDate"))} />
        <AccountRow icon={<NavIcon name="map-pin" size={17} color={COLORS.amber} />} title="Pays & Commune" value={[profile.country, profile.city].filter(Boolean).join(", ") || "—"} onClick={() => goToField("location")} />
        <AccountRow icon={<NavIcon name="mail" size={17} color={COLORS.amber} />} title="E-mail" value={profile.email || "—"} onClick={() => goToField("email")} />
        <div style={{ borderBottom: "none" }}>
          <AccountRow icon={<NavIcon name="phone" size={17} color={COLORS.amber} />} title="Téléphone" value={profile.phone || "—"} onClick={() => goToField("phone")} />
        </div>
      </AccountGroup>

      <AccountGroup title="Réseaux sociaux">
        {SOCIAL_NETWORKS.slice(0, -1).map((net) => (
          <AccountRow key={net.key} icon={net.icon} title={net.label} onClick={() => goToField(net.key)} />
        ))}
        <div style={{ borderBottom: "none" }}>
          {(() => {
            const net = SOCIAL_NETWORKS[SOCIAL_NETWORKS.length - 1];
            return <AccountRow icon={net.icon} title={net.label} onClick={() => goToField(net.key)} />;
          })()}
        </div>
      </AccountGroup>

      <AccountGroup title="Gestion du compte">
        <AccountRow
          icon={
            <span
              style={{
                position: "relative",
                display: "inline-block",
                width: "22px",
                height: "22px",
                borderRadius: "50%",
                border: `2px solid ${FLUO_BLUE}`,
              }}
            >
              <span style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", display: "block", lineHeight: 0 }}>
                <NavIcon name="pause" size={11} color={FLUO_BLUE} />
              </span>
            </span>
          }
          title="Désactiver mon compte"
          value=""
          disabled
          titleColor={FLUO_BLUE}
        />
        <div style={{ borderBottom: "none" }}>
          <AccountRow icon={<NavIcon name="trash" size={17} color={FLUO_RED} />} title="Supprimer mon compte" value="" onClick={goToDeleteAccount} titleColor={FLUO_RED} />
        </div>
      </AccountGroup>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Éditeur générique pour un champ texte / bio (textarea) — enregistre uniquement ce champ,
// sans toucher au reste du profil. Prénom/Nom/Surnom forcent une majuscule initiale ; la Bio
// est limitée à 40 caractères (espaces compris).
export function FieldEditScreen({ field, profile, onSaveProfile, onBack }) {
  const config = {
    name: { label: "Prénom", key: "name", type: "text", capitalize: true, icon: "user" },
    lastName: { label: "Nom", key: "lastName", type: "text", capitalize: true, icon: "user" },
    nickname: { label: "Surnom", key: "nickname", type: "text", capitalize: true, icon: "tag" },
    bio: { label: "Bio", key: "bio", type: "textarea", maxLength: 40, icon: "align-left" },
    birthDate: { label: "Date de naissance", key: "birthDate", type: "date", icon: "calendar" },
  }[field];

  const [value, setValue] = useState(profile[config.key] || "");
  const [saving, setSaving] = useState(false);

  const handleChange = (raw) => {
    let next = raw;
    if (config.maxLength) next = next.slice(0, config.maxLength);
    if (config.capitalize) next = capitalizeFirst(next);
    setValue(next);
  };

  const handleSave = async () => {
    setSaving(true);
    await onSaveProfile({ [config.key]: value });
    setSaving(false);
    onBack();
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name={config.icon} size={22} color={COLORS.amber} />}>{config.label}</PageTitleWithBar>

      {config.type === "textarea" ? (
        <>
          <textarea
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            rows={5}
            style={{ width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px", fontFamily: "inherit", resize: "vertical" }}
          />
          <p style={{ fontSize: "12px", color: COLORS.inkSoft, textAlign: "right", margin: "6px 2px 0" }}>{value.length}/40</p>
        </>
      ) : config.type === "date" ? (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div style={{ display: "inline-block", maxWidth: "100%", overflow: "hidden", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface }}>
            <input
              type="date"
              value={value}
              onChange={(e) => handleChange(e.target.value)}
              style={{ display: "block", width: "170px", maxWidth: "100%", boxSizing: "border-box", padding: "9px 12px", border: "none", background: "none", color: COLORS.ink, fontSize: "15px", lineHeight: "normal" }}
            />
          </div>
        </div>
      ) : (
        <input
          type={config.type}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "16px" }}
        />
      )}

      <PrimaryButton onClick={handleSave} disabled={saving} style={{ width: "100%", marginTop: "20px" }}>
        {saving ? "Enregistrement..." : "Enregistrer"}
      </PrimaryButton>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Genre — choix multiple avec option de texte libre ("custom"). Séparé de FieldEditScreen car
// ce n'est ni un simple champ texte, ni une date : une vraie liste de choix.
export function GenderEditScreen({ profile, onSaveProfile, onBack }) {
  const [gender, setGender] = useState(profile.gender || "undisclosed");
  const [genderCustom, setGenderCustom] = useState(profile.genderCustom || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSaveProfile({ gender, genderCustom: gender === "custom" ? genderCustom : "" });
    setSaving(false);
    onBack();
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="user" size={22} color={COLORS.amber} />}>Genre</PageTitleWithBar>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {GENDER_OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => setGender(o.value)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              boxSizing: "border-box",
              background: COLORS.surface,
              border: `2px solid ${gender === o.value ? COLORS.amber : COLORS.paperAlt}`,
              borderRadius: "12px",
              padding: "14px",
              textAlign: "left",
              cursor: "pointer",
              color: COLORS.ink,
              fontSize: "14px",
              fontWeight: gender === o.value ? 700 : 500,
            }}
          >
            {o.label}
            {gender === o.value && <NavIcon name="check" size={16} color={COLORS.amber} />}
          </button>
        ))}
      </div>

      {gender === "custom" && (
        <input
          type="text"
          value={genderCustom}
          onChange={(e) => setGenderCustom(e.target.value)}
          placeholder="Comment tu te définis..."
          autoFocus
          style={{ width: "100%", boxSizing: "border-box", padding: "14px", marginTop: "10px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "15px" }}
        />
      )}

      <PrimaryButton onClick={handleSave} disabled={saving} style={{ width: "100%", marginTop: "20px" }}>
        {saving ? "Enregistrement..." : "Enregistrer"}
      </PrimaryButton>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// E-mail — c'est l'identifiant de connexion, figé pour l'instant. Un système de changement
// d'adresse de connexion est prévu séparément plus tard (implique de reconfirmer l'accès au
// compte), pas un simple champ texte.
// Réseaux sociaux — le préfixe (https://www.reseau.com/...) est fixe, non modifiable ;
// l'utilisateur ne tape que la partie qui le concerne (son identifiant).
export function SocialLinkEditScreen({ field, profile, onSaveProfile, onBack }) {
  const net = SOCIAL_NETWORKS.find((n) => n.key === field);
  const [handle, setHandle] = useState(stripPrefix(profile[net.field], net.prefix));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const trimmed = handle.trim();
    await onSaveProfile({ [net.field]: trimmed ? net.prefix + trimmed : "" });
    setSaving(false);
    onBack();
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={net.icon}>{net.label}</PageTitleWithBar>

      <label style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Ton lien {net.label}</label>

      <div
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "10px 12px",
          borderRadius: "10px 10px 0 0",
          border: `2px solid ${COLORS.paperAlt}`,
          borderBottom: "none",
          background: COLORS.paperAlt,
          fontSize: "13px",
          color: COLORS.inkSoft,
          overflowWrap: "anywhere",
        }}
      >
        {net.prefix}
      </div>
      <input
        type="text"
        value={handle}
        onChange={(e) => setHandle(e.target.value)}
        placeholder="votreidentifiant"
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "14px 12px",
          borderRadius: "0 0 10px 10px",
          border: `2px solid ${COLORS.paperAlt}`,
          background: COLORS.surface,
          color: COLORS.ink,
          fontSize: "16px",
        }}
      />

      <PrimaryButton onClick={handleSave} disabled={saving} style={{ width: "100%", marginTop: "20px" }}>
        {saving ? "Enregistrement..." : "Enregistrer"}
      </PrimaryButton>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

export function EmailViewScreen({ profile, onBack }) {
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="mail" size={22} color={COLORS.amber} />}>E-mail</PageTitleWithBar>
      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px" }}>
        <p style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>{profile.email || "—"}</p>
      </div>
      <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "12px" }}>
        C'est l'e-mail utilisé pour se connecter à Bibamus. Il ne peut pas être modifié ici pour l'instant. Un système de changement d'e-mail de connexion est prévu séparément.
      </p>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Nom d'utilisateur (@nom). Au départ une copie du code Bibax (qui, lui, ne change jamais) ; la
// personne peut le changer UNE seule fois. La vérification en direct et le changement passent par
// le serveur (check_my_username / set_my_username) : l'écran n'invente aucune règle, il affiche la
// phrase que le serveur renvoie. Comme le changement est unique, il demande une confirmation.
// La valeur n'est jamais écrite via onSaveProfile/updateMyProfile : onSaveProfile ne met à jour
// que l'état local une fois le serveur d'accord.
export function UsernameEditScreen({ profile, onSaveProfile, onBack }) {
  const current = profile.username || "";
  const alreadyChanged = !!profile.usernameChangedAt;
  const [value, setValue] = useState("");
  // idle | checking | ok | refused | unavailable
  const [status, setStatus] = useState({ state: "idle", message: "" });
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justChanged, setJustChanged] = useState(false);
  const [focused, setFocused] = useState(false);
  const requestId = useRef(0);
  const typed = value.trim();

  // « Ton lien » : copier le lien bibamus.app/@nom. idle | copied | failed (la confirmation disparaît seule).
  const [copyState, setCopyState] = useState("idle");
  const copyTimer = useRef(null);
  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const myLink = usernameLinkUrl(current);
  const handleCopyLink = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(myLink);
      ok = true;
    } catch (e) {
      ok = false;
    }
    setCopyState(ok ? "copied" : "failed");
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState("idle"), 2500);
  };

  // Vérification en direct, un peu différée pour ne pas interroger le serveur à chaque touche ;
  // une réponse arrivée après une nouvelle frappe est ignorée.
  useEffect(() => {
    requestId.current += 1;
    const mine = requestId.current;
    if (!typed) {
      setStatus({ state: "idle", message: "" });
      return undefined;
    }
    setStatus({ state: "checking", message: "" });
    const timer = setTimeout(async () => {
      const result = await checkMyUsername(typed);
      if (mine !== requestId.current) return;
      setStatus(result.ok ? { state: "ok", message: "" } : { state: result.unavailable ? "unavailable" : "refused", message: result.reason });
    }, 400);
    return () => clearTimeout(timer);
  }, [typed]);

  const handleConfirm = async () => {
    setSaving(true);
    const result = await setMyUsername(typed);
    setSaving(false);
    if (result.error) {
      // Retour au formulaire avec la phrase du serveur ; il faut modifier le nom pour relancer la vérification.
      setStatus({ state: "refused", message: result.error });
      setConfirming(false);
      return;
    }
    onSaveProfile({ username: result.username, usernameChangedAt: new Date().toISOString() });
    setConfirming(false);
    setJustChanged(true);
    setValue("");
  };

  const secondaryButtonStyle = {
    background: "none",
    color: COLORS.ink,
    border: `2px solid ${COLORS.paperAlt}`,
    borderRadius: "10px",
    padding: "12px 20px",
    fontWeight: 700,
    fontSize: "15px",
    fontFamily: "'Work Sans', sans-serif",
    cursor: "pointer",
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="at" size={22} color={COLORS.amber} />}>Nom d'utilisateur</PageTitleWithBar>

      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px" }}>
        <div style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px" }}>Ton nom d'utilisateur</div>
        <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "24px", lineHeight: 1.2, color: COLORS.amber, overflowWrap: "anywhere" }}>{current ? `@${current}` : "—"}</div>
      </div>

      {current && (
        <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px", marginTop: "12px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px" }}>Ton lien</div>
          <div style={{ fontWeight: 700, fontSize: "15px", lineHeight: 1.3, color: COLORS.ink, overflowWrap: "anywhere" }}>{myLink.replace(/^https?:\/\//, "")}</div>
          <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
            <button type="button" onClick={handleCopyLink} style={{ ...secondaryButtonStyle, flex: 1, minWidth: 0, padding: "12px 10px" }}>
              Copier le lien
            </button>
            {canShareEntity() && (
              <PrimaryButton
                onClick={() => shareEntity({ title: "Mon profil Bibamus", text: "Ajoute-moi sur Bibamus !", url: myLink })}
                style={{ flex: 1, minWidth: 0, padding: "12px 10px", fontSize: "15px" }}
              >
                Partager
              </PrimaryButton>
            )}
          </div>
          <div aria-live="polite" style={{ minHeight: "20px", marginTop: "8px", fontSize: "13px", fontWeight: 600 }}>
            {copyState === "copied" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: COLORS.amber }}>
                <NavIcon name="check" size={14} color={COLORS.amber} />
                Lien copié
              </span>
            )}
            {copyState === "failed" && <span style={{ color: COLORS.wine }}>La copie a échoué sur cet appareil.</span>}
          </div>
        </div>
      )}

      {justChanged ? (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", margin: "12px 2px 0" }}>
          <span style={{ flexShrink: 0, marginTop: "2px" }}>
            <NavIcon name="check" size={14} color={COLORS.amber} />
          </span>
          <p style={{ fontSize: "13px", color: COLORS.ink, fontWeight: 600, margin: 0 }}>
            Ton nom d'utilisateur est maintenant <span style={{ color: COLORS.amber }}>@{current}</span>.
            <br />
            Il ne pourra plus être modifié.
          </p>
        </div>
      ) : alreadyChanged ? (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", margin: "12px 2px 0" }}>
          <span style={{ flexShrink: 0, marginTop: "1px" }}>
            <NavIcon name="lock" size={15} color={COLORS.inkSoft} />
          </span>
          <p style={{ fontSize: "13px", color: COLORS.inkSoft, margin: 0 }}>Ton nom d'utilisateur a été changé le {formatDDMMYYYY(profile.usernameChangedAt)}. Il ne peut plus être modifié.</p>
        </div>
      ) : (
        <p style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "12px 2px 0" }}>
          Tu peux modifier ton nom d'utilisateur <strong style={{ color: COLORS.ink }}>une seule fois</strong>.
        </p>
      )}

      {!alreadyChanged && current && !confirming && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (status.state === "ok") setConfirming(true);
          }}
          style={{ marginTop: "22px" }}
        >
          <label htmlFor="new-username" style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>
            Nouveau nom d'utilisateur
          </label>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              width: "100%",
              boxSizing: "border-box",
              borderRadius: "12px",
              border: `2px solid ${focused ? COLORS.amber : COLORS.paperAlt}`,
              background: COLORS.surface,
            }}
          >
            <span style={{ paddingLeft: "14px", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber }}>@</span>
            <input
              id="new-username"
              type="text"
              value={value}
              // On retire le « @ » du début si la personne le tape : il est déjà affiché.
              onChange={(e) => setValue(e.target.value.replace(/^@+/, ""))}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="ton.nom"
              // Garde-fou seulement : les vraies limites (6 à 30 caractères) sont dites par le serveur.
              maxLength={60}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              style={{ flex: 1, minWidth: 0, boxSizing: "border-box", padding: "14px 14px 14px 4px", border: "none", outline: "none", background: "transparent", color: COLORS.ink, fontSize: "16px" }}
            />
          </div>

          <div aria-live="polite" style={{ minHeight: "20px", marginTop: "8px", fontSize: "13px", fontWeight: 600 }}>
            {status.state === "checking" && <span style={{ color: COLORS.inkSoft }}>Vérification…</span>}
            {status.state === "ok" && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: COLORS.amber }}>
                <NavIcon name="check" size={14} color={COLORS.amber} />
                Disponible
              </span>
            )}
            {(status.state === "refused" || status.state === "unavailable") && <span style={{ color: COLORS.wine }}>{status.message}</span>}
          </div>

          <p style={{ fontSize: "12.5px", color: COLORS.inkSoft, margin: "8px 2px 0" }}>
            De 6 à 30 caractères : lettres, chiffres, point (.), tiret bas (_) et tiret (-), en commençant et en finissant par une lettre ou un chiffre.
          </p>

          <PrimaryButton disabled={status.state !== "ok"} style={{ width: "100%", marginTop: "20px" }}>
            Changer mon nom d'utilisateur
          </PrimaryButton>
        </form>
      )}

      {confirming && (
        <div style={{ marginTop: "22px", background: COLORS.surface, border: `2px solid ${COLORS.amber}`, borderRadius: "12px", padding: "16px" }}>
          <div style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px" }}>Tu vas devenir</div>
          <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "24px", lineHeight: 1.2, color: COLORS.amber, overflowWrap: "anywhere", marginBottom: "12px" }}>@{typed}</div>
          <p style={{ fontSize: "13.5px", color: COLORS.ink, margin: "0 0 4px 0", fontWeight: 700 }}>Ce changement est unique.</p>
          <p style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "0 0 16px 0" }}>Une fois validé, tu ne pourras plus modifier ton nom d'utilisateur.</p>
          <PrimaryButton onClick={handleConfirm} disabled={saving} style={{ width: "100%" }}>
            {saving ? "Enregistrement..." : "Confirmer"}
          </PrimaryButton>
          <button type="button" onClick={() => setConfirming(false)} disabled={saving} style={{ ...secondaryButtonStyle, width: "100%", marginTop: "10px", opacity: saving ? 0.55 : 1, cursor: saving ? "not-allowed" : "pointer" }}>
            Modifier
          </button>
        </div>
      )}

      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Téléphone — indicatif choisi librement dans une liste (jamais pré-sélectionné ni forcé à
// partir du pays de résidence : on peut très bien vivre en Belgique avec un numéro
// luxembourgeois).
export function PhoneEditScreen({ profile, onSaveProfile, onBack }) {
  const initial = splitPhone(profile.phone);
  const [prefix, setPrefix] = useState(initial.prefix);
  const [number, setNumber] = useState(initial.number);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const combined = number.trim() ? `${prefix} ${number.trim()}`.trim() : "";
    await onSaveProfile({ phone: combined });
    setSaving(false);
    onBack();
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="phone" size={22} color={COLORS.amber} />}>Téléphone</PageTitleWithBar>

      <div style={{ display: "flex", gap: "8px" }}>
        <select
          value={prefix}
          onChange={(e) => setPrefix(e.target.value)}
          style={{ width: "128px", flexShrink: 0, boxSizing: "border-box", padding: "14px 8px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px" }}
        >
          <option value="">—</option>
          {PHONE_PREFIXES.map((p) => (
            <option key={p.value + p.label} value={p.value}>
              {COUNTRY_FLAGS[p.country] || ""} {p.value}
            </option>
          ))}
        </select>
        <input
          type="tel"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="Numéro"
          style={{ flex: 1, minWidth: 0, boxSizing: "border-box", padding: "14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "16px" }}
        />
      </div>

      <PrimaryButton onClick={handleSave} disabled={saving} style={{ width: "100%", marginTop: "20px" }}>
        {saving ? "Enregistrement..." : "Enregistrer"}
      </PrimaryButton>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Éditeur combiné pays + commune — le pays doit être choisi avant de pouvoir renseigner la
// commune, pour permettre le pré-remplissage (CityAutocomplete).
export function LocationEditScreen({ profile, onSaveProfile, onBack }) {
  const [country, setCountry] = useState(profile.country || "");
  const [city, setCity] = useState(profile.city || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSaveProfile({ country, city });
    setSaving(false);
    onBack();
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="map-pin" size={22} color={COLORS.amber} />}>Pays & Commune</PageTitleWithBar>

      <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Pays</label>
      <select
        value={country}
        onChange={(e) => {
          setCountry(e.target.value);
          setCity("");
        }}
        style={{ width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "15px", marginBottom: "18px" }}
      >
        <option value="">Sélectionner...</option>
        {COUNTRIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <label style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Commune de résidence</label>
      <CityAutocomplete
        value={city}
        onChange={setCity}
        country={country}
        placeholder={country ? "Rechercher une commune..." : "Choisis d'abord un pays"}
        style={{ width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "16px" }}
      />
      {!country && <p style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "6px" }}>Le pays doit être renseigné avant la commune.</p>}

      <PrimaryButton onClick={handleSave} disabled={saving} style={{ width: "100%", marginTop: "20px" }}>
        {saving ? "Enregistrement..." : "Enregistrer"}
      </PrimaryButton>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Éditeur de la photo de profil — même logique (recadrage puis envoi) que dans le grand
// formulaire d'origine.
export function PhotoEditScreen({ profile, onUploadPhoto, onSaveProfile, onBack }) {
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState(null);
  const [croppingFile, setCroppingFile] = useState(null);
  const fileInputRef = useRef(null);
  // Supprimer la photo : retour à l'icône par défaut. On demande confirmation avant d'agir.
  const handleRemovePhoto = async () => {
    if (!(await askConfirm({ title: "Supprimer ta photo de profil ?", message: "L'icône par défaut sera utilisée à la place.", confirmLabel: "Supprimer", danger: true }))) return;
    setPhotoError(null);
    setAvatarUrl(null);
    onSaveProfile({ avatarUrl: null });
  };
  const [hasActiveStory, setHasActiveStory] = useState(false);
  useEffect(() => {
    loadMyStories().then((list) => setHasActiveStory(list.some((s) => new Date(s.expiresAt) > new Date())));
  }, []);

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="camera" size={22} color={COLORS.amber} />}>Photo de profil</PageTitleWithBar>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingPhoto}
          style={{
            width: "140px",
            height: "140px",
            borderRadius: "50%",
            border: `2px solid ${hasActiveStory ? "#FF2C8F" : "transparent"}`,
            background: COLORS.paperAlt,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: uploadingPhoto ? "default" : "pointer",
            padding: 0,
            overflow: "hidden",
            position: "relative",
          }}
        >
          {avatarUrl ? <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <NavIcon name="user" size={56} color={COLORS.amber} />}
          {uploadingPhoto && <div style={{ position: "absolute", inset: 0, background: "rgba(13,27,42,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: 700, color: "#fff" }}>...</div>}
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingPhoto}
          style={{ background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "8px 14px", fontWeight: 600, fontSize: "13px", color: COLORS.ink, cursor: "pointer" }}
        >
          {avatarUrl ? "Changer la photo" : "Ajouter une photo"}
        </button>
        {avatarUrl && (
          <button
            onClick={handleRemovePhoto}
            disabled={uploadingPhoto}
            style={{ background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "8px 14px", fontWeight: 600, fontSize: "13px", color: COLORS.pinkFluo, cursor: "pointer" }}
          >
            Supprimer la photo
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files[0];
            if (!file) return;
            e.target.value = "";
            setPhotoError(null);
            setCroppingFile(file);
          }}
        />
        {photoError && <p style={{ whiteSpace: "pre-line", fontSize: "12.5px", color: COLORS.wine }}>{photoError}</p>}
      </div>

      {croppingFile && (
        <PhotoCropModal
          file={croppingFile}
          onCancel={() => setCroppingFile(null)}
          onConfirm={async (blob) => {
            setCroppingFile(null);
            setUploadingPhoto(true);
            const result = await onUploadPhoto(blob);
            setUploadingPhoto(false);
            if (result.error) {
              // Plafond de photos atteint : notification rose fluo ; toute autre erreur reste sous la photo.
              if (result.limit) notify(result.error);
              else setPhotoError(result.error);
              return;
            }
            setAvatarUrl(result.url);
            onSaveProfile({ avatarUrl: result.url });
          }}
        />
      )}

      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Écran générique "Bientôt disponible" pour les sous-pages de Paramètres — respecte
// systématiquement la même règle de titre (icône si fournie, sinon barre verte) que le reste
// des Paramètres, pour ne plus jamais avoir à corriger un titre non conforme.
export function SettingsComingSoonScreen({ title, icon, onBack }) {
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={icon}>{title}</PageTitleWithBar>
      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "20px", textAlign: "center" }}>
        <p style={{ fontSize: "13.5px", color: COLORS.inkSoft, margin: 0 }}>Cette section arrive bientôt.</p>
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

function ShareToggle({ checked, onChange }) {
  const isOn = checked !== false;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
      <button
        onClick={() => onChange(!isOn)}
        style={{
          width: "42px",
          height: "24px",
          borderRadius: "999px",
          border: "none",
          background: isOn ? COLORS.amber : COLORS.paperAlt,
          position: "relative",
          cursor: "pointer",
          padding: 0,
          flexShrink: 0,
        }}
      >
        <span style={{ position: "absolute", top: "3px", left: isOn ? "21px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
      </button>
      <span style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>Visible</span>
    </div>
  );
}

function VisibilityRow({ icon, title, children }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "14px", borderBottom: `1px solid ${COLORS.paperAlt}` }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "28px", flexShrink: 0, marginTop: "2px" }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "6px" }}>{title}</div>
        {children}
      </div>
    </div>
  );
}

// Profil public — regroupe tous les réglages de visibilité (auparavant dispersés sur chaque
// page individuelle de Compte) en un seul endroit.
export function PublicProfileScreen({ profile, onSaveProfile, onBack }) {
  const [p, setP] = useState(profile);
  const update = (patch) => {
    setP((prev) => ({ ...prev, ...patch }));
    onSaveProfile(patch);
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="eye" size={22} color={COLORS.amber} />}>Profil public</PageTitleWithBar>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, marginBottom: "18px" }}>Choisis ce que les autres utilisateurs peuvent voir sur ton profil.</p>

      <div style={{ margin: "0 -20px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        <VisibilityRow icon={<NavIcon name="tag" size={17} color={COLORS.amber} />} title="Surnom">
          <ShareToggle checked={p.shareSurnom} onChange={(v) => update({ shareSurnom: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<NavIcon name="align-left" size={17} color={COLORS.amber} />} title="Bio">
          <ShareToggle checked={p.shareBio} onChange={(v) => update({ shareBio: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<NavIcon name="calendar" size={17} color={COLORS.amber} />} title="Date de naissance">
          <ShareToggle checked={p.shareBirthDate} onChange={(v) => update({ shareBirthDate: v })} />
          {p.shareBirthDate !== false && (
            <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
              {[
                { key: "full", label: "Date complète" },
                { key: "dayMonth", label: "Jour et mois seulement" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => update({ birthDateSharePrecision: opt.key })}
                  style={{
                    background: (p.birthDateSharePrecision || "full") === opt.key ? COLORS.amber : "none",
                    color: (p.birthDateSharePrecision || "full") === opt.key ? "#08131F" : COLORS.ink,
                    border: `2px solid ${(p.birthDateSharePrecision || "full") === opt.key ? COLORS.amber : COLORS.paperAlt}`,
                    borderRadius: "999px",
                    padding: "6px 12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {p.shareBirthDate !== false && (p.birthDateSharePrecision || "full") === "full" && (
            <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "10px" }}>
              <button
                onClick={() => update({ shareAge: p.shareAge === false })}
                style={{
                  width: "42px",
                  height: "24px",
                  borderRadius: "999px",
                  border: "none",
                  background: p.shareAge !== false ? COLORS.amber : COLORS.paperAlt,
                  position: "relative",
                  cursor: "pointer",
                  padding: 0,
                  flexShrink: 0,
                }}
              >
                <span style={{ position: "absolute", top: "3px", left: p.shareAge !== false ? "21px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
              </button>
              <span style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>Afficher mon âge calculé</span>
            </div>
          )}
        </VisibilityRow>
        <VisibilityRow icon={<NavIcon name="map-pin" size={17} color={COLORS.amber} />} title="Pays">
          <ShareToggle checked={p.shareCountry} onChange={(v) => update({ shareCountry: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<NavIcon name="map-pin" size={17} color={COLORS.amber} />} title="Commune de résidence">
          <ShareToggle checked={p.shareCity} onChange={(v) => update({ shareCity: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<WhatsappIcon size={20} />} title="WhatsApp">
          <ShareToggle checked={p.shareWhatsapp} onChange={(v) => update({ shareWhatsapp: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<FacebookIcon size={20} />} title="Facebook">
          <ShareToggle checked={p.shareFacebook} onChange={(v) => update({ shareFacebook: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<InstagramIcon size={20} />} title="Instagram">
          <ShareToggle checked={p.shareInstagram} onChange={(v) => update({ shareInstagram: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<TiktokIcon size={20} />} title="TikTok">
          <ShareToggle checked={p.shareTiktok} onChange={(v) => update({ shareTiktok: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<SnapchatIcon size={20} />} title="Snapchat">
          <ShareToggle checked={p.shareSnapchat} onChange={(v) => update({ shareSnapchat: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<XIcon size={20} />} title="X">
          <ShareToggle checked={p.shareX} onChange={(v) => update({ shareX: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<ThreadsIcon size={20} />} title="Threads">
          <ShareToggle checked={p.shareThreads} onChange={(v) => update({ shareThreads: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<LinkedinIcon size={20} />} title="LinkedIn">
          <ShareToggle checked={p.shareLinkedin} onChange={(v) => update({ shareLinkedin: v })} />
        </VisibilityRow>
        <VisibilityRow icon={<PinterestIcon size={20} />} title="Pinterest">
          <ShareToggle checked={p.sharePinterest} onChange={(v) => update({ sharePinterest: v })} />
        </VisibilityRow>
        <div style={{ borderBottom: "none" }}>
          <VisibilityRow icon={<TwitchIcon size={20} />} title="Twitch">
            <ShareToggle checked={p.shareTwitch} onChange={(v) => update({ shareTwitch: v })} />
          </VisibilityRow>
        </div>
      </div>

      <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "13px", margin: "22px 0 8px 2px" }}>Affichage dans les salons (BibaRoom)</h2>
      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "14px 16px" }}>
        <p style={{ fontSize: "12px", color: COLORS.inkSoft, margin: "0 0 12px 0" }}>
          En cas de doublon avec un autre participant du même salon, l'initiale de ton nom de famille s'ajoute automatiquement.
        </p>
        <div style={{ display: "flex", gap: "8px" }}>
          {[
            { key: "firstName", label: "Prénom" },
            { key: "nickname", label: "Surnom" },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => update({ salonDisplayMode: opt.key })}
              style={{
                flex: 1,
                background: (p.salonDisplayMode || "firstName") === opt.key ? COLORS.amber : "none",
                color: (p.salonDisplayMode || "firstName") === opt.key ? "#08131F" : COLORS.ink,
                border: `2px solid ${(p.salonDisplayMode || "firstName") === opt.key ? COLORS.amber : COLORS.paperAlt}`,
                borderRadius: "999px",
                padding: "9px 12px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Désactivation temporaire — fonctionnalité pas encore construite (seule la suppression
// définitive existe aujourd'hui). Écran honnête plutôt qu'un bouton qui ne ferait rien.
export function DeactivateAccountScreen({ onBack }) {
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <PageTitleWithBar icon={<NavIcon name="pause" size={22} color={COLORS.amber} />}>Désactiver mon compte</PageTitleWithBar>
      <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "20px", textAlign: "center" }}>
        <p style={{ fontSize: "13.5px", color: COLORS.inkSoft, margin: 0 }}>
          Cette fonctionnalité n'existe pas encore. Seule la suppression définitive du compte est disponible pour l'instant.
        </p>
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
