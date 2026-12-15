// Forslag til middager.
//
// For hver tom dag får hver rett som passer dagtypen poeng, og retten med flest poeng velges.
// Poengene kommer fra fem ting: preferanse, tid siden sist, kostholdsmål, variasjon og litt tilfeldighet.
//
// ALLE VEKTER STÅR HER. Endre tallene for å justere hvordan forslagene blir.

import { hentRetter, hentPlandag, hentPlan, rettIngredienser } from './data.js?v=1.1';
import { dagtype, idag, leggTilDager, antallDager } from './dato.js?v=1.1';
import { GRUPPE, rettKategori } from './kosthold.js?v=1.1';

export const VEKTER = {
  // 1. Preferanse: poeng per skår. Ikke skåret regnes som 👌.
  skaar: { elsker: 3, ok: 1, nei: -5 },
  // Hvor mye voksne og barn teller, etter valgt vekting.
  vekting: {
    balansert: { voksne: 0.5, barn: 0.5 },
    voksne: { voksne: 0.8, barn: 0.2 },
    barn: { voksne: 0.2, barn: 0.8 },
  },
  // I helgene veier preferanse tyngre.
  preferanseHelg: 1.5,

  // 2. Tid siden sist: ett poeng per «dagerPerPoeng» dager, opp til «maks».
  dagerPerPoeng: 14,
  maksTidPoeng: 3,
  aldriSpist: 1.5, // middels

  // 3. Kostholdsmål (brukes først når appen har nok data, se kosthold.js).
  // Fisk og vegetar dyttes mot hverdager; i helgene teller kosthold mindre.
  kostholdHverdag: 2.5,
  kostholdHelg: 0.75,

  // 4. Variasjon
  rettIPerioden: -20,         // samme rett to ganger i perioden (nesten utelukket)
  sammeIngrediensPaaRad: -6,  // felles ingrediens med dagen før eller etter (ikke saus/krydder/annet)
  sammeKategoriEnDag: -1,     // samme slags middag dagen før (f.eks. rødt kjøtt)
  sammeKategoriToDager: -5,   // samme kategori begge de to forrige dagene

  // 5. Tilfeldighet: et tilfeldig tall mellom 0 og dette legges til.
  tilfeldighet: 1.5,
};

function kategoriFor(rett) {
  return rett ? rettKategori(rett) : null;
}

// Ingredienser som teller for variasjon. Saus, krydder og annet regnes ikke med.
function variasjonsIngredienser(rett) {
  return rett ? rettIngredienser(rett).filter((v) => v.kategori !== 'annet').map((v) => v.id) : [];
}

// Siste dato retten ble spist før en gitt dato (fra planen).
function sistFor(rettId, foerDato) {
  let sist = null;
  for (const [dato, p] of hentPlan()) {
    if (p.rettId === rettId && dato < foerDato && (!sist || dato > sist)) sist = dato;
  }
  return sist;
}

// ---------- Poeng for én rett på én dag ----------

