// «Plan»: planleggingsperioder og middagene i dem.

import { el, tegn, aapneArk, melding, knapperad } from '../ui.js?v=1.4';
import {
  abonner, erLastet, hentPerioder, hentPeriode, aktuellPeriode, lagrePeriode, slettPeriode,
  hentPlandag, lagrePlandag, lagrePlandager, slettPlandag, byttPlandager, hentRetter, historikk, rettIngredienser,
} from '../data.js?v=1.4';
import { foreslaaPeriode, foreslaaDag } from '../forslag.js?v=1.4';
import {
  status, periodemaal, snitt, ukemaal, KOSTRAAD, SNITT_UKER, rettKategori,
} from '../kosthold.js?v=1.4';
import {
  idag, leggTilDager, datoerMellom, pentDato, kortDato, periodeTekst, antallDager, dagtype, merkedag,
} from '../dato.js?v=1.4';
import { kategori, normaliser } from '../modell.js?v=1.4';
import { dagRad, dagInnhold, TYPER } from '../plandag.js?v=1.4';
import { aapneRettskjema } from '../rettskjema.js?v=1.4';
import { visHandleoversikt } from '../handleoversikt.js?v=1.4';

const MAKS_DAGER = 28;

// Hvilken periode som vises. Huskes mens appen er åpen.
let valgtPeriodeId = null;
// Tegner siden på nytt (settes når siden vises).
let tegnPaaNytt = () => {};

// Vekting for forslag: 'balansert' | 'voksne' | 'barn'. Huskes på telefonen.
let vekting = localStorage.getItem('middagsboka-vekting') || 'balansert';

// Kostholdsmålet for perioden (null de første fire ukene).
function kostholdsmaal(periode) {
  return periodemaal(periode);
}

function foreslaaTommeDager(periode) {
  if (hentRetter().length === 0) {
    melding('Legg inn noen retter i kartoteket først');
    return;
  }
  const nye = foreslaaPeriode(periode, { vekting, mal: kostholdsmaal(periode) });
  if (nye.size === 0) {
    melding('Ingen tomme dager å fylle fra i dag og framover');
    return;
  }
  lagrePlandager(nye);
  melding(nye.size === 1 ? 'Foreslo middag for 1 dag' : `Foreslo middag for ${nye.size} dager`);
}

function nyttForslag(periode, dato) {
  const rett = foreslaaDag(periode, dato, { vekting, mal: kostholdsmaal(periode) });
  if (!rett) {
    melding('Fant ingen andre retter som passer denne dagen');
    return;
  }
  lagrePlandag(dato, { type: 'middag', rettId: rett.id });
}

function forslagsknapp(periode, dato) {
  const p = hentPlandag(dato);
  if (p && p.type !== 'middag') return null; // ikke på restedager og ute/annet
  return el('button', {
    type: 'button', class: 'forslagsknapp', 'aria-label': `Nytt forslag for ${pentDato(dato)}`,
    onclick: () => nyttForslag(periode, dato),
  }, '🔄');
}

export function vis(beholder) {
  function tegnSide() {
    if (!erLastet()) { tegn(beholder, el('p', {}, 'Henter planen …')); return; }
    const perioder = hentPerioder();
    if (!hentPeriode(valgtPeriodeId)) valgtPeriodeId = aktuellPeriode() ? aktuellPeriode().id : null;
    const periode = hentPeriode(valgtPeriodeId);

    if (!periode) {
      tegn(beholder,
        el('div', { class: 'kort tomt' },
          el('p', {}, 'Ingen planer ennå.'),
          el('p', {}, 'Lag en periode, for eksempel uka fram til neste handletur.'),
          el('button', { type: 'button', class: 'knapp primaer', onclick: () => periodeskjema() }, '+ Ny periode')));
      return;
    }

    const indeks = perioder.findIndex((p) => p.id === periode.id);
    const forrige = perioder[indeks - 1];
    const neste = perioder[indeks + 1];
    const datoer = datoerMellom(periode.start, periode.slutt);
    const planlagt = datoer.filter((d) => hentPlandag(d)).length;

    tegn(beholder,
      el('div', { class: 'periodehode' },
        el('button', {
          type: 'button', class: 'ikonknapp pil', 'aria-label': 'Forrige periode', disabled: !forrige,
          onclick: () => { valgtPeriodeId = forrige.id; tegnSide(); },
        }, '‹'),
        el('button', { type: 'button', class: 'periodetittel', onclick: () => periodeskjema(periode) },
          el('span', { class: 'periodetittel-tekst' }, periodeTekst(periode.start, periode.slutt)),
          el('span', { class: 'periodetittel-info' }, `${planlagt} av ${datoer.length} dager planlagt · Endre`)),
        el('button', {
          type: 'button', class: 'ikonknapp pil', 'aria-label': 'Neste periode', disabled: !neste,
          onclick: () => { valgtPeriodeId = neste.id; tegnSide(); },
        }, '›')),
      el('div', { class: 'vektingsrad' },
        el('p', { class: 'etikett' }, 'Forslag tar mest hensyn til'),
        knapperad({
          etikett: 'Vekting for forslag',
          verdi: vekting,
          valg: [
            { id: 'balansert', etikett: 'Alle' },
            { id: 'voksne', etikett: 'Voksne' },
            { id: 'barn', etikett: 'Barn' },
          ],
          vedEndring: (ny) => { vekting = ny; localStorage.setItem('middagsboka-vekting', ny); },
        }).node),
      el('div', { class: 'dagliste' }, datoer.map((d) => dagRad(d, {
        vedTrykk: (dato) => velgMiddag(dato, periode),
        ekstra: forslagsknapp(periode, d),
      }))),
      kostholdslinje(periode),
      el('button', { type: 'button', class: 'knapp bred sekundaer', onclick: () => periodeskjema() }, '+ Ny periode'),
      el('div', { class: 'handlingsrad' },
        el('button', {
          type: 'button', class: 'knapp primaer', onclick: () => foreslaaTommeDager(periode),
        }, '✨ Foreslå'),
        el('button', {
          type: 'button', class: 'knapp', onclick: () => visHandleoversikt(periode),
        }, 'Handleoversikt')));
  }

  tegnPaaNytt = tegnSide;
  return abonner(tegnSide);
}

