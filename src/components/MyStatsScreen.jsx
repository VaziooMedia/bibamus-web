// ============================================================
// Statistiques de la personne — reconstruites sur la vraie
// consommation (round_orders + solo_checkins + drink_checkins),
// avec un vrai sélecteur de période plutôt que l'ancien système
// de réinitialisation irréversible par compteur.
// Depuis le 2026-11-13, ce n'est plus un écran à part (« Mes Statistiques ») : c'est l'onglet Biba360 de
// Mon Profil (ProfileHubScreen). Le composant ne porte donc ni flèche retour, ni titre, ni pied de page.
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { WeekTracker } from "./ProfileParts.jsx";
import { STATS_PILL } from "./PillTabs.jsx";
import {
  loadMyStatsOverview,
  loadMyVenueRanking,
  loadMyDrinkRanking,
  loadMyDerivativeRanking,
  loadVenuesByIds,
  loadDrinksByIds,
  loadMyHabits,
  loadMyCategoryRanking,
  loadMyBeerStyleRanking,
  loadMyBrandRanking,
  loadMyBreweryRanking,
  loadMyNewDrinksCount,
  loadMyDrinkPriceStats,
  loadMyTipsTotal,
  loadMyTipsByVenue,
  loadMyTipsByMonth,
  loadMyVenueStats,
  loadMyDrinkCalorieStats,
  loadMyVenueTypeRanking,
  loadMyCityCountryStats,
  loadMyNewVenuesCount,
  loadMyVenueSpendAvg,
  loadMyMonthlySpending,
  loadMyExtraRecords,
} from "../data/sharedDirectories.js";
import { formatMoney, buildAlcoholDaysMap, formatCount } from "../utils.js";

export const PERIODS = [
  { key: "all", label: "Toujours", since: null, prevSince: null },
  {
    key: "week",
    label: "Cette semaine",
    since: () => {
      const d = new Date();
      const day = d.getDay();
      const diff = day === 0 ? 6 : day - 1; // jours écoulés depuis lundi
      d.setDate(d.getDate() - diff);
      d.setHours(0, 0, 0, 0);
      return d;
    },
    prevSince: (s) => {
      const d = new Date(s);
      d.setDate(d.getDate() - 7);
      return d;
    },
    prevLabel: "la semaine dernière",
  },
  {
    key: "month",
    label: "Ce mois",
    since: () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    prevSince: (s) => new Date(s.getFullYear(), s.getMonth() - 1, 1),
    prevLabel: "le mois dernier",
  },
  {
    key: "quarter",
    label: "Ce trimestre",
    since: () => {
      const now = new Date();
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      return new Date(now.getFullYear(), quarterStartMonth, 1);
    },
    prevSince: (s) => new Date(s.getFullYear(), s.getMonth() - 3, 1),
    prevLabel: "le trimestre dernier",
  },
  {
    key: "6months",
    label: "Ces 6 derniers mois",
    since: () => { const d = new Date(); d.setMonth(d.getMonth() - 6); return d; },
    prevSince: (s) => { const d = new Date(s); d.setMonth(d.getMonth() - 6); return d; },
    prevLabel: "les 6 mois précédents",
  },
  {
    key: "year",
    label: "Cette année",
    since: () => new Date(new Date().getFullYear(), 0, 1),
    prevSince: (s) => new Date(s.getFullYear() - 1, 0, 1),
    prevLabel: "l'année dernière",
  },
];

const WEEKDAY_NAMES = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const CATEGORIES = [
  { key: "apercu", label: "Aperçu" },
  { key: "records", label: "Records" },
  { key: "boissons", label: "Boissons" },
  { key: "lieux", label: "Lieux" },
  { key: "depenses", label: "Dépenses" },
  { key: "social", label: "Social" },
];

// Montant en euros : le sigle « € » est plus petit que le nombre, comme dans les autres blocs de cet écran.
function EuroAmount({ value }) {
  return (
    <>
      {formatMoney(value, "euro").replace(" €", "")}
      <span style={{ fontSize: "0.85em", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
    </>
  );
}

function StatSection({ title, children, arrowColor = COLORS.chalkWhite, showBottomDivider = false }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ marginBottom: "20px" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{ display: "flex", alignItems: "center", gap: "8px", background: "none", border: "none", cursor: "pointer", padding: 0, width: "100%", marginBottom: open ? "8px" : 0 }}
      >
        <span style={{ width: "4px", height: "16px", background: COLORS.amber, borderRadius: "2px", display: "inline-block", flexShrink: 0 }} />
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "14px", fontWeight: 700, color: COLORS.chalkWhite, flex: 1, textAlign: "left" }}>{title}</span>
        <span style={{ display: "inline-flex", transform: open ? "rotate(90deg)" : "none", transition: "transform 0.15s" }}>
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
            <path d="M4 2.5L8.5 6L4 9.5" stroke={arrowColor} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open && children}
      {showBottomDivider && <div style={{ height: "1px", background: COLORS.paperAlt, marginTop: "20px" }} />}
    </div>
  );
}

// Mémoire de la période et de la catégorie choisies (décidé par Mehdi, 2026-11-13 : « Oui » à la mémorisation) : elles survivent
// au changement d'onglet de Mon Profil et au retour d'une fiche, et repartent de « Toujours » / « Aperçu » au retour à l'accueil
// (App.jsx appelle clearMyStatsMemory).
let statsMemory = { periodKey: "all", category: "apercu" };
export function clearMyStatsMemory() {
  statsMemory = { periodKey: "all", category: "apercu" };
}

