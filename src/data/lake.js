// BarLife, le bar commun à trois associés sur le Lac (script bibamus-sql-barlife-5-associes.sql ; règles dans docs/JEU-DU-BAR.md, « S'associer entre Bibax »).
// Tout est calculé par le serveur : chaque fonction rend la vue à jour { view } ou { error: un texte à montrer }. `null` : le script n'est pas lancé ou le réseau manque, le Lac n'apparaît pas.
import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabaseClient.js";
import { loadConversationProfiles } from "./messaging.js";

const ERRORS = {
  lake_caps: "Il manque des Fizz à ta société pour l'apport.",
  lake_fizz: "Il manque des Fizz dans ton FizzWallet pour l'apport.",
  lake_busy: "Tu as déjà un bar en association.",
  lake_friend: "Tu ne peux inviter que tes Bibax.",
  lake_limit: "Tu as envoyé trop d'invitations aujourd'hui.",
  lake_gone: "Cette invitation n'est plus valable.",
  lake_voting: "Un vote est déjà en cours.",
  lake_closed: "Ce vote est terminé.",
  lake_cash: "La caisse commune ne suffit pas.",
  lake_early: "C'est possible après 3 jours d'ouverture.",
  lake_full: "Vous êtes déjà trois.",
  lake_none: "Ce bar n'existe plus.",
  lake_invalid: "Ce n'est plus possible.\nLe bar a changé entre-temps.",
};
async function call(name, args) {
  try {
    const { data, error } = await supabase.rpc(name, args);
    if (!error && data) return { view: data };
    const code = String((error && error.message) || "").match(/lake_[a-z]+/);
    if (!code) console.warn(`${name}:`, error && error.message);
    return { error: (code && ERRORS[code[0]]) || "Connexion impossible.\nRéessaie dans un instant." };
  } catch {
    return { error: "Connexion impossible.\nRéessaie dans un instant." };
  }
}
export const lakeApi = {
  load: () => call("get_my_lake"),
  create: (name, one, two) => call("lake_create", { p_name: name, p_one: one, p_two: two }),
  invite: (user) => call("lake_invite", { p_user: user }),
  answer: (bar, accept) => call("lake_answer", { p_bar: bar, p_accept: accept }),
  cancel: () => call("lake_cancel"),
  propose: (a, b) => call("lake_propose", { p_a: a, p_b: b || null }),
  vote: (vote, choice) => call("lake_vote", { p_vote: vote, p_choice: choice }),
  collect: () => call("lake_collect"),
  upgrade: (item, level) => call("lake_upgrade", { p_item: item, p_level: level }),
  rename: (name) => call("lake_rename", { p_name: name }),
  leave: () => call("lake_leave"),
};

const REFRESH_MS = 15000;
// La vue du Lac, relue à l'ouverture, au retour dans l'app, et toutes les 15 secondes quand on la regarde (`watching`). `people` : { [id]: { name, avatarUrl } }.
export function useLake(watching) {
  const [view, setView] = useState(null);
  const [people, setPeople] = useState({});
  const known = useRef(new Set());
  const turn = useRef(0);
  const take = (next) => {
    setView(next);
    const ids = [...(next.bar ? next.bar.partners.map((p) => p.id) : []), ...next.invitations.flatMap((i) => [i.by, ...(i.partners || [])])].filter((id) => id && !known.current.has(id));
    if (ids.length === 0) return;
    ids.forEach((id) => known.current.add(id));
    loadConversationProfiles(ids).then((found) => setPeople((prev) => ({ ...prev, ...Object.fromEntries(Object.values(found).map((p) => [p.id, { name: p.displayName || "Un Bibax", avatarUrl: p.avatarUrl }])) })));
  };
  const load = async () => {
    const mine = ++turn.current;
    const res = await lakeApi.load();
    if (res.view && mine === turn.current) take(res.view); // une action partie entre-temps a une réponse plus récente
  };
  // Lance une action et prend sa réponse. Rend le texte de l'erreur, ou null.
  const run = async (name, ...args) => {
    const mine = ++turn.current;
    const res = await lakeApi[name](...args);
    if (res.view && mine === turn.current) take(res.view);
    if (res.error) load();
    return res.error || null;
  };
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    const read = () => document.visibilityState === "visible" && loadRef.current();
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, []);
  useEffect(() => {
    if (!watching) return undefined;
    const t = setInterval(() => document.visibilityState === "visible" && loadRef.current(), REFRESH_MS);
    return () => clearInterval(t);
  }, [watching]);
  return { view, people, run };
}
