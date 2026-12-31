// Le contenu du menu ZERO pendant une Pause alcool (BibaSolo et BibaRoom), quand BibaZERO est venu tout seul : pas de code PIN, une simple confirmation.
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { notify } from "./MessageToast.jsx";

const FAILED = "Impossible pour le moment.\nRéessaie dans un instant.";

// `on` : BibaZERO est actif grâce à la pause ; sinon la personne l'a coupé et peut le remettre d'un geste. `where` : "BibaSolo" ou "ce BibaRoom".
export function CareZeroMenu({ on, where, until, onOff, onOn, onDone }) {
  const turnOff = async () => {
    onDone();
    if (!(await askConfirm({ title: "Désactiver BibaZERO ?", message: `Les boissons alcoolisées seront proposées dans ${where} ${until}.\nTa Pause alcool continue.`, confirmLabel: "Désactiver" }))) return;
    const result = await onOff();
    if (result?.error) notify(FAILED, "error");
  };
  const turnOn = async () => {
    onDone();
    const result = await onOn();
    if (result?.error) notify(FAILED, "error");
  };
  return on ? (
    <>
      <p data-care-zero="on" style={{ fontSize: "12px", lineHeight: 1.5, color: COLORS.inkSoft, margin: 0 }}>
        <strong style={{ color: COLORS.ink }}>Actif</strong>
        <br />
        Pause alcool en cours
      </p>
      <button type="button" onClick={turnOff} style={{ background: "none", border: "none", color: COLORS.bobBlue, fontSize: "12px", fontWeight: 700, cursor: "pointer", padding: "8px 0 0 0" }}>
        Désactiver
      </button>
    </>
  ) : (
    <button type="button" data-care-zero="off" onClick={turnOn} style={{ display: "flex", alignItems: "center", gap: "6px", background: "none", border: "none", fontSize: "12.5px", fontWeight: 600, color: COLORS.ink, cursor: "pointer", padding: 0 }}>
      <NavIcon name="play" size={13} color={COLORS.amber} />
      <span>
        Réactiver Biba<span style={{ color: COLORS.amber }}>ZERO</span>
      </span>
    </button>
  );
}
