// Datalaget: holder en sanntidskopi av databasen i minnet, og har funksjonene som lagrer.
//
// Sidene leser med hent...()-funksjonene og kaller abonner() for å bli tegnet på nytt
// når noe endres (også når endringen kommer fra den andre telefonen).
//
// Lagring venter ikke på svar fra serveren. Firestore oppdaterer kopien på telefonen med én gang,
// og sender endringen når det er nett. Derfor fungerer appen også med dårlig dekning.

import {
  db, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp,
  deleteField, feilmelding,
} from './firebase.js?v=1.3';
import { normaliser, pentNavn, FASTE_KATEGORIER } from './modell.js?v=1.3';
import { idag, datoerMellom } from './dato.js?v=1.3';

const SAMLINGER = ['verdier', 'retter', 'plan', 'perioder', 'unntak', 'kategorier'];

const tilstand = {
  verdier: new Map(), // ingredienser: { navn, kategori }
  kategorier: new Map(), // egne ingredienskategorier: { navn, emoji, teller }
  retter: new Map(),
  plan: new Map(), // nøkkel = dato, f.eks. "2026-12-15"
  perioder: new Map(),
  unntak: new Map(), // unntaksperioder (jul, påske, ferie): { navn, start, slutt }
  lastet: new Set(),
};

const lyttere = new Set();
let stoppere = [];
let feilVarsler = () => {};

function varsle() {
  for (const fn of lyttere) fn();
}

// ---------- Start og stopp ----------

export function startSynk({ vedFeil } = {}) {
  stoppSynk();
  if (vedFeil) feilVarsler = vedFeil;
  stoppere = SAMLINGER.map((navn) => onSnapshot(collection(db, navn),
    (snap) => {
      const kart = new Map();
      snap.forEach((d) => kart.set(d.id, { id: d.id, ...d.data() }));
      tilstand[navn] = kart;
      tilstand.lastet.add(navn);
      if (erLastet()) planleggFlytting();
      varsle();
    },
    (err) => feilVarsler(feilmelding(err))));
}

export function stoppSynk() {
  stoppere.forEach((stopp) => stopp());
  stoppere = [];
  clearTimeout(flytteTimer);
  for (const navn of SAMLINGER) tilstand[navn] = new Map();
  tilstand.lastet.clear();
}

// Kaller fn nå og hver gang data endres. Returnerer en funksjon som stopper abonnementet.
export function abonner(fn) {
  lyttere.add(fn);
  fn();
  return () => lyttere.delete(fn);
}

export function erLastet() {
  return SAMLINGER.every((n) => tilstand.lastet.has(n));
}

// ---------- Lesing ----------

const sammenlign = (a, b) => a.navn.localeCompare(b.navn, 'nb');

// Ingredienser (lagret i samlingen «verdier»), sortert etter navn.
export function hentVerdier() {
  return [...tilstand.verdier.values()].sort(sammenlign);
}

export function hentVerdi(id) {
  return (id && tilstand.verdier.get(id)) || null;
}

export function finnVerdiMedNavn(navn) {
  const n = normaliser(navn);
  return hentVerdier().find((v) => normaliser(v.navn) === n) || null;
}

// Alle ingredienskategorier: de faste først, så egne i den rekkefølgen de ble laget.
export function hentKategorier() {
  const egne = [...tilstand.kategorier.values()]
    .map((k) => ({ ...k, egen: true }))
    .sort((a, b) => (a.nr || 0) - (b.nr || 0) || a.navn.localeCompare(b.navn, 'nb'));
  return [...FASTE_KATEGORIER, ...egne];
}

// En ingredienskategori, eller en nøytral reserve hvis den ikke finnes (f.eks. slettet).
export function hentKategori(id) {
  return FASTE_KATEGORIER.find((k) => k.id === id)
    || (id && tilstand.kategorier.get(id))
    || { id: null, navn: 'Uten kategori', emoji: '❔', teller: null };
}

// Rettens ingredienser: hovedingrediensen først, så resten. Bare de som finnes.
export function rettIngredienser(rett) {
  if (!rett) return [];
  const ider = [rett.hovedingrediensId, ...(rett.ingrediensIder || [])];
  return [...new Set(ider)].map(hentVerdi).filter(Boolean);
}

export function hentRetter() {
  return [...tilstand.retter.values()].sort(sammenlign);
}

export function hentRett(id) {
  return (id && tilstand.retter.get(id)) || null;
}

export function hentPlan() {
  return tilstand.plan;
}