// ---------- Kostholdsstatus ----------

function kostholdslinje(periode) {
  const st = status(periode);
  if (!st) return null;
  return el('button', {
    type: 'button', class: 'kostholdslinje', 'aria-label': `${st.lesetekst} Trykk for mer om kosthold.`,
    onclick: () => kostholdsinfo(periode, st),
  },
  el('span', { class: 'kostholdslinje-tall', 'aria-hidden': 'true' }, st.tekst),
  st.ros && el('span', { class: 'kostholdslinje-ros' }, st.ros));
}

function kostholdsinfo(periode, st) {
  const ark = aapneArk({ tittel: 'Om kosthold', lukkTekst: 'Lukk' });
  const t = st.telling;
  const s = snitt(periode.start);
  const tall = (x) => x.toLocaleString('nb-NO', { maximumFractionDigits: 1 });
  const rad = (etikett, verdi) => el('li', {}, el('span', {}, etikett), el('strong', {}, verdi));

  let maal = null;
  if (s.oppstart) {
    maal = el('p', {}, 'De første fire ukene samler appen bare erfaring. Etter det foreslår den små, '
      + 'gradvise steg ut fra det dere pleier å spise.');
  } else {
    const m = ukemaal(s.perUke);
    maal = el('ul', { class: 'infoliste' },
      rad('Fisk', `minst ${m.fisk.min} i uka`),
      rad('… av dem fet fisk', `minst ${m.fetFisk.min}`),
      rad('Vegetar', `minst ${m.vegetar.min} i uka`),
      rad('Rødt kjøtt', `høyst ${m.rodt.maks} i uka`),
      rad('Bearbeidet kjøtt', `høyst ${m.bearbeidet.maks} i uka`));
  }

  tegn(ark.kropp,
    el('h3', {}, `Denne perioden (${periodeTekst(periode.start, periode.slutt)})`),
    el('ul', { class: 'infoliste' },
      rad('🐟 Fisk', `${t.fisk}`), rad('… av dem fet fisk', `${t.fetFisk}`), rad('🌱 Vegetar', `${t.vegetar}`),
      rad('🥩 Rødt kjøtt', `${t.rodt}`), rad('🌭 Bearbeidet kjøtt', `${t.bearbeidet}`),
      rad('🥦 Med grønt', `${t.gront}`), rad('🌾 Med fullkorn', `${t.fullkorn}`)),
    !s.oppstart && [
      el('h3', {}, `Vanlig hos dere (snitt per uke, siste ${SNITT_UKER} uker)`),
      el('ul', { class: 'infoliste' },
        rad('🐟 Fisk', tall(s.perUke.fisk)), rad('… av dem fet fisk', tall(s.perUke.fetFisk)),
        rad('🌱 Vegetar', tall(s.perUke.vegetar)), rad('🥩 Rødt kjøtt', tall(s.perUke.rodt)),
        rad('🌭 Bearbeidet kjøtt', tall(s.perUke.bearbeidet))),
    ],
    el('h3', {}, 'Et lite steg videre'),
    maal,
    !s.oppstart && el('p', { class: 'hjelpetekst' }, 'Forslagene tar litt hensyn til dette, mest på hverdager.'),
    el('h3', {}, 'Helsedirektoratets råd'),
    el('ul', { class: 'punktliste' }, Object.values(KOSTRAAD).map((r) => el('li', {}, r.tekst))),
    el('p', { class: 'hjelpetekst' },
      'Restedager, ute/annet og dager i unntaksperioder telles ikke med. Tallene er bare til hjelp – '
      + 'det viktigste er at dere spiser middag sammen.'));
  ark.bunn.remove();
}

