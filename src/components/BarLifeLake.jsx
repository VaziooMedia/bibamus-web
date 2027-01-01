// BarLife, le bar commun à trois associés : l'invitation (LakePanel, dans la ville), puis le bar et ses votes (LakeBar). Données et calcul : le serveur (src/data/lake.js).
import { useEffect, useState } from "react";
import { COLORS } from "../constants.js";
import { thousands } from "../thousands.js";
import { NavIcon } from "./icons.jsx";
import { Help } from "./BarLifeRules.jsx";
import { EntityAvatar, PrimaryButton } from "./ui.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { loadMyBibaxOrNull } from "../data/sharedDirectories.js";
import { BarEffects, Dots, GuardList, LOSS, signed, FIT_TEXT, ItemCard, MoneyButton, QuietButton, SKILL, ThemeIcon, ThemeScene, why } from "./BarLifeCity.jsx";
import { BET, BOOST_HOURS, BOOST_PCT, CASH_HOURS, LONGER_HOURS, RENOWN_PCT } from "../barDaily.js";
import { GUARD, GUARD_DAYS, SLOW_HOURS, SLOW_PCT, TROUBLE } from "../barTrouble.js";
import { CITY_MAX_LEVEL, CITY_OBJECT, CREW, CREW_IDS, LAKE, POSTS, THEME, THEMES, barFull, barHourly, barPending, barRate, catalogue, cityLevel, crewSales, daysToSell, hiredIn, itemPrice, itemRefund, itemSales, roleName, startRate } from "../barCity.js";

const NAVY = "#0D1B2A";
const YELLOW = COLORS.bobYellow; // « en attente »
const GREEN = COLORS.amber;
const fmt = (n) => thousands(Math.floor(n));
const small = { fontSize: "13px", color: COLORS.inkSoft };
const card = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 14px", marginBottom: "8px" };
const nameOf = (people, id) => (people[id] && people[id].name) || "Un Bibax";
const Face = ({ people, id, size = 34 }) => <EntityAvatar photoUrl={people[id] && people[id].avatarUrl} size={size} />;
const Faces = ({ people, ids, size = 28 }) => <span style={{ display: "inline-flex", flexShrink: 0 }}>{ids.map((id, i) => <span key={id} style={{ marginLeft: i ? "-8px" : 0 }}><Face people={people} id={id} size={size} /></span>)}</span>;
export const openVotes = (view, me) => (view && view.bar ? view.bar.votes.filter((v) => !v.ballots[me]).length : 0);

