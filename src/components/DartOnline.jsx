// Dart Fever en ligne : ce que OnlineDuel.jsx a besoin de savoir de ce jeu. Le jeu (301, 501, Cricket, Around the World) se choisit avant de créer la partie. Données : data/dartsGames.js.
import { DartDisc, DartName, End, Play } from "./DartPlay.jsx";
import { createDartsGame, deleteDartsGame, getDartsGame, inviteDartsBibax, joinDartsGame, myDartsGames, requestDartsRematch, resignDartsGame, throwDart, watchDartsGame } from "../data/dartsGames.js";
import { GAMES, newMatch, replay } from "../darts.js";

export const DARTS_ONLINE = {
  tag: "dart",
  prefix: "darts",
  api: { create: createDartsGame, join: joinDartsGame, get: getDartsGame, play: throwDart, resign: resignDartsGame, rematch: requestDartsRematch, invite: inviteDartsBibax, mine: myDartsGames, remove: deleteDartsGame, watch: watchDartsGame },
  Disc: DartDisc,
  Name: DartName,
  title: "Dart Fever",
  invites: "t'invite à une partie de fléchettes",
  label: (v) => GAMES[v.game].name,
  list: (v) => `${GAMES[v.game].name}, `,
  Play,
  End,
  playProps: (v) => ({ game: v.game }),
  ended: (v, names, first) => replay(newMatch(v.game, names, first), v.darts),
};
