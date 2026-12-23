// ============================================================
// Fonctions utilitaires partagées — copiées telles quelles
// depuis le prototype Claude.
// ============================================================
import { COUNTRY_ISO_CODES, DRINK_TYPES, MENU_CATEGORIES, DRINK_TYPE_MIGRATIONS, NON_ALCOHOLIC_DRINK_TYPES, SERVING_MODE_LABELS, MONTH_NAMES_FR, DRINK_FIELD_LABELS } from "./constants.js";
import { variantOfDrinkId, withDerivative, drinkLabel, drinkIdWithVariant, kcalPer100mlWithVariant } from "./beerDerivatives.js";

// Lettres que la décomposition NFD ne sépare pas en « lettre + accent » : œ → oe, æ → ae, ß → ss, ø → o, ł → l… Mêmes correspondances que
// `unaccent` de Postgres, que la base applique pour calculer `search_text` (fonction `bibamus_normalize_search_text`) : « œufs » se retrouve en
// tapant « oeufs », « Straße » en tapant « strasse ». Reçoit un texte déjà passé en minuscules.
const SPECIAL_LETTERS = { "œ": "oe", "æ": "ae", "ß": "ss", "ø": "o", "đ": "d", "ð": "d", "þ": "th", "ł": "l", "ħ": "h", "ı": "i", "ĳ": "ij", "ŀ": "l", "ſ": "s", "ŧ": "t", "ƒ": "f", "ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl" };
const SPECIAL_LETTERS_RE = new RegExp(`[${Object.keys(SPECIAL_LETTERS).join("")}]`, "g");
const foldSpecialLetters = (lower) => lower.replace(SPECIAL_LETTERS_RE, (c) => SPECIAL_LETTERS[c]);
// Tirets et apostrophes, droits ou typographiques (’ ‘ ʼ ′ – — ‐ ― −) : tous remplacés par un espace dans une recherche. `unaccent` les ramène à
// ' ou - (vérifié en base le 2026-11-04), puis la base les remplace par un espace. Un clavier de téléphone tape ’ là où la fiche a ', et inversement.
// L'accent aigu isolé ´ n'en fait pas partie : `unaccent` le laisse tel quel.
const SEPARATORS_RE = /[-'’`‘ʼ′‐–—―−]/g;

export const normalizeForSearch = (text) =>
  foldSpecialLetters((text || "").toLowerCase())
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\./g, "")
    .replace(SEPARATORS_RE, " ")
    .replace(/\s+/g, " ")
    .trim();

// Recherche centralisée — utilisée par tous les écrans de la Database plutôt que chacun son
// propre filtre dispersé. Une entité est trouvée par son nom canonique OU l'un de ses alias
// (traductions, anciens noms...), sans jamais dupliquer la fiche elle-même. extraFields permet
// d'inclure d'autres champs texte pertinents (ex. le nom de la brasserie pour un produit).
export function searchEntities(entities, query, extraFields = []) {
  if (!(query || "").trim()) return entities;
  const matches = makeSearchMatcher(query);
  return entities.filter((e) => matches(entityNames(e), extraFields.map((field) => e[field])));
}

// Tous les noms sous lesquels une fiche (produit, marque, producteur, lieu) peut être cherchée : nom, nom alternatif, alias et traductions.
export const entityNames = (e) => [e?.name, e?.alternateName, e?.aliases, (e?.translations || []).map((t) => t?.value)];

// Les textes dans lesquels se cherche un shop (barre « Nom, ville, code postal » des Shops et recherche BibAtlas) : ses noms, sa ville et son code postal.
// Une boutique en ligne seule n'a ni ville ni code postal : seul son nom compte.
export const shopSearchTexts = (shop) => [entityNames(shop), shop?.hasStore ? [shop?.city, shop?.postalCode] : []];

export const formatCompactCount = (n) => {
  if (n < 1000) return String(n);
  if (n < 1000000) return `${(n / 1000).toFixed(n % 1000 >= 100 ? 1 : 0).replace(".", ",")}k`;
  return `${(n / 1000000).toFixed(n % 1000000 >= 100000 ? 1 : 0).replace(".", ",")}M`;
};

export const sameVenueByNameCity = (a, b) =>
  (a.name || "").trim().toLowerCase() === (b.name || "").trim().toLowerCase() &&
  (a.city || "").trim().toLowerCase() === (b.city || "").trim().toLowerCase();

// Les deux lignes de l'adresse postale d'un lieu : « rue, numéro » et « code postal ville (village) ». Le « B- » devant le code postal n'est mis que pour la Belgique (décidé par Mehdi,
// 2026-11-17 : un lieu de Paris ne doit pas afficher « B-75001 ») ; un lieu sans pays est belge, c'est le pays par défaut de l'app.
export const venueStreetLine = (venue) => [venue.streetName, venue.streetNumber].filter(Boolean).join(", ");
export const venuePostalCityLine = (venue) => {
  const belgian = !venue.country || venue.country === "Belgique";
  const postalPart = venue.postalCode ? `${belgian ? "B-" : ""}${venue.postalCode}` : "";
  const cityBase = [postalPart, venue.city].filter(Boolean).join(" ");
  return venue.village ? `${cityBase} (${venue.village})`.trim() : cityBase;
};
export const formatAddress = (venue) => [venueStreetLine(venue), venuePostalCityLine(venue)].filter(Boolean).join(" - ");

export const formatDate = (dateStr) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr + "T00:00:00");
    return new Intl.DateTimeFormat("fr-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  } catch {
    return dateStr;
  }
};

