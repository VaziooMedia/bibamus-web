// ============================================================
// BibaMeet (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md) : rencontrer de nouvelles personnes autour d'un verre, en amical, en pro ou en rencard.
// Les deux premières étapes : l'ÉCRAN D'OUVERTURE puis la LISTE DES PROPOSITIONS :
//   - à la première ouverture, un écran sobre : les règles en trois lignes, la date de naissance à confirmer (elle est alors verrouillée : le serveur la garde),
//     les intentions (Rencard n'est pas choisi d'avance), la distance (de 10 à 50 km), la photo de profil si elle manque, et la case d'accord (jamais cochée d'avance) ;
//   - ensuite, la page : le bandeau, les onglets des intentions choisies, la photo à ajouter si elle manque (sans photo, on ne peut ni proposer ni répondre),
//     puis une carte par proposition de l'intention choisie (photo, prénom et âge, ville, Bibax en commun, lieu, moment, mot, « Sans alcool », places ; jamais de distance).
// Toucher une carte ouvre sa fiche : « Je suis partant » (ou « Retirer ma demande »). Le rond « + » du bandeau ouvre « Proposer un verre » (src/components/BibaMeetPropose.jsx). « Mes propositions » et les réglages viennent dans les étapes suivantes. Tout passe par des fonctions du serveur (src/data/bibaMeet.js).
// Le bouton de l'accueil reste « Soon » (Gestion → Système → Affichage) tant que l'équipe ne l'ouvre pas : personne n'arrive ici avant.
// ============================================================
import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { FeatureTitle } from "./FeatureTitle.jsx";
import { PageHeader, PageFooterNav, PrimaryButton, BlockTitle } from "./ui.jsx";
import { PillTabs, venuePillStyle } from "./PillTabs.jsx";
import { RadiusRange } from "./RadiusRange.jsx";
import { notify } from "./MessageToast.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { BibaMeetPropose } from "./BibaMeetPropose.jsx";
import { BibaMeetMine } from "./BibaMeetMine.jsx";
import { ReportModal, ReportIcon } from "./ReportModal.jsx";
import { RoundIcon } from "./BibaMeetParts.jsx";
import { computeAgeFromBirthDate } from "../utils.js";
import { loadMeetState, openMeet, loadMeetProposals, loadMyProposals, meetPendingCount, requestMeet, withdrawMeet, meetWhen, meetSeatsText, meetDayLong, meetTime, meetActiveRequest, meetErrorText, meetAcceptedText, MEET_FAILED, MEET_INTENTS, MEET_RADIUS, MEET_ADULT_AGE } from "../data/bibaMeet.js";

// Les règles, en trois lignes (décidé le 2027-01-02 : lieu public, respect, signalement).
const RULES = ["Tu proposes un verre\ndans un lieu public.", "Le respect avant tout.", "Tu peux signaler ou bloquer\nà tout moment."];

const cardStyle = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px 16px" };
const today = () => new Date().toISOString().slice(0, 10);

function Title() {
  return (
    <>
      <span style={{ color: COLORS.ink }}>Biba</span>
      <span style={{ color: COLORS.amber }}>Meet</span>
    </>
  );
}

