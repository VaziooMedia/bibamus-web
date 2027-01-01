// ============================================================
// Composant principal de l'app — pour l'instant : charge les
// répertoires partagés depuis Supabase et affiche la page Home.
// Les autres écrans seront branchés au fur et à mesure des
// prochains blocs.
// ============================================================
import React, { useState, useEffect } from "react";
import { NavigationContext, ProfileNavContext, CareZeroContext } from "./contexts.js";
import { EVENT_TYPES } from "./events.js";
import { mergeConfirmedBibax } from "./bibaxListMerge.js";
import { isHomeCheckScreen } from "./checkFlow.js";
import { BottomNav } from "./components/ui.jsx";
import { useCareZero } from "./hooks/useCareZero.js";
import { useHideOnScroll } from "./hooks/useHideOnScroll.js";
import { useDrinkReturnMemo } from "./hooks/useDrinkReturnMemo.js";
import { useProfilePosition } from "./hooks/useProfilePosition.js";
import { ErrorBoundary, installGlobalCrashReporting } from "./components/ErrorBoundary.jsx";
import { HomeScreen } from "./components/HomeScreen.jsx";
import { BarcodeScannerModal } from "./components/BarcodeScannerModal.jsx";
import { LinkedScanResultsModal } from "./components/LinkedScanResultsModal.jsx";
import { BibaMapScreen } from "./components/BibaMapScreen.jsx";
import { isBottomNavHidden } from "./bottomNav.js";
import { BibamusLogoFull, NavIcon } from "./components/icons.jsx";
import { LoadingScreen } from "./components/LoadingScreen.jsx";
import { HomeTour, shouldShowHomeTour } from "./components/HomeTour.jsx";
import { BibaGoTour, shouldShowBibaGoTour } from "./components/BibaGoTour.jsx";
import { COLORS } from "./constants.js";
import { AuthScreen, ResetPasswordScreen } from "./components/AuthScreen.jsx";
import { PublicLinkGate } from "./components/PublicCardScreen.jsx";
import { SessionHubScreen, RepertoireHubScreen, ComingSoonScreen } from "./components/HubScreens.jsx";
import { BibaxDirectoryScreen } from "./components/BibaxDirectoryScreen.jsx";
import { VenueDirectoryScreen } from "./components/VenueDirectoryScreen.jsx";
import { EventDashboardScreen } from "./components/EventDashboardScreen.jsx";
import { DrinkCheckScreen } from "./components/DrinkCheckScreen.jsx";
import { SalonTabsScreen } from "./components/SalonTabsScreen.jsx";
import { BibaMusicScreen } from "./components/BibaMusicScreen.jsx";
import { BibaPulseScreen } from "./components/BibaPulseScreen.jsx";
import { BibaPingScreen } from "./components/BibaPingScreen.jsx";
import { DrinkBibaxChecksScreen } from "./components/DrinkBibaxChecksScreen.jsx";
import { StoryCreateScreen } from "./components/StoryCreateScreen.jsx";
import { StoriesBar } from "./components/StoriesBar.jsx";
import { StoryViewer } from "./components/StoryViewer.jsx";
import { BibaxProfilePreviewScreen } from "./components/BibaxProfilePreviewScreen.jsx";
import { RoundComposeScreen } from "./components/RoundComposeScreen.jsx";
import { RoundTicketScreen } from "./components/RoundTicketScreen.jsx";
import { NewEventScreen } from "./components/NewEventScreen.jsx";
import { JoinSalonScreen } from "./components/JoinSalonScreen.jsx";
import { BibaPlayHubScreen } from "./components/BibaPlayHubScreen.jsx";
import { CoinFlipScreen } from "./components/CoinFlipScreen.jsx";
import { SpinWheelScreen } from "./components/SpinWheelScreen.jsx";
import { DiceRollScreen } from "./components/DiceRollScreen.jsx";
import { NumberDrawScreen } from "./components/NumberDrawScreen.jsx";
import { FortuneWheelScreen } from "./components/FortuneWheelScreen.jsx";
import { CheckersScreen } from "./components/CheckersScreen.jsx";
import { BibaNoxScreen } from "./components/BibaNoxScreen.jsx";
import { BarLifeScreen } from "./components/BarLifeScreen.jsx";
import { WalletScreen } from "./components/WalletScreen.jsx";
import { BibaRoundScreen } from "./components/BibaRoundScreen.jsx";
import { PredictHubScreen, PredictGameScreen, ANSWER_DURATION_SECONDS } from "./components/PredictScreens.jsx";
import { MenuSetupScreen } from "./components/MenuSetupScreen.jsx";
import { DrinksDirectoryScreen } from "./components/DrinksDirectoryScreen.jsx";
import { SubmitDrinkWizardScreen } from "./components/SubmitDrinkWizardScreen.jsx";
import { SubmitVenueWizardScreen } from "./components/SubmitVenueWizardScreen.jsx";
import { VenueDetailScreen } from "./components/VenueDetailScreen.jsx";
import { VenueMenuCategoriesScreen } from "./components/VenueMenuCategoriesScreen.jsx";
import { VenueCategoryDrinksScreen } from "./components/VenueCategoryDrinksScreen.jsx";
import { DrinkDetailScreen } from "./components/DrinkDetailScreen.jsx";
import { ProfileHubScreen } from "./components/ProfileHubScreen.jsx";
import { BibaClubsListScreen } from "./components/BibaClubsListScreen.jsx";
import { BibaCalScreen } from "./components/BibaCalScreen.jsx";
import { setBibaCalDefaultRadius, setBibaCalDefaultView, loadPrivateEventGuests, setPrivateEventRoom } from "./data/bibaCal.js";
import { BibaFlashScreen } from "./components/BibaFlashScreen.jsx";
import { BibaCareScreen } from "./components/BibaCareScreen.jsx";
import { CreateClubScreen } from "./components/CreateClubScreen.jsx";
import { ClubDetailScreen } from "./components/ClubDetailScreen.jsx";
import { MyPhotosScreen } from "./components/MyPhotosScreen.jsx";
import { WrappedScreen } from "./components/WrappedScreen.jsx";
import { SettingsScreen, EventSettingsScreen, WaterAlertSettingsScreen } from "./components/MinorScreens.jsx";
import { MyProductsHubScreen, MyProductsListScreen } from "./components/MyProductsScreens.jsx";
import { MyDrinkChecksScreen } from "./components/MyDrinkChecksScreen.jsx";
import { AccountScreen, FieldEditScreen, GenderEditScreen, EmailViewScreen, UsernameEditScreen, PhoneEditScreen, LocationEditScreen, PhotoEditScreen, DeactivateAccountScreen, SettingsComingSoonScreen, PublicProfileScreen, SocialLinkEditScreen } from "./components/AccountScreen.jsx";
import { consumePushDestination, parsePrivateEventPush, findPrivateEventIdForPush } from "./data/pushDestination.js";
import { FeaturesScreen, FeaturesClubsScreen, FeaturesBibaCalScreen, FeaturesBibaFlashScreen, FeaturesBibaCareScreen } from "./components/FeaturesScreens.jsx";
import { SecurityScreen, PasswordChangeScreen, EmailVerifyScreen, ResetSessionsScreen, DataExportScreen, BlockedUsersScreen, PermissionsScreen, MyStatsPrivacyScreen, StoryTagsPrivacyScreen } from "./components/SecurityScreen.jsx";
import { NotificationsScreen } from "./components/NotificationsScreen.jsx";
import { PreferencesScreen, StorySettingsScreen, ChoiceScreen, VolumeWeightScreen } from "./components/PreferencesScreen.jsx";
import { AppearanceScreen, AppIconScreen } from "./components/AppearanceScreen.jsx";
import { ConnectScreen, SpotifyDetailScreen } from "./components/ConnectScreen.jsx";
import { HelpSupportScreen, ContactFormScreen, AboutScreen } from "./components/HelpSupportScreen.jsx";
import { SearchScreen } from "./components/SearchScreen.jsx";
import { NotificationsFeedScreen } from "./components/NotificationsFeedScreen.jsx";
import { BibaSoloScreen } from "./components/BibaSoloScreen.jsx";
import { clearMyStatsMemory } from "./components/MyStatsScreen.jsx";
import { MyHistoryScreen, clearMyHistoryMemory, hasMyHistoryMemory } from "./components/MyHistoryScreen.jsx";
import { MyFavoritesScreen, MyFavoritesListScreen } from "./components/MyFavoritesScreen.jsx";
import { hasListMemory, pruneListMemories, FICHE_SCREENS } from "./hooks/useListReturn.js";
import { MyPlaceChecksScreen } from "./components/MyPlaceChecksScreen.jsx";
import { EventHistoryDetailScreen } from "./components/EventHistoryDetailScreen.jsx";
import { BreweryDirectoryScreen } from "./components/BreweryDirectoryScreen.jsx";
import { ShopDirectoryScreen } from "./components/ShopDirectoryScreen.jsx";
import { ShopDetailScreen } from "./components/ShopDetailScreen.jsx";
import { BrandDirectoryScreen } from "./components/BrandDirectoryScreen.jsx";
import { BreweryDetailScreen, BrandDetailScreen } from "./components/BreweryBrandDetailScreens.jsx";
import { BibrosListScreen, BibroDetailScreen, AddBibroScreen, MutualBibaxScreen, BibroBibaxListScreen, BibroClubsScreen } from "./components/BibrosScreens.jsx";
import { DeleteAccountScreen } from "./components/DeleteAccountScreen.jsx";
import { CheckConfirmedToast } from "./components/CheckConfirmedToast.jsx";
import {
  loadMyTastedDrinkIds,
  setDrinkTastedServer,
  loadBreweriesDirectory,
  loadBrandsDirectory,
  createPublicVenue,
  createDrink,
  updateDrink,
  rateMyDrink,
  unrateMyDrink,
  updatePublicVenue,
  deletePublicVenue,
  uploadDrinkPhoto,
  getSession,
  onAuthStateChange,
  loadMyProfile,
  markHomeTourSeen,
  markBibaGoTourSeen,
  lookupBibroCode,
  uploadMyAvatarPhoto,
  loadFeatureFlags,
  trackEvent,
  sendBibaxRequest,
  respondBibaxRequest,
  removeBibax,
  removeBibaxByCode,
  blockUser,
  loadMyBibax,
  loadMyBibaxOrNull,
  loadPendingBibaxRequests,
  loadSentBibaxRequests,
  loadBibaxSuggestions,
  loadRoomStories,
  loadPulseStories,
  loadStoryById,
  emitEvent,
  updateMyProfile,
  signOut,
  countMyUnreadNotifications,
  subscribeToMyNotifications,
  loadClubMembers,
  linkSalonToClub,
  loadMutualBibaxList,
  attachUsernames,
  recordVenueCheckIn,
  publishVenueCheckInToPulse,
  submitVenueRating,
  removeVenueRating,
  recordDrinkCheckIn,
  loadMyDrinkCheckinCount,
  publishDrinkCheckInToPulse,
  loadDrinksByIds,
  sendPushNotification,
  createSalonInviteNotification,
  loadVenuesByIds,
  toggleFavoriteVenue,
  addFavoriteVenues,
  toggleFavoriteBibax,
  toggleFavoriteDrink,
  addFavoriteBibax,
  loadMyFavorites,
  toggleWishlistDrinkServer,
  addWishlistDrinks,
  loadMyWishlist,
  recordRoundOrders,
  markRoundPaid,
  recordPartialPayment,
  recordRoundTip,
  deleteRoundTip,
  deleteRoundOrders,
  deleteRoundOrdersByEvent,
  loadDrinkLinkedEntities,
  sendNotification,
  publishRoomLaunchToPulse,
  publishRoomJoinToPulse,
  loadMyNotifications,
} from "./data/sharedDirectories.js";
import { loadSalon, createSalon, saveSalon, subscribeToSalon, loadMyActiveSalons, declineSalonInvite } from "./data/salons.js";
import { loadPredictGame, createPredictGame, savePredictGame, subscribeToPredictGame, generatePredictGameCode } from "./data/predictGames.js";
import { completeSpotifyAuth } from "./data/spotify.js";
import { useUsernameDeepLink } from "./hooks/useUsernameDeepLink.js";
import { randomCode, capitalizeFirst, todayISO, normalizeEvent, myShareOfEvent, nextId, resolveMenuItem, resolveVenueMenuForEvent, genderAgree, directoryDrinkIdsConsumedBy, buildHomeServe, withHomeServe, withoutHomeDrink, buildDrinkCheck, withDrinkCheck, withVenueChange, roundOrderRows, personalDrinkRecord, personalRoundId, safeServingMode } from "./utils.js";
import { BEER_TYPES } from "./constants.js";
import { notify } from "./components/MessageToast.jsx";

// ---------- Données personnelles (restent sur cet appareil, pas partagées) ----------
function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // best-effort
  }
}

// Résout une fiche par identifiant, en suivant automatiquement un éventuel tombstone (fiche
// fusionnée dans une autre) vers la fiche réellement conservée — pour qu'un ancien favori, un
// check-in resté en local, ou tout simple lien vers l'ancien identifiant continue d'aboutir à
// la bonne fiche plutôt qu'à un écran vide ou obsolète.
function resolveEntity(directory, id) {
  let current = directory.find((e) => e.id === id);
  let hops = 0;
  while (current && current.status === "duplicate" && current.duplicateOfId && hops < 5) {
    current = directory.find((e) => e.id === current.duplicateOfId);
    hops++;
  }
  return current;
}

const MIN_SPLASH_MS = 2000;

// Un Push de rappel BibaCal touché alors que l'app était fermée ouvre l'app sur le centre de notifications : le service worker ouvre /?ouvrir=notifications
// (la connexion reste requise avant). Lu une seule fois au chargement du fichier, pour ne pas dépendre du nombre de fois où React initialise l'écran.
const OPEN_NOTIFICATIONS_AT_START = new URLSearchParams(window.location.search).get("ouvrir") === "notifications";
// Même chose pour un Push « BibaFlash » (une nouvelle anecdote) : le service worker ouvre /?ouvrir=flash, et l'app arrive directement sur l'écran BibaFlash.
const OPEN_BIBAFLASH_AT_START = new URLSearchParams(window.location.search).get("ouvrir") === "flash";
// Et pour le rappel du soir « BibaCare » : /?ouvrir=care, la page de la pause à remplir.
const OPEN_BIBACARE_AT_START = new URLSearchParams(window.location.search).get("ouvrir") === "care";
// Et pour des Fizz gagnés (Push « BibaPlay ») : /?ouvrir=fizz, le portefeuille.
const OPEN_WALLET_AT_START = new URLSearchParams(window.location.search).get("ouvrir") === "fizz";
// Les pages de BibaCare : un seul composant, gardé monté de l'une à l'autre. "reminder" : l'arrivée depuis le Push du soir, qui mène à la pause à remplir.
const CARE_VIEWS = { bibaCare: "hub", bibaCarePause: "pause", bibaCareDays: "days", bibaCareTobacco: "tobacco", bibaCareCaffeine: "caffeine", bibaCareDayAfter: "dayafter", bibaCareReminder: "reminder" };
const CARE_SCREENS = { hub: "bibaCare", pause: "bibaCarePause", days: "bibaCareDays", tobacco: "bibaCareTobacco", caffeine: "bibaCareCaffeine", dayafter: "bibaCareDayAfter" };