function poeng(rett, dato, kontekst) {
  const { vekting, valgt, mal, telling } = kontekst;
  const helg = dagtype(dato) === 'helg';
  const v = VEKTER.vekting[vekting] || VEKTER.vekting.balansert;

  // 1. Preferanse
  const pV = VEKTER.skaar[rett.skarVoksne || 'ok'];
  const pB = VEKTER.skaar[rett.skarBarn || 'ok'];
  let sum = (v.voksne * pV + v.barn * pB) * (helg ? VEKTER.preferanseHelg : 1);

  // 2. Tid siden sist
  const sist = sistFor(rett.id, dato);
  sum += sist
    ? Math.min((antallDager(sist, dato) - 1) / VEKTER.dagerPerPoeng, VEKTER.maksTidPoeng)
    : VEKTER.aldriSpist;

  // 3. Kostholdsmål
  if (mal) {
    const vekt = helg ? VEKTER.kostholdHelg : VEKTER.kostholdHverdag;
    for (const gruppe of GRUPPE[kategoriFor(rett)] || []) {
      const maal = mal[gruppe];
      if (!maal) continue;
      const har = telling[gruppe] || 0;
      if (maal.min != null && har < maal.min) sum += vekt;
      if (maal.maks != null && har >= maal.maks) sum -= vekt;
    }
  }

  // 4. Variasjon
  if (valgt.has(rett.id)) sum += VEKTER.rettIPerioden;
  const igaar = rettPaa(leggTilDager(dato, -1), kontekst);
  const forigaar = rettPaa(leggTilDager(dato, -2), kontekst);
  const imorgen = rettPaa(leggTilDager(dato, 1), kontekst);
  const mine = variasjonsIngredienser(rett);
  if (mine.length && [igaar, imorgen].some((r) => variasjonsIngredienser(r).some((id) => mine.includes(id)))) {
    sum += VEKTER.sammeIngrediensPaaRad;
  }
  const kat = kategoriFor(rett);
  if (kat && kategoriFor(igaar) === kat) {
    sum += kategoriFor(forigaar) === kat ? VEKTER.sammeKategoriToDager : VEKTER.sammeKategoriEnDag;
  }

  // 5. Tilfeldighet
  sum += Math.random() * VEKTER.tilfeldighet;
  return sum;
}

// Retten på en dato: det vi nettopp har foreslått, ellers det som står i planen.
function rettPaa(dato, kontekst) {
  if (kontekst.nye.has(dato)) return kontekst.nye.get(dato);
  const p = hentPlandag(dato);
  return p && p.type === 'middag' ? hentRetter().find((r) => r.id === p.rettId) || null : null;
}

function lagKontekst(datoer, { vekting, mal }) {
  const valgt = new Set();
  const telling = {};
  for (const d of datoer) {
    const p = hentPlandag(d);
    if (p && p.rettId) {
      valgt.add(p.rettId);
      const rett = hentRetter().find((r) => r.id === p.rettId);
      for (const g of GRUPPE[kategoriFor(rett)] || []) telling[g] = (telling[g] || 0) + 1;
    }
  }
  return { vekting, mal, valgt, telling, nye: new Map() };
}

function velgBeste(dato, kontekst, utenom = null) {
  const type = dagtype(dato);
  const kandidater = hentRetter().filter((r) => (r.passer === type || r.passer === 'begge') && r.id !== utenom);
  let beste = null;
  let bestePoeng = -Infinity;
  for (const r of kandidater) {
    const p = poeng(r, dato, kontekst);
    if (p > bestePoeng) { beste = r; bestePoeng = p; }
  }
  return beste;
}

function registrer(rett, dato, kontekst) {
  kontekst.nye.set(dato, rett);
  kontekst.valgt.add(rett.id);
  for (const g of GRUPPE[kategoriFor(rett)] || []) kontekst.telling[g] = (kontekst.telling[g] || 0) + 1;
}

// ---------- Det sidene bruker ----------

// Fyller tomme dager fra i dag og framover. Gir Map(dato -> rett).
export function foreslaaPeriode(periode, { vekting = 'balansert', mal = null } = {}) {
  const datoer = [];
  for (let d = periode.start; d <= periode.slutt; d = leggTilDager(d, 1)) datoer.push(d);
  const kontekst = lagKontekst(datoer, { vekting, mal });
  const iDag = idag();
  for (const dato of datoer) {
    if (dato < iDag || hentPlandag(dato)) continue;
    const rett = velgBeste(dato, kontekst);
    if (rett) registrer(rett, dato, kontekst);
  }
  return kontekst.nye;
}

// Nytt forslag for én dag (bytter ut det som står der).
export function foreslaaDag(periode, dato, { vekting = 'balansert', mal = null } = {}) {
  const datoer = [];
  for (let d = periode.start; d <= periode.slutt; d = leggTilDager(d, 1)) if (d !== dato) datoer.push(d);
  const kontekst = lagKontekst(datoer, { vekting, mal });
  const naa = hentPlandag(dato);
  return velgBeste(dato, kontekst, naa && naa.rettId);
}