// ---------- Ny eller endret periode ----------

function periodeskjema(periode = null) {
  const ark = aapneArk({ tittel: periode ? 'Endre periode' : 'Ny periode' });
  const perioder = hentPerioder();

  // Forslag: dagen etter siste periode (men ikke før i dag), og en uke fram.
  let start = idag();
  const siste = perioder[perioder.length - 1];
  if (siste && siste.slutt >= start) start = leggTilDager(siste.slutt, 1);
  let slutt = leggTilDager(start, 6);
  if (periode) ({ start, slutt } = periode);

  const startInput = el('input', { id: 'periode-start', type: 'date', value: start });
  const sluttInput = el('input', { id: 'periode-slutt', type: 'date', value: slutt });
  const startTekst = el('p', { class: 'hjelpetekst' });
  const sluttTekst = el('p', { class: 'hjelpetekst' });
  const feil = el('p', { class: 'feil', role: 'alert' });

  function oppdaterTekster() {
    startTekst.textContent = startInput.value ? pentDato(startInput.value) : '';
    sluttTekst.textContent = sluttInput.value && startInput.value && sluttInput.value >= startInput.value
      ? `${pentDato(sluttInput.value)} · ${antallDager(startInput.value, sluttInput.value)} dager`
      : '';
  }
  // Flytter man startdatoen, følger sluttdatoen med, så lengden beholdes.
  let forrigeStart = start;
  startInput.addEventListener('change', () => {
    if (startInput.value && sluttInput.value && forrigeStart) {
      const lengde = antallDager(forrigeStart, sluttInput.value);
      if (lengde > 0) sluttInput.value = leggTilDager(startInput.value, lengde - 1);
    }
    forrigeStart = startInput.value;
    oppdaterTekster();
  });
  sluttInput.addEventListener('change', oppdaterTekster);
  oppdaterTekster();

  tegn(ark.kropp,
    el('div', { class: 'felt' }, el('label', { for: 'periode-start' }, 'Første dag'), startInput, startTekst),
    el('div', { class: 'felt' }, el('label', { for: 'periode-slutt' }, 'Siste dag'), sluttInput, sluttTekst),
    periode && el('button', {
      type: 'button', class: 'knapp faretekst',
      onclick: () => {
        const harFortid = periode.start < idag();
        const tekst = harFortid
          ? 'Slette perioden? Middagene i den slettes også, og forsvinner fra historikken.'
          : 'Slette perioden? Middagene som er planlagt i den, slettes også.';
        if (!confirm(tekst)) return;
        slettPeriode(periode.id);
        valgtPeriodeId = null;
        ark.lukk();
        tegnPaaNytt();
        melding('Perioden er slettet');
      },
    }, 'Slett perioden'));

  tegn(ark.bunn, feil, el('button', {
    type: 'button', class: 'knapp primaer bred',
    onclick: () => {
      const s = startInput.value;
      const e = sluttInput.value;
      if (!s || !e) { feil.textContent = 'Velg både første og siste dag.'; return; }
      if (e < s) { feil.textContent = 'Siste dag kan ikke være før første dag.'; return; }
      if (antallDager(s, e) > MAKS_DAGER) { feil.textContent = `En periode kan være høyst ${MAKS_DAGER} dager.`; return; }
      const kollisjon = perioder.find((p) => p.id !== (periode && periode.id) && !(e < p.start || s > p.slutt));
      if (kollisjon) {
        feil.textContent = `Overlapper med perioden ${periodeTekst(kollisjon.start, kollisjon.slutt)}`;
        return;
      }
      valgtPeriodeId = lagrePeriode(periode && periode.id, { start: s, slutt: e });
      ark.lukk();
      tegnPaaNytt();
      melding(periode ? 'Perioden er endret' : 'Perioden er laget');
    },
  }, periode ? 'Lagre' : 'Lag periode'));
}

// ---------- Velg middag for en dag ----------