export default function App() {
  // Permet d'accéder directement à la suppression de compte via l'URL bibamus.app/delete-account
  // (exigence Google : accessible même sans ouvrir l'app normalement) — la connexion reste
  // requise, mais on atterrit directement sur cet écran plutôt que sur l'accueil.
  const [screen, setScreen] = useState(() => {
    if (window.location.pathname === "/delete-account") {
      // Nettoie immédiatement l'URL — sinon un simple rechargement de page renverrait sans
      // fin vers cet écran, l'app ne changeant jamais l'URL du navigateur par elle-même.
      window.history.replaceState(null, "", "/");
      return "deleteAccount";
    }
    if (OPEN_NOTIFICATIONS_AT_START) return "notificationsFeed";
    if (OPEN_BIBAFLASH_AT_START) return "bibaFlash";
    if (OPEN_BIBACARE_AT_START) return "bibaCareReminder";
    if (OPEN_WALLET_AT_START) return "wallet";
    return "home";
  });
  // Après avoir lu l'adresse (une seule fois, plus haut), on la nettoie : un rechargement ne ramènera pas sur les notifications.
  useEffect(() => {
    if (OPEN_NOTIFICATIONS_AT_START || OPEN_BIBAFLASH_AT_START || OPEN_BIBACARE_AT_START || OPEN_WALLET_AT_START) window.history.replaceState(null, "", "/");
  }, []);

  // Changer d'écran ne recharge jamais vraiment la page (tout reste dans le même conteneur
  // défilant) — sans ça, un écran hérite de la position de défilement laissée par le précédent,
  // au lieu de toujours démarrer en haut.
  const mainScrollRef = React.useRef(null);
  // Retour sur la fiche produit depuis un lieu ou un profil Bibax ouvert via l'onglet Biba360 : la fiche se replace
  // elle-même (même onglet, même hauteur), on ne remonte donc pas en haut.
  const drinkReturn = useDrinkReturnMemo(screen);
  // La mémoire d'une liste est relevée AVANT que la page n'écrive dans la sienne : une page qui sauvegarde dès son premier affichage (la liste des Bibax, par exemple)
  // créerait sinon sa mémoire avant l'effet ci-dessous, et une première entrée serait prise pour un retour (donc sans remonter en haut).
  const listMemoryOnEntryRef = React.useRef(false);
  React.useLayoutEffect(() => {
    listMemoryOnEntryRef.current = hasListMemory(screen);
  }, [screen]);
  useEffect(() => {
    // Norme du retour d'une fiche sur une liste (hooks/useListReturn.js) : la mémoire des listes ne vit que dans la boucle « liste <-> fiches ». Hors d'une fiche, on l'efface :
    // une entrée dans une liste depuis sa page parent repart toujours de zéro.
    pruneListMemories(screen);
    if (drinkReturn.keepsScroll(screen, viewedDrinkId)) return;
    // Retour sur « Mon Historique » depuis une fiche : l'écran se replace lui-même à la hauteur où l'on l'avait laissé.
    if (screen === "eventHistory" && hasMyHistoryMemory()) return;
    // Idem pour toute page de liste qui suit la norme du retour d'une fiche (hooks/useListReturn.js) : elle se replace elle-même à la hauteur où l'on l'avait laissée.
    if (listMemoryOnEntryRef.current) return;
    mainScrollRef.current?.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Barre du bas : repliée quand on fait défiler vers le bas, de retour dès qu'on remonte. L'élément qui
  // défile n'existe qu'une fois connecté et profil chargé : on le garde aussi en état pour que le suivi
  // s'y accroche à ce moment-là. Sur l'accueil, la barre reste fixe.
  const [mainScrollEl, setMainScrollEl] = useState(null);
  const attachMainScroll = React.useCallback((el) => {
    mainScrollRef.current = el;
    setMainScrollEl(el);
  }, []);
  const bottomNavHidden = useHideOnScroll(mainScrollEl, screen, screen !== "home");
  // BibaPing : une discussion ouverte cache aussi la barre du bas, pour que le champ de message descende.
  const [bibaPingChatOpen, setBibaPingChatOpen] = useState(false);
  // BibaPulse : le fil suit la règle du défilement (barre repliée en descendant, de retour dès qu'on remonte), mais la rédaction
  // d'une publication cache la barre pour laisser la place au clavier : l'écran BibaPulse nous le signale (onComposingChange).
  const [bibaPulseComposing, setBibaPulseComposing] = useState(false);
  // BibaCal en vue Carte : la barre du bas est masquée (BibaCalScreen le signale ; elle remet « faux » en quittant l'écran).
  const [bibaCalMapOpen, setBibaCalMapOpen] = useState(false);
  // BibaRound, page « Ticket » : la barre du bas est masquée (BibaRoundScreen le signale ; elle remet « faux » en quittant l'écran). Le ticket de BibaRoom (écran « roundTicket ») la masque d'office (bottomNav.js).
  const [bibaRoundTicketOpen, setBibaRoundTicketOpen] = useState(false);

  // BibaMusic — retour de la connexion Spotify (OAuth PKCE). Le code d'autorisation arrive en
  // paramètre d'URL sur bibamus.app/spotify-callback ; on le conserve ici jusqu'à ce que la
  // session soit chargée, seul moment où on peut réellement finaliser l'échange.
  const [spotifyAuthCode, setSpotifyAuthCode] = useState(() => {
    if (window.location.pathname === "/spotify-callback") {
      const code = new URLSearchParams(window.location.search).get("code");
      window.history.replaceState(null, "", "/");
      return code;
    }
    return null;
  });

  // Répertoires partagés (Supabase)
  const [breweriesDirectory, setBreweriesDirectory] = useState([]);
  const [brandsDirectory, setBrandsDirectory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Session (Supabase Auth) — l'app entière reste bloquée tant qu'aucun compte réel n'est
  // connecté. authChecked distingue "en cours de vérification" de "vérifié, pas connecté".
  const [session, setSession] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  // Arrivée par le lien de l'e-mail « Mot de passe oublié » : bibamus.app/reset-password (ou, si cette adresse n'est pas autorisée dans Supabase, la page d'accueil avec « type=recovery »
  // dans l'adresse). Le lien ouvre une session ; on garde l'écran « Choisis ton nouveau mot de passe » devant l'app tant que le mot de passe n'est pas enregistré.
  // L'adresse n'est pas modifiée ici : la bibliothèque Supabase doit encore y lire les jetons ; elle est nettoyée à la fin.
  const [recovery, setRecovery] = useState(() => window.location.pathname === "/reset-password" || /[#&]type=recovery(&|$)/.test(window.location.hash));
  // Au démarrage, l'écran de chargement reste au moins le temps que l'animation de la bouteille
  // arrive à son terme, même si l'app est prête avant.
  const [splashDone, setSplashDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);
  const [featureFlags, setFeatureFlags] = useState({});

  useEffect(() => {
    loadFeatureFlags().then(setFeatureFlags);
  }, []);

  // Références toujours à jour (contrairement à des variables normales, qui resteraient
  // figées à leur valeur du montage dans les gestionnaires installés une seule fois ci-dessous).
  const screenRef = React.useRef(screen);
  const bibroCodeRef = React.useRef(null);
  useEffect(() => {
    screenRef.current = screen;
  });
  useEffect(() => {
    trackEvent("screen_view", screen, bibroCodeRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  useEffect(() => {
    installGlobalCrashReporting(() => ({ screen: screenRef.current, bibroCode: bibroCodeRef.current }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Données personnelles — le profil (avec le code Bibax) vient désormais du serveur, lié au
  // compte, plutôt que d'être généré localement à chaque appareil. profileLoaded distingue "en
  // cours de récupération" de "récupéré" — évite d'afficher un instant l'écran d'onboarding
  // (nom vide) pendant le bref délai où le profil n'est pas encore arrivé du serveur.
  const [profile, setProfile] = useState({ name: "", avatarUrl: null, myBibroCode: null });

  // Recharge les feature flags une fois le pays connu — une éventuelle surcharge par pays ne
  // peut s'appliquer qu'à partir de ce moment.
  useEffect(() => {
    if (profile.country) loadFeatureFlags(profile.country).then(setFeatureFlags);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.country]);
  useEffect(() => {
    bibroCodeRef.current = profile.myBibroCode;
  }, [profile.myBibroCode]);
  const [profileLoaded, setProfileLoaded] = useState(false);
  // La visite de l'accueil (nouveau compte, première connexion) : le compte pour lequel elle a été fermée pendant cette ouverture de l'app — elle ne revient pas, même si l'enregistrement en base n'a pas abouti (hors ligne…).
  const [tourClosedFor, setTourClosedFor] = useState(null);
  // La visite de BibaGo : même principe (compte pour lequel elle a été fermée pendant cette ouverture) + `bibagoTourManual` quand la personne la relance avec le bouton « ? » de BibaGo.
  const [bibagoTourClosedFor, setBibagoTourClosedFor] = useState(null);
  const [bibagoTourManual, setBibagoTourManual] = useState(false);
  useEffect(() => {
    if (screen !== "sessionHub") setBibagoTourManual(false); // quitter BibaGo (retour…) annule une visite relancée à la main
  }, [screen]);
  const [spotifyConnectResult, setSpotifyConnectResult] = useState(null);
  const [viewedBibaxProfileCode, setViewedBibaxProfileCode] = useState(null);
  // Nom tapé dans la recherche de BibAtlas, repris dans le formulaire d'ajout d'un Produit ou d'un Lieu ; vide pour les autres entrées.
  const [submitInitialName, setSubmitInitialName] = useState("");
  // Écran où ramène la flèche retour de la fiche d'un Bibax ; « home » partout sauf depuis la page Bibax de BibAtlas.
  const [screenBeforeBibaxProfile, setScreenBeforeBibaxProfile] = useState("home");
  const openBibaxProfile = (code, backTo = "home") => {
    setViewedBibaxProfileCode(code);
    setScreenBeforeBibaxProfile(backTo);
    setScreen("bibaxProfilePreview");
  };
  // Les listes d'un Bibax (blocs Bibax / DrinkChecks / PlaceChecks / BibaClub de sa fiche) : `openBibroList` les ouvre depuis la fiche courante, `backToBibroFromList` rouvre cette fiche
  // (avec son propre retour), comme pour les Bibax en commun.
  const openBibroList = (listScreen, userId, name) => {
    setBibroListData({ userId, name, fromCode: viewedBibroId, fromBack: screenBeforeBibroDetail });
    setScreen(listScreen);
  };
  const backToBibroFromList = () => {
    if (bibroListData?.fromCode) {
      setViewedBibroId(bibroListData.fromCode);
      setScreenBeforeBibroDetail(bibroListData.fromBack || "bibrosList");
    }
    setScreen("bibroDetail");
  };
  // Entrée de « Mes Bibax » : la page ouverte (« bibax », « suggestions » ou « requests ») et l'écran où la flèche retour ramène. L'accueil ouvre directement les suggestions
  // (« Voir tout » du carrousel) et la flèche retour y revient ; toute autre entrée (Mon Profil) ouvre la liste de mes Bibax. Remis à zéro dès qu'on quitte la boucle « Mes Bibax <-> fiches ».
  const BIBROS_ENTRY_DEFAULT = { tab: "bibax", back: "profile" };
  const [bibrosEntry, setBibrosEntry] = useState(BIBROS_ENTRY_DEFAULT);
  useEffect(() => {
    if (screen === "bibrosList" || FICHE_SCREENS.has(screen)) return;
    setBibrosEntry((prev) => (prev.tab === "bibax" && prev.back === "profile" ? prev : BIBROS_ENTRY_DEFAULT));
  }, [screen]);
  const [storyCreateContext, setStoryCreateContext] = useState(null); // {contextType, contextId, returnScreen}
  const [viewedStoryAuthor, setViewedStoryAuthor] = useState(null); // {authorId, authorName, authorAvatarUrl, stories}
  // Vraie mémoire du visionneur quand on quitte une Story pour voir la fiche d'un tag — permet
  // au vrai bouton "retour" de la fiche de rouvrir la story exacte plutôt que de renvoyer vers
  // l'écran précédent habituel.
  const [storyResumeState, setStoryResumeState] = useState(null); // {stories, index} | null
  const [pulseStoriesRefreshKey, setPulseStoriesRefreshKey] = useState(0);
  const [screenBeforeVenueDetail, setScreenBeforeVenueDetail] = useState("venueDirectory");
  // L'état de la carte des lieux quand on la quitte pour la fiche d'un lieu : au retour, la carte retombe dessus (zoom, centre,
  // cadre ouvert). Effacé quand on quitte la carte ou qu'on l'ouvre depuis l'annuaire : elle repart alors de zéro.
  // Carte commune de BibAtlas (Lieux, Shops, Producteurs) : son état quand on la quitte pour une fiche (voir BibaMapScreen, `initialView`) et la page d'où on l'a ouverte
  // (annuaire des Lieux ou des Shops), où ramène la flèche retour.
  const [bibaMapView, setBibaMapView] = useState(null);
  const [screenBeforeBibaMap, setScreenBeforeBibaMap] = useState("venueDirectory");
  // La catégorie d'où l'on ouvre la carte (« venue », « shop » ou « producer ») : c'est la seule cochée à l'ouverture.
  const [bibaMapStart, setBibaMapStart] = useState("venue");
  const [screenBeforeBibaSolo, setScreenBeforeBibaSolo] = useState("sessionHub");
  // L'Historique de BibaSolo est-il ouvert ? Tenu ici car l'écran BibaSolo est démonté quand on ouvre une fiche produit : au retour de la fiche,
  // il se rouvre directement sur l'Historique (voir `startInHistory` plus bas).
  const [bibaSoloHistoryOpen, setBibaSoloHistoryOpen] = useState(false);
  const [viewedClubId, setViewedClubId] = useState(null);
  // Écran où ramène la flèche retour de la page d'un club (liste des clubs, ou fil de notifications quand on y arrive par une invitation).
  const [clubDetailBack, setClubDetailBack] = useState("bibaClubsList");
  const [spotifyReturnContext, setSpotifyReturnContext] = useState({ screen: "connectSpotify", eventId: null });
  const [screenBeforeVenueDirectory, setScreenBeforeVenueDirectory] = useState("atlasSearch");
  const [screenBeforeSearch, setScreenBeforeSearch] = useState("home");
  const [screenBeforeBreweryDirectory, setScreenBeforeBreweryDirectory] = useState("atlasSearch");
  const [screenBeforeBrandDirectory, setScreenBeforeBrandDirectory] = useState("atlasSearch");
  const [screenBeforeShopDirectory, setScreenBeforeShopDirectory] = useState("atlasSearch");
  const [screenBeforeDrinksDirectory, setScreenBeforeDrinksDirectory] = useState("atlasSearch");
  const [barLifeOnLake, setBarLifeOnLake] = useState(false); // BarLife ouvert depuis une notification du bar commun : sur le Lac
  const [screenBeforeDrinkDetail, setScreenBeforeDrinkDetail] = useState("drinksDirectory");
  // Onglet à rouvrir sur la fiche d'un lieu au retour d'un produit ouvert depuis son onglet Biba360 (« Produits les plus populaires ici ») : { venueId, tab } ; vidé par la fiche une fois lu,
  // et dès qu'on quitte le parcours lieu / produit / marque / producteur sans revenir.
  const [venueTabReturn, setVenueTabReturn] = useState(null);
  useEffect(() => {
    if (venueTabReturn && !["venueDetail", "drinkDetail", "breweryDetail", "brandDetail"].includes(screen)) setVenueTabReturn(null);
  }, [screen, venueTabReturn]);
  // Corrige un défaut : la fiche Marque/Producteur revenait toujours à son propre annuaire, quel que
  // soit l'endroit d'où on l'avait ouverte (ex. depuis une fiche Produit).
  const [screenBeforeBrandDetail, setScreenBeforeBrandDetail] = useState("brandDirectory");
  const [screenBeforeBreweryDetail, setScreenBeforeBreweryDetail] = useState("breweryDirectory");
  const [screenBeforeShopDetail, setScreenBeforeShopDetail] = useState("shopDirectory");
  // Écran d'où l'on a ouvert la fiche d'un Bibax confirmé : « Mes Bibax » par défaut, « Mes Favoris » quand on y vient de là.
  const [screenBeforeBibroDetail, setScreenBeforeBibroDetail] = useState("bibrosList");
  // Parcours « Check depuis l'accueil » : "drink" (bouton DrinkCheck) ou "venue" (bouton PlaceCheck) tant que
  // la personne est dans la recherche ou sur la fiche choisie — voir checkFlow.js. Il s'arrête dès qu'elle
  // part ailleurs, pour ne jamais ouvrir une fenêtre de check par surprise sur une fiche ouverte plus tard.
  const [homeCheckFlow, setHomeCheckFlow] = useState(null);
  const [checkToast, setCheckToast] = useState(null); // { name, key, title?, icon?, detail? } | null — popup rose « Check confirmé » (ou « Note confirmée » / « Note retirée » : note d'une marque ou d'un produit ; `detail` : ligne en plus, « Avis confirmé » / « Avis retiré » après le check d'un lieu)
  useEffect(() => {
    if (homeCheckFlow && !isHomeCheckScreen(homeCheckFlow, screen)) setHomeCheckFlow(null);
  }, [homeCheckFlow, screen]);

  // Finalise la connexion Spotify dès que la session est prête — ne peut pas se faire plus tôt,
  // l'échange du code nécessite de savoir à quel compte Bibamus l'associer.
  useEffect(() => {
    if (!spotifyAuthCode || !profileLoaded || !session?.user?.id) return;
    const code = spotifyAuthCode;
    setSpotifyAuthCode(null);
    const returnScreen = localStorage.getItem("bibamus-spotify-return-screen");
    const returnEventId = localStorage.getItem("bibamus-spotify-return-event-id");
    localStorage.removeItem("bibamus-spotify-return-screen");
    localStorage.removeItem("bibamus-spotify-return-event-id");
    completeSpotifyAuth(code, session.user.id).then((result) => {
      setSpotifyConnectResult(result);
      if (returnEventId) setActiveEventId(returnEventId);
      if (returnScreen) setScreen(returnScreen);
      if (result.ok) {
        notify(`Compte Spotify connecté${result.displayName ? ` : ${result.displayName}` : ""} !`, "info");
      } else if (result.error) {
        notify(result.error);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spotifyAuthCode, profileLoaded, session?.user?.id]);

  const [events, setEvents] = useState(() => loadLocal("bibamus-events", []).map(normalizeEvent));
  const [bibros, setBibros] = useState(() => loadLocal("bibamus-bibros", []));
  // La partie de dames en ligne à ouvrir dès l'arrivée sur l'écran des dames (invitation acceptée depuis le centre de notifications), puis vidée.
  const [checkersOpenGame, setCheckersOpenGame] = useState(null);
  const [bibroStatuses] = useState({});

  useEffect(() => {
    getSession().then((s) => {
      setSession(s);
      setAuthChecked(true);
    });
    const subscription = onAuthStateChange((s, event) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    loadMyProfile(session.user.id).then((serverProfile) => {
      if (serverProfile) setProfile((p) => ({ ...p, ...serverProfile }));
      setProfileLoaded(true);
    });
  }, [session]);

  // Rapatrie les BibaRoom actifs créés ou rejoints depuis un AUTRE appareil connecté au même
  // compte — sans ça, un salon créé sur le téléphone n'apparaîtrait jamais dans BibaLive sur
  // l'ordinateur, chaque appareil ne connaissant jusqu'ici que sa propre liste locale.
  useEffect(() => {
    if (!profileLoaded || !profile.myBibroCode) return;
    const fetchActiveSalons = () => {
      loadMyActiveSalons(profile.myBibroCode).then((salons) => {
        if (!salons || salons.length === 0) return;
        setEvents((prev) => {
          const knownSalonCodes = new Set(prev.filter((e) => e.salonCode).map((e) => e.salonCode));
          const missing = salons.filter((s) => s.salonCode && !knownSalonCodes.has(s.salonCode)).map(normalizeEvent);
          return missing.length > 0 ? [...prev, ...missing] : prev;
        });
      });
    };
    fetchActiveSalons();
    const interval = setInterval(fetchActiveSalons, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileLoaded, profile.myBibroCode]);

  // Migration unique — les Bibax déjà ajoutés localement avant l'introduction du système
  // mutuel deviennent de vraies demandes envoyées à l'autre, qui n'a plus qu'à confirmer.
  // Ne tourne qu'une seule fois par compte (drapeau local), pour ne jamais renvoyer en boucle.
  useEffect(() => {
    if (!profileLoaded || !profile.myBibroCode) return;
    const migrationKey = `bibamus-bibax-migration-${profile.myBibroCode}`;
    if (loadLocal(migrationKey, false)) return;
    (async () => {
      for (const b of bibros) {
        await sendBibaxRequest(b.code);
      }
      saveLocal(migrationKey, true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileLoaded, profile.myBibroCode]);

  // Synchronise les demandes mutuelles déjà confirmées (envoyées par vous, ou reçues et
  // acceptées) vers la liste locale — sans ça, un Bibax accepté par l'autre personne
  // n'apparaîtrait jamais tant qu'on ne l'aurait pas re-ajouté soi-même.
  // Depuis le 2026-12-26 la base fait foi dans les deux sens : un Bibax qu'elle ne confirme plus (retiré par l'autre, compte supprimé,
  // reste d'avant le système de demandes) disparaît de la liste, et son propre compte n'y figure jamais (`bibaxListMerge.js`).
  useEffect(() => {
    if (!profileLoaded || !profile.myBibroCode) return;
    const syncBibax = () => {
      // `loadMyBibaxOrNull` rend `null` si la lecture échoue : dans ce cas la liste de l'appareil ne bouge pas (une panne ne doit pas la vider).
      loadMyBibaxOrNull().then((confirmed) => {
        if (!confirmed) return;
        setBibros((prev) => mergeConfirmedBibax(prev, confirmed, { myUserId: session?.user?.id, myBibroCode: profile.myBibroCode }));
      });
    };
    syncBibax();
    const interval = setInterval(syncBibax, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileLoaded, profile.myBibroCode]);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const [b, m] = await Promise.all([loadBreweriesDirectory(), loadBrandsDirectory()]);
      setBreweriesDirectory(b);
      setBrandsDirectory(m);
      setLoading(false);
    })();
  }, [session]);

  useEffect(() => saveLocal("bibamus-profile", profile), [profile]);
  useEffect(() => {
    if (!session) return;
    updateMyProfile(session.user.id, {
      name: profile.name,
      lastName: profile.lastName,
      nickname: profile.nickname,
      email: profile.email,
      phone: profile.phone,
      birthDate: profile.birthDate,
      country: profile.country,
      city: profile.city,
      locality: profile.locality,
      bio: profile.bio,
      gender: profile.gender,
      genderCustom: profile.genderCustom,
      facebookUrl: profile.facebookUrl,
      instagramUrl: profile.instagramUrl,
      tiktokUrl: profile.tiktokUrl,
      snapchatUrl: profile.snapchatUrl,
      whatsappUrl: profile.whatsappUrl,
      xUrl: profile.xUrl,
      threadsUrl: profile.threadsUrl,
      linkedinUrl: profile.linkedinUrl,
      pinterestUrl: profile.pinterestUrl,
      twitchUrl: profile.twitchUrl,
      sharePrenom: profile.sharePrenom,
      shareNom: profile.shareNom,
      shareSurnom: profile.shareSurnom,
      shareEmail: profile.shareEmail,
      shareBirthDate: profile.shareBirthDate,
      birthDateSharePrecision: profile.birthDateSharePrecision,
      shareAge: profile.shareAge,
      shareCountry: profile.shareCountry,
      shareRegion: profile.shareRegion,
      shareCity: profile.shareCity,
      shareBio: profile.shareBio,
      consentPersonalizedSuggestions: profile.consentPersonalizedSuggestions,
      consentUsageData: profile.consentUsageData,
      consentPartnerComms: profile.consentPartnerComms,
      consentSurveys: profile.consentSurveys,
      consentLocation: profile.consentLocation,
      salonDisplayMode: profile.salonDisplayMode,
      notifEnabled: profile.notifEnabled,
      notifMentions: profile.notifMentions,
      notifComments: profile.notifComments,
      notifNewBibax: profile.notifNewBibax,
      notifMessages: profile.notifMessages,
      notifInvitations: profile.notifInvitations,
      notifClubInvitations: profile.notifClubInvitations,
      notifBibaxActivity: profile.notifBibaxActivity,
      notifNews: profile.notifNews,
      notifPartners: profile.notifPartners,
      notifEmailSummary: profile.notifEmailSummary,
      notifEmailSummaryFrequency: profile.notifEmailSummaryFrequency,
      notifEmailSummaryAddress: profile.notifEmailSummaryAddress,
      prefDistanceUnit: profile.prefDistanceUnit,
      prefTemperatureUnit: profile.prefTemperatureUnit,
      prefVolumeUnit: profile.prefVolumeUnit,
      prefWeightUnit: profile.prefWeightUnit,
      prefEnergyUnit: profile.prefEnergyUnit,
      storyDefaultShowLocationRoom: profile.storyDefaultShowLocationRoom,
      storyDefaultPublicRoom: profile.storyDefaultPublicRoom,
      storyDefaultShowLocationArena: profile.storyDefaultShowLocationArena,
      storyDefaultPublicArena: profile.storyDefaultPublicArena,
      storyDefaultPublic: profile.storyDefaultPublic,
      prefTimeFormat24h: profile.prefTimeFormat24h,
      prefVenueSort: profile.prefVenueSort,
      prefAutoplayPreviews: profile.prefAutoplayPreviews,
      prefVibrations: profile.prefVibrations,
      prefConfirmCheckin: profile.prefConfirmCheckin,
      storyDefaultShowLocation: profile.storyDefaultShowLocation,
      storyViewDurationSeconds: profile.storyViewDurationSeconds,
      storyDefaultSharePublic: profile.storyDefaultSharePublic,
      shareFacebook: profile.shareFacebook,
      shareInstagram: profile.shareInstagram,
      shareTiktok: profile.shareTiktok,
      shareSnapchat: profile.shareSnapchat,
      shareWhatsapp: profile.shareWhatsapp,
      shareX: profile.shareX,
      shareThreads: profile.shareThreads,
      shareLinkedin: profile.shareLinkedin,
      sharePinterest: profile.sharePinterest,
      shareTwitch: profile.shareTwitch,
      allowStoryTags: profile.allowStoryTags,
      allowProfileViaTag: profile.allowProfileViaTag,
      allowPulseTags: profile.allowPulseTags,
      allowProfileViaPulseTag: profile.allowProfileViaPulseTag,
      pulseAnnounceClubJoins: profile.pulseAnnounceClubJoins,
      shareStatsOverview: profile.shareStatsOverview,
      shareStatsRecords: profile.shareStatsRecords,
      shareStatsDrinks: profile.shareStatsDrinks,
      shareStatsVenues: profile.shareStatsVenues,
      shareStatsSocial: profile.shareStatsSocial,
      shareBibaxList: profile.shareBibaxList,
      shareClubs: profile.shareClubs,
      avatarUrl: profile.avatarUrl,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    profile.name,
    profile.lastName,
    profile.nickname,
    profile.email,
    profile.phone,
    profile.birthDate,
    profile.country,
    profile.city,
    profile.locality,
    profile.bio,
    profile.gender,
    profile.genderCustom,
    profile.facebookUrl,
    profile.instagramUrl,
    profile.tiktokUrl,
    profile.snapchatUrl,
    profile.whatsappUrl,
    profile.xUrl,
    profile.threadsUrl,
    profile.linkedinUrl,
    profile.pinterestUrl,
    profile.twitchUrl,
    profile.sharePrenom,
    profile.shareNom,
    profile.shareSurnom,
    profile.shareEmail,
    profile.shareBirthDate,
    profile.birthDateSharePrecision,
    profile.shareAge,
    profile.shareCountry,
    profile.shareRegion,
    profile.shareCity,
    profile.shareBio,
    profile.consentPersonalizedSuggestions,
    profile.consentUsageData,
    profile.consentPartnerComms,
    profile.consentSurveys,
    profile.consentLocation,
    profile.salonDisplayMode,
    profile.notifEnabled,
    profile.notifMentions,
    profile.notifComments,
    profile.notifNewBibax,
    profile.notifMessages,
    profile.notifInvitations,
    profile.notifClubInvitations,
    profile.notifBibaxActivity,
    profile.notifNews,
    profile.notifPartners,
    profile.notifEmailSummary,
    profile.notifEmailSummaryFrequency,
    profile.notifEmailSummaryAddress,
    profile.prefDistanceUnit,
    profile.prefTemperatureUnit,
    profile.prefVolumeUnit,
    profile.prefWeightUnit,
    profile.prefEnergyUnit,
    profile.storyDefaultShowLocationRoom,
    profile.storyDefaultPublicRoom,
    profile.storyDefaultShowLocationArena,
    profile.storyDefaultPublicArena,
    profile.storyDefaultPublic,
    profile.prefTimeFormat24h,
    profile.prefVenueSort,
    profile.prefAutoplayPreviews,
    profile.prefVibrations,
    profile.prefConfirmCheckin,
    profile.storyDefaultShowLocation,
    profile.storyViewDurationSeconds,
    profile.storyDefaultSharePublic,
    profile.shareFacebook,
    profile.shareInstagram,
    profile.shareTiktok,
    profile.shareSnapchat,
    profile.shareWhatsapp,
    profile.shareX,
    profile.shareThreads,
    profile.shareLinkedin,
    profile.sharePinterest,
    profile.shareTwitch,
    profile.allowStoryTags,
    profile.allowProfileViaTag,
    profile.allowPulseTags,
    profile.allowProfileViaPulseTag,
    profile.pulseAnnounceClubJoins,
    profile.shareStatsOverview,
    profile.shareStatsRecords,
    profile.shareStatsDrinks,
    profile.shareStatsVenues,
    profile.shareStatsSocial,
    profile.shareBibaxList,
    profile.shareClubs,
    profile.avatarUrl,
  ]);

  // La position de la commune déclarée (le centre de la commune, jamais le GPS) : voir `useProfilePosition`.
  useProfilePosition({ ready: !!session && profileLoaded, profile, setProfile });

  useEffect(() => saveLocal("bibamus-events", events), [events]);
  useEffect(() => saveLocal("bibamus-bibros", bibros), [bibros]);

  const [activeCountry, setActiveCountry] = useState(null);
  const [activeCity, setActiveCity] = useState(null);
  const [activeBreweryCountry, setActiveBreweryCountry] = useState(null);
  const [activeBrandCountry, setActiveBrandCountry] = useState(null);
  const [activeShopCountry, setActiveShopCountry] = useState(null);

  const [activeEventId, setActiveEventId] = useState(null);
  const [activePredictGame, setActivePredictGame] = useState(null);
  const [screenBeforePredict, setScreenBeforePredict] = useState("home");
  const [bibaPlayLinkedSalonCode, setBibaPlayLinkedSalonCode] = useState(null);
  const [draftFriends, setDraftFriends] = useState([]);
  const [draftOrders, setDraftOrders] = useState([]);
  const [activeFriendId, setActiveFriendId] = useState(null);

  const currentEvent = events.find((e) => e.id === activeEventId) || null;
  const careZero = useCareZero({ code: session?.user ? profile.myBibroCode : null, name: profile.name, event: currentEvent, setEvents });

  // Synchronisation en direct : dès qu'un autre Bibax modifie ce salon (nouvelle tournée, quelqu'un
  // qui rejoint...), on le voit apparaître ici automatiquement, sans devoir rafraîchir.
  React.useEffect(() => {
    if (!currentEvent || !currentEvent.salonCode) return;
    const unsubscribe = subscribeToSalon(currentEvent.salonCode, (updatedData) => {
      setEvents((prev) =>
        prev.map((e) => {
          if (e.id !== currentEvent.id) return e;
          // Postgres garantit déjà l'ordre réel des événements — pas besoin de revérifier avec
          // une horloge client, qui compare les horloges de DEUX appareils physiques différents
          // (celui qui écrit, celui qui reçoit) : si elles ne sont pas parfaitement synchronisées
          // (vraisemblable entre deux vrais téléphones), une mise à jour légitime peut être
          // rejetée silencieusement, sans aucune erreur visible — c'était probablement la vraie
          // cause d'un départ qui ne se propageait jamais chez l'autre participant.
          const merged = { ...e, ...updatedData, participants: updatedData.participants || e.participants || [] };
          return normalizeEvent(merged);
        })
      );
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentEvent?.salonCode]);

  // Même principe pour une partie BibaPlay en cours — les autres joueurs (et les autres
  // participants du salon, si la partie y est liée) voient les changements en direct.
  React.useEffect(() => {
    if (!activePredictGame?.code) return;
    const unsubscribe = subscribeToPredictGame(activePredictGame.code, (updatedData) => {
      setActivePredictGame((prev) => (prev && prev.code === updatedData.code ? updatedData : prev));
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePredictGame?.code]);

  // Réconciliation réactive : si la partie Predict est liée à ce salon et encore en attente,
  // quiconque rejoint le salon APRÈS que la partie ait été créée doit quand même s'y retrouver
  // automatiquement — pas seulement celui qui retouche le bouton BibaPlay. Sans ça, quelqu'un
  // qui rejoint le salon une fois la partie déjà créée resterait invisible pour toujours.
  // Seuls les vrais participants (event.participants, une vraie session par personne) comptent
  // ici — un invité sans compte (event.knownFriends) n'a justement pas de téléphone à lui pour
  // jouer, ça n'aurait aucun sens de l'y ajouter.
  const salonParticipantCodes = (currentEvent?.participants || []).map((p) => p.code).join(",");
  React.useEffect(() => {
    if (!activePredictGame || activePredictGame.status !== "waiting" || !activePredictGame.linkedSalonCode) return;
    if (!currentEvent || currentEvent.salonCode !== activePredictGame.linkedSalonCode) return;
    const existingCodes = new Set((activePredictGame.participants || []).map((p) => p.code));
    const missing = (currentEvent.participants || []).filter((p) => !existingCodes.has(p.code));
    if (missing.length === 0) return;
    (async () => {
      const fresh = (await loadPredictGame(activePredictGame.code)) || activePredictGame;
      const freshExisting = new Set((fresh.participants || []).map((p) => p.code));
      const stillMissing = missing.filter((p) => !freshExisting.has(p.code)).map((p) => ({ code: p.code, name: p.name, joinedAt: Date.now() }));
      if (stillMissing.length === 0) return;
      const updated = { ...fresh, participants: [...(fresh.participants || []), ...stillMissing] };
      await savePredictGame(activePredictGame.code, updated);
      setActivePredictGame((prev) => (prev && prev.code === updated.code ? updated : prev));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salonParticipantCodes, activePredictGame?.code, activePredictGame?.status]);

  const startNewRound = () => {
    const selfEntry = { id: "self", name: profile.name, isSelf: true, code: profile.myBibroCode };
    const rounds = currentEvent?.rounds || [];
    const lastRound = rounds.length > 0 ? rounds[rounds.length - 1] : null;
    const myNameLower = (profile.name || "").trim().toLowerCase();
    // Filet supplémentaire : exclut toute entrée correspondant à mon propre nom ou code, même
    // si elle n'était pas correctement marquée "isSelf" dans une tournée passée (corruption
    // historique désormais corrigée à la source, mais qui pouvait déjà s'être propagée ici).
    const lastOthers = lastRound
      ? lastRound.friends
          .filter((f) => !f.isSelf && (f.name || "").trim().toLowerCase() !== myNameLower && f.code !== profile.myBibroCode)
          .map((f) => ({ id: nextId(), name: f.name, code: f.code || null }))
      : [];

    // Also pre-fill with any known participants not already covered by self/last round — easier
    // to remove someone skipping this particular round than to re-add everyone who's actually there.
    // Two sources of "known people": friends typed in manually at creation (knownFriends, names
    // only) and Bibax who joined the shared salon via its code (event.participants, with codes).
    const alreadyNamed = new Set([myNameLower, ...lastOthers.map((f) => (f.name || "").trim().toLowerCase())]);
    const alreadyCoded = new Set([profile.myBibroCode, ...lastOthers.map((f) => f.code).filter(Boolean)]);

    const knownExtras = (currentEvent?.knownFriends || [])
      .filter((n) => !alreadyNamed.has((n || "").trim().toLowerCase()))
      .map((n) => ({ id: nextId(), name: n, code: null }));

    const salonExtras = (currentEvent?.participants || [])
      .filter((p) => !alreadyCoded.has(p.code) && !alreadyNamed.has((p.name || "").trim().toLowerCase()))
      .map((p) => ({ id: nextId(), name: p.name, code: p.code || null }));

    setDraftFriends([selfEntry, ...lastOthers, ...knownExtras, ...salonExtras]);
    setDraftOrders([]);
    setActiveFriendId("self");
    setScreen("roundCompose");
  };

  const finishRound = (finalAmount, settledDirectly, buyerName, tip, offeredBy) => {
    const round = {
      id: `round-${Date.now()}`,
      friends: draftFriends,
      orders: draftOrders,
      total: finalAmount,
      settledDirectly,
      // Suivi du montant réellement payé sur cette tournée — jamais tout-ou-rien : une tournée
      // sur la note peut être soldée progressivement (ex. un paiement partiel en quittant le
      // lieu), pas seulement marquée payée d'un coup.
      amountPaid: settledDirectly !== false ? finalAmount : 0,
      paidByPot: currentEvent?.mode === "cagnotte" && settledDirectly,
      createdInMode: currentEvent?.mode,
      buyerName,
      tip,
      offeredBy,
      createdAt: Date.now(),
    };
    const otherFriends = draftFriends.filter((f) => !f.isSelf && (f.name || "").trim().toLowerCase() !== (profile.name || "").trim().toLowerCase());
    const selfOrders = draftOrders
      .filter((o) => o.friendId === "self")
      .map((o) => ({ id: nextId(), drinkId: o.drinkId, timestamp: Date.now(), roundId: round.id }));
    updateEvent(activeEventId, (e) => ({
      ...e,
      rounds: [...e.rounds, round],
      knownFriends: Array.from(new Set([...(e.knownFriends || []), ...otherFriends.map((f) => f.name)])),
      personalOrders: [...(e.personalOrders || []), ...selfOrders],
      // Une nouvelle dette qui démarre rend caduque toute "note finale" encodée précédemment —
      // sinon ce montant, qui concernait un paiement déjà réglé, resterait affiché comme si il
      // concernait cette nouvelle note en cours.
      ...(settledDirectly === false && e.finalTotal != null ? { finalTotal: null, tip: 0 } : {}),
    }));

    // Fondation statistiques — une vraie ligne par produit commandé, à côté du JSON de
    // l'événement ci-dessus (inchangé). Chaque participant est résolu vers son vrai compte
    // Bibax quand il en a un (via son code), sinon juste son prénom (invité sans compte).
    // drink_id doit être le vrai identifiant du catalogue (drinks_directory), jamais l'id local
    // du menu de cet événement (régénéré à chaque création d'événement, donc toujours absent du
    // catalogue) — sinon chaque insertion échoue silencieusement sur la contrainte de clé
    // étrangère, et round_orders reste vide malgré des tournées bien fermées.
    // "@home"/"@event" sont de vraies lignes dans public_venues (voir bibamus-schema-home-event-
    // venues-and-tips.sql) — on les transmet donc littéralement, ce qui les fait apparaître dans
    // les mêmes stats de lieux que BibaSolo, plutôt que de les réduire à null comme avant.
    const realVenueId = currentEvent?.isHome ? "@home" : currentEvent?.venueId === "@event" ? "@event" : currentEvent?.venueId || null;
    const ordersForLog = roundOrderRows(currentEvent?.menu || [], draftOrders, draftFriends);
    recordRoundOrders(ordersForLog, { venueId: realVenueId, eventId: activeEventId, roundId: round.id, currency: currentEvent?.currency, paid: round.settledDirectly !== false });

    // Pourboire — n'existe que sur une tournée déjà réglée directement (tip vaut toujours 0
    // sinon, imposé côté écran de fermeture de tournée), toujours attribué à celui qui paie.
    if (tip > 0 && currentEvent?.currency === "euro") {
      const buyer = draftFriends.find((f) => f.name === buyerName);
      if (buyer?.code) recordRoundTip(round.id, realVenueId, activeEventId, buyer.code, tip);
    }

    setScreen("eventDashboard");
  };

  // @Home — « Je me sers » : un verre pris par moi, sans tournée. Chez soi il n'y a pas de carte
  // à télécharger : le produit vient de BibAtlas et rejoint la carte de CE salon (jamais celle
  // d'un lieu). Le verre est rangé dans event.homeDrinks avec mon code, pour que le salon voie qui
  // a bu quoi sans que les verres des uns écrasent ceux des autres. Il est aussi enregistré en
  // statistiques (round_orders, lieu @home, sans prix) avec un identifiant propre par verre, pour
  // pouvoir le retirer seul. drink_id est le vrai identifiant du catalogue, comme pour les tournées.
  const serveHomeDrink = (source, { volumeCl = null, servingMode = "", asShot = false, variantCode = null } = {}) => {
    const ev = events.find((e) => e.id === activeEventId);
    if (!ev || !ev.isHome || !source?.id || !profile.myBibroCode) return;
    const { newEntry, homeDrink, order } = buildHomeServe(ev, source, { volumeCl, servingMode, asShot, variantCode }, { code: profile.myBibroCode, name: profile.name });
    updateEvent(ev.id, (e) => withHomeServe(e, newEntry, homeDrink));
    recordRoundOrders([order], { venueId: "@home", eventId: ev.id, roundId: homeDrink.id, currency: ev.currency, paid: true });
  };

  // Retire l'un de MES verres (une erreur de tap) — jamais celui de quelqu'un d'autre.
  const removeHomeDrink = (serveId) => {
    const ev = events.find((e) => e.id === activeEventId);
    const target = (ev?.homeDrinks || []).find((h) => h.id === serveId);
    if (!ev || !target || target.code !== profile.myBibroCode) return;
    updateEvent(ev.id, (e) => withoutHomeDrink(e, serveId));
    deleteRoundOrders(serveId);
  };

  // Un verre que JE prends hors tournée (« Ajouter une boisson hors tournée ») : enregistré en
  // statistiques comme un verre de tournée (round_orders, sans prix, à mon nom), avec un identifiant
  // propre à ce tap pour pouvoir le retirer seul. Aucune carte BibaPulse n'est publiée ici : c'est le
  // rôle du Drink Check.
  const recordPersonalDrink = (orderId, drinkId) => {
    const ev = events.find((e) => e.id === activeEventId);
    if (!ev) return;
    const rec = personalDrinkRecord(ev, orderId, drinkId, profile.myBibroCode);
    if (!rec) return;
    const realVenueId = ev.isHome ? "@home" : ev.venueId === "@event" ? "@event" : ev.venueId || null;
    recordRoundOrders([rec.order], { venueId: realVenueId, eventId: ev.id, roundId: rec.roundId, currency: ev.currency, paid: true });
  };

  // Le « − » : delete_round_orders supprime toutes les lignes de la tournée dont on lui donne l'identifiant (dès que j'en ai une). Ici l'identifiant
  // est propre à ce verre (une seule ligne, la mienne), donc un verre de quelqu'un d'autre (ou un verre venu d'une tournée, jamais enregistré sous
  // cet identifiant) n'est jamais touché.
  const removePersonalDrinkRecord = (orderId) => deleteRoundOrders(personalRoundId(orderId));

  const createEvent = async (name, currency, date, jetonUnitValue, venueId, mode, participants, clubId, invitedBibros = [], publishToPulse = false, linkPrivateEventId = null) => {
    const isSalon = screen === "newSalonEvent";
    const isHome = venueId === "@home";
    const isEventPlace = venueId === "@event";
    const venue = venueId && !isHome && !isEventPlace ? (await loadVenuesByIds([venueId]))[0] || null : null;
    const venueDrinkIds = [...new Set((venue?.menu || []).filter((d) => d.fromDirectory && d.sourceDrinkId).map((d) => d.sourceDrinkId))];
    const venueDrinks = venueDrinkIds.length > 0 ? await loadDrinksByIds(venueDrinkIds) : [];
    const menu = venue ? resolveVenueMenuForEvent(venue.menu, venueDrinks) : [];

    const newEvent = {
      id: `local-${Date.now()}`,
      name,
      currency,
      date,
      jetonUnitValue: jetonUnitValue || 0,
      mode,
      pot: mode === "cagnotte" ? { contributions: [] } : null,
      splitParticipants: mode === "addition" ? [] : null,
      menu,
      rounds: [],
      knownFriends: participants || [],
      personalOrders: [],
      ticketPurchases: [],
      finalTotal: null,
      venueId: isHome ? null : venueId || null,
      isHome,
      salonCode: null,
      closed: false,
      tip: 0,
      closedAt: null,
      createdAt: Date.now(),
      bibaBob: {},
      paused: false,
      participants: [],
      playlist: [],
      spotifyPlaylistId: null,
      spotifyPlaylistUrl: null,
      nowPlayingUri: null,
      nowPlayingTrack: null,
      playedUris: [],
      djCode: null,
    };

    if (isSalon) {
      const code = randomCode(6);
      newEvent.salonCode = code;
      newEvent.participants = [{ code: profile.myBibroCode, name: profile.name, joinedAt: Date.now() }];
      if (clubId) {
        const clubMembers = await loadClubMembers(clubId);
        const memberNames = clubMembers.filter((m) => m.userId !== session.user.id).map((m) => m.name).filter(Boolean);
        newEvent.knownFriends = Array.from(new Set([...(newEvent.knownFriends || []), ...memberNames]));
      }
      await createSalon(code, newEvent);
      // BibaRoom créé depuis la fiche d'un événement privé : le lien est enregistré dès que le salon existe (le serveur vérifie que j'en suis participant). Un échec ne gêne pas le salon.
      if (linkPrivateEventId) {
        const linked = await setPrivateEventRoom(linkPrivateEventId, code);
        if (linked.error) notify("Le BibaRoom est créé mais il n'a pas pu être lié à l'événement.", "error");
      }
      // Les Bibax choisis à la création sont invités comme depuis le tableau de bord de l'event : une
      // invitation dans leur fil de notifications et un push. Le salon doit déjà exister (le serveur
      // vérifie que je suis l'un de ses participants), d'où l'envoi après sa création. Celui dont
      // l'invitation échoue n'apparaît pas comme « Invité » : l'hôte peut le réinviter depuis « Participants ».
      const invited = [];
      for (const b of invitedBibros) {
        if (!b?.userId) continue;
        const ok = await createSalonInviteNotification(b.userId, code, newEvent.name);
        if (!ok) continue;
        sendPushNotification([b.code], "BibaRoom", `${profile.name} t'invite à rejoindre "${newEvent.name}"`);
        invited.push({ userId: b.userId, name: b.name, invitedAt: Date.now() });
      }
      if (invited.length > 0) {
        newEvent.pendingBibaxInvites = invited;
        await saveSalon(code, newEvent);
      }
      if (clubId) await linkSalonToClub(clubId, code, session.user.id);
      emitEvent(EVENT_TYPES.BIBAROOM_CREATED, { actorBibroCode: profile.myBibroCode, entityType: "salon", entityId: newEvent.id, payload: { salonCode: code } });
      // Carte « Lancement d'un BibaRoom » dans BibaPulse, visible par les relations de l'organisateur seulement : seulement si la case « Publier
      // dans BibaPulse » du formulaire est cochée (elle l'est par défaut). Le salon existe déjà (le serveur le relit pour vérifier l'organisateur) ;
      // un échec de publication ne gêne en rien la création du salon.
      if (publishToPulse) publishRoomLaunchToPulse(code);
    }

    setEvents((prev) => [...prev, normalizeEvent(newEvent)]);
    setActiveEventId(newEvent.id);
    setRoomForEvent(null);
    setScreen("eventDashboard");
  };

  // « Créer un BibaRoom » sur la fiche d'un événement privé : l'écran de création s'ouvre pré-rempli (titre et jour de l'événement, son Lieu s'il est dans le répertoire, et les Bibax qui ont répondu
  // « On Fire ! » ou « Rappel », invités comme d'habitude) ; tout se modifie. Si la liste des invités ne peut pas se lire, l'écran s'ouvre sans invités.
  const startRoomForPrivateEvent = async (event) => {
    const guests = await loadPrivateEventGuests(event.id);
    const yes = new Set((guests || []).filter((g) => g.level === 1 || g.level === 2).map((g) => g.userId));
    const invited = bibros.filter((b) => b.userId && yes.has(b.userId)).map((b) => ({ userId: b.userId, code: b.code, name: capitalizeFirst(b.alias || b.name) }));
    const day = event.startsAt;
    const dayISO = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    setRoomForEvent({
      eventId: event.id,
      prefill: {
        name: event.title,
        date: dayISO,
        venueId: event.venueId || null,
        venueName: event.venue ? event.venue.name : "",
        venue: event.venueId && event.venue ? event.venue : null,
        placeText: event.venueId ? "" : event.placeText || "",
        invited,
      },
    });
    setScreen("newSalonEvent");
  };

  // `publishToPulse` : carte « Arrivée dans un BibaRoom » dans BibaPulse (visible par les relations de la personne seulement). Vrai par défaut : c'est le cas
  // d'une invitation acceptée depuis les notifications ; l'écran « Rejoindre un BibaRoom » (code ou QR code) le passe selon sa case, cochée par défaut.
  const joinSalon = async (code, { publishToPulse = true } = {}) => {
    const salonData = await loadSalon(code);
    if (!salonData) {
      throw new Error("Salon introuvable.\nVérifie le code.");
    }
    const normalized = normalizeEvent(salonData);
    const participants = normalized.participants || [];
    const alreadyIn = participants.some((p) => p.code === profile.myBibroCode);
    const withMe = alreadyIn
      ? normalized
      : {
          ...normalized,
          participants: [...participants, { code: profile.myBibroCode, name: profile.name, joinedAt: Date.now() }],
          // Retire l'invitation en attente à mon nom, si j'en avais bien reçu une pour rejoindre
          // — sinon je resterais listé comme "Invité" alors que je viens de rejoindre pour de bon.
          pendingBibaxInvites: (normalized.pendingBibaxInvites || []).filter((p) => p.userId !== session.user.id),
          systemNotices: [...(normalized.systemNotices || []), { id: `notice-${Date.now()}`, type: "joined", name: profile.name, at: Date.now() }].slice(-10),
        };
    if (!alreadyIn) {
      await saveSalon(code, withMe);
      emitEvent(EVENT_TYPES.BIBAROOM_JOINED, { actorBibroCode: profile.myBibroCode, entityType: "salon", entityId: withMe.id, payload: { salonCode: code } });
      // Carte « Arrivée dans un BibaRoom » : une seule fois, à l'arrivée (jamais si l'on était déjà dans le salon). Le salon est déjà enregistré avec moi
      // dedans (le serveur le relit pour vérifier que j'en suis bien participant) ; un échec de publication ne gêne en rien l'arrivée dans le salon.
      if (publishToPulse) publishRoomJoinToPulse(code);
    }
    setEvents((prev) => (prev.some((e) => e.salonCode === code) ? prev : [...prev, withMe]));
    setActiveEventId(withMe.id);
    setScreen("eventDashboard");
  };

  // Quitter un salon partagé — il faut d'abord se retirer soi-même de la vraie liste de
  // participants côté serveur (sinon le salon reste actif à mon nom là-bas, et réapparaît en
  // double dans BibaLive au prochain chargement, quoi qu'on fasse localement), puis retirer la
  // copie locale de "events" (pas la transformer en événement solo vide — la faire disparaître
  // complètement, exactement comme demandé).
  const leaveSalonFn = async (eventId, salonCode, noticeType = "left") => {
    const salonData = await loadSalon(salonCode);
    if (salonData) {
      const notice = { id: `notice-${Date.now()}`, type: noticeType, name: profile.name, gender: profile.gender, at: Date.now() };
      const updated = {
        ...salonData,
        participants: (salonData.participants || []).filter((p) => p.code !== profile.myBibroCode),
        systemNotices: [...(salonData.systemNotices || []), notice].slice(-10),
        updatedAt: Date.now(),
      };
      // Le push « bien arrivé » part AVANT le départ : le serveur n'accepte de notifier que des gens
      // avec qui je partage un salon encore ouvert, et une fois retiré de la liste je n'en fais plus
      // partie. On l'attend (pour que le serveur ait fini ce contrôle avant le départ) mais au plus
      // 4 s : quitter le salon ne doit jamais rester bloqué à cause d'une notification.
      if (noticeType === "safe") {
        const others = (salonData.participants || []).filter((p) => p.code !== profile.myBibroCode);
        if (others.length > 0) {
          await Promise.race([
            sendPushNotification(others.map((p) => p.code), "BibaRoom", `${profile.name} signale être bien ${genderAgree(profile.gender, "arrivé", "arrivée")} à destination.`).catch((e) => console.error("leaveSalon push:", e)),
            new Promise((resolve) => setTimeout(resolve, 4000)),
          ]);
        }
      }
      await saveSalon(salonCode, updated);
    }
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    setActiveEventId(null);
    setScreen("home");
  };

  // Depuis le fil de notifications, en réponse à une invitation à rejoindre un salon reçue
  // via "Participants" — "Rejoindre" fait exactement ce que ferait taper le code manuellement ;
  // "Décliner" retire seulement l'invitation en attente côté salon (l'hôte peut réinviter plus
  // tard s'il le souhaite).
  const respondSalonInviteFn = async (salonCode, accept) => {
    if (accept) {
      await joinSalon(salonCode);
      return;
    }
    await declineSalonInvite(salonCode);
  };

  // Jalon 1 BibaPlay — pas encore de vraie logique de jeu, juste créer/rejoindre/démarrer.
  // linkedSalonCode est fourni quand la partie est lancée depuis un salon déjà ouvert ; sinon
  // elle est indépendante (créée depuis la tuile Home) et se rejoint avec son propre code.
  const createPredictGameFn = async (linkedSalonCode, testMode, initialParticipants) => {
    const code = await generatePredictGameCode();
    const gameData = {
      code,
      linkedSalonCode: linkedSalonCode || null,
      hostBibroCode: profile.myBibroCode,
      status: "waiting",
      testMode: !!testMode,
      participants: initialParticipants || [
        { code: profile.myBibroCode, name: profile.name, joinedAt: Date.now() },
        ...(testMode ? [{ code: "__test_bot__", name: "Bibax test 🤖", joinedAt: Date.now(), isTestBot: true }] : []),
      ],
      createdAt: Date.now(),
    };
    await createPredictGame(code, gameData, linkedSalonCode);
    setActivePredictGame(gameData);
    setScreenBeforePredict(screen);
    setScreen("predictGame");
    return code;
  };

  const joinPredictGameFn = async (code) => {
    const gameData = await loadPredictGame(code);
    if (!gameData) throw new Error("Partie introuvable.\nVérifie le code.");
    const participants = gameData.participants || [];
    const alreadyIn = participants.some((p) => p.code === profile.myBibroCode);
    const withMe = alreadyIn
      ? gameData
      : { ...gameData, participants: [...participants, { code: profile.myBibroCode, name: profile.name, joinedAt: Date.now() }] };
    if (!alreadyIn) await savePredictGame(code, withMe);
    setActivePredictGame(withMe);
    setScreenBeforePredict(screen);
    setScreen("predictGame");
  };

  const startPredictGameFn = async (teamA, teamB) => {
    if (!activePredictGame) return;
    const updated = { ...activePredictGame, status: "active", startedAt: Date.now(), teamA: (teamA || "").trim() || null, teamB: (teamB || "").trim() || null };
    await savePredictGame(activePredictGame.code, updated);
    setActivePredictGame(updated);
  };

  // L'hôte lance un nouveau pronostic — 15 secondes pour répondre, un chrono partagé (lockAt)
  // que tous les téléphones lisent de la même donnée, plutôt que de compter chacun de leur côté.
  const launchPredictionFn = async (template) => {
    if (!activePredictGame) return;
    const fresh = (await loadPredictGame(activePredictGame.code)) || activePredictGame;
    const updated = {
      ...fresh,
      activePrediction: {
        id: `pred_${Date.now()}`,
        title: template.title,
        choices: template.choices,
        basePoints: template.basePoints,
        lockAt: Date.now() + ANSWER_DURATION_SECONDS * 1000,
        answers: [],
        correctChoiceId: null,
      },
    };
    await savePredictGame(activePredictGame.code, updated);
    setActivePredictGame(updated);
  };

  // Répond au pronostic en cours — repart de l'état partagé le plus frais possible avant
  // d'écrire, pour ne pas écraser la réponse d'un ami soumise au même instant (le blob est
  // partagé, pas une ligne par réponse) ; même précaution que la fusion des participants
  // d'un salon.
  const submitPredictAnswerFn = async (choiceId, userCode) => {
    if (!activePredictGame?.activePrediction) return;
    const actorCode = userCode || profile.myBibroCode;
    const fresh = (await loadPredictGame(activePredictGame.code)) || activePredictGame;
    if (!fresh.activePrediction || fresh.activePrediction.correctChoiceId) return;
    const otherAnswers = (fresh.activePrediction.answers || []).filter((a) => a.userCode !== actorCode);
    const updated = {
      ...fresh,
      activePrediction: {
        ...fresh.activePrediction,
        answers: [...otherAnswers, { userCode: actorCode, choiceId, submittedAt: Date.now() }],
      },
    };
    await savePredictGame(activePredictGame.code, updated);
    setActivePredictGame(updated);
  };

  // L'hôte valide la bonne réponse — distribue les points à qui avait trouvé, puis range le
  // pronostic dans l'historique (le classement et le feedback s'appuient dessus).
  const resolvePredictionFn = async (correctChoiceId) => {
    if (!activePredictGame?.activePrediction) return;
    const fresh = (await loadPredictGame(activePredictGame.code)) || activePredictGame;
    const prediction = fresh.activePrediction;
    if (!prediction || prediction.correctChoiceId) return;
    const answers = prediction.answers || [];
    const participants = (fresh.participants || []).map((p) => {
      const answer = answers.find((a) => a.userCode === p.code);
      const correct = answer && answer.choiceId === correctChoiceId;
      return correct ? { ...p, score: (p.score || 0) + prediction.basePoints } : p;
    });
    const resolved = { ...prediction, correctChoiceId, resolvedAt: Date.now() };
    const updated = { ...fresh, participants, activePrediction: null, history: [...(fresh.history || []), resolved] };
    await savePredictGame(activePredictGame.code, updated);
    setActivePredictGame(updated);
  };

  // L'hôte retire un participant qui ne souhaite pas jouer (uniquement pendant l'attente,
  // avant le début de la partie).
  const removePredictParticipantFn = async (participantCode) => {
    if (!activePredictGame) return;
    const fresh = (await loadPredictGame(activePredictGame.code)) || activePredictGame;
    const updated = { ...fresh, participants: (fresh.participants || []).filter((p) => p.code !== participantCode) };
    await savePredictGame(activePredictGame.code, updated);
    setActivePredictGame(updated);
  };

  // Un participant se retire lui-même s'il ne veut pas jouer (utile car, venant d'un salon,
  // tout le monde y est ajouté automatiquement sans l'avoir demandé).
  const leavePredictGameFn = async () => {
    if (!activePredictGame) return;
    const fresh = (await loadPredictGame(activePredictGame.code)) || activePredictGame;
    const updated = { ...fresh, participants: (fresh.participants || []).filter((p) => p.code !== profile.myBibroCode) };
    await savePredictGame(activePredictGame.code, updated);
    setActivePredictGame(null);
    setScreen(screenBeforePredict);
  };

  // Depuis un salon déjà ouvert : tous les participants déjà enregistrés du salon (de vrais
  // comptes Bibax, pas les invités sans compte) se retrouvent directement dans la partie —
  // sans code ni QR à scanner, vu qu'ils sont déjà réunis dans le même salon. Rejoint la
  // partie déjà en cours si quelqu'un d'autre l'a lancée (en y ajoutant qui manquerait encore
  // à l'appel), sinon en crée une nouvelle liée à ce salon.
  const goToBibaPlayFromSalonFn = async () => {
    if (!currentEvent) return;
    const salonParticipants = (currentEvent.participants || []).map((p) => ({ code: p.code, name: p.name, joinedAt: Date.now() }));
    if (currentEvent.activeBibaPlayCode) {
      const fresh = await loadPredictGame(currentEvent.activeBibaPlayCode);
      if (fresh) {
        const existingCodes = new Set((fresh.participants || []).map((p) => p.code));
        const missing = salonParticipants.filter((p) => !existingCodes.has(p.code));
        const updated = missing.length > 0 ? { ...fresh, participants: [...fresh.participants, ...missing] } : fresh;
        if (missing.length > 0) await savePredictGame(currentEvent.activeBibaPlayCode, updated);
        setActivePredictGame(updated);
        setScreenBeforePredict(screen);
        setScreen("predictGame");
        return;
      }
    }
    const code = await createPredictGameFn(currentEvent.salonCode, false, salonParticipants);
    updateEvent(currentEvent.id, (e) => ({ ...e, activeBibaPlayCode: code }));
  };

  // Met à jour un événement localement, et — si c'est un salon partagé — répercute aussi le
  // changement dans Supabase pour que les autres Bibax connectés le voient.
  const updateEvent = (id, updater) => {
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        const updated = { ...updater(e), updatedAt: Date.now() };
        if (updated.salonCode) saveSalon(updated.salonCode, updated);
        return updated;
      })
    );
  };

  const submitVenue = async (venueData) => {
    const created = await createPublicVenue({
      id: `venue-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      ...venueData,
      status: "to_process",
      menu: venueData.menu || [],
      likes: [],
    });
    if (created) {
      emitEvent(EVENT_TYPES.PRODUCT_ADDED, { actorBibroCode: profile.myBibroCode, entityType: "venue", entityId: created.id });
    } else {
      notify("La création de l'établissement a échoué.\nRéessaie ou contacte le support si le problème persiste.");
      return;
    }
    setScreen("venueDirectory");
  };

  const uploadPhotoForDrink = async (drinkId, file) => {
    const result = await uploadDrinkPhoto(drinkId, file);
    if (result.error) {
      notify(result.error);
      return;
    }
    updateDrink(drinkId, { photoUrl: result.url });
    setViewedDrink((prev) => (prev && prev.id === drinkId ? { ...prev, photoUrl: result.url } : prev));
  };

  const deletePhotoForDrink = (drinkId) => {
    updateDrink(drinkId, { photoUrl: null });
    setViewedDrink((prev) => (prev && prev.id === drinkId ? { ...prev, photoUrl: null } : prev));
  };

  const submitDrink = async (drinkData) => {
    const created = await createDrink({ id: `drink-${Date.now()}-${Math.floor(Math.random() * 10000)}`, ...drinkData, status: "to_process" });
    if (created) {
      emitEvent(EVENT_TYPES.PRODUCT_ADDED, { actorBibroCode: profile.myBibroCode, entityType: "drink", entityId: created.id });
    } else {
      notify("La création du produit a échoué.\nRéessaie ou contacte le support si le problème persiste.");
      return;
    }
    setScreen("drinksDirectory");
  };

  const [viewedVenueId, setViewedVenueId] = useState(null);
  // Charge le lieu consulté (avec résolution de doublon, comme le faisait resolveEntity sur le
  // répertoire complet) — même principe que viewedDrink.
  const [viewedVenue, setViewedVenue] = useState(null);
  useEffect(() => {
    if (!viewedVenueId) {
      setViewedVenue(null);
      return;
    }
    let cancelled = false;
    (async () => {
      let current = (await loadVenuesByIds([viewedVenueId]))[0] || null;
      let hops = 0;
      while (current && current.status === "duplicate" && current.duplicateOfId && hops < 5) {
        current = (await loadVenuesByIds([current.duplicateOfId]))[0] || null;
        hops++;
      }
      if (!cancelled) setViewedVenue(current || null);
    })();
    return () => {
      cancelled = true;
    };
  }, [viewedVenueId]);
  // Cache ciblé — un lieu n'y entre que s'il est vraiment référencé quelque part (fiche
  // consultée, événements en cours), jamais le répertoire complet.
  const [venuesById, setVenuesById] = useState({});
  useEffect(() => {
    const ids = new Set();
    if (viewedVenueId) ids.add(viewedVenueId);
    events.forEach((ev) => ev.venueId && ids.add(ev.venueId));
    const missing = [...ids].filter((id) => !venuesById[id]);
    if (missing.length === 0) return;
    loadVenuesByIds(missing).then((results) =>
      setVenuesById((prev) => ({ ...prev, ...Object.fromEntries(results.map((v) => [v.id, v])) }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewedVenueId, events]);

  // Mes favoris — ensemble toujours restreint, chargé séparément du cache ci-dessus.
  const [myFavoriteVenues, setMyFavoriteVenues] = useState([]);
  const [viewedMenuCategory, setViewedMenuCategory] = useState(null);
  const [viewedDrinkId, setViewedDrinkId] = useState(null);
  // Page « Voir tout » des Bibax qui ont checké le produit : la liste complète, transmise par la fiche produit au clic.
  const [drinkBibaxList, setDrinkBibaxList] = useState(null); // { drinkId, rows } | null
  // Charge uniquement le produit consulté (avec résolution de doublon, comme le faisait
  // resolveEntity sur le répertoire complet) — jamais besoin du répertoire entier pour ça.
  const [viewedDrink, setViewedDrink] = useState(null);
  useEffect(() => {
    if (!viewedDrinkId) {
      setViewedDrink(null);
      return;
    }
    let cancelled = false;
    (async () => {
      let current = (await loadDrinksByIds([viewedDrinkId]))[0] || null;
      let hops = 0;
      while (current && current.status === "duplicate" && current.duplicateOfId && hops < 5) {
        current = (await loadDrinksByIds([current.duplicateOfId]))[0] || null;
        hops++;
      }
      if (!cancelled) setViewedDrink(current || null);
    })();
    return () => {
      cancelled = true;
    };
  }, [viewedDrinkId]);
  const [viewedHistoryEventId, setViewedHistoryEventId] = useState(null);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [scanMode, setScanMode] = useState("direct"); // "direct" | "linked" — "linked" affiche produit+marque+producteur au lieu d'aller directement à la fiche
  const [linkedScanResults, setLinkedScanResults] = useState(null);
  const [searchInitialTab, setSearchInitialTab] = useState("lieux");
  // Fiche d'un événement à ouvrir dès l'arrivée sur BibaCal (touche sur une notification de rappel) ; BibaCal le remet à vide une fois l'ouverture tentée.
  const [calOpenEventId, setCalOpenEventId] = useState(null);
  // Le portefeuille de Fizz s'ouvre depuis BibaPlay, le centre de notifications ou un Push : le retour ramène d'où l'on vient.
  const [walletBack, setWalletBack] = useState("games");
  const openWallet = (from) => {
    setWalletBack(from);
    setScreen("wallet");
  };
  // Un Push touché (décidé par Mehdi le 2026-12-27 : le toucher mène à l'événement). Le service worker note la destination dans le téléphone (src/data/pushDestination.js) ; l'app la lit dès qu'elle est prête
  // et revient au premier plan (aussi à son lancement, et quand le service worker la prévient par un message) : alerte d'événement privé -> fiche de l'événement (retrouvé par son titre dans le centre de
  // notifications) ; sinon (rappel, événement introuvable) -> centre de notifications ; BibaFlash -> écran BibaFlash. Sans note lisible, le message du service worker suffit à choisir l'écran.
  const pushReady = !!session && profileLoaded && !loading && authChecked && splashDone;
  useEffect(() => {
    if (!pushReady) return undefined;
    let busy = false;
    const openFromPush = async (fallbackType) => {
      if (busy) return;
      busy = true;
      try {
        const dest = await consumePushDestination();
        if (!dest) {
          if (fallbackType === "open-notifications-feed") setScreen("notificationsFeed");
          if (fallbackType === "open-bibaflash") setScreen("bibaFlash");
          if (fallbackType === "open-bibacare") setScreen("bibaCareReminder");
          if (fallbackType === "open-wallet") openWallet("games");
          return;
        }
        if (dest.kind === "bibaflash") {
          setScreen("bibaFlash");
          return;
        }
        if (dest.kind === "bibacare") {
          setScreen("bibaCareReminder");
          return;
        }
        if (dest.kind === "bibaplay") {
          openWallet("games");
          return;
        }
        const parsed = parsePrivateEventPush(dest.body);
        if (parsed) {
          const eventId = findPrivateEventIdForPush(parsed.title, await loadMyNotifications(30));
          if (eventId) {
            setCalOpenEventId(eventId);
            setScreen("bibaCal");
            return;
          }
        }
        setScreen("notificationsFeed");
      } finally {
        busy = false;
      }
    };
    openFromPush(null);
    const onVisible = () => {
      if (document.visibilityState === "visible") openFromPush(null);
    };
    const onFocus = () => openFromPush(null);
    const onSwMessage = (event) => openFromPush(event.data && event.data.type);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", onSwMessage);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", onSwMessage);
    };
  }, [pushReady]);
  // « Ouvrir dans BibaRound » sur une commande reçue dans une conversation de BibaPing : la commande est déjà posée sur le téléphone (voir bibaRoundOrder.js), il reste à ouvrir BibaRound.
  useEffect(() => {
    const openBibaRound = () => setScreen("bibaRound");
    window.addEventListener("biba-round:open", openBibaRound);
    return () => window.removeEventListener("biba-round:open", openBibaRound);
  }, []);
  // BibaRoom créé depuis la fiche d'un événement privé (SQL 32, décidé par Mehdi le 2026-12-25) : { eventId, prefill } tant que l'écran de création pré-rempli est ouvert, sinon null.
  const [roomForEvent, setRoomForEvent] = useState(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [focusPulseEntry, setFocusPulseEntry] = useState(null);
  // Cartes BibaPulse d'où l'on a ouvert une fiche (produit, lieu, marque, producteur, profil), en pile : chaque élément est
  // { screen, ficheId, entryId, profile }. « screen » est l'écran à rouvrir au retour : le fil principal (ficheId nul) ou la fiche
  // dont l'onglet BibaPulse portait la carte (ficheId = son identifiant) ; « profile » vaut vrai quand c'est son propre profil qui a été
  // ouvert. Une pile, car on peut enchaîner (fil → fiche lieu → carte de son onglet BibaPulse → fiche produit) et chaque retour
  // doit ramener à la carte précédente. Au retour, l'écran rouvre la carte du haut de la pile et la retire. Remise à zéro dès qu'on
  // retourne à l'accueil, à chaque arrivée sur le fil principal et à l'ouverture d'une carte depuis une notification, pour qu'une
  // ouverture ultérieure reparte du haut.
  // Onglet de Mon Profil à rouvrir au retour d'une fiche ou de « ton année Bibamus » ouverts depuis Biba360 : « biba360 » ou null
  // (null = « Infos »). Lu une seule fois par l'écran, qui le remet à zéro (onTabConsumed). L'onglet BibaPulse, lui, se rouvre grâce
  // à la pile des cartes ci-dessus (pulseReturnFor("profile")).
  const [profileReturnTab, setProfileReturnTab] = useState(null);
  const [pulseReturns, setPulseReturns] = useState([]);
  const pulseTop = pulseReturns.length > 0 ? pulseReturns[pulseReturns.length - 1] : null;
  const pulseReturnFor = (scr, ficheId = null) => (pulseTop && pulseTop.screen === scr && pulseTop.ficheId === ficheId ? pulseTop.entryId : null);
  // Rappelée par le fil ou l'onglet d'une fiche : avec une carte, avant d'ouvrir une fiche (on empile) ; avec null, quand l'écran
  // s'est rouvert sur sa carte (on la retire ; le fil principal, lui, vide toute la pile — on n'y arrive plus que par le haut).
  const rememberPulseEntry = (scr, ficheId = null) => (entryId, opts = {}) => {
    if (entryId) setPulseReturns((prev) => [...prev, { screen: scr, ficheId, entryId, profile: !!opts.profile }]);
    else if (scr === "bibaPulse") setPulseReturns([]);
    else
      setPulseReturns((prev) => {
        const top = prev[prev.length - 1];
        return top && top.screen === scr && top.ficheId === ficheId && (!opts.consumed || top.entryId === opts.consumed) ? prev.slice(0, -1) : prev;
      });
  };
  useEffect(() => {
    if (screen !== "bibaPulse" && focusPulseEntry) setFocusPulseEntry(null);
    if (screen === "home" && pulseReturns.length > 0) setPulseReturns([]);
    if (screen === "home" && profileReturnTab) setProfileReturnTab(null); // retour à l'accueil : le profil repartira de « Infos »
    if (screen === "home") clearMyStatsMemory(); // ... et les statistiques de « Toujours » / « Aperçu »
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  useEffect(() => {
    if (!session?.user?.id) return;
    countMyUnreadNotifications().then(setUnreadNotificationsCount);
    const unsubscribe = subscribeToMyNotifications(session.user.id, () => {
      setUnreadNotificationsCount((n) => n + 1);
    });
    return unsubscribe;
  }, [session?.user?.id]);
  const prevScreenRef = React.useRef(screen);
  useEffect(() => {
    if (prevScreenRef.current === "notificationsFeed" && screen !== "notificationsFeed" && session?.user?.id) {
      countMyUnreadNotifications().then(setUnreadNotificationsCount);
    }
    prevScreenRef.current = screen;
  }, [screen, session?.user?.id]);
  const [checkIns] = useState([]);
  const [checkedInVenueId, setCheckedInVenueId] = useState(null);

  const [tastedDrinkIds, setTastedDrinkIds] = useState([]);
  // Liste « À goûter » (bouton de la fiche d'un produit) : dans le compte dès que la base répond (wishlistSynced), sinon, en attendant, une copie du navigateur.
  const [wishlistDrinkIds, setWishlistDrinkIds] = useState(() => loadLocal("bibamus-wishlist-drinks", []));
  const [wishlistSynced, setWishlistSynced] = useState(false);

  useEffect(() => {
    if (!session) return;
    loadMyTastedDrinkIds().then(setTastedDrinkIds);
  }, [session]);
  useEffect(() => saveLocal("bibamus-wishlist-drinks", wishlistDrinkIds), [wishlistDrinkIds]);

  const toggleTastedDrink = (id, { skipPulse = false } = {}) => {
    if (!tastedDrinkIds.includes(id)) dropFromWishlist(id);
    setTastedDrinkIds((prev) => {
      const alreadyTasted = prev.includes(id);
      setDrinkTastedServer(id, !alreadyTasted);
      if (!alreadyTasted && !skipPulse) emitEvent(EVENT_TYPES.DRINK_CHECKED, { actorBibroCode: profile.myBibroCode, entityType: "drink", entityId: id });
      return alreadyTasted ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };
  const setWishlisted = (id, on) => setWishlistDrinkIds((prev) => (on ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)));
  // Affichage immédiat, puis la réponse de la base (même principe que les cœurs des favoris) ; en cas d'erreur on revient en arrière.
  const toggleWishlistDrink = async (drinkId) => {
    const id = String(drinkId);
    const was = wishlistDrinkIds.includes(id);
    setWishlisted(id, !was);
    if (!wishlistSynced) return;
    const result = await toggleWishlistDrinkServer(id);
    if (result?.error) {
      setWishlisted(id, was);
      notify(result.error);
      return;
    }
    setWishlisted(id, !!result.wishlist);
  };
  // Un produit « À goûter » que je viens de goûter (check enregistré, note donnée, marqué goûté) quitte la liste (décidé par Mehdi, 2026-11-17) : il reste dans « Déjà goûtés »
  // (et « Notés »). Sans effet si le produit n'est pas dans la liste. La base n'a qu'une bascule (`toggle_wishlist_drink`) : on ne l'appelle que pour un produit que la liste
  // contient, une seule fois à la fois par produit (`wishlistDropsRef`), et si la base répond que le produit y est maintenant (il n'y était pas), on rebascule. En cas d'erreur,
  // on remet silencieusement l'état du compte (le produit reste dans la liste) : c'est un effet de fond, on ne dérange pas la personne.
  // `wishlistIdsRef` : la liste telle qu'elle est À CET INSTANT (pas celle de l'affichage où le geste a démarré : un check passe par plusieurs fonctions, dont certaines gardent un état ancien).
  const wishlistDropsRef = React.useRef(new Set());
  const wishlistIdsRef = React.useRef(wishlistDrinkIds);
  wishlistIdsRef.current = wishlistDrinkIds;
  const dropFromWishlist = async (drinkId) => {
    const id = String(drinkId);
    if (wishlistDropsRef.current.has(id) || !wishlistIdsRef.current.includes(id)) return;
    wishlistDropsRef.current.add(id);
    try {
      wishlistIdsRef.current = wishlistIdsRef.current.filter((x) => x !== id);
      setWishlisted(id, false);
      if (!wishlistSynced) return;
      let result = await toggleWishlistDrinkServer(id);
      if (!result?.error && result?.wishlist) result = await toggleWishlistDrinkServer(id);
      const stillThere = result?.error ? true : !!result?.wishlist;
      if (stillThere) wishlistIdsRef.current = [...wishlistIdsRef.current, id];
      setWishlisted(id, stillThere);
    } finally {
      wishlistDropsRef.current.delete(id);
    }
  };

  // Note et modes goûtés : partagés sur la fiche du produit elle-même (comme dans le prototype
  // Claude) — chaque Bibax y ajoute sa propre entrée, indexée par son code personnel.
  // skipDiscoveryPulse : la note vient du formulaire de check, qui publie lui-même UNE seule carte
  // (Découverte ou Check) — on ne publie donc pas en plus une Découverte à cause de cette note.
  // La dernière écriture de note en cours (promesse) : le parcours « Pas noté » l'attend avant de ramener sur la liste (voir finishHomeCheck).
  const lastRatingWriteRef = React.useRef(null);
  const rateDrink = (drinkId, value, { skipDiscoveryPulse = false } = {}) => {
    setViewedDrink((prev) =>
      prev && prev.id === drinkId
        ? {
            ...prev,
            ratings: { ...(prev.ratings || {}), [profile.myBibroCode]: value },
            ratingDates: { ...(prev.ratingDates || {}), [profile.myBibroCode]: Date.now() },
          }
        : prev
    );
    const drink = viewedDrink?.id === drinkId ? viewedDrink : null;
    if (drink) {
      lastRatingWriteRef.current = rateMyDrink(drinkId, value);
      dropFromWishlist(drinkId);
      // Noter une bière n'a de sens que si on l'a goûtée — les deux restent synchronisés plutôt
      // que de risquer une bière notée mais jamais marquée dégustée, ou encore sur la liste d'envie.
      if (BEER_TYPES.includes(drink.type) && !tastedDrinkIds.includes(drinkId)) {
        toggleTastedDrink(drinkId, { skipPulse: skipDiscoveryPulse });
      }
    }
  };

  const unrateDrink = (drinkId) => {
    setViewedDrink((prev) => {
      if (!prev || prev.id !== drinkId) return prev;
      const ratings = { ...(prev.ratings || {}) };
      const ratingDates = { ...(prev.ratingDates || {}) };
      const ratedServingModes = { ...(prev.ratedServingModes || {}) };
      delete ratings[profile.myBibroCode];
      delete ratingDates[profile.myBibroCode];
      delete ratedServingModes[profile.myBibroCode];
      return { ...prev, ratings, ratingDates, ratedServingModes };
    });
    const drink = viewedDrink?.id === drinkId ? viewedDrink : null;
    if (drink) {
      unrateMyDrink(drinkId);
      setCheckToast({ name: drink.name || null, title: "Note retirée", icon: "x", key: Date.now() });
    }
  };

  // Même chose que rateDrink/unrateDrink, mais prenant le vrai produit directement en
  // paramètre plutôt que de compter sur viewedDrink — utilisé par Drink Check, qui note
  // depuis un salon sans être passé par la fiche détail du produit.
  // skipDiscoveryPulse : même rôle que pour rateDrink — la note vient du formulaire de check, qui publie
  // lui-même UNE seule carte.
  const rateDrinkStandalone = (drinkId, value, drink, { skipDiscoveryPulse = false } = {}) => {
    rateMyDrink(drinkId, value);
    dropFromWishlist(drinkId);
    if (BEER_TYPES.includes(drink.type) && !tastedDrinkIds.includes(drinkId)) {
      toggleTastedDrink(drinkId, { skipPulse: skipDiscoveryPulse });
    }
  };

  const unrateDrinkStandalone = (drinkId, drink = null) => {
    unrateMyDrink(drinkId);
    setCheckToast({ name: (drink && drink.name) || null, title: "Note retirée", icon: "x", key: Date.now() });
  };

  const toggleTastedServingMode = (drinkId, mode) => {
    const drink = viewedDrink?.id === drinkId ? viewedDrink : null;
    if (!drink) return;
    const current = (drink.ratedServingModes && drink.ratedServingModes[profile.myBibroCode]) || [];
    const next = current.includes(mode) ? current.filter((m) => m !== mode) : [...current, mode];
    const ratedServingModes = { ...(drink.ratedServingModes || {}), [profile.myBibroCode]: next };
    setViewedDrink((prev) => (prev && prev.id === drinkId ? { ...prev, ratedServingModes } : prev));
    updateDrink(drinkId, { ratedServingModes });
  };

  const [favoriteVenueIds, setFavoriteVenueIds] = useState(() => loadLocal("bibamus-favorite-venues", []));
  useEffect(() => saveLocal("bibamus-favorite-venues", favoriteVenueIds), [favoriteVenueIds]);
  useEffect(() => {
    if (favoriteVenueIds.length === 0) {
      setMyFavoriteVenues([]);
      return;
    }
    loadVenuesByIds(favoriteVenueIds).then(setMyFavoriteVenues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoriteVenueIds]);
  // Étoile d'un lieu : le changement s'affiche tout de suite, puis la base dit ce qu'il en est vraiment (la liste du navigateur n'est plus qu'une copie
  // qui s'affiche avant la réponse du serveur) ; si la base refuse, on revient en arrière et on le dit.
  const setVenueFavorite = (venueId, favorite) =>
    setFavoriteVenueIds((prev) => (favorite ? (prev.includes(venueId) ? prev : [...prev, venueId]) : prev.filter((id) => id !== venueId)));
  const toggleVenueFavorite = async (venueId) => {
    const wasFavorite = favoriteVenueIds.includes(venueId);
    setVenueFavorite(venueId, !wasFavorite);
    const result = await toggleFavoriteVenue(venueId);
    if (result?.error) {
      setVenueFavorite(venueId, wasFavorite);
      notify(result.error);
      return;
    }
    setVenueFavorite(venueId, !!result.favorite);
  };

  // Favoris enregistrés dans le compte (lieux, Bibax) : à la connexion, on reprend UNE FOIS ce que le navigateur avait gardé (étoiles des lieux, drapeaux
  // des Bibax), puis on lit la liste du compte, qui devient la vérité. Si la base ne répond pas (ou n'a pas encore les fonctions), on garde la copie locale
  // et la reprise sera retentée au prochain démarrage.
  const [favoriteBibaxIds, setFavoriteBibaxIds] = useState([]); // identifiants de personnes (Bibax confirmés mis en favori dans le compte)
  const [favoriteDrinkIds, setFavoriteDrinkIds] = useState([]); // identifiants de produits (cœur de la fiche d'un produit, dans le compte seulement)
  const [favoritesSynced, setFavoritesSynced] = useState(false);
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !profileLoaded) return undefined;
    let cancelled = false;
    (async () => {
      const migrationKey = `bibamus-favoris-migration-${userId}`;
      if (!loadLocal(migrationKey, false)) {
        const localVenues = loadLocal("bibamus-favorite-venues", []);
        const localBibax = loadLocal("bibamus-bibros", []).filter((b) => b.isFavorite && b.userId).map((b) => b.userId);
        const venuesResult = localVenues.length > 0 ? await addFavoriteVenues(localVenues) : { ok: true };
        const bibaxResult = localBibax.length > 0 ? await addFavoriteBibax(localBibax) : { ok: true };
        if (venuesResult.error || bibaxResult.error) return;
        saveLocal(migrationKey, true);
      }
      const favs = await loadMyFavorites();
      if (cancelled || !favs) return;
      setFavoriteVenueIds(favs.venues);
      setFavoriteBibaxIds(favs.bibax);
      setFavoriteDrinkIds(favs.drinks);
      setFavoritesSynced(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, profileLoaded]);

  // Liste « À goûter » dans le compte : à la connexion, on reprend UNE FOIS la liste que le navigateur avait gardée, puis on lit la liste du compte, qui
  // devient la vérité. Si la base ne répond pas (ou n'a pas encore les fonctions), on garde la copie du navigateur et la reprise sera retentée au prochain démarrage.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !profileLoaded) return undefined;
    let cancelled = false;
    (async () => {
      const migrationKey = `bibamus-a-gouter-migration-${userId}`;
      if (!loadLocal(migrationKey, false)) {
        const local = loadLocal("bibamus-wishlist-drinks", []);
        const migrated = local.length > 0 ? await addWishlistDrinks(local) : { ok: true };
        if (migrated.error) return;
        saveLocal(migrationKey, true);
      }
      const ids = await loadMyWishlist();
      if (cancelled || !ids) return;
      setWishlistDrinkIds(ids);
      setWishlistSynced(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, profileLoaded]);

  const toggleVenueLike = (venueId) => {
    const venue = venuesById[venueId];
    if (!venue) return;
    const likes = venue.likes || [];
    const alreadyLiked = likes.includes(profile.myBibroCode);
    const nextLikes = alreadyLiked ? likes.filter((c) => c !== profile.myBibroCode) : [...likes, profile.myBibroCode];
    if (!alreadyLiked) emitEvent(EVENT_TYPES.PRODUCT_LIKED, { actorBibroCode: profile.myBibroCode, entityType: "venue", entityId: venueId });
    setVenuesById((prev) => ({ ...prev, [venueId]: { ...prev[venueId], likes: nextLikes } }));
    updatePublicVenue(venueId, { likes: nextLikes });
  };

  const [viewedBibroId, setViewedBibroId] = useState(null);
  const [viewedBibaxPhotos, setViewedBibaxPhotos] = useState(null);
  const [mutualBibaxData, setMutualBibaxData] = useState(null);
  // Les listes d'un Bibax (blocs Bibax / DrinkChecks / PlaceChecks de sa fiche) : de qui, et la fiche où la flèche retour ramène — { userId, name, fromCode, fromBack }.
  const [bibroListData, setBibroListData] = useState(null);
  const [viewedSettingsCategory, setViewedSettingsCategory] = useState(null);
  const [viewedAccountField, setViewedAccountField] = useState(null);
  const [viewedSecuritySub, setViewedSecuritySub] = useState(null);
  const [viewedChoiceKey, setViewedChoiceKey] = useState(null);
  const [viewedBreweryId, setViewedBreweryId] = useState(null);
  const [viewedBrandId, setViewedBrandId] = useState(null);
  const [viewedShopId, setViewedShopId] = useState(null);

  // Lien bibamus.app/@nom : ouvre le compte, le lieu, la marque ou le producteur correspondant, une fois
  // connecté et les données chargées (un lien ouvert sans être connecté est gardé jusque-là, et
  // montre d'abord la carte publique de la fiche : voir PublicLinkGate plus bas).
  const { pending: pendingLink } = useUsernameDeepLink({
    ready: !!session?.user?.id && profileLoaded && !loading,
    myBibroCode: profile.myBibroCode,
    brandsDirectory,
    breweriesDirectory,
    onOpenVenue: (id) => {
      setScreenBeforeVenueDetail("home");
      setViewedVenueId(id);
      setScreen("venueDetail");
    },
    onOpenBrand: (id) => {
      setViewedBrandId(id);
      setScreenBeforeBrandDetail("home");
      setScreen("brandDetail");
    },
    onOpenBrewery: (id) => {
      setViewedBreweryId(id);
      setScreenBeforeBreweryDetail("home");
      setScreen("breweryDetail");
    },
    onOpenBibax: (code) => openBibaxProfile(code),
    onOpenMyProfile: () => setScreen("profile"),
    onNotFound: () => notify("Cette page n'existe pas ou n'est plus disponible.", "error"),
  });

  // Version simplifiée : ne touche pas aux statistiques personnelles par lieu (ce système n'existe
  // pas encore côté web — "mes lieux" est ici le répertoire partagé, pas une liste personnelle avec
  // ses propres compteurs). Le cœur (retirer/modifier une tournée, et synchroniser le salon partagé)
  // fonctionne pleinement.
  const deleteRound = (eventId, roundId) => {
    updateEvent(eventId, (e) => ({
      ...e,
      rounds: e.rounds.filter((r) => r.id !== roundId),
      personalOrders: (e.personalOrders || []).filter((o) => o.roundId !== roundId),
    }));
    deleteRoundOrders(roundId);
    deleteRoundTip(roundId);
  };

  const editRound = (eventId, roundId, updates) => {
    updateEvent(eventId, (e) => ({
      ...e,
      rounds: e.rounds.map((r) =>
        r.id === roundId
          ? { ...r, ...updates, ...(updates.settledDirectly !== undefined ? { amountPaid: updates.settledDirectly ? r.total : 0 } : {}) }
          : r
      ),
      // Même logique que finishRound — remettre une tournée sur la note rend caduque une note
      // finale déjà encodée.
      ...(updates.settledDirectly === false && e.finalTotal != null ? { finalTotal: null, tip: 0 } : {}),
    }));
    // "Argent dépensé" ne doit compter que ce qui est réellement payé — répercuter le nouveau
    // statut de règlement côté serveur, sans quoi cette édition ne change rien aux vraies stats.
    if (updates.settledDirectly !== undefined) markRoundPaid(roundId, updates.settledDirectly);
  };

  // "Note finale du bar" — régler d'un coup toutes les tournées encore sur la note de cet
  // événement, plutôt que de devoir éditer chaque tournée une par une en quittant le lieu.
  // "Note finale du bar" — applique un montant (partiel ou total) contre les tournées encore
  // ouvertes de cet événement, la plus ancienne en premier, jusqu'à épuisement du montant. Une
  // tournée ne repasse en "réglée" (verte) qu'une fois entièrement soldée — un paiement partiel
  // réduit juste ce qu'il lui reste à devoir, elle reste sur la note pour le solde.
  const payTabAmount = (eventId, amount, buyerName) => {
    updateEvent(eventId, (e) => {
      let remaining = amount;
      const updates = new Map();
      [...e.rounds]
        .filter((r) => r.buyerName === buyerName)
        .sort((a, b) => a.createdAt - b.createdAt)
        .forEach((r) => {
          const paidSoFar = r.amountPaid ?? (r.settledDirectly !== false ? r.total : 0);
          const owed = r.total - paidSoFar;
          if (remaining <= 0 || owed <= 0) return;
          const applied = Math.min(remaining, owed);
          remaining -= applied;
          const newPaid = paidSoFar + applied;
          updates.set(r.id, { amountPaid: newPaid, settledDirectly: newPaid >= r.total - 0.01 });
        });
      return {
        ...e,
        rounds: e.rounds.map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id) } : r)),
      };
    });
    recordPartialPayment(eventId, amount);
  };

  const activateBibaBob = (eventId, code, name, tolerance, pin, strict = false) => {
    updateEvent(eventId, (e) => ({
      ...e,
      bibaBob: { ...(e.bibaBob || {}), [code]: { name, tolerance, pin, jokerUsed: false, activatedAt: Date.now(), ...(strict && { strict: true }) } },
    }));
  };

  const deactivateBibaBob = (eventId, code) => {
    updateEvent(eventId, (e) => {
      const bibaBob = { ...(e.bibaBob || {}) };
      delete bibaBob[code];
      return { ...e, bibaBob };
    });
  };

  const useBibaBobJoker = (eventId, code) => {
    updateEvent(eventId, (e) => ({
      ...e,
      bibaBob: { ...(e.bibaBob || {}), [code]: { ...(e.bibaBob || {})[code], jokerUsed: true } },
    }));
  };

  // Version simplifiée : dans l'app web, "venues" EST déjà le répertoire partagé (pas de couche
  // "mes lieux personnels" séparée comme dans le prototype) — donc ça opère directement dessus.
  const cleanupDuplicates = (venueId) => {
    const venue = venuesById[venueId];
    if (!venue) return 0;
    const groups = new Map();
    (venue.menu || []).forEach((d) => {
      const key = `${d.name.trim().toLowerCase()}__${d.volumeCl || ""}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(d);
    });
    let removed = 0;
    const kept = [];
    groups.forEach((items) => {
      if (items.length === 1) {
        kept.push(items[0]);
        return;
      }
      const best = [...items].sort((a, b) => {
        if ((b.price > 0) !== (a.price > 0)) return b.price > 0 ? 1 : -1;
        if (!!b.fromDirectory !== !!a.fromDirectory) return b.fromDirectory ? 1 : -1;
        return 0;
      })[0];
      kept.push(best);
      removed += items.length - 1;
    });
    if (removed > 0) {
      updatePublicVenue(venueId, { menu: kept });
      setVenuesById((prev) => ({ ...prev, [venueId]: { ...prev[venueId], menu: kept } }));
    }
    return removed;
  };

  // BibAtlas (le répertoire global des produits) comble les trous d'une carte jamais à 100% à
  // jour — un participant y trouve un produit absent de la carte du lieu et l'y ajoute lui-même,
  // avec le volume, le prix et le type de service qu'il fixe. L'ajout rejoint la vraie carte du lieu, de façon
  // définitive (pas seulement cette tournée) — addedVia/addedByBibroCode permettent à une future
  // interface de gestion Business de repérer ces ajouts en attente de relecture par le gérant.
  // Un spiritueux pris en shot (`asShot`) rejoint la carte comme dans la carte boissons d'un salon : type « Spiritueux »
  // avec `menuCategory: "Shots"` (il se range donc dans la catégorie Shots de la tournée).
  const addBibAtlasProduct = async (venueId, source, { volumeCl, price, servingMode, asShot = false }) => {
    const venue = venuesById[venueId] || (await loadVenuesByIds([venueId]))[0];
    if (!venue) return null;
    const newEntry = {
      id: nextId(),
      fromDirectory: true,
      sourceDrinkId: source.id,
      servingMode: safeServingMode(servingMode),
      ...(asShot ? { menuCategory: "Shots" } : {}),
      volumes: [{ id: nextId(), cl: volumeCl ?? null, price: price ?? 0, isDefault: true }],
      addedVia: "bibAtlas",
      addedByBibroCode: profile.myBibroCode,
    };
    const newMenu = [...(venue.menu || []), newEntry];
    updatePublicVenue(venueId, { menu: newMenu });
    setVenuesById((prev) => ({ ...prev, [venueId]: { ...prev[venueId], menu: newMenu } }));
    // Un id local propre à cet événement, jamais celui de la vraie entrée de carte — même
    // logique que createEvent lors de la copie initiale de la carte dans un nouvel événement.
    const localEntry = { ...resolveMenuItem(newEntry, [source]), id: `local-${Date.now()}-${Math.random()}` };
    updateEvent(activeEventId, (e) => ({ ...e, menu: [...e.menu, localEntry] }));
    return localEntry;
  };

  const [drinksDirQuery, setDrinksDirQuery] = useState("");
  const [drinksDirCategory, setDrinksDirCategory] = useState(null);
  const [drinksDirTagFilter, setDrinksDirTagFilter] = useState(null);
  const [drinksDirLetter, setDrinksDirLetter] = useState(null);

  // Étiquette touchée sur une fiche produit (pour l'instant : une pastille de style) : on ouvre la
  // liste des produits de la même catégorie, limitée à cette étiquette. La flèche retour de cette
  // liste ramène à la fiche d'où l'on vient, et remet la liste des produits comme on l'avait laissée.
  // Ces « excursions » forment une pile : une fiche ouverte depuis la liste filtrée peut elle-même en
  // lancer une autre, et chaque retour dépile la plus récente.
  const [drinkTagTrips, setDrinkTagTrips] = useState([]);
  const openTagFilter = (type, filter) => {
    setDrinkTagTrips((prev) => [
      ...prev,
      {
        drinkId: viewedDrinkId,
        screenBeforeDrinkDetail,
        screenBeforeDrinksDirectory,
        dir: { category: drinksDirCategory, tagFilter: drinksDirTagFilter, letter: drinksDirLetter, query: drinksDirQuery },
      },
    ]);
    setScreenBeforeDrinksDirectory("drinkDetail");
    setDrinksDirCategory(type);
    setDrinksDirTagFilter(filter);
    setDrinksDirLetter(null);
    setDrinksDirQuery("");
    setScreen("drinksDirectory");
  };
  // Vrai tant que la liste des produits a été ouverte depuis une fiche (toute autre entrée dans la
  // liste — accueil, répertoire, recherche — remplace screenBeforeDrinksDirectory et met fin à ce mode).
  const drinksDirectoryOpenedFromDrink = screenBeforeDrinksDirectory === "drinkDetail" && drinkTagTrips.length > 0;
  const leaveDrinksDirectory = () => {
    if (!drinksDirectoryOpenedFromDrink) {
      setScreen(screenBeforeDrinksDirectory);
      return;
    }
    const trip = drinkTagTrips[drinkTagTrips.length - 1];
    setDrinkTagTrips((prev) => prev.slice(0, -1));
    setDrinksDirCategory(trip.dir.category);
    setDrinksDirTagFilter(trip.dir.tagFilter);
    setDrinksDirLetter(trip.dir.letter);
    setDrinksDirQuery(trip.dir.query);
    setScreenBeforeDrinksDirectory(trip.screenBeforeDrinksDirectory);
    setScreenBeforeDrinkDetail(trip.screenBeforeDrinkDetail);
    if (trip.drinkId !== viewedDrinkId) setViewedDrink(null); // évite d'afficher un instant la fiche d'un autre produit
    setViewedDrinkId(trip.drinkId);
    setScreen("drinkDetail");
  };

  // Enregistre un verre dans les statistiques (consommation d'un produit, éventuellement dans un lieu) sans rien publier dans
  // BibaPulse. L'émission d'événement ne sert qu'aux statistiques (skipPulse). Partagé par le check d'un produit et par le
  // PlaceCheck qui porte un produit.
  const recordDrinkConsumption = async (drinkId, venueId, volumeCl = null) => {
    emitEvent(EVENT_TYPES.DRINK_CHECKED, { actorBibroCode: profile.myBibroCode, entityType: "drink", entityId: drinkId, skipPulse: true });
    const recorded = await recordDrinkCheckIn(drinkId, venueId, volumeCl);
    if (!recorded?.error) dropFromWishlist(drinkId);
    trackEvent("drink_checked", "drink", profile.myBibroCode);
    return recorded; // { ok } ou { error } : l'appelant peut dire à la personne que le verre n'a pas été enregistré
  };

  // Check-in dans un lieu, confirmé depuis la fenêtre « Place Check-in ». Une seule publication
  // par check-in, jamais deux, et la case « Publier » est respectée : toujours une visite du lieu (`venue_visit`),
  // centrée sur le lieu — jamais une « Découverte » ni un check de produit :
  //   - avec un produit ajouté : il est compté comme un check de ce produit dans ce lieu (statistiques), et la carte
  //     le mentionne en petit texte (content.drinkId) ;
  //   - l'avis de la personne sur le lieu, tel qu'il est après ce check, est rappelé dans la carte (content.venueRating)
  //     — sauf si son enregistrement a échoué ou s'il a été retiré.
  // Si publishToPulse est faux, rien n'est publié mais le passage (et le produit) sont bien
  // enregistrés. L'émission d'événement ci-dessous ne sert qu'aux statistiques (skipPulse).
  // Renvoie le résultat de la publication ({ ok } ou { error }), ou null si rien n'a été publié ; { error, recordFailed: true } si le passage lui-même n'a pas pu être enregistré.
  const checkInVenue = async (venueId, { publishToPulse = true, visibility = null, content = null, drink = null, ratingChange = null, venueRating = null, discovery = false, onRatingFailed = null } = {}) => {
    emitEvent(EVENT_TYPES.VENUE_CHECKED, { actorBibroCode: profile.myBibroCode, entityType: "venue", entityId: venueId, skipPulse: true });
    // Persistance réelle en base — c'est elle qui autorise ensuite à laisser un avis sur ce lieu.
    const visit = await recordVenueCheckIn(venueId);
    // Le passage n'a pas pu être enregistré (2026-12-26) : ni avis, ni produit, ni publication, pas de marquage de présence ; la fiche
    // affiche un message d'erreur au lieu de « Check confirmé ».
    if (visit && visit.error) return { error: visit.error, recordFailed: true };
    // Marquage local existant (présence en temps réel sur cet appareil), seulement une fois le passage enregistré.
    setCheckedInVenueId(venueId);
    trackEvent("place_checked", "venue", profile.myBibroCode);
    // Avis sur le lieu, donné dans la fenêtre de check : APRÈS l'enregistrement du passage, puisque c'est lui
    // qui autorise l'avis. ratingChange : { value: 1..5 } pour donner ou modifier l'avis, { value: null } pour
    // le retirer, null s'il est inchangé. Un échec n'annule ni le check ni sa publication : on prévient l'utilisateur.
    let ratingFailed = false;
    if (ratingChange) {
      const ratingResult = ratingChange.value == null ? await removeVenueRating(venueId) : await submitVenueRating(venueId, ratingChange.value);
      if (ratingResult && ratingResult.error) {
        ratingFailed = true;
        if (onRatingFailed) onRatingFailed();
        notify("Ton check-in est enregistré, mais ton avis n'a pas pu l'être.\nTu pourras le donner lors d'un prochain check.");
      }
    }
    // Le produit ajouté compte dans les statistiques, comme un check de ce produit dans ce lieu.
    // Si le produit n'a pas pu être enregistré, le passage l'est quand même : on prévient, et la carte ne le mentionne pas.
    let drinkFailed = false;
    if (drink) {
      const drinkResult = await recordDrinkConsumption(drink.id, venueId);
      if (drinkResult && drinkResult.error) {
        drinkFailed = true;
        notify("Ton check-in est enregistré, mais ton produit n'a pas pu être ajouté.\nTu pourras le checker depuis sa fiche.");
      }
    }
    if (!publishToPulse) return null;
    const placeContent = { ...(content || {}) };
    if (drink && !drinkFailed) placeContent.drinkId = drink.id;
    if (venueRating != null && !ratingFailed) placeContent.venueRating = venueRating;
    // « Je découvre ce lieu pour la première fois » (case de la fenêtre PlaceCheck, premier passage seulement) : la carte reste un PlaceCheck,
    // marqué metadata.discovery par la fonction Edge create-pulse-event (version 10).
    if (discovery === true) placeContent.discovery = true;
    return publishVenueCheckInToPulse(venueId, { visibility, content: Object.keys(placeContent).length > 0 ? placeContent : content });
  };

  // Miroir de checkInVenue, mais pour un produit — répétable (pas de marquage local "présence
  // en temps réel" comme pour un lieu), et venueId optionnel.
  // Une seule carte publiée par check : "Découverte" la première fois que la personne checke ce
  // produit, "Check" ensuite. L'émission d'événement ci-dessous ne sert qu'aux statistiques
  // (skipPulse) : la publication, elle, est faite une seule fois plus bas. Renvoie le résultat de
  // la publication ({ ok } ou { error }), ou null si rien n'a été publié.
  // Si le verre n'a pas pu être enregistré : rien n'est publié (une carte « Check » sans check serait fausse) et le résultat est
  // { error, recordFailed: true } : la fiche affiche alors un message d'erreur au lieu de « Check confirmé ».
  // onRecorded (facultatif) : appelé dès que le verre est enregistré, avant la publication dans BibaPulse (la fiche y affiche sa popup).
  const checkInDrink = async (drinkId, venueId, { publishToPulse = true, volumeCl = null, visibility = null, content = null, discovery, onRecorded = null } = {}) => {
    const recorded = await recordDrinkConsumption(drinkId, venueId, volumeCl);
    if (recorded && recorded.error) return { error: recorded.error, recordFailed: true };
    if (onRecorded) onRecorded();
    if (!publishToPulse) return null;
    // Le check vient d'être enregistré : s'il est le seul, c'est le premier de cette personne.
    const checkCount = await loadMyDrinkCheckinCount(drinkId);
    // discovery : le choix de la personne (case « Je découvre ce produit ») ; non renseigné, la règle habituelle s'applique.
    return publishDrinkCheckInToPulse(drinkId, venueId, { isDiscovery: checkCount <= 1 && discovery !== false, visibility, content });
  };

  // Check depuis l'écran Drink Check (BibaSolo et salons) : la fenêtre est la même que sur les fiches produit (photo,
  // commentaire, visibilité, Bibax tagués), mais le verre est DÉJÀ compté (journal BibaSolo = solo_checkins, salon =
  // round_orders) — on n'enregistre donc pas de drink_checkins en plus (la vue consumption_events le compterait
  // une 2e fois : verres, kcal, classements) : on publie seulement la carte
  // « Check » dans BibaPulse (jamais « Découverte », qu'on ne sait pas établir sans ce compteur). Renvoie le
  // résultat de la publication ({ ok } ou { error }), ou null si rien n'a été publié.
  const publishDrinkCheckFromList = async (drinkId, venueId, { publishToPulse = true, visibility = null, content = null } = {}) => {
    emitEvent(EVENT_TYPES.DRINK_CHECKED, { actorBibroCode: profile.myBibroCode, entityType: "drink", entityId: drinkId, skipPulse: true });
    trackEvent("drink_checked", "drink", profile.myBibroCode);
    if (!publishToPulse) return null;
    return publishDrinkCheckInToPulse(drinkId, venueId, { isDiscovery: false, visibility, content });
  };

  // Check confirmé depuis l'écran Drink Check (salon ou BibaSolo) : la même popup « Check confirmé » que dans le
  // parcours depuis l'accueil, affichée tout de suite — sans attendre la publication dans BibaPulse.
  const confirmDrinkCheck = ({ name }) => setCheckToast({ name: name || null, key: Date.now() });

  // Check confirmé dans un salon : en plus de la popup, il est rangé dans le salon (event.drinkChecks) pour
  // apparaître dans l'onglet Pulse du salon, chez tout le monde — même s'il n'est pas publié dans BibaPulse.
  const confirmRoomDrinkCheck = ({ name, drinkId, rating, comment, photoUrl }) => {
    confirmDrinkCheck({ name });
    if (!currentEvent) return;
    const check = buildDrinkCheck({ id: nextId(), code: profile.myBibroCode, name: profile.name, drinkId, drinkName: name, rating, comment, photoUrl, at: Date.now() });
    updateEvent(currentEvent.id, (e) => withDrinkCheck(e, check));
  };

  // Fin du parcours « Check depuis l'accueil ». info = null : la fenêtre a été fermée sans confirmer, on reste
  // sur la fiche. Sinon le check est confirmé : on retombe sur le Pulse principal si une publication a été
  // faite (elle y apparaît en tête), sinon sur l'accueil — dans les deux cas avec une petite confirmation.
  // Parcours "rate" (le « Pas noté » de « Déjà goûtés ») : la confirmation ramène sur la liste d'où l'on vient, qui se remet à la hauteur où on l'avait laissée (mémoire de liste,
  // hooks/useListReturn.js). On attend d'abord que la note soit écrite en base, pour que la liste la montre tout de suite.
  const finishHomeCheck = async (info) => {
    const rateFlow = homeCheckFlow === "rate";
    setHomeCheckFlow(null);
    if (!info) return;
    setCheckToast({ name: info.name || null, detail: info.detail || null, key: Date.now() });
    if (rateFlow) {
      try {
        await lastRatingWriteRef.current;
      } catch {
        /* la liste montrera ce que la base a */
      }
      setScreen(screenBeforeDrinkDetail);
      return;
    }
    setScreen(info.published ? "bibaPulse" : "home");
  };

  const handleLogout = async () => {
    await signOut();
    setSession(null);
    setProfile({ name: "", avatarUrl: null, myBibroCode: null });
    setProfileLoaded(false);
    setTastedDrinkIds([]);
    // Les favoris du compte sont en base : on ne laisse pas leur copie locale à la personne qui se connectera ensuite depuis ce navigateur
    // (sans quoi la reprise unique de ses étoiles les enregistrerait dans son compte).
    if (favoritesSynced) {
      setFavoriteVenueIds([]);
      setFavoriteBibaxIds([]);
      setFavoriteDrinkIds([]);
      setFavoritesSynced(false);
    }
    // Idem pour la liste « À goûter » du compte.
    if (wishlistSynced) {
      setWishlistDrinkIds([]);
      setWishlistSynced(false);
    }
  };

  const handleAccountDeleted = async () => {
    // Le compte n'existe plus côté serveur — on nettoie simplement l'état local et on retourne
    // à l'écran de connexion, comme une déconnexion classique.
    setSession(null);
    setProfile({ name: "", avatarUrl: null, myBibroCode: null });
    setProfileLoaded(false);
  };

  // Le statut admin vient désormais exclusivement du rôle vérifié côté serveur (chargé avec le
  // profil) — cette fonction ne peut plus l'accorder elle-même, une passphrase locale ne
  // suffit plus à contourner la vérification faite par la base de données.
  const unlockAdmin = () => false;

  // "Ajouter un Bibax" envoie désormais une vraie demande mutuelle (façon Facebook) — l'ajout
  // local ne se fait que si la relation est immédiatement mutuelle (l'autre avait déjà envoyé
  // sa propre demande, ou vous êtes déjà Bibax) ; sinon, ça reste "en attente" jusqu'à ce que
  // l'autre confirme, et se synchronise automatiquement une fois accepté (voir plus bas).
  const addBibro = async (code, name, alias, socials) => {
    const result = await sendBibaxRequest(code);
    if (result.error) {
      notify(result.error);
      return { error: result.error };
    }
    if (result.status === "accepted" || result.status === "already_bibax") {
      const newBibro = { code, name, alias: alias || "", ...socials, addedAt: Date.now() };
      setBibros((prev) => (prev.some((b) => b.code === code) ? prev : [...prev, newBibro]));
    }
    trackEvent("bibax_added", "addBibro", profile.myBibroCode);
    return result;
  };
  // Retirer un Bibax doit aussi supprimer la vraie relation mutuelle côté serveur — sinon, la
  // synchronisation périodique des demandes acceptées le ferait automatiquement réapparaître.
  const removeBibro = (code) => {
    setBibros((prev) => prev.filter((b) => b.code !== code));
    removeBibaxByCode(code);
  };
  const setBibroAlias = (code, alias) => setBibros((prev) => prev.map((b) => (b.code === code ? { ...b, alias } : b)));
  // Cœur de la fiche d'un Bibax confirmé : même principe que le cœur d'un lieu (affichage immédiat, puis la réponse de la base). Le drapeau `isFavorite`
  // des Bibax (tri de « Mes Bibax » et des sélecteurs) est recalculé depuis la liste du compte, voir l'effet juste après.
  const setBibaxFavorite = (userId, favorite) =>
    setFavoriteBibaxIds((prev) => (favorite ? (prev.includes(userId) ? prev : [...prev, userId]) : prev.filter((id) => id !== userId)));
  // Cœur de la fiche d'un produit : même principe (affichage immédiat, puis la réponse de la base).
  const setDrinkFavorite = (drinkId, favorite) =>
    setFavoriteDrinkIds((prev) => (favorite ? (prev.includes(drinkId) ? prev : [...prev, drinkId]) : prev.filter((id) => id !== drinkId)));
  const toggleDrinkFavorite = async (drinkId) => {
    const id = String(drinkId);
    const wasFavorite = favoriteDrinkIds.includes(id);
    setDrinkFavorite(id, !wasFavorite);
    const result = await toggleFavoriteDrink(id);
    if (result?.error) {
      setDrinkFavorite(id, wasFavorite);
      notify(result.error);
      return;
    }
    setDrinkFavorite(id, !!result.favorite);
  };
  const toggleBibroFavorite = async (code) => {
    const bibro = bibros.find((b) => b.code === code);
    if (!bibro?.userId) return;
    const wasFavorite = favoriteBibaxIds.includes(bibro.userId);
    setBibaxFavorite(bibro.userId, !wasFavorite);
    const result = await toggleFavoriteBibax(bibro.userId);
    if (result?.error) {
      setBibaxFavorite(bibro.userId, wasFavorite);
      notify(result.error);
      return;
    }
    setBibaxFavorite(bibro.userId, !!result.favorite);
  };
  useEffect(() => {
    if (!favoritesSynced) return;
    setBibros((prev) => {
      let changed = false;
      const next = prev.map((b) => {
        if (!b.userId) return b;
        const favorite = favoriteBibaxIds.includes(b.userId);
        if (!!b.isFavorite === favorite) return b;
        changed = true;
        return { ...b, isFavorite: favorite };
      });
      return changed ? next : prev;
    });
  }, [favoriteBibaxIds, favoritesSynced, bibros]);

  // Synchrone en apparence (comme dans le prototype Claude) : vérifie d'abord si une brasserie
  // très proche existe déjà en mémoire et renvoie son nom canonique immédiatement — sinon, l'ajoute
  // optimistiquement en local tout de suite (pour un retour visuel instantané) et la persiste dans
  // Supabase en arrière-plan.
  const reopenEvent = (id) => {
    updateEvent(id, (e) => ({ ...e, closed: false, closedAt: null }));
  };

  // Supprimer un événement annule aussi exactement ce qu'il avait contribué aux statistiques
  // de son établissement — la visite, les verres/argent de chaque tournée, les verres/calories
  // personnels — pour que les totaux du lieu restent justes plutôt que de garder une trace
  // fantôme d'un événement qui n'existe plus.
  const deleteEvent = (id) => {
    deleteRoundOrdersByEvent(id);
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  if (!authChecked || !splashDone) {
    return <LoadingScreen />;
  }

  if (recovery) {
    const leaveRecovery = () => {
      setRecovery(false);
      window.history.replaceState(null, "", "/");
    };
    return (
      <ResetPasswordScreen
        hasSession={!!session}
        onDone={() => {
          leaveRecovery();
          setScreen("home");
          notify("Mot de passe mis à jour.", "info");
        }}
        onBackToSignIn={leaveRecovery}
      />
    );
  }

  if (!session) {
    const authScreen = <AuthScreen onAuthenticated={setSession} signupsEnabled={featureFlags.signups_enabled !== false} />;
    // Un visiteur arrivé par un lien @nom voit d'abord la carte publique de la fiche (si elle en a une), puis l'écran de connexion.
    return pendingLink ? <PublicLinkGate name={pendingLink} authScreen={authScreen} /> : authScreen;
  }

  if (loading || !profileLoaded) {
    return <LoadingScreen />;
  }

  const stillBlocked = profile.active === false && (!profile.blockedUntil || new Date(profile.blockedUntil) > new Date());

  if (stillBlocked) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "32px 24px",
          background: "#08131F",
          color: "#F2F2E8",
          textAlign: "center",
        }}
      >
        <BibamusLogoFull height={38} />
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "28px", margin: "32px 0 12px" }}>Compte bloqué</h1>
        <p style={{ fontSize: "14px", color: "#8792A6", marginBottom: "20px", maxWidth: "320px", lineHeight: 1.6 }}>
          {profile.blockedUntil ? (
            <>
              Ton compte a été suspendu par Bibamus jusqu'au{" "}
              <strong style={{ color: "#F2F2E8" }}>{new Date(profile.blockedUntil).toLocaleDateString("fr-BE", { day: "2-digit", month: "2-digit", year: "numeric" })}</strong>.
              <br />
              Il redeviendra actif automatiquement à cette date.
            </>
          ) : (
            "Ton accès à Bibamus a été suspendu définitivement par un administrateur."
          )}
          {profile.blockedReason && (
            <>
              <br />
              <br />
              Raison :
              <br />
              {profile.blockedReason}
            </>
          )}
        </p>
        <button
          onClick={handleLogout}
          style={{ background: "#FF3B4E", border: "none", borderRadius: "10px", padding: "13px 24px", fontWeight: 700, color: "#fff", cursor: "pointer" }}
        >
          Se déconnecter
        </button>
      </div>
    );
  }

  if (featureFlags.maintenance_mode === true) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "32px 24px",
          background: "#08131F",
          color: "#F2F2E8",
          textAlign: "center",
        }}
      >
        <BibamusLogoFull height={38} />
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "28px", margin: "32px 0 12px" }}>Maintenance en cours</h1>
        <p style={{ fontSize: "14px", color: "#8792A6", maxWidth: "320px", lineHeight: 1.6 }}>
          Bibamus est momentanément indisponible pour une opération de maintenance. Merci de repasser dans quelques instants.
        </p>
      </div>
    );
  }

  const tourOpen = screen === "home" && tourClosedFor !== session.user.id && shouldShowHomeTour(session.user.id, profile.registeredAt, profile.homeTourSeenAt);
  const bibagoTourOpen =
    screen === "sessionHub" &&
    (bibagoTourManual || (bibagoTourClosedFor !== session.user.id && shouldShowBibaGoTour(session.user.id, profile.registeredAt, profile.bibagoTourSeenAt)));

  return (
    <CareZeroContext.Provider value={careZero}>
    <NavigationContext.Provider value={() => setScreen("home")}>
      <ProfileNavContext.Provider
        value={{
          avatarUrl: profile.avatarUrl,
          myBibroCode: profile.myBibroCode,
          goToProfile: () => setScreen("profile"),
          goToSpotifyConnect: (returnScreen = "connectSpotify", returnEventId = null) => {
            setSpotifyReturnContext({ screen: returnScreen, eventId: returnEventId });
            setScreen("connectSpotify");
          },
        }}
      >
        {tourOpen && (
          <HomeTour
            firstName={profile.name}
            onDone={() => {
              markHomeTourSeen(session.user.id);
              setTourClosedFor(session.user.id);
            }}
          />
        )}
        {bibagoTourOpen && (
          <BibaGoTour
            onDone={() => {
              // Seule la première fois est enregistrée en base : un rejeu avec « ? » ne réécrit rien.
              if (!profile.bibagoTourSeenAt && bibagoTourClosedFor !== session.user.id) markBibaGoTourSeen(session.user.id);
              setBibagoTourClosedFor(session.user.id);
              setBibagoTourManual(false);
            }}
          />
        )}
        <div
          style={{
            fontFamily: "'Work Sans', sans-serif",
            background: "#08131F",
            color: "#F2F2E8",
            minHeight: "100vh",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "480px",
              height: "100dvh",
              display: "flex",
              flexDirection: "column",
              paddingTop: "env(safe-area-inset-top, 0px)",
              overflow: "hidden", // la barre du bas repliée glisse sous l'écran sans agrandir la page
            }}
          >
            <div ref={attachMainScroll} style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column" }}>
            {screen === "home" && (
              <HomeScreen
                profile={profile}
                events={events}
                updateEvent={updateEvent}
                myUserId={session.user.id}
                pulseStoriesRefreshKey={pulseStoriesRefreshKey}
                onAddStory={(contextType, contextId) => {
                  setStoryCreateContext({ contextType, contextId, returnScreen: "home" });
                  setScreen("storyCreate");
                }}
                onOpenStoryAuthor={setViewedStoryAuthor}
                goToBibaxSuggestions={() => {
                  setBibrosEntry({ tab: "suggestions", back: "home" });
                  setScreen("bibrosList");
                }}
                onOpenBibaxProfile={(code) => openBibaxProfile(code)}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("home");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("home");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenClub={(clubId) => {
                  setViewedClubId(clubId);
                  setClubDetailBack("home");
                  setScreen("clubDetail");
                }}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
                openEvent={(id) => {
                  setActiveEventId(id);
                  setScreen("eventDashboard");
                }}
                goToProfile={() => setScreen("profile")}
                goToGames={() => {
                  setBibaPlayLinkedSalonCode(null);
                  setScreen("games");
                }}
                goToBibaMeet={() => setScreen("bibaMeet")}
                goToBibaClubs={() => setScreen("bibaClubsList")}
                goToBibaCal={() => setScreen("bibaCal")}
                goToBibaFlash={() => setScreen("bibaFlash")}
                goToBibaCare={() => setScreen("bibaCare")}
                goToBibaRound={() => setScreen("bibaRound")}
                flashSeenAt={profile.flashSeenAt}
                flashCategories={profile.flashCategories}
                bibaPulseVisible={featureFlags.nav_bibapulse_visible !== false}
                storiesEnabled={featureFlags.stories_enabled !== false}
                goToBibaPulse={() => setScreen("bibaPulse")}
                onOpenPulseEntry={(entryId) => {
                  setPulseReturns([]);
                  setFocusPulseEntry({ id: entryId, openComments: false });
                  setScreen("bibaPulse");
                }}
                goToSettings={() => setScreen("settings")}
                goToSearch={() => setScreen("atlasSearch")}
                goToDrinkCheck={() => {
                  setHomeCheckFlow("drink");
                  setScreenBeforeDrinksDirectory("home");
                  setScreen("drinksDirectory");
                }}
                goToBibaSolo={() => {
                  setScreenBeforeBibaSolo("home");
                  setScreen("bibaSolo");
                }}
                goToPlaceCheck={() => {
                  setHomeCheckFlow("venue");
                  setScreenBeforeVenueDirectory("home");
                  setScreen("venueDirectory");
                }}
                bibros={bibros}
                bibroStatuses={bibroStatuses}
                onQuickJoinSalon={(code) => console.log("TODO: rejoindre salon", code)}
                myName={profile.name}
                myBibroCode={profile.myBibroCode}
                avatarUrl={profile.avatarUrl}
                lastName={profile.lastName}
              />
            )}
            {screen === "sessionHub" && (
              <SessionHubScreen
                onBack={() => setScreen("home")}
                goToNewSalon={() => {
                  setRoomForEvent(null);
                  setScreen("newSalonEvent");
                }}
                goToJoinSalon={() => setScreen("joinSalon")}
                goToBibArena={() => {}}
                goToBibaSolo={() => {
                  setScreenBeforeBibaSolo("sessionHub");
                  setScreen("bibaSolo");
                }}
                onShowTour={() => setBibagoTourManual(true)}
              />
            )}
            {screen === "repertoireHub" && (
              <RepertoireHubScreen
                onBack={() => setScreen("home")}
                goToDiscover={() => {
                  setScreenBeforeVenueDirectory("repertoireHub");
                  setScreen("venueDirectory");
                }}
                goToDrinks={() => {
                  setScreenBeforeDrinksDirectory("repertoireHub");
                  setScreen("drinksDirectory");
                }}
                goToManageBreweries={() => {
                  setScreenBeforeBreweryDirectory("repertoireHub");
                  setScreen("breweryDirectory");
                }}
                goToManageBrands={() => {
                  setScreenBeforeBrandDirectory("repertoireHub");
                  setScreen("brandDirectory");
                }}
                goToSearch={() => {
                  setScreenBeforeSearch("repertoireHub");
                  setScreen("search");
                }}
                goToScanLinked={() => {
                  setScanMode("linked");
                  setShowBarcodeScanner(true);
                }}
              />
            )}
            {screen === "bibaxDirectory" && (
              <BibaxDirectoryScreen mainScrollRef={mainScrollRef} bibros={bibros} onOpenBibaxProfile={(code) => openBibaxProfile(code, "bibaxDirectory")} onBack={() => setScreen("atlasSearch")} />
            )}
            {screen === "newSalonEvent" && (
              <NewEventScreen
                key={roomForEvent ? roomForEvent.eventId : "new"}
                mode={screen === "newSalonEvent" ? "salon" : "solo"}
                onCreate={(name, currency, date, jeton, venueId, mode, participants, clubId, invited, publish) => createEvent(name, currency, date, jeton, venueId, mode, participants, clubId, invited, publish, roomForEvent ? roomForEvent.eventId : null)}
                prefill={roomForEvent ? roomForEvent.prefill : null}
                onCancel={() => {
                  // Créé depuis la fiche d'un événement privé : on y revient ; sinon, comme d'habitude, au hub des sessions.
                  if (roomForEvent) {
                    setCalOpenEventId(roomForEvent.eventId);
                    setRoomForEvent(null);
                    setScreen("bibaCal");
                  } else {
                    setScreen("sessionHub");
                  }
                }}
                venues={myFavoriteVenues}
                onResolvePublicVenue={(publicVenueOrDraft) => publicVenueOrDraft}
                bibros={bibros}
                myUserId={session.user.id}
              />
            )}
            {screen === "joinSalon" && (
              <JoinSalonScreen
                onJoin={joinSalon}
                onCancel={() => setScreen("sessionHub")}
                myName={profile.name}
              />
            )}
            {screen === "venueDirectory" && (
              <VenueDirectoryScreen
                mainScrollRef={mainScrollRef}
                myBibroCode={profile.myBibroCode}
                addIntent={false}
                onBack={() => setScreen(screenBeforeVenueDirectory)}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("venueDirectory");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                goToSubmit={(name) => {
                  setSubmitInitialName(typeof name === "string" ? name : "");
                  setScreen("submitVenue");
                }}
                goToMap={() => {
                  setBibaMapView(null);
                  setBibaMapStart("venue");
                  setScreenBeforeBibaMap("venueDirectory");
                  setScreen("bibaMap");
                }}
                activeCountry={activeCountry}
                setActiveCountry={setActiveCountry}
                activeCity={activeCity}
                setActiveCity={setActiveCity}
              />
            )}
            {screen === "bibaMap" && (
              <BibaMapScreen
                initialView={bibaMapView}
                startKind={bibaMapStart}
                onBack={() => {
                  setBibaMapView(null);
                  setScreen(screenBeforeBibaMap);
                }}
                onOpenItem={(kind, id, view) => {
                  setBibaMapView(view);
                  if (kind === "venue") {
                    setScreenBeforeVenueDetail("bibaMap");
                    setViewedVenueId(id);
                    setScreen("venueDetail");
                  } else if (kind === "shop") {
                    setScreenBeforeShopDetail("bibaMap");
                    setViewedShopId(id);
                    setScreen("shopDetail");
                  } else {
                    setScreenBeforeBreweryDetail("bibaMap");
                    setViewedBreweryId(id);
                    setScreen("breweryDetail");
                  }
                }}
              />
            )}
            {screen === "eventDashboard" && activeEventId && (
              <SalonTabsScreen
                event={events.find((e) => e.id === activeEventId)}
                venue={venuesById[events.find((e) => e.id === activeEventId)?.venueId] || null}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
                onNewRound={startNewRound}
                onServeHomeDrink={serveHomeDrink}
                onRemoveHomeDrink={removeHomeDrink}
                onManageMenu={() => setScreen("menuSetup")}
                onBack={() => setScreen("home")}
                updateEvent={updateEvent}
                myName={profile.name}
                profile={profile}
                myUserId={session.user.id}
                myBibroCode={profile.myBibroCode}
                bibros={bibros}
                onCloseEvent={() => {
                  updateEvent(activeEventId, (e) => ({ ...e, closed: true, closedAt: Date.now() }));
                  setScreen("home");
                }}
                onOpenSettings={() => setScreen("eventSettings")}
                onOpenVenue={(id) => {
                  setViewedVenueId(id);
                  setScreenBeforeVenueDetail("eventDashboard");
                  setScreen("venueDetail");
                }}
                onOpenWaterAlertSettings={() => setScreen("waterAlertSettings")}
                onDeleteRound={(roundId) => deleteRound(activeEventId, roundId)}
                onEditRound={(roundId, updates) => editRound(activeEventId, roundId, updates)}
                onPayTabAmount={(amount) => payTabAmount(activeEventId, amount, profile.name)}
                onRecordPersonalDrink={recordPersonalDrink}
                onRemovePersonalDrink={removePersonalDrinkRecord}
                onActivateBibaBob={(code, name, tolerance, pin, strict) => activateBibaBob(activeEventId, code, name, tolerance, pin, strict)}
                onDeactivateBibaBob={(code) => deactivateBibaBob(activeEventId, code)}
                onGoToBibaMusic={() => setScreen("bibaMusic")}
                onGoToBibaPlay={() => {
                  setBibaPlayLinkedSalonCode(currentEvent?.salonCode || null);
                  setScreen("games");
                }}
                onGoToDrinkCheck={() => setScreen("drinkCheck")}
                onLeaveSalon={(noticeType) => leaveSalonFn(activeEventId, currentEvent?.salonCode, noticeType)}
                onAddStory={
                  featureFlags.stories_enabled !== false
                    ? (contextType, contextId) => {
                        setStoryCreateContext({ contextType, contextId, returnScreen: "eventDashboard" });
                        setScreen("storyCreate");
                      }
                    : undefined
                }
                onOpenStoryAuthor={setViewedStoryAuthor}
              />
            )}
            {screen === "drinkCheck" && currentEvent && (
              <DrinkCheckScreen
                drinkIds={directoryDrinkIdsConsumedBy(currentEvent, profile.myBibroCode)}
                presetVenue={(() => {
                  const venue = venuesById[currentEvent?.venueId] || null;
                  if (venue) return { id: currentEvent.venueId, name: venue.name };
                  if (currentEvent.isHome) return { id: "@home", name: "@Home" };
                  if (currentEvent.venueId === "@event") return { id: "@event", name: "@Event" };
                  return null;
                })()}
                myBibroCode={profile.myBibroCode}
                onBack={() => setScreen("eventDashboard")}
                onRateDrink={rateDrinkStandalone}
                onUnrateDrink={unrateDrinkStandalone}
                onCheckDrink={publishDrinkCheckFromList}
                onCheckConfirmed={confirmRoomDrinkCheck}
              />
            )}
            {screen === "bibaMusic" && currentEvent && (
              <BibaMusicScreen
                event={currentEvent}
                updateEvent={updateEvent}
                myBibroCode={profile.myBibroCode}
                myName={profile.name}
                myUserId={session.user.id}
                onBack={() => setScreen("eventDashboard")}
              />
            )}
            {screen === "roundCompose" && currentEvent && (
              <RoundComposeScreen
                event={currentEvent}
                mainScrollRef={mainScrollRef}
                draftFriends={draftFriends}
                setDraftFriends={setDraftFriends}
                draftOrders={draftOrders}
                setDraftOrders={setDraftOrders}
                activeFriendId={activeFriendId}
                setActiveFriendId={setActiveFriendId}
                bibros={bibros}
                myBibroCode={profile.myBibroCode}
                onBack={() => setScreen("eventDashboard")}
                onSeeTicket={() => setScreen("roundTicket")}
                onUseBibaBobJoker={(code) => useBibaBobJoker(activeEventId, code)}
                onAddBibAtlasProduct={(source, volumePrice) => addBibAtlasProduct(currentEvent?.venueId, source, volumePrice)}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
              />
            )}
            {screen === "roundTicket" && currentEvent && (
              <RoundTicketScreen
                event={currentEvent}
                venue={venuesById[currentEvent.venueId] || null}
                draftFriends={draftFriends}
                draftOrders={draftOrders}
                onEdit={() => setScreen("roundCompose")}
                onFinish={finishRound}
              />
            )}
            {screen === "menuSetup" && currentEvent && (
              <MenuSetupScreen
                event={currentEvent}
                venue={venuesById[currentEvent.venueId] || null}
                updateEvent={updateEvent}
                onBack={() => setScreen("eventDashboard")}
                breweriesDirectory={breweriesDirectory}
                onCleanupDuplicates={() => cleanupDuplicates(currentEvent.venueId)}
              />
            )}
            {screen === "drinksDirectory" && (
              <DrinksDirectoryScreen
                mainScrollRef={mainScrollRef}
                myBibroCode={profile.myBibroCode}
                onBack={leaveDrinksDirectory}
                openedFromDrink={drinksDirectoryOpenedFromDrink}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("drinksDirectory");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                goToSubmit={(name) => {
                  setSubmitInitialName(typeof name === "string" ? name : "");
                  setScreen("submitDrink");
                }}
                goToScanBarcode={() => setShowBarcodeScanner(true)}
                query={drinksDirQuery}
                setQuery={setDrinksDirQuery}
                activeCategory={drinksDirCategory}
                setActiveCategory={setDrinksDirCategory}
                activeTagFilter={drinksDirTagFilter}
                setActiveTagFilter={setDrinksDirTagFilter}
                activeLetter={drinksDirLetter}
                setActiveLetter={setDrinksDirLetter}
              />
            )}
            {screen === "submitVenue" && (
              <SubmitVenueWizardScreen
                initialName={submitInitialName}
                onOpenExisting={(id) => {
                  setScreenBeforeVenueDetail("venueDirectory");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onDone={(createdId) => {
                  emitEvent(EVENT_TYPES.PRODUCT_ADDED, { actorBibroCode: profile.myBibroCode, entityType: "venue", entityId: createdId });
                  trackEvent("venue_added", "venue", profile.myBibroCode);
                  setScreen("venueDirectory");
                }}
                onCancel={() => setScreen("venueDirectory")}
              />
            )}
            {screen === "submitDrink" && (
              <SubmitDrinkWizardScreen
                initialName={submitInitialName}
                onOpenExisting={(id) => {
                  setScreenBeforeDrinkDetail("drinksDirectory");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
                onDone={(createdId) => {
                  emitEvent(EVENT_TYPES.PRODUCT_ADDED, { actorBibroCode: profile.myBibroCode, entityType: "drink", entityId: createdId });
                  trackEvent("drink_added", "drink", profile.myBibroCode);
                  setScreen("drinksDirectory");
                }}
                onCancel={() => setScreen("drinksDirectory")}
              />
            )}
            {screen === "venueDetail" && !viewedVenue && (
              <div style={{ padding: "28px 20px", textAlign: "center", color: COLORS.inkSoft }}>Chargement...</div>
            )}
            {screen === "venueDetail" && viewedVenue && (
              <VenueDetailScreen
                claimsEnabled={featureFlags.claims_enabled !== false}
                venue={(() => {
                  const v = viewedVenue;
                  return v ? { ...v, isFavorite: favoriteVenueIds.includes(v.id) } : v;
                })()}
                myBibroCode={profile.myBibroCode}
                myUserId={session.user.id}
                onToggleLike={() => toggleVenueLike(viewedVenueId)}
                onCheckIn={(opts) => checkInVenue(viewedVenueId, opts)}
                autoOpenCheck={homeCheckFlow === "venue"}
                onCheckFlowFinished={finishHomeCheck}
                onCheckConfirmed={({ name, detail }) => setCheckToast({ name: name || null, detail: detail || null, key: Date.now() })}
                onBack={() => {
                  if (storyResumeState) {
                    setViewedStoryAuthor(storyResumeState.stories);
                    setStoryResumeState(null);
                    setScreen("home");
                  } else {
                    setScreen(screenBeforeVenueDetail);
                  }
                }}
                onDelete={() => {
                  deletePublicVenue(viewedVenueId);
                  setVenuesById((prev) => {
                    const next = { ...prev };
                    delete next[viewedVenueId];
                    return next;
                  });
                  setScreen("venueDirectory");
                }}
                onManageMenu={() => setScreen("venueMenuCategories")}
                onToggleFavorite={() => toggleVenueFavorite(viewedVenueId)}
                onCleanupDuplicates={() => cleanupDuplicates(viewedVenueId)}
                onOpenBrewery={(id) => {
                  setViewedBreweryId(id);
                  setScreenBeforeBreweryDetail("venueDetail");
                  setScreen("breweryDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("venueDetail");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                pulseReturnEntryId={pulseReturnFor("venueDetail", viewedVenueId)}
                onRememberPulseEntry={rememberPulseEntry("venueDetail", viewedVenueId)}
                returnTab={venueTabReturn && venueTabReturn.venueId === viewedVenueId ? venueTabReturn.tab : null}
                onRememberTab={(tab) => setVenueTabReturn(tab ? { venueId: viewedVenueId, tab } : null)}
              />
            )}
            {screen === "venueMenuCategories" && viewedVenue && (
              <VenueMenuCategoriesScreen
                venue={viewedVenue}
                onBack={() => setScreen("venueDetail")}
                onOpenCategory={(cat) => {
                  setViewedMenuCategory(cat);
                  setScreen("venueCategoryDrinks");
                }}
              />
            )}
            {screen === "venueCategoryDrinks" && viewedVenue && (
              <VenueCategoryDrinksScreen
                mainScrollRef={mainScrollRef}
                venue={viewedVenue}
                category={viewedMenuCategory}
                onBack={() => setScreen("venueMenuCategories")}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("venueCategoryDrinks");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
              />
            )}
            {screen === "drinkDetail" && !viewedDrink && (
              <div style={{ padding: "28px 20px", textAlign: "center", color: COLORS.inkSoft }}>Chargement...</div>
            )}
            {screen === "drinkDetail" && viewedDrink && (
              <DrinkDetailScreen
                claimsEnabled={featureFlags.claims_enabled !== false}
                drink={viewedDrink}
                myBibroCode={profile.myBibroCode}
                myUserId={session.user.id}
                isTasted={tastedDrinkIds.includes(viewedDrinkId)}
                onToggleTasted={() => toggleTastedDrink(viewedDrinkId)}
                isOnWishlist={wishlistDrinkIds.includes(viewedDrinkId)}
                onToggleWishlist={() => toggleWishlistDrink(viewedDrinkId)}
                isFavorite={favoriteDrinkIds.includes(String(viewedDrinkId))}
                onToggleFavorite={() => toggleDrinkFavorite(viewedDrinkId)}
                onRate={(value, opts) => rateDrink(viewedDrinkId, value, opts)}
                onUnrate={() => unrateDrink(viewedDrinkId)}
                onToggleMode={(mode) => toggleTastedServingMode(viewedDrinkId, mode)}
                onCheckDrink={(drinkId, venueId, opts) => checkInDrink(drinkId, venueId, opts)}
                onCheckConfirmed={confirmDrinkCheck}
                autoOpenCheck={homeCheckFlow === "drink" || homeCheckFlow === "rate"}
                onCheckFlowFinished={finishHomeCheck}
                onBack={() => {
                  if (storyResumeState) {
                    setViewedStoryAuthor(storyResumeState.stories);
                    setStoryResumeState(null);
                    setScreen("home");
                  } else {
                    setScreen(screenBeforeDrinkDetail);
                  }
                }}
                onOpenTagFilter={openTagFilter}
                onUploadPhoto={(file) => uploadPhotoForDrink(viewedDrinkId, file)}
                onDeletePhoto={() => deletePhotoForDrink(viewedDrinkId)}
                onOpenBrand={(id) => {
                  setViewedBrandId(id);
                  setScreenBeforeBrandDetail("drinkDetail");
                  setScreen("brandDetail");
                }}
                onOpenBrewery={(id) => {
                  setViewedBreweryId(id);
                  setScreenBeforeBreweryDetail("drinkDetail");
                  setScreen("breweryDetail");
                }}
                onOpenVenue={(id, returnMemo) => {
                  drinkReturn.remember(viewedDrinkId, returnMemo);
                  setViewedVenueId(id);
                  setScreenBeforeVenueDetail("drinkDetail");
                  setScreen("venueDetail");
                }}
                onOpenBibax={(code, returnMemo) => {
                  drinkReturn.remember(viewedDrinkId, returnMemo);
                  openBibaxProfile(code, "drinkDetail");
                }}
                onOpenBibaxList={(rows, returnMemo) => {
                  drinkReturn.remember(viewedDrinkId, returnMemo);
                  setDrinkBibaxList({ drinkId: viewedDrinkId, rows });
                  setScreen("drinkBibaxChecks");
                }}
                returnMemo={drinkReturn.memoFor(viewedDrinkId)}
                onReturnMemoConsumed={drinkReturn.forget}
                pulseReturnEntryId={pulseReturnFor("drinkDetail", viewedDrinkId)}
                onRememberPulseEntry={rememberPulseEntry("drinkDetail", viewedDrinkId)}
              />
            )}
            {screen === "drinkBibaxChecks" && drinkBibaxList && viewedDrink && drinkBibaxList.drinkId === viewedDrink.id && (
              <DrinkBibaxChecksScreen
                mainScrollRef={mainScrollRef}
                drinkName={viewedDrink.name}
                rows={drinkBibaxList.rows}
                onBack={() => setScreen("drinkDetail")}
                onOpenBibax={(code) => openBibaxProfile(code, "drinkBibaxChecks")}
              />
            )}
            {screen === "profile" && (
              <ProfileHubScreen
                myName={profile.name}
                profile={profile}
                bibros={bibros}
                events={events}
                myUserId={session.user.id}
                myBibroCode={profile.myBibroCode}
                initialTab={profileReturnTab || "infos"}
                onTabConsumed={() => setProfileReturnTab(null)}
                onBack={() => setScreen(pulseTop && pulseTop.profile ? pulseTop.screen : "home")}
                goToBibros={() => setScreen("bibrosList")}
                goToProducts={() => setScreen("myProducts")}
                goToDrinkChecks={() => setScreen("myDrinkChecks")}
                goToVenues={() => setScreen("myPlaceChecks")}
                goToFavorites={() => setScreen("myFavorites")}
                goToHistory={() => {
                  clearMyHistoryMemory(); // une entrée depuis Mon Profil repart toujours de zéro (le retour d'une fiche, lui, reprend la mémoire)
                  setScreen("eventHistory");
                }}
                goToPhotos={() => setScreen("myPhotos")}
                goToSettings={() => setScreen("settings")}
                onOpenMyStory={setViewedStoryAuthor}
                onOpenWrapped={() => {
                  setProfileReturnTab("biba360");
                  setScreen("myStatsWrapped");
                }}
                onOpenStatsVenue={(id) => {
                  setProfileReturnTab("biba360");
                  setScreenBeforeVenueDetail("profile");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenStatsDrink={(id) => {
                  setProfileReturnTab("biba360");
                  setScreenBeforeDrinkDetail("profile");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenStatsBibro={(code) => {
                  setViewedBibroId(code);
                  setScreenBeforeBibroDetail("bibrosList");
                  setScreen("bibroDetail");
                }}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("profile");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("profile");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setScreenBeforeBrandDetail("profile");
                  setViewedBrandId(id);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setScreenBeforeBreweryDetail("profile");
                  setViewedBreweryId(id);
                  setScreen("breweryDetail");
                }}
                pulseReturnEntryId={pulseReturnFor("profile")}
                onRememberPulseEntry={rememberPulseEntry("profile")}
              />
            )}
            {screen === "bibaClubsList" && (
              <BibaClubsListScreen
                mainScrollRef={mainScrollRef}
                myUserId={session.user.id}
                onBack={() => setScreen("home")}
                onOpenClub={(clubId) => {
                  setViewedClubId(clubId);
                  setClubDetailBack("bibaClubsList");
                  setScreen("clubDetail");
                }}
                onCreateClub={() => setScreen("createClub")}
              />
            )}
            {screen === "bibaCal" && (
              <BibaCalScreen
                mainScrollRef={mainScrollRef}
                onMapViewChange={setBibaCalMapOpen}
                onBack={() => setScreen("home")}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("bibaCal");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenBibaxProfile={(code) => openBibaxProfile(code, "bibaCal")}
                openEventId={calOpenEventId}
                onOpenEventHandled={() => setCalOpenEventId(null)}
                myRoomCodes={events.filter((e) => e.salonCode).map((e) => e.salonCode)}
                onCreateRoom={startRoomForPrivateEvent}
                // Ouvrir ou rejoindre : comme avec le code ; sans carte « Arrivée dans un BibaRoom » (elle montrerait le titre d'un événement privé aux relations de la personne).
                onOpenRoom={(code) => joinSalon(code, { publishToPulse: false })}
                defaultView={profile.bibacalDefaultView}
                defaultRadiusKm={profile.bibacalDefaultRadiusKm}
                rememberRadius={profile.bibacalRadiusFollow}
                rememberView={profile.bibacalViewFollow}
                onRememberRadius={async (km) => {
                  // « Reprendre le dernier rayon sélectionné » allumé : le choix fait dans BibaCal devient le rayon par défaut du compte.
                  const result = await setBibaCalDefaultRadius(km);
                  if (!result.error) setProfile((p) => ({ ...p, bibacalDefaultRadiusKm: km }));
                }}
                onRememberView={async (view) => {
                  const result = await setBibaCalDefaultView(view);
                  if (!result.error) setProfile((p) => ({ ...p, bibacalDefaultView: view }));
                }}
              />
            )}
            {screen === "bibaRound" && <BibaRoundScreen bibros={bibros} onTicketOpenChange={setBibaRoundTicketOpen} onBack={() => setScreen("home")} />}
            {CARE_VIEWS[screen] && <BibaCareScreen view={CARE_VIEWS[screen]} onNavigate={(view) => setScreen(CARE_SCREENS[view])} onBack={() => setScreen("home")} />}
            {screen === "bibaFlash" && (
              <BibaFlashScreen
                seenAt={profile.flashSeenAt}
                categories={profile.flashCategories}
                onSeen={(iso) => setProfile((p) => ({ ...p, flashSeenAt: iso }))}
                onBack={() => setScreen("home")}
                onOpenEntity={(category, id) => {
                  // La fiche liée à l'anecdote : produit, marque ou producteur ; le retour ramène sur BibaFlash.
                  if (category === "product") {
                    setScreenBeforeDrinkDetail("bibaFlash");
                    setViewedDrinkId(id);
                    setScreen("drinkDetail");
                  } else if (category === "brand") {
                    setScreenBeforeBrandDetail("bibaFlash");
                    setViewedBrandId(id);
                    setScreen("brandDetail");
                  } else {
                    setScreenBeforeBreweryDetail("bibaFlash");
                    setViewedBreweryId(id);
                    setScreen("breweryDetail");
                  }
                }}
              />
            )}
            {screen === "createClub" && (
              <CreateClubScreen
                myUserId={session.user.id}
                onBack={() => setScreen("bibaClubsList")}
                onCreated={(clubId) => {
                  setViewedClubId(clubId);
                  setClubDetailBack("bibaClubsList");
                  setScreen("clubDetail");
                }}
              />
            )}
            {screen === "clubDetail" && viewedClubId && (
              <ClubDetailScreen clubId={viewedClubId} myUserId={session.user.id} myName={profile.name} onBack={() => setScreen(clubDetailBack)} />
            )}
            {screen === "myPhotos" && <MyPhotosScreen onBack={() => setScreen("profile")} />}
            {screen === "myStatsWrapped" && (
              <WrappedScreen
                onBack={() => setScreen("profile")}
                bibros={bibros}
                events={events}
                openVenue={(id) => {
                  setScreenBeforeVenueDetail("myStatsWrapped");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                openDrink={(id) => {
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                openBibro={(code) => {
                  setViewedBibroId(code);
                  setScreenBeforeBibroDetail("bibrosList");
                  setScreen("bibroDetail");
                }}
              />
            )}
            {screen === "settings" && (
              <SettingsScreen
                myName={profile.name}
                profile={profile}
                myUserId={session.user.id}
                onOpenMyStory={setViewedStoryAuthor}
                onBack={() => setScreen("profile")}
                goToDeleteAccount={() => setScreen("deleteAccount")}
                onLogout={handleLogout}
                goToCategory={(key) => {
                  if (key === "account") {
                    setScreen("account");
                    return;
                  }
                  if (key === "security") {
                    setScreen("security");
                    return;
                  }
                  if (key === "notifications") {
                    setScreen("notifications");
                    return;
                  }
                  if (key === "preferences") {
                    setScreen("preferences");
                    return;
                  }
                  if (key === "appearance") {
                    setScreen("appearance");
                    return;
                  }
                  if (key === "connect") {
                    setScreen("connect");
                    return;
                  }
                  if (key === "help") {
                    setScreen("help");
                    return;
                  }
                  if (key === "features") {
                    setScreen("features");
                    return;
                  }
                  setViewedSettingsCategory(key);
                  setScreen("settingsCategory");
                }}
              />
            )}
            {screen === "features" && <FeaturesScreen onBack={() => setScreen("settings")} goToSubScreen={(key) => setScreen(key === "clubs" ? "featuresClubs" : key === "bibacal" ? "featuresBibaCal" : key === "bibaflash" ? "featuresBibaFlash" : key === "bibacare" ? "featuresBibaCare" : "features")} />}
            {screen === "featuresClubs" && (
              <FeaturesClubsScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("features")} />
            )}
            {screen === "featuresBibaCal" && (
              <FeaturesBibaCalScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("features")} />
            )}
            {screen === "featuresBibaFlash" && (
              <FeaturesBibaFlashScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("features")} />
            )}
            {screen === "featuresBibaCare" && <FeaturesBibaCareScreen profile={profile} onBack={() => setScreen("features")} />}
            {screen === "notifications" && (
              <NotificationsScreen
                profile={profile}
                onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
                onBack={() => setScreen("settings")}
              />
            )}
            {screen === "appearance" && <AppearanceScreen onBack={() => setScreen("settings")} goToAppIcon={() => setScreen("appIcon")} />}
            {screen === "appIcon" && <AppIconScreen onBack={() => setScreen("appearance")} />}
            {(screen === "search" || screen === "atlasSearch") && (
              <SearchScreen
                key={screen}
                screenId={screen}
                mainScrollRef={mainScrollRef}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail(screen);
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail(screen);
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrewery={(id) => {
                  setViewedBreweryId(id);
                  setScreenBeforeBreweryDetail(screen);
                  setScreen("breweryDetail");
                }}
                onOpenBrand={(id) => {
                  setViewedBrandId(id);
                  setScreenBeforeBrandDetail(screen);
                  setScreen("brandDetail");
                }}
                onOpenShop={(id) => {
                  setScreenBeforeShopDetail(screen);
                  setViewedShopId(id);
                  setScreen("shopDetail");
                }}
                onOpenBibaxProfile={(code) => openBibaxProfile(code, screen)}
                goToScan={() => setShowBarcodeScanner(true)}
                goToAtlas={() => setScreen("repertoireHub")}
                hideBibaxAndAtlas={screen === "search" && screenBeforeSearch === "repertoireHub"}
                atlas={screen === "atlasSearch"}
                goToLieux={() => {
                  setScreenBeforeVenueDirectory("atlasSearch");
                  setScreen("venueDirectory");
                }}
                goToProduits={() => {
                  setScreenBeforeDrinksDirectory("atlasSearch");
                  setScreen("drinksDirectory");
                }}
                goToMarques={() => {
                  setScreenBeforeBrandDirectory("atlasSearch");
                  setScreen("brandDirectory");
                }}
                goToProducteurs={() => {
                  setScreenBeforeBreweryDirectory("atlasSearch");
                  setScreen("breweryDirectory");
                }}
                goToShops={() => {
                  setScreenBeforeShopDirectory("atlasSearch");
                  setScreen("shopDirectory");
                }}
                goToMap={() => {
                  // Depuis la page BibAtlas, aucune catégorie d'origine : les trois sont cochées.
                  setBibaMapView(null);
                  setBibaMapStart(null);
                  setScreenBeforeBibaMap("atlasSearch");
                  setScreen("bibaMap");
                }}
                goToBibax={() => setScreen("bibaxDirectory")}
                initialTab={searchInitialTab}
                onBack={() => setScreen(screen === "atlasSearch" ? "home" : screenBeforeSearch)}
              />
            )}
            {screen === "connect" && (
              <ConnectScreen
                onBack={() => setScreen("settings")}
                goToSpotify={() => {
                  setSpotifyReturnContext({ screen: "connectSpotify", eventId: null });
                  setScreen("connectSpotify");
                }}
              />
            )}
            {screen === "connectSpotify" && (
              <SpotifyDetailScreen
                myUserId={session.user.id}
                onBack={() => setScreen("connect")}
                returnScreen={spotifyReturnContext.screen}
                returnEventId={spotifyReturnContext.eventId}
              />
            )}
            {screen === "help" && (
              <HelpSupportScreen
                onBack={() => setScreen("settings")}
                goToContact={() => setScreen("helpContact")}
                goToReport={() => setScreen("helpReport")}
                goToAbout={() => setScreen("helpAbout")}
              />
            )}
            {screen === "helpContact" && <ContactFormScreen type="contact" myUserId={session.user.id} profile={profile} onBack={() => setScreen("help")} />}
            {screen === "helpReport" && <ContactFormScreen type="report" myUserId={session.user.id} profile={profile} onBack={() => setScreen("help")} />}
            {screen === "helpAbout" && <AboutScreen onBack={() => setScreen("help")} />}
            {screen === "preferences" && (
              <PreferencesScreen
                profile={profile}
                onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
                onBack={() => setScreen("settings")}
                goToChoice={(key) => {
                  setViewedChoiceKey(key);
                  setScreen("preferencesChoice");
                }}
                goToVolumeWeight={() => setScreen("preferencesVolumeWeight")}
                goToStorySettings={() => setScreen("preferencesStorySettings")}
              />
            )}
            {screen === "preferencesVolumeWeight" && (
              <VolumeWeightScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("preferences")} />
            )}
            {screen === "preferencesStorySettings" && (
              <StorySettingsScreen
                profile={profile}
                onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
                onBack={() => setScreen("preferences")}
                goToChoice={(key) => {
                  setViewedChoiceKey(key);
                  setScreen("preferencesChoice");
                }}
              />
            )}
            {screen === "preferencesChoice" &&
              (() => {
                const configs = {
                  language: {
                    icon: <NavIcon name="info" size={22} color={COLORS.amber} />,
                    title: "Langue de l'app",
                    options: [{ key: "fr", label: "Français" }],
                    value: "fr",
                    field: null,
                    back: "preferences",
                  },
                  distance: {
                    icon: <NavIcon name="ruler" size={22} color={COLORS.amber} />,
                    title: "Distances",
                    options: [
                      { key: "km", label: "Kilomètre (km)" },
                      { key: "mi", label: "Miles (mi)" },
                    ],
                    field: "prefDistanceUnit",
                    back: "preferences",
                  },
                  temperature: {
                    icon: <NavIcon name="thermometer" size={22} color={COLORS.amber} />,
                    title: "Température",
                    options: [
                      { key: "celsius", label: "Celsius (°C)" },
                      { key: "fahrenheit", label: "Fahrenheit (°F)" },
                    ],
                    field: "prefTemperatureUnit",
                    back: "preferences",
                  },
                  venueSort: {
                    icon: <NavIcon name="sort" size={22} color={COLORS.amber} />,
                    title: "Tri des lieux",
                    options: [
                      { key: "distance", label: "Distance" },
                      { key: "favorites", label: "Favoris" },
                      { key: "popularity", label: "Popularité", disabled: true },
                      { key: "alphabetical", label: "Alphabétique" },
                    ],
                    field: "prefVenueSort",
                    back: "preferences",
                  },
                  storyDuration: {
                    icon: <NavIcon name="clock" size={22} color={COLORS.amber} />,
                    title: "Durée d'affichage à la lecture",
                    options: [
                      { key: 5, label: "5 secondes" },
                      { key: 7, label: "7 secondes" },
                      { key: 10, label: "10 secondes" },
                    ],
                    field: "storyViewDurationSeconds",
                    back: "preferencesStorySettings",
                  },
                };
                const cfg = configs[viewedChoiceKey];
                if (!cfg) return null;
                return (
                  <ChoiceScreen
                    icon={cfg.icon}
                    title={cfg.title}
                    options={cfg.options}
                    value={cfg.field ? profile[cfg.field] : cfg.value}
                    onChange={(v) => cfg.field && setProfile((p) => ({ ...p, [cfg.field]: v }))}
                    onBack={() => setScreen(cfg.back)}
                  />
                );
              })()}
            {screen === "security" && (
              <SecurityScreen
                session={session}
                onBack={() => setScreen("settings")}
                goToSubScreen={(sub) => {
                  const realScreens = {
                    password: "securityPassword",
                    emailVerify: "securityEmailVerify",
                    resetSessions: "securityResetSessions",
                    publicProfile: "securityPublicProfile",
                    myStats: "securityMyStats",
                    storyTagsPrivacy: "securityStoryTagsPrivacy",
                    blockedUsers: "securityBlockedUsers",
                    permissions: "securityPermissions",
                  };
                  if (realScreens[sub]) {
                    setScreen(realScreens[sub]);
                    return;
                  }
                  setViewedSecuritySub(sub);
                  setScreen("securityComingSoon");
                }}
              />
            )}
            {screen === "securityPassword" && <PasswordChangeScreen onBack={() => setScreen("security")} />}
            {screen === "securityEmailVerify" && <EmailVerifyScreen session={session} onBack={() => setScreen("security")} />}
            {screen === "securityResetSessions" && <ResetSessionsScreen onBack={() => setScreen("security")} />}
            {screen === "securityDataExport" && <DataExportScreen profile={profile} onBack={() => setScreen("securityPermissions")} />}
            {screen === "securityPublicProfile" && (
              <PublicProfileScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("security")} />
            )}
            {screen === "securityMyStats" && (
              <MyStatsPrivacyScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("security")} />
            )}
            {screen === "securityStoryTagsPrivacy" && (
              <StoryTagsPrivacyScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("security")} />
            )}
            {screen === "securityBlockedUsers" && <BlockedUsersScreen onBack={() => setScreen("security")} />}
            {screen === "securityPermissions" && (
              <PermissionsScreen
                profile={profile}
                onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
                onBack={() => setScreen("security")}
                goToDataExport={() => setScreen("securityDataExport")}
              />
            )}
            {screen === "securityComingSoon" && (
              <SettingsComingSoonScreen
                icon={
                  <NavIcon
                    name={
                      {
                        biometric: "faceid",
                        publicProfile: "eye",
                        checkinVisibility: "map-pin-check",
                        bibaxVisibility: "users",
                        bibaxInvites: "user-plus",
                        blockedUsers: "no-entry",
                        devices: "smartphone",
                        permissions: "check",
                      }[viewedSecuritySub] || "lock"
                    }
                    size={22}
                    color={COLORS.amber}
                  />
                }
                title={
                  {
                    biometric: "Connexion biométrique",
                    publicProfile: "Profil public",
                    checkinVisibility: "Visibilité des check-ins",
                    bibaxVisibility: "Visibilité des Bibax",
                    bibaxInvites: "Invitations Bibax",
                    blockedUsers: "Utilisateurs bloqués",
                    devices: "Appareils connectés",
                    permissions: "Permissions & consentements",
                  }[viewedSecuritySub] || ""
                }
                onBack={() => setScreen("security")}
              />
            )}
            {screen === "settingsCategory" && (
              <SettingsComingSoonScreen
                icon={
                  <NavIcon
                    name={
                      {
                        notifications: "bell",
                        preferences: "sliders",
                        appearance: "brush",
                        connect: "link",
                        help: "help-circle",
                        about: "info",
                        features: "grid",
                      }[viewedSettingsCategory] || "settings"
                    }
                    size={22}
                    color={COLORS.amber}
                  />
                }
                title={
                  {
                    account: "Compte",
                    security: "Sécurité & confidentialité",
                    notifications: "Notifications",
                    preferences: "Préférences",
                    appearance: "Apparence",
                    connect: "Connecter",
                    help: "Aide & support",
                    about: "À propos",
                    features: "Fonctionnalités",
                  }[viewedSettingsCategory] || ""
                }
                onBack={() => setScreen("settings")}
              />
            )}
            {screen === "account" && (
              <AccountScreen
                myName={profile.name}
                profile={profile}
                myUserId={session.user.id}
                onOpenMyStory={setViewedStoryAuthor}
                onBack={() => setScreen("settings")}
                goToField={(field) => {
                  setViewedAccountField(field);
                  const socialKeys = ["whatsapp", "facebook", "instagram", "tiktok", "snapchat", "x", "threads", "linkedin", "pinterest", "twitch"];
                  setScreen(
                    field === "location"
                      ? "accountLocation"
                      : field === "photo"
                      ? "accountPhoto"
                      : field === "email"
                      ? "accountEmail"
                      : field === "username"
                      ? "accountUsername"
                      : field === "phone"
                      ? "accountPhone"
                      : field === "gender"
                      ? "accountGender"
                      : socialKeys.includes(field)
                      ? "accountSocial"
                      : "accountField"
                  );
                }}
                goToDeactivate={() => setScreen("accountDeactivate")}
                goToDeleteAccount={() => setScreen("deleteAccount")}
              />
            )}
            {screen === "accountField" && (
              <FieldEditScreen
                field={viewedAccountField}
                profile={profile}
                onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
                onBack={() => setScreen("account")}
              />
            )}
            {screen === "accountGender" && (
              <GenderEditScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("account")} />
            )}
            {screen === "accountLocation" && (
              <LocationEditScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("account")} />
            )}
            {screen === "accountEmail" && <EmailViewScreen profile={profile} onBack={() => setScreen("account")} />}
            {screen === "accountUsername" && (
              <UsernameEditScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("account")} />
            )}
            {screen === "accountPhone" && (
              <PhoneEditScreen profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("account")} />
            )}
            {screen === "accountSocial" && (
              <SocialLinkEditScreen field={viewedAccountField} profile={profile} onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))} onBack={() => setScreen("account")} />
            )}
            {screen === "accountPhoto" && (
              <PhotoEditScreen
                profile={profile}
                onUploadPhoto={(file) => uploadMyAvatarPhoto(session.user.id, file)}
                onSaveProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
                onBack={() => setScreen("account")}
              />
            )}
            {screen === "accountDeactivate" && <DeactivateAccountScreen onBack={() => setScreen("account")} />}
            {screen === "deleteAccount" && <DeleteAccountScreen onBack={() => setScreen("settings")} onAccountDeleted={handleAccountDeleted} />}
            {screen === "eventHistory" && (
              <MyHistoryScreen
                events={events}
                mainScrollRef={mainScrollRef}
                onBack={() => setScreen("profile")}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("eventHistory");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("eventHistory");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenEvent={(id) => {
                  setViewedHistoryEventId(id);
                  setScreen("eventHistoryDetail");
                }}
              />
            )}
            {screen === "eventHistoryDetail" && (
              <EventHistoryDetailScreen
                event={events.find((e) => e.id === viewedHistoryEventId)}
                displayTotal={myShareOfEvent(events.find((e) => e.id === viewedHistoryEventId) || { rounds: [] }, profile.myBibroCode)}
                myBibroCode={profile.myBibroCode}
                roundsSum={(events.find((e) => e.id === viewedHistoryEventId)?.rounds || []).reduce((s, r) => s + (r.total || 0), 0)}
                onBack={() => setScreen("eventHistory")}
                openVenue={(id) => {
                  setScreenBeforeVenueDetail("eventHistoryDetail");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onReopen={() => {
                  reopenEvent(viewedHistoryEventId);
                  setActiveEventId(viewedHistoryEventId);
                  setScreen("eventDashboard");
                }}
                onDelete={() => {
                  deleteEvent(viewedHistoryEventId);
                  setScreen("eventHistory");
                }}
                onDeleteRound={(roundId) => deleteRound(viewedHistoryEventId, roundId)}
              />
            )}
            {screen === "myFavorites" && (
              <MyFavoritesScreen
                bibros={bibros}
                onBack={() => setScreen("profile")}
                goTo={(kind) => setScreen({ venues: "myFavoritesVenues", drinks: "myFavoritesDrinks", brands: "myFavoritesBrands", producers: "myFavoritesProducers", shops: "myFavoritesShops", bibax: "myFavoritesBibax" }[kind])}
              />
            )}
            {["myFavoritesVenues", "myFavoritesDrinks", "myFavoritesBrands", "myFavoritesProducers", "myFavoritesShops", "myFavoritesBibax"].includes(screen) && (
              <MyFavoritesListScreen
                key={screen}
                screenId={screen}
                mainScrollRef={mainScrollRef}
                kind={{ myFavoritesVenues: "venues", myFavoritesDrinks: "drinks", myFavoritesBrands: "brands", myFavoritesProducers: "producers", myFavoritesShops: "shops", myFavoritesBibax: "bibax" }[screen]}
                bibros={bibros}
                // Le cœur des lignes (lieux, produits, Bibax) : le même état et la même bascule que le cœur de leur fiche (marques, producteurs et shops : voir MyFavoritesScreen).
                favoriteVenueIds={favoriteVenueIds}
                onToggleVenueFavorite={toggleVenueFavorite}
                favoriteDrinkIds={favoriteDrinkIds}
                onToggleDrinkFavorite={toggleDrinkFavorite}
                favoriteBibaxIds={favoriteBibaxIds}
                onToggleBibaxFavorite={toggleBibroFavorite}
                onBack={() => setScreen("myFavorites")}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail(screen);
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenBrand={(id) => {
                  setViewedBrandId(id);
                  setScreenBeforeBrandDetail(screen);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setViewedBreweryId(id);
                  setScreenBeforeBreweryDetail(screen);
                  setScreen("breweryDetail");
                }}
                onOpenShop={(id) => {
                  setViewedShopId(id);
                  setScreenBeforeShopDetail(screen);
                  setScreen("shopDetail");
                }}
                onOpenBibax={(code) => {
                  setViewedBibroId(code);
                  setScreenBeforeBibroDetail(screen);
                  setScreen("bibroDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail(screen);
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
              />
            )}
            {screen === "myProducts" && (
              <MyProductsHubScreen
                onBack={() => setScreen("profile")}
                goToToTry={() => setScreen("myProductsToTry")}
                goToTasted={() => setScreen("myProductsTasted")}
                goToRated={() => setScreen("myProductsRated")}
              />
            )}
            {(screen === "myProductsToTry" || screen === "myProductsTasted" || screen === "myProductsRated") && (
              <MyProductsListScreen
                key={screen}
                screenId={screen}
                mainScrollRef={mainScrollRef}
                kind={screen === "myProductsToTry" ? "toTry" : screen === "myProductsTasted" ? "tasted" : "rated"}
                onBack={() => setScreen("myProducts")}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail(screen);
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                // « Pas noté » : la fiche avec la fenêtre DrinkCheck déjà ouverte (parcours "rate", voir checkFlow.js et finishHomeCheck).
                onRateDrink={(id) => {
                  setScreenBeforeDrinkDetail(screen);
                  setViewedDrinkId(id);
                  setHomeCheckFlow("rate");
                  setScreen("drinkDetail");
                }}
              />
            )}
            {screen === "myDrinkChecks" && (
              <MyDrinkChecksScreen
                mainScrollRef={mainScrollRef}
                onBack={() => setScreen("profile")}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("myDrinkChecks");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
              />
            )}
            {screen === "myPlaceChecks" && (
              <MyPlaceChecksScreen
                mainScrollRef={mainScrollRef}
                onBack={() => setScreen("profile")}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("myPlaceChecks");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
              />
            )}
            {screen === "eventSettings" && currentEvent && (
              <EventSettingsScreen
                event={currentEvent}
                venues={myFavoriteVenues}
                onResolvePublicVenue={(publicVenueOrDraft) => publicVenueOrDraft}
                onSave={async (mode, currency, jetonUnitValue, selectedVenueId) => {
                  const currentVenueRef = currentEvent.isHome ? "@home" : currentEvent.venueId === "@event" ? "@event" : currentEvent.venueId || null;
                  const isHome = selectedVenueId === "@home";
                  const isEventPlace = selectedVenueId === "@event";
                  let venue = null;
                  let venueDrinks = [];
                  if (selectedVenueId !== currentVenueRef) {
                    venue = selectedVenueId && !isHome && !isEventPlace ? (await loadVenuesByIds([selectedVenueId]))[0] || null : null;
                    const venueDrinkIds = [...new Set((venue?.menu || []).filter((d) => d.fromDirectory && d.sourceDrinkId).map((d) => d.sourceDrinkId))];
                    venueDrinks = venueDrinkIds.length > 0 ? await loadDrinksByIds(venueDrinkIds) : [];
                  }
                  updateEvent(activeEventId, (e) => {
                    if (selectedVenueId === currentVenueRef) {
                      // Lieu inchangé — on ne touche pas à la carte déjà en place.
                      return { ...e, mode, currency, jetonUnitValue };
                    }
                    const venueMenu = venue ? resolveVenueMenuForEvent(venue.menu, venueDrinks) : [];
                    // La carte @Home est mémorisée en quittant @Home et rétablie en y revenant.
                    return withVenueChange(e, { mode, currency, jetonUnitValue, selectedVenueId, venueMenu });
                  });
                  setScreen("eventDashboard");
                }}
                onBack={() => setScreen("eventDashboard")}
              />
            )}
            {screen === "waterAlertSettings" && currentEvent && (
              <WaterAlertSettingsScreen
                event={currentEvent}
                onSave={(waterAlert) => {
                  updateEvent(activeEventId, (e) => ({ ...e, waterAlert }));
                  setScreen("eventDashboard");
                }}
                onBack={() => setScreen("eventDashboard")}
              />
            )}
            {screen === "breweryDirectory" && (
              <BreweryDirectoryScreen
                mainScrollRef={mainScrollRef}
                onBack={() => setScreen(screenBeforeBreweryDirectory)}
                onOpenBrewery={(id) => {
                  setViewedBreweryId(id);
                  setScreenBeforeBreweryDetail("breweryDirectory");
                  setScreen("breweryDetail");
                }}
                goToMap={() => {
                  setBibaMapView(null);
                  setBibaMapStart("producer");
                  setScreenBeforeBibaMap("breweryDirectory");
                  setScreen("bibaMap");
                }}
                activeCountry={activeBreweryCountry}
                setActiveCountry={setActiveBreweryCountry}
              />
            )}
            {screen === "shopDirectory" && (
              <ShopDirectoryScreen
                mainScrollRef={mainScrollRef}
                onBack={() => setScreen(screenBeforeShopDirectory)}
                onOpenShop={(id) => {
                  setViewedShopId(id);
                  setScreenBeforeShopDetail("shopDirectory");
                  setScreen("shopDetail");
                }}
                goToMap={() => {
                  setBibaMapView(null);
                  setBibaMapStart("shop");
                  setScreenBeforeBibaMap("shopDirectory");
                  setScreen("bibaMap");
                }}
                activeCountry={activeShopCountry}
                setActiveCountry={setActiveShopCountry}
              />
            )}
            {screen === "shopDetail" && <ShopDetailScreen shopId={viewedShopId} myBibroCode={profile.myBibroCode} onBack={() => setScreen(screenBeforeShopDetail)} />}
            {screen === "brandDirectory" && (
              <BrandDirectoryScreen
                mainScrollRef={mainScrollRef}
                onBack={() => setScreen(screenBeforeBrandDirectory)}
                onOpenBrand={(id) => {
                  setViewedBrandId(id);
                  setScreenBeforeBrandDetail("brandDirectory");
                  setScreen("brandDetail");
                }}
                activeCountry={activeBrandCountry}
                setActiveCountry={setActiveBrandCountry}
              />
            )}
            {screen === "breweryDetail" && (
              <BreweryDetailScreen
                claimsEnabled={featureFlags.claims_enabled !== false}
                brewery={resolveEntity(breweriesDirectory, viewedBreweryId)}
                breweriesDirectory={breweriesDirectory}
                myBibroCode={profile.myBibroCode}
                myUserId={session.user.id}
                onRatingConfirmed={({ title, name, icon }) => setCheckToast({ name: name || null, title, icon, key: Date.now() })}
                onBack={() => {
                  if (storyResumeState) {
                    setViewedStoryAuthor(storyResumeState.stories);
                    setStoryResumeState(null);
                    setScreen("home");
                  } else {
                    setScreen(screenBeforeBreweryDetail);
                  }
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("breweryDetail");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setViewedBrandId(id);
                  setScreenBeforeBrandDetail("breweryDetail");
                  setScreen("brandDetail");
                }}
                onOpenVenue={(id) => {
                  setViewedVenueId(id);
                  setScreenBeforeVenueDetail("breweryDetail");
                  setScreen("venueDetail");
                }}
                pulseReturnEntryId={pulseReturnFor("breweryDetail", viewedBreweryId)}
                onRememberPulseEntry={rememberPulseEntry("breweryDetail", viewedBreweryId)}
              />
            )}
            {screen === "brandDetail" && (
              <BrandDetailScreen
                claimsEnabled={featureFlags.claims_enabled !== false}
                brand={resolveEntity(brandsDirectory, viewedBrandId)}
                brandsDirectory={brandsDirectory}
                myBibroCode={profile.myBibroCode}
                myUserId={session.user.id}
                onRatingConfirmed={({ title, name, icon }) => setCheckToast({ name: name || null, title, icon, key: Date.now() })}
                onBack={() => {
                  if (storyResumeState) {
                    setViewedStoryAuthor(storyResumeState.stories);
                    setStoryResumeState(null);
                    setScreen("home");
                  } else {
                    setScreen(screenBeforeBrandDetail);
                  }
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("brandDetail");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrewery={(id) => {
                  setViewedBreweryId(id);
                  setScreenBeforeBreweryDetail("brandDetail");
                  setScreen("breweryDetail");
                }}
                onOpenVenue={(id) => {
                  setViewedVenueId(id);
                  setScreenBeforeVenueDetail("brandDetail");
                  setScreen("venueDetail");
                }}
                pulseReturnEntryId={pulseReturnFor("brandDetail", viewedBrandId)}
                onRememberPulseEntry={rememberPulseEntry("brandDetail", viewedBrandId)}
              />
            )}
            {screen === "bibrosList" && (
              <BibrosListScreen
                mainScrollRef={mainScrollRef}
                myName={profile.name}
                profile={profile}
                checkIns={checkIns}
                myBibroCode={profile.myBibroCode}
                bibros={bibros}
                goToAddBibro={() => setScreen("addBibro")}
                onBibaxAdded={() => {
                  loadMyBibax().then((confirmed) => {
                    setBibros((prev) => {
                      const byCode = new Map(prev.map((b) => [b.code, b]));
                      confirmed.forEach((c) => {
                        if (!c.bibroCode) return;
                        if (c.userId === session.user.id || c.bibroCode === profile.myBibroCode) return;
                        const existing = byCode.get(c.bibroCode);
                        byCode.set(c.bibroCode, {
                          ...existing,
                          code: c.bibroCode,
                          name: c.name,
                          firstName: c.name,
                          lastName: c.lastName || "",
                          nickname: c.nickname || "",
                          avatarUrl: c.avatarUrl || null,
                          city: c.city || "",
                          locality: c.locality || "",
                          alias: existing?.alias || "",
                          addedAt: existing?.addedAt || Date.now(),
                        });
                      });
                      return Array.from(byCode.values());
                    });
                  });
                }}
                onOpenBibaxProfile={(code) => openBibaxProfile(code, "bibrosList")}
                initialTab={bibrosEntry.tab}
                onRemoveBibro={removeBibro}
                onSetAlias={setBibroAlias}
                onToggleFavorite={toggleBibroFavorite}
                onViewBibro={(code) => {
                  setViewedBibroId(code);
                  setScreenBeforeBibroDetail("bibrosList");
                  setScreen("bibroDetail");
                }}
                onBack={() => setScreen(bibrosEntry.back)}
              />
            )}
            {screen === "bibroDetail" && (
              <BibroDetailScreen
                bibro={bibros.find((b) => b.code === viewedBibroId)}
                myUserId={session.user.id}
                myBibroCode={profile.myBibroCode}
                onBack={() => {
                  const back = screenBeforeBibroDetail;
                  setScreenBeforeBibroDetail("bibrosList");
                  setScreen(back);
                }}
                onToggleFavorite={() => toggleBibroFavorite(viewedBibroId)}
                previewNotice={false}
                onRemove={() => {
                  removeBibro(viewedBibroId);
                  setScreen("bibrosList");
                }}
                goToBibaxPhotos={(userId, name) => {
                  setViewedBibaxPhotos({ userId, name });
                  setScreen("bibaxPhotos");
                }}
                onBlock={async (userId) => {
                  const result = await blockUser(userId);
                  if (result?.error) {
                    notify(result.error);
                    return;
                  }
                  setBibros((prev) => prev.filter((b) => b.userId !== userId));
                  setScreen("bibrosList");
                }}
                onOpenStoryAuthor={setViewedStoryAuthor}
                onViewMutualBibax={async (userId, name) => {
                  const list = await attachUsernames(await loadMutualBibaxList(userId));
                  setMutualBibaxData({ list, name, fromCode: viewedBibroId, fromBack: screenBeforeBibroDetail });
                  setScreen("mutualBibax");
                }}
                goToBibroBibaxList={(userId, name) => openBibroList("bibroBibaxList", userId, name)}
                goToBibroDrinkChecks={(userId, name) => openBibroList("bibroDrinkChecks", userId, name)}
                goToBibroPlaceChecks={(userId, name) => openBibroList("bibroPlaceChecks", userId, name)}
                goToBibroClub={(userId, name) => openBibroList("bibroClub", userId, name)}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("bibroDetail");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("bibroDetail");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setScreenBeforeBrandDetail("bibroDetail");
                  setViewedBrandId(id);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setScreenBeforeBreweryDetail("bibroDetail");
                  setViewedBreweryId(id);
                  setScreen("breweryDetail");
                }}
                pulseReturnEntryId={pulseReturnFor("bibroDetail", viewedBibroId)}
                onRememberPulseEntry={rememberPulseEntry("bibroDetail", viewedBibroId)}
              />
            )}
            {screen === "bibroClub" && bibroListData && (
              <BibroClubsScreen
                mainScrollRef={mainScrollRef}
                other={{ userId: bibroListData.userId, name: bibroListData.name }}
                onBack={backToBibroFromList}
                onOpenClub={(clubId) => {
                  setViewedClubId(clubId);
                  setClubDetailBack("bibroClub");
                  setScreen("clubDetail");
                }}
              />
            )}
            {screen === "mutualBibax" && (
              <MutualBibaxScreen
                mainScrollRef={mainScrollRef}
                bibros={mutualBibaxData?.list || []}
                bibroName={mutualBibaxData?.name}
                onBack={() => {
                  // On rouvre la fiche du Bibax d'où l'on est venu (celle d'un Bibax en commun a pu la remplacer), avec son propre retour.
                  if (mutualBibaxData?.fromCode) {
                    setViewedBibroId(mutualBibaxData.fromCode);
                    setScreenBeforeBibroDetail(mutualBibaxData.fromBack || "bibrosList");
                  }
                  setScreen("bibroDetail");
                }}
                onViewBibro={(code) => {
                  setViewedBibroId(code);
                  setScreenBeforeBibroDetail("mutualBibax");
                  setScreen("bibroDetail");
                }}
                onOpenStoryAuthor={setViewedStoryAuthor}
              />
            )}
            {screen === "bibroBibaxList" && bibroListData && (
              <BibroBibaxListScreen
                mainScrollRef={mainScrollRef}
                other={{ userId: bibroListData.userId, name: bibroListData.name }}
                onBack={backToBibroFromList}
                onViewBibro={(code) => {
                  // L'un de mes Bibax : sa fiche de « Mes Bibax » ; sinon son profil public. Dans les deux cas, le retour ramène à cette liste.
                  if (bibros.some((b) => b.code === code)) {
                    setViewedBibroId(code);
                    setScreenBeforeBibroDetail("bibroBibaxList");
                    setScreen("bibroDetail");
                  } else {
                    openBibaxProfile(code, "bibroBibaxList");
                  }
                }}
                onOpenStoryAuthor={setViewedStoryAuthor}
              />
            )}
            {screen === "bibroDrinkChecks" && bibroListData && (
              <MyDrinkChecksScreen
                mainScrollRef={mainScrollRef}
                other={{ userId: bibroListData.userId, name: bibroListData.name }}
                onBack={backToBibroFromList}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("bibroDrinkChecks");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
              />
            )}
            {screen === "bibroPlaceChecks" && bibroListData && (
              <MyPlaceChecksScreen
                mainScrollRef={mainScrollRef}
                other={{ userId: bibroListData.userId, name: bibroListData.name }}
                onBack={backToBibroFromList}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("bibroPlaceChecks");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
              />
            )}
            {screen === "bibaxPhotos" && (
              <MyPhotosScreen otherUserId={viewedBibaxPhotos?.userId} otherName={viewedBibaxPhotos?.name} onBack={() => setScreen("bibroDetail")} />
            )}
            {screen === "addBibro" && (
              <AddBibroScreen
                onAdd={addBibro}
                onLookup={lookupBibroCode}
                onCancel={() => setScreen("bibrosList")}
                myBibroCode={profile.myBibroCode}
                bibros={bibros}
              />
            )}
            {screen === "bibaMeet" && (
              <ComingSoonScreen
                onBack={() => setScreen("home")}
                title={
                  <>
                    <span style={{ color: COLORS.ink }}>Biba</span>
                    <span style={{ color: COLORS.amber }}>Meet</span>
                  </>
                }
                icon="meet"
                iconSize={36}
                motif="meet"
                description="Découvre et rencontre d'autres Bibax."
              />
            )}
            {screen === "games" && (
              <BibaPlayHubScreen
                onBack={() => setScreen("home")}
                onSelectPredict={() => (bibaPlayLinkedSalonCode ? goToBibaPlayFromSalonFn() : setScreen("predictHub"))}
                onSelectCoin={() => setScreen("coinFlip")}
                onSelectWheel={() => setScreen("spinWheel")}
                onSelectDice={() => setScreen("diceRoll")}
                onSelectNumbers={() => setScreen("numberDraw")}
                onSelectFortune={() => setScreen("fortuneWheel")}
                onSelectCheckers={() => setScreen("checkers")}
                onSelectNox={() => setScreen("bibaNox")}
                onSelectBarLife={() => {
                  setBarLifeOnLake(false);
                  setScreen("barLife");
                }}
                onSelectWallet={() => openWallet("games")}
              />
            )}
            {screen === "coinFlip" && <CoinFlipScreen onBack={() => setScreen("games")} />}
            {screen === "spinWheel" && <SpinWheelScreen onBack={() => setScreen("games")} />}
            {screen === "diceRoll" && <DiceRollScreen onBack={() => setScreen("games")} />}
            {screen === "numberDraw" && <NumberDrawScreen onBack={() => setScreen("games")} />}
            {screen === "fortuneWheel" && <FortuneWheelScreen onBack={() => setScreen("games")} />}
            {screen === "checkers" && <CheckersScreen onBack={() => setScreen("games")} myName={profile.name} openGame={checkersOpenGame} onOpenGameUsed={() => setCheckersOpenGame(null)} />}
            {screen === "bibaNox" && <BibaNoxScreen onBack={() => setScreen("games")} />}
            {screen === "wallet" && <WalletScreen onBack={() => setScreen(walletBack)} />}
            {screen === "barLife" && (
              <BarLifeScreen
                onBack={() => {
                  setBarLifeOnLake(false);
                  setScreen("games");
                }}
                startOnLake={barLifeOnLake}
                firstName={profile.name}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("barLife");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onDiscover={(category) => {
                  setScreenBeforeDrinksDirectory("barLife");
                  if (category) setDrinksDirCategory(category);
                  setDrinksDirTagFilter(null);
                  setDrinksDirLetter(null);
                  setDrinksDirQuery("");
                  setScreen("drinksDirectory");
                }}
              />
            )}
            {screen === "predictHub" && (
              <PredictHubScreen
                onBack={() => setScreen("games")}
                onCreate={(testMode) => createPredictGameFn(null, testMode)}
                onJoin={joinPredictGameFn}
              />
            )}
            {screen === "predictGame" && activePredictGame && (
              <PredictGameScreen
                game={activePredictGame}
                myBibroCode={profile.myBibroCode}
                onBack={() => {
                  setActivePredictGame(null);
                  setScreen(screenBeforePredict);
                }}
                onStart={startPredictGameFn}
                onLaunchPrediction={launchPredictionFn}
                onSubmitAnswer={submitPredictAnswerFn}
                onBotAnswer={(choiceId) => submitPredictAnswerFn(choiceId, "__test_bot__")}
                onRemoveParticipant={removePredictParticipantFn}
                onLeave={leavePredictGameFn}
                onResolvePrediction={resolvePredictionFn}
              />
            )}
                        {screen === "bibaPing" && (
              <BibaPingScreen
                myUserId={session.user.id}
                bibros={bibros}
                onBack={() => setScreen("home")}
                onConversationOpenChange={setBibaPingChatOpen}
                onOpenConversation={(id) => console.log("conversation", id)}
                myBibroCode={profile.myBibroCode}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("bibaPing");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("bibaPing");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setScreenBeforeBrandDetail("bibaPing");
                  setViewedBrandId(id);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setScreenBeforeBreweryDetail("bibaPing");
                  setViewedBreweryId(id);
                  setScreen("breweryDetail");
                }}
              />
            )}
              {screen === "bibaPulse" && (
              <BibaPulseScreen
                onComposingChange={setBibaPulseComposing}
                onBack={() => {
                  setFocusPulseEntry(null);
                  setScreen("home");
                }}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
                focusEntryId={focusPulseEntry?.id}
                openCommentsOnFocus={focusPulseEntry?.openComments}
                returnEntryId={pulseReturnFor("bibaPulse")}
                onRememberEntry={rememberPulseEntry("bibaPulse")}
                myBibroCode={profile.myBibroCode}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("bibaPulse");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("bibaPulse");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setScreenBeforeBrandDetail("bibaPulse");
                  setViewedBrandId(id);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setScreenBeforeBreweryDetail("bibaPulse");
                  setViewedBreweryId(id);
                  setScreen("breweryDetail");
                }}
                onOpenShop={(id) => {
                  setScreenBeforeShopDetail("bibaPulse");
                  setViewedShopId(id);
                  setScreen("shopDetail");
                }}
                storiesEnabled={featureFlags.stories_enabled !== false}
                onShareStory={(draft) => {
                  // Publication libre partagée en Story : l'éditeur s'ouvre avec sa photo et ses tags, retour sur BibaPulse.
                  setStoryCreateContext({ contextType: "global", contextId: null, returnScreen: "bibaPulse", initialFile: draft.file, initialTags: draft.tags });
                  setScreen("storyCreate");
                }}
                onOpenClub={(clubId) => {
                  setViewedClubId(clubId);
                  setClubDetailBack("bibaPulse");
                  setScreen("clubDetail");
                }}
              />
            )}
            {screen === "bibaSolo" && (
              <BibaSoloScreen
                myUserId={session.user.id}
                myBibroCode={profile.myBibroCode}
                breweriesDirectory={breweriesDirectory}
                brandsDirectory={brandsDirectory}
                onAddDrink={() => {
                  setSubmitInitialName("");
                  setScreen("submitDrink");
                }}
                onRateDrink={rateDrinkStandalone}
                onUnrateDrink={unrateDrinkStandalone}
                onCheckDrink={publishDrinkCheckFromList}
                onCheckConfirmed={confirmDrinkCheck}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("bibaSolo");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onBack={() => setScreen(screenBeforeBibaSolo)}
                // Retour d'une fiche produit ouverte depuis l'Historique : on reprend sur l'Historique. Toute autre arrivée sur BibaSolo (accueil, menu…)
                // démarre sur l'accueil de BibaSolo, même si un ancien Historique était resté marqué ouvert (screenRef = l'écran d'avant).
                startInHistory={bibaSoloHistoryOpen && screenRef.current === "drinkDetail"}
                onHistoryOpenChange={setBibaSoloHistoryOpen}
              />
            )}
            {screen === "notificationsFeed" && (
              <NotificationsFeedScreen
                onBack={() => setScreen("home")}
                onRespondSalonInvite={respondSalonInviteFn}
                myGender={profile.gender}
                myName={profile.name}
                onOpenWallet={() => openWallet("notificationsFeed")}
                onOpenLake={(onLake = true) => {
                  setBarLifeOnLake(onLake);
                  setScreen("barLife");
                }}
                onOpenCheckersGame={(game) => {
                  setCheckersOpenGame(game);
                  setScreen("checkers");
                }}
                onOpenClub={(clubId) => {
                  setViewedClubId(clubId);
                  setClubDetailBack("notificationsFeed");
                  setScreen("clubDetail");
                }}
                onOpenTaggedStory={async (storyId) => {
                  const story = await loadStoryById(storyId);
                  if (story) {
                    setViewedStoryAuthor([story]);
                  } else {
                    notify("Cette Story n'est plus disponible.", "error");
                  }
                }}
                onOpenPulseEntry={(entryId, openComments) => {
                  setPulseReturns([]);
                  setFocusPulseEntry({ id: entryId, openComments: !!openComments });
                  setScreen("bibaPulse");
                }}
                onOpenBibaxProfile={(code) => openBibaxProfile(code)}
                onOpenEvent={(eventId) => {
                  setCalOpenEventId(eventId);
                  setScreen("bibaCal");
                }}
                myBibroCode={profile.myBibroCode}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("notificationsFeed");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("notificationsFeed");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setScreenBeforeBrandDetail("notificationsFeed");
                  setViewedBrandId(id);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setScreenBeforeBreweryDetail("notificationsFeed");
                  setViewedBreweryId(id);
                  setScreen("breweryDetail");
                }}
              />
            )}
            {screen === "bibaxProfilePreview" && viewedBibaxProfileCode && (
              <BibaxProfilePreviewScreen
                bibroCode={viewedBibaxProfileCode}
                myUserId={session.user.id}
                myBibroCode={profile.myBibroCode}
                onOpenVenue={(id) => {
                  setScreenBeforeVenueDetail("bibaxProfilePreview");
                  setViewedVenueId(id);
                  setScreen("venueDetail");
                }}
                onOpenDrink={(id) => {
                  setScreenBeforeDrinkDetail("bibaxProfilePreview");
                  setViewedDrinkId(id);
                  setScreen("drinkDetail");
                }}
                onOpenBrand={(id) => {
                  setScreenBeforeBrandDetail("bibaxProfilePreview");
                  setViewedBrandId(id);
                  setScreen("brandDetail");
                }}
                onOpenProducer={(id) => {
                  setScreenBeforeBreweryDetail("bibaxProfilePreview");
                  setViewedBreweryId(id);
                  setScreen("breweryDetail");
                }}
                pulseReturnEntryId={pulseReturnFor("bibaxProfilePreview", viewedBibaxProfileCode)}
                onRememberPulseEntry={rememberPulseEntry("bibaxProfilePreview", viewedBibaxProfileCode)}
                onBack={() => {
                  if (storyResumeState) {
                    setViewedStoryAuthor(storyResumeState.stories);
                    setStoryResumeState(null);
                    setScreen("home");
                  } else {
                    setScreen(screenBeforeBibaxProfile);
                  }
                }}
              />
            )}
            {screen === "storyCreate" && storyCreateContext && (
              <StoryCreateScreen
                contextType={storyCreateContext.contextType}
                contextId={storyCreateContext.contextId}
                venueName={
                  storyCreateContext.contextType === "room"
                    ? venuesById[events.find((e) => e.salonCode === storyCreateContext.contextId)?.venueId]?.name || null
                    : null
                }
                myUserId={session.user.id}
                initialFile={storyCreateContext.initialFile || null}
                initialTags={storyCreateContext.initialTags || null}
                onBack={() => setScreen(storyCreateContext.returnScreen)}
                onPublished={() => {
                  setPulseStoriesRefreshKey((k) => k + 1);
                  setScreen(storyCreateContext.returnScreen);
                }}
              />
            )}
            {!["home", "sessionHub", "repertoireHub", "venueDirectory", "bibaMap", "breweryDirectory", "brandDirectory", "shopDirectory", "shopDetail", "bibaPulse", "bibaPing", "bibaxProfilePreview", "storyCreate", "games", "coinFlip", "spinWheel", "diceRoll", "numberDraw", "fortuneWheel", "checkers", "bibaNox", "barLife", "wallet", "predictHub", "predictGame", "bibaMeet", "newSalonEvent", "joinSalon", "eventDashboard", "drinkCheck", "bibaMusic", "roundCompose", "roundTicket", "menuSetup", "drinksDirectory", "submitVenue", "submitDrink", "venueDetail", "venueMenuCategories", "venueCategoryDrinks", "drinkDetail", "drinkBibaxChecks", "profile", "myPhotos", "bibaxPhotos", "myStatsWrapped", "settings", "settingsCategory", "features", "featuresClubs", "featuresBibaCal", "featuresBibaFlash", "featuresBibaCare", "bibaFlash", "bibaCare", "bibaCarePause", "bibaCareDays", "bibaCareTobacco", "bibaCareCaffeine", "bibaCareDayAfter", "bibaCareReminder", "bibaRound", "notifications", "notificationsEmailSummary", "appearance", "appIcon", "connect", "connectSpotify", "help", "helpContact", "helpReport", "helpAbout", "search", "atlasSearch", "bibaxDirectory", "notificationsFeed", "bibaSolo", "bibaClubsList", "bibaCal", "createClub", "clubDetail", "preferences", "preferencesStorySettings", "preferencesVolumeWeight", "preferencesChoice", "account", "accountField", "accountLocation", "accountEmail", "accountUsername", "accountPhone", "accountSocial", "accountPhoto", "accountDeactivate", "security", "securityPassword", "securityEmailVerify", "securityResetSessions", "securityDataExport", "securityMyStats", "securityPublicProfile", "securityStoryTagsPrivacy", "securityBlockedUsers", "securityPermissions", "securityComingSoon", "eventHistory", "eventHistoryDetail", "myProducts", "myFavorites", "myFavoritesVenues", "myFavoritesDrinks", "myFavoritesBrands", "myFavoritesProducers", "myFavoritesShops", "myFavoritesBibax", "myProductsToTry", "myProductsTasted", "myProductsRated", "myPlaceChecks", "myDrinkChecks", "eventSettings", "waterAlertSettings", "bibrosList", "bibroDetail", "bibroClub", "mutualBibax", "bibroBibaxList", "bibroDrinkChecks", "bibroPlaceChecks", "addBibro", "deleteAccount", "breweryDetail", "brandDetail"].includes(screen) && (
              <div style={{ padding: "40px 20px", textAlign: "center", color: "#8792A6" }}>
                Écran "{screen}" à venir dans un prochain bloc.
                <br />
                <button onClick={() => setScreen("home")} style={{ marginTop: "16px", background: "#39FF66", border: "none", borderRadius: "8px", padding: "10px 20px", fontWeight: 700, cursor: "pointer" }}>
                  Retour à l'accueil
                </button>
              </div>
            )}
            </div>
            <BottomNav
              screen={screen}
              onNavigate={setScreen}
              onGoToSessionHub={() => setScreen("sessionHub")}
              unreadNotifications={unreadNotificationsCount}
              bibaPingVisible={featureFlags.nav_bibaping_visible !== false}
              hidden={isBottomNavHidden({ hiddenByScroll: bottomNavHidden, bibaPingChatOpen, bibaPulseComposing: screen === "bibaPulse" && bibaPulseComposing, bibaCalMapOpen, bibaRoundTicketOpen, screen })}
            />
          </div>
        </div>
      </ProfileNavContext.Provider>
      {checkToast && <CheckConfirmedToast key={checkToast.key} name={checkToast.name} title={checkToast.title} detail={checkToast.detail} icon={checkToast.icon} onDone={() => setCheckToast(null)} />}
      {showBarcodeScanner && (
        <BarcodeScannerModal
          myBibroCode={profile.myBibroCode}
          onAddDrink={() => {
            setShowBarcodeScanner(false);
            setScanMode("direct");
            setSubmitInitialName("");
            setScreen("submitDrink");
          }}
          onClose={() => {
            setShowBarcodeScanner(false);
            setScanMode("direct");
          }}
          onFoundDrink={async (drinkId) => {
            setShowBarcodeScanner(false);
            if (scanMode === "linked") {
              setScanMode("direct");
              const linked = await loadDrinkLinkedEntities(drinkId);
              setLinkedScanResults(linked);
            } else {
              setViewedDrinkId(drinkId);
              setScreen("drinkDetail");
            }
          }}
        />
      )}
      {linkedScanResults && (
        <LinkedScanResultsModal
          results={linkedScanResults}
          onClose={() => setLinkedScanResults(null)}
          onSelect={(kind, id) => {
            setLinkedScanResults(null);
            if (kind === "drink") {
              setViewedDrinkId(id);
              setScreen("drinkDetail");
            } else if (kind === "brand") {
              setViewedBrandId(id);
              setScreenBeforeBrandDetail("brandDirectory");
              setScreen("brandDetail");
            } else if (kind === "producer") {
              setViewedBreweryId(id);
              setScreenBeforeBreweryDetail("breweryDirectory");
              setScreen("breweryDetail");
            }
          }}
        />
      )}
      {viewedStoryAuthor && (
        <StoryViewer
          stories={viewedStoryAuthor}
          myUserId={session.user.id}
          onClose={() => setViewedStoryAuthor(null)}
          onChanged={() => setPulseStoriesRefreshKey((k) => k + 1)}
          initialIndex={storyResumeState?.index ?? 0}
          onOpenTag={(entityType, entityId, index) => {
            setStoryResumeState({ stories: viewedStoryAuthor, index });
            setViewedStoryAuthor(null);
            if (entityType === "bibax") {
              openBibaxProfile(entityId);
            } else if (entityType === "venue") {
              setViewedVenueId(entityId);
              setScreen("venueDetail");
            } else if (entityType === "drink") {
              setViewedDrinkId(entityId);
              setScreen("drinkDetail");
            } else if (entityType === "brand") {
              setViewedBrandId(entityId);
              setScreenBeforeBrandDetail("brandDirectory");
              setScreen("brandDetail");
            } else if (entityType === "producer") {
              setViewedBreweryId(entityId);
              setScreenBeforeBreweryDetail("breweryDirectory");
              setScreen("breweryDetail");
            }
          }}
        />
      )}
    </NavigationContext.Provider>
    </CareZeroContext.Provider>
  );
}
