// ============================================================
// Créer un BibaClub — nom, photo, description, catégorie,
// visibilité (Privé / Public) et validation des nouveaux membres.
// ============================================================
import React, { useState, useRef } from "react";
import { COLORS } from "../constants.js";
import { SectionTitle } from "./FeatureTitle.jsx";
import { notify } from "./MessageToast.jsx";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { uploadClubPhoto, createClub } from "../data/sharedDirectories.js";
import { PhotoCropModal } from "./PhotoCropModal.jsx";

const CATEGORIES = ["Sport", "Amis", "Travail", "Famille", "Étudiants", "Autre"];

// Pas d'exemple grisé dans les champs : le nombre de caractères et le maximum, à droite du libellé (Mehdi, 2026-12-31). Mêmes limites que le nom d'un compte (40) et un texte de BibaPulse (280).
const NAME_MAX = 40;
const DESCRIPTION_MAX = 280;
function FieldLabel({ id, count, max, children }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px", fontSize: "12px", color: COLORS.inkSoft }}>
      <label htmlFor={id} style={{ fontWeight: 600 }}>{children}</label>
      <span data-field-count={id}>{count}/{max}</span>
    </div>
  );
}

export function CreateClubScreen({ myUserId, onBack, onCreated }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(null);
  const [visibility, setVisibility] = useState("private");
  // Validation des arrivées par un administrateur ou un modérateur (désactivée par défaut).
  const [validateArrivals, setValidateArrivals] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [croppingFile, setCroppingFile] = useState(null);
  const fileInputRef = useRef(null);

  // Choisir une photo ouvre d'abord le recadrage (comme pour la photo de profil) ; l'envoi se fait ensuite avec
  // l'image carrée obtenue (déjà réduite en JPEG, assez légère pour la vérification de contenu).
  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Ce fichier n'est pas une image.");
      return;
    }
    setError(null);
    setCroppingFile(file);
  };

  const handleCroppedPhoto = async (blob) => {
    setCroppingFile(null);
    setUploadingPhoto(true);
    const result = await uploadClubPhoto(myUserId, blob);
    setUploadingPhoto(false);
    if (result.error) {
      // Plafond de photos atteint : notification rose fluo ; toute autre erreur reste dans le texte du formulaire.
      if (result.limit) notify(result.error);
      else setError(result.error);
      return;
    }
    setPhotoUrl(result.url);
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    const result = await createClub({ name: name.trim(), description: description.trim(), photoUrl, category, visibility, joinMode: validateArrivals ? "request" : "open" }, myUserId);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onCreated(result.clubId);
  };

  const optionButton = (active) => ({
    flex: 1,
    padding: "10px",
    borderRadius: "10px",
    border: `2px solid ${active ? COLORS.amber : COLORS.paperAlt}`,
    background: active ? COLORS.amber : "none",
    color: active ? COLORS.paper : COLORS.ink,
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  });

  const visibilityCard = (active) => ({
    width: "100%",
    textAlign: "left",
    padding: "12px 14px",
    borderRadius: "12px",
    border: `2px solid ${active ? COLORS.amber : COLORS.paperAlt}`,
    background: active ? COLORS.amber : "none",
    color: active ? COLORS.paper : COLORS.ink,
    cursor: "pointer",
  });

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <SectionTitle icon="network" iconSize={30}>
        Créer un Biba<span style={{ color: COLORS.amber }}>Club</span>
      </SectionTitle>

      <div style={{ display: "flex", justifyContent: "center", marginBottom: "20px" }}>
        <button onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto} style={{ background: "none", border: "none", cursor: "pointer", position: "relative" }}>
          <EntityAvatar photoUrl={photoUrl} size={84} fallbackIcon="network" />
          <span
            style={{
              position: "absolute",
              bottom: 0,
              right: 0,
              width: "28px",
              height: "28px",
              borderRadius: "50%",
              background: COLORS.amber,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `2px solid ${COLORS.paper}`,
            }}
          >
            <NavIcon name="camera" size={13} color={COLORS.paper} />
          </span>
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoChange} style={{ display: "none" }} />
      </div>

      <FieldLabel id="club-name" count={name.length} max={NAME_MAX}>Nom du club</FieldLabel>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        id="club-name"
        maxLength={NAME_MAX}
        style={{ width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px", marginBottom: "16px" }}
      />

      <FieldLabel id="club-description" count={description.length} max={DESCRIPTION_MAX}>Description (optionnelle)</FieldLabel>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
        id="club-description"
        maxLength={DESCRIPTION_MAX}
        style={{ width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px", marginBottom: "16px", resize: "vertical", fontFamily: "inherit" }}
      />

      <label style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Catégorie</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "18px" }}>
        {CATEGORIES.map((cat) => (
          <button key={cat} onClick={() => setCategory(cat)} style={{ ...optionButton(category === cat), flex: "none", padding: "8px 14px" }}>
            {cat}
          </button>
        ))}
      </div>

      <label style={{ fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "6px", display: "block" }}>Qui peut trouver le club ?</label>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "18px" }}>
        {[
          { value: "private", title: "Privé", text: "Invisible : le club n'apparaît nulle part. On n'y entre que sur invitation d'un membre." },
          { value: "public", title: "Public", text: "Visible dans la recherche. Chacun peut le rejoindre, ou y être invité par un membre." },
        ].map((o) => (
          <button key={o.value} onClick={() => setVisibility(o.value)} aria-pressed={visibility === o.value} style={{ ...visibilityCard(visibility === o.value) }}>
            <div style={{ fontSize: "14px", fontWeight: 700 }}>{o.title}</div>
            <div style={{ fontSize: "11.5px", marginTop: "2px", opacity: 0.9 }}>{o.text}</div>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: "13.5px", fontWeight: 700 }}>Valider les nouveaux membres</div>
          <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "2px" }}>
            {visibility === "private"
              ? "Un administrateur ou un modérateur approuve chaque personne invitée par un simple membre."
              : "Un administrateur ou un modérateur approuve chaque demande d'adhésion, et chaque personne invitée par un simple membre."}
          </div>
        </div>
        <button
          role="switch"
          aria-checked={validateArrivals}
          aria-label="Valider les nouveaux membres"
          onClick={() => setValidateArrivals(!validateArrivals)}
          style={{
            width: "48px",
            height: "28px",
            borderRadius: "14px",
            border: "none",
            background: validateArrivals ? COLORS.amber : COLORS.paperAlt,
            position: "relative",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <span style={{ position: "absolute", top: "3px", left: validateArrivals ? "23px" : "3px", width: "22px", height: "22px", borderRadius: "50%", background: COLORS.paper, transition: "left 0.15s" }} />
        </button>
      </div>
      <p style={{ fontSize: "11.5px", color: COLORS.inkSoft, margin: "0 0 20px" }}>
        {validateArrivals
          ? "Les arrivées attendent un accord. Les personnes invitées par un administrateur ou un modérateur entrent directement."
          : "Les arrivées sont directes."}
      </p>

      {error && <p style={{ whiteSpace: "pre-line", fontSize: "12.5px", color: "#FF3B3B", marginBottom: "12px" }}>{error}</p>}

      <PrimaryButton onClick={handleCreate} disabled={!name.trim() || saving} style={{ width: "100%", marginTop: "auto" }}>
        {saving ? "Création..." : "Créer le club"}
      </PrimaryButton>
      <PageFooterNav onBack={onBack} />
      {croppingFile && <PhotoCropModal file={croppingFile} onCancel={() => setCroppingFile(null)} onConfirm={handleCroppedPhoto} />}
    </div>
  );
}
