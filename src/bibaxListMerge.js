// ============================================================
// Liste locale « Mes Bibax » (`bibros` dans App.jsx, gardée sur l'appareil) : mise à jour depuis la liste confirmée par la base (`get_my_bibax`).
// Avant le 2026-12-26 la synchronisation ne faisait qu'AJOUTER : un Bibax resté sur l'appareil (ajouté avant le système de demandes mutuelles, retiré
// par l'autre personne, compte supprimé depuis, ou son propre compte) y restait pour toujours (Mehdi : « Je suis mon propre Bibax », et un ancien
// compte test supprimé qui apparaissait encore). Maintenant la base fait foi : ce qu'elle ne confirme plus disparaît de la liste, et son propre
// compte n'y figure jamais.
// ============================================================

// Un Bibax ajouté il y a moins de 2 minutes reste même si la lecture, partie juste avant l'ajout, ne le contient pas encore (sinon il clignoterait
// jusqu'à la lecture suivante, 30 secondes plus tard).
export const RECENT_ADD_MS = 2 * 60 * 1000;

// `prev` : la liste locale ; `confirmed` : le résultat de `loadMyBibax` (Bibax confirmés par la base) ; `myUserId`, `myBibroCode` : mon compte.
// Rend la nouvelle liste locale. Les champs propres à l'appareil (alias, cœur…) des Bibax qui restent sont conservés.
export function mergeConfirmedBibax(prev, confirmed, { myUserId = null, myBibroCode = null, now = Date.now() } = {}) {
  const isMe = (userId, code) => (!!myUserId && userId === myUserId) || (!!myBibroCode && code === myBibroCode);
  const list = (confirmed || []).filter((c) => c.bibroCode && !isMe(c.userId, c.bibroCode));
  const confirmedCodes = new Set(list.map((c) => c.bibroCode));
  const byCode = new Map((prev || []).filter((b) => !isMe(b.userId, b.code)).map((b) => [b.code, b]));
  list.forEach((c) => {
    const existing = byCode.get(c.bibroCode);
    byCode.set(c.bibroCode, {
      ...existing,
      code: c.bibroCode,
      userId: c.userId,
      name: c.name,
      firstName: c.name,
      lastName: c.lastName || "",
      nickname: c.nickname || "",
      avatarUrl: c.avatarUrl || null,
      city: c.city || "",
      locality: c.locality || "",
      country: c.country || "",
      birthDate: c.birthDate || null,
      shareAge: c.shareAge,
      bio: c.bio || "",
      registeredAt: c.registeredAt || null,
      facebookUrl: c.facebookUrl || "",
      instagramUrl: c.instagramUrl || "",
      tiktokUrl: c.tiktokUrl || "",
      snapchatUrl: c.snapchatUrl || "",
      whatsappUrl: c.whatsappUrl || "",
      xUrl: c.xUrl || "",
      threadsUrl: c.threadsUrl || "",
      linkedinUrl: c.linkedinUrl || "",
      alias: existing?.alias || "",
      addedAt: existing?.addedAt || now,
    });
  });
  return Array.from(byCode.values()).filter((b) => confirmedCodes.has(b.code) || (b.addedAt && now - b.addedAt < RECENT_ADD_MS));
}
