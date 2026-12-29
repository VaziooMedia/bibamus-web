// L'icône de l'app sur le bureau du téléphone : quatre choix (Mehdi, 2026-12-29, 16:17), rangés dans Apparence > « Icône de l'app ».
// Une app web ne peut pas changer son icône une fois posée sur le bureau : l'icône est celle de la page au moment de « Sur l'écran d'accueil ».
// Le choix est donc gardé sur l'appareil et sert à la balise « apple-touch-icon » de la page, pour le prochain ajout à l'écran d'accueil.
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

// Met la balise de l'icône du bureau de la page sur le choix (sans toucher à la page tant qu'aucun choix n'a été fait).
function applyAppIcon(id) {
  if (typeof document === "undefined") return;
  let link = document.querySelector('link[rel="apple-touch-icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "apple-touch-icon";
    document.head.appendChild(link);
  }
  link.href = appIconUrl(id, 180);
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

// Au démarrage : un lien « …/?icone=logo-rose » (ouvert dans Safari avant d'ajouter l'app à l'écran d'accueil) fixe le choix ; sinon on applique celui gardé.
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