export function hentPlandag(dato) {
  return tilstand.plan.get(dato) || null;
}

// Perioder sortert etter startdato.
export function hentPerioder() {
  return [...tilstand.perioder.values()].sort((a, b) => a.start.localeCompare(b.start));
}

export function hentPeriode(id) {
  return (id && tilstand.perioder.get(id)) || null;
}

export function periodeForDato(dato) {
  return hentPerioder().find((p) => p.start <= dato && dato <= p.slutt) || null;
}

// Perioden som er mest aktuell nå: den som inneholder i dag, ellers den neste, ellers den siste.
export function aktuellPeriode() {
  const iDag = idag();
  const perioder = hentPerioder();
  return periodeForDato(iDag)
    || perioder.find((p) => p.start > iDag)
    || perioder[perioder.length - 1]
    || null;
}

export function hentUnntak() {
  return [...tilstand.unntak.values()].sort((a, b) => a.start.localeCompare(b.start));
}

// Unntaksperioden en dato ligger i, eller null.
export function unntakFor(dato) {
  return hentUnntak().find((u) => u.start <= dato && dato <= u.slutt) || null;
}

// Hvor mange retter bruker en ingrediens?
export function antallRetterMedVerdi(verdi) {
  return hentRetter().filter((r) => r.hovedingrediensId === verdi.id
    || (r.ingrediensIder || []).includes(verdi.id)).length;
}

export function antallVerdierMedKategori(kategoriId) {
  return hentVerdier().filter((v) => v.kategori === kategoriId).length;
}

// Historikk utledes fra planen: middager med denne retten fram til og med i dag.
export function historikk(rettId) {
  const iDag = idag();
  const datoer = [];
  for (const [dato, p] of tilstand.plan) {
    if (p.type === 'middag' && p.rettId === rettId && dato <= iDag) datoer.push(dato);
  }
  datoer.sort();
  return { antall: datoer.length, sist: datoer[datoer.length - 1] || null, datoer };
}

// Står retten i planen (fortid eller framtid)?
export function antallIPlan(rettId) {
  let n = 0;
  for (const p of tilstand.plan.values()) if (p.rettId === rettId) n += 1;
  return n;
}

// ---------- Lagring ----------

// Sender en skriving og viser en melding hvis den blir avvist. Venter ikke på serveren.
function send(lovnad) {
  lovnad.catch((err) => feilVarsler(feilmelding(err)));
}

// Lagrer en rett. Nye ingredienser (skrevet inn for første gang) lages samtidig.
//
//   ingr: { hoved: { id } | { ny: { navn, kategori } } | null,
//           andre: [ { id } | { ny: { navn, kategori } }, ... ] }
//
// Returnerer rettens id.
export function lagreRett(rettId, data, ingr) {
  const batch = writeBatch(db);
  const rettRef = rettId ? doc(db, 'retter', rettId) : doc(collection(db, 'retter'));
  const nyeIder = new Map(); // normalisert navn -> id, så samme nye navn bare lages én gang

  function idFor(valg) {
    if (!valg) return null;
    if (valg.id) return valg.id;
    const n = normaliser(valg.ny.navn);
    if (nyeIder.has(n)) return nyeIder.get(n);
    // Kanskje den finnes likevel (f.eks. laget på den andre telefonen).
    const finnes = finnVerdiMedNavn(valg.ny.navn);
    if (finnes) return finnes.id;
    const vRef = doc(collection(db, 'verdier'));
    batch.set(vRef, { navn: pentNavn(valg.ny.navn), kategori: valg.ny.kategori || null, opprettet: serverTimestamp() });
    nyeIder.set(n, vRef.id);
    return vRef.id;
  }

  const hovedId = idFor(ingr.hoved);
  const andre = [...new Set((ingr.andre || []).map(idFor).filter(Boolean))].filter((id) => id !== hovedId);

  const rett = {
    navn: pentNavn(data.navn),
    hovedingrediensId: hovedId,
    ingrediensIder: andre,
    passer: data.passer || 'begge',
    skarVoksne: data.skarVoksne || null,
    skarBarn: data.skarBarn || null,
    lenke: (data.lenke || '').trim(),
    notat: (data.notat || '').trim(),
    endret: serverTimestamp(),
  };
  if (!rettId) rett.opprettet = serverTimestamp();

  if (rettId) batch.update(rettRef, rett);
  else batch.set(rettRef, rett);
  send(batch.commit());
  return rettRef.id;
}

