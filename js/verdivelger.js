// Felt for å velge ingredienser: én hovedingrediens, eller så mange ingredienser man vil.
//
// Mens man skriver, foreslås ingredienser man har brukt før, slik at «sjampinjong» alltid blir
// samme ingrediens. Skriver man noe nytt, spør feltet én gang om kategori.
//
// Selve ingrediensen lagres først når retten lagres (se lagreRett i data.js).
//
// Et valg er ett av:
//   { id }                        – ingrediens som finnes
//   { ny: { navn, kategori } }    – ny ingrediens

import { el, tegn, melding } from './ui.js?v=1.4';
import {
  hentVerdier, hentVerdi, finnVerdiMedNavn, hentKategorier, hentKategori, lagreKategori, oppdaterVerdi,
  antallRetterMedVerdi,
} from './data.js?v=1.4';
import { normaliser, pentNavn, TELLER } from './modell.js?v=1.4';

const MAKS_FORSLAG = 6;

// Liten merkelapp med kategorien.
export function kategoriMerke(kategoriId, ekstraKlasse = '') {
  const k = hentKategori(kategoriId);
  return el('span', { class: `verdimerke ${ekstraKlasse}` }, `${k.emoji} ${k.navn}`);
}

export function verdiMerke(v) {
  return v ? kategoriMerke(v.kategori) : null;
}

// ---------- Velg kategori ----------
//
// En nedtrekksliste med alle kategorier, gruppert, og «+ Ny kategori …» nederst.
// På iPhone åpnes den som et hjul nederst på skjermen.
// vedValg(kategoriId) kalles når man velger. valgt = kategorien som er valgt nå.
export function kategorivelger({ valgt = null, vedValg, etikett = 'Kategori' }) {
  const node = el('div', { class: 'kategorivelger' });
  const NY = '__ny';

  function tegnKnapper() {
    const alle = hentKategorier();
    const grupper = [
      ['Fisk, kjøtt og protein', alle.filter((k) => !k.egen && alle.indexOf(k) < 6)],
      ['Annet', alle.filter((k) => !k.egen && alle.indexOf(k) >= 6)],
      ['Egne kategorier', alle.filter((k) => k.egen)],
    ];
    const valg = el('select', { 'aria-label': etikett },
      !valgt && el('option', { value: '', disabled: true, selected: true }, 'Velg kategori …'),
      grupper.filter(([, liste]) => liste.length).map(([navn, liste]) => el('optgroup', { label: navn },
        liste.map((k) => el('option', { value: k.id, selected: k.id === valgt }, `${k.emoji} ${k.navn}`)))),
      el('optgroup', { label: 'Mangler noe?' }, el('option', { value: NY }, '+ Ny kategori …')));
    valg.addEventListener('change', () => {
      if (valg.value === NY) { visSkjema(); return; }
      valgt = valg.value;
      vedValg(valgt);
    });
    tegn(node, valg);
  }

  // Lite skjema for en ny kategori, rett i feltet.
  function visSkjema() {
    const navnId = `kat-navn-${Math.random().toString(36).slice(2, 7)}`;
    const navn = el('input', { id: navnId, type: 'text', autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'F.eks. Skalldyr' });
    const emoji = el('input', { id: `${navnId}-e`, type: 'text', autocomplete: 'off', class: 'emojifelt', placeholder: '🏷️' });
    let teller = 'ingen';
    const tellerRad = el('div', { class: 'knapperad' });
    const tegnTeller = () => tegn(tellerRad, TELLER.map((t) => el('button', {
      type: 'button', class: 'valgknapp', 'aria-pressed': String(t.id === teller),
      onclick: () => { teller = t.id; tegnTeller(); },
    }, t.navn)));
    tegnTeller();
    const feil = el('p', { class: 'feil', role: 'alert' });
    tegn(node, el('div', { class: 'nykategori' },
      el('p', { class: 'sporsmaalstekst' }, 'Ny kategori'),
      el('label', { for: navnId }, 'Navn'), navn,
      el('label', { for: `${navnId}-e` }, 'Emoji (valgfritt)'), emoji,
      el('p', { class: 'etikett' }, 'Teller i kostholdet som'), tellerRad,
      feil,
      el('div', { class: 'knapperad' },
        el('button', {
          type: 'button', class: 'knapp primaer',
          onclick: () => {
            const n = navn.value.trim();
            if (!n) { feil.textContent = 'Gi kategorien et navn.'; navn.focus(); return; }
            if (hentKategorier().some((k) => normaliser(k.navn) === normaliser(n))) {
              feil.textContent = `Kategorien «${n}» finnes allerede.`;
              return;
            }
            const id = lagreKategori(null, { navn: n, emoji: emoji.value, teller: teller === 'ingen' ? null : teller });
            valgt = id;
            tegnKnapper();
            vedValg(id);
          },
        }, 'Lag kategori'),
        el('button', { type: 'button', class: 'knapp', onclick: tegnKnapper }, 'Avbryt'))));
    setTimeout(() => navn.focus(), 50);
  }

  tegnKnapper();
  return node;
}

