// Un nom en « Biba… » dans une phrase ou un titre : « Biba » en blanc, la suite en vert fluo (règle de Mehdi, rappelée le 2026-12-31). Le mot ne se coupe pas.
import React from "react";
import { COLORS } from "../constants.js";

export const BibaName = ({ name }) => (
  <span style={{ whiteSpace: "nowrap", color: COLORS.ink }}>
    Biba<span style={{ color: COLORS.amber }}>{name.replace(/^Biba/, "")}</span>
  </span>
);