// Endrer bare skår (brukes også fra «I dag»).
export function lagreSkaar(rettId, endringer) {
  send(updateDoc(doc(db, 'retter', rettId), { ...endringer, endret: serverTimestamp() }));
}

export function slettRett(rettId) {
  send(deleteDoc(doc(db, 'retter', rettId)));
}

export function oppdaterVerdi(verdiId, endringer) {
  const e = { ...endringer };
  if (e.navn != null) e.navn = pentNavn(e.navn);
  send(updateDoc(doc(db, 'verdier', verdiId), e));
}

export function slettVerdi(verdiId) {
  send(deleteDoc(doc(db, 'verdier', verdiId)));
}

// ---------- Egne kategorier ----------

// Lager eller endrer en egen kategori. Returnerer id-en.
export function lagreKategori(kategoriId, { navn, emoji, teller }) {
  const ref = kategoriId ? doc(db, 'kategorier', kategoriId) : doc(collection(db, 'kategorier'));
  const k = { navn: pentNavn(navn), emoji: (emoji || '').trim() || '🏷️', teller: teller || null };
  if (!kategoriId) k.nr = Date.now();
  // Legges også i minnet med én gang, så den kan brukes før databasen svarer.
  tilstand.kategorier.set(ref.id, { id: ref.id, ...(tilstand.kategorier.get(ref.id) || {}), ...k });
  send(kategoriId ? updateDoc(ref, k) : setDoc(ref, k));
  return ref.id;
}

export function slettKategori(kategoriId) {
  send(deleteDoc(doc(db, 'kategorier', kategoriId)));
}

// ---------- Flytting fra gammel modell (versjon 1.0) ----------
//
// Før: hver rett hadde hoveddelId, tilbehorId og grontId, og hver verdi hadde «felt».
// Nå: hovedingrediensId og ingrediensIder, og hver ingrediens har en kategori.
// Kjøres automatisk når appen ser gamle data. Gir samme resultat hvis to telefoner gjør det samtidig.

const GAMMEL_HOVEDDEL = {
  fet_fisk: 'fet_fisk', mager_fisk: 'mager_fisk', rodt_kjott: 'rodt_kjott',
  hvitt_kjott: 'hvitt_kjott', bearbeidet_kjott: 'bearbeidet_kjott', vegetar: 'vegetarprotein',
};

function nyKategoriFor(v) {
  if (v.felt === 'hoveddel') return GAMMEL_HOVEDDEL[v.kategori] || 'annet';
  if (v.felt === 'tilbehor') {
    if (v.fullkorn) return 'fullkorn';
    return normaliser(v.navn).includes('potet') ? 'poteter' : 'karbo';
  }
  if (v.felt === 'gront') return 'gronnsaker';
  return v.kategori || null;
}

let flytter = false;
let flytteTimer = null;

// Venter litt, så alle samlingene har kommet inn før vi ser etter gamle data.
function planleggFlytting() {
  clearTimeout(flytteTimer);
  flytteTimer = setTimeout(flyttGamleData, 300);
}

function flyttGamleData() {
  if (!erLastet()) return;
  const gamleVerdier = [...tilstand.verdier.values()].filter((v) => v.felt);
  const gamleRetter = [...tilstand.retter.values()]
    .filter((r) => 'hoveddelId' in r || 'tilbehorId' in r || 'grontId' in r);
  if (flytter || (!gamleVerdier.length && !gamleRetter.length)) return;
  flytter = true;

  // Samme navn i flere felt (f.eks. «Bønner» som både hoveddel og grønt) blir én ingrediens.
  // Hoveddel vinner, deretter tilbehør, så grønt; ved likhet laveste id.
  const rang = { hoveddel: 0, tilbehor: 1, gront: 2 };
  const sortert = [...tilstand.verdier.values()].sort((a, b) => (rang[a.felt] ?? -1) - (rang[b.felt] ?? -1)
    || (a.id < b.id ? -1 : 1));
  const beholdt = new Map(); // normalisert navn -> id
  const peker = new Map();   // gammel id -> ny id
  const ops = [];
  for (const v of sortert) {
    const n = normaliser(v.navn);
    if (beholdt.has(n)) {
      peker.set(v.id, beholdt.get(n));
      ops.push((b) => b.delete(doc(db, 'verdier', v.id)));
      continue;
    }
    beholdt.set(n, v.id);
    peker.set(v.id, v.id);
    if (v.felt) {
      const kategori = nyKategoriFor(v);
      ops.push((b) => b.update(doc(db, 'verdier', v.id), { kategori, felt: deleteField(), fullkorn: deleteField() }));
    }
  }
  const ny = (id) => (id && peker.get(id)) || null;
  for (const r of gamleRetter) {
    const hoved = ny(r.hoveddelId) || r.hovedingrediensId || null;
    const andre = [...new Set([...(r.ingrediensIder || []), ny(r.tilbehorId), ny(r.grontId)].filter(Boolean))]
      .filter((id) => id !== hoved);
    ops.push((b) => b.update(doc(db, 'retter', r.id), {
      hovedingrediensId: hoved, ingrediensIder: andre,
      hoveddelId: deleteField(), tilbehorId: deleteField(), grontId: deleteField(),
    }));
  }
  // Firestore tillater 500 operasjoner per batch.
  const lovnader = [];
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach((op) => op(batch));
    lovnader.push(batch.commit());
  }
  Promise.all(lovnader)
    .catch((err) => feilVarsler(feilmelding(err)))
    .finally(() => { flytter = false; planleggFlytting(); });
}

