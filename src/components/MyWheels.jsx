// ============================================================
// The Fortune Wheel : « Mes roulettes », les roulettes personnelles (chacun crée les siennes : le prénom des invités d'une soirée, des gages, ...). Décidé par Mehdi le 2026-01-01.
// Privées (table `user_play_wheels`, SQL 8 : seul leur auteur les voit), 10 au plus par compte, un titre et de 2 à 24 tranches. Onglet « Mes roulettes » : le premier, celui qui est ouvert en arrivant
// (vide, il invite à « Crée une roulette personnalisée » : ce n'est pas forcément la première, Mehdi 2027-01-01 23:31).
//   MyWheelCards   : la liste (un toucher sur le titre lance la roulette, le crayon la modifie, la croix la supprime après confirmation) et le rond vert « + » ; à 10, plus de « + » mais un message.
//                    On les trie à la main (Mehdi, 2027-01-01, 21:53 : « L'utilisateur doit pouvoir les trier manuellement en appuyant dessus ») : appui long sur une roulette, puis glisser (même geste que BibaRound et BibaMusic ;
//                    SQL 9 garde l'ordre). Une barre verte devant chaque titre (Mehdi, 2027-01-01, 22:09), comme devant les lignes de The Checkers Game. Les deux petites icônes gardent leur rôle ; le toucher bref sur le titre lance toujours la roulette, mais pas celui qui termine un glissement.
//   MyWheelEditor  : le titre, l'aperçu de la roue, le curseur « Taille du texte » (50 à 100 %, SQL 10), une case par tranche (« × » pour en retirer, « + » pour en ajouter ; Entrée dans la dernière case en ajoute une), puis le rond vert « ✓ » pour enregistrer.
// Sobre : petites icônes, pas de texte explicatif, pas d'exemple grisé dans les champs.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { TitlePlusButton } from "./FeatureTitle.jsx";
import { SectionTitle } from "./ui.jsx";
import { useLongPressReorder } from "../hooks/useLongPressReorder.js";
import { TEXT_SCALE_MIN, TEXT_SCALE_MAX } from "../fortuneWheel.js";
import { MY_WHEELS_LIMIT, MY_WHEEL_TITLE_MAX, MY_WHEEL_SLICE_MAX, MY_WHEEL_SLICES_MIN, MY_WHEEL_SLICES_MAX, myWheelDraft, createMyPlayWheel, updateMyPlayWheel } from "../data/playWheels.js";

