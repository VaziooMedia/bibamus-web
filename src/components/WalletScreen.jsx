// ============================================================
// BibaPlay : le « FizzWallet », le portefeuille de Fizz (Mehdi, 2026-12-31 ; nom choisi le 2027-01-01). Un seul portefeuille pour tous les jeux : le solde, les checks et notes du jour, les mouvements.
// Règles des gains : docs/JEU-DU-BAR.md. Il sert à créer sa société dans BarLife, à ouvrir des bars et à rembourser la banque. `FizzToken` = l'icône choisie par Mehdi (le jeton avec un F) ; `WalletCard` = la ligne fixe en haut de BibaPlay.
// ============================================================
import React, { useEffect, useState } from "react";
import { thousands } from "../thousands.js";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav, SectionTitle } from "./ui.jsx";
import { BrandWords } from "./BrandWords.jsx";
import { NavIcon } from "./icons.jsx";
import { supabase } from "../supabaseClient.js";
import { loadMyWallet } from "../data/wallet.js";
import { useFizzAmounts } from "../data/fizzAmounts.js";

const fmt = (n) => thousands(n);
const PAGE = 50;
let lastWallet = null; // la dernière lecture de cette session : le solde s'affiche tout de suite au retour
supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") lastWallet = null; // jamais le solde d'un autre compte
});

export function FizzToken({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Fizz" style={{ flexShrink: 0, display: "block" }}>
      <circle cx="12" cy="12" r="11.200" fill={COLORS.amber} />
      <path d="M9.300 18V6.400h6.900M9.300 12h5.600" fill="none" stroke={COLORS.paper} strokeWidth="2.700" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function useWallet() {
  const [wallet, setWallet] = useState(lastWallet);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadMyWallet({ limit: PAGE }).then((w) => {
      if (w) lastWallet = w;
      if (!alive) return;
      if (w) setWallet(w);
      setFailed(!w);
    });
    return () => {
      alive = false;
    };
  }, []);
  return { wallet, failed };
}

// La ligne fixe en haut de BibaPlay. Rien tant que le portefeuille ne se lit pas (script pas lancé, visiteur).
export function WalletCard({ onOpen }) {
  const { wallet } = useWallet();
  if (!wallet) return null;
  return (
    <button type="button" data-wallet-card={wallet.balance} onClick={onOpen} style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", background: COLORS.paper, border: `2px solid ${COLORS.amber}`, borderRadius: "12px", padding: "13px 16px", marginBottom: "16px", cursor: "pointer", textAlign: "left" }}>
      <FizzToken size={26} />
      <span style={{ flex: 1, fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}><BrandWords>FizzWallet</BrandWords></span>
      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "21px", color: COLORS.amber }}>{fmt(wallet.balance)}</span>
    </button>
  );
}

// Le nombre de Fizz dans un coin de l'accueil (idée de Mehdi, 2027-01-02, 10:43) : le jeton et le solde, rien d'autre ; un appui ouvre le FizzWallet. Rien tant que le portefeuille ne se lit pas.
export function WalletChip({ onOpen }) {
  const { wallet } = useWallet();
  if (!wallet) return null;
  return (
    <button
      type="button"
      data-wallet-chip={wallet.balance}
      aria-label="Ouvrir le FizzWallet"
      onClick={onOpen}
      style={{ display: "flex", alignItems: "center", gap: "6px", background: COLORS.paperAlt, border: "none", borderRadius: "999px", padding: "3px 10px 3px 4px", cursor: "pointer", whiteSpace: "nowrap" }}
    >
      <FizzToken size={18} />
      <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "15px", lineHeight: 1, color: COLORS.amber }}>{fmt(wallet.balance)}</span>
    </button>
  );
}

