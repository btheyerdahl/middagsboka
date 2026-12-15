// Datalaget: holder en sanntidskopi av databasen i minnet, og har funksjonene som lagrer.
//
// Sidene leser med hent...()-funksjonene og kaller abonner() for å bli tegnet på nytt
// når noe endres (også når endringen kommer fra den andre telefonen).
//
// Lagring venter ikke på svar fra serveren. Firestore oppdaterer kopien på telefonen med én gang,
// og sender endringen når det er nett. Derfor fungerer appen også med dårlig dekning.

import {
  db, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp,
  feilmelding,
} from './firebase.js?v=1.0';
import { normaliser, pentNavn, RETTFELT } from './modell.js?v=1.0';
import { idag, datoerMellom } from './dato.js?v=1.0';

const SAMLINGER = ['verdier', 'retter', 'plan', 'perioder', 'unntak'];

const tilstand = {
  verdier: new Map(),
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
      varsle();
    },
    (err) => feilVarsler(feilmelding(err))));
}

export function stoppSynk() {
  stoppere.forEach((stopp) => stopp());
  stoppere = [];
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

export function hentVerdier(felt) {
  const alle = [...tilstand.verdier.values()];
  return (felt ? alle.filter((v) => v.felt === felt) : alle).sort(sammenlign);
}

export function hentVerdi(id) {
  return (id && tilstand.verdier.get(id)) || null;
}

export function finnVerdiMedNavn(felt, navn) {
  const n = normaliser(navn);
  return hentVerdier(felt).find((v) => normaliser(v.navn) === n) || null;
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

// Hvor mange retter bruker en verdi?
export function antallRetterMedVerdi(verdi) {
  const felt = RETTFELT[verdi.felt];
  return hentRetter().filter((r) => r[felt] === verdi.id).length;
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

// Lagrer en rett. Nye verdier (skrevet inn for første gang) lages samtidig.
//
//   felter: { hoveddel: { id } | { ny: { navn, kategori } } | null, tilbehor: ..., gront: ... }
//
// Returnerer rettens id.
export function lagreRett(rettId, data, felter) {
  const batch = writeBatch(db);
  const rettRef = rettId ? doc(db, 'retter', rettId) : doc(collection(db, 'retter'));

  const rett = {
    navn: pentNavn(data.navn),
    passer: data.passer || 'begge',
    skarVoksne: data.skarVoksne || null,
    skarBarn: data.skarBarn || null,
    lenke: (data.lenke || '').trim(),
    notat: (data.notat || '').trim(),
    endret: serverTimestamp(),
  };
  if (!rettId) rett.opprettet = serverTimestamp();

  for (const [felt, feltnavn] of Object.entries(RETTFELT)) {
    const valg = felter[felt];
    if (!valg) {
      rett[feltnavn] = null;
    } else if (valg.id) {
      rett[feltnavn] = valg.id;
    } else {
      // Ny verdi, men sjekk om den finnes likevel (f.eks. laget på den andre telefonen).
      const finnes = finnVerdiMedNavn(felt, valg.ny.navn);
      if (finnes) {
        rett[feltnavn] = finnes.id;
      } else {
        const vRef = doc(collection(db, 'verdier'));
        batch.set(vRef, lagVerdiData(felt, valg.ny));
        rett[feltnavn] = vRef.id;
      }
    }
  }

  if (rettId) batch.update(rettRef, rett);
  else batch.set(rettRef, rett);
  send(batch.commit());
  return rettRef.id;
}

function lagVerdiData(felt, { navn, kategori, fullkorn }) {
  const v = { navn: pentNavn(navn), felt, opprettet: serverTimestamp() };
  if (felt === 'hoveddel') v.kategori = kategori || null;
  if (felt === 'tilbehor') v.fullkorn = Boolean(fullkorn);
  return v;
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