const NAVY = "#0D1B2A";
const ICON_BUTTON = { background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex", alignItems: "center", flexShrink: 0 };
const fieldStyle = {
  boxSizing: "border-box",
  padding: "10px 12px",
  borderRadius: "12px",
  border: `2px solid ${COLORS.paperAlt}`,
  background: COLORS.surface,
  color: COLORS.ink,
  fontSize: "16px",
  fontFamily: "inherit",
  maxWidth: "100%",
};

// Le message quand on est à la limite : une phrase par ligne.
export function LimitMessage() {
  return (
    <p data-my-wheels-limit style={{ fontSize: "13px", color: COLORS.inkSoft, lineHeight: 1.5, margin: "14px 0 0", textAlign: "center" }}>
      Tu as déjà {MY_WHEELS_LIMIT} roulettes.
      <br />
      Supprime ou modifie une roulette existante.
    </p>
  );
}

// La liste de mes roulettes. `wheels` : [{ id, title, slices, textScale }]. `onPlay(wheel)`, `onEdit(wheel)`, `onDelete(wheel)` (la confirmation est demandée ici), `onCreate()`.
// Trier : `onMove(idTenue, idVisée)` change l'ordre affiché tout de suite, `onOrderDone(ids)` est appelé quand le doigt se lève si l'ordre a changé (c'est là qu'on l'enregistre).
export function MyWheelCards({ wheels, onPlay, onEdit, onDelete, onCreate, onMove, onOrderDone }) {
  const full = wheels.length >= MY_WHEELS_LIMIT;
  const listRef = useRef(null);
  const wheelsRef = useRef(wheels);
  wheelsRef.current = wheels;
  const { draggingKey, onRowPointerDown } = useLongPressReorder({
    listRef,
    rowAttr: "data-my-wheel-card",
    ignoreSelector: "[data-my-wheel-edit], [data-my-wheel-delete]", // le titre (un bouton) reste tenable : c'est lui qui prend presque toute la carte
    onMove: (fromId, toId) => onMove && onMove(fromId, toId),
  });
  // Pendant qu'une roulette est tenue : le toucher qui termine le glissement ne doit pas lancer la roulette (on avale le clic, encore 0,4 s après) ; au lâcher, l'ordre est enregistré s'il a changé.
  useEffect(() => {
    if (draggingKey == null) return undefined;
    const startIds = wheelsRef.current.map((w) => w.id);
    const swallow = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("click", swallow, true);
    return () => {
      setTimeout(() => window.removeEventListener("click", swallow, true), 400);
      const ids = wheelsRef.current.map((w) => w.id);
      if (ids.length > 1 && ids.join() !== startIds.join() && onOrderDone) onOrderDone(ids);
    };
  }, [draggingKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const remove = async (w) => {
    const yes = await askConfirm({ title: "Supprimer cette roulette ?", message: `« ${w.title} » sera supprimée.`, confirmLabel: "Supprimer", danger: true });
    if (yes) onDelete(w);
  };
  return (
    <div data-my-wheels>
      {wheels.length === 0 && (
        <p data-my-wheels-empty style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", margin: "22px 0 16px" }}>
          Crée une roulette personnalisée
        </p>
      )}
      <div ref={listRef}>
        {wheels.map((w) => (
          <div
            key={w.id}
            data-my-wheel-card={w.id}
            data-dragging={draggingKey === w.id ? "true" : undefined}
            onPointerDown={onRowPointerDown(w.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "2px",
              background: COLORS.surface,
              border: `2px solid ${COLORS.paperAlt}`,
              borderRadius: "12px",
              padding: "0 8px 0 0",
              marginBottom: "12px",
              // Pas de sélection de texte ni de menu du système pendant l'appui long ; la roulette tenue ressort (cadre vert fluo, ombre, un peu plus grande), comme dans BibaRound.
              userSelect: "none",
              WebkitUserSelect: "none",
              WebkitTouchCallout: "none",
              transition: "transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease",
              ...(draggingKey === w.id ? { border: `2px solid ${COLORS.amber}`, boxShadow: "0 8px 18px rgba(0,0,0,0.5)", transform: "scale(1.02)", position: "relative", zIndex: 1, cursor: "grabbing" } : {}),
            }}
          >
            <button
              type="button"
              data-wheel-card={w.id}
              onClick={() => onPlay(w)}
              style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "12px", background: "none", border: "none", padding: "16px", cursor: "pointer", textAlign: "left", fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}
            >
              <span aria-hidden="true" data-wheel-bar style={{ width: "4px", height: "18px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{w.title}</span>
            </button>
            <button type="button" data-my-wheel-edit={w.id} title="Modifier la roulette" aria-label="Modifier la roulette" onClick={() => onEdit(w)} style={ICON_BUTTON}>
              <NavIcon name="pencil" size={20} color={COLORS.inkSoft} />
            </button>
            <button type="button" data-my-wheel-delete={w.id} title="Supprimer la roulette" aria-label="Supprimer la roulette" onClick={() => remove(w)} style={ICON_BUTTON}>
              <NavIcon name="x" size={20} color={COLORS.inkSoft} />
            </button>
          </div>
        ))}
      </div>
      {full ? (
        <LimitMessage />
      ) : (
        <div style={{ display: "flex", justifyContent: "center", marginTop: wheels.length === 0 ? 0 : "18px" }}>
          <TitlePlusButton onClick={onCreate} label="Créer une roulette" data-my-wheel-create="1" />
        </div>
      )}
    </div>
  );
}

// Le curseur « Taille du texte » de l'éditeur (demandé par Mehdi le 2027-01-01, 23:31 : « il faudrait absolument un réglage de la taille du texte côté app ») : de 50 à 100 %, par pas de 5,
// comme dans la Gestion ; 100 % = la taille calculée par le dessin. Même dessin que le curseur du rayon de BibaCal (trait vert fluo jusqu'à la valeur, rond vert fluo). La roue d'aperçu change en direct ;
// la taille s'enregistre avec le reste (le rond vert « ✓ »).
// Pas de pourcentage écrit à côté (retouche de Mehdi, 23:59 : « On voit et on se fie visuellement sur la taille du texte affiché dans la roulette ») : la barre prend toute la largeur. `aria-valuetext` garde la valeur pour les lecteurs d'écran.
const TEXT_SCALE_STEP = 5;
function TextScaleRange({ value, onChange }) {
  const percent = ((value - TEXT_SCALE_MIN) / (TEXT_SCALE_MAX - TEXT_SCALE_MIN)) * 100;
  return (
    <div style={{ display: "flex", alignItems: "center", marginBottom: "22px" }}>
      <input
        type="range"
        className="my-wheel-scale"
        data-my-wheel-scale
        aria-label="Taille du texte"
        aria-valuetext={`${value} %`}
        min={TEXT_SCALE_MIN}
        max={TEXT_SCALE_MAX}
        step={TEXT_SCALE_STEP}
        value={value}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10);
          if (!isNaN(v)) onChange(v);
        }}
        style={{ flex: 1, minWidth: 0, height: "8px", borderRadius: "999px", appearance: "none", WebkitAppearance: "none", background: `linear-gradient(to right, ${COLORS.amber} ${percent}%, ${COLORS.paperAlt} ${percent}%)`, outline: "none", cursor: "pointer", margin: "6px 0" }}
      />
      <style>{`
        input.my-wheel-scale::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; border-radius: 50%; background: ${COLORS.amber}; border: 3px solid ${COLORS.paper}; box-shadow: 0 0 0 2px ${COLORS.amber}; cursor: pointer; }
        input.my-wheel-scale::-moz-range-thumb { width: 24px; height: 24px; border-radius: 50%; background: ${COLORS.amber}; border: 3px solid ${COLORS.paper}; box-shadow: 0 0 0 2px ${COLORS.amber}; cursor: pointer; }
      `}</style>
    </div>
  );
}

// L'éditeur d'une roulette personnelle. `wheel` : la roulette à modifier, ou null (une neuve : deux cases vides). `onClose()` : retour à la liste sans rien changer ; `onSaved(wheel, isNew)` : enregistrée.
// `Face` : le dessin de la roue (FortuneWheelFace, passé par l'écran). `leaveRef` : l'écran y trouve « quitter » (avec la question s'il y a des changements), pour les deux flèches de retour de la page.
export function MyWheelEditor({ wheel, onClose, onSaved, Face, leaveRef }) {
  const isNew = !wheel;
  const initialTitle = wheel ? wheel.title : "";
  const initialSlices = wheel ? wheel.slices : Array(MY_WHEEL_SLICES_MIN).fill("");
  const [title, setTitle] = useState(initialTitle);
  const [slices, setSlices] = useState(initialSlices);
  const initialTextScale = wheel ? wheel.textScale : TEXT_SCALE_MAX;
  const [textScale, setTextScale] = useState(initialTextScale);
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const focusIndex = useRef(null);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (focusIndex.current !== null && inputRefs.current[focusIndex.current]) {
      inputRefs.current[focusIndex.current].focus();
      focusIndex.current = null;
    }
  }, [slices.length]);

  const draft = myWheelDraft(title, slices);
  const changed = textScale !== initialTextScale || (isNew ? title.trim() !== "" || slices.some((s) => s.trim() !== "") : title.trim() !== initialTitle || slices.length !== initialSlices.length || slices.some((s, i) => s.trim() !== initialSlices[i]));
  const canSave = draft.ok && changed && !saving;
  const preview = draft.slices.length >= MY_WHEEL_SLICES_MIN ? draft.slices : slices.map((s, i) => s.trim() || String(i + 1)); // tant qu'il manque des textes, la roue montre des numéros

  const leave = async () => {
    if (saving) return;
    if (changed) {
      const yes = await askConfirm({ title: "Quitter sans enregistrer ?", message: "Tes changements seront perdus.", confirmLabel: "Quitter", danger: true });
      if (!yes) return;
    }
    onClose();
  };
  // Le retour du haut et celui du bas de la page passent par `leave` (l'écran la trouve dans `leaveRef`).
  leaveRef.current = leave;
  useEffect(
    () => () => {
      leaveRef.current = null;
    },
    [leaveRef]
  );

  const save = async () => {
    if (!canSave) return;
    setProblem(null);
    setSaving(true);
    const result = isNew ? await createMyPlayWheel(title, slices, textScale) : await updateMyPlayWheel(wheel.id, title, slices, textScale);
    setSaving(false);
    if (result.error) {
      setProblem(result.error === "limit" ? `Tu as déjà ${MY_WHEELS_LIMIT} roulettes.\nSupprime ou modifie une roulette existante.` : "La roulette n'a pas pu être enregistrée.\nRéessaie dans un instant.");
      return;
    }
    onSaved(result.wheel, isNew);
  };

  const setSlice = (i, value) => {
    setSlices((prev) => prev.map((s, idx) => (idx === i ? value : s)));
    setProblem(null);
  };
  const addSlice = () => {
    if (slices.length >= MY_WHEEL_SLICES_MAX) return;
    focusIndex.current = slices.length;
    setSlices((prev) => [...prev, ""]);
    setProblem(null);
  };
  const removeSlice = (i) => {
    if (slices.length <= MY_WHEEL_SLICES_MIN) return;
    setSlices((prev) => prev.filter((_, idx) => idx !== i));
    setProblem(null);
  };
  // Entrée dans une case : on passe à la suivante ; dans la dernière, on en ajoute une (tant qu'il y a de la place). C'est le geste naturel pour taper une liste de prénoms.
  const sliceKeys = (i, e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (i < slices.length - 1) inputRefs.current[i + 1] && inputRefs.current[i + 1].focus();
    else if (slices[i].trim() !== "") addSlice();
  };

  const fieldWidth = `${MY_WHEEL_TITLE_MAX}ch`;
  return (
    <div data-my-wheel-editor={isNew ? "new" : wheel.id} style={{ marginTop: "14px" }}>
      <SectionTitle>Titre</SectionTitle>
      <input
        id="my-wheel-title"
        data-my-wheel-title
        aria-label="Titre"
        value={title}
        autoFocus={isNew}
        maxLength={MY_WHEEL_TITLE_MAX}
        autoComplete="off"
        onChange={(e) => {
          setTitle(e.target.value);
          setProblem(null);
        }}
        style={{ ...fieldStyle, width: `calc(${fieldWidth} + 28px)` }}
      />

      <div data-my-wheel-preview style={{ width: "190px", height: "190px", margin: "22px auto 20px", borderRadius: "50%", background: NAVY }}>
        <Face slices={preview} textScale={textScale} />
      </div>

      <SectionTitle>Taille du texte</SectionTitle>
      <TextScaleRange value={textScale} onChange={(v) => { setTextScale(v); setProblem(null); }} />

      <SectionTitle>Tranches</SectionTitle>
      {slices.map((text, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "4px", marginBottom: "8px" }}>
          <input
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            data-my-wheel-slice={i}
            value={text}
            maxLength={MY_WHEEL_SLICE_MAX}
            autoComplete="off"
            enterKeyHint="next"
            aria-label={`Tranche ${i + 1}`}
            onChange={(e) => setSlice(i, e.target.value)}
            onKeyDown={(e) => sliceKeys(i, e)}
            style={{ ...fieldStyle, padding: "8px 12px", width: `calc(${fieldWidth} + 28px)`, minWidth: 0, flex: "0 1 auto" }}
          />
          <button
            type="button"
            data-my-wheel-slice-remove={i}
            title="Retirer la tranche"
            aria-label={`Retirer la tranche ${i + 1}`}
            disabled={slices.length <= MY_WHEEL_SLICES_MIN}
            onClick={() => removeSlice(i)}
            style={{ ...ICON_BUTTON, opacity: slices.length <= MY_WHEEL_SLICES_MIN ? 0.3 : 1, cursor: slices.length <= MY_WHEEL_SLICES_MIN ? "default" : "pointer" }}
          >
            <NavIcon name="x" size={18} color={COLORS.inkSoft} />
          </button>
        </div>
      ))}
      <button
        type="button"
        data-my-wheel-slice-add
        title="Ajouter une tranche"
        aria-label="Ajouter une tranche"
        disabled={slices.length >= MY_WHEEL_SLICES_MAX}
        onClick={addSlice}
        style={{ width: "34px", height: "34px", boxSizing: "border-box", padding: 0, borderRadius: "50%", border: `2px solid ${COLORS.amber}`, background: "none", display: "flex", alignItems: "center", justifyContent: "center", marginTop: "4px", opacity: slices.length >= MY_WHEEL_SLICES_MAX ? 0.3 : 1, cursor: slices.length >= MY_WHEEL_SLICES_MAX ? "default" : "pointer" }}
      >
        <NavIcon name="plus" size={18} color={COLORS.amber} />
      </button>

      {problem && (
        <p role="alert" data-my-wheel-problem style={{ fontSize: "13px", color: COLORS.pinkFluo, lineHeight: 1.5, margin: "16px 0 0", whiteSpace: "pre-line" }}>
          {problem}
        </p>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "22px" }}>
        <button
          type="button"
          data-my-wheel-save
          title="Enregistrer"
          aria-label="Enregistrer"
          disabled={!canSave}
          onClick={save}
          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "42px", height: "42px", padding: 0, borderRadius: "50%", border: "none", background: COLORS.amber, opacity: canSave ? 1 : 0.35, cursor: saving ? "wait" : canSave ? "pointer" : "default" }}
        >
          <NavIcon name="check" size={20} color={COLORS.paper} />
        </button>
      </div>
    </div>
  );
}
