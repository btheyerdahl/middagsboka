// Kosthold: telling, eget snitt, ukens mål og den rolige statuslinjen.
//
// Tonen er viktigst: appen roser når det går bedre enn vanlig, og sier ellers ingenting.
// Ingen advarsler, ingen røde tall.

import {
  hentPlandag, hentRett, hentVerdi, hentPlan, unntakFor, rettIngredienser, hentKategori,
} from './data.js?v=1.3';
import { FISK_OG_KJOTT } from './modell.js?v=1.3';
import { datoerMellom, leggTilDager, antallDager } from './dato.js?v=1.3';

// Helsedirektoratets råd, per uke.
//   mer:    vi vil gjerne ha mer, opp til «til»
//   mindre: vi vil gjerne ha mindre, ned til «til»
export const KOSTRAAD = {
  fisk: { retning: 'mer', fra: 2, til: 3, navn: 'fisk', tekst: '2–3 fiskemiddager i uka' },
  fetFisk: { retning: 'mer', fra: 1, til: 1, navn: 'fet fisk', tekst: 'minst én med fet fisk' },
  vegetar: { retning: 'mer', fra: 1, til: 2, navn: 'vegetar', tekst: '1–2 vegetarmiddager i uka' },
  rodt: { retning: 'mindre', til: 2, navn: 'rødt kjøtt', tekst: 'høyst omtrent 2 middager med rødt kjøtt' },
  bearbeidet: { retning: 'mindre', til: 0, navn: 'bearbeidet kjøtt', tekst: 'så lite bearbeidet kjøtt som mulig' },
};

// Hva slags middag (se rettKategori) -> kostholdsgrupper
export const GRUPPE = {
  fet_fisk: ['fisk', 'fetFisk'],
  mager_fisk: ['fisk'],
  vegetar: ['vegetar'],
  rodt_kjott: ['rodt'],
  bearbeidet_kjott: ['bearbeidet'],
  hvitt_kjott: [],
};

// Hva slags middag en rett er: 'fet_fisk', 'mager_fisk', 'rodt_kjott', 'hvitt_kjott',
// 'bearbeidet_kjott', 'vegetar', eller null hvis retten ikke har noen ingredienser.
//   1. Er hovedingrediensen fisk eller kjøtt, gjelder den.
//   2. Ellers: første andre ingrediens som er fisk eller kjøtt (pasta med bacon -> bearbeidet).
//   3. Ellers er middagen vegetar.
export function rettKategori(rett) {
  const ingredienser = rettIngredienser(rett);
  if (!ingredienser.length) return null;
  const hoved = hentVerdi(rett.hovedingrediensId);
  if (hoved && FISK_OG_KJOTT.includes(hoved.kategori)) return hoved.kategori;
  const annen = ingredienser.find((v) => FISK_OG_KJOTT.includes(v.kategori));
  return annen ? annen.kategori : 'vegetar';
}

// Har retten noe som teller som grønt / fullkorn?
export function rettTeller(rett, hva) {
  return rettIngredienser(rett).some((v) => hentKategori(v.kategori).teller === hva);
}

export const SNITT_UKER = 8;     // snittet regnes over de siste 8 ukene
export const OPPSTART_DAGER = 28; // de første 4 ukene: bare status, ingen mål

// ---------- Telling ----------

// Teller middagene på de gitte datoene. Dager i unntaksperioder hoppes over.
// «dager» = antall dager som har noe i planen (også restedager og ute/annet).
export function tell(datoer) {
  const t = { dager: 0, fisk: 0, fetFisk: 0, vegetar: 0, rodt: 0, bearbeidet: 0, gront: 0, fullkorn: 0 };
  for (const dato of datoer) {
    if (unntakFor(dato)) continue;
    const p = hentPlandag(dato);
    if (!p) continue;
    t.dager += 1;
    if (p.type !== 'middag') continue;
    const rett = hentRett(p.rettId);
    if (!rett) continue;
    for (const g of GRUPPE[rettKategori(rett)] || []) t[g] += 1;
    if (rettTeller(rett, 'gront')) t.gront += 1;
    if (rettTeller(rett, 'fullkorn')) t.fullkorn += 1;
  }
  return t;
}

// Gjør en telling om til «per uke».
export function perUke(t) {
  const ut = {};
  for (const g of Object.keys(KOSTRAAD)) ut[g] = t.dager ? (t[g] / t.dager) * 7 : 0;
  return ut;
}

