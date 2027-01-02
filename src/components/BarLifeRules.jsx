// BarLife : les règles, derrière le « ? » (remaniées le 2027-01-01, 20:39). Cinq parties dans l'ordre où le jeu se découvre, des chapitres fermés qu'on ouvre d'un toucher (un seul à la fois), un interrupteur par partie et un pour tout ouvrir.
// Un texte = une phrase par ligne ; **mot** = en gras. Mots choisis : « caisse » = seulement celle d'un bar, à encaisser ; l'argent = « ta société » ou « ton FizzWallet ». Tous les nombres viennent du code ou de la Gestion.
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { SectionTitle } from "./ui.jsx";
import { BREW_HOURS, PACK_BOOST, RANGE_BOOST, STYLE_BOOST, TAPS } from "../barBeer.js";
import { HOME, MATCH_HOURS, PLAIN, READY, WIN_PCT } from "../barMatch.js";
import { NavIcon } from "./icons.jsx";
import { Switch } from "./CheckersParts.jsx";
import { BrandWords } from "./BrandWords.jsx";
import { thousands } from "../thousands.js";
import { useFizzAmounts } from "../data/fizzAmounts.js";
import { BOOST, CREW, PLACES, POSTS, SELL_DAYS, WALLS_DAY_PCT, WALLS_MAX_PCT } from "../barCity.js";
import { MIN_SHARE } from "../companyLoan.js";
import { ANSWER_HOURS, GUARD_DAYS, SAFE_DAYS, SLOW_PCT } from "../barTrouble.js";
import { CAP_HOURS, CLASSIC_RENT, CROWD_BONUS, EVENT_FACTOR, GAMES_ROOM, HOURS_PER_STAFF, MAX_LEVEL, MENU_POINT, OBJECTS, ROOM_STAFF, RUSH, STAFF, STAFF_BONUS } from "../barLife.js";

const FIRE = "«\u00a0**On\u00a0Fire\u00a0!**\u00a0»";
const pct = (n) => `${n}\u00a0%`;
const MAX_HOURS = CAP_HOURS + HOURS_PER_STAFF * (STAFF.length - 1 + Object.keys(ROOM_STAFF).length);