export const formatTime = (timestamp) => {
  if (!timestamp) return "";
  try {
    return new Intl.DateTimeFormat("fr-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(timestamp));
  } catch {
    return "";
  }
};

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const randomCode = (length) => {
  let out = "";
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
};

export const capitalizeFirst = (str) => (str ? str.charAt(0).toUpperCase() + str.slice(1) : str);

export const todayISO = () => new Date().toISOString().slice(0, 10);

let idCounter = 0;
export const nextId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  idCounter += 1;
  return `${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
};

// Énergie d'une portion. `kcalPer100` est « pour 100 ml » pour une boisson (la quantité est un volume en cl : 1 cl = 10 ml, d'où le /10), mais « pour 100 g » pour un
// snack (la quantité est un poids en grammes, stocké dans les mêmes champs : /100).
export const kcalOfPortion = (kcalPer100, amount, type) => Math.round(type === "Snacks" ? (kcalPer100 * amount) / 100 : (kcalPer100 * amount) / 10);

export const kcalForDrink = (drink) =>
  drink.kcalPer100ml != null && drink.volumeCl != null ? kcalOfPortion(drink.kcalPer100ml, drink.volumeCl, drink.type) : null;

export const normalizeDrinkType = (type) => {
  if (!type) return "";
  if (DRINK_TYPES.includes(type)) return type;
  return DRINK_TYPE_MIGRATIONS[type] || type;
};

export const normalizeMenuItemType = (type) => {
  if (!type) return "";
  if (MENU_CATEGORIES.includes(type)) return type;
  return DRINK_TYPE_MIGRATIONS[type] || type;
};

// Une entrée de carte porte désormais plusieurs volumes (champ volumes) au lieu d'un seul
// volumeCl/price posés directement dessus — les entrées déjà enregistrées avant ce changement
// n'ont que l'ancienne forme ; on la retrouve ici sans jamais la réécrire.
export const normalizeVolumes = (item) => item.volumes || [{ id: item.id, cl: item.volumeCl ?? null, price: item.price ?? 0, isDefault: true }];

// Une entrée de la carte porte potentiellement plusieurs volumes — on en fait ici un "produit
// virtuel" par volume, avec un identifiant composé entréeId::volumeId, pour que le reste de
// l'écran continue de raisonner sur une simple liste de produits. findMenuEntryById sait
// retrouver le bon volume à partir de cet identifiant composé quand on affiche une commande.
export const flattenMenu = (menu) =>
  menu.flatMap((entry) => normalizeVolumes(entry).map((v) => ({ ...entry, id: `${entry.id}::${v.id}`, volumeCl: v.cl, price: v.price, isDefault: v.isDefault })));

// Un identifiant de commande (drinkId) désigne soit directement une entrée de la carte (ancien
// format à un seul volume), soit un volume précis au sein d'une entrée qui en a plusieurs —
// repéré par un identifiant composé "entréeId::volumeId". Centralise cette résolution pour que
// chaque écran qui affiche le nom/prix d'une commande n'ait pas à connaître cette distinction.
export const findMenuEntryById = (menu, id) => {
  if (!id) return null;
  const direct = menu.find((d) => d.id === id);
  if (direct) return direct;
  const [entryId, volId] = id.split("::");
  const entry = menu.find((d) => d.id === entryId);
  if (!entry) return null;
  const vol = normalizeVolumes(entry).find((v) => v.id === volId);
  if (!vol) return null;
  // « entréeId::volumeId::codeDérivé » : le même verre servi en dérivé (Mazout, Tango…) — même produit, même prix, mais son énergie
  // (quand le dérivé en a une) et son nom de dérivé en plus. Voir beerDerivatives.js.
  return withDerivative({ ...entry, volumeCl: vol.cl, price: vol.price }, variantOfDrinkId(id));
};

// L'entrée de carte d'un verre : la carte du salon, puis la carte @Home mémorisée (event.homeMenu).
// Changer de lieu remplace toute la carte du salon ; les produits pris chez soi en « Je me sers »
// sont donc gardés à part, pour que les verres déjà bus gardent leur nom, leur volume et leurs kcal.
export const findEntryForEvent = (event, id) => findMenuEntryById(event?.menu || [], id) || findMenuEntryById(event?.homeMenu || [], id);

// Produits du répertoire que cette personne a consommés dans ce salon — ce que liste le Drink
// Check. Deux pièges évités ici : (1) un identifiant de commande est le plus souvent composé
// "entréeId::volumeId" (voir flattenMenu), il faut donc passer par findMenuEntryById et non un
// simple menu.find(d => d.id === …), qui ne trouve jamais rien ; (2) dans une tournée lancée par
// quelqu'un d'autre, "self" désigne cette autre personne — mes verres sont ceux dont le
// participant porte MON code (ou, pour une très ancienne tournée sans code, l'entrée "moi").
export const directoryDrinkIdsConsumedBy = (event, myBibroCode) => {
  const orderIds = new Set();
  (event.rounds || []).forEach((r) => {
    (r.orders || []).forEach((o) => {
      const friend = (r.friends || []).find((f) => f.id === o.friendId);
      const isMine = friend ? (!!myBibroCode && friend.code === myBibroCode) || (!!friend.isSelf && !friend.code) : o.friendId === "self";
      if (isMine) orderIds.add(o.drinkId);
    });
  });
  (event.personalOrders || []).forEach((o) => orderIds.add(o.drinkId));
  // @Home : chaque verre « Je me sers » porte le code de la personne qui l'a pris.
  (event.homeDrinks || []).forEach((h) => {
    if (myBibroCode && h.code === myBibroCode) orderIds.add(h.drinkId);
  });
  const sourceIds = [];
  orderIds.forEach((id) => {
    const entry = findEntryForEvent(event, id);
    if (entry?.fromDirectory && entry?.sourceDrinkId && !sourceIds.includes(entry.sourceDrinkId)) sourceIds.push(entry.sourceDrinkId);
  });
  return sourceIds;
};

// @Home — ce que chaque personne a bu, par participant puis par produit (et volume), pour l'écran
// du salon. Les plus servis d'abord ; à égalité, par prénom. Un verre est une entrée de
// event.homeDrinks : { id, code, name, drinkId, timestamp }. Chaque ligne porte aussi le type de service
// de l'entrée (servingMode : "" | bouteille | canette | fut | verre | pet | brique | carton), pour l'afficher sous le nom, et `shot` (vrai si
// l'entrée est un shot : menuCategory "Shots") : un shot et un spiritueux de même volume sont deux lignes, la pastille les distingue.
export const homeDrinksByPerson = (event) => {
  const people = new Map();
  (event.homeDrinks || []).forEach((h) => {
    if (!h || !h.code) return;
    let person = people.get(h.code);
    if (!person) {
      const participant = (event.participants || []).find((p) => p.code === h.code);
      person = { code: h.code, name: participant?.name || h.name || h.code, total: 0, items: new Map() };
      people.set(h.code, person);
    }
    const entry = findEntryForEvent(event, h.drinkId);
    const item = person.items.get(h.drinkId) || { drinkId: h.drinkId, name: drinkLabel(entry) || "Boisson", volumeCl: entry?.volumeCl ?? null, type: entry?.type || "", servingMode: entry?.servingMode || "", shot: entry?.menuCategory === "Shots", count: 0 };
    item.count += 1;
    person.items.set(h.drinkId, item);
    person.total += 1;
  });
  return [...people.values()]
    .map((p) => ({ ...p, items: [...p.items.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
};

// « Mes statistiques » — la liste de MES verres dans ce salon, un par verre bu, dans l'ordre où je les ai
// pris (le plus ancien d'abord ; sans heure connue, l'ordre d'enregistrement), avec leur volume et leurs
// kcal, et le type de service du verre (servingMode, "" si aucun). `orders` : les verres de la personne (event.personalOrders + ses verres @Home, ceux que compte la
// case « VERRES »), donc la liste a toujours autant de lignes que cette case, et la somme de ses kcal est
// celle de la case « KCAL ». Un verre dont le produit n'est plus retrouvé : « Boisson », volume et kcal
// inconnus (null) ; un produit sans kcal connues : kcal null. `shot` : vrai si le verre est un shot (menuCategory "Shots").
export const myDrinksList = (event, orders = []) =>
  orders
    .map((o, i) => {
      const entry = findEntryForEvent(event, o.drinkId);
      return { id: o.id ?? `verre-${i}`, name: drinkLabel(entry) || "Boisson", volumeCl: entry?.volumeCl ?? null, type: entry?.type || "", kcal: entry ? kcalForDrink(entry) : null, servingMode: entry?.servingMode || "", shot: entry?.menuCategory === "Shots", timestamp: o.timestamp ?? 0, order: i };
    })
    .sort((a, b) => a.timestamp - b.timestamp || a.order - b.order)
    .map(({ order, ...glass }) => glass);

export const resolveMenuItem =(item, drinksDirectory) => {
  if (!item.fromDirectory || !item.sourceDrinkId) return item;
  const master = drinksDirectory.find((d) => d.id === item.sourceDrinkId);
  if (!master) return item;
  return {
    ...item,
    name: master.name,
    type: normalizeDrinkType(master.type),
    beverageSubtype: master.beverageSubtype,
    photoUrl: master.photoUrl,
    kcalPer100ml: master.kcalPer100ml,
    beerTags: master.beerTags,
    abv: master.abv,
    brand: master.brand,
    brewery: master.brewery,
    nationality: master.nationality,
    glutenFree: master.glutenFree,
    bio: master.bio,
    isGeneric: master.isGeneric,
    countsAsDrinkId: master.countsAsDrinkId || null,
    // Autres noms de la fiche : la recherche dans une carte (`entityNames`) trouve le produit par son nom alternatif, ses alias ou ses traductions.
    // `undefined` quand la fiche n'en a pas : rien n'est enregistré dans la carte d'un salon, et un ancien nom disparu de la fiche ne reste pas dans la copie.
    alternateName: master.alternateName || undefined,
    aliases: master.aliases && master.aliases.length > 0 ? master.aliases : undefined,
    translations: master.translations && master.translations.length > 0 ? master.translations : undefined,
  };
};

// Un produit de la carte d'un lieu dont la fiche du répertoire n'existe plus (supprimée) : recopié dans un salon, il y serait sans nom ni type. `fichesLues` =
// les identifiants des fiches lues pour cette carte ; quand aucune n'a été lue du tout (lecture échouée, ou pas encore finie), on ne peut rien juger : rien n'est
// ignoré, comme avant.
const isVenueItemWithoutFiche = (item, fichesLues) => fichesLues.size > 0 && !!item.fromDirectory && !!item.sourceDrinkId && !fichesLues.has(item.sourceDrinkId);

// La carte d'un lieu sans les produits dont la fiche du répertoire n'existe plus (voir isVenueItemWithoutFiche). `drinksDirectory` = les fiches lues pour cette carte.
// Sert aux écrans qui affichent la carte d'un lieu : un tel produit y apparaîtrait sans nom, dans « Non classé ».
export const venueMenuWithFiches = (venueMenu, drinksDirectory) => {
  const fichesLues = new Set((drinksDirectory || []).map((d) => d.id));
  return (Array.isArray(venueMenu) ? venueMenu : []).filter((d) => !isVenueItemWithoutFiche(d, fichesLues));
};

// Un produit d'une carte de salon relié au répertoire mais sans nom : recopié d'un lieu alors que sa fiche n'existait déjà plus (avant que la copie ignore ces
// produits). L'écran Commande ne le montre pas. Les produits d'un salon portent toujours leur nom (recopié de la fiche à l'ajout), donc le nom suffit à le repérer.
export const isMenuEntryWithoutFiche = (entry) => !!entry && !!entry.fromDirectory && !!entry.sourceDrinkId && !entry.name;

// La carte d'un lieu recopiée dans un salon (création du salon, changement de lieu) : chaque produit du répertoire reprend sa fiche (resolveMenuItem),
// avec un identifiant propre au salon. Un produit dont la fiche n'existe plus est IGNORÉ (voir isVenueItemWithoutFiche).
export const resolveVenueMenuForEvent = (venueMenu, drinksDirectory) =>
  venueMenuWithFiches(venueMenu, drinksDirectory).map((d) => ({ ...resolveMenuItem(d, drinksDirectory || []), id: `local-${Date.now()}-${Math.random()}` }));

// @Home — prépare « Je me sers » (fonction pure, testée à part). Renvoie : la nouvelle entrée de
// carte à ajouter au salon (null si ce produit existe déjà à ce volume et à ce type de service, ajouté
// par moi ou par quelqu'un d'autre), le verre à ranger dans event.homeDrinks, et la ligne de
// statistiques (round_orders : lieu @home, donc sans prix). drink_id est le vrai identifiant du
// catalogue. Le type de service (bouteille, canette, fût, verre ; vide = non défini) est gardé sur
// l'entrée de carte : le même produit au même volume mais servi autrement est une autre entrée.
// Un shot (`asShot`) est une entrée à part, comme dans la carte boissons d'un salon : même produit (type « Spiritueux »)
// avec `menuCategory: "Shots"` ; le même produit pris en spiritueux n'en reprend donc pas l'entrée, et inversement.
// Un produit servi en dérivé (Mazout, Tango… pour une bière, Coca, Tonic… pour un spiritueux : `variantCode`) : le dérivé se glisse dans l'identifiant du verre (« entrée::volume::codeDérivé », voir
// beerDerivatives.js) et la ligne de statistiques porte `variant_code` et l'énergie saisie pour CE produit et ce dérivé quand il y en a une (sinon celle du produit). Sans dérivé, rien ne change.
export const buildHomeServe = (event, source, { volumeCl = null, servingMode = "", asShot = false, variantCode: requestedVariant = null } = {}, me = {}) => {
  // Un verre pris en Shot n'a jamais de dérivé (celui d'un spiritueux ne concerne pas ses shots).
  const variantCode = asShot ? null : requestedVariant;
  const cl = volumeCl ?? null;
  const serving = servingMode || "";
  let entry = null;
  let vol = null;
  for (const d of event.menu || []) {
    if (!(d.fromDirectory && d.sourceDrinkId === source.id)) continue;
    if ((d.servingMode || "") !== serving) continue;
    if ((d.menuCategory === "Shots") !== !!asShot) continue;
    // Un verre en dérivé ne reprend qu'une entrée créée par « Je me sers » : le volume y est celui saisi par la personne, alors que celui d'une
    // entrée de la carte pourrait être remplacé par le volume du dérivé (voir withDerivative).
    if (variantCode && !d.homeServed) continue;
    const v = normalizeVolumes(d).find((x) => (x.cl ?? null) === cl);
    if (v) {
      entry = d;
      vol = v;
      break;
    }
  }
  let newEntry = null;
  if (!entry) {
    newEntry = resolveMenuItem(
      { id: `local-${Date.now()}-${Math.random()}`, fromDirectory: true, homeServed: true, sourceDrinkId: source.id, servingMode: serving, ...(asShot ? { menuCategory: "Shots" } : {}), volumes: [{ id: nextId(), cl, price: 0, isDefault: true }] },
      [source]
    );
    entry = newEntry;
    vol = newEntry.volumes[0];
  }
  const serveId = `home-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    newEntry,
    homeDrink: { id: serveId, code: me.code, name: me.name, drinkId: drinkIdWithVariant(`${entry.id}::${vol.id}`, variantCode), timestamp: Date.now() },
    order: {
      bibro_code: me.code,
      guest_name: null,
      drink_id: source.id,
      unit_price: null,
      unit_volume_cl: cl,
      unit_kcal_per_100ml: kcalPer100mlWithVariant(source.kcalPer100ml ?? entry.kcalPer100ml ?? null, source.id, variantCode),
      ...(variantCode ? { variant_code: variantCode } : {}),
    },
  };
};

