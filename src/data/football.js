// Les vrais clubs et leurs matchs, pour le Stade de BarLife (mêmes données que Predict, script bibamus-sql-jeux-14-vrais-matchs.sql). Une liste vide : pas encore de données, ou pas de réseau.
import { supabase } from "../supabaseClient.js";

// La mention exigée par le service, mot pour mot, partout où ses matchs s'affichent.
export const FOOTBALL_CREDIT = "Football data provided by the Football-Data.org API";

async function read(name, args) {
  try {
    const { data, error } = await supabase.rpc(name, args);
    return error || !Array.isArray(data) ? null : data;
  } catch {
    return null;
  }
}
// Les clubs qui jouent bientôt : [{ name, next: heure du prochain match ou null }].
export const loadClubs = async () => (await read("get_football_clubs")) || [];
// Les matchs d'un club, de deux semaines avant à neuf jours après : [{ at, home, away, score, done }], ou null si la lecture échoue.
export const loadClubMatches = (club) => read("get_club_matches", { p_club: club });