// ---------- Selve feltet ----------
//
//   flere: false -> én ingrediens (hovedingrediensen). hent() gir valg eller null.
//   flere: true  -> mange ingredienser som brikker. hent() gir en liste.
//   Venter en ny ingrediens på kategori, gir hent() { uavklart: true }.
export function ingrediensvelger({ etikett, flere = false, valg = null, plassholder = '' }) {
  const id = `ingr-${Math.random().toString(36).slice(2, 7)}`;
  let valgte = flere ? [...(valg || [])] : [];
  let enkelt = flere ? null : valg;
  let venter = null; // { navn } mens vi spør om kategori

  const navnFor = (v) => (v.id ? (hentVerdi(v.id) || {}).navn || '' : pentNavn(v.ny.navn));
  const kategoriFor = (v) => (v.id ? (hentVerdi(v.id) || {}).kategori : v.ny.kategori);

  const input = el('input', {
    id, type: 'text', autocomplete: 'off', autocapitalize: 'sentences',
    enterkeyhint: flere ? 'done' : 'next', placeholder: plassholder,
  });
  if (!flere && enkelt) input.value = navnFor(enkelt);

  const tomKnapp = el('button', {
    type: 'button', class: 'tomknapp', 'aria-label': `Tøm ${etikett.toLowerCase()}`,
    onclick: () => { input.value = ''; if (!flere) enkelt = null; venter = null; oppdater(); input.focus(); },
  }, '×');

  const forslag = el('div', { class: 'forslagsliste', hidden: true });
  // Hindrer at feltet mister fokus når man trykker i forslagslista.
  forslag.addEventListener('pointerdown', (e) => e.preventDefault());
  forslag.addEventListener('mousedown', (e) => e.preventDefault());

  const brikker = el('div', { class: 'ingrediensbrikker' });
  const status = el('div', { class: 'verdistatus' });
  const sporsmaal = el('div', { class: 'verdisporsmaal', hidden: true });

  // ----- Visning -----

  function oppdater() {
    tomKnapp.hidden = !input.value;
    if (flere) {
      tegn(brikker, valgte.map((v, i) => el('span', { class: 'ingrediensbrikke' },
        el('button', {
          type: 'button', class: 'brikke-navn', 'aria-label': `${navnFor(v)}, ${hentKategori(kategoriFor(v)).navn}. Trykk for å endre kategori`,
          onclick: () => endreKategori(v),
        }, `${hentKategori(kategoriFor(v)).emoji} ${navnFor(v)}`),
        el('button', {
          type: 'button', class: 'brikke-fjern', 'aria-label': `Fjern ${navnFor(v)}`,
          onclick: () => { valgte.splice(i, 1); oppdater(); },
        }, '×'))),
      valgte.length > 0 && el('p', { class: 'hjelpetekst brikke-hjelp' }, 'Trykk på en ingrediens for å endre kategorien.'));
    } else if (enkelt) {
      const valgtNa = enkelt;
      tegn(status, enkelt.ny && el('span', { class: 'verdimerke ny' }, 'Ny'), kategoriMerke(kategoriFor(enkelt)),
        el('button', { type: 'button', class: 'knapp lenkeknapp endre-kategori', onclick: () => endreKategori(valgtNa) },
          'Endre kategori'));
    } else {
      tegn(status);
    }
    if (!venter) sporsmaal.hidden = true;
  }

  function visForslag() {
    const tekst = normaliser(input.value);
    if (!tekst) { skjulForslag(); return; }
    const alle = hentVerdier();
    const starter = alle.filter((v) => normaliser(v.navn).startsWith(tekst));
    const inneholder = alle.filter((v) => !starter.includes(v) && normaliser(v.navn).includes(tekst));
    const treff = [...starter, ...inneholder].slice(0, MAKS_FORSLAG);
    const eksakt = alle.find((v) => normaliser(v.navn) === tekst);

    const knapper = treff.map((v) => el('button', {
      type: 'button', class: 'forslag', onclick: () => velg({ id: v.id }),
    }, el('span', {}, v.navn), verdiMerke(v)));
    if (!eksakt) {
      knapper.push(el('button', { type: 'button', class: 'forslag nytt', onclick: () => spor(input.value.trim()) },
        `+ Ny: «${input.value.trim()}»`));
    }
    tegn(forslag, knapper);
    forslag.hidden = false;
  }

  function skjulForslag() {
    forslag.hidden = true;
  }

  // ----- Valg -----

  function velg(v) {
    skjulForslag();
    venter = null;
    if (flere) {
      const n = normaliser(navnFor(v));
      if (!valgte.some((x) => normaliser(navnFor(x)) === n)) valgte.push(v);
      input.value = '';
    } else {
      enkelt = v;
      input.value = navnFor(v);
    }
    oppdater();
  }

  function spor(navn) {
    skjulForslag();
    venter = { navn };
    tegn(sporsmaal,
      el('p', { class: 'sporsmaalstekst' }, `Hva slags ingrediens er «${navn}»?`),
      kategorivelger({ etikett: `Kategori for ${navn}`, vedValg: (kategoriId) => velg({ ny: { navn, kategori: kategoriId } }) }));
    sporsmaal.hidden = false;
    if (!flere) { enkelt = null; oppdater(); }
  }

  // Endre kategorien til en ingrediens som allerede er valgt. For en ingrediens som finnes,
  // lagres endringen med én gang og gjelder alle retter som bruker den.
  function endreKategori(v) {
    venter = null;
    const navn = navnFor(v);
    const brukt = v.id ? antallRetterMedVerdi(hentVerdi(v.id) || {}) : 0;
    tegn(sporsmaal,
      el('p', { class: 'sporsmaalstekst' }, `Hva slags ingrediens er «${navn}»?`),
      brukt > 1 && el('p', { class: 'hjelpetekst' }, `Endringen gjelder alle ${brukt} rettene som bruker ${navn.toLowerCase()}.`),
      kategorivelger({
        etikett: `Kategori for ${navn}`,
        valgt: kategoriFor(v),
        vedValg: (kategoriId) => {
          if (v.id) {
            oppdaterVerdi(v.id, { kategori: kategoriId });
            melding(`${navn} er nå ${hentKategori(kategoriId).navn.toLowerCase()}`);
          } else {
            v.ny.kategori = kategoriId;
          }
          sporsmaal.hidden = true;
          setTimeout(oppdater, 50);
        },
      }),
      el('button', { type: 'button', class: 'knapp', onclick: () => { sporsmaal.hidden = true; } }, 'Avbryt'));
    sporsmaal.hidden = false;
    sporsmaal.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Når teksten er ferdig skrevet: finn ingrediensen, eller spør om den nye.
  function avklar() {
    const navn = input.value.trim();
    if (!navn) { if (!flere) enkelt = null; venter = null; oppdater(); return; }
    if (venter && normaliser(venter.navn) === normaliser(navn)) return;
    if (!flere && enkelt && normaliser(navnFor(enkelt)) === normaliser(navn)) return;
    const finnes = finnVerdiMedNavn(navn);
    if (finnes) velg({ id: finnes.id });
    else spor(navn);
  }

  input.addEventListener('input', () => {
    if (!flere) enkelt = null;
    venter = null;
    oppdater();
    visForslag();
  });
  input.addEventListener('focus', () => visForslag());
  // Liten forsinkelse, så et trykk på et forslag rekker å bli registrert først.
  input.addEventListener('blur', () => setTimeout(() => {
    if (document.activeElement === input) return;
    skjulForslag();
    avklar();
  }, 200));
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (flere) { skjulForslag(); avklar(); } else input.blur();
  });

  oppdater();

  const node = el('div', { class: 'felt verdivelger' },
    el('label', { for: id }, etikett),
    flere && brikker,
    el('div', { class: 'inputrad' }, input, tomKnapp),
    forslag,
    !flere && status,
    sporsmaal);

  function hent() {
    if (venter) return { uavklart: true };
    if (input.value.trim()) {
      // Tekst som ikke er lagt til ennå: legg den til (eller spør om kategori).
      avklar();
      if (venter) return { uavklart: true };
    }
    return flere ? valgte : enkelt;
  }

  return { node, hent, input };
}
