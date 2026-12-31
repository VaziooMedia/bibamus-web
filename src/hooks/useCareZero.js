// BibaZERO activé automatiquement pendant une Pause alcool (demande de Mehdi, 2026-12-31 ; voir docs/BIBACARE.md).
// - BibaSolo : BibaZERO est actif tant que la pause compte (`soloAuto`) ; rien n'est écrit sur le profil.
// - BibaRoom ouvert : une entrée BibaZERO ordinaire est ajoutée à mon nom dans le salon. Les autres la voient comme n'importe quelle autre : ce qui dit
//   qu'elle vient d'une Pause alcool reste dans une table privée (`care_zero`). Un BibaZERO activé à la main n'est jamais touché.
// - Fin, arrêt ou suspension de la pause : les entrées automatiques sont retirées.
// Un salon est toujours relu juste avant d'être écrit : partir de la copie de l'app pourrait effacer la tournée d'un autre.
import { useCallback, useEffect, useRef, useState } from "react";
import { loadCareZero, setCareZero, CARE_CHANGED } from "../data/bibaCare.js";
import { loadSalon, saveSalon } from "../data/salons.js";

const NONE = { active: false, strict: false, soloOff: false, rooms: {} };
const keyOf = (event) => event?.salonCode || event?.id || null;
const randomPin = () => String(Math.floor(Math.random() * 10000)).padStart(4, "0");

export function useCareZero({ code, name, event, setEvents }) {
  const [zero, setZero] = useState(NONE);
  const zeroRef = useRef(NONE);
  const busy = useRef(new Set());
  const failed = useRef(new Set()); // à réessayer au prochain retour dans l'app
  const apply = (next) => {
    zeroRef.current = next;
    setZero(next);
  };
  const setRoom = (key, state) => {
    const rooms = { ...zeroRef.current.rooms };
    if (state) rooms[key] = state;
    else delete rooms[key];
    apply({ ...zeroRef.current, rooms });
  };

  // Ajoute (`entry`) ou retire (null) mon entrée. false : rien n'a été écrit (salon introuvable, terminé, ou BibaZERO déjà activé à la main).
  const writeRoom = useCallback(
    async (key, entry, isShared) => {
      const change = (e) => {
        const bibaBob = { ...(e.bibaBob || {}) };
        if (entry) bibaBob[code] = entry;
        else delete bibaBob[code];
        return bibaBob;
      };
      if (isShared) {
        const fresh = await loadSalon(key);
        if (!fresh || !(fresh.participants || []).some((p) => p.code === code)) return false;
        if (entry && (fresh.closed || fresh.bibaBob?.[code])) return false;
        if (entry || fresh.bibaBob?.[code]) await saveSalon(key, { ...fresh, bibaBob: change(fresh), updatedAt: Date.now() });
      }
      setEvents((prev) => prev.map((e) => (keyOf(e) === key ? { ...e, bibaBob: change(e) } : e)));
      return true;
    },
    [code, setEvents]
  );

  const refresh = useCallback(async () => {
    const next = await loadCareZero();
    if (!next) return;
    failed.current.forEach((room) => busy.current.delete(room));
    failed.current.clear();
    // Données BibaCare effacées : la base ne connaît plus ces salons, mais mon entrée y est encore.
    const lost = Object.keys(zeroRef.current.rooms).filter((key) => zeroRef.current.rooms[key] === "auto" && !next.rooms[key] && !busy.current.has(key));
    apply(next);
    for (const key of lost) await writeRoom(key, null, !key.startsWith("local-"));
  }, [writeRoom]);

  useEffect(() => {
    if (!code) return undefined;
    refresh();
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CARE_CHANGED, refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CARE_CHANGED, refresh);
    };
  }, [code, refresh]);

  // Le salon ouvert, pendant la pause.
  const key = keyOf(event);
  const present = !!event && !event.closed && (!event.salonCode || (event.participants || []).some((p) => p.code === code));
  const hasEntry = !!event?.bibaBob?.[code];
  useEffect(() => {
    if (!zero.active || !key || !present || hasEntry || zero.rooms[key] === "off" || busy.current.has(key)) return;
    busy.current.add(key);
    (async () => {
      const result = await setCareZero(key, "auto");
      if (result.error) {
        failed.current.add(key);
        return;
      }
      const written = await writeRoom(key, { name, tolerance: "zero", pin: randomPin(), jokerUsed: false, activatedAt: Date.now(), ...(zero.strict && { strict: true }) }, !!event.salonCode);
      if (written) {
        setRoom(key, "auto");
        busy.current.delete(key);
      } else {
        failed.current.add(key);
        await setCareZero(key, null);
      }
    })();
  }, [zero, key, present, hasEntry, name, writeRoom]);

  // La pause ne compte plus : on retire ce qui avait été ajouté. Salon injoignable : la ligne est gardée, on réessaiera.
  useEffect(() => {
    if (zero.active) return;
    Object.keys(zero.rooms).forEach(async (room) => {
      if (zero.rooms[room] !== "auto" || busy.current.has(room)) return;
      busy.current.add(room);
      if (await writeRoom(room, null, !room.startsWith("local-"))) {
        await setCareZero(room, null);
        setRoom(room, null);
        busy.current.delete(room);
      } else failed.current.add(room);
    });
  }, [zero, writeRoom]);

  const setSolo = async (off) => {
    const result = await setCareZero("solo", off ? "off" : null);
    if (!result.error) apply({ ...zeroRef.current, soloOff: off });
    return result;
  };
  const roomOff = async (target) => {
    const room = keyOf(target);
    const result = await setCareZero(room, "off");
    if (result.error) return result;
    setRoom(room, "off");
    await writeRoom(room, null, !!target.salonCode);
    return result;
  };
  const roomOn = async (target) => {
    const room = keyOf(target);
    const result = await setCareZero(room, null);
    if (!result.error) {
      busy.current.delete(room);
      setRoom(room, null); // l'effet ci-dessus le réactive
    }
    return result;
  };

  return {
    strict: zero.active && zero.strict,
    soloAuto: zero.active && !zero.soloOff,
    soloOff: zero.active && zero.soloOff,
    setSolo,
    roomState: (target) => (zero.active ? zero.rooms[keyOf(target)] || null : null),
    roomOff,
    roomOn,
    refresh,
  };
}
