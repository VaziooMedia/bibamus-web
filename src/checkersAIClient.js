// L'ordinateur de The Checkers Game, côté écran : il demande un coup au worker (checkersAI.worker.js) et peut annuler sa demande.
// Si les workers sont indisponibles (ou plantent), le même calcul se fait sur le fil principal, après une courte pause pour laisser l'écran se dessiner.
import { chooseMove } from "./checkersAI.js";

let worker = null;
let workerBroken = false;
let nextId = 1;

function getWorker() {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (!worker) {
    try {
      worker = new Worker(new URL("./checkersAI.worker.js", import.meta.url), { type: "module" });
    } catch {
      workerBroken = true;
      worker = null;
    }
  }
  return worker;
}

function dropWorker(broken) {
  if (worker) {
    try {
      worker.terminate();
    } catch {
      /* sans importance */
    }
  }
  worker = null;
  if (broken) workerBroken = true;
}

// Demande un coup : renvoie { promise, cancel }. `promise` donne le coup ({ path, captured }) ou null ; elle ne répond pas si la demande est annulée.
// `delay` : une courte attente avant de commencer (le coup ne tombe pas à la même seconde que le dernier coup du joueur).
export function thinkMove({ board, side, level, mandatory = true, suicide = false, delay = 0 }) {
  let cancelled = false;
  let done = false;
  let timer = null;
  let detach = null;
  let settle;
  const promise = new Promise((resolve) => {
    settle = (move) => {
      done = true;
      if (!cancelled) resolve(move);
    };
  });

  const onMainThread = () => {
    timer = setTimeout(() => {
      let move = null;
      try {
        move = chooseMove(board, side, { level, mandatory, suicide });
      } catch {
        move = null;
      }
      settle(move);
    }, 20);
  };

  const run = () => {
    if (cancelled) return;
    const w = getWorker();
    if (!w) {
      onMainThread();
      return;
    }
    const id = nextId++;
    const onMessage = (e) => {
      if (!e.data || e.data.id !== id) return;
      detach();
      settle(e.data.move || null);
    };
    const onError = () => {
      detach();
      dropWorker(true);
      if (!cancelled) onMainThread();
    };
    detach = () => {
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
      detach = null;
    };
    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    w.postMessage({ id, board, side, level, mandatory, suicide });
  };

  timer = setTimeout(run, delay);
  return {
    promise,
    cancel() {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(timer);
      if (detach) {
        detach();
        if (!done) dropWorker(false); // le calcul en cours est abandonné tout de suite
      }
    },
  };
}