// Applique / annule un « Je me sers » sur l'état du salon (fonctions pures, partagées avec les tests).
export const withHomeServe = (e, newEntry, homeDrink) => ({
  ...e,
  menu: newEntry && !(e.menu || []).some((d) => d.id === newEntry.id) ? [...(e.menu || []), newEntry] : e.menu,
  homeMenu: newEntry && !(e.homeMenu || []).some((d) => d.id === newEntry.id) ? [...(e.homeMenu || []), newEntry] : e.homeMenu || [],
  homeDrinks: [...(e.homeDrinks || []), homeDrink],
});
export const withoutHomeDrink = (e, serveId) => ({ ...e, homeDrinks: (e.homeDrinks || []).filter((h) => h.id !== serveId) });

// Fenêtre « Ajouter à la carte » (BibAtlas, nouvelle commande) : champs de saisie, fonctions pures partagées avec les tests.
// Un spiritueux dont la fiche a la case « Shot » cochée peut aussi être pris en shot ; `startsAsShot` dit s'il est « par défaut un Shot »
// (choix de la fiche). Les autres produits n'ont ni l'un ni l'autre : aucun choix Spiritueux / Shot ne leur est proposé.
export const canBeShot = (drink) => drink?.type === "Spiritueux" && !!drink?.servesAsShot;
export const startsAsShot = (drink) => canBeShot(drink) && !!drink?.defaultAsShot;
// Unité de la « quantité » d'un produit de la carte : les centilitres, sauf pour un snack dont la valeur (même champ `volumeCl`) est un poids en grammes.
export const volumeUnit = (type) => (type === "Snacks" ? "g." : "cl.");
// Nombre strictement positif, sinon null (valeur de fiche absente, à 0 ou illisible).
const positiveOrNull = (v) => {
  const n = Number(v);
  return v != null && Number.isFinite(n) && n > 0 ? n : null;
};
// Volume pré-rempli avec le volume par défaut de la fiche produit (« 33 », « 37,5 ») ; vide s'il n'y en a pas.
// En shot (`asShot`) : le volume par défaut du shot d'abord, puis celui du spiritueux s'il n'est pas renseigné.
export const defaultVolumeText = (drink, asShot = false) => {
  const n = (asShot ? positiveOrNull(drink?.defaultShotVolumeCl) : null) ?? positiveOrNull(drink?.defaultVolumeCl);
  return n != null ? String(n).replace(".", ",") : "";
};
// Type de service d'un produit ajouté depuis BibAtlas : mêmes choix, même ordre et mêmes libellés que « Next Drink » (@Home)
// et que le « Type de service par défaut » de la fiche produit. Clé vide = « Non défini ».
export const SERVING_MODE_OPTIONS = [
  ["bouteille", "Bouteille"],
  ["canette", "Canette"],
  ["fut", "On Tap"],
  ["verre", "Au verre"],
  ["pet", "PET"],
  ["brique", "Brique"],
  ["carton", "Carton"],
];
// Une clé connue est gardée telle quelle ; tout le reste (absent, inconnu, mal écrit) donne "" (« Non défini »).
export const safeServingMode = (raw) => (SERVING_MODE_OPTIONS.some(([key]) => key === raw) ? raw : "");
// Type de service pré-sélectionné : celui par défaut de la fiche produit (`defaultServingMode`), « Non défini » sinon.
// En shot (`asShot`) : celui par défaut du shot d'abord, puis celui du spiritueux s'il n'est pas renseigné.
export const defaultServingModeText = (drink, asShot = false) =>
  (asShot ? safeServingMode(drink?.defaultShotServingMode) : "") || safeServingMode(drink?.defaultServingMode);
