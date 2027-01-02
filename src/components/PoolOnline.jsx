// The Pool Game en ligne : ce que OnlineDuel.jsx a besoin de savoir de ce jeu. Données : data/poolGames.js.
import { End, Play, PoolDisc, PoolName } from "./PoolPlay.jsx";
import { createPoolGame, deletePoolGame, getPoolGame, invitePoolBibax, joinPoolGame, myPoolGames, playPoolShot, requestPoolRematch, resignPoolGame, watchPoolGame } from "../data/poolGames.js";
import { newGame, replay } from "../pool.js";

export const POOL_ONLINE = {
  tag: "pool",
  prefix: "pool",
  api: { create: createPoolGame, join: joinPoolGame, get: getPoolGame, play: playPoolShot, resign: resignPoolGame, rematch: requestPoolRematch, invite: invitePoolBibax, mine: myPoolGames, remove: deletePoolGame, watch: watchPoolGame },
  Disc: PoolDisc,
  Name: PoolName,
  title: "The Pool Game",
  invites: "t'invite à une partie de billard",
  label: () => null,
  list: () => "",
  Play,
  End,
  playProps: () => ({}),
  ended: (v, names, first) => replay(newGame(names, v.seed, first), v.shots),
};
