// ============================================================
// Quand la barre d'accès rapide du bas (BottomNav) est masquée (voir App.jsx) : au défilement vers le bas (elle revient dès
// qu'on remonte), pendant une conversation BibaPing, pendant la rédaction d'une publication BibaPulse, et en permanence sur
// certains écrans. La carte commune de BibAtlas (Lieux, Shops, Producteurs) a besoin de toute la hauteur : le cadre de l'élément choisi s'y pose en bas de l'écran.
// Le fil BibaPulse, lui, suit la règle du défilement comme les autres pages (avant le 2026-11-21 il la cachait en permanence).
// BibaCal aussi la cache tant qu'on est en vue Carte (décidé par Mehdi le 2026-12-24) : elle revient en vue Liste.
// Les pages TICKET (BibaRoom : écran « roundTicket » ; BibaRound : sa page « Ticket ») la cachent en permanence (demande de Mehdi, 2026-12-29, 14:46).
// Les jeux de BibaPlay la cachent aussi en permanence (demande de Mehdi, 2026-12-29, 18:33 : « Sur tous les jeux de BibaPlay, tu peux supprimer la barre d'accès rapide. Ça agrandira la surface exploitable de l'écran. ») :
// The Coin Flip, The Lucky Spin, The Dice Roll, The Number Draw, The Fortune Wheel et Predict (sa liste et sa partie). La liste des jeux (écran « games ») la garde.
// ============================================================
export const SCREENS_WITHOUT_BOTTOM_NAV = ["bibaMap", "roundTicket", "coinFlip", "spinWheel", "diceRoll", "numberDraw", "fortuneWheel", "checkers", "bibaNox", "barLife", "predict", "quest", "darts", "pool", "pinball"];

export const screenHidesBottomNav = (screen) => SCREENS_WITHOUT_BOTTOM_NAV.includes(screen);

// Masquée dès qu'une seule de ces raisons s'applique. Rend toujours un vrai booléen.
export const isBottomNavHidden = ({ hiddenByScroll, bibaPingChatOpen, bibaPulseComposing, bibaCalMapOpen = false, bibaRoundTicketOpen = false, screen }) =>
  !!(hiddenByScroll || bibaPingChatOpen || bibaPulseComposing || (screen === "bibaCal" && bibaCalMapOpen) || (screen === "bibaRound" && bibaRoundTicketOpen) || screenHidesBottomNav(screen));
