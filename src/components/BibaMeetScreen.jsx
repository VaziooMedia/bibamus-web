// ============================================================
// BibaMeet (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md) : rencontrer de nouvelles personnes autour d'un verre, en amical, en pro ou en rencard.
// Les deux premières étapes : l'ÉCRAN D'OUVERTURE puis la LISTE DES PROPOSITIONS :
//   - à la première ouverture, un écran sobre : les règles en trois lignes, la date de naissance à confirmer (elle est alors verrouillée : le serveur la garde),
//     les intentions (Rencard n'est pas choisi d'avance), la distance (de 10 à 50 km), la photo de profil si elle manque, et la case d'accord (jamais cochée d'avance) ;
//   - ensuite, la page : le bandeau, les onglets des intentions choisies, la photo à ajouter si elle manque (sans photo, on ne peut ni proposer ni répondre),
//     puis une carte par proposition de l'intention choisie (photo, prénom et âge, ville, Bibax en commun, lieu, moment, mot, « Sans alcool », places ; jamais de distance).
// Le « + » pour proposer, « Je suis partant », « Mes propositions » et les réglages viennent dans les étapes suivantes. Tout passe par des fonctions du serveur (src/data/bibaMeet.js).
// Le bouton de l'accueil reste « Soon » (Gestion → Système → Affichage) tant que l'équipe ne l'ouvre pas : personne n'arrive ici avant.
// ============================================================
import React, { useCallback, useEffect, useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { FeatureTitle } from "./FeatureTitle.jsx";
import { PageHeader, PageFooterNav, PrimaryButton, BlockTitle } from "./ui.jsx";
import { PillTabs, venuePillStyle } from "./PillTabs.jsx";
import { RadiusRange } from "./RadiusRange.jsx";
import { notify } from "./MessageToast.jsx";
import { computeAgeFromBirthDate } from "../utils.js";
import { loadMeetState, openMeet, loadMeetProposals, meetWhen, meetSeatsText, meetErrorText, MEET_FAILED, MEET_INTENTS, MEET_RADIUS, MEET_ADULT_AGE } from "../data/bibaMeet.js";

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
function MeetPage({ onBack, children }) {
  return (
    <div data-bibameet style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <FeatureTitle icon="meet" iconSize={36} motif="meet">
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
  const [intents, setIntents] = useState(() => new Set(state.intents.length ? state.intents : ["amical", "pro"]));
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
        <div role="group" aria-label="Intentions" style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {MEET_INTENTS.map((i) => (
            <button key={i.key} type="button" data-meet-intent={i.key} aria-pressed={intents.has(i.key)} onClick={() => toggleIntent(i.key)} style={venuePillStyle(intents.has(i.key))}>
              {i.label}
            </button>
          ))}
        </div>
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
function ProposalCard({ proposal: p }) {
  const who = [p.city, p.commonBibax > 0 ? `${p.commonBibax} Bibax en commun` : null].filter(Boolean).join(" · ");
  const seats = meetSeatsText(p);
  return (
    <div data-meet-card={p.id} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "10px" }}>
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

// Les cartes de l'intention choisie. `null` : lecture en cours (rien à montrer) ; "failed" : lecture impossible.
function ProposalList({ intent }) {
  const [list, setList] = useState(null);
  const load = useCallback(async () => {
    setList(null);
    const result = await loadMeetProposals(intent);
    setList(result.error ? "failed" : result.proposals);
  }, [intent]);
  useEffect(() => {
    load();
  }, [load]);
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
        <ProposalCard key={p.id} proposal={p} />
      ))}
    </div>
  );
}

function MeetHome({ state, goToPhoto }) {
  const tabs = MEET_INTENTS.filter((i) => state.intents.includes(i.key)).map((i) => ({ key: i.key, label: i.label }));
  const [tab, setTab] = useState(tabs.length ? tabs[0].key : null);
  return (
    <>
      {tabs.length > 0 && <PillTabs tabs={tabs} active={tab} onChange={setTab} />}
      {!state.hasPhoto && (
        <div style={{ marginBottom: "18px" }}>
          <PhotoRow onClick={goToPhoto} />
        </div>
      )}
      {tab && <ProposalList key={tab} intent={tab} />}
    </>
  );
}

// `hasLocalPhoto` : l'app connaît déjà la photo (elle vient d'être ajoutée), même si le serveur ne l'a pas encore reçue.
export function BibaMeetScreen({ onBack, goToPhoto, hasLocalPhoto = false }) {
  const [state, setState] = useState(null); // null : lecture en cours ; "failed" : lecture impossible
  const load = useCallback(async () => {
    setState(null);
    const result = await loadMeetState();
    setState(result.error ? "failed" : { ...result.state, hasPhoto: result.state.hasPhoto || hasLocalPhoto });
  }, [hasLocalPhoto]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <MeetPage onBack={onBack}>
      {state === "failed" && (
        <div data-meet-failed style={{ textAlign: "center", margin: "24px 0" }}>
          <p style={{ fontSize: "14px", color: COLORS.inkSoft, margin: "0 0 12px", whiteSpace: "pre-line" }}>{MEET_FAILED}</p>
          <button type="button" aria-label="Réessayer" onClick={load} style={{ background: "none", border: "none", padding: "8px", cursor: "pointer", display: "inline-flex" }}>
            <NavIcon name="refresh" size={22} color={COLORS.amber} />
          </button>
        </div>
      )}
      {state && state !== "failed" && !state.opened && <MeetOpening state={state} onOpened={setState} goToPhoto={goToPhoto} />}
      {state && state !== "failed" && state.opened && <MeetHome state={state} goToPhoto={goToPhoto} />}
    </MeetPage>
  );
}
