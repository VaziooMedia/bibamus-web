// ============================================================
// Bouton « Partager » — passe par le vrai menu de partage du système d'exploitation
// (navigator.share), qui propose Facebook, Instagram, WhatsApp, Messages... selon ce que
// l'utilisateur a installé. Aucun lien direct par réseau : ce sont ces mêmes apps qui
// apparaissent déjà dans ce menu natif sur iPhone comme sur Safari Mac.
//
// Le lien partagé pointe vers bibamus.app en général, sauf quand l'appelant fournit un lien précis
// (url) : pour une fiche qui a un nom d'utilisateur, c'est bibamus.app/@nom (voir usernameLinks.js),
// que l'app sait ouvrir. Les produits n'ont pas de @nom : leur partage reste le lien général.
// ============================================================
export const BIBAMUS_URL = "https://bibamus.app";

// À appeler uniquement si canShareEntity() est vrai (voir plus bas) — sinon navigator.share
// n'existe pas et l'appel échouerait.
export async function shareEntity({ title, text, url }) {
  try {
    await navigator.share({ title, text, url: url || BIBAMUS_URL });
    return { ok: true };
  } catch (err) {
    // L'utilisateur a fermé le menu de partage sans rien choisir — pas une vraie erreur.
    if (err && err.name === "AbortError") return { ok: true };
    console.error("shareEntity:", err);
    return { error: "Le partage a échoué." };
  }
}

// Le bouton ne s'affiche que si le partage natif existe réellement (essentiellement absent des
// navigateurs de bureau plus anciens) — jamais un bouton qui échouerait au clic.
export function canShareEntity() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

// ------------------------------------------------------------
// Partager un fichier (une image) par le même menu de partage du système : le ticket de BibaRound.
// Tous les appareils qui savent partager un lien ne savent pas partager un fichier : on le demande
// au système (canShare) avant d'afficher le bouton, pour ne jamais en montrer un qui échouerait.
// ------------------------------------------------------------
export function canShareImageFile() {
  try {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
    return navigator.canShare({ files: [new File(["x"], "ticket.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

// À appeler tout de suite à l'appui, avec une image déjà prête : certains navigateurs (Safari) refusent le partage si on attend trop après l'appui.
export async function shareImageFile({ file, title }) {
  try {
    await navigator.share({ files: [file], title });
    return { ok: true };
  } catch (err) {
    // Menu fermé sans rien choisir : pas une vraie erreur.
    if (err && err.name === "AbortError") return { ok: true };
    console.error("shareImageFile:", err);
    return { error: "Le partage a échoué." };
  }
}
