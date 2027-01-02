// BarLife : la société du joueur (Mehdi, 2027-01-01, de 17:32 à 18:38). Deux caisses, une seule monnaie :
// le portefeuille privé (serveur) fonde la société, ouvre ses bars et rembourse la banque ; la société paie tout le reste. Retour possible : les dividendes, une fois par semaine.
import { useState } from "react";
import { COLORS } from "../constants.js";
import { thousands } from "../thousands.js";
import { PageFooterNav, PageHeader, PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { BrandWords } from "./BrandWords.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { Help } from "./BarLifeRules.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { NAME_MAX, barCount, cleanName, companyName } from "../barLife.js";
import { loanFor, minOwn } from "../companyLoan.js";

const GREEN = COLORS.amber;
const GOLD = COLORS.bobYellow; // tout ce qui vient de la banque
const LOSS = "#FF7FB6";
const NAVY = "#0D1B2A";
const fmt = (n) => thousands(Math.floor(n));
const small = { fontSize: "13px", color: COLORS.inkSoft };
const number = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const title = { fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", margin: 0 };
const Svg = ({ size = 20, color = "currentColor", children }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>{children}</svg>;
const Me = (p) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7" /></Svg>;
const Firm = (p) => <Svg {...p}><path d="M4 21V5l9-2v18M13 9h7v12M2 21h20M7.5 8.500h2M7.5 12.500h2M7.5 16.500h2M16.5 13h.01M16.5 17h.01" /></Svg>;
const Bank = (p) => <Svg {...p}><path d="M3 10l9-6 9 6zM6 10v8M10 10v8M14 10v8M18 10v8M3 20h18" /></Svg>;
const Line = ({ icon, label, first, children, ...rest }) => (
  <div {...rest} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderTop: first ? "none" : `1px solid ${COLORS.paperAlt}`, fontSize: "14px" }}>
    {icon}
    <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
    <span style={{ ...number, fontSize: "16px", whiteSpace: "nowrap" }}>{children}</span>
  </div>
);

// Le curseur avance par vingtièmes de l'apport, entre 10 % et ce que je possède.
const stepOf = (total) => Math.max(1, Math.round(total / 20));
export const ownLimits = (total, balance) => ({ min: minOwn(total), max: balance >= total ? total : Math.floor(balance / stepOf(total)) * stepOf(total) });
export const firstOwn = (total, balance) => {
  const { min, max } = ownLimits(total, balance);
  return Math.max(min, Math.min(max, Math.round(total / 2)));
};
// Ma part et celle de la banque.
export function LoanChoice({ total, balance, own, onOwn, maxRate, label }) {
  const { min, max } = ownLimits(total, balance);
  const { loan, interest, rate, debt } = loanFor(total, own, maxRate);
  const part = (100 * own) / total;
  const who = { display: "flex", alignItems: "center", gap: "6px", fontSize: "14px", marginBottom: "5px" };
  return (
    <div data-loan={own}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: "15px", marginBottom: "12px" }}><span style={{ display: "flex", alignItems: "center", gap: "8px" }}>{label}<Help about="La banque" size={16} /></span><span style={{ ...number, fontSize: "19px", color: GREEN }}><Fizz n={total} size={18} /></span></div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div><div style={who}><Me size={18} />Toi</div><div style={{ ...number, fontSize: "24px", color: GREEN }}><Fizz n={own} size={22} /></div></div>
        <div><div style={{ ...who, justifyContent: "flex-end" }}>Banque<Bank size={18} color={GOLD} /></div><div style={{ ...number, fontSize: "24px", color: GOLD, textAlign: "right" }}><Fizz n={loan} size={22} /></div></div>
      </div>
      <input className="bar-loan" type="range" aria-label="Ta part" min={0} max={total} step={stepOf(total)} value={own} onChange={(e) => onOwn(Math.max(min, Math.min(max, Number(e.target.value))))} style={{ background: `linear-gradient(90deg, ${GREEN} ${part}%, ${GOLD} ${part}%)` }} />
      {loan > 0 ? (
        <>
          <Line label={`Intérêts, ${rate} %`}><span style={{ color: LOSS }}>+ {fmt(interest)}</span></Line>
          <Line label="À rembourser à la banque"><span data-loan-debt={debt} style={{ color: GOLD }}>{fmt(debt)}</span></Line>
        </>
      ) : <Line label="Pas de prêt">{""}</Line>}
      <Line label={<BrandWords>Il te restera dans ton FizzWallet</BrandWords>}><span style={{ color: GREEN }}>{fmt(balance - own)}</span></Line>
      <style>{`
        .bar-loan { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 8px; border-radius: 4px; margin: 20px 0 18px; outline: none; cursor: pointer; touch-action: pan-y; }
        .bar-loan::-webkit-slider-thumb { -webkit-appearance: none; width: 28px; height: 28px; border-radius: 50%; background: #F2F2E8; border: 3px solid ${COLORS.surface}; }
        .bar-loan::-moz-range-thumb { width: 24px; height: 24px; border-radius: 50%; background: #F2F2E8; border: 3px solid ${COLORS.surface}; }
      `}</style>
    </div>
  );
}