function velgMiddag(dato, periode) {
  const ark = aapneArk({ tittel: pentDato(dato).replace(/^./, (c) => c.toUpperCase()) });
  const naa = hentPlandag(dato);
  const type = dagtype(dato);
  const m = merkedag(dato);

  // Retter som allerede er brukt i perioden (andre dager).
  const brukt = new Set(datoerMellom(periode.start, periode.slutt)
    .filter((d) => d !== dato)
    .map((d) => hentPlandag(d))
    .filter((p) => p && p.rettId)
    .map((p) => p.rettId));

  function sett(data) {
    lagrePlandag(dato, data);
    ark.lukk();
  }

  const sok = el('input', {
    type: 'search', placeholder: 'Søk, eller skriv navnet på en ny rett', 'aria-label': 'Søk i kartoteket',
    autocomplete: 'off', autocapitalize: 'sentences',
  });
  const liste = el('div', { class: 'velgliste' });

  function nyRett(startNavn) {
    aapneRettskjema({ startNavn, vedLagret: (rettId) => sett({ type: 'middag', rettId }) });
  }

  function rettKnapp(r) {
    const h = historikk(r.id);
    const k = kategori(rettKategori(r));
    const valgt = naa && naa.rettId === r.id;
    return el('button', {
      type: 'button', class: `velgrett${valgt ? ' valgt' : ''}`,
      onclick: () => sett({ type: 'middag', rettId: r.id }),
    },
    el('span', { class: 'velgrett-ikon', 'aria-hidden': 'true' }, k ? k.emoji : '🍽️'),
    el('span', { class: 'velgrett-tekst' },
      el('span', { class: 'velgrett-navn' }, r.navn),
      el('span', { class: 'velgrett-info' },
        brukt.has(r.id) ? 'Allerede i perioden · ' : '',
        h.sist ? `Sist spist ${kortDato(h.sist)}` : 'Ikke spist ennå')));
  }

  function tegnListe() {
    const tekst = normaliser(sok.value);
    const alle = hentRetter().filter((r) => !tekst || normaliser(r.navn).includes(tekst)
      || rettIngredienser(r).some((v) => normaliser(v.navn).includes(tekst)));
    const passer = alle.filter((r) => r.passer === type || r.passer === 'begge');
    const andre = alle.filter((r) => !passer.includes(r));
    const eksakt = hentRetter().some((r) => normaliser(r.navn) === tekst);

    tegn(liste,
      el('button', {
        type: 'button', class: 'velgrett nyrett', onclick: () => nyRett(sok.value.trim()),
      }, tekst && !eksakt ? `+ Ny rett: «${sok.value.trim()}»` : '+ Ny rett'),
      passer.length > 0 && el('h3', { class: 'velgoverskrift' }, `Passer på ${type}`),
      passer.map(rettKnapp),
      andre.length > 0 && el('h3', { class: 'velgoverskrift' }, type === 'helg' ? 'Hverdagsretter' : 'Helgeretter'),
      andre.map(rettKnapp),
      alle.length === 0 && tekst && el('p', { class: 'hjelpetekst' }, 'Ingen retter i kartoteket passer med søket.'));
  }
  sok.addEventListener('input', tegnListe);
  tegnListe();

  tegn(ark.kropp,
    m && el('p', {}, el('span', { class: 'merke' }, m.navn)),
    naa && el('button', {
      type: 'button', class: 'knapp bred flytteknapp', onclick: () => flytt(dato, periode, ark),
    }, `📅 Flytt «${dagInnhold(dato).tittel}» til en annen dag`),
    naa && el('p', { class: 'velgoverskrift' }, 'Eller velg noe annet for dagen:'),
    el('div', { class: 'knapperad' },
      Object.entries(TYPER).map(([id, t]) => el('button', {
        type: 'button', class: 'valgknapp', 'aria-pressed': String(Boolean(naa && naa.type === id)),
        onclick: () => sett({ type: id }),
      }, `${t.emoji} ${t.navn}`))),
    el('div', { class: 'felt sokefelt' }, sok),
    liste);

  if (naa) {
    tegn(ark.bunn, el('button', {
      type: 'button', class: 'knapp faretekst bred',
      onclick: () => { slettPlandag(dato); ark.lukk(); },
    }, 'Tøm dagen'));
  } else {
    ark.bunn.remove();
  }
}

// ---------- Flytt en dag ----------

function flytt(fraDato, periode, forrigeArk) {
  const ark = aapneArk({ tittel: `Flytt «${dagInnhold(fraDato).tittel}»` });
  const fra = dagInnhold(fraDato);
  tegn(ark.kropp,
    el('p', {}, `Trykk på dagen «${fra.tittel}» skal flyttes til. Står det noe der fra før, bytter de to dagene plass.`),
    el('div', { class: 'dagliste' }, datoerMellom(periode.start, periode.slutt)
      .filter((d) => d !== fraDato)
      .map((d) => dagRad(d, {
        vedTrykk: (tilDato) => {
          byttPlandager(fraDato, tilDato);
          ark.lukk();
          forrigeArk.lukk();
          melding(`Flyttet til ${pentDato(tilDato)}`);
        },
      }))));
  ark.bunn.remove();
}
