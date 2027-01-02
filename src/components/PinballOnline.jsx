// The Pinball Game en ligne : ce que OnlineDuel.jsx a besoin de savoir de ce jeu. Ici, pas de tour : chacun joue ses trois billes quand il veut, et le meilleur score gagne. Données : data/pinballGames.js.
import { COLORS } from "../constants.js";
import { PrimaryButton } from "./ui.jsx";
import { End, PinballDisc, PinballName, Play, dropGame, sideOf } from "./PinballPlay.jsx";
import { createPinballGame, deletePinballGame, getPinballGame, invitePinballBibax, joinPinballGame, myPinballGames, playPinballBall, requestPinballRematch, resignPinballGame, seePinballGame, watchPinballGame } from "../data/pinballGames.js";
import { num } from "../pinball.js";

// J'ai fini, l'autre pas encore. `g` : ma partie, si je viens de la jouer (son score est peut-être encore en route vers le serveur).
const Wait = ({ view, g, name, record, failing, onBack }) => (
  <div data-pinball-wait style={{ flex: 1, display: "flex", flexDirection: "column" }}>
    <div style={{ margin: "auto 0", padding: "24px 0", textAlign: "center" }}>
      <div style={{ display: "flex", justifyContent: "center" }}><PinballDisc size={76} /></div>
      <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "28px", lineHeight: 1.1, margin: "14px 0 0" }}>Ton score</h2>
      <div data-pinball-mine style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "52px", lineHeight: 1.1, color: COLORS.amber, margin: "8px 0 0" }}>{num(g ? g[0].score : sideOf(view).score)}</div>
      {record && <p style={{ color: COLORS.amber, fontWeight: 700, margin: "6px 0 0" }}>Ton nouveau record</p>}
      <p data-pinball-news role="status" style={{ fontSize: "15px", lineHeight: 1.5, margin: "18px 0 0" }}>{failing ? "Connexion perdue, j'envoie ton score dès qu'elle revient." : <>{name} n'a pas encore fini.<br />Tu recevras une alerte avec le résultat.</>}</p>
    </div>
    <PrimaryButton onClick={onBack} style={{ width: "100%" }}>Retour</PrimaryButton>
  </div>
);

export const PINBALL_ONLINE = {
  tag: "pinball",
  prefix: "pinball",
  api: { create: createPinballGame, join: joinPinballGame, get: getPinballGame, play: playPinballBall, resign: resignPinballGame, rematch: requestPinballRematch, invite: invitePinballBibax, mine: myPinballGames, remove: deletePinballGame, watch: watchPinballGame, see: seePinballGame },
  Disc: PinballDisc,
  Name: PinballName,
  title: "The Pinball Game",
  invites: "t'invite à une partie de flipper",
  label: () => null,
  list: () => "",
  note: (v) => (v.status === "finished" ? "Terminée, vois le résultat" : v.status === "playing" && !v.my_turn ? "En attente de son score" : null),
  Play,
  End,
  Wait,
  alone: true,
  mine: (v) => sideOf(v).done,
  forget: (v) => dropGame(v.code),
  playProps: (v, name) => { const foe = sideOf(v, false); return { target: foe.done ? { score: foe.score, name } : null }; },
  endProps: (v, name) => ({ games: [{ score: sideOf(v).score }], foe: { name, score: sideOf(v, false).score }, draw: v.ending === "draw" }),
};
