// ============================================================
// Où mène le toucher d'une notification Push (décidé par Mehdi le 2026-12-27).
// Le service worker (public/firebase-messaging-sw.js) ne peut pas toujours faire naviguer l'app d'un iPhone : au toucher, il NOTE donc la destination dans le téléphone
// (IndexedDB « bibamus-push », magasin « pending », clé « destination » : { kind, body, title, at }), et l'app la LIT dès qu'elle est prête et revient au premier plan.
// Le même nom de base, de magasin et de clé sont écrits à la main dans le service worker : à garder identiques.
// Pour une alerte d'événement privé (invitation, modification, annulation, masqué, rétabli, « reste masqué »), l'app retrouve la fiche grâce au titre écrit dans le texte du Push
// (2e ligne : « <nom> t'invite à un événement privé\n<titre>\n<quand> ») et à la ligne correspondante du centre de notifications. Les rappels (« …\nTu en es ?! ») et le reste ouvrent le centre de notifications.
// Pour un Push « BibaMeet » (2027-01-02), l'app ouvre « Mes propositions » sur la proposition concernée (retrouvée dans le centre de notifications, voir findMeetProposalIdForPush).
// Pour le Push d'un message de la conversation d'une rencontre (titre « Verre à <lieu> », 2027-01-02), l'app ouvre cette conversation dans BibaPing (voir findMeetChatForPush).
// ============================================================
import { getCheckersGame, myCheckersGames } from "./checkersGames.js";
import { getDartsGame, myDartsGames } from "./dartsGames.js";
import { getPoolGame, myPoolGames } from "./poolGames.js";
import { getPinballGame, myPinballGames } from "./pinballGames.js";
import { MEET_NOTIFICATION_TYPES, MEET_NOTIFICATION_OPENABLE } from "./bibaMeet.js";

const DB_NAME = "bibamus-push";
const STORE = "pending";
const KEY = "destination";
const MAX_AGE_MS = 5 * 60 * 1000; // une note plus vieille n'est plus suivie (le Push touché il y a longtemps ne doit pas surprendre)

// Les types du centre de notifications qui parlent d'un événement privé (une ligne par événement et par alerte).
export const PRIVATE_EVENT_NOTIFICATION_TYPES = ["private_event_invitation", "private_event_update", "private_event_cancelled", "private_event_hidden", "private_event_restored"];

// Lit et efface la note du service worker ; rend { kind, body } si elle est récente, sinon null (aussi quand IndexedDB n'est pas disponible).
export function consumePushDestination(now = Date.now()) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        let found = null;
        try {
          const tx = db.transaction(STORE, "readwrite");
          const store = tx.objectStore(STORE);
          const get = store.get(KEY);
          get.onsuccess = () => {
            found = get.result || null;
            if (found) store.delete(KEY);
          };
          tx.oncomplete = () => {
            db.close();
            resolve(found && typeof found.at === "number" && now - found.at <= MAX_AGE_MS && now >= found.at - 60000 ? { kind: found.kind, body: String(found.body || ""), title: String(found.title || "") } : null);
          };
          tx.onerror = tx.onabort = () => {
            db.close();
            resolve(null);
          };
        } catch (e) {
          db.close();
          resolve(null);
        }
      };
    } catch (e) {
      resolve(null);
    }
  });
}

// Le titre de l'événement dans le texte d'un Push d'événement privé, ou null si ce n'est pas un tel Push (un rappel, ou autre chose).
export function parsePrivateEventPush(body) {
  const lines = String(body || "").split("\n").map((l) => l.trim());
  if (lines.length < 2) return null;
  if (lines[lines.length - 1] === "Tu en es ?!") return null; // un rappel : il garde le centre de notifications (ses gestes y sont)
  if (!/événement privé/.test(lines[0])) return null;
  return lines[1] ? { title: lines[1] } : null;
}

// L'identifiant de l'événement : la ligne la plus récente du centre de notifications qui parle d'un événement privé de ce titre ; null si aucune.
export function findPrivateEventIdForPush(title, notifications) {
  const wanted = String(title || "").trim();
  if (!wanted) return null;
  const row = (notifications || []).find((n) => PRIVATE_EVENT_NOTIFICATION_TYPES.includes(n.type) && n.entityId && String(n.previewText || "").trim() === wanted);
  return row ? row.entityId : null;
}