// ---------- Eget snitt ----------

// Snitt per uke de siste 8 ukene før en dato. oppstart = true hvis vi har for lite data.
export function snitt(foerDato) {
  const fra = leggTilDager(foerDato, -SNITT_UKER * 7);
  const t = tell(datoerMellom(fra, leggTilDager(foerDato, -1)));
  // Alle dager med data før datoen (for å vite om oppstarten er over).
  let alleDager = 0;
  for (const dato of hentPlan().keys()) if (dato < foerDato && !unntakFor(dato)) alleDager += 1;
  return { perUke: perUke(t), dager: t.dager, oppstart: alleDager < OPPSTART_DAGER };
}

// ---------- Mål: ett steg bedre enn snittet, i retning kostrådene ----------

export function ukemaal(snittPerUke) {
  const maal = {};
  for (const [g, r] of Object.entries(KOSTRAAD)) {
    const s = snittPerUke[g];
    if (r.retning === 'mer') {
      // 1,2 -> 2;  2,0 -> 3;  men ikke over øvre råd
      maal[g] = { min: Math.min(Math.floor(s) + 1, r.til) };
    } else if (s > r.til) {
      // 3,5 -> 3;  3,0 -> 2;  men ikke under rådet
      maal[g] = { maks: Math.max(Math.ceil(s) - 1, r.til) };
    } else {
      // Allerede innenfor rådet: hold nivået
      maal[g] = { maks: Math.min(Math.round(s), r.til) };
    }
  }
  return maal;
}

// Målet omregnet til antall middager i en periode. null = ingen mål (oppstart eller unntak).
export function periodemaal(periode) {
  const s = snitt(periode.start);
  if (s.oppstart) return null;
  const dager = datoerMellom(periode.start, periode.slutt).filter((d) => !unntakFor(d)).length;
  if (dager === 0) return null;
  const uke = ukemaal(s.perUke);
  const mal = {};
  for (const [g, m] of Object.entries(uke)) {
    mal[g] = m.min != null ? { min: Math.round((m.min * dager) / 7) } : { maks: Math.round((m.maks * dager) / 7) };
  }
  return mal;
}

// ---------- Statuslinje under planen ----------

// Gir { tekst, lesetekst, ros } eller null (ingenting planlagt, eller bare unntaksdager).
export function status(periode) {
  const datoer = datoerMellom(periode.start, periode.slutt);
  const t = tell(datoer);
  if (t.dager === 0) return null;

  const tekst = `🐟 ${t.fisk} (${t.fetFisk} fet) · 🌱 ${t.vegetar} · 🥩 ${t.rodt} · 🥦 ${t.gront} · 🌾 ${t.fullkorn}`;
  const lesetekst = `Fisk ${t.fisk}, av dem ${t.fetFisk} fet. Vegetar ${t.vegetar}. Rødt kjøtt ${t.rodt}. `
    + `Med grønt ${t.gront}. Med fullkorn ${t.fullkorn}.`;

  // Ros: bare når vi har nok data til et snitt, og bare når det går bedre enn vanlig.
  let ros = null;
  const s = snitt(periode.start);
  if (!s.oppstart) {
    const naa = perUke(t);
    const tid = antallDager(periode.start, periode.slutt) === 7 ? 'denne uka' : 'i denne perioden';
    const kandidater = [
      ['fisk', 'mer', `Mer fisk enn vanlig ${tid} 👍`],
      ['vegetar', 'mer', `Flere vegetarmiddager enn vanlig ${tid} 👍`],
      ['rodt', 'mindre', `Mindre rødt kjøtt enn vanlig ${tid} 👍`],
      ['fetFisk', 'mer', `Mer fet fisk enn vanlig ${tid} 👍`],
      ['bearbeidet', 'mindre', `Mindre bearbeidet kjøtt enn vanlig ${tid} 👍`],
    ];
    for (const [g, retning, melding] of kandidater) {
      const forskjell = naa[g] - s.perUke[g];
      if ((retning === 'mer' && forskjell >= 0.75) || (retning === 'mindre' && forskjell <= -0.75)) {
        ros = melding;
        break;
      }
    }
  }
  return { tekst, lesetekst, ros, telling: t, snitt: s };
}