// La création : le nom et la mise de départ. `paid` : déjà payée (l'app s'était fermée au mauvais moment), il ne reste que le nom.
export function FoundScreen({ onBack, name, balance, guest, amounts, paid, onFound, onRetry }) {
  const total = amounts.open_1;
  const [text, setText] = useState("");
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const own = picked === null ? firstOwn(total, balance || 0) : picked;
  const ok = cleanName(text).length > 0 && !busy;
  const found = async () => {
    setBusy(true);
    await onFound(cleanName(text), own);
    setBusy(false);
  };
  const note = (children) => <p style={{ ...small, textAlign: "center", lineHeight: 1.5, margin: "40px 0" }}>{children}</p>;
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: "0 0 14px" }}>{name}</h1>
      {guest ? note("Connecte-toi pour créer ta société") : balance === null ? (
        <>
          {note("Connexion impossible pour le moment")}
          <PrimaryButton onClick={onRetry} style={{ alignSelf: "center" }}>Réessayer</PrimaryButton>
        </>
      ) : (
        <form data-bar-found onSubmit={(e) => { e.preventDefault(); if (ok) found(); }} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "16px", padding: "18px" }}>
          <h2 style={title}>Crée ta société</h2>
          <p style={{ fontSize: "14px", lineHeight: 1.5, margin: "8px 0 16px" }}>
            Ta société ouvre tes bars, paie les frais, te verse des dividendes et garde le bénéfice.
            {!paid && <><br />Choisis ce que tu investis et ce que la banque te prête.</>}
          </p>
          {!paid && balance < minOwn(total) ? (
            <p data-bar-found-poor style={{ fontSize: "14px", lineHeight: 1.5, margin: 0, borderTop: `1px solid ${COLORS.paperAlt}`, paddingTop: "14px" }}>
              <BrandWords>
                Il te faut {minOwn(total)} Fizz pour commencer.
                <br />
                Tu en as {balance}.
                <br />
                Checke un lieu ou une boisson pour gagner des Fizz, puis reviens ici.
              </BrandWords>
            </p>
          ) : (
            <>
              <label style={{ display: "block", ...small, marginBottom: "18px" }}>
                Nom de ta société
                <input value={text} placeholder={`${NAME_MAX} caractères max.`} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => setText(e.target.value)} style={{ display: "block", width: `calc(${NAME_MAX}ch + 28px)`, maxWidth: "100%", boxSizing: "border-box", marginTop: "6px", padding: "12px", fontSize: "16px", fontFamily: "'Work Sans', sans-serif", fontWeight: 600, color: COLORS.ink, background: COLORS.paper, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", outline: "none" }} />
              </label>
              {!paid && <LoanChoice total={total} balance={balance} own={own} onOwn={setPicked} maxRate={amounts.loan_rate} label="Mise de départ" />}
              <PrimaryButton disabled={!ok} style={{ width: "100%", marginTop: "8px" }}><span data-bar-found-go>Créer et ouvrir mon premier bar</span></PrimaryButton>
            </>
          )}
        </form>
      )}
      <div style={{ flex: 1 }} />
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Les deux caisses, la banque et les dividendes.
export function MoneySheet({ bar, firstName, balance, company, amounts, rate, onDividend, onRepay, onClose }) {
  const [busy, setBusy] = useState(false);
  const name = companyName(bar.city, firstName || "Ma société");
  const due = company ? company.debt : 0;
  const dividend = amounts.dividend * Math.min(4, barCount(bar));
  const toBank = Math.min(due, dividend);
  const canTake = company && !company.taken && bar.cash >= dividend && !busy;
  const run = async (fn) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };
  const take = async () => {
    const text = toBank === 0 ? `${fmt(dividend)} Fizz passent de ta société à ton FizzWallet.` : toBank === dividend ? `${fmt(dividend)} Fizz de ta société remboursent la banque.` : `${fmt(toBank)} Fizz remboursent la banque.\n${fmt(dividend - toBank)} Fizz vont dans ton FizzWallet.`;
    if (await askConfirm({ title: "Sortir les dividendes ?", message: `${text}\nC'est possible une fois par semaine.`, confirmLabel: "Sortir" })) run(onDividend);
  };
  const pay = Math.min(due, balance || 0);
  const repay = async () => {
    if (await askConfirm({ title: `Rembourser ${fmt(pay)} Fizz ?`, message: pay < due ? `Ils viennent de ton FizzWallet.\nIl restera ${fmt(due - pay)} Fizz à rembourser.` : "Ils viennent de ton FizzWallet.\nTu ne devras plus rien à la banque.", confirmLabel: "Rembourser" })) run(() => onRepay(pay));
  };
  const box = (icon, label, sub, n, color = GREEN) => (
    <div style={{ background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "13px 14px", display: "flex", alignItems: "center", gap: "12px" }}>
      {icon}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: "15px", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
        {sub && <div style={{ ...small, marginTop: "2px" }}>{sub}</div>}
      </div>
      <span style={{ ...number, fontSize: "20px", color }}>{n}</span>
    </div>
  );
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Mes Fizz" data-bar-money onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", overflowY: "auto", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "14px 20px calc(20px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
          <h2 style={{ ...title, fontSize: "19px" }}><BrandWords title>Mes Fizz</BrandWords></h2>
          <span style={{ flex: 1, display: "flex", marginLeft: "8px" }}><Help about="Tes Fizz" /></span>
          <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", marginRight: "-6px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
        </div>
        {box(<Me size={24} />, <BrandWords>Mon FizzWallet</BrandWords>, null, <span data-money-private={balance}>{balance === null ? "?" : <Fizz n={balance} size={19} />}</span>)}
        {company && (
          <button type="button" data-money-dividend={dividend} disabled={!canTake} onClick={take} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", margin: "10px 0", padding: "10px 12px", borderRadius: "10px", border: `2px solid ${canTake ? GREEN : COLORS.paperAlt}`, background: "none", color: canTake ? GREEN : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14.5px", cursor: canTake ? "pointer" : "default" }}>
            <Svg size={17}><path d="M12 20V4M5 11l7-7 7 7" /></Svg>
            {company.taken ? "Prochains dividendes lundi" : <>Dividendes de la semaine<Fizz n={dividend} size={15} /></>}
          </button>
        )}
        {box(<Firm size={24} />, name, `${rate < 0 ? "Perd" : "Gagne"} ${fmt(Math.abs(rate))} Fizz par heure`, <span data-money-company={Math.floor(bar.cash)}><Fizz n={bar.cash} size={19} /></span>)}
        {due > 0 && (
          <div data-money-debt={due} style={{ marginTop: "10px", background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "13px 14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <Bank size={24} color={GOLD} />
              <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: "15px", display: "flex", alignItems: "center", gap: "8px" }}>Banque<Help about="La banque" size={16} /></div><div style={{ ...small, marginTop: "2px" }}>À rembourser avant d'ouvrir un autre bar</div></div>
              <span style={{ ...number, fontSize: "20px", color: GOLD }}><Fizz n={due} size={19} /></span>
            </div>
            <button type="button" data-money-repay={pay} disabled={pay < 1 || busy} onClick={repay} style={{ width: "100%", marginTop: "10px", padding: "10px 12px", borderRadius: "10px", border: `2px solid ${pay < 1 ? COLORS.paperAlt : GOLD}`, background: "none", color: pay < 1 ? COLORS.inkSoft : GOLD, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14.5px", cursor: pay < 1 ? "default" : "pointer" }}>{pay < 1 ? "Ton FizzWallet est vide" : `Rembourser ${fmt(pay)} Fizz`}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// Ouvrir un bar de plus : l'apport privé (avec la banque), et le prix payé par la société.
// Louer ou acheter les murs : `rent` par heure ou `walls` tout de suite.
export function RentOrBuy({ rent, walls, buy, onBuy }) {
  return (
    <div role="group" aria-label="Louer ou acheter" style={{ display: "flex", gap: "4px", background: COLORS.paper, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "3px", marginBottom: "8px" }}>
      {[[false, "Louer", rent, " / h"], [true, "Acheter", walls, ""]].map(([value, text, n, unit]) => (
        <button key={text} type="button" data-open-buy={value} aria-pressed={buy === value} onClick={() => onBuy(value)} style={{ flex: 1, padding: "9px 6px", borderRadius: "9px", border: "none", background: buy === value ? GREEN : "none", color: buy === value ? COLORS.paper : COLORS.ink, fontFamily: "'Work Sans', sans-serif", cursor: "pointer" }}>
          <span style={{ display: "block", fontWeight: 700, fontSize: "15px", marginBottom: "2px" }}>{text}</span>
          <span style={{ display: "inline-flex", fontSize: "13px" }}><Fizz n={n} size={13} unit={unit} /></span>
        </button>
      ))}
    </div>
  );
}

export function OpenPayment({ total, bar, rent, walls, buy, onBuy, cash, balance, debt, paid, maxRate, company, onOpen }) {
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const price = bar + (buy ? walls : 0);
  const own = picked === null ? firstOwn(total, balance || 0) : picked;
  const lacks = cash < price ? [price - cash, company] : !paid && balance !== null && balance < minOwn(total) ? [minOwn(total) - balance, "ton FizzWallet"] : null;
  const blocked = !paid && debt > 0;
  const offline = !paid && balance === null;
  const ok = !lacks && !blocked && !offline && !busy;
  return (
    <div data-open-payment style={{ background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px 14px", marginTop: "12px" }}>
      <RentOrBuy rent={rent} walls={walls} buy={buy} onBuy={onBuy} />
      <Line first label="Le bar"><span style={{ color: GREEN }}><Fizz n={bar} /></span></Line>
      {buy && <Line label="Les murs"><span style={{ color: GREEN }}><Fizz n={walls} /></span></Line>}
      {buy && <Line label={`${company} paie`}><span data-open-total={price} style={{ color: GREEN }}><Fizz n={price} /></span></Line>}
      {!paid && (blocked || (balance !== null && balance < minOwn(total)) ? <Line label="Ton apport privé"><span style={{ color: GREEN }}><Fizz n={total} /></span></Line> : balance !== null && <div style={{ borderTop: `1px solid ${COLORS.paperAlt}`, paddingTop: "12px" }}><LoanChoice total={total} balance={balance} own={own} onOwn={setPicked} maxRate={maxRate} label="Ton apport privé" /></div>)}
      {(blocked || lacks || offline) && <div data-open-why style={{ ...small, color: LOSS, fontWeight: 700, lineHeight: 1.45, margin: "2px 0 10px" }}>{blocked ? `Rembourse d'abord la banque : ${fmt(debt)} Fizz` : offline ? "Connexion impossible pour le moment" : `Il manque ${fmt(Math.ceil(lacks[0]))} Fizz dans ${lacks[1]}`}</div>}
      <PrimaryButton disabled={!ok} onClick={async () => { setBusy(true); await onOpen(own); setBusy(false); }} style={{ width: "100%", marginTop: "4px" }}><span data-open-go>Ouvrir ce bar</span></PrimaryButton>
    </div>
  );
}

// Le troisième bar : la société devient un groupe. Montré une seule fois.
export function GroupCheer({ group, onDone }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
      <div role="dialog" aria-label={`${group} Group`} data-bar-group style={{ width: "100%", maxWidth: "380px", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${GREEN}`, borderRadius: "16px", padding: "26px 18px 18px", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: "12px", marginBottom: "16px" }}><Firm size={44} color="#D9A066" /><Firm size={62} color={GREEN} /><Firm size={44} color={GOLD} /></div>
        <div style={{ ...small, fontSize: "14px" }}>Troisième bar ouvert</div>
        <div style={{ ...number, fontSize: "28px", lineHeight: 1.15, margin: "6px 0 8px", overflowWrap: "anywhere" }}>{group} <span style={{ color: GREEN }}>Group</span></div>
        <p style={{ fontSize: "14px", lineHeight: 1.5, margin: "0 0 18px" }}>Ta société est maintenant un groupe&nbsp;!<br />Tu peux créer ta propre bière.<br />Continue ton expansion.</p>
        <PrimaryButton onClick={onDone} style={{ width: "100%" }}>Continuer</PrimaryButton>
      </div>
    </div>
  );
}
