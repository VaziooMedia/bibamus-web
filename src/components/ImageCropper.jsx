// ============================================================
// Écran de cadrage d'une image (décidé par Mehdi le 2026-12-25, à propos de l'image d'un événement privé de BibaCal : « on ne sait pas recadrer l'image,
// elle est coupée pas forcément à l'endroit idéal »). Une surcouche plein écran : l'image choisie est placée derrière une fenêtre au format voulu (3:1 pour
// la bande d'un événement), le reste de l'image est visible en transparence ; on FAIT GLISSER l'image (doigt ou souris, ou les flèches du clavier) pour choisir
// la partie visible. L'image remplit toujours la largeur ou la hauteur de la fenêtre (pas de zoom : on ne choisit que la partie visible).
// Deux petites icônes en haut : ✕ (annuler, rien n'est envoyé) et ✓ (valider). Une seule ligne d'aide en bas.
// `onConfirm({ fx, fy })` : la position choisie, de 0 à 1 sur chaque axe (0 = le bord gauche ou haut de l'image, 1 = le bord droit ou bas, 0,5 = le centre ; sans objet sur un axe
// où l'image tient pile). Une image qui a déjà (à 0,5 % près) le format de la fenêtre ne demande rien : on valide tout de suite, sans afficher l'écran.
// `onError()` : le fichier ne se lit pas comme une image.
// ============================================================
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const KEY_STEP = 24; // pixels par appui sur une flèche

export function ImageCropper({ file, ratio = 3, onConfirm, onCancel, onError }) {
  const [src, setSrc] = useState(null);
  const [size, setSize] = useState(null); // { w, h } : dimensions de l'image
  const [boxW, setBoxW] = useState(0); // largeur de la fenêtre, en pixels
  const [focus, setFocus] = useState({ x: 0.5, y: 0.5 });
  const frameRef = useRef(null);
  const dragRef = useRef(null);
  const settledRef = useRef(false);

  // Lecture du fichier : adresse temporaire + dimensions.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      if (!img.naturalWidth || !img.naturalHeight) {
        onError && onError();
        return;
      }
      setSrc(url);
      setSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () => {
      if (alive) onError && onError();
    };
    img.src = url;
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // Une image qui a déjà le bon format : rien à cadrer.
  const exact = !!size && Math.abs(size.w / size.h - ratio) / ratio < 0.005;
  useEffect(() => {
    if (exact && !settledRef.current) {
      settledRef.current = true;
      onConfirm && onConfirm({ fx: 0.5, fy: 0.5 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exact]);

  // Largeur de la fenêtre (suit les changements de taille de l'écran).
  useLayoutEffect(() => {
    const node = frameRef.current;
    if (!node) return undefined;
    const measure = () => setBoxW(node.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [size, exact]);

  const boxH = boxW / ratio;
  const scale = size && boxW ? Math.max(boxW / size.w, boxH / size.h) : 0;
  const dw = size ? size.w * scale : 0;
  const dh = size ? size.h * scale : 0;
  const rangeX = Math.max(0, dw - boxW);
  const rangeY = Math.max(0, dh - boxH);
  const ox = rangeX > 1 ? focus.x * rangeX : 0;
  const oy = rangeY > 1 ? focus.y * rangeY : 0;

  const moveBy = (startFocus, dx, dy) => {
    setFocus({
      x: rangeX > 1 ? clamp01(startFocus.x - dx / rangeX) : 0.5,
      y: rangeY > 1 ? clamp01(startFocus.y - dy / rangeY) : 0.5,
    });
  };
  const onPointerDown = (e) => {
    if (!scale) return;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, focus };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pas de capture possible : le glissement marche quand même tant que le doigt reste sur la zone */
    }
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    moveBy(d.focus, e.clientX - d.x, e.clientY - d.y);
  };
  const endDrag = (e) => {
    if (dragRef.current && dragRef.current.id === e.pointerId) dragRef.current = null;
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP] }[e.key];
    if (!step) return;
    e.preventDefault();
    moveBy(focus, step[0], step[1]);
  };

  if (exact) return null;

  const imgStyle = { position: "absolute", left: `${-ox}px`, top: `${-oy}px`, width: `${dw}px`, height: `${dh}px`, maxWidth: "none", display: "block", userSelect: "none", pointerEvents: "none" };
  const iconButton = { background: "none", border: "none", cursor: "pointer", padding: "10px", display: "flex", alignItems: "center", justifyContent: "center", width: "44px", height: "44px", boxSizing: "border-box" };

  return (
    <div
      role="dialog"
      aria-label="Cadrer l'image"
      data-image-cropper
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3500, background: COLORS.paper, color: COLORS.ink, display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: "'Work Sans', sans-serif", paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", margin: "0 auto", height: "100%", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", flexShrink: 0 }}>
          <button type="button" data-crop="cancel" title="Annuler" aria-label="Annuler" onClick={onCancel} style={iconButton}>
            <NavIcon name="x" size={22} color={COLORS.inkSoft} />
          </button>
          <button type="button" data-crop="ok" title="Valider" aria-label="Valider" disabled={!scale} onClick={() => onConfirm && onConfirm({ fx: focus.x, fy: focus.y })} style={{ ...iconButton, opacity: scale ? 1 : 0.4 }}>
            <NavIcon name="check" size={22} color={COLORS.amber} />
          </button>
        </div>
        <div
          data-crop="stage"
          tabIndex={0}
          aria-label="Glisse l'image pour choisir la partie visible"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
          style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 20px", overflow: "hidden", touchAction: "none", userSelect: "none", cursor: "grab", outline: "none" }}
        >
          <div ref={frameRef} data-crop="window" style={{ position: "relative", width: "100%", aspectRatio: String(ratio), flexShrink: 0 }}>
            {src && scale > 0 && (
              <>
                <img data-crop="dim" src={src} alt="" draggable={false} style={{ ...imgStyle, opacity: 0.3 }} />
                <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: "12px" }}>
                  <img data-crop="image" src={src} alt="" draggable={false} style={imgStyle} />
                </div>
                <div aria-hidden style={{ position: "absolute", inset: 0, borderRadius: "12px", boxShadow: `inset 0 0 0 2px ${COLORS.amber}`, pointerEvents: "none" }} />
              </>
            )}
          </div>
        </div>
        <p data-crop="help" style={{ margin: 0, padding: "12px 20px calc(18px + env(safe-area-inset-bottom, 0px))", textAlign: "center", fontSize: "13px", color: COLORS.inkSoft, flexShrink: 0 }}>
          Glisse l'image pour choisir la partie visible.
        </p>
      </div>
    </div>
  );
}