export function MyStatsContent({ events, bibros, alcoholFreeDays, onToggleAlcoholFreeDay, openVenue, openBibro, openDrink, onOpenWrapped }) {
  const [periodKey, setPeriodKeyState] = useState(statsMemory.periodKey);
  const setPeriodKey = (key) => {
    statsMemory.periodKey = key;
    setPeriodKeyState(key);
  };
  const period = PERIODS.find((p) => p.key === periodKey);
  const since = period.since ? period.since() : null;
  // §10 — période équivalente précédente, pour la comparaison. Pas de comparaison possible pour
  // "Toujours" (pas de point de départ à décaler).
  const prevSince = period.prevSince && since ? period.prevSince(since) : null;
  const prevUntil = since;

  const [activeCategory, setActiveCategoryState] = useState(statsMemory.category);
  const setActiveCategory = (key) => {
    statsMemory.category = key;
    setActiveCategoryState(key);
  };

  const [overview, setOverview] = useState(null);
  useEffect(() => {
    setOverview(null);
    loadMyStatsOverview(since, null).then(setOverview);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodKey]);

  // §10 — mêmes indicateurs, mais sur la période précédente équivalente, pour la comparaison.
  const [previousOverview, setPreviousOverview] = useState(null);
  const [previousNewDrinksCount, setPreviousNewDrinksCount] = useState(0);
  const [previousNewVenuesCount, setPreviousNewVenuesCount] = useState(0);
  useEffect(() => {
    if (!prevSince) {
      setPreviousOverview(null);
      return;
    }
    loadMyStatsOverview(prevSince, prevUntil).then(setPreviousOverview);
    loadMyNewDrinksCount(prevSince, prevUntil).then(setPreviousNewDrinksCount);
    loadMyNewVenuesCount(prevSince, prevUntil).then(setPreviousNewVenuesCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodKey]);

  const [habits, setHabits] = useState(null);
  useEffect(() => {
    loadMyHabits(since, null).then(setHabits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodKey]);

  // §5 — Boissons.
  const [categoryRanking, setCategoryRanking] = useState([]);
  const [beerStyleRanking, setBeerStyleRanking] = useState([]);
  const [brandRanking, setBrandRanking] = useState([]);
  const [breweryRanking, setBreweryRanking] = useState([]);
  const [newDrinksCount, setNewDrinksCount] = useState(0);
  const [priceStats, setPriceStats] = useState(null);
  const [drinksByCalories, setDrinksByCalories] = useState([]);
  const [tipsTotal, setTipsTotal] = useState(0);
  const [tipsByVenue, setTipsByVenue] = useState([]);
  const [tipsByMonth, setTipsByMonth] = useState([]);
  useEffect(() => {
    loadMyCategoryRanking(since, null, 10).then(setCategoryRanking);
    loadMyBeerStyleRanking(since, null, 10).then(setBeerStyleRanking);
    loadMyBrandRanking(since, null, 10).then(setBrandRanking);
    loadMyBreweryRanking(since, null, 10).then(setBreweryRanking);
    loadMyNewDrinksCount(since, null).then(setNewDrinksCount);
    loadMyDrinkPriceStats(since, null).then(setPriceStats);
    loadMyDrinkRanking("calories", since, null, 10).then(setDrinksByCalories);
    loadMyTipsTotal(since, null).then(setTipsTotal);
    loadMyTipsByVenue(since, null, 10).then(setTipsByVenue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodKey]);

  // Toujours sur les 6 derniers mois glissants, sans lien avec la période sélectionnée — même
  // logique que monthlySpending un peu plus bas.
  useEffect(() => {
    loadMyTipsByMonth(6).then(setTipsByMonth);
  }, []);

  // Résolution du nom de la boisson la plus chère — bornée à ce seul identifiant.
  const [maxPriceDrinkName, setMaxPriceDrinkName] = useState(null);
  useEffect(() => {
    if (!priceStats?.maxPriceDrinkId) {
      setMaxPriceDrinkName(null);
      return;
    }
    loadDrinksByIds([priceStats.maxPriceDrinkId]).then((results) => setMaxPriceDrinkName(results[0]?.name || null));
  }, [priceStats]);

  // §6 — Lieux.
  // §8 — évolution des dépenses, toujours sur les 6 derniers mois glissants, sans lien avec la
  // période sélectionnée par ailleurs sur cet écran.
  const [monthlySpending, setMonthlySpending] = useState([]);
  useEffect(() => {
    loadMyMonthlySpending(6).then(setMonthlySpending);
  }, []);

  // §9 — records supplémentaires, toujours sur tout l'historique (un record se bat sur la
  // durée, pas sur la période affichée par ailleurs).
  const [extraRecords, setExtraRecords] = useState(null);
  useEffect(() => {
    loadMyExtraRecords().then(setExtraRecords);
  }, []);

  // Record "boisson la plus calorique" — tout l'historique, comme les autres records (pas la
  // période sélectionnée sur l'écran).
  const [calorieStatsAllTime, setCalorieStatsAllTime] = useState(null);
  useEffect(() => {
    loadMyDrinkCalorieStats(null, null).then(setCalorieStatsAllTime);
  }, []);
  const [maxCaloriesDrinkName, setMaxCaloriesDrinkName] = useState(null);
  useEffect(() => {
    if (!calorieStatsAllTime?.maxCaloriesDrinkId) {
      setMaxCaloriesDrinkName(null);
      return;
    }
    loadDrinksByIds([calorieStatsAllTime.maxCaloriesDrinkId]).then((results) => setMaxCaloriesDrinkName(results[0]?.name || null));
  }, [calorieStatsAllTime]);

  // §12 — profil comportemental, calculé sur tout l'historique (identité, pas une photo de la
  // période affichée) — sauf les deux signaux "récents" (curiosité/découverte), volontairement
  // bornés aux 90 derniers jours pour refléter un comportement actuel, pas un exploit ponctuel
  // d'il y a 2 ans.
  const [allTimeOverview, setAllTimeOverview] = useState(null);
  const [allTimeCityStats, setAllTimeCityStats] = useState(null);
  const [recentNewDrinks, setRecentNewDrinks] = useState(0);
  const [recentNewVenues, setRecentNewVenues] = useState(0);
  useEffect(() => {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    loadMyStatsOverview(null, null).then(setAllTimeOverview);
    loadMyCityCountryStats(null, null).then(setAllTimeCityStats);
    loadMyNewDrinksCount(ninetyDaysAgo, null).then(setRecentNewDrinks);
    loadMyNewVenuesCount(ninetyDaysAgo, null).then(setRecentNewVenues);
  }, []);

  const [venueTypeRanking, setVenueTypeRanking] = useState([]);
  const [cityCountryStats, setCityCountryStats] = useState({ distinctCities: 0, distinctCountries: 0 });
  const [newVenuesCount, setNewVenuesCount] = useState(0);
  const [venueSpendAvg, setVenueSpendAvg] = useState(null);
  useEffect(() => {
    loadMyVenueTypeRanking(since, null, 10).then(setVenueTypeRanking);
    loadMyCityCountryStats(since, null).then(setCityCountryStats);
    loadMyNewVenuesCount(since, null).then(setNewVenuesCount);
    loadMyVenueSpendAvg(since, null).then(setVenueSpendAvg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodKey]);

  const [venuesByVisits, setVenuesByVisits] = useState([]);
  const [venuesBySpend, setVenuesBySpend] = useState([]);
  const [drinksByCount, setDrinksByCount] = useState([]);
  const [derivativesByCount, setDerivativesByCount] = useState([]);
  const [drinksBySpend, setDrinksBySpend] = useState([]);
  const [homeStats, setHomeStats] = useState(null);
  const [eventStats, setEventStats] = useState(null);
  useEffect(() => {
    loadMyVenueRanking("visits", since, null, 10).then(setVenuesByVisits);
    loadMyVenueRanking("spend_euro", since, null, 10).then(setVenuesBySpend);
    loadMyDrinkRanking("count", since, null, 10).then(setDrinksByCount);
    loadMyDerivativeRanking(since, null, 10).then(setDerivativesByCount);
    loadMyDrinkRanking("spend_euro", since, null, 10).then(setDrinksBySpend);
    loadMyVenueStats("@home", since, null).then(setHomeStats);
    loadMyVenueStats("@event", since, null).then(setEventStats);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodKey]);

  // Résolution des noms — bornée aux identifiants présents dans les classements ci-dessus,
  // jamais le répertoire complet.
  const [venueNames, setVenueNames] = useState({});
  useEffect(() => {
    const ids = new Set([...venuesByVisits, ...venuesBySpend, ...tipsByVenue].map((r) => r.venueId));
    if (ids.size === 0) return;
    loadVenuesByIds([...ids]).then((results) => setVenueNames((prev) => ({ ...prev, ...Object.fromEntries(results.map((v) => [v.id, v.name])) })));
  }, [venuesByVisits, venuesBySpend, tipsByVenue]);

  const [drinkNames, setDrinkNames] = useState({});
  useEffect(() => {
    const ids = new Set([...drinksByCount, ...drinksBySpend, ...drinksByCalories].map((r) => r.drinkId));
    if (ids.size === 0) return;
    loadDrinksByIds([...ids]).then((results) => setDrinkNames((prev) => ({ ...prev, ...Object.fromEntries(results.map((d) => [d.id, d.name])) })));
  }, [drinksByCount, drinksBySpend, drinksByCalories]);

  // Événements de la période sélectionnée — pour rester cohérent avec le reste de la page, qui
  // filtre déjà tout par période côté serveur.
  const eventsInPeriod = since ? events.filter((e) => e.createdAt >= since.getTime()) : events;

  // Classement par Bibax — partagé le plus de tournées avec. Reste basé sur l'historique local
  // des événements (déjà borné à cet utilisateur) — sans lien avec le chantier statistiques
  // serveur, matché par nom/alias puisque les tournées suivent les participants par nom.
  const sharedRoundsByBibroCode = {};
  const sharedVenuesByBibroCode = {};
  const firstSharedDateByBibroCode = {};
  bibros.forEach((b) => {
    const namesToMatch = [b.name, b.alias].filter(Boolean).map((n) => n.toLowerCase());
    if (namesToMatch.length === 0) return;
    let count = 0;
    const venueIds = new Set();
    let firstDate = null;
    // §7 — la "première fois" se cherche sur tout l'historique, pas seulement la période
    // affichée, sinon un Bibax connu depuis longtemps ressortirait à tort comme "nouveau".
    events.forEach((ev) => {
      const sharesThisEvent = (ev.rounds || []).some((r) => (r.friends || []).some((f) => namesToMatch.includes((f.name || "").toLowerCase())));
      if (sharesThisEvent && ev.venueId && !ev.isHome && ev.venueId !== "@event") venueIds.add(ev.venueId);
      if (sharesThisEvent && (firstDate === null || ev.createdAt < firstDate)) firstDate = ev.createdAt;
      if (eventsInPeriod.includes(ev)) {
        (ev.rounds || []).forEach((r) => {
          if ((r.friends || []).some((f) => namesToMatch.includes((f.name || "").toLowerCase()))) count++;
        });
      }
    });
    if (count > 0) sharedRoundsByBibroCode[b.code] = count;
    if (venueIds.size > 0) sharedVenuesByBibroCode[b.code] = venueIds.size;
    if (firstDate !== null) firstSharedDateByBibroCode[b.code] = firstDate;
  });
  const rankedBibrosBySharedRounds = Object.entries(sharedRoundsByBibroCode)
    .map(([code, count]) => ({ bibro: bibros.find((b) => b.code === code), count }))
    .filter((r) => r.bibro)
    .sort((a, b) => b.count - a.count);
  const rankedBibrosBySharedVenues = Object.entries(sharedVenuesByBibroCode)
    .map(([code, count]) => ({ bibro: bibros.find((b) => b.code === code), count }))
    .filter((r) => r.bibro)
    .sort((a, b) => b.count - a.count);
  const newBibaxMetCount = Object.values(firstSharedDateByBibroCode).filter((d) => (!since || d >= since.getTime()) && d <= Date.now()).length;

  // §7 — nombre moyen de Bibax présents dans un même salon (comptés par prénom, invités sans
  // compte inclus — c'est le nombre de personnes réellement présentes qui compte ici).
  const salonEventsInPeriod = eventsInPeriod.filter((e) => e.salonCode);
  const avgBibaxPerSalon =
    salonEventsInPeriod.length > 0
      ? Math.round(
          (salonEventsInPeriod.reduce((sum, ev) => {
            const names = new Set();
            (ev.rounds || []).forEach((r) => (r.friends || []).forEach((f) => names.add((f.name || "").toLowerCase())));
            return sum + names.size;
          }, 0) /
            salonEventsInPeriod.length) *
            10
        ) / 10
      : null;

  // Salons (BibaRoom) auxquels tu as participé — un même code de salon ne compte qu'une fois.
  const salonsCount = new Set(eventsInPeriod.filter((e) => e.salonCode).map((e) => e.salonCode)).size;

  // Dépense moyenne par sortie et par mois — seulement en euros, pour ne pas mélanger les
  // devises dans une moyenne. "Par mois" n'a de sens que pour une période avec un vrai début
  // (pas "Toujours", où on ne sait pas depuis quand compter).
  const monthsElapsed = since ? Math.max(1, (Date.now() - since.getTime()) / (1000 * 60 * 60 * 24 * 30.44)) : null;

  // §4 — durée moyenne d'une sortie : seuls les événements fermés (avec un vrai début et une
  // vraie fin) comptent — inclut @Home/@Event, ce n'est pas propre aux vraies tournées.
  const closedEventsWithDuration = eventsInPeriod.filter((e) => e.closedAt && e.createdAt);
  const avgOutingDurationMin =
    closedEventsWithDuration.length > 0
      ? Math.round(closedEventsWithDuration.reduce((sum, e) => sum + (e.closedAt - e.createdAt), 0) / closedEventsWithDuration.length / 60000)
      : null;
  const formatDuration = (min) => (min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min} min`);

  // §10 — variation par rapport à la période équivalente précédente. "Nouveau" si rien avant et
  // quelque chose maintenant ; rien affiché si les deux valent zéro (comparaison sans intérêt).
  const formatChange = (current, previous) => {
    if (previous === 0) return current > 0 ? (current <= 1 ? "nouveau" : "nouveaux") : null;
    const pct = Math.round(((current - previous) / previous) * 100);
    return `${pct >= 0 ? "+" : ""}${pct}%`;
  };

  // §9 — ces deux records se battent sur tout l'historique (pas la période affichée par
  // ailleurs), comme extraRecords côté serveur.
  const allSalonEvents = events.filter((e) => e.salonCode);
  const maxBibaxInOneOuting =
    allSalonEvents.length > 0
      ? Math.max(
          ...allSalonEvents.map((ev) => {
            const names = new Set();
            (ev.rounds || []).forEach((r) => (r.friends || []).forEach((f) => names.add((f.name || "").toLowerCase())));
            return names.size;
          })
        )
      : null;
  const allClosedEvents = events.filter((e) => e.closedAt && e.createdAt);
  const longestOutingDurationMin = allClosedEvents.length > 0 ? Math.round(Math.max(...allClosedEvents.map((e) => e.closedAt - e.createdAt)) / 60000) : null;

  // §12 — profil comportemental : une seule étiquette à la fois, la première règle qui
  // s'applique dans cet ordre l'emporte. Seuil volontairement prudent partout (assez de
  // données avant de conclure quoi que ce soit) — sans quoi profileKey reste null (voir §14,
  // pas assez de données pour se prononcer).
  const bibaxCountAllTime = Object.keys(firstSharedDateByBibroCode).length;
  const avgBibaxAllTime =
    allSalonEvents.length > 0
      ? allSalonEvents.reduce((sum, ev) => {
          const names = new Set();
          (ev.rounds || []).forEach((r) => (r.friends || []).forEach((f) => names.add((f.name || "").toLowerCase())));
          return sum + names.size;
        }, 0) / allSalonEvents.length
      : 0;

  const BEHAVIOR_PROFILES = {
    aventurier: { emoji: "✈️", label: "Aventurier", description: "Tu aimes explorer différentes villes, pas juste différents bars." },
    social: { emoji: "🤝", label: "Social", description: "Ton réseau de Bibax est large : tu sors avec plein de monde différent." },
    habitue: { emoji: "🏠", label: "Habitué", description: "Tu as tes lieux de prédilection, et tu y reviens fidèlement." },
    explorateur: { emoji: "🧭", label: "Explorateur", description: "Tu adores découvrir de nouveaux lieux plutôt que revenir toujours au même." },
    degustateur: { emoji: "🍷", label: "Dégustateur", description: "Tu aimes varier les plaisirs et goûter à tout ce qui passe." },
    curieux: { emoji: "🔍", label: "Curieux", description: "En ce moment, tu es du genre à tester plein de nouveaux produits." },
    decouvreur: { emoji: "🆕", label: "Découvreur", description: "Tu es du genre à dénicher régulièrement de nouveaux lieux." },
    fetard: { emoji: "🎉", label: "Fêtard", description: "Tu sors souvent, et tu ne t'arrêtes pas en si bon chemin." },
    local: { emoji: "📍", label: "Local", description: "Tu restes fidèle à ta ville : pas besoin d'aller loin pour bien s'amuser." },
  };

  let profileKey = null;
  if (allTimeOverview && allTimeCityStats) {
    const v = allTimeOverview.visits;
    const dv = allTimeOverview.distinctVenues;
    const d = allTimeOverview.drinksOrdered;
    const dd = allTimeOverview.distinctDrinks;
    if (allTimeCityStats.distinctCities >= 3) profileKey = "aventurier";
    else if (bibaxCountAllTime >= 8 || avgBibaxAllTime >= 5) profileKey = "social";
    else if (v >= 3 && dv / v <= 0.4) profileKey = "habitue";
    else if (v >= 3 && dv / v >= 0.8) profileKey = "explorateur";
    else if (d >= 5 && dd / d >= 0.7) profileKey = "degustateur";
    else if (recentNewDrinks >= 5) profileKey = "curieux";
    else if (recentNewVenues >= 3) profileKey = "decouvreur";
    else if (v >= 8) profileKey = "fetard";
    else if (allTimeCityStats.distinctCities <= 1 && v >= 3) profileKey = "local";
  }
  const behaviorProfile = profileKey ? BEHAVIOR_PROFILES[profileKey] : null;

  // §6 — "Lieu où tu restes le plus longtemps" — durée moyenne par lieu, depuis les mêmes
  // événements fermés que ci-dessus, groupés par lieu cette fois.
  const durationsByVenue = {};
  closedEventsWithDuration.forEach((e) => {
    if (!e.venueId || e.isHome || e.venueId === "@event") return;
    if (!durationsByVenue[e.venueId]) durationsByVenue[e.venueId] = [];
    durationsByVenue[e.venueId].push(e.closedAt - e.createdAt);
  });
  const venueDurationRanking = Object.entries(durationsByVenue)
    .map(([venueId, durations]) => ({ venueId, avgMin: Math.round(durations.reduce((s, d) => s + d, 0) / durations.length / 60000) }))
    .sort((a, b) => b.avgMin - a.avgMin);
  const longestVenue = venueDurationRanking[0];

  // §8 — plus grosse dépense en une seule sortie (somme des tournées non offertes d'un même
  // événement, en euros — les jetons ne sont pas mélangés dans cette comparaison).
  const biggestOutingSpend = eventsInPeriod.reduce((max, ev) => {
    if (ev.currency !== "euro") return max;
    const total = (ev.rounds || []).filter((r) => !r.offeredBy).reduce((s, r) => s + (r.total || 0), 0);
    return total > max ? total : max;
  }, 0);
  // §9 — même calcul, mais sur tout l'historique, pour le record (pas la période affichée).
  const biggestOutingSpendAllTime = events.reduce((max, ev) => {
    if (ev.currency !== "euro") return max;
    const total = (ev.rounds || []).filter((r) => !r.offeredBy).reduce((s, r) => s + (r.total || 0), 0);
    return total > max ? total : max;
  }, 0);

  const [longestVenueName, setLongestVenueName] = useState(null);
  useEffect(() => {
    if (!longestVenue?.venueId) {
      setLongestVenueName(null);
      return;
    }
    loadVenuesByIds([longestVenue.venueId]).then((results) => setLongestVenueName(results[0]?.name || null));
  }, [longestVenue?.venueId]);

  const mostVisitedVenue = venuesByVisits[0];
  const mostSpentVenue = venuesBySpend[0];
  const topBibro = rankedBibrosBySharedRounds[0];

  const recordCards = [
    mostVisitedVenue && { icon: "🏆", label: "Le plus visité", value: venueNames[mostVisitedVenue.venueId] || "…", sub: `${mostVisitedVenue.value} visite${mostVisitedVenue.value > 1 ? "s" : ""}` },
    topBibro && { icon: "🍻", label: "Bu le plus de verres avec", value: topBibro.bibro.alias || topBibro.bibro.name, sub: `${topBibro.count} tournée${topBibro.count > 1 ? "s" : ""} commune${topBibro.count > 1 ? "s" : ""}` },
    mostSpentVenue && { icon: "💶", label: "Le plus dépensé", value: venueNames[mostSpentVenue.venueId] || "…", sub: <EuroAmount value={mostSpentVenue.value} /> },
    extraRecords?.maxDrinksPerOuting && { icon: "🍺", label: "Le plus de boissons en une sortie", value: extraRecords.maxDrinksPerOuting, sub: "verres" },
    extraRecords?.maxDistinctDrinksPerOuting > 1 && { icon: "🎲", label: "Le plus de produits différents en une sortie", value: extraRecords.maxDistinctDrinksPerOuting, sub: "produits" },
    extraRecords?.maxVenuesPerDay > 1 && { icon: "🗺️", label: "Le plus de lieux en une journée", value: extraRecords.maxVenuesPerDay, sub: "lieux" },
    biggestOutingSpendAllTime > 0 && { icon: "💸", label: "Plus grosse dépense en une sortie", value: <EuroAmount value={biggestOutingSpendAllTime} /> },
    longestOutingDurationMin != null && { icon: "⏱️", label: "Sortie la plus longue", value: formatDuration(longestOutingDurationMin) },
    maxBibaxInOneOuting > 1 && { icon: "👥", label: "Le plus de monde réuni en une sortie", value: maxBibaxInOneOuting, sub: "personnes" },
    extraRecords?.bestMonthYear && { icon: "📅", label: "Ton mois le plus actif", value: `${MONTH_NAMES[extraRecords.bestMonthMonth - 1]} ${extraRecords.bestMonthYear}`, sub: `${extraRecords.bestMonthDrinks} verres` },
    extraRecords?.longestStreakDays > 1 && { icon: "🔥", label: "Ta plus longue série", value: `${extraRecords.longestStreakDays} jours`, sub: "d'affilée" },
    calorieStatsAllTime?.maxCalories > 0 && maxCaloriesDrinkName && { icon: "🍔", label: "Boisson la plus calorique", value: maxCaloriesDrinkName, sub: `≈ ${formatCount(Math.round(calorieStatsAllTime.maxCalories))} kcal` },
  ].filter(Boolean);

  const hasAnyData = overview && (overview.visits > 0 || overview.drinksOrdered > 0);

  // "@Home"/"@Event" toujours visibles dans le classement par visites, même hors du top 10
  // naturel (get_my_venue_ranking est borné) — fusionnés ici puis retriés.
  const venueDisplayName = (venueId) => (venueId === "@home" ? "@Home" : venueId === "@event" ? "@Event" : venueNames[venueId] || "…");
  const venuesByVisitsMerged = (() => {
    const extra = [];
    if (homeStats?.visits > 0 && !venuesByVisits.some((r) => r.venueId === "@home")) extra.push({ venueId: "@home", value: homeStats.visits });
    if (eventStats?.visits > 0 && !venuesByVisits.some((r) => r.venueId === "@event")) extra.push({ venueId: "@event", value: eventStats.visits });
    if (extra.length === 0) return venuesByVisits;
    return [...venuesByVisits, ...extra].sort((a, b) => b.value - a.value);
  })();

  return (
    <>
      {onOpenWrapped && (
        <button
          onClick={onOpenWrapped}
          style={{
            background: COLORS.surfaceAlt,
            border: `2px solid ${COLORS.amber}`,
            borderRadius: "12px",
            padding: "13px 16px",
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            cursor: "pointer",
            width: "100%",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber }}>{new Date().getFullYear()}</span>
            <span style={{ width: "1px", height: "16px", background: COLORS.paperAlt }} />
            <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "14.5px", color: COLORS.chalkWhite }}>Voir ton année Bibamus</span>
          </span>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <circle cx="11" cy="11" r="9.5" stroke={COLORS.amber} strokeWidth="1.5" />
            <path d="M8 11H14M14 11L11.5 8.5M14 11L11.5 13.5" stroke={COLORS.amber} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}

      <div style={{ height: "1px", background: COLORS.amber, margin: "0 0 16px" }} />

      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => setPeriodKey(p.key)}
            style={{
              background: periodKey === p.key ? COLORS.amber : COLORS.surface,
              color: periodKey === p.key ? COLORS.paper : COLORS.ink,
              border: `${STATS_PILL.borderWidth} solid ${periodKey === p.key ? COLORS.amber : COLORS.paperAlt}`,
              borderRadius: "999px",
              padding: STATS_PILL.padding,
              fontSize: STATS_PILL.fontSize,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div style={{ height: "1px", background: COLORS.amber, margin: "0 0 16px" }} />

      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "20px" }}>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => setActiveCategory(c.key)}
            style={{
              background: activeCategory === c.key ? COLORS.amber : "none",
              color: activeCategory === c.key ? COLORS.paper : COLORS.inkSoft,
              border: `${STATS_PILL.borderWidth} solid ${activeCategory === c.key ? COLORS.amber : COLORS.paperAlt}`,
              borderRadius: "999px",
              padding: STATS_PILL.padding,
              fontSize: STATS_PILL.fontSize,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div style={{ height: "1px", background: COLORS.amber, margin: "0 0 20px" }} />

      {!overview ? (
        <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Chargement...</p>
      ) : !hasAnyData ? (
        <p style={{ color: COLORS.inkSoft, fontSize: "14px", fontStyle: "italic" }}>
          Tes statistiques prendront vie après tes premières sorties. Reviens vite les découvrir ! 🍻
        </p>
      ) : (
        <>
          {activeCategory === "apercu" && behaviorProfile && (
            <>
            <div style={{ background: COLORS.surfaceAlt, border: `2px solid ${COLORS.amber}`, borderRadius: "14px", padding: "16px", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "14px", color: COLORS.chalkWhite }}>Mon Profil</span>
              </div>
              <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber, margin: "6px 0" }}>{behaviorProfile.label}</div>
              <div style={{ fontSize: "12.5px", color: COLORS.chalkWhite, opacity: 0.7 }}>{behaviorProfile.description}</div>
            </div>
            <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "apercu" && (
            <>
            <div style={{ background: COLORS.surfaceAlt, color: COLORS.chalkWhite, borderRadius: "14px", padding: "18px", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "14px", color: COLORS.chalkWhite }}>Tous lieux confondus</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "12px" }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "11px", opacity: 0.6 }}>SORTIES</div>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "32px", color: COLORS.amber }}>{overview.visits}</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "11px", opacity: 0.6 }}>BOISSONS BUES</div>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "32px", color: COLORS.amber }}>{overview.drinksOrdered}</div>
                </div>
              </div>
              {overview.calories > 0 && (
                <div style={{ paddingTop: "12px", borderTop: `2px solid ${COLORS.chalkWhite}30`, textAlign: "center" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "11px", opacity: 0.6 }}>CALORIES TOTALES</div>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", color: COLORS.amber }}>
                    <span style={{ fontSize: "16px", color: COLORS.inkSoft, fontWeight: 600 }}>≈ </span>
                    {formatCount(Math.round(overview.calories))}
                    <span style={{ fontSize: "16px", color: COLORS.inkSoft, fontWeight: 600 }}> kcal</span>
                  </div>
                </div>
              )}
            </div>
            <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "apercu" && (
            <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
              {[
                { label: "Produits différents testés", value: overview.distinctDrinks },
                { label: "Lieux différents visités", value: overview.distinctVenues },
                { label: "Salons partagés", value: salonsCount },
                { label: "Bibax rencontrés", value: rankedBibrosBySharedRounds.length },
                overview.moneyEuro > 0 && overview.visits > 0 && { label: "Dépense moy. / sortie", value: formatMoney(overview.moneyEuro / overview.visits, "euro"), isMoney: true },
                overview.moneyEuro > 0 && monthsElapsed && { label: "Dépense moy. / mois", value: formatMoney(overview.moneyEuro / monthsElapsed, "euro"), isMoney: true },
              ]
                .filter(Boolean)
                .map((tile) => (
                  <div key={tile.label} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "4px" }}>{tile.label}</div>
                    {tile.isMoney ? (
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>
                        {tile.value.replace(" €", "")}
                        <span style={{ fontSize: "13px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                      </div>
                    ) : (
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>{tile.value}</div>
                    )}
                  </div>
                ))}
            </div>
            <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "apercu" && previousOverview && (
            <StatSection title={`Évolution vs. ${period.prevLabel || "la période précédente"}`} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {[
                  { label: "Boissons bues", current: overview.drinksOrdered, previous: previousOverview.drinksOrdered },
                  { label: "Sorties", current: overview.visits, previous: previousOverview.visits },
                  { label: "Argent dépensé", current: overview.moneyEuro, previous: previousOverview.moneyEuro },
                  { label: "Calories totales", current: overview.calories, previous: previousOverview.calories },
                  { label: "Nouveaux produits découverts", current: newDrinksCount, previous: previousNewDrinksCount },
                  { label: "Nouveaux lieux découverts", current: newVenuesCount, previous: previousNewVenuesCount },
                ]
                  .map((m) => ({ ...m, change: formatChange(m.current, m.previous) }))
                  .filter((m) => m.current > 0 || m.previous > 0)
                  .map((m, i, arr) => (
                    <div
                      key={m.label}
                      style={{
                        padding: "10px 0",
                        borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "14px",
                      }}
                    >
                      <span><span style={{ color: COLORS.amber }}>– </span>{m.label}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, color: COLORS.amber, width: "40px", textAlign: "right" }}>{Math.round(m.current)}</span>
                        {m.change && (
                          <>
                            <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                            <span
                              style={{
                                fontFamily: "'Urbanist', sans-serif",
                                fontSize: "12px",
                                fontWeight: 700,
                                color: m.change === "+0%" ? COLORS.inkSoft : m.change.startsWith("+") || m.change.startsWith("nouveau") ? COLORS.amber : m.change.startsWith("-") ? COLORS.pinkFluo : COLORS.inkSoft,
                              }}
                            >
                              {m.change}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                  ))}
              </div>
            </StatSection>
          )}

          {activeCategory === "apercu" && habits && (habits.topWeekday != null || habits.avgDrinksPerOuting != null || avgOutingDurationMin != null) && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "14px", color: COLORS.chalkWhite }}>Tes habitudes</span>
              </div>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "16px", marginBottom: "20px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {habits.topWeekday != null && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span><span style={{ color: COLORS.amber }}>– </span>Jour où tu sors le plus</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontWeight: 700, textTransform: "capitalize", color: COLORS.amber, flex: 1, textAlign: "right" }}>{WEEKDAY_NAMES[habits.topWeekday]}</span>
                    </span>
                  </div>
                )}
                {habits.topHour != null && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span><span style={{ color: COLORS.amber }}>– </span>Heure la plus active</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontWeight: 700, color: COLORS.amber, flex: 1, textAlign: "right" }}>
                        {String(habits.topHour).padStart(2, "0")} <span style={{ color: COLORS.ink }}>H</span> 00
                      </span>
                    </span>
                  </div>
                )}
                {habits.topMonth != null && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span><span style={{ color: COLORS.amber }}>– </span>Mois le plus actif</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontWeight: 700, textTransform: "capitalize", color: COLORS.amber, flex: 1, textAlign: "right" }}>{MONTH_NAMES[habits.topMonth - 1]}</span>
                    </span>
                  </div>
                )}
                {habits.avgDrinksPerOuting != null && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span><span style={{ color: COLORS.amber }}>– </span>Boissons en moyenne par sortie</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontWeight: 700, color: COLORS.amber, flex: 1, textAlign: "right" }}>{Number(habits.avgDrinksPerOuting).toFixed(1)}</span>
                    </span>
                  </div>
                )}
                {avgOutingDurationMin != null && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span><span style={{ color: COLORS.amber }}>– </span>Durée moyenne d'une sortie</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontWeight: 700, color: COLORS.amber, flex: 1, textAlign: "right" }}>
                        {String(Math.floor(avgOutingDurationMin / 60)).padStart(2, "0")} <span style={{ color: COLORS.ink }}>H</span> {String(avgOutingDurationMin % 60).padStart(2, "0")}
                      </span>
                    </span>
                  </div>
                )}
              </div>
              </div>
              <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "depenses" && (overview.moneyEuro > 0 || overview.moneyJeton > 0) && (
            <>
            <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "16px", marginBottom: "20px" }}>
              <div style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "10px" }}>Argent dépensé — {period.label.toLowerCase()}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {overview.moneyEuro > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ color: COLORS.inkSoft }}>En euros</span>
                    <span style={{ fontWeight: 700, fontFamily: "'Urbanist', sans-serif" }}><EuroAmount value={overview.moneyEuro} /></span>
                  </div>
                )}
                {overview.moneyJeton > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ color: COLORS.inkSoft }}>En jetons</span>
                    <span style={{ fontWeight: 700, fontFamily: "'Urbanist', sans-serif" }}>{formatMoney(overview.moneyJeton, "jeton")}</span>
                  </div>
                )}
              </div>
            </div>
            <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "depenses" && (biggestOutingSpend > 0 || priceStats?.avgPrice != null) && (
            <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
              {[
                biggestOutingSpend > 0 && { label: "Plus grosse dépense en une sortie", value: formatMoney(biggestOutingSpend, "euro"), isMoney: true },
                priceStats?.avgPrice != null && { label: "Dépense moyenne par boisson", value: formatMoney(priceStats.avgPrice, "euro"), isMoney: true },
              ]
                .filter(Boolean)
                .map((tile) => (
                  <div key={tile.label} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "4px" }}>{tile.label}</div>
                    <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: COLORS.amber }}>
                      {tile.value.replace(" €", "")}
                      <span style={{ fontSize: "12px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                    </div>
                  </div>
                ))}
            </div>
            <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "depenses" && tipsTotal > 0 && (
            <>
            <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "16px", marginBottom: "20px" }}>
              <div style={{ fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, marginBottom: "10px" }}>Pourboires — {period.label.toLowerCase()}</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                <span style={{ color: COLORS.inkSoft }}>Total donné</span>
                <span style={{ fontWeight: 700, fontFamily: "'Urbanist', sans-serif", color: COLORS.amber }}>
                  {formatMoney(tipsTotal, "euro").replace(" €", "")}
                  <span style={{ color: COLORS.inkSoft, fontWeight: 600 }}> €</span>
                </span>
              </div>
            </div>
            <div style={{ height: "1px", background: COLORS.paperAlt, margin: "0 0 20px" }} />
            </>
          )}

          {activeCategory === "depenses" && tipsByVenue.length > 0 && (
            <StatSection title="Pourboires par lieu" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {tipsByVenue.map((r, i, arr) => (
                  <div key={r.venueId} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{venueDisplayName(r.venueId)}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "13px", color: COLORS.amber, textAlign: "right", flex: 1 }}>
                        {formatMoney(r.value, "euro").replace(" €", "")}
                        <span style={{ fontSize: "12px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {activeCategory === "depenses" && tipsByMonth.some((m) => m.total > 0) && (
            <StatSection title="Pourboires par mois (6 derniers mois)" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {tipsByMonth.map((m, i, arr) => {
                  const d = new Date(m.monthStart);
                  return (
                    <div key={m.monthStart} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                      <span style={{ textTransform: "capitalize" }}><span style={{ color: COLORS.amber }}>– </span>{MONTH_NAMES[d.getMonth()]} {d.getFullYear()}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                        <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "13px", color: COLORS.amber, textAlign: "right", flex: 1 }}>
                          {formatMoney(m.total, "euro").replace(" €", "")}
                          <span style={{ fontSize: "12px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </StatSection>
          )}

          {activeCategory === "depenses" && monthlySpending.some((m) => m.totalEuro > 0) && (
            <StatSection title="Évolution des dépenses (6 derniers mois)" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {monthlySpending.map((m, i, arr) => (
                  <div key={`${m.year}-${m.month}`} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ textTransform: "capitalize" }}><span style={{ color: COLORS.amber }}>– </span>{MONTH_NAMES[m.month - 1]} {m.year}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}>
                      <span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />
                      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "13px", color: COLORS.amber, textAlign: "right", flex: 1 }}>
                        {formatMoney(m.totalEuro, "euro").replace(" €", "")}
                        <span style={{ fontSize: "12px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {activeCategory === "apercu" && <WeekTracker alcoholDaysMap={buildAlcoholDaysMap(events, alcoholFreeDays)} onToggleDay={onToggleAlcoholFreeDay} />}

          {activeCategory === "records" && recordCards.length > 0 && (
            <StatSection title="Tes records" arrowColor={COLORS.amber}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {recordCards.map((r) => (
                  <div
                    key={r.label}
                    style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px", display: "flex", alignItems: "center", gap: "12px" }}
                  >
                    <span style={{ width: "4px", height: "28px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, fontWeight: 600 }}>{r.label}</div>
                      <div style={{ fontSize: "15px", fontWeight: 700 }}>{r.value}</div>
                    </div>
                    <div style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", color: COLORS.amberDark, fontWeight: 700 }}>{r.sub}</div>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {activeCategory === "boissons" && (
          <>
          <StatSection title="Tes produits préférés" arrowColor={COLORS.amber} showBottomDivider>
            {drinksByCount.length === 0 ? (
              <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Commande quelques boissons et on te dira vite lesquelles tu préfères !</p>
            ) : (
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {drinksByCount.map((r, i, arr) => (
                  <button
                    key={r.drinkId}
                    onClick={() => openDrink && openDrink(r.drinkId)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{drinkNames[r.drinkId] || "…"}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.value}</span> <span style={{ color: COLORS.inkSoft }}>verre{r.value > 1 ? "s" : ""}</span></span></span>
                  </button>
                ))}
              </div>
            )}
          </StatSection>

          {/* Dérivés des bières (Mazout, Tango…) et des spiritueux (Coca, Tonic…) : nombre de verres par dérivé, les deux listes réunies. Le verre compte aussi pour son produit de base (classement ci-dessus).
              Carte masquée tant qu'aucun verre n'a de dérivé. */}
          {derivativesByCount.length > 0 && (
            <StatSection title="Tes dérivés préférés" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {derivativesByCount.map((r, i, arr) => (
                  <div
                    key={r.code}
                    style={{
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.name}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.value}</span> <span style={{ color: COLORS.inkSoft }}>verre{r.value > 1 ? "s" : ""}</span></span></span>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {(newDrinksCount > 0 || priceStats?.avgPrice != null) && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
              {[
                newDrinksCount > 0 && { label: "Nouveaux produits découverts", value: newDrinksCount, isNumber: true },
                priceStats?.avgPrice != null && { label: "Prix moyen payé", value: formatMoney(priceStats.avgPrice, "euro"), isMoney: true },
                priceStats?.maxPrice != null && maxPriceDrinkName && { label: "Boisson la plus chère", value: maxPriceDrinkName, sub: formatMoney(priceStats.maxPrice, "euro"), subIsMoney: true },
              ]
                .filter(Boolean)
                .map((tile) => (
                  <div key={tile.label} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "4px" }}>{tile.label}</div>
                    <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: tile.isNumber ? COLORS.amber : COLORS.ink }}>
                      {tile.isMoney ? (
                        <>
                          <span style={{ color: COLORS.amber }}>{tile.value.replace(" €", "")}</span>
                          <span style={{ fontSize: "12px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                        </>
                      ) : (
                        tile.value
                      )}
                    </div>
                    {tile.sub && (
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "12px", fontWeight: 700, marginTop: "2px" }}>
                        {tile.subIsMoney ? (
                          <>
                            <span style={{ color: COLORS.amber }}>{tile.sub.replace(" €", "")}</span>
                            <span style={{ color: COLORS.inkSoft }}> €</span>
                          </>
                        ) : (
                          <span style={{ color: COLORS.amberDark }}>{tile.sub}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}

          <StatSection title="Répartition par catégorie" arrowColor={COLORS.amber} showBottomDivider>
            {categoryRanking.length === 0 ? (
              <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Bières, vins, cocktails... plus tu enregistres de boissons, plus cette répartition prend forme.</p>
            ) : (
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {categoryRanking.map((r, i, arr) => (
                  <div key={r.category} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.category}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.quantity}</span> <span style={{ color: COLORS.inkSoft }}>verre{r.quantity > 1 ? "s" : ""}</span></span></span>
                  </div>
                ))}
              </div>
            )}
          </StatSection>

          {beerStyleRanking.length > 0 && (
            <StatSection title="Ton style de bière préféré" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {beerStyleRanking.map((r, i, arr) => (
                  <div key={r.style} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.style}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.quantity}</span> <span style={{ color: COLORS.inkSoft }}>verre{r.quantity > 1 ? "s" : ""}</span></span></span>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {brandRanking.length > 0 && (
            <StatSection title="Marques les plus consommées" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {brandRanking.map((r, i, arr) => (
                  <div key={r.brand} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.brand}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.quantity}</span> <span style={{ color: COLORS.inkSoft }}>verre{r.quantity > 1 ? "s" : ""}</span></span></span>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {breweryRanking.length > 0 && (
            <StatSection title="Producteurs les plus consommés" arrowColor={COLORS.amber} showBottomDivider>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {breweryRanking.map((r, i, arr) => (
                  <div key={r.brewery} style={{ padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none", display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.brewery}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.quantity}</span> <span style={{ color: COLORS.inkSoft }}>verre{r.quantity > 1 ? "s" : ""}</span></span></span>
                  </div>
                ))}
              </div>
            </StatSection>
          )}

          {drinksByCalories.length > 0 && (
            <StatSection title="Boissons les plus caloriques" arrowColor={COLORS.amber}>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {drinksByCalories.map((r, i, arr) => (
                  <button
                    key={r.drinkId}
                    onClick={() => openDrink && openDrink(r.drinkId)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{drinkNames[r.drinkId] || "…"}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.inkSoft }}>≈ </span><span style={{ color: COLORS.amber }}>{formatCount(Math.round(r.value))}</span><span style={{ color: COLORS.inkSoft }}> kcal</span></span></span>
                  </button>
                ))}
              </div>
            </StatSection>
          )}
          </>
          )}

          {activeCategory === "depenses" && (
          <StatSection title="Produits pour lesquels tu as le plus dépensé" arrowColor={COLORS.amber} showBottomDivider>
            {drinksBySpend.length === 0 ? (
              <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Reviens ici après quelques tournées pour voir où part ton argent.</p>
            ) : (
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {drinksBySpend.map((r, i, arr) => (
                  <button
                    key={r.drinkId}
                    onClick={() => openDrink && openDrink(r.drinkId)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{drinkNames[r.drinkId] || "…"}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", color: COLORS.amberDark, fontWeight: 700, fontSize: "13px", textAlign: "right", flex: 1 }}>{formatMoney(r.value, "euro").replace(" €", "")}<span style={{ fontSize: "11px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span></span></span>
                  </button>
                ))}
              </div>
            )}
          </StatSection>
          )}

          {activeCategory === "lieux" && (
          <>
          {venuesByVisits[0] && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "14px", color: COLORS.chalkWhite }}>Ton QG</span>
              </div>
              <button
                onClick={() => openVenue(venuesByVisits[0].venueId)}
                style={{ background: COLORS.surfaceAlt, color: COLORS.chalkWhite, borderRadius: "14px", padding: "16px", marginBottom: "20px", border: "none", cursor: "pointer", width: "100%", textAlign: "left" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber }}>{venueNames[venuesByVisits[0].venueId] || "…"}</div>
                  <span style={{ fontSize: "12.5px" }}>
                    <span style={{ color: COLORS.amber, fontWeight: 700 }}>{venuesByVisits[0].value}</span> <span style={{ color: COLORS.inkSoft }}>visite{venuesByVisits[0].value > 1 ? "s" : ""}</span>
                  </span>
                </div>
              </button>
            </>
          )}

          {(newVenuesCount > 0 || cityCountryStats.distinctCities > 0 || venueSpendAvg != null || longestVenue) && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
              {[
                newVenuesCount > 0 && { label: "Lieux découverts", value: newVenuesCount },
                cityCountryStats.distinctCities > 0 && { label: "Villes différentes visitées", value: cityCountryStats.distinctCities },
                cityCountryStats.distinctCountries > 0 && { label: "Pays différents visités", value: cityCountryStats.distinctCountries },
                venueSpendAvg != null && { label: "Dépense moy. / lieu", value: formatMoney(venueSpendAvg, "euro"), isMoney: true },
              ]
                .filter(Boolean)
                .map((tile) => (
                  <div key={tile.label} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "4px" }}>{tile.label}</div>
                    {tile.isMoney ? (
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: COLORS.amber }}>
                        {tile.value.replace(" €", "")}
                        <span style={{ fontSize: "12px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span>
                      </div>
                    ) : (
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: COLORS.amber }}>{tile.value}</div>
                    )}
                    {tile.subMin != null && (
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "12px", color: COLORS.amber, fontWeight: 700, marginTop: "2px" }}>
                        {String(Math.floor(tile.subMin / 60)).padStart(2, "0")} <span style={{ color: COLORS.ink }}>H</span> {String(tile.subMin % 60).padStart(2, "0")}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}

          <StatSection title="Classement par visites" arrowColor={COLORS.amber}>
            {venuesByVisitsMerged.length === 0 ? (
              <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Check-in dans un lieu et il apparaîtra ici.</p>
            ) : (
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {venuesByVisitsMerged.map((r, i, arr) => {
                  const isSpecialPlace = r.venueId === "@home" || r.venueId === "@event";
                  return (
                  <button
                    key={r.venueId}
                    onClick={() => !isSpecialPlace && openVenue(r.venueId)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: isSpecialPlace ? "default" : "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{venueDisplayName(r.venueId)}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{r.value}</span> <span style={{ color: COLORS.inkSoft }}>visite{r.value > 1 ? "s" : ""}</span></span></span>
                  </button>
                  );
                })}
              </div>
            )}
          </StatSection>

          {(homeStats?.visits > 0 || eventStats?.visits > 0) && (
            <div style={{ display: "grid", gridTemplateColumns: homeStats?.visits > 0 && eventStats?.visits > 0 ? "1fr 1fr" : "1fr", gap: "10px", marginTop: "14px" }}>
              {homeStats?.visits > 0 && (
                <div style={{ background: COLORS.surfaceAlt, borderRadius: "14px", padding: "16px" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "16px", color: COLORS.amber, marginBottom: "4px" }}>@Home</div>
                  <div style={{ fontSize: "12.5px", color: COLORS.chalkWhite }}>
                    <span style={{ color: COLORS.amber, fontWeight: 700 }}>{homeStats.visits}</span> session{homeStats.visits > 1 ? "s" : ""}
                  </div>
                  {homeStats.spendEuro > 0 && <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "2px" }}><EuroAmount value={homeStats.spendEuro} /> dépensés</div>}
                </div>
              )}
              {eventStats?.visits > 0 && (
                <div style={{ background: COLORS.surfaceAlt, borderRadius: "14px", padding: "16px" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "16px", color: COLORS.amber, marginBottom: "4px" }}>@Event</div>
                  <div style={{ fontSize: "12.5px", color: COLORS.chalkWhite }}>
                    <span style={{ color: COLORS.amber, fontWeight: 700 }}>{eventStats.visits}</span> session{eventStats.visits > 1 ? "s" : ""}
                  </div>
                  {eventStats.spendEuro > 0 && <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "2px" }}><EuroAmount value={eventStats.spendEuro} /> dépensés</div>}
                </div>
              )}
            </div>
          )}
          </>
          )}

          {activeCategory === "depenses" && (
          <StatSection title="Classement par argent dépensé" arrowColor={COLORS.amber}>
            {venuesBySpend.length === 0 ? (
              <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Tes dépenses par lieu s'afficheront ici dès ta première tournée.</p>
            ) : (
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {venuesBySpend.map((r, i, arr) => (
                  <button
                    key={r.venueId}
                    onClick={() => openVenue(r.venueId)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{venueNames[r.venueId] || "…"}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", color: COLORS.amberDark, fontWeight: 700, fontSize: "13px", textAlign: "right", flex: 1 }}>{formatMoney(r.value, "euro").replace(" €", "")}<span style={{ fontSize: "11px", color: COLORS.inkSoft, fontWeight: 700 }}> €</span></span></span>
                  </button>
                ))}
              </div>
            )}
          </StatSection>
          )}

          {activeCategory === "social" && (
          <>
          {rankedBibrosBySharedRounds[0] && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <span style={{ width: "4px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "14px", color: COLORS.chalkWhite }}>Ton compagnon de sortie n°1</span>
              </div>
              <div style={{ background: COLORS.surfaceAlt, color: COLORS.chalkWhite, borderRadius: "14px", padding: "16px", marginBottom: "20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber }}>{rankedBibrosBySharedRounds[0].bibro.alias || rankedBibrosBySharedRounds[0].bibro.name}</div>
                  <span style={{ fontSize: "12.5px" }}>
                    <span style={{ color: COLORS.amber, fontWeight: 700 }}>{formatCount(rankedBibrosBySharedRounds[0].count)}</span> <span style={{ color: COLORS.inkSoft }}>tournée{rankedBibrosBySharedRounds[0].count > 1 ? "s" : ""} commune{rankedBibrosBySharedRounds[0].count > 1 ? "s" : ""}</span>
                  </span>
                </div>
              </div>
            </>
          )}

          {(newBibaxMetCount > 0 || avgBibaxPerSalon != null) && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
              {[
                newBibaxMetCount > 0 && { label: "Bibax rencontrés", value: newBibaxMetCount },
                avgBibaxPerSalon != null && { label: "Bibax en moy. par salon", value: avgBibaxPerSalon },
              ]
                .filter(Boolean)
                .map((tile) => (
                  <div key={tile.label} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: "11px", color: COLORS.inkSoft, marginBottom: "4px" }}>{tile.label}</div>
                    <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>{tile.value}</div>
                  </div>
                ))}
            </div>
          )}

          {rankedBibrosBySharedVenues.length > 0 && (
            <StatSection title="Avec qui tu visites le plus de lieux différents" arrowColor={COLORS.amber}>
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {rankedBibrosBySharedVenues.map((r, i, arr) => (
                  <button
                    key={r.bibro.code}
                    onClick={() => openBibro && openBibro(r.bibro.code)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.bibro.alias || r.bibro.name}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{formatCount(r.count)}</span> <span style={{ color: COLORS.inkSoft }}>lieu{r.count > 1 ? "x" : ""}</span></span></span>
                  </button>
                ))}
              </div>
            </StatSection>
          )}

          <StatSection title="Classement par Bibax" arrowColor={COLORS.amber}>
            {rankedBibrosBySharedRounds.length === 0 ? (
              <p style={{ color: COLORS.inkSoft, fontSize: "13.5px", fontStyle: "italic" }}>Partage une tournée avec un Bibax et il apparaîtra ici.</p>
            ) : (
              <div style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "4px 14px" }}>
                {rankedBibrosBySharedRounds.map((r, i, arr) => (
                  <button
                    key={r.bibro.code}
                    onClick={() => openBibro && openBibro(r.bibro.code)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.paperAlt}` : "none",
                      padding: "10px 0",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong style={{ display: "inline-block", width: "16px", textAlign: "right" }}>{i + 1}</strong><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} />{r.bibro.alias || r.bibro.name}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", width: "100px", flexShrink: 0 }}><span style={{ width: "1px", height: "14px", background: COLORS.paperAlt }} /><span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", textAlign: "right", flex: 1 }}><span style={{ color: COLORS.amber }}>{formatCount(r.count)}</span> <span style={{ color: COLORS.inkSoft }}>tournée{r.count > 1 ? "s" : ""}</span></span></span>
                  </button>
                ))}
              </div>
            )}
          </StatSection>
          </>
          )}
        </>
      )}
    </>
  );
}