// Une seule monnaie, deux endroits (Mehdi, 2027-01-01) : côte à côte, mêmes lignes, même ordre.
function TwoBoxes({ lake }) {
  const box = (name, lines) => (
    <div data-bar-box={name} style={{ display: "grid", gridRow: "span 3", gridTemplateRows: "subgrid", alignContent: "start", minWidth: 0, boxSizing: "border-box", background: "#0D1B2A", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px" }}>
      <div style={{ fontWeight: 700, fontSize: "14.5px", lineHeight: 1.3 }}>{name}</div>
      {lines.map(([label, value]) => (
        <div key={label} style={{ fontSize: "13px", lineHeight: 1.4 }}>
          <div style={{ color: COLORS.inkSoft, fontSize: "12px" }}>{label}</div>
          {value}
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 10px", margin: "2px 0 10px" }}>
      {box(<BrandWords>Ton FizzWallet</BrandWords>, [["Se remplit avec", <BrandWords key="a">Tes contributions à BibAtlas et tes dividendes</BrandWords>], ["Sert à", `Créer ta société, ouvrir un bar${lake ? ", entrer dans un bar à trois" : ""}, rembourser la banque`]])}
      {box("Ta société", [["Se remplit avec", "Ce que gagnent tes bars"], ["Sert à", "Acheter, engager, agrandir, payer les imprévus"]])}
    </div>
  );
}

// [partie, [[titre, phrases, avant]]] : `avant` = ce qui se montre au-dessus des phrases.
const book = (a, lake) => [
  ["Pour commencer", [
    ["Le but", [
      "Crée ta société, ouvre ton premier bar, puis ouvres-en d'autres pour grandir et développer ton groupe.",
      "En cas de rentabilité de tes bars, ta société te reversera des dividendes.",
    ]],
    ["Tes Fizz", [
      "Touche le montant en haut pour voir les deux.",
      `Chaque semaine, tu peux te verser **maximum** ${a.dividend} Fizz de dividendes par bar.`,
      "C'est le seul moyen de sortir des Fizz de ta société.",
    ], <TwoBoxes key="boxes" lake={lake} />],
    ["La banque", [
      `Pour ouvrir un bar, tu mets au **minimum** ${pct(100 * MIN_SHARE)} de l'apport et la banque peut prêter le reste.`,
      `Plus elle prête, plus les intérêts montent, jusqu'à ${pct(a.loan_rate)}.`,
      "Tes dividendes la remboursent d'abord.",
      "Rembourse tout avant d'ouvrir un autre bar.",
    ]],
    ["La caisse d'un bar", [
      "Ton bar gagne des Fizz tout seul, même quand l'app est fermée.",
      "Touche « Encaisser » pour les donner à ta société.",
      `Après ${CAP_HOURS} heures, la caisse est pleine et le bar ne gagne plus rien.`,
    ]],
  ]],
  ["Ton premier bar", [
    ["Les objets et le niveau", [
      "Ton bar s'améliore objet par objet : tabourets, tables, pompe, juke-box...",
      "Touche un « + » pour installer un objet.",
      "Une flèche verte apparaît quand tu peux améliorer un objet.",
      "Touche-la pour voir ses infos et l'améliorer.",
      `Un objet va jusqu'au niveau ${MAX_LEVEL}, et chaque niveau rapporte plus par heure.`,
      `Il y a ${OBJECTS.filter((o) => !o.room).length} objets dans le Bar, dans l'ordre que tu veux.`,
      "Ton bar gagne un niveau toutes les 3 améliorations.",
    ]],
    ["L'équipe", [
      "Tu commences avec un barman.",
      `Tu peux engager une barmaid au niveau ${STAFF[1].level} et un serveur au niveau ${STAFF[2].level}.`,
      `La Terrasse a sa serveuse (niveau ${ROOM_STAFF.terrace.level}) et la Cuisine son cuisinier (niveau ${ROOM_STAFF.kitchen.level}).`,
      `Chaque personne engagée fait vendre ${pct(STAFF_BONUS * 100)} de plus et fait tourner la caisse ${HOURS_PER_STAFF} heures de plus, jusqu'à ${MAX_HOURS} heures.`,
      "Les salaires sont déjà retirés du montant par heure affiché en haut.",
      "Tu donnes un prénom à chaque personne en l'engageant.",
      "Il ne change plus ensuite.",
    ]],
    ["Les jeux", [
      `Chaque jeu rapporte et fait vendre ${pct(Math.round(CROWD_BONUS * 100))} de plus au bar, fléchettes comprises.`,
      `Au niveau ${GAMES_ROOM.level}, ouvre la Salle de jeux depuis le Plan pour ${thousands(GAMES_ROOM.price)} Fizz.`,
      "Tu y installes un kicker, un flipper, un billard et une borne d'arcade.",
    ]],
    ["La Terrasse et la Cuisine", [
      "Ces deux pièces s'ouvrent depuis le Plan.",
      `La Terrasse coûte ${thousands(a.price_terrace)} Fizz, la Cuisine ${thousands(a.price_kitchen)}.`,
    ]],
    ["La carte des boissons", [
      "Les vraies boissons que tu checkes dans Bibamus entrent toutes seules à la carte de ton premier bar.",
      "Chaque boisson peut avoir 3 points : checkée, notée, ajoutée à BibAtlas par toi.",
      "Si elle existait déjà, une de tes suggestions acceptées donne aussi le troisième point.",
      `${1 / MENU_POINT} points rapportent 1 Fizz de plus par heure à ta société.`,
      `**Exemple :** 12 boissons checkées, dont 8 notées, font 20 points, donc ${20 * MENU_POINT} Fizz de plus par heure.`,
      "La carte rapporte au maximum autant que les ventes de ton bar : améliore-le pour en profiter.",
      "Tous les types de boissons ont la même valeur.",
    ]],
    ...(a.collection > 0 ? [["Les collections", [
      "Une collection est un objectif à atteindre, par exemple checker 10 softs et eaux.",
      `Terminée, elle te donne ${a.collection} Fizz dans ton FizzWallet.`,
      "Une seule collection est payée par jour, la suivante arrive le lendemain.",
    ]]] : []),
  ]],
  ["Jour après jour", [
    ["La décision du jour", [
      "Chaque jour, un de tes bars te demande de choisir entre deux possibilités.",
      "L'une est sûre.",
      "L'autre est risquée : elle peut rapporter plus, ou te coûter des Fizz.",
      "Tu la trouves dans la Ville.",
    ]],
    ["Les imprévus", [
      "Bagarre, panne, facture : deux ou trois par semaine, et un peu plus avec plusieurs bars.",
      `Tu peux payer, ou ne rien faire et vendre ${pct(SLOW_PCT)} de moins pendant un jour.`,
      `Sans réponse après ${ANSWER_HOURS} heures, c'est comme ne rien faire.`,
      `Une protection évite certains imprévus dans tous tes bars pendant ${GUARD_DAYS} jours.`,
      `Jamais plus d'un à la fois, et aucun les ${SAFE_DAYS} premiers jours.`,
    ]],
    ["Le coup de feu", [
      `Tes ventes doublent pendant ${RUSH.hours} heures, pour le prix de ${RUSH.price} heures de ventes.`,
      "Une fois par jour, même si ta caisse est pleine.",
    ]],
    ["Les événements BibaCal", [
      "Quand tu participes physiquement à un événement réel présent sur BibaCal, ton bar BarLife se remplit également dans le jeu, durant l'événement réel.",
      `Événement privé : réponds ${FIRE} si tu y vas, et tes ventes sont multipliées par ${EVENT_FACTOR.private}.`,
      `Il compte à partir de 3 personnes ${FIRE}.`,
      `Événement public : réponds ${FIRE} et checke le lieu une fois sur place, et tes ventes sont multipliées par ${EVENT_FACTOR.public}.`,
      "Le gain s'encaisse à la fin, même si ta caisse est pleine.",
      "Un seul événement par jour, pour 8 heures au maximum.",
    ]],
  ]],
  ["Ta ville", [
    ["Ouvrir d'autres bars", [
      `Ton premier bar est dans la Vieille Ville, avec un petit loyer de ${CLASSIC_RENT} Fizz par heure.`,
      "Dans chaque quartier libre, tu peux ouvrir un bar à thème.",
      "Chaque quartier a son public et son loyer, chaque thème a ses frais : choisis bien.",
      "Un bar mal placé ou mal équipé perd des Fizz.",
      "Chaque bar coûte plus cher que le précédent.",
      "Au troisième bar, ta société devient un groupe.",
    ]],
    ["Les bars à thème", [
      `Un bar à thème a ${PLACES} places : à toi de choisir tes objets.`,
      `Un objet du thème, ou qui plaît au public du quartier, rapporte ${pct(100 * BOOST)} de plus.`,
      "Un objet se revend à la moitié de son prix.",
      `Touche le comptoir pour engager ${POSTS} personnes parmi ${Object.keys(CREW).length} profils.`,
      "Une personne s'engage seulement si elle rapporte plus que son salaire.",
    ]],
    ["Louer ou acheter", [
      "Achète les murs d'un bar et tu ne paies plus son loyer.",
      "Tu peux louer d'abord et acheter plus tard, aussi pour ton premier bar.",
      `Les murs prennent ${pct(WALLS_DAY_PCT)} par jour, jusqu'à ${pct(WALLS_MAX_PCT)} de plus, et se revendent avec le bar.`,
      "C'est un placement sûr, mais un bon objet rapporte plus vite.",
    ]],
    ["Les matchs du Stade", [
      "Le Stade ouvre quand ta société devient un groupe.",
      `Deux matchs par semaine, de ${MATCH_HOURS} heures chacun : le mercredi à 20 h et le samedi à 18 h.`,
      `Pendant un match, les ventes de ton bar du Stade sont multipliées par ${PLAIN}.`,
      `Si tu l'as préparé avant le coup d'envoi, elles sont multipliées par ${READY}.`,
      `Une victoire de ${HOME.name} ajoute ${pct(WIN_PCT)} au gain du match.`,
      `Tu peux aussi choisir un vrai club : ses matchs remplacent ceux de ${HOME.name}, deux par semaine au maximum.`,
      "Le club se change entre deux matchs.",
      "Le gain s'encaisse à la fin, même si la caisse du bar est pleine.",
    ]],
    ["Ta propre bière", [
      "Quand ta société devient un groupe, crée ta bière : un nom, un style, une étiquette.",
      "Chaque style plaît à certains clients : un bar où ils viennent en vend " + pct(100 * STYLE_BOOST) + " de plus.",
      `La canette ou la bouteille ajoute ${pct(100 * PACK_BOOST)} auprès de ses amateurs.`,
      `Un brassin se paie d'avance et met ${BREW_HOURS} heures à être prêt.`,
      "Il se vend ensuite tout seul dans tous tes bars, sauf au bar à trois.",
      `Chaque style en plus ajoute ${pct(100 * RANGE_BOOST)} aux prochains brassins de toute la gamme.`,
      `${TAPS} styles au maximum en même temps, en cuve ou en vente.`,
      "L'étiquette se redessine quand tu veux, le nom ne change plus.",
    ]],
    ["Vendre un bar", [
      `Un bar se vend après ${SELL_DAYS} jours d'ouverture.`,
      "Avec de bons choix, il vaut plus que ce qu'il a coûté.",
      "Ton premier bar prend de la valeur chaque jour.",
      "Tu gardes toujours au moins un bar.",
    ]],
  ]],
  ["Avec tes Bibax", [
    ["Les visites", [
      "Depuis la Ville, visite les bars de tes Bibax et regarde leurs choix.",
      "Ils peuvent visiter les tiens, sans voir tes Fizz ni les prénoms de ton équipe.",
      "Laisse un pourboire par jour à chaque Bibax : il est offert par le jeu.",
      "Un pourboire reçu vaut une heure de gain de tes bars, 5 par jour au maximum.",
    ]],
    ...(lake ? [["Le bar à trois", [
      "Sur le Lac, ouvre un bar avec deux de tes Bibax.",
      "Chacun met le même apport, et le bar a ses propres Fizz.",
      "Chacun peut encaisser et améliorer un objet, le reste se vote.",
      "Deux voix suffisent.",
      "Après 24 heures, les votes reçus décident, et à égalité le premier l'emporte.",
      "Si tu pars, le bar te paie ta part, ou il est vendu et les Fizz partagés.",
    ]]] : []),
  ]],
];

const Text = ({ lines, before }) => (
  <div data-rule-text style={{ fontSize: "13.5px", lineHeight: 1.5 }}>
    {before}
    {lines.map((l, k) => <Fragment key={l}>{k > 0 && <br />}<BrandWords>{l.split("**").map((x, n) => (n % 2 ? <strong key={n} style={{ fontWeight: 700 }}>{x}</strong> : <Fragment key={n}>{x}</Fragment>))}</BrandWords></Fragment>)}
  </div>
);
const Title = ({ children }) => <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0, display: "flex", alignItems: "center", gap: "10px", flex: 1 }}><span aria-hidden="true" style={{ width: "4px", height: "18px", borderRadius: "2px", background: COLORS.amber }} /><span><BrandWords title>{children}</BrandWords></span></h2>;

// Le petit « ? » posé là où la question se pose (idée de Mehdi, 2027-01-01, 22:17) : il montre ce chapitre-là des règles, et rien d'autre. Un seul texte pour les deux endroits.
export function Help({ about, size = 17 }) {
  const [open, setOpen] = useState(false);
  const amounts = useFizzAmounts();
  const chapter = open && book(amounts, true).flatMap(([, chapters]) => chapters).find(([title]) => title === about);
  return (
    <>
      <button type="button" data-help={about} aria-label={`Aide : ${about}`} onClick={(e) => { e.stopPropagation(); setOpen(true); }} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "inline-flex", flexShrink: 0, verticalAlign: "middle" }}>
        <NavIcon name="help-circle" size={size} color={COLORS.inkSoft} />
      </button>
      {chapter && createPortal(
        <div onClick={(e) => { e.stopPropagation(); setOpen(false); }} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 70, display: "flex", alignItems: "flex-end", justifyContent: "center", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}>
          <div role="dialog" aria-label={about} data-help-sheet onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", overflowY: "auto", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "14px 20px calc(24px + env(safe-area-inset-bottom, 0px))" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: "12px" }}>
              <Title>{about}</Title>
              <button type="button" aria-label="Fermer l'aide" onClick={() => setOpen(false)} style={{ background: "none", border: "none", padding: "6px", marginRight: "-6px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
            </div>
            <Text lines={chapter[1]} before={chapter[2]} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export function RulesSheet({ onClose, lake }) {
  const parts = book(useFizzAmounts(), lake);
  const titles = parts.flatMap(([, chapters]) => chapters.map(([title]) => title));
  const [opened, setOpened] = useState(["Le but"]); // un chapitre à la fois, sauf avec les interrupteurs
  const last = opened.length > 1 ? null : opened[0];
  const isOn = (list) => list.every((t) => opened.includes(t));
  const flip = (list) => setOpened(isOn(list) ? opened.filter((t) => !list.includes(t)) : [...new Set([...opened, ...list])]);
  const tap = (title) => setOpened((list) => (list.includes(title) ? list.filter((t) => t !== title) : list.length > 1 ? [...list, title] : [title]));
  const row = useRef(null);
  useEffect(() => {
    if (row.current) row.current.scrollIntoView({ block: "nearest" }); // le chapitre du dessus vient de se fermer : garder celui-ci sous les yeux
  }, [last]);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Comment jouer" data-bar-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", height: "90dvh", display: "flex", flexDirection: "column", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px 8px", flexShrink: 0 }}>
          <Title>Comment jouer</Title>
          <span data-rules-all style={{ display: "flex", marginRight: "12px" }}><Switch on={isOn(titles)} onClick={() => flip(titles)} label="Ouvrir toutes les sections" /></span>
          <button type="button" aria-label="Fermer les règles" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <div style={{ overflowY: "auto", overscrollBehavior: "contain", padding: "4px 20px calc(14px + env(safe-area-inset-bottom, 0px))" }}>
          {parts.map(([part, chapters]) => {
            const own = chapters.map(([title]) => title);
            return (
            <div key={part} style={{ marginBottom: "18px" }}>
              <div data-rules-part={part} onClick={() => flip(own)} style={{ cursor: "pointer" }}>
                <SectionTitle>
                  <span style={{ flex: 1 }}>{part}</span>
                  <span style={{ display: "flex", transform: "scale(0.8)", margin: "-2px -6px -2px 0" }}><Switch on={isOn(own)} label={`Ouvrir la section ${part}`} /></span>
                </SectionTitle>
              </div>
              {chapters.map(([title, lines, before], i) => (
                <div key={title} ref={last === title ? row : null} style={{ borderTop: i ? `1px solid ${COLORS.paperAlt}` : "none" }}>
                  <button type="button" data-rule={title} aria-expanded={opened.includes(title)} onClick={() => tap(title)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", width: "100%", background: "none", border: "none", padding: "11px 2px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 600, fontSize: "15px", textAlign: "left", cursor: "pointer" }}>
                    <span><BrandWords title>{title}</BrandWords></span>
                    <span style={{ display: "flex", flexShrink: 0, transform: opened.includes(title) ? "rotate(-90deg)" : "rotate(90deg)" }}><NavIcon name="chevron-right" size={16} color={opened.includes(title) ? COLORS.amber : COLORS.inkSoft} /></span>
                  </button>
                  {opened.includes(title) && (
                    <div style={{ padding: "0 2px 14px" }}><Text lines={lines} before={before} /></div>
                  )}
                </div>
              ))}
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
