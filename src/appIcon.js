// L'icône de l'app sur le bureau du téléphone : quatre choix (Mehdi, 2026-12-29, 16:17), rangés dans Apparence > « Icône de l'app ».
// Une app web ne peut pas changer son icône une fois posée sur le bureau : l'icône est celle de la page au moment de « Sur l'écran d'accueil ».
// Le choix est donc gardé sur l'appareil et sert aux balises de la page, pour le prochain ajout à l'écran d'accueil : « apple-touch-icon » pour l'iPhone,
// et le manifeste (un fichier par icône, « manifest.json » pour le B vert) pour Android (Mehdi, 2026-12-29, 16:40 : « Faisons ça pour Android »).
export const APP_ICONS = [
  { id: "b-vert", label: "B vert" },
  { id: "b-rose", label: "B rose" },
  { id: "logo-vert", label: "Logo vert" },
  { id: "logo-rose", label: "Logo rose" },
];
export const DEFAULT_APP_ICON = "b-vert";
const KEY = "bibamus.appIcon.v1";
const isValid = (id) => APP_ICONS.some((i) => i.id === id);

export function appIconUrl(id, size = 192) {
  return `/icons/${isValid(id) ? id : DEFAULT_APP_ICON}-${size}.png`;
}

export function getAppIcon() {
  try {
    const id = localStorage.getItem(KEY);
    return isValid(id) ? id : DEFAULT_APP_ICON;
  } catch {
    return DEFAULT_APP_ICON;
  }
}

// Le manifeste de l'icône : celui d'avant (« manifest.json », B vert, jamais déplacé) pour le B vert, un fichier de « manifests/ » pour les trois autres.
export function manifestUrl(id) {
  return !isValid(id) || id === DEFAULT_APP_ICON ? "/manifest.json" : `/manifests/${id}.json`;
}

function setLink(rel, href) {
  let link = document.querySelector(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
}

// Met les balises de l'icône du bureau de la page (iPhone et Android) sur le choix (sans toucher à la page tant qu'aucun choix n'a été fait).
function applyAppIcon(id) {
  if (typeof document === "undefined") return;
  setLink("apple-touch-icon", appIconUrl(id, 180));
  setLink("manifest", manifestUrl(id));
}

export function setAppIcon(id) {
  if (!isValid(id)) return;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* stockage indisponible : le choix vaut pour cette page seulement */
  }
  applyAppIcon(id);
}

// Au démarrage : un lien « …/?icone=logo-rose » (ouvert dans Safari ou Chrome avant d'ajouter l'app à l'écran d'accueil) fixe le choix ; sinon on applique celui gardé.
export function initAppIcon() {
  if (typeof window === "undefined") return;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromLink = params.get("icone");
    if (isValid(fromLink)) {
      setAppIcon(fromLink);
      params.delete("icone");
      const rest = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
      return;
    }
    const stored = localStorage.getItem(KEY);
    if (isValid(stored)) applyAppIcon(stored);
  } catch {
    /* rien à faire */
  }
}