// Mes Bibax à inviter : `count` personnes à choisir. `skip` : ceux qui sont déjà dans l'association.
function BibaxPicker({ count, skip, onDone, busy }) {
  const [list, setList] = useState(null); // null : chargement ; "error" : lecture impossible
  const [picked, setPicked] = useState([]);
  useEffect(() => {
    let alive = true;
    loadMyBibaxOrNull().then((rows) => alive && setList(rows === null ? "error" : rows.filter((b) => b.userId && !skip.includes(b.userId))));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const note = (text) => <p style={{ ...small, textAlign: "center", margin: "12px 0" }}>{text}</p>;
  if (list === null) return note("Chargement...");
  if (list === "error") return note("Impossible de charger tes Bibax");
  if (list.length < count) return note(count > 1 ? "Il te faut au moins deux Bibax pour t'associer" : "Tu n'as pas d'autre Bibax à inviter");
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < count ? [...p, id] : [...p.slice(1), id]));
  return (
    <div data-lake-picker>
      <div style={{ maxHeight: "260px", overflowY: "auto", ...card, padding: "2px 14px" }}>
        {list.map((b, i) => {
          const on = picked.includes(b.userId);
          return (
            <button key={b.userId} type="button" data-lake-friend={b.userId} aria-pressed={on} onClick={() => toggle(b.userId)} style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "none", border: "none", borderTop: i ? `1px solid ${COLORS.paperAlt}` : "none", padding: "9px 0", cursor: "pointer", textAlign: "left", color: COLORS.ink }}>
              <EntityAvatar photoUrl={b.avatarUrl} size={34} />
              <span style={{ flex: 1, minWidth: 0, fontSize: "14px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[b.name, b.lastName].filter(Boolean).join(" ") || "Un Bibax"}</span>
              <NavIcon name={on ? "check" : "plus"} size={18} color={on ? GREEN : COLORS.inkSoft} />
            </button>
          );
        })}
      </div>
      <PrimaryButton disabled={busy || picked.length < count} onClick={() => onDone(picked)} style={{ width: "100%" }}>{count > 1 ? `Inviter (${picked.length} / ${count})` : "Inviter"}</PrimaryButton>
    </div>
  );
}
function Stake({ caps, fizz }) {
  return (
    <div data-lake-stake={caps} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", margin: "4px 0 12px", fontWeight: 700, fontSize: "14.5px" }}>
      {[["Ta société", caps], ["Toi", fizz]].filter(([, n]) => n > 0).map(([who, n]) => (
        <span key={who} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>{who}<span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "17px", color: GREEN }}><Fizz n={n} /></span></span>
      ))}
    </div>
  );
}
const STATE = { ready: ["Prêt", GREEN], invited: ["En attente", YELLOW], declined: ["A refusé", COLORS.pinkFluo], active: ["", GREEN] };
const PartnerRow = ({ people, id, me, note, children }) => (
  <div data-lake-partner={id} style={{ ...card, display: "flex", alignItems: "center", gap: "12px" }}>
    <Face people={people} id={id} />
    <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "14.5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{id === me ? "Toi" : nameOf(people, id)}</span>
    {note}
    {children}
  </div>
);

// Le Lac dans la ville. `act(nom, ...)` lance une action et montre l'erreur s'il y en a une ; `onName` demande le nom du bar.
export function LakePanel({ view, people, me, act, busy, onEnter, onName }) {
  const [picking, setPicking] = useState(false);
  const { bar, invitations, stake } = view;
  const title = (name, text, side) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: "16px", display: "flex", alignItems: "center", gap: "8px" }}>{name}</div>
        <div style={{ ...small, marginTop: "2px" }}>{text}</div>
      </div>
      {side}
    </div>
  );
  if (bar && bar.status === "open") {
    const waiting = openVotes(view, me);
    return (
      <div>
        {title(bar.name, bar.b ? barRate(bar.b) < 0 ? `Perd ${fmt(-barRate(bar.b))} Fizz par heure` : `Rapporte ${fmt(barRate(bar.b))} Fizz par heure` : "Il reste à choisir son thème", <Faces people={people} ids={bar.partners.filter((p) => p.state === "active").map((p) => p.id)} />)}
        <PrimaryButton onClick={onEnter} style={{ width: "100%" }}><span data-lake-enter>Entrer{waiting > 0 && <span style={{ background: COLORS.pinkFluo, color: "#fff", borderRadius: "99px", padding: "3px 9px", fontSize: "12px", marginLeft: "8px" }}>{waiting} vote{waiting > 1 ? "s" : ""}</span>}</span></PrimaryButton>
      </div>
    );
  }
  if (bar) {
    const live = bar.partners.filter((p) => p.state !== "declined");
    return (
      <div>
        {title(bar.name, "Le bar ouvre quand vous êtes prêts tous les trois")}
        {bar.partners.map((p) => <PartnerRow key={p.id} people={people} id={p.id} me={me} note={<span style={{ fontSize: "13px", fontWeight: 700, color: STATE[p.state][1] }}>{STATE[p.state][0]}</span>} />)}
        {live.length < 3 && (picking ? <BibaxPicker count={1} skip={bar.partners.map((p) => p.id)} busy={busy} onDone={async ([id]) => (await act("invite", id)) && setPicking(false)} /> : <PrimaryButton onClick={() => setPicking(true)} style={{ width: "100%" }}><span data-lake-again>Inviter quelqu'un d'autre</span></PrimaryButton>)}
        <QuietButton data-lake-cancel disabled={busy} onClick={async () => (await askConfirm({ title: bar.mine ? "Annuler cette association ?" : "Retirer ton accord ?", message: "Aucun apport n'a encore été retiré.", confirmLabel: bar.mine ? "Annuler l'association" : "Retirer mon accord" })) && act("cancel")}>{bar.mine ? "Annuler" : "Retirer mon accord"}</QuietButton>
      </div>
    );
  }
  return (
    <div>
      {invitations.map((i) => (
        <div key={i.id} data-lake-invitation={i.id} style={{ ...card, padding: "12px 14px" }}>
          {title(i.name, i.open ? "Une place d'associé se libère" : `${nameOf(people, i.by)} t'invite à t'associer`, <Faces people={people} ids={i.partners || []} />)}
          <Stake caps={i.caps} fizz={i.fizz} />
          <div style={{ display: "flex", gap: "10px" }}>
            <QuietButton disabled={busy} onClick={() => act("answer", i.id, false)} style={{ marginTop: 0 }}>Refuser</QuietButton>
            <PrimaryButton disabled={busy} onClick={() => act("answer", i.id, true)} style={{ width: "100%" }}><span data-lake-accept>Accepter</span></PrimaryButton>
          </div>
        </div>
      ))}
      {title(<>Un bar à trois<Help about="Le bar à trois" /></>, "Une caisse commune, et chaque grande décision est votée")}
      <Stake caps={stake.caps} fizz={stake.fizz} />
      {picking ? <BibaxPicker count={2} skip={[me]} busy={busy} onDone={onName} /> : <PrimaryButton onClick={() => setPicking(true)} style={{ width: "100%" }}><span data-lake-start>Choisir deux Bibax</span></PrimaryButton>}
    </div>
  );
}

