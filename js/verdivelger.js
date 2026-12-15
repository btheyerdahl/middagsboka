// Felt for å velge en verdi (hoveddel, tilbehør eller grønt).
//
// Mens man skriver, foreslås eksisterende verdier, slik at «kjøttdeig» alltid blir samme verdi.
// Skriver man noe nytt, spør feltet én gang om kategori (hoveddel) eller fullkorn (tilbehør).
// Grønt trenger ikke noe spørsmål.
//
// Selve verdien lagres først når retten lagres (se lagreRett i data.js).
//
// Valget er ett av:
//   null                          – tomt
//   { id }                        – eksisterende verdi
//   { ny: { navn, kategori } }    – ny hoveddel
//   { ny: { navn, fullkorn } }    – nytt tilbehør
//   { ny: { navn } }              – nytt grønt

import { el, tegn } from './ui.js?v=1.0';
import { hentVerdier, hentVerdi, finnVerdiMedNavn } from './data.js?v=1.0';
import { KATEGORIER, kategori, normaliser } from './modell.js?v=1.0';

const MAKS_FORSLAG = 6;

// Liten merkelapp som viser kategori eller fullkorn.
export function verdiMerke(felt, v) {
  if (!v) return null;
  if (felt === 'hoveddel') {
    const k = kategori(v.kategori);
    return k ? el('span', { class: 'verdimerke' }, `${k.emoji} ${k.navn}`) : null;
  }
  if (felt === 'tilbehor') {
    return v.fullkorn ? el('span', { class: 'verdimerke' }, '🌾 Fullkorn') : null;
  }
  return null;
}

export function verdivelger({ felt, etikett, valg = null }) {
  let gjeldende = valg;
  const id = `verdi-${felt}-${Math.random().toString(36).slice(2, 7)}`;

  const startNavn = valg ? (valg.id ? (hentVerdi(valg.id) || {}).navn : valg.ny.navn) : '';
  const input = el('input', {
    id, type: 'text', autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'next',
    placeholder: felt === 'hoveddel' ? 'F.eks. laks' : felt === 'tilbehor' ? 'F.eks. ris' : 'F.eks. brokkoli',
  });
  input.value = startNavn || '';

  const tomKnapp = el('button', {
    type: 'button', class: 'tomknapp', 'aria-label': `Fjern ${etikett.toLowerCase()}`,
    onclick: () => { input.value = ''; gjeldende = null; skjulForslag(); visStatus(); input.focus(); },
  }, '×');

  const forslag = el('div', { class: 'forslagsliste', hidden: true });
  // Hindrer at feltet mister fokus når man trykker i forslagslista.
  forslag.addEventListener('pointerdown', (e) => e.preventDefault());
  forslag.addEventListener('mousedown', (e) => e.preventDefault());

  const status = el('div', { class: 'verdistatus' });
  const sporsmaal = el('div', { class: 'verdisporsmaal', hidden: true });

  // ----- Visning -----

  function visStatus() {
    tomKnapp.hidden = !input.value;
    if (gjeldende && gjeldende.id) {
      tegn(status, verdiMerke(felt, hentVerdi(gjeldende.id)));
    } else if (gjeldende && gjeldende.ny) {
      tegn(status, el('span', { class: 'verdimerke ny' }, 'Ny'), verdiMerke(felt, gjeldende.ny));
    } else {
      tegn(status);
    }
  }

  function visForslag() {
    const tekst = normaliser(input.value);
    if (!tekst) { skjulForslag(); return; }
    const alle = hentVerdier(felt);
    const starter = alle.filter((v) => normaliser(v.navn).startsWith(tekst));
    const inneholder = alle.filter((v) => !starter.includes(v) && normaliser(v.navn).includes(tekst));
    const treff = [...starter, ...inneholder].slice(0, MAKS_FORSLAG);
    const eksakt = alle.find((v) => normaliser(v.navn) === tekst);

    const knapper = treff.map((v) => el('button', {
      type: 'button', class: 'forslag', onclick: () => velgEksisterende(v),
    }, el('span', {}, v.navn), verdiMerke(felt, v)));
    if (!eksakt) {
      knapper.push(el('button', { type: 'button', class: 'forslag nytt', onclick: () => velgNy() },
        `+ Ny: «${input.value.trim()}»`));
    }
    tegn(forslag, knapper);
    forslag.hidden = false;
  }

  function skjulForslag() {
    forslag.hidden = true;
  }

  // ----- Valg -----

  function velgEksisterende(v) {
    gjeldende = { id: v.id };
    input.value = v.navn;
    skjulForslag();
    sporsmaal.hidden = true;
    visStatus();
  }

  function velgNy() {
    const navn = input.value.trim();
    skjulForslag();
    if (felt === 'gront') {
      gjeldende = { ny: { navn } };
      visStatus();
      return;
    }
    stillSporsmaal(navn);
  }

  function stillSporsmaal(navn) {
    let knapper;
    let tekst;
    if (felt === 'hoveddel') {
      tekst = `Hva slags hoveddel er «${navn}»?`;
      knapper = KATEGORIER.map((k) => el('button', {
        type: 'button', class: 'valgknapp',
        onclick: () => { gjeldende = { ny: { navn, kategori: k.id } }; sporsmaal.hidden = true; visStatus(); },
      }, `${k.emoji} ${k.navn}`));
    } else {
      tekst = `Er «${navn}» fullkorn?`;
      knapper = [true, false].map((ja) => el('button', {
        type: 'button', class: 'valgknapp',
        onclick: () => { gjeldende = { ny: { navn, fullkorn: ja } }; sporsmaal.hidden = true; visStatus(); },
      }, ja ? '🌾 Ja, fullkorn' : 'Nei'));
    }
    tegn(sporsmaal, el('p', { class: 'sporsmaalstekst' }, tekst),
      el('div', { class: `knapperad ${felt === 'hoveddel' ? 'rutenett' : ''}` }, knapper));
    sporsmaal.hidden = false;
  }

  // Når teksten er ferdig skrevet: finn eksisterende verdi, eller spør om den nye.
  function avklar() {
    const navn = input.value.trim();
    if (!navn) { gjeldende = null; sporsmaal.hidden = true; visStatus(); return; }
    if (gjeldende && gjeldende.id && normaliser((hentVerdi(gjeldende.id) || {}).navn) === normaliser(navn)) return;
    if (gjeldende && gjeldende.ny && normaliser(gjeldende.ny.navn) === normaliser(navn)) return;
    const finnes = finnVerdiMedNavn(felt, navn);
    if (finnes) velgEksisterende(finnes);
    else velgNy();
  }

  input.addEventListener('input', () => {
    gjeldende = null;
    sporsmaal.hidden = true;
    visStatus();
    visForslag();
  });
  input.addEventListener('focus', () => { if (!gjeldende) visForslag(); });
  // Liten forsinkelse, så et trykk på et forslag rekker å bli registrert først.
  input.addEventListener('blur', () => setTimeout(() => {
    if (document.activeElement === input) return;
    skjulForslag();
    avklar();
  }, 200));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
  });

  visStatus();

  const node = el('div', { class: 'felt verdivelger' },
    el('label', { for: id }, etikett),
    el('div', { class: 'inputrad' }, input, tomKnapp),
    forslag,
    status,
    sporsmaal);

  // Gir valget, eller { uavklart: true } hvis en ny hoveddel/tilbehør mangler svar.
  function hent() {
    avklar();
    if (!input.value.trim()) return null;
    return gjeldende || { uavklart: true };
  }

  return { node, hent, input };
}