export function lagrePeriode(periodeId, { start, slutt }) {
  const ref = periodeId ? doc(db, 'perioder', periodeId) : doc(collection(db, 'perioder'));
  send(setDoc(ref, { start, slutt, endret: serverTimestamp() }));
  return ref.id;
}

// Sletter perioden og middagene som er planlagt i den.
export function slettPeriode(periodeId) {
  const p = hentPeriode(periodeId);
  if (!p) return;
  const batch = writeBatch(db);
  for (const dato of datoerMellom(p.start, p.slutt)) {
    if (tilstand.plan.has(dato)) batch.delete(doc(db, 'plan', dato));
  }
  batch.delete(doc(db, 'perioder', periodeId));
  send(batch.commit());
}

// ---------- Unntaksperioder ----------

export function lagreUnntak(unntakId, { navn, start, slutt }) {
  const ref = unntakId ? doc(db, 'unntak', unntakId) : doc(collection(db, 'unntak'));
  send(setDoc(ref, { navn, start, slutt, endret: serverTimestamp() }));
  return ref.id;
}

// Sletter bare unntaksperioden. Middagene i den blir liggende, og telles med igjen.
export function slettUnntak(unntakId) {
  send(deleteDoc(doc(db, 'unntak', unntakId)));
}

// ---------- Eksport ----------

// Alle data som et vanlig objekt, klart for JSON. Tidsstempler blir tekst.
export function eksporter() {
  const tilTekst = (v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v);
  const ut = { app: 'Middagsboka', versjon: 1, eksportert: new Date().toISOString() };
  for (const navn of SAMLINGER) {
    ut[navn] = [...tilstand[navn].values()].map((obj) => {
      const kopi = {};
      for (const [k, v] of Object.entries(obj)) kopi[k] = tilTekst(v);
      return kopi;
    });
  }
  return ut;
}

// Bytter innholdet i to dager (flytting). Er den ene dagen tom, blir det en vanlig flytting.
export function byttPlandager(datoA, datoB) {
  const a = hentPlandag(datoA);
  const b = hentPlandag(datoB);
  const batch = writeBatch(db);
  const kopi = (x) => ({ type: x.type, rettId: x.rettId || null, endret: serverTimestamp() });
  if (b) batch.set(doc(db, 'plan', datoA), kopi(b)); else batch.delete(doc(db, 'plan', datoA));
  if (a) batch.set(doc(db, 'plan', datoB), kopi(a)); else batch.delete(doc(db, 'plan', datoB));
  send(batch.commit());
}

// En dag i planen: { type: 'middag', rettId } | { type: 'rest' } | { type: 'ute' }
export function lagrePlandag(dato, data) {
  send(setDoc(doc(db, 'plan', dato), { type: data.type, rettId: data.rettId || null, endret: serverTimestamp() }));
}

// Lagrer flere middager på én gang. retter: Map(dato -> rett)
export function lagrePlandager(retter) {
  const batch = writeBatch(db);
  for (const [dato, rett] of retter) {
    batch.set(doc(db, 'plan', dato), { type: 'middag', rettId: rett.id, endret: serverTimestamp() });
  }
  send(batch.commit());
}

// Skårkortet for en dag er ferdig (skåret eller lukket). Lagres på dagen, så det forsvinner på begge telefonene.
export function avsluttSkaarkort(dato) {
  send(updateDoc(doc(db, 'plan', dato), { skaarkort: 'ferdig' }));
}

export function slettPlandag(dato) {
  send(deleteDoc(doc(db, 'plan', dato)));
}
