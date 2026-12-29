// ============================================================
// Trier une liste à la main : appui long sur une ligne (0,35 s sans bouger), puis glisser vers le haut ou vers le bas.
// Même geste que la playlist de BibaMusic (appui long puis glissement). La ligne tenue prend la place de celle qu'elle dépasse (au milieu de la ligne visée),
// la liste défile seule quand le doigt approche du haut ou du bas de l'écran, et la page ne défile pas sous le doigt une fois la ligne prise.
// Un geste qui bouge avant 0,35 s reste un défilement normal ; les boutons de la ligne (−, +, étoile) gardent leur rôle.
//
// Utilisation : la liste porte `listRef`, chaque ligne porte `[rowAttr]="<clé>"` et `onPointerDown={onRowPointerDown(clé)}` ;
// `onMove(cléTenue, cléVisée)` déplace la ligne dans les données ; `draggingKey` dit quelle ligne est tenue (pour la mettre en relief).
// ============================================================
import { useCallback, useEffect, useRef, useState } from "react";

export const REORDER_HOLD_MS = 350;
const MOVE_TOLERANCE = 8; // en px : au-delà, c'est un défilement, pas une intention de déplacer
const EDGE = 64; // en px : zone du haut et du bas de l'écran où la liste défile seule
const MAX_SPEED = 16; // en px par image, tout au bord

// Le conteneur qui défile autour de la liste (la page elle-même à défaut).
function scrollParentOf(el) {
  for (let node = el && el.parentElement; node; node = node.parentElement) {
    const oy = getComputedStyle(node).overflowY;
    if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return document.scrollingElement || document.documentElement;
}

export function useLongPressReorder({ listRef, rowAttr = "data-line", onMove, ignoreSelector = "button, input, select, textarea, a" }) {
  const [draggingKey, setDraggingKey] = useState(null);
  const s = useRef({ timer: 0, raf: 0, key: null, x0: 0, y0: 0, x: 0, y: 0, active: false, cleanup: null });
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // La ligne tenue passe à la place de la ligne sous le doigt, dès que le doigt a dépassé le milieu de celle-ci.
  const reorderAt = useCallback(
    (x, y) => {
      const list = listRef.current;
      const st = s.current;
      if (!list || st.key == null) return;
      const el = document.elementFromPoint(x, y)?.closest(`[${rowAttr}]`);
      if (!el || !list.contains(el)) return;
      const toKey = el.getAttribute(rowAttr);
      if (toKey === st.key) return;
      const rows = [...list.querySelectorAll(`[${rowAttr}]`)];
      const from = rows.findIndex((r) => r.getAttribute(rowAttr) === st.key);
      const to = rows.indexOf(el);
      if (from === -1 || to === -1) return;
      const r = el.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (to > from && y < mid) return;
      if (to < from && y > mid) return;
      onMoveRef.current(st.key, toKey);
    },
    [listRef, rowAttr]
  );

  const stop = useCallback(() => {
    const st = s.current;
    clearTimeout(st.timer);
    cancelAnimationFrame(st.raf);
    st.timer = 0;
    st.raf = 0;
    st.active = false;
    st.key = null;
    if (st.cleanup) {
      st.cleanup();
      st.cleanup = null;
    }
    setDraggingKey(null);
  }, []);

  // Tant qu'une ligne est tenue : la liste défile seule près des bords, et on revérifie la ligne sous le doigt (le contenu a bougé).
  const tick = useCallback(() => {
    const st = s.current;
    if (!st.active) return;
    const sp = scrollParentOf(listRef.current);
    const isPage = sp === document.scrollingElement || sp === document.documentElement || sp === document.body;
    const top = isPage ? 0 : sp.getBoundingClientRect().top;
    const bottom = isPage ? window.innerHeight : sp.getBoundingClientRect().bottom;
    let dy = 0;
    if (st.y < top + EDGE) dy = -Math.ceil(MAX_SPEED * Math.min(1, (top + EDGE - st.y) / EDGE));
    else if (st.y > bottom - EDGE) dy = Math.ceil(MAX_SPEED * Math.min(1, (st.y - (bottom - EDGE)) / EDGE));
    if (dy) {
      if (isPage) window.scrollBy(0, dy);
      else sp.scrollTop += dy;
    }
    reorderAt(st.x, st.y);
    st.raf = requestAnimationFrame(tick);
  }, [listRef, reorderAt]);

  const onRowPointerDown = useCallback(
    (key) => (e) => {
      if (e.button != null && e.button !== 0) return;
      if (e.target.closest && e.target.closest(ignoreSelector)) return;
      stop();
      const st = s.current;
      st.key = key;
      st.x0 = st.x = e.clientX;
      st.y0 = st.y = e.clientY;
      const onPointerMove = (ev) => {
        st.x = ev.clientX;
        st.y = ev.clientY;
        if (!st.active && Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) > MOVE_TOLERANCE) stop(); // un défilement normal
      };
      const onPointerEnd = () => stop();
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerEnd);
      window.addEventListener("pointercancel", onPointerEnd);
      st.cleanup = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerEnd);
        window.removeEventListener("pointercancel", onPointerEnd);
      };
      st.timer = setTimeout(() => {
        st.active = true;
        setDraggingKey(key);
        if (navigator.vibrate) navigator.vibrate(15);
        st.raf = requestAnimationFrame(tick);
      }, REORDER_HOLD_MS);
    },
    [ignoreSelector, stop, tick]
  );

  // Une fois la ligne prise, la page ne doit pas défiler sous le doigt : écouteur « actif » (non passif), qui ne fait rien tant qu'aucune ligne n'est tenue.
  useEffect(() => {
    const block = (e) => {
      if (s.current.active && e.cancelable) e.preventDefault();
    };
    const noMenu = (e) => {
      if (s.current.key != null) e.preventDefault(); // pas de menu contextuel du système pendant l'appui long
    };
    document.addEventListener("touchmove", block, { passive: false });
    document.addEventListener("contextmenu", noMenu);
    return () => {
      document.removeEventListener("touchmove", block);
      document.removeEventListener("contextmenu", noMenu);
      stop();
    };
  }, [stop]);

  return { draggingKey, onRowPointerDown };
}