// Ne garde que des chiffres et UN séparateur décimal (virgule ou point), `max` caractères au plus.
export const sanitizeDecimalText = (raw, max = 6) => {
  let out = "";
  let hasSeparator = false;
  for (const ch of String(raw ?? "")) {
    if (ch >= "0" && ch <= "9") out += ch;
    else if ((ch === "," || ch === ".") && !hasSeparator) {
      hasSeparator = true;
      out += ch;
    }
  }
  return out.slice(0, max);
};
// Ne garde que des chiffres (nombre de jetons), `max` caractères au plus.
export const sanitizeDigitsText = (raw, max = 3) => String(raw ?? "").replace(/\D/g, "").slice(0, max);
// Texte saisi (virgule ou point) → nombre strictement positif, sinon null (volume : « pas défini »).
export const parsePositiveText = (raw) => {
  const n = parseFloat(String(raw ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};
// Texte saisi → prix en euros (0 si vide ou illisible, jamais négatif).
export const parsePriceText = (raw) => {
  const n = parseFloat(String(raw ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
// Flèches du nombre de jetons : +1 / −1, jamais en dessous de 0 (ni au-dessus de 999). Renvoie le nouveau texte.
export const stepTokens = (raw, delta) => String(Math.min(999, Math.max(0, (parseInt(raw, 10) || 0) + delta)));
// Texte saisi → nombre entier de jetons (0 si vide ou illisible).
export const parseTokensText = (raw) => Math.min(999, Math.max(0, parseInt(raw, 10) || 0));

// Photo d'un check rangée dans le salon : seule une adresse du bucket BibaPulse (https, dossier « pulse-photos »,
// 300 caractères au plus, sans espace, « ? », « # » ni « .. » — les règles du serveur pour une photo BibaPulse)
// est gardée et affichée ; toute autre valeur donne null. Fonction pure, partagée avec les tests.
export const safePulsePhotoUrl = (url) =>
  typeof url === "string" && url.length <= 300 && url.startsWith("https://") && url.includes("/pulse-photos/") && !/[\s?#]/.test(url) && !url.includes("..") ? url : null;

// Un check fait dans le salon (écran Drink Check) : rangé dans event.drinkChecks pour que l'onglet Pulse du salon
// le montre à tout le monde — { id, code, name, drinkId, drinkName, rating, comment, photoUrl, at }. rating : la
// note du check (nombre) ou null ; comment : le commentaire ou null ; photoUrl : la photo du check (voir
// safePulsePhotoUrl) ou null. Une note qui n'est pas un nombre, un commentaire vide ou fait d'espaces : null.
// Fonction pure, partagée avec les tests.
export const buildDrinkCheck = ({ id, code, name, drinkId, drinkName, rating, comment, photoUrl, at }) => ({
  id,
  code: code || null,
  name: name || "",
  drinkId: drinkId || null,
  drinkName: drinkName || "Boisson",
  rating: typeof rating === "number" && Number.isFinite(rating) ? rating : null,
  comment: typeof comment === "string" && comment.trim() ? comment.trim() : null,
  photoUrl: safePulsePhotoUrl(photoUrl),
  at,
});
export const withDrinkCheck = (e, check) => ({ ...e, drinkChecks: [...(e.drinkChecks || []), check] });

// Changer de lieu dans les réglages de la session. La carte du salon est remplacée par celle du
// nouveau lieu (vide pour @Home / @Event), SAUF que la carte @Home — les produits pris en « Je me
// sers » — est mémorisée en quittant @Home et rétablie en y revenant : sans cela, les verres déjà
// bus perdaient leur nom et leurs kcal. `venueMenu` : la carte déjà résolue du nouveau lieu.
const mergeById = (a, b) => [...(a || []), ...(b || []).filter((d) => !(a || []).some((x) => x.id === d.id))];
export const withVenueChange = (e, { mode, currency, jetonUnitValue, selectedVenueId, venueMenu }) => {
  const toHome = selectedVenueId === "@home";
  // Un ancien salon @Home n'a pas encore de carte mémorisée : sa carte actuelle EST la carte @Home.
  const homeMenu = e.isHome ? mergeById(e.homeMenu, e.menu) : e.homeMenu || [];
  return {
    ...e,
    mode,
    currency,
    jetonUnitValue,
    venueId: toHome ? null : selectedVenueId || null,
    isHome: toHome,
    menu: toHome ? homeMenu : venueMenu || [],
    homeMenu,
  };
};

// Un salon @Home (chez soi) ou @Event (hors d'un lieu) n'a pas de photo de lieu : son rond de
// profil porte un picto à lui (voir SalonAvatar) au lieu du « B » Bibamus par défaut.
// Renvoie "home", "event" ou null (salon ordinaire, lié ou non à un vrai lieu).
export const salonSpecialPlace = (event) => (event?.isHome ? "home" : event?.venueId === "@event" ? "event" : null);

// Écran « Réglages de la session » : choisir un lieu applique la même règle qu'à la création du
// salon — @Home = Mode LIBER (open bar, en euros : chacun boit ce qu'il y a, pas de prix) ;
// quitter @Home, c'est revenir au Mode ORBIS (tournées). Tout autre changement de lieu laisse le
// mode et la monnaie tels que la personne les a réglés. Renvoie { eventMode, currency, venueId }.
export const settingsAfterPlacePick = ({ eventMode, currency, venueId }, pickedId) => {
  const next = pickedId === venueId ? null : pickedId;
  if (next === "@home") return { eventMode: "openbar", currency: "euro", venueId: next };
  if (venueId === "@home") return { eventMode: "tournees", currency, venueId: next };
  return { eventMode, currency, venueId: next };
};

// ------------------------------------------------------------
// Lignes de statistiques (round_orders) d'un salon : une tournée, ou un verre pris hors tournée.
//
// Un identifiant de commande est le plus souvent COMPOSÉ « entréeId::volumeId » (voir flattenMenu) :
// il faut donc le résoudre avec findMenuEntryById, jamais avec un simple menu.find(d => d.id === …),
// qui ne trouve rien — les lignes partaient alors sans produit, sans prix, sans volume ni calories.
// drink_id doit être le vrai identifiant du catalogue (drinks_directory), jamais l'id local de la carte
// du salon ; une entrée qui ne vient pas du répertoire n'a pas de produit à compter (drink_id NULL).
// ------------------------------------------------------------
const statsRowFor = (drink) => ({
  drink_id: drink?.fromDirectory && drink?.sourceDrinkId ? drink.sourceDrinkId : null,
  unit_price: drink?.price ?? null,
  unit_volume_cl: drink?.volumeCl ?? null,
  unit_kcal_per_100ml: drink?.kcalPer100ml ?? null,
  // Le dérivé (Mazout, Tango…) n'est écrit que s'il y en a un : pour les statistiques le verre reste le produit de base.
  ...(drink?.variantCode ? { variant_code: drink.variantCode } : {}),
});

// Une ligne par verre commandé dans la tournée. Chaque participant est résolu vers son vrai compte
// Bibax quand il en a un (via son code), sinon seulement son prénom (invité sans compte).
export const roundOrderRows = (menu, orders, friends) =>
  (orders || []).map((o) => {
    const friend = (friends || []).find((f) => f.id === o.friendId);
    return {
      bibro_code: friend?.code || null,
      guest_name: friend?.code ? null : friend?.name || null,
      ...statsRowFor(findMenuEntryById(menu || [], o.drinkId)),
    };
  });

// Identifiant de « tournée » propre à un verre pris hors tournée : record_round_orders refuse deux fois le
// même, et c'est ce qui permet de retirer ce verre seul (delete_round_orders) si on se trompe de tap.
export const personalRoundId = (orderId) => `perso-${orderId}`;

// Le verre que JE prends hors tournée : une ligne à mon nom, sans prix (reçu gratuitement), qui compte
// comme une vraie consommation. Rien à enregistrer sans compte Bibax ni produit du répertoire.
export const personalDrinkRecord = (event, orderId, drinkId, myBibroCode) => {
  if (!myBibroCode) return null;
  const row = statsRowFor(findMenuEntryById(event.menu || [], drinkId));
  if (!row.drink_id) return null;
  return { roundId: personalRoundId(orderId), order: { bibro_code: myBibroCode, guest_name: null, ...row, unit_price: null } };
};

export const computeMissingVenueItems = (event, venue, drinksDirectory) => {
  if (!venue || !venue.menu) return [];
  const fichesLues = new Set((drinksDirectory || []).map((d) => d.id));
  return venue.menu
    // Un produit dont la fiche n'existe plus n'est pas « à ajouter à la session » : il arriverait sans nom (voir isVenueItemWithoutFiche).
    .filter((vItem) => !isVenueItemWithoutFiche(vItem, fichesLues))
    .map((vItem) => resolveMenuItem(vItem, drinksDirectory))
    .filter((vItem) => !event.menu.some((eItem) => normalizeForSearch(eItem.name) === normalizeForSearch(vItem.name)));
};

export const formatMoney = (value, currency) => {
  if (currency === "jeton") {
    const n = Math.round(value * 10) / 10;
    return `${n % 1 === 0 ? formatCount(n) : n.toFixed(1)} jeton${n !== 1 ? "s" : ""}`;
  }
  return `${formatDecimal(value, 2)} €`;
};

// Accord grammatical basé sur le genre déclaré — "male"/"female" donnent l'accord classique,
// tout le reste (non-binaire, gender fluid, autre, non précisé, ou absent) garde l'écriture
// inclusive comme choix neutre par défaut.
export const genderAgree = (gender, masculine, feminine, neutral = `${masculine}·${feminine.slice(masculine.length)}`) => {
  if (gender === "male") return masculine;
  if (gender === "female") return feminine;
  return neutral;
};

// Reproduit exactement le format des clés de COUNTRY_ISO_CODES (minuscule, sans accent,
// tirets/apostrophes/espaces remplacés par un underscore) — pour retrouver le vrai nom
// correctement capitalisé (depuis COUNTRIES) à partir d'un code ISO détecté.
export const slugifyCountryName = (name) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-'\s]/g, "_");

export const drinkTypeLabel = (type) => {
  if (type === "Bières") return "Bières & Cidres";
  if (type === "Vins & bulles") return "Vins & Bulles";
  if (type === "Softs & eaux") return "Softs & Eaux";
  return type;
};

export const isAlcoholicDrink = (drink) => {
  if (!drink) return false;
  if (typeof drink.abv === "number") return drink.abv > 0.5;
  if (NON_ALCOHOLIC_DRINK_TYPES.includes(drink.type)) return false;
  if (drink.type === "Cocktails / Mocktails") return false;
  return true;
};

// Label « Authentic Trappist Product (ATP) » : c'est une caractéristique du produit, créée dans la liste « Caractéristiques &
// labels » de la gestion (le 2026-10-30). Son code a été généré par la gestion à partir du nom et ne change pas si le nom est modifié.
export const ATP_CHARACTERISTIC_CODE = "perso_authentic_trappist_product_atp";
export const isAtpDrink = (drink) => Array.isArray(drink?.characteristics) && drink.characteristics.includes(ATP_CHARACTERISTIC_CODE);

// Paliers d'alcool montrés en pastille sur les produits (jamais sur les produits « naturellement » sans alcool) :
//   0.0 exactement     → « 0.0% »
//   de 0,1 à 0,5 inclus → « Alcohol free » (sans alcool au sens belge, mais pas 0.0)
//   de 0,6 à 3,0 inclus → « Alcohol low »
//   au-delà de 3,0 ou degré inconnu → aucune pastille.
// Les seuils collent à isAlcoholicDrink (0,5 % reste « sans alcool », > 0,5 % est alcoolisé).
// `key` sert aussi de « kind » au filtre de l'Annuaire (étiquette p_tag_kind côté base).
export const ALCOHOL_TIER_BADGES = {
  zero: { key: "zero", label: "0.0%", title: "0,0 % d'alcool" },
  free: { key: "alcoholFree", label: "Alcohol free", title: "Alcohol free (0,1 à 0,5 % ABV)" },
  low: { key: "alcoholLow", label: "Alcohol low", title: "Alcohol low (0,6 à 3,0 % ABV)" },
};
export function getAlcoholTierBadge(abv) {
  const n = typeof abv === "string" ? parseFloat(abv) : abv;
  if (typeof n !== "number" || n < 0) return null; // NaN et l'infini ne tombent dans aucun palier ci-dessous
  if (n === 0) return ALCOHOL_TIER_BADGES.zero;
  if (n <= 0.5) return ALCOHOL_TIER_BADGES.free;
  if (n <= 3.0) return ALCOHOL_TIER_BADGES.low;
  return null;
}

// « Softs & Eaux » et « Boissons chaudes » : sans alcool par définition, sauf la sous-catégorie « Hot Mix » des Boissons chaudes (Irish Coffee
// et autres boissons chaudes alcoolisées), qui garde son affichage habituel. Les anciens produits de ces catégories, encodés avant la refonte
// des fiches, ont un degré à 0 (les nouveaux n'en ont pas) : ce 0 ne s'affiche pas, ni en « 0.0% ABV » ni en pastille « 0.0% » (DrinkDisplay
// n'affiche déjà aucune pastille d'alcool pour ces catégories). Un degré au-dessus de 0 (rare) reste affiché. Les autres catégories sont inchangées.
// `drink` : un produit du répertoire ou une entrée de carte déjà résolue (resolveMenuItem), qui porte `type`, `beverageSubtype` et `abv`.
const isAlcoholFreeByDefinition = (drink) =>
  drink?.type === "Softs & Eaux" || (drink?.type === "Boissons chaudes" && drink?.beverageSubtype !== "hot_mix");
export const displayedAbv = (drink) => {
  const n = drink?.abv;
  if (n == null) return null;
  return isAlcoholFreeByDefinition(drink) && !(n > 0) ? null : n;
};
// La pastille d'alcool (0.0 % / Alcohol free / Alcohol low) d'un produit : aucune pour ces catégories (Hot Mix excepté).
export const displayedAlcoholTier = (drink) => (isAlcoholFreeByDefinition(drink) ? null : getAlcoholTierBadge(drink?.abv));


export function drinkSummaryParts(d, includeType = true) {
  const abvText = d.abv != null ? `${d.abv.toFixed(1)}% ABV` : null;
  const producer = d.brewery || null; // brasserie/producteur specifically — not the brand, usually already in the title

  let parts;
  if (d.isGeneric) {
    parts = [abvText, "Produit générique"];
  } else {
    switch (d.type) {
      case "Bières & Cidres":
        parts = [abvText, producer];
        break;
      case "Vins & Bulles":
        parts = [abvText, producer];
        break;
      case "Spiritueux":
        parts = [abvText];
        break;
      case "Cocktails / Mocktails":
        parts = [abvText, producer];
        break;
      case "Softs & Eaux":
        parts = [producer];
        break;
      case "Boissons chaudes":
        parts = d.abv != null && d.abv > 0 ? [abvText] : [];
        break;
      case "Snacks":
        parts = [d.snackType || null, d.weightG != null ? `${formatQuantity(d.weightG)} g.` : null];
        break;
      default:
        parts = [abvText, d.brand || d.brewery || null];
    }
  }

  return [includeType && d.type ? drinkTypeLabel(d.type) : null, ...parts].filter(Boolean);
}

export function drinkSummaryLine(d, includeType = true) {
  return drinkSummaryParts(d, includeType).join(" · ");
}

export const normalizeForDuplicateCheck = (name) => (name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

export const ensureLeafletLoaded = (onReady, onError) => {
  if (window.L) {
    onReady();
    return;
  }
  if (!document.getElementById("leaflet-css")) {
    const cssLink = document.createElement("link");
    cssLink.id = "leaflet-css";
    cssLink.rel = "stylesheet";
    cssLink.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css";
    document.head.appendChild(cssLink);
  }
  const existing = document.getElementById("leaflet-js");
  if (existing) {
    existing.addEventListener("load", onReady);
    if (onError) existing.addEventListener("error", onError);
    return;
  }
  const script = document.createElement("script");
  script.id = "leaflet-js";
  script.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js";
  script.onload = onReady;
  script.onerror = onError || null;
  document.body.appendChild(script);
};

export const formatDDMMYYYY = (timestamp) => {
  if (!timestamp) return "";
  const d = new Date(timestamp);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

// Date avec le jour de la semaine en toutes lettres devant : « mercredi 14/02/2024 ».
export const formatWeekdayDDMMYYYY = (timestamp) => {
  if (!timestamp) return "";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return "";
  const weekday = new Intl.DateTimeFormat("fr-BE", { weekday: "long" }).format(d);
  return `${weekday} ${formatDDMMYYYY(timestamp)}`;
};

export const formatDrinkFieldValue = (field, value) => {
  if (field === "glutenFree" || field === "bio" || field === "isGeneric") return value ? "Oui" : "Non";
  if (value === null || value === undefined || value === "") return "—";
  if (field === "kcalPer100ml") return `${value} kcal`;
  if (field === "abv") return `${value.toFixed(1)}%`;
  if (field === "volumeCl") return `${formatQuantity(value)} cl.`;
  if (field === "weightG") return `${formatQuantity(value)} g.`;
  if (field === "averagePrice") return `${String(value).replace(".", ",")} €`;
  if (field === "servingMode") return SERVING_MODE_LABELS[value] || value;
  if (field === "beerTags") return Array.isArray(value) && value.length ? value.join(", ") : "—";
  return String(value);
};

// Le champ WhatsApp est saisi côté plateforme de gestion comme un numéro de téléphone
// (indicatif + numéro, ex. "+32 470123456"), pas comme une URL. On construit ici le vrai
// lien wa.me en ne gardant que les chiffres, pour que le clic ouvre WhatsApp plutôt que
// de tenter de charger "+32 470123456" comme une adresse web.
export const buildWhatsAppLink = (value) => {
  if (!value) return "";
  const digitsOnly = value.replace(/\D/g, "");
  if (!digitsOnly) return "";
  return `https://wa.me/${digitsOnly}`;
};

export const normalizeUrl = (url) => {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) return trimmed;
  return `https://${trimmed}`;
};

export const mapsUrlFor = (venue) => {
  const query = formatAddress(venue) || venue.name;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
};


export const buildAlcoholDaysMap = (events, manualAlcoholFreeDays = []) => {
  const map = {};
  events.forEach((ev) => {
    (ev.personalOrders || []).forEach((o) => {
      const drink = (ev.menu || []).find((d) => d.id === o.drinkId);
      if (!drink || !o.timestamp) return;
      const dateKey = new Date(o.timestamp).toISOString().slice(0, 10);
      if (isAlcoholicDrink(drink)) map[dateKey] = true;
      else if (!(dateKey in map)) map[dateKey] = false;
    });
  });
  // Manual check-ins fill the real gap: no event that day doesn't mean "unknown", it usually
  // means "didn't go out" — but only the person can confirm that, and real order data always
  // wins if the two ever disagree.
  manualAlcoholFreeDays.forEach((dateKey) => {
    if (map[dateKey] !== true) map[dateKey] = false;
  });
  return map;
};

export const realMoneySpentFor = (ev) => {
  const eventTip = ev.tip || 0;
  const roundTips = (ev.rounds || []).reduce((s, r) => s + (r.tip || 0), 0);
  const tip = eventTip + roundTips;
  if (ev.currency === "euro") {
    return (ev.finalTotal != null ? ev.finalTotal : ev.rounds.reduce((s, r) => s + r.total, 0)) + tip;
  }
  const purchased = (ev.ticketPurchases || []).filter((p) => !p.carriedOver).reduce((s, p) => s + p.quantity, 0);
  return purchased * (ev.jetonUnitValue || 0) + tip;
};

// « Ta part » d'une soirée (fiche d'une soirée de Mon Historique) : la valeur de MES verres en tournée, au prix de la carte, quel que soit celui qui a payé
// — la même logique que les statistiques (lignes `round_orders` à mon code, `roundOrderRows`). On reconnaît mes verres au code Bibax de l'ami de tournée
// (jamais à « self » : dans une tournée lancée par quelqu'un d'autre, « self » désigne cette autre personne). Ne comptent pas : les tournées offertes
// (par un lieu ou un tiers), les verres hors tournée et ceux pris chez soi (sans prix), ni les pourboires. Sans compte Bibax, 0.
export const myShareOfEvent = (ev, myBibroCode) => {
  if (!myBibroCode) return 0;
  let sum = 0;
  (ev.rounds || []).forEach((r) => {
    if (r.offeredBy) return;
    const me = (r.friends || []).find((f) => f.code === myBibroCode);
    if (!me) return;
    (r.orders || []).forEach((o) => {
      if (o.friendId === me.id) sum += findMenuEntryById(ev.menu || [], o.drinkId)?.price ?? 0;
    });
  });
  return Math.round(sum * 100) / 100;
};

export const realMoneySpentSince = (ev, cutoffDate) => {
  if (!cutoffDate) return realMoneySpentFor(ev);
  const passes = (ts) => ts != null && ts >= cutoffDate;
  const roundTips = (ev.rounds || []).filter((r) => passes(r.timestamp)).reduce((s, r) => s + (r.tip || 0), 0);
  const eventTip = passes(ev.createdAt) ? ev.tip || 0 : 0;
  if (ev.currency === "euro") {
    // finalTotal is a single override with no per-contribution timestamp of its own — only usable
    // if the event itself is new enough; otherwise fall back to individually-timestamped rounds.
    const base =
      ev.finalTotal != null
        ? passes(ev.createdAt)
          ? ev.finalTotal
          : 0
        : (ev.rounds || []).filter((r) => passes(r.timestamp)).reduce((s, r) => s + r.total, 0);
    return base + roundTips + eventTip;
  }
  const purchased = (ev.ticketPurchases || []).filter((p) => !p.carriedOver && passes(p.timestamp)).reduce((s, p) => s + p.quantity, 0);
  return purchased * (ev.jetonUnitValue || 0) + roundTips + eventTip;
};

export const computeCurrentStreak = (alcoholDaysMap, wantAlcohol) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (alcoholDaysMap[key] === wantAlcohol) streak++;
    else break;
  }
  return streak;
};

export const computeLongestAlcoholFreeStreak = (alcoholDaysMap) => {
  const freeDates = Object.keys(alcoholDaysMap)
    .filter((k) => alcoholDaysMap[k] === false)
    .sort();
  let longest = 0;
  let current = 0;
  let prevDate = null;
  freeDates.forEach((key) => {
    const d = new Date(key + "T00:00:00");
    if (prevDate) {
      const dayDiff = Math.round((d - prevDate) / 86400000);
      current = dayDiff === 1 ? current + 1 : 1;
    } else {
      current = 1;
    }
    longest = Math.max(longest, current);
    prevDate = d;
  });
  return longest;
};

export const formatMemberSince = (timestamp) => {
  if (!timestamp) return "";
  const d = new Date(timestamp);
  return `${MONTH_NAMES_FR[d.getMonth()]} ${d.getFullYear()}`;
};


export const formatSharedBirthDate = (value) => {
  if (!value) return "";
  if (value.startsWith("--")) {
    // "--MM-DD" splits to ["", "", "MM", "DD"] because of the leading double dash.
    const parts = value.split("-");
    const mm = parseInt(parts[2], 10);
    const dd = parseInt(parts[3], 10);
    if (!mm || !dd) return value;
    return `${dd} ${MONTH_NAMES_FR[mm - 1]}`;
  }
  try {
    const d = new Date(value + "T00:00:00");
    return `${d.getDate()} ${MONTH_NAMES_FR[d.getMonth()]} ${d.getFullYear()}`;
  } catch {
    return value;
  }
};

export const computeAgeFromBirthDate = (isoDate) => {
  if (!isoDate || isoDate.startsWith("--")) return null;
  try {
    const birth = new Date(isoDate + "T00:00:00");
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const hadBirthdayThisYear = today.getMonth() > birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());
    if (!hadBirthdayThisYear) age--;
    return age >= 0 ? age : null;
  } catch {
    return null;
  }
};
export const computeDrinkDiff = (original, submitted) => {
  const diff = {};
  Object.keys(DRINK_FIELD_LABELS).forEach((field) => {
    const before = original[field];
    const after = submitted[field];
    const same = Array.isArray(before) || Array.isArray(after) ? JSON.stringify(before || []) === JSON.stringify(after || []) : (before ?? "") === (after ?? "");
    if (!same) diff[field] = after;
  });
  return diff;
};

// Garantit qu'un événement a toujours tous les champs attendus, même si l'objet vient d'une
// ancienne sauvegarde (stockage local, ou salon Supabase) créée avant que ces champs existent —
// évite un plantage à l'affichage plutôt que de devoir corriger chaque lecture individuellement.
export const normalizeEvent = (e) => ({
  ...e,
  menu: e.menu || [],
  rounds: e.rounds || [],
  knownFriends: e.knownFriends || [],
  personalOrders: e.personalOrders || [],
  homeDrinks: e.homeDrinks || [],
  drinkChecks: e.drinkChecks || [],
  homeMenu: e.homeMenu || [],
  ticketPurchases: e.ticketPurchases || [],
  participants: e.participants || [],
  playlist: e.playlist || [],
  spotifyPlaylistId: e.spotifyPlaylistId || null,
  spotifyPlaylistUrl: e.spotifyPlaylistUrl || null,
  nowPlayingUri: e.nowPlayingUri || null,
  nowPlayingTrack: e.nowPlayingTrack || null,
  playedUris: e.playedUris || [],
  djCode: e.djCode || null,
  bibaBob: e.bibaBob || {},
  pot: e.pot || null,
  splitParticipants: e.splitParticipants || null,
  finalTotal: e.finalTotal != null ? e.finalTotal : null,
  tip: e.tip || 0,
  jetonUnitValue: e.jetonUnitValue || 0,
  closed: !!e.closed,
  paused: !!e.paused,
  isHome: !!e.isHome,
  salonCode: e.salonCode || null,
  // Rejette les échos temps réel plus anciens que ce qu'on a déjà en local — sans ça, notre
  // propre écriture qui revient via l'abonnement au salon peut écraser une action plus récente
  // encore en train de se propager (ex. cliquer "Payer" ne marche pas du premier coup).
  updatedAt: e.updatedAt || 0,
});

export const formatDuration = (startMs, endMs) => {
  if (!startMs || !endMs || endMs < startMs) return "";
  const totalMinutes = Math.round((endMs - startMs) / 60000);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m}`;
};

// Vraie préparation pour le jour où l'app sera vraiment traduite (elle ne l'est pas encore —
// aujourd'hui, tout le texte de l'interface reste en dur en français) : dès que app_language
// sera vraiment exploité quelque part, cette vraie fonction résout le vrai nom à afficher pour
// une vraie fiche (lieu/produit/marque/producteur), en préférant sa vraie traduction dans la
// vraie langue active de l'utilisateur si elle existe, sinon son vrai nom par défaut.
// appLanguageCode est le vrai code court stocké sur le profil (ex. "nl"), pas le vrai label
// complet utilisé dans translations[].lang (ex. "Néerlandais") — ces vraies 2 listes ne sont
// pas encore alignées (app_language n'a que 4 langues, translations en propose 9, et l'anglais
// y est distingué UK/US) : le mapping ci-dessous fait le vrai lien entre les deux.
const APP_LANGUAGE_CODE_TO_TRANSLATION_LABEL = {
  fr: "Français",
  nl: "Néerlandais",
  de: "Allemand",
  en: ["Anglais (UK)", "Anglais (US)"], // pas de vrai distinction UK/US côté app_language — UK d'abord par défaut
};

export function displayName(entity, appLanguageCode) {
  if (!entity) return "";
  const target = APP_LANGUAGE_CODE_TO_TRANSLATION_LABEL[appLanguageCode];
  if (!target || !entity.translations || entity.translations.length === 0) return entity.name;
  const candidates = Array.isArray(target) ? target : [target];
  for (const label of candidates) {
    const match = entity.translations.find((t) => t.lang === label && t.value?.trim());
    if (match) return match.value;
  }
  return entity.name;
}

// Vraie normalisation de recherche — pour retrouver une fiche même sans taper le vrai nom
// exact (accents, tirets, abréviations courantes). Reproduit côté client la vraie même vraie
// logique que la vraie colonne search_text calculée en base (voir migration SQL dédiée), pour
// que les vraies recherches purement locales (déjà en mémoire) se comportent pareil que les
// vraies recherches côté serveur.
export function normalizeSearchText(str) {
  if (!str) return "";
  return foldSpecialLetters(str.toLowerCase())
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // accents (Jägermeister → jagermeister) ; lettres collées déjà traitées (Œufs → oeufs)
    .replace(SEPARATORS_RE, " ") // tirets/apostrophes, droits ou typographiques → espace (Belle-Vue → belle vue)
    .replace(/\./g, "") // points (St. → St)
    .replace(/\bsainte\b/g, "ste")
    .replace(/\bsaint\b/g, "st") // Saint ↔ St
    .replace(/\s+/g, " ")
    .trim();
}

// Distance à vol d'oiseau, en mètres, entre deux points (latitude / longitude en degrés) : formule de haversine. Rend null si une coordonnée manque.
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const nums = [lat1, lng1, lat2, lng2].map((v) => (v === null || v === undefined || v === "" ? NaN : Number(v)));
  if (nums.some((v) => !Number.isFinite(v))) return null;
  const [a1, o1, a2, o2] = nums;
  const rad = Math.PI / 180;
  const dLat = (a2 - a1) * rad;
  const dLng = (o2 - o1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a1 * rad) * Math.cos(a2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Les shops les plus proches d'un point : seuls les magasins qui ont une position comptent (une boutique en ligne n'en a pas), dans le rayon donné (en mètres),
// du plus proche au plus éloigné, `limit` au plus. Chaque shop rendu porte `distanceMeters`. Le calcul se fait dans l'appareil à partir de la liste déjà chargée.
export function nearestShops(shops, lat, lng, radiusMeters = 3000, limit = 8) {
  return (shops || [])
    .filter((s) => s.hasStore)
    .map((s) => ({ ...s, distanceMeters: distanceMeters(lat, lng, s.lat, s.lng) }))
    .filter((s) => s.distanceMeters !== null && s.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

// Forme longue d'un texte déjà passé dans normalizeSearchText : les mots entiers « st » et « ste » redeviennent « saint » et « sainte » (même règle que la
// fonction `bibamus_normalize_search_text_long` de la base).
export const expandSaintAbbreviations = (normalized) => (normalized || "").replace(/\bste\b/g, "sainte").replace(/\bst\b/g, "saint");

// Version « compacte » d'un texte déjà passé dans normalizeSearchText : sans espaces ni ponctuation, pour retrouver « Hendrick's » en tapant « Hendricks »
// ou « Belle-Vue » en tapant « Bellevue ». Même ensemble de caractères que la colonne `search_compact` de `drinks_directory` (`regexp_replace` sur
// `search_text`, voir docs/DATABASE.md), plus « » “ ” „ que `unaccent` ramène à << >> ou " côté base. Les lettres, les chiffres et toutes les écritures non
// latines restent.
export const compactSearchText = (normalized) => (normalized || "").replace(/[\s"',;:!?(){}[\]/\\&+*#@%=|<>~^$_«»“”„-]/g, "");

// ------------------------------------------------------------------------------------------------------------------------------------------
// Recherche commune à TOUTES les barres de recherche de l'app (produits, marques, producteurs, lieux, Bibax, BibaClubs) : une seule règle.
//   - Chaque MOT tapé doit se retrouver dans la fiche, dans n'importe quel ordre (« dupont jean » trouve « Jean Dupont »).
//   - Accents, ligatures, majuscules, apostrophes, tirets, points et espaces ne comptent pas (« oeufs » trouve « Œufs », « Hendricks » trouve
//     « Hendrick's », « Bellevue » trouve « Belle-Vue », « jager meister » trouve « Jägermeister »).
// Côté base, les fonctions de recherche appliquent la même règle (colonne `search_compact`, voir docs/DATABASE.md).
// ------------------------------------------------------------------------------------------------------------------------------------------

// Les mots de la saisie, prêts à être cherchés dans un texte compact : « Hendrick's Gin » → ["hendrick", "s", "gin"]. Chaque mot est normalisé puis
// compacté ; un mot qui n'est que de la ponctuation disparaît. Liste vide = rien d'exploitable dans la saisie.
export const searchTokens = (query) =>
  normalizeSearchText(query)
    .split(" ")
    .map(compactSearchText)
    .filter(Boolean);

// Fabrique le test d'une barre de recherche. `const matches = makeSearchMatcher(saisie)` puis `matches(nom, ...alias, traductions)` : vrai si chaque mot
// tapé se retrouve dans l'ensemble de ces textes (chaînes, tableaux ou valeurs vides acceptés). Saisie vide = tout correspond ; saisie sans lettre ni chiffre
// (rien que de la ponctuation) = rien ne correspond, comme dans BibAtlas.
export function makeSearchMatcher(query) {
  const typed = (query || "").trim();
  if (!typed) return () => true;
  const tokens = searchTokens(typed);
  if (tokens.length === 0) return () => false;
  return (...texts) => {
    const normalized = normalizeSearchText(texts.flat(Infinity).filter(Boolean).join(" "));
    // Deux formes du texte, comme les colonnes `search_text` / `search_compact` de la base (Mehdi, 2026-11-19) : la courte (« taverne st pierre »),
    // puis la longue (« taverne saint pierre ») quand elle diffère. Un mot tapé se retrouve dans l'une ou l'autre : « sain », encore incomplet,
    // trouve « Saint-Pierre », et « sain » trouve aussi « St-Pierre ». Les mots tapés, eux, restent en forme courte (« saint » → « st »).
    const longForm = expandSaintAbbreviations(normalized);
    const haystack = compactSearchText(normalized) + (longForm === normalized ? "" : compactSearchText(longForm));
    return tokens.every((token) => haystack.includes(token));
  };
}

// Classement des résultats d'une recherche, du plus précis au moins précis : 0 = la saisie se retrouve telle quelle (mots côte à côte, dans l'ordre),
// 1 = tous les mots sont là, séparés ou dans un autre ordre, 2 = il a fallu ignorer les espaces et la ponctuation (« Hendricks » pour « Hendrick's »).
// `searchText` est la colonne `search_text` de la fiche (déjà normalisée par la base).
export function searchRank(query, searchText) {
  // `unaccent` de la base écrit les guillemets « » comme << >> et les guillemets “ ” „ comme " dans `search_text` : on fait de même sur la saisie.
  const q = normalizeSearchText(query).replace(/«/g, "<<").replace(/»/g, ">>").replace(/[“”„]/g, '"');
  const text = (searchText || "").replace(/\s+/g, " "); // la base ne fusionne pas les espaces (« Coca - Cola » → « coca   cola »)
  if (q && text.includes(q)) return 0;
  const words = q.split(" ").filter(Boolean);
  if (words.length > 0 && words.every((word) => text.includes(word))) return 1;
  return 2;
}

// « @nom » tapé dans une barre de recherche : rend le nom SANS le « @ » (pour lookupUsername), ou null
// si la saisie ne commence pas par « @ » ou n'a rien après. Une saisie normale n'est jamais touchée.
export const usernameFromQuery = (text) => {
  const t = (text || "").trim();
  if (!t.startsWith("@")) return null;
  return t.slice(1).trim() || null;
};

// Un compteur à l'écran (nombre de Bibax, de checks, de produits, d'avis, de réactions…) : un entier de 1 000 ou plus prend le point comme séparateur
// de milliers (9.999 ; décision de Mehdi, 2026-11-18). Tout autre texte ou nombre (« … », une quantité à virgule) est rendu tel quel.
export function formatCount(n) {
  if (typeof n !== "number" || !Number.isInteger(n)) return n;
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Une quantité à l'écran (kcal, volume en cl, poids en g.) : même règle que formatCount (décision de Mehdi, 2026-11-18 : « aussi sur les quantités ») — un entier de 1 000 ou plus prend le point
// de milliers (1.250 kcal) ; un décimal prend la virgule (37,5), comme les écrans qui l'écrivaient déjà avec `String(x).replace(".", ",")`.
export function formatQuantity(n) {
  if (typeof n === "number" && Number.isInteger(n)) return formatCount(n);
  return String(n).replace(".", ",");
}

// Un montant en euros avec ses centimes : le point sépare les milliers et la virgule les centimes (1.234,50), comme formatMoney.
export function formatDecimal(n, decimals = 2) {
  const [int, dec] = n.toFixed(decimals).split(".");
  const withThousands = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return dec ? `${withThousands},${dec}` : withThousands;
}

// Le texte du nombre de Bibax en commun, le même partout (Mehdi, 2026-11-18 : à 0, on l'écrit au lieu de ne rien afficher).
export const mutualLabel = (n) => `${n} Bibax en commun`;


// Le code pays à 2 lettres (« be ») d'un pays de profil. Le profil enregistre le LIBELLÉ (« Belgique »), alors que COUNTRY_ISO_CODES est rangé par code interne (« belgique », « pays_bas ») :
// on passe par `slugifyCountryName`, qui fabrique ce code depuis le libellé. null si le pays est vide ou inconnu.
export function countryIsoOf(country) {
  const label = String(country || "").trim();
  if (!label) return null;
  return COUNTRY_ISO_CODES[label] || COUNTRY_ISO_CODES[slugifyCountryName(label)] || null;
}

// Ce qui identifie la commune dont la position est enregistrée (« malmedy|Belgique ») : la position n'est recalculée que si cette clé change. null sans commune ou sans pays.
export function positionKeyOf(city, country) {
  const commune = normalizeForSearch(city);
  const pays = String(country || "").trim();
  return commune && pays ? `${commune}|${pays}` : null;
}