// ---- Les votes ----
// Ce qu'un choix veut dire : [titre, détail].
function describe(x, bar) {
  const { b, cash } = bar;
  const n = bar.partners.filter((p) => p.state === "active").length || 1;
  const price = (v) => `${fmt(v)} Fizz`;
  const loss = (text) => <span style={{ color: LOSS }}>{text}</span>;
  if (x.t === "pay") return [x.label, <>{loss(`− ${price(x.cost)}`)}{cash < x.cost && <span style={{ display: "block", fontWeight: 600 }}>Il manque {price(x.cost - cash)}</span>}</>];
  if (x.t === "skip") return [x.label, loss(`− ${SLOW_PCT} % de ventes pendant ${SLOW_HOURS} h`)];
  if (x.t === "bet") return [x.label, b && <>{BET.chance * 10} chances sur 10 : + {price(BET.win * barHourly(b))}<span style={{ display: "block", color: LOSS, marginTop: "2px" }}>Sinon : − {price(BET.lose * barHourly(b))}</span></>];
  if (x.t === "guard") return [`${GUARD[x.id].name}, ${GUARD_DAYS} jours`, `${price(bar.guard_price)}, évite : ${GUARD[x.id].text.toLowerCase()}`];
  if (x.label) return [x.label, x.t === "cash" ? `+ ${fmt(CASH_HOURS * barHourly(b))} Fizz dans la caisse commune` : x.t === "boost" ? `+ ${BOOST_PCT} % de ventes pendant ${BOOST_HOURS} h` : x.t === "longer" ? `La caisse tourne ${LONGER_HOURS} h de plus, une fois` : `+ ${RENOWN_PCT} % sur le prix du bar, pour toujours`];
  if (x.t === "theme") return [THEME[x.id].name, `${price(LAKE.prices[x.id])}, ${FIT_TEXT[LAKE.fits[x.id]]}`];
  if (x.t === "item") return [`Installer ${CITY_OBJECT[x.id].name}`, b ? `${price(itemPrice({ ...b, levels: { ...b.levels, [x.id]: 0 } }, x.id))}, + ${fmt(itemSales(b, x.id, 1))} par heure` : ""];
  if (x.t === "sellitem") return [`Revendre ${CITY_OBJECT[x.id].name}`, b && b.levels[x.id] ? `+ ${price(itemRefund(b, x.id))} dans la caisse commune` : ""];
  if (x.t === "hire") return [`Engager : ${roleName(b ? b.theme : "beer", x.id)}`, `${price(CREW[x.id].price)}, coûte ${CREW[x.id].wage} par heure`];
  if (x.t === "dismiss") return [`Se séparer : ${roleName(b ? b.theme : "beer", x.id)}`, "Son poste redevient libre"];
  if (x.t === "share") return ["Partager la caisse", `${price(cash / n)} chacun`];
  if (x.t === "sell") return ["Vendre le bar", `${price((cash + bar.worth) / n)} chacun`];
  return ["Ne rien changer", ""];
}
// Une ligne des derniers votes : [texte, montant ou null].
function outcome(h, bar) {
  if (h.kind === "trouble") return [(TROUBLE[h.a.id] || { name: "Imprévu" }).name, h.status === "shield" ? <span style={{ color: GREEN }}>évité</span> : <span style={{ color: LOSS }}>{h.status === "a" ? <Fizz n={h.a.cost} size={14} sign="−" /> : `− ${SLOW_PCT} % de ventes`}</span>];
  if (h.result) return [h.result.text, <span key="n" style={{ color: h.result.win ? GREEN : LOSS }}><Fizz n={h.result.n} size={14} sign={h.result.win ? "+" : "−"} /></span>];
  return [RESULT[h.status] || describe(h[h.status], bar)[0], null];
}
const RESULT = { none: "Personne n'a voté", failed: "Plus possible au moment du vote" };
function VoteCard({ vote, bar, people, me, now, act, busy }) {
  const left = Math.max(0, Math.ceil((vote.ends - now) / 3600000));
  return (
    <div data-lake-vote={vote.kind} style={{ background: COLORS.surface, border: `2px solid ${vote.ballots[me] ? COLORS.paperAlt : COLORS.pinkFluo}`, borderRadius: "14px", padding: "12px 14px 6px", marginBottom: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "13px", marginBottom: "8px" }}>
        <span style={{ fontWeight: 700, color: vote.kind === "trouble" ? LOSS : GREEN, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{vote.kind === "trouble" ? "Imprévu" : vote.kind === "daily" ? "Décision du jour" : vote.by === me ? "Ta proposition" : `${nameOf(people, vote.by)} propose`}</span>
        <span style={{ color: COLORS.inkSoft, whiteSpace: "nowrap" }}>encore {left} h</span>
      </div>
      {vote.title && <div style={{ fontWeight: 700, fontSize: "15px", lineHeight: 1.35, marginBottom: "10px" }}>{vote.title}</div>}
      {["a", "b"].map((c) => {
        const [text, detail] = describe(vote[c], bar);
        const mine = vote.ballots[me] === c;
        return (
          <button key={c} type="button" data-lake-choice={c} aria-pressed={mine} disabled={busy} onClick={() => !mine && act("vote", vote.id, c)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", width: "100%", boxSizing: "border-box", textAlign: "left", background: NAVY, border: `2px solid ${mine ? GREEN : COLORS.paperAlt}`, borderRadius: "10px", padding: "10px 12px", marginBottom: "8px", minHeight: "48px", cursor: mine ? "default" : "pointer", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: "14.5px" }}>{text}</span>
              {detail && <span style={{ display: "block", fontSize: "13px", color: GREEN, marginTop: "3px" }}>{detail}</span>}
            </span>
            <Faces people={people} ids={Object.keys(vote.ballots).filter((id) => vote.ballots[id] === c)} />
          </button>
        );
      })}
    </div>
  );
}

// ---- Le bar ----
export function LakeBar({ view, people, me, now, tab, act, busy }) {
  const { bar } = view;
  const { b, cash } = bar;
  const [slot, setSlot] = useState(null);
  const [team, setTeam] = useState(false);
  const [picks, setPicks] = useState([]);
  const [inviting, setInviting] = useState(false);
  const partners = bar.partners.filter((p) => p.state === "active");
  const invited = bar.partners.filter((p) => p.state === "invited");
  const voting = bar.votes.some((v) => v.kind === "proposal");
  const reset = () => {
    setSlot(null);
    setTeam(false);
    setPicks([]);
  };
  const propose = async (a, c) => (await act("propose", a, c)) && reset();
  const togglePick = (id) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));
  const proposal = (label, a, c, disabled) => (
    <PrimaryButton disabled={busy || voting || disabled} onClick={() => propose(a, c)} style={{ width: "100%" }}><span data-lake-propose>{voting ? "Un vote est déjà en cours" : label}</span></PrimaryButton>
  );
  const votes = bar.votes.map((v) => <VoteCard key={v.id} vote={v} bar={bar} people={people} me={me} now={now} act={act} busy={busy} />);

  if (tab === "partners") {
    const early = b ? daysToSell(b.opened, now) : 0;
    const total = cash + bar.worth;
    return (
      <div style={{ paddingTop: "14px" }}>
        {bar.partners.filter((p) => p.state !== "declined").map((p) => <PartnerRow key={p.id} people={people} id={p.id} me={me} note={p.state === "invited" ? <span style={{ fontSize: "13px", fontWeight: 700, color: GREEN }}>En attente</span> : p.out > 0 ? <span style={{ ...small, textAlign: "right" }}>a reçu <span style={{ color: GREEN, fontWeight: 700 }}><Fizz n={p.out} size={14} /></span></span> : null} />)}
        {partners.length + invited.length < 3 && (inviting ? <BibaxPicker count={1} skip={bar.partners.filter((p) => p.state !== "declined").map((p) => p.id)} busy={busy} onDone={async ([id]) => (await act("invite", id)) && setInviting(false)} /> : <PrimaryButton onClick={() => setInviting(true)} style={{ width: "100%", marginBottom: "8px" }}><span data-lake-replace>Inviter un associé</span></PrimaryButton>)}
        <div style={{ display: "flex", justifyContent: "space-between", padding: "14px 2px 4px", fontSize: "14.5px", fontWeight: 700 }}><span>Prix du bar</span><span style={{ color: GREEN }}><Fizz n={bar.worth} /></span></div>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 2px 14px", fontSize: "14.5px", fontWeight: 700 }}><span>Ta part, caisse comprise</span><span style={{ color: GREEN }}><Fizz n={total / partners.length} /></span></div>
        {b && (early > 0 ? <QuietButton disabled>Vendre ou partir dans {early} jour{early > 1 ? "s" : ""}</QuietButton> : (
          <>
            {proposal("Proposer de vendre le bar", { t: "sell" })}
            <QuietButton data-lake-leave disabled={busy} onClick={async () => (await askConfirm({ title: "Quitter l'association ?", message: partners.length > 2 && total / partners.length <= cash ? `La caisse commune te paie ta part, ${fmt(total / partners.length)} Fizz.\nTes associés gardent le bar.` : `La caisse commune ne suffit pas pour te payer.\nLe bar sera vendu et l'argent partagé, environ ${fmt(total / partners.length)} Fizz chacun.`, confirmLabel: "Quitter" })) && act("leave")}>Quitter l'association</QuietButton>
          </>
        ))}
        {bar.history.length > 0 && <div style={{ fontWeight: 700, fontSize: "14.5px", margin: "22px 0 6px" }}>Derniers votes</div>}
        {bar.history.map((h) => (
          <div key={h.id} data-lake-history={h.status} style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "7px 0", borderTop: `1px solid ${COLORS.paperAlt}`, fontSize: "13.5px" }}>
            <span style={{ minWidth: 0 }}>
              {outcome(h, bar)[0]}
              <span style={{ display: "block", ...small, fontSize: "12.5px", marginTop: "1px" }}>{new Date(h.at).toLocaleDateString("fr-BE", { day: "numeric", month: "long" })}</span>
            </span>
            <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{outcome(h, bar)[1]}</span>
          </div>
        ))}
      </div>
    );
  }
  if (!b) {
    return (
      <div style={{ paddingTop: "14px" }}>
        {votes.length > 0 ? votes : (
          <>
            <div style={{ fontWeight: 700, fontSize: "16px" }}>Quel thème pour votre bar ?</div>
            <div style={{ ...small, margin: "2px 0 12px" }}>Choisis-en deux, vous voterez à trois</div>
            {THEMES.map((t) => {
              const on = picks.includes(t.id);
              return (
                <button key={t.id} type="button" data-lake-theme={t.id} aria-pressed={on} onClick={() => togglePick(t.id)} style={{ ...card, width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "14px", borderColor: on ? GREEN : COLORS.paperAlt, color: COLORS.ink, cursor: "pointer", textAlign: "left", fontFamily: "'Work Sans', sans-serif" }}>
                  <ThemeIcon id={t.id} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: "15px", marginBottom: "5px" }}>{t.name}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", ...small, fontSize: "12.5px" }}><Dots n={LAKE.fits[t.id]} max={3} label={FIT_TEXT[LAKE.fits[t.id]]} />{FIT_TEXT[LAKE.fits[t.id]]}</span>
                    <span style={{ display: "block", ...small, fontSize: "12.5px", marginTop: "4px", whiteSpace: "nowrap", color: startRate(t.id, "lake") < 0 ? LOSS : COLORS.inkSoft }}>Vide : {signed(startRate(t.id, "lake"))} Fizz / h</span>
                  </span>
                  <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: GREEN }}><Fizz n={LAKE.prices[t.id]} /></span>
                </button>
              );
            })}
            {proposal("Proposer au vote", { t: "theme", id: picks[0] }, { t: "theme", id: picks[1] }, picks.length < 2)}
          </>
        )}
      </div>
    );
  }
  const id = slot === null ? null : b.slots[slot];
  const price = id ? itemPrice(b, id) : null;
  const lvl = id ? cityLevel(b, id) : 0;
  const pending = barPending(b, now);
  const full = barFull(b, now);
  return (
    <>
      <div style={{ margin: "0 -20px" }}><ThemeScene b={b} cash={cash} slot={slot} team={team} onTeam={() => { setSlot(null); setPicks([]); setTeam(!team); }} onSlot={(i) => { setTeam(false); setPicks([]); setSlot(slot === i ? null : i); }} /></div>
      <div style={{ minHeight: "122px", paddingTop: "14px" }}>
        {team ? (
          <>
            {CREW_IDS.map((r) => {
              const here = hiredIn(b).includes(r);
              const profit = crewSales(b, r) - CREW[r].wage;
              const blocked = here ? null : hiredIn(b).length >= POSTS ? "Équipe complète" : profit <= 0 ? "Pas encore rentable" : cash < CREW[r].price ? "La caisse commune ne suffit pas" : null;
              return (
                <div key={r} data-lake-role={r} style={{ ...card, borderColor: here ? GREEN : COLORS.paperAlt }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "15px" }}>{roleName(b.theme, r)}</div>
                      <div style={{ ...small, marginTop: "2px" }}>{SKILL[r]}</div>
                      {!here && <div style={{ ...small, marginTop: "2px", color: GREEN, fontWeight: 700 }}><Fizz n={CREW[r].price} size={14} /></div>}
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "18px", lineHeight: 1.1, color: profit > 0 ? GREEN : COLORS.pinkFluo }}>{profit > 0 ? "+" : "−"} {fmt(Math.abs(profit))}</div>
                      <div style={{ ...small, fontSize: "12px" }}>Fizz par heure</div>
                    </div>
                  </div>
                  <div style={{ marginTop: "10px" }}>{blocked ? <div style={{ ...small, fontWeight: 700 }}>{blocked}</div> : here ? <QuietButton disabled={busy || voting} style={{ marginTop: 0 }} onClick={() => propose({ t: "dismiss", id: r })}>{voting ? "Un vote est déjà en cours" : "Proposer de s'en séparer"}</QuietButton> : proposal("Proposer de l'engager", { t: "hire", id: r })}</div>
                </div>
              );
            })}
          </>
        ) : id ? (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "16px" }}>{CITY_OBJECT[id].name}</div>
                <div style={{ ...small, marginTop: "2px" }}>Rapporte {fmt(itemSales(b, id, lvl))} Fizz par heure{price !== null && `, puis ${fmt(itemSales(b, id, lvl + 1))}`}</div>
                <div style={{ ...small, marginTop: "2px", color: why(b, id).good ? GREEN : COLORS.inkSoft }}>{why(b, id).text}</div>
              </div>
              <Dots n={lvl} max={CITY_MAX_LEVEL} label={`Niveau ${lvl} sur ${CITY_MAX_LEVEL}`} />
            </div>
            {price === null ? <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14.5px", color: GREEN, padding: "13px 0" }}>Niveau maximum</div> : <MoneyButton data-lake-up={price} price={price} cash={busy ? -1 : cash} label="Améliorer" onClick={() => act("upgrade", id, lvl)} />}
            <QuietButton data-lake-sell disabled={busy || voting} onClick={() => propose({ t: "sellitem", id })}>{voting ? "Un vote est déjà en cours" : <>Proposer de le revendre pour <span style={{ color: GREEN }}><Fizz n={itemRefund(b, id)} size={15} /></span></>}</QuietButton>
          </>
        ) : slot !== null ? (
          <>
            <div style={{ ...small, textAlign: "center", marginBottom: "10px" }}>Choisis un objet, ou deux à comparer</div>
            {catalogue(b.theme).filter((o) => cityLevel(b, o.id) === 0).sort((x, y) => itemPrice(b, x.id) - itemPrice(b, y.id)).map((o) => <ItemCard key={o.id} b={b} o={o} cash={cash} selected={picks.includes(o.id)} onClick={() => togglePick(o.id)} />)}
            <div style={{ position: "sticky", bottom: 0, background: COLORS.paper, padding: "8px 0" }}>{proposal(picks.length === 2 ? "Voter entre les deux" : "Proposer au vote", { t: "item", id: picks[0], slot }, picks[1] ? { t: "item", id: picks[1], slot } : null, picks.length === 0)}</div>
          </>
        ) : (
          <>
            {votes}
            {full && <div style={{ ...small, textAlign: "center", marginBottom: "10px", color: COLORS.pinkFluo, fontWeight: 700 }}>La caisse est pleine !</div>}
            <BarEffects b={b} now={now} />
            <PrimaryButton onClick={() => act("collect")} disabled={busy || pending < 1} style={{ width: "100%" }}><span data-lake-collect={pending}>{pending < 1 ? (barRate(b) < 0 ? "Ce bar perd de l'argent" : "La caisse se remplit") : <>Encaisser <Fizz n={pending} /></>}</span></PrimaryButton>
            {!voting && cash >= partners.length && <QuietButton data-lake-share disabled={busy} onClick={() => propose({ t: "share" })}>Proposer de partager la caisse</QuietButton>}
            {bar.guards && <GuardList price={bar.guard_price} cash={cash} guards={bar.guards} now={now} blocked={busy || voting} onPropose={(g) => propose({ t: "guard", id: g })} />}
          </>
        )}
      </div>
    </>
  );
}