// Le bandeau et le cadre commun à toutes les pages de BibaMeet.
function MeetPage({ onBack, action, children }) {
  return (
    <div data-bibameet style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <FeatureTitle icon="meet" iconSize={36} motif="meet" action={action}>
        <Title />
      </FeatureTitle>
      {children}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Sans photo de profil, on ne peut ni proposer ni répondre : une ligne qui mène à la photo du Compte.
function PhotoRow({ onClick }) {
  return (
    <button
      type="button"
      data-meet-photo
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", ...cardStyle, cursor: "pointer", font: "inherit", color: COLORS.ink, textAlign: "left" }}
    >
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <NavIcon name="camera" size={19} color={COLORS.amber} />
      </span>
      <span style={{ flex: 1, minWidth: 0, fontSize: "13.5px", lineHeight: 1.45, whiteSpace: "pre-line" }}>{"Ajoute une photo de profil\npour proposer ou répondre."}</span>
      <NavIcon name="chevron-right" size={16} color={COLORS.inkSoft} />
    </button>
  );
}

// La première ouverture.
function MeetOpening({ state, onOpened, goToPhoto }) {
  const [birth, setBirth] = useState(state.birthDate || "");
  // Seules les intentions que la Gestion laisse choisir chez la personne sont proposées.
  const offered = MEET_INTENTS.filter((i) => state.available.includes(i.key));
  const [intents, setIntents] = useState(() => new Set((state.intents.length ? state.intents : ["amical", "pro"]).filter((k) => state.available.includes(k))));
  const [radius, setRadius] = useState(state.radiusKm);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const age = computeAgeFromBirthDate(birth);
  const complete = /^\d{4}-\d{2}-\d{2}$/.test(birth) && age != null;
  const underAge = complete && age < MEET_ADULT_AGE;
  const ready = complete && !underAge && intents.size > 0 && accepted && !busy;

  const toggleIntent = (key) =>
    setIntents((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    const result = await openMeet(birth, MEET_INTENTS.filter((i) => intents.has(i.key)).map((i) => i.key), radius);
    setBusy(false);
    if (result.error) {
      notify(meetErrorText(result.error), "error");
      return;
    }
    onOpened(result.state);
  };

  return (
    <>
      <div data-meet-rules style={{ ...cardStyle, marginBottom: "22px" }}>
        {RULES.map((rule, i) => (
          <div key={rule} style={{ display: "flex", alignItems: "flex-start", gap: "11px", marginTop: i ? "11px" : 0 }}>
            <span style={{ display: "flex", marginTop: "2px", flexShrink: 0 }}>
              <NavIcon name="check" size={15} color={COLORS.amber} />
            </span>
            <span style={{ fontSize: "14px", lineHeight: 1.45, whiteSpace: "pre-line" }}>{rule}</span>
          </div>
        ))}
      </div>

      <div data-meet-birth style={{ marginBottom: "22px" }}>
        <BlockTitle>Date de naissance</BlockTitle>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "inline-block", maxWidth: "100%", overflow: "hidden", borderRadius: "12px", border: `2px solid ${underAge ? COLORS.wine : COLORS.paperAlt}`, background: COLORS.surface }}>
            <input
              type="date"
              aria-label="Date de naissance"
              value={birth}
              min="1900-01-01"
              max={today()}
              onChange={(e) => setBirth(e.target.value)}
              style={{ display: "block", width: "170px", maxWidth: "100%", boxSizing: "border-box", padding: "9px 12px", border: "none", background: "none", color: COLORS.ink, fontSize: "15px", lineHeight: "normal" }}
            />
          </div>
          <span title="Une fois confirmée, elle ne change plus" style={{ display: "flex", flexShrink: 0 }}>
            <NavIcon name="lock" size={18} color={COLORS.inkSoft} />
          </span>
        </div>
        {underAge && (
          <p data-meet-under-age style={{ fontSize: "13px", lineHeight: 1.45, color: COLORS.wine, margin: "10px 0 0", whiteSpace: "pre-line" }}>
            {meetErrorText("meet_under_age")}
          </p>
        )}
      </div>

      <div data-meet-intents style={{ marginBottom: "22px" }}>
        <BlockTitle>Intentions</BlockTitle>
        {offered.length > 0 ? (
          <div role="group" aria-label="Intentions" style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {offered.map((i) => (
              <button key={i.key} type="button" data-meet-intent={i.key} aria-pressed={intents.has(i.key)} onClick={() => toggleIntent(i.key)} style={venuePillStyle(intents.has(i.key))}>
                {i.label}
              </button>
            ))}
          </div>
        ) : (
          <p data-meet-intents-none style={{ fontSize: "13.5px", color: COLORS.inkSoft, margin: 0, whiteSpace: "pre-line", lineHeight: 1.45 }}>{"Aucune intention n'est disponible\npour le moment."}</p>
        )}
      </div>

      <div data-meet-radius style={{ marginBottom: "22px" }}>
        <RadiusRange value={radius} onCommit={setRadius} range={MEET_RADIUS} title={<BlockTitle style={{ border: "none", padding: 0, margin: 0 }}>Distance</BlockTitle>} />
      </div>

      {!state.hasPhoto && (
        <div style={{ marginBottom: "22px" }}>
          <PhotoRow onClick={goToPhoto} />
        </div>
      )}

      <button
        type="button"
        role="checkbox"
        aria-checked={accepted}
        data-meet-accept
        onClick={() => setAccepted((a) => !a)}
        style={{ display: "flex", alignItems: "flex-start", gap: "11px", background: "none", border: "none", padding: 0, margin: "0 0 18px", font: "inherit", color: COLORS.ink, textAlign: "left", cursor: "pointer" }}
      >
        <span style={{ width: "22px", height: "22px", boxSizing: "border-box", borderRadius: "6px", border: `2px solid ${accepted ? COLORS.amber : COLORS.inkSoft}`, background: accepted ? COLORS.amber : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {accepted && <NavIcon name="check" size={14} color={COLORS.paper} />}
        </span>
        <span style={{ fontSize: "13.5px", lineHeight: 1.5, whiteSpace: "pre-line" }}>{"J'ai 18 ans ou plus\net j'accepte ces règles."}</span>
      </button>

      <PrimaryButton onClick={submit} disabled={!ready} withCheck style={{ alignSelf: "center", padding: "12px 26px", fontSize: "15px" }}>
        Entrer
      </PrimaryButton>
    </>
  );
}

// La page d'arrivée : les onglets des intentions choisies (les propositions viendront dessous).
// Une proposition : la personne (photo, prénom et âge, ville, Bibax en commun), puis le lieu, le moment, le mot, et en bas « Sans alcool » et les places.
function ProposalCard({ proposal: p, myGender, onOpen }) {
  const who = [p.city, p.commonBibax > 0 ? `${p.commonBibax} Bibax en commun` : null].filter(Boolean).join(" · ");
  const seats = meetSeatsText(p);
  const asked = meetActiveRequest(p);
  return (
    <div
      data-meet-card={p.id}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "10px", cursor: "pointer" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
          {p.avatarUrl ? <img src={p.avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <NavIcon name="default-avatar" size={26} color={COLORS.amber} />}
        </div>
        <div style={{ minWidth: 0 }}>
          <div data-meet-who style={{ fontSize: "15.5px", fontWeight: 700, color: COLORS.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {p.age != null ? `${p.firstName}, ${p.age}` : p.firstName}
          </div>
          {who && <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{who}</div>}
        </div>
        {asked && (
          <span data-meet-asked={asked} title={asked === "accepted" ? meetAcceptedText(myGender) : "Demande envoyée"} style={{ marginLeft: "auto", display: "flex", flexShrink: 0 }}>
            <NavIcon name="check" size={20} color={COLORS.amber} />
          </span>
        )}
      </div>
      <div style={{ height: "1px", background: COLORS.paperAlt }} />
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ display: "flex", flexShrink: 0 }}><NavIcon name="map-pin" size={16} color={COLORS.amber} /></span>
          <span data-meet-venue style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink, minWidth: 0 }}>{p.venueName}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ display: "flex", flexShrink: 0 }}><NavIcon name="clock" size={16} color={COLORS.amber} /></span>
          <span data-meet-when style={{ fontSize: "14px", color: COLORS.ink }}>{meetWhen(p.startsAt)}</span>
        </div>
      </div>
      {p.note && (
        <div data-meet-note style={{ fontSize: "13.5px", lineHeight: 1.45, color: COLORS.ink, fontStyle: "italic", overflowWrap: "anywhere" }}>
          {`« ${p.note} »`}
        </div>
      )}
      {(p.noAlcohol || seats) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          {p.noAlcohol ? (
            <span data-meet-noalcohol style={{ border: `1.5px solid ${COLORS.amber}`, color: COLORS.amber, borderRadius: "999px", padding: "2px 10px", fontSize: "12px", fontWeight: 700 }}>
              Sans alcool
            </span>
          ) : (
            <span />
          )}
          {seats && (
            <span data-meet-seats style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>
              {seats}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// La fiche d'une proposition (décidé par Mehdi le 2027-01-02 : « fiche en touchant la carte »). Elle ne montre rien de plus que la carte (pas de nom de famille, pas de contact,
// jamais de distance) : le jour en toutes lettres, l'intention, et l'action : « Je suis partant », ou sa demande envoyée avec une petite croix pour la retirer.
// `visible` : faux quand « Apparaître dans BibaMeet » est coupé (demande de Mehdi, 2027-01-02, 19 h 24) : « Je suis partant » n'est plus offert et la ligne « Tes propositions ne sont plus visibles » prend sa place (19 h 48) ; une demande déjà envoyée garde sa croix pour la retirer.
function ProposalSheet({ proposal: p, hasPhoto, visible = true, myGender, goToPhoto, onClose, onChanged, onGone }) {
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false); // « Signaler » : la fenêtre de signalement (la personne signalée est l'auteur de la proposition)
  const asked = meetActiveRequest(p);
  const who = [p.city, p.commonBibax > 0 ? `${p.commonBibax} Bibax en commun` : null].filter(Boolean).join(" · ");
  const seats = meetSeatsText(p);
  const intent = (MEET_INTENTS.find((i) => i.key === p.intent) || {}).label;
  const fail = (code) => {
    notify(meetErrorText(code), "error");
    if (code === "meet_not_found") onGone(p.id);
  };
  const answer = async () => {
    if (busy) return;
    setBusy(true);
    const result = await requestMeet(p.id);
    setBusy(false);
    if (result.error) return fail(result.error);
    onChanged(p.id, result.status);
  };
  const withdraw = async () => {
    if (busy) return;
    const ok = await askConfirm({
      title: "Retirer ta demande ?",
      message: asked === "accepted" ? "Tu quittes cette rencontre.\nL'auteur est prévenu." : "L'auteur ne verra plus ta demande.",
      confirmLabel: "Retirer",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    const result = await withdrawMeet(p.id);
    setBusy(false);
    if (result.error) return fail(result.error);
    onChanged(p.id, result.status);
  };
  const row = (icon, children, last = false) => (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: last ? 0 : "8px", fontSize: "14px", color: COLORS.ink }}>
      <span style={{ width: "22px", display: "flex", justifyContent: "center", paddingTop: "1px", flexShrink: 0 }}>
        <NavIcon name={icon} size={18} color={COLORS.amber} />
      </span>
      <span style={{ minWidth: 0 }}>{children}</span>
    </div>
  );
  const pill = { borderRadius: "999px", padding: "0.3em 0.8em", fontSize: "11px", fontWeight: 700 };
  return createPortal(
    <div
      role="dialog"
      aria-label={`Proposition de ${p.firstName}`}
      data-meet-sheet={p.id}
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <div style={{ display: "flex", alignItems: "center", gap: "14px", margin: "4px 0 14px" }}>
            <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: COLORS.paperAlt, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
              {p.avatarUrl ? <img src={p.avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <NavIcon name="default-avatar" size={40} color={COLORS.amber} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <h1 data-meet-sheet-who style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.15, margin: 0, overflowWrap: "anywhere" }}>
                {p.age != null ? `${p.firstName}, ${p.age}` : p.firstName}
              </h1>
              {who && <div style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "4px" }}>{who}</div>}
            </div>
            <span style={{ marginLeft: "auto", display: "flex", flexShrink: 0 }}>
              <RoundIcon dataAttr="data-meet-sheet-act" dataKey="report" label={`Signaler ${p.firstName}`} icon={<ReportIcon size={16} />} onClick={() => setReporting(true)} />
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
            {intent && <span style={{ ...pill, background: COLORS.paperAlt, color: COLORS.ink }}>{intent}</span>}
            {p.noAlcohol && <span data-meet-noalcohol style={{ ...pill, border: `1.5px solid ${COLORS.amber}`, color: COLORS.amber }}>Sans alcool</span>}
            {seats && <span data-meet-seats style={{ fontSize: "12.5px", color: COLORS.inkSoft }}>{seats}</span>}
          </div>
          <div style={{ ...cardStyle, padding: "12px 14px", marginBottom: "14px" }}>
            {row("map-pin", (
              <>
                <span data-meet-venue style={{ fontWeight: 700 }}>{p.venueName}</span>
                {p.venueCity && <span style={{ display: "block", fontSize: "12.5px", color: COLORS.inkSoft }}>{p.venueCity}</span>}
              </>
            ))}
            {row("calendar", <span data-meet-day>{meetDayLong(p.startsAt)}</span>)}
            {row("clock", <span data-meet-time>{meetTime(p.startsAt)}</span>, true)}
          </div>
          {p.note && (
            <p data-meet-note style={{ fontSize: "14px", lineHeight: 1.5, fontStyle: "italic", margin: "0 0 18px", overflowWrap: "anywhere" }}>{`« ${p.note} »`}</p>
          )}
          <div style={{ marginTop: "auto", paddingTop: "8px" }}>
            {asked ? (
              <div data-meet-answered={asked} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", padding: "6px 0" }}>
                <NavIcon name="check" size={22} color={COLORS.amber} />
                <span style={{ fontSize: "15px", fontWeight: 700, color: COLORS.amber }}>{asked === "accepted" ? meetAcceptedText(myGender) : "Demande envoyée"}</span>
                <button type="button" data-meet-withdraw aria-label="Retirer ma demande" title="Retirer ma demande" disabled={busy} onClick={withdraw} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
                  <NavIcon name="x" size={18} color={COLORS.inkSoft} />
                </button>
              </div>
            ) : hasPhoto ? (
              visible ? (
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <PrimaryButton withCheck disabled={busy} onClick={answer}>Je suis partant</PrimaryButton>
                </div>
              ) : (
                <HiddenRow />
              )
            ) : (
              <PhotoRow onClick={goToPhoto} />
            )}
          </div>
          <PageFooterNav onBack={onClose} />
        </div>
      </div>
      {reporting && <ReportModal entityType="meet_proposal" entityId={p.id} onClose={() => setReporting(false)} />}
    </div>,
    document.body
  );
}

// Les cartes de l'intention choisie. `null` : lecture en cours (rien à montrer) ; "failed" : lecture impossible.
function ProposalList({ intent, hasPhoto, visible = true, myGender, goToPhoto }) {
  const [list, setList] = useState(null);
  const [openId, setOpenId] = useState(null);
  const load = useCallback(async () => {
    setList(null);
    const result = await loadMeetProposals(intent);
    setList(result.error ? "failed" : result.proposals);
  }, [intent]);
  useEffect(() => {
    load();
  }, [load]);
  // La demande vient d'être envoyée ou retirée : la carte et la fiche la montrent tout de suite, sans relire la liste.
  const changed = (id, status) => setList((cur) => (Array.isArray(cur) ? cur.map((x) => (x.id === id ? { ...x, myRequest: status } : x)) : cur));
  // La proposition n'existe plus pour moi (complète, annulée, masquée, passée) : on la retire de la liste et on ferme la fiche.
  const gone = (id) => {
    setOpenId(null);
    setList((cur) => (Array.isArray(cur) ? cur.filter((x) => x.id !== id) : cur));
  };
  const opened = Array.isArray(list) ? list.find((x) => x.id === openId) : null;
  if (list === null) return null;
  if (list === "failed") {
    return (
      <div data-meet-failed style={{ textAlign: "center", margin: "18px 0" }}>
        <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
        <button type="button" aria-label="Réessayer" onClick={load} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
          <NavIcon name="refresh" size={22} color={COLORS.amber} />
        </button>
      </div>
    );
  }
  if (list.length === 0) {
    return (
      <p data-meet-empty style={{ fontSize: "14px", color: COLORS.inkSoft, textAlign: "center", margin: "18px 0", whiteSpace: "pre-line" }}>
        {"Aucune proposition\npour l'instant."}
      </p>
    );
  }
  return (
    <div data-meet-list style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {list.map((p) => (
        <ProposalCard key={p.id} proposal={p} myGender={myGender} onOpen={() => setOpenId(p.id)} />
      ))}
      {opened && <ProposalSheet proposal={opened} hasPhoto={hasPhoto} visible={visible} myGender={myGender} goToPhoto={goToPhoto} onClose={() => setOpenId(null)} onChanged={changed} onGone={gone} />}
    </div>
  );
}

// L'entrée « Mes propositions » : une ligne sobre sous les onglets, avec le nombre de demandes qui attendent une réponse.
function MineRow({ pending, onClick }) {
  return (
    <button
      type="button"
      data-meet-mine-open
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", boxSizing: "border-box", ...cardStyle, padding: "11px 16px", cursor: "pointer", font: "inherit", color: COLORS.ink, textAlign: "left", marginBottom: "16px" }}
    >
      <span style={{ fontSize: "14.5px", fontWeight: 700 }}>Mes propositions</span>
      {pending > 0 && (
        <span data-meet-pending={pending} aria-label={`${pending} ${pending > 1 ? "demandes" : "demande"} à traiter`} style={{ minWidth: "20px", height: "20px", padding: "0 6px", boxSizing: "border-box", borderRadius: "10px", background: COLORS.amber, color: COLORS.paper, fontSize: "12px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {pending}
        </span>
      )}
      <span style={{ marginLeft: "auto", display: "flex" }}><NavIcon name="chevron-right" size={16} color={COLORS.inkSoft} /></span>
    </button>
  );
}

// « Apparaître dans BibaMeet » coupé dans les réglages (2027-01-02) : une ligne sobre, avec l'œil barré, qui dit pourquoi on ne peut plus proposer ni répondre (mêmes mots que la page des réglages).
function HiddenRow() {
  return (
    <div data-meet-hidden style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 2px 16px" }}>
      <span style={{ display: "flex", flexShrink: 0 }}><NavIcon name="eye-off" size={16} color={COLORS.amber} /></span>
      <span style={{ fontSize: "13px", lineHeight: 1.45, color: COLORS.inkSoft, whiteSpace: "pre-line" }}>{"Tes propositions ne sont plus visibles.\nTu ne peux plus proposer ni répondre."}</span>
    </div>
  );
}

function MeetHome({ state, tab, setTab, goToPhoto, pending, myGender, onMine }) {
  const tabs = MEET_INTENTS.filter((i) => state.intents.includes(i.key)).map((i) => ({ key: i.key, label: i.label }));
  return (
    <>
      {tabs.length > 0 && <PillTabs tabs={tabs} active={tab} onChange={setTab} />}
      <MineRow pending={pending} onClick={onMine} />
      {state.visible === false && <HiddenRow />}
      {!state.hasPhoto && (
        <div style={{ marginBottom: "18px" }}>
          <PhotoRow onClick={goToPhoto} />
        </div>
      )}
      {tab && <ProposalList key={tab} intent={tab} hasPhoto={state.hasPhoto} visible={state.visible !== false} myGender={myGender} goToPhoto={goToPhoto} />}
    </>
  );
}

// `hasLocalPhoto` : l'app connaît déjà la photo (elle vient d'être ajoutée), même si le serveur ne l'a pas encore reçue.
// `openMine` : l'identifiant d'une proposition quand on arrive depuis une alerte (centre de notifications ou Push) : « Mes propositions » s'ouvre tout de suite sur sa carte.
// `openDay` : l'alerte est une alerte du jour J (« arrivé », « rappel ») : le jour J de cette rencontre s'ouvre par-dessus.
export function BibaMeetScreen({ onBack, goToPhoto, hasLocalPhoto = false, openMine = null, openDay = false, myGender = null }) {
  const [state, setState] = useState(null); // null : lecture en cours ; "failed" : lecture impossible
  // L'onglet (l'intention) choisi et la fenêtre « Proposer un verre », ici pour que la fenêtre s'ouvre sur l'onglet en cours et que l'onglet ne change pas en la fermant.
  const [tab, setTab] = useState(null);
  const [proposing, setProposing] = useState(false);
  const [mine, setMine] = useState(!!openMine);
  const [focusId, setFocusId] = useState(openMine || null);
  const [pending, setPending] = useState(0); // les demandes reçues qui attendent une réponse
  const load = useCallback(async () => {
    setState(null);
    const result = await loadMeetState();
    setState(result.error ? "failed" : { ...result.state, hasPhoto: result.state.hasPhoto || hasLocalPhoto });
  }, [hasLocalPhoto]);
  useEffect(() => {
    load();
  }, [load]);

  const opened = !!state && state !== "failed" && state.opened;
  // Le nombre de demandes à traiter, lu une fois entré (un échec de lecture n'affiche simplement pas de chiffre).
  useEffect(() => {
    if (!opened) return undefined;
    let alive = true;
    loadMyProposals().then((r) => {
      if (alive && !r.error) setPending(meetPendingCount(r.proposals));
    });
    return () => {
      alive = false;
    };
  }, [opened]);
  // L'onglet en cours : celui choisi s'il fait partie des intentions de la personne (l'ouverture a pu les changer), sinon le premier.
  const myTabs = opened ? MEET_INTENTS.filter((i) => state.intents.includes(i.key)).map((i) => i.key) : [];
  const activeTab = myTabs.includes(tab) ? tab : myTabs[0] || null;
  // Proposer un verre : seulement avec une intention que la personne a choisie et que la Gestion laisse disponible chez elle.
  const proposable = opened ? state.intents.filter((k) => state.available.includes(k)) : [];
  // Le rond « + » : seulement une fois entré, avec une photo de profil (sans elle, la ligne photo dit quoi faire) et tant que « Apparaître dans BibaMeet » n'est pas coupé (demande de Mehdi, 2027-01-02, 19 h 09 : la ligne « Tes propositions ne sont plus visibles » le dit).
  const plus = opened && state.visible !== false && state.hasPhoto && proposable.length > 0 ? (
    <button
      type="button"
      data-meet-plus
      title="Proposer un verre"
      aria-label="Proposer un verre"
      onClick={() => setProposing(true)}
      style={{ width: "40px", height: "40px", padding: 0, borderRadius: "50%", border: "none", background: COLORS.amber, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
    >
      <NavIcon name="plus-bold" size={18} color={COLORS.paper} />
    </button>
  ) : null;
  return (
    <MeetPage onBack={onBack} action={plus}>
      {state === "failed" && (
        <div data-meet-failed style={{ textAlign: "center", margin: "24px 0" }}>
          <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
          <button type="button" aria-label="Réessayer" onClick={load} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
            <NavIcon name="refresh" size={22} color={COLORS.amber} />
          </button>
        </div>
      )}
      {state && state !== "failed" && !state.opened && <MeetOpening state={state} onOpened={setState} goToPhoto={goToPhoto} />}
      {opened && <MeetHome state={state} tab={activeTab} setTab={setTab} goToPhoto={goToPhoto} pending={pending} myGender={myGender} onMine={() => setMine(true)} />}
      {opened && mine && (
        <BibaMeetMine
          myGender={myGender}
          focusId={focusId}
          dayFirst={openDay ? openMine : null}
          onClose={() => {
            setMine(false);
            setFocusId(null);
          }}
          onCount={setPending}
        />
      )}
      {opened && proposing && (
        <BibaMeetPropose
          intents={proposable}
          horizonDays={state.limits.horizonDays}
          defaultIntent={activeTab}
          onClose={() => setProposing(false)}
          onCreated={() => {
            setProposing(false);
            notify("Ta proposition\nest en ligne.", "info");
          }}
        />
      )}
    </MeetPage>
  );
}