// BibaMeet (2027-01-02) : l'identifiant de la proposition d'un Push « BibaMeet » touché. Le texte du Push ne le porte pas : on prend, dans le centre de notifications, la ligne BibaMeet la plus récente qui a le même lieu et dont le type
// correspond aux mots du Push (ceux écrits par le serveur, `_meet_notify`), sinon la plus récente du même lieu, sinon la plus récente. Rend null quand il n'y a rien à ouvrir (aucune ligne, ou une alerte de Bibax de confiance) :
// l'app ouvre alors le centre de notifications.
const MEET_PUSH_WORDS = {
  meet_request: /est partant/,
  meet_left: /ne peut plus venir/,
  meet_accepted: /t'a accepté/,
  meet_cancelled: /a annulé/,
  meet_reminder: /commence/,
  meet_arrived: /est arrivé/,
  meet_trust: /a rendez-vous/,
  meet_done: /s'est bien passé/,
  meet_hidden: /masquée/,
  meet_restored: /de nouveau visible/,
};
export function findMeetPushTarget(body, notifications) {
  const text = String(body || "");
  const rows = (notifications || []).filter((n) => MEET_NOTIFICATION_TYPES.includes(n.type) && n.entityId);
  const sameVenue = rows.filter((n) => n.previewText && text.includes(n.previewText));
  const row = sameVenue.find((n) => MEET_PUSH_WORDS[n.type] && MEET_PUSH_WORDS[n.type].test(text)) || sameVenue[0] || rows[0];
  return row && MEET_NOTIFICATION_OPENABLE.includes(row.type) ? { id: row.entityId, type: row.type } : null;
}
// L'identifiant seul (comme avant le jour J).
export const findMeetProposalIdForPush = (body, notifications) => findMeetPushTarget(body, notifications)?.id || null;

// Le Push d'un message de la conversation d'une rencontre : titre « Verre à <lieu> », texte « <prénom> : <message> ». La conversation de BibaPing (`conversations` : celles de loadMyConversations) : parmi les
// conversations de rencontre de ce titre, celle dont le dernier message est le texte du Push (un Push n'arrive qu'après un message, donc le dernier est le plus souvent lui), sinon la plus récemment active ;
// null quand aucune ne porte ce titre (le Push d'un groupe qui s'appellerait « Verre à… », ou une conversation disparue) : l'app ouvre alors la liste de BibaPing.
export function findMeetChatForPush(title, body, conversations) {
  const wanted = String(title || "").trim();
  if (!wanted) return null;
  const same = (conversations || []).filter((c) => c.kind === "meet" && String(c.title || "").trim() === wanted);
  if (same.length === 0) return null;
  const text = String(body || "");
  const colon = text.indexOf(": ");
  const message = (colon >= 0 ? text.slice(colon + 2) : text).trim();
  const byText = message ? same.filter((c) => c.lastMessageBody && String(c.lastMessageBody).trim() === message) : [];
  const pool = byText.length > 0 ? byText : same;
  const time = (c) => (c.lastMessageAt ? new Date(c.lastMessageAt).getTime() || 0 : 0);
  return pool.slice().sort((a, b) => time(b) - time(a))[0];
}

// « À toi de jouer » (2027-01-02) : le Push d'une partie en ligne qui attend. Son texte : le nom du jeu, puis « <nom> t'attend » (ou « <nom> a joué sa partie » : « Partie terminée », au flipper). Rend { screen, game } : la partie retrouvée parmi les miennes par le nom de l'adversaire,
// ou `game` absent si plusieurs lui ressemblent (l'écran du jeu montre alors mes parties en cours) ; null si rien ne correspond. `names` : { darts, pool, pinball, checkers }, les noms réglés dans la Gestion.
const TURN_GAMES = { darts: [myDartsGames, getDartsGame], pool: [myPoolGames, getPoolGame], pinball: [myPinballGames, getPinballGame], checkers: [myCheckersGames, getCheckersGame] };
export async function findTurnForPush(body, names) {
  const [title, line] = String(body || "").split("\n").map((l) => l.trim());
  const screen = Object.keys(TURN_GAMES).find((k) => names[k] === title);
  const foe = (line || "").replace(/ (t'attend|a joué sa partie)$/, "");
  if (!screen || !foe) return null;
  const [mine, get] = TURN_GAMES[screen];
  const same = ((await mine()).games || []).filter((g) => ((g.status === "playing" && g.my_turn !== false) || g.status === "finished") && ((g.me === "host" ? g.guest_name : g.host_name) || "Un Bibax") === foe);
  if (same.length !== 1) return { screen };
  const res = await get(same[0].code);
  return { screen, game: res.game || undefined };
}
