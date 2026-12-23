// ============================================================
// La POSITION de la commune déclarée dans le profil : le centre de la commune (jamais le GPS), enregistré pour le compte par `set_my_position` (SQL 9).
//
// Elle sert aux anecdotes BibaFlash réservées à une région (liste, pastille « nouveau » et Push : `flash_feed`, `flash_new_count`, `run_flash_sends`)
// et aux suggestions Bibax par proximité (`get_bibax_suggestions`).
//
// Elle n'est recalculée que si la commune ou le pays change : la base garde, dans `position_commune`, la clé « commune|pays » pour laquelle les coordonnées ont été calculées.
// Le calcul part 1,5 s après la dernière frappe : une commune tapée lettre par lettre ne lance pas un calcul à chaque lettre.
//  - commune introuvable (ou pays inconnu) ou commune effacée : la position est effacée, la personne voit alors toutes les anecdotes ;
//  - pas de réponse du service (réseau, panne) : rien n'est changé, on réessaie à la prochaine ouverture de l'app ;
//  - l'enregistrement échoue : idem, rien n'est changé dans l'app.
// `profile` : { city, country, positionCommune } ; `setProfile` reçoit la position enregistrée ({ latitude, longitude, positionCommune }).
// ============================================================
import { useEffect } from "react";
import { geocodeMyCommune, saveMyPosition } from "../data/sharedDirectories.js";
import { countryIsoOf, positionKeyOf } from "../utils.js";

export const POSITION_DELAY_MS = 1500;

export function useProfilePosition({ ready, profile, setProfile }) {
  useEffect(() => {
    if (!ready) return undefined;
    const key = positionKeyOf(profile.city, profile.country);
    if ((profile.positionCommune || null) === key) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let position = { lat: null, lng: null };
      const isoCode = key ? countryIsoOf(profile.country) : null;
      if (isoCode) {
        const found = await geocodeMyCommune(profile.city, isoCode);
        if (cancelled || !found) return;
        if (!found.notFound) position = found;
      }
      const saved = await saveMyPosition(position.lat, position.lng, key);
      if (cancelled || saved.error) return;
      setProfile((p) => ({ ...p, latitude: position.lat, longitude: position.lng, positionCommune: key }));
    }, POSITION_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profile.city, profile.country, profile.positionCommune]);
}
