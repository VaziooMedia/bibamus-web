// « Ajouter à mon agenda » : fabrique le fichier de calendrier (.ics, RFC 5545) d'un événement de BibaCal et le fait télécharger.
// Rien n'est lu ni écrit en base : tout vient de l'événement déjà affiché sur la fiche.
import { dayKey, formatTime, hasEndHour, hasNoHours, isMultiDay, lastDayOf, fromTimeText } from "./bibaCal.js";

// Un événement sans heure de fin (« À partir de 21:00 ») n'a pas de durée connue : on réserve trois heures dans l'agenda.
const UNKNOWN_END_HOURS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

// « 2026-12-26 » → « 20261226 »
const dateValue = (key) => key.replace(/-/g, "");
// Le jour d'après une clé « AAAA-MM-JJ » (calcul sur le calendrier, sans heure : pas de souci de changement d'heure).
const dayAfter = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};
// Une heure en UTC, au format du calendrier : « 20261226T200000Z ». Les agendas la remettent à l'heure de l'appareil.
const utcStamp = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Le texte d'une propriété : \ ; , et les retours à la ligne doivent être protégés.
const escapeText = (text) => String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");

// Une ligne ne dépasse pas 75 octets : au-delà, on coupe et on reprend à la ligne suivante après une espace. On ne coupe jamais au milieu d'un caractère.
function foldLine(line) {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // la ligne de suite commence par une espace
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

// Le lieu écrit à plat, comme un agenda ou une carte l'attend : « Nom, Rue 12, 4960 Malmedy, Belgique » (sans « B- » ni nom de village, qui gênent la recherche d'adresse).
// Un « autre endroit » sans nom ne garde que ce qu'il a (la commune au moins).
function locationText(venue) {
  if (!venue) return "";
  const street = [venue.streetName, venue.streetNumber].filter(Boolean).join(" ");
  const city = [venue.postalCode, venue.city].filter(Boolean).join(" ");
  const parts = [venue.name, street, city].filter(Boolean);
  return parts.length ? [...parts, venue.country || "Belgique"].join(", ") : "";
}

// Le fichier .ics d'un événement (lignes séparées par CRLF). `now` ne sert qu'aux tests (DTSTAMP).
//  - heure de fin saisie : de l'heure de début à l'heure de fin ;
//  - sinon, un seul jour avec une heure de début : à partir de cette heure, pour trois heures (la fin est inconnue) ;
//  - sinon (sans heure, plusieurs jours, ou début à 00:00) : un événement « toute la journée », du premier au dernier jour.
export function buildEventIcs(event, now = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bibamus//BibaCal//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT"];
  lines.push(`UID:${event.id}@bibamus.app`, `DTSTAMP:${utcStamp(now)}`);

  let intro = "";
  const startsAtMidnight = formatTime(event.startsAt) === "00:00";
  if (hasEndHour(event)) {
    lines.push(`DTSTART:${utcStamp(event.startsAt)}`, `DTEND:${utcStamp(event.endsAt)}`);
  } else if (!hasNoHours(event) && !isMultiDay(event) && !startsAtMidnight) {
    lines.push(`DTSTART:${utcStamp(event.startsAt)}`, `DTEND:${utcStamp(new Date(event.startsAt.getTime() + UNKNOWN_END_HOURS * 60 * 60 * 1000))}`);
  } else {
    const last = lastDayOf(event);
    const firstKey = dayKey(event.startsAt);
    const lastKey = last ? dayKey(last) : firstKey;
    lines.push(`DTSTART;VALUE=DATE:${dateValue(firstKey)}`, `DTEND;VALUE=DATE:${dateValue(dayAfter(lastKey))}`);
    // L'agenda n'a plus l'heure de départ : on la garde dans le texte.
    if (!startsAtMidnight && !hasNoHours(event)) intro = fromTimeText(event);
  }

  lines.push(`SUMMARY:${escapeText(event.title)}`);
  const location = locationText(event.venue || event.place);
  if (location) lines.push(`LOCATION:${escapeText(location)}`);
  const description = [intro, event.description, event.linkUrl].filter(Boolean).join("\n\n");
  if (description) lines.push(`DESCRIPTION:${escapeText(description)}`);
  if (event.linkUrl) lines.push(`URL:${event.linkUrl}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

// Le nom du fichier : le titre sans accents ni signes, « soiree-jazz.ics ».
export function eventIcsFileName(event) {
  let slug = String(event.title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  // Un titre long est coupé sur un mot entier.
  if (slug.length > 40) {
    const cut = slug.slice(0, 40);
    slug = slug[40] === "-" ? cut : cut.replace(/-?[^-]*$/, "") || cut;
  }
  return `${slug || "evenement"}.ics`;
}

// Fait télécharger le fichier : l'appareil propose alors de l'ajouter à son agenda. Rend true si le téléchargement a pu être lancé.
export function downloadEventIcs(event) {
  try {
    const blob = new Blob([buildEventIcs(event)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = eventIcsFileName(event);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  } catch (error) {
    console.error("downloadEventIcs:", error);
    return false;
  }
}