const REASONS = {
  drink_check: "Premier check d'un produit",
  drink_rating: "Première note d'un produit",
  venue_check: "Premier check d'un lieu",
  venue_rating: "Première note d'un lieu",
  drink_recheck: "Check d'un produit déjà connu",
  venue_recheck: "Check d'un lieu déjà connu",
  new_drink: "Nouveau produit validé",
  new_venue: "Nouveau lieu validé",
  new_shop: "Nouveau shop validé",
  report: "Suggestion acceptée",
  collection: "Collection terminée",
  dividend: "Dividendes de ma société",
  game: "Jeu",
  predict: "Bon pronostic",
  predict_duel: "Défi gagné",
  quest_light: "Commune allumée",
  quest_master: "Commune maîtrisée",
  quest_first: "Premier lieu de la commune",
};
function dayText(at) {
  const key = (d) => d.toLocaleDateString("fr-BE");
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key(at) === key(now)) return "Aujourd'hui";
  if (key(at) === key(yesterday)) return "Hier";
  return at.toLocaleDateString("fr-BE", { day: "numeric", month: "long", ...(at.getFullYear() === now.getFullYear() ? null : { year: "numeric" }) });
}

// Le nombre de chaque ligne vient de `useFizzAmounts` (réglé dans la Gestion) ; un gain mis à 0 n'est pas montré.
const GAINS = [
  ["Checks et notes, la première fois", [["Checker un lieu", "venue_check"], ["Checker un produit", "drink_check"], ["Noter un lieu", "venue_rating"], ["Noter un produit", "drink_rating"]]],
  ["Checks suivants", [["Un lieu déjà checké", "venue_recheck"], ["Un produit déjà checké", "drink_recheck"]]],
  ["Contributions à BibAtlas, une fois validées", [["Nouveau produit", "new_drink"], ["Nouveau lieu", "new_venue"], ["Nouveau shop", "new_shop"], ["Suggestion acceptée", "report"]]],
  ["Dividendes de BarLife", [["Par bar ouvert, chaque semaine", "dividend"]]],
  ["Predict",  [["Bon résultat", "predict_result"], ["Score exact, au foot", "predict_exact"], ["Bon écart ou nul, au handball", "predict_gap"], ["Défi gagné", "predict_duel"]]],
  ["BibaQuest", [["Allumer une commune", "quest_light"], ["Maîtriser une commune", "quest_master"], ["Premier lieu d'une commune", "quest_first"]]],
  ["Collections de BarLife", [["Collection terminée", "collection"]]],
];
function GainsSheet({ cap, onClose }) {
  const amounts = useFizzAmounts();
  const groups = GAINS.map(([title, rows], i) => ({ i, title, rows: rows.map(([label, key]) => [label, amounts[key]]).filter(([, n]) => n > 0) })).filter((g) => g.rows.length > 0);
  const text = { fontSize: "13px", lineHeight: 1.5, color: COLORS.inkSoft, margin: "8px 0 20px" };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Gagner des Fizz" data-wallet-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", display: "flex", flexDirection: "column", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px 8px", flexShrink: 0 }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0 }}><BrandWords title>Gagner des Fizz</BrandWords></h2>
          <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <div style={{ overflowY: "auto", overscrollBehavior: "contain", padding: "4px 20px calc(14px + env(safe-area-inset-bottom, 0px))" }}>
          <p data-wallet-source style={{ fontSize: "13.5px", lineHeight: 1.5, color: COLORS.ink, margin: "0 0 18px" }}>
            <BrandWords>
              Contribution à BibAtlas (checks, notes, ajouts de lieux et de produits manquants)
              <br />
              Dividendes de BarLife
            </BrandWords>
          </p>
          {groups.map(({ i, title, rows }) => (
            <div key={title}>
              <SectionTitle>{title}</SectionTitle>
              {rows.map(([label, n]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", padding: "5px 0" }}>
                  <span>{label}</span>
                  <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: COLORS.amber }}>+ {n}</span>
                </div>
              ))}
              <p style={text}>
                {i === 0 ? (
                  <>
                    {cap} Fizz par jour au maximum, de 6 h à 6 h.
                    <br />
                    Tous les types de boissons ont la même valeur.
                  </>
                ) : i === 1 ? (
                  <>
                    Une fois par jour pour chaque lieu et chaque produit.
                    <br />
                    {amounts.recheck_cap} Fizz par jour au maximum, compris dans les {cap}.
                  </>
                ) : i === 2 ? (
                  "Sans maximum par jour."
                ) : i === 3 ? (
                  "À sortir toi-même de ta société, dans BarLife."
                ) : i === 4 ? (
                  `${amounts.predict_week} Fizz par semaine au maximum.`
                ) : i === 5 ? (
                  `${amounts.quest_week} Fizz par semaine au maximum, sans compter les premiers lieux.`
                ) : (
                  "Une collection payée par jour."
                )}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function WalletScreen({ onBack }) {
  const { wallet, failed } = useWallet();
  const [rules, setRules] = useState(false);
  const [older, setOlder] = useState([]);
  const [more, setMore] = useState("idle"); // idle, busy, done
  const small = { fontSize: "13px", color: COLORS.inkSoft };
  const entries = wallet ? [...wallet.entries, ...older] : [];
  const loadMore = async () => {
    setMore("busy");
    const w = await loadMyWallet({ limit: PAGE, offset: entries.length });
    if (!w) return setMore("idle");
    setOlder((list) => [...list, ...w.entries.filter((e) => !entries.some((x) => x.id === e.id))]);
    setMore(w.entries.length < PAGE ? "done" : "idle");
  };
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <BrandWords title>FizzWallet</BrandWords>
        <button type="button" aria-label="Gagner des Fizz" title="Gagner des Fizz" onClick={() => setRules(true)} style={{ background: "none", border: "none", padding: "6px", margin: "-6px -6px -6px 0", cursor: "pointer", display: "flex" }}>
          <NavIcon name="help-circle" size={20} color={COLORS.inkSoft} />
        </button>
      </h1>
      {!wallet ? (
        <p style={{ ...small, textAlign: "center", marginTop: "40px" }}>
          {failed ? (
            <>
              Impossible de lire ton FizzWallet.
              <br />
              Réessaie dans un instant.
            </>
          ) : (
            "Chargement..."
          )}
        </p>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "14px", marginTop: "24px" }}>
            <FizzToken size={48} />
            <span data-wallet-balance={wallet.balance} style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "64px", lineHeight: 1, color: COLORS.amber }}>{fmt(wallet.balance)}</span>
          </div>
          <div style={{ textAlign: "center", fontSize: "16px", fontWeight: 700, marginTop: "6px" }}><BrandWords>Fizz</BrandWords></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13.5px", marginTop: "24px" }}>
            <span>Checks et notes aujourd'hui</span>
            <span data-wallet-today={wallet.today} style={{ fontWeight: 700 }}>
              <span style={{ color: COLORS.amber }}>{wallet.today}</span> / {wallet.cap}
            </span>
          </div>
          <div style={{ height: "8px", borderRadius: "4px", background: COLORS.paperAlt, margin: "7px 0 22px", overflow: "hidden" }}>
            <div style={{ width: `${Math.min(100, (100 * wallet.today) / wallet.cap)}%`, height: "100%", borderRadius: "4px", background: COLORS.amber }} />
          </div>
          {entries.length === 0 && (
            <p style={{ ...small, textAlign: "center", lineHeight: 1.5, margin: "10px 0" }}>
              <BrandWords>
                Rien pour le moment.
                <br />
                Checke un lieu ou un produit pour gagner tes premiers Fizz.
              </BrandWords>
            </p>
          )}
          {entries.map((e) => (
            <div key={e.id} data-wallet-entry={e.reason} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "11px 0", borderTop: `1px solid ${COLORS.paperAlt}` }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "14.5px", fontWeight: 600 }}>{REASONS[e.reason] || "Fizz"}</div>
                <div style={{ ...small, fontSize: "12.5px", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{dayText(e.at)}{e.title ? `, ${e.title}` : ""}</div>
              </div>
              <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "19px", color: e.amount > 0 ? COLORS.amber : COLORS.ink, whiteSpace: "nowrap" }}>{e.amount > 0 ? "+" : "−"} {fmt(Math.abs(e.amount))}</div>
            </div>
          ))}
          {wallet.entries.length === PAGE && more !== "done" && (
            <button type="button" onClick={loadMore} disabled={more === "busy"} style={{ alignSelf: "center", background: "none", border: "none", padding: "14px", color: COLORS.amber, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", cursor: "pointer" }}>Voir plus</button>
          )}
        </>
      )}
      {rules && <GainsSheet cap={wallet ? wallet.cap : 50} onClose={() => setRules(false)} />}
      <div style={{ flex: 1 }} />
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
