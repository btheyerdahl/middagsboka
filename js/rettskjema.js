// Skjema for å lage eller redigere en rett. Brukes fra Kartotek, og fra Plan i steg 3.
//
//   aapneRettskjema({ rettId, startNavn, vedLagret: (id) => ... })

import { el, tegn, aapneArk, knapperad, melding } from './ui.js?v=1.3';
import { ingrediensvelger } from './verdivelger.js?v=1.3';
import {
  hentRett, hentRetter, lagreRett, slettRett, historikk, antallIPlan,
} from './data.js?v=1.3';
import { SKAAR, PASSER, normaliser } from './modell.js?v=1.3';
import { kortDato } from './dato.js?v=1.3';

export function skaarvelger({ verdi, etikett, vedEndring }) {
  return knapperad({
    etikett,
    klasse: 'skaarrad',
    kanTommes: true,
    verdi,
    vedEndring,
    valg: SKAAR.map((s) => ({ id: s.id, etikett: s.emoji, ariaEtikett: `${etikett}: ${s.navn}` })),
  });
}

export function aapneRettskjema({ rettId = null, startNavn = '', vedLagret } = {}) {
  const rett = hentRett(rettId);
  const ark = aapneArk({ tittel: rett ? 'Rediger rett' : 'Ny rett' });

  const navn = el('input', {
    id: 'rett-navn', type: 'text', autocomplete: 'off', autocapitalize: 'sentences',
    enterkeyhint: 'next', placeholder: 'F.eks. Laks med ris og brokkolini',
  });
  navn.value = rett ? rett.navn : startNavn;

  const hoved = ingrediensvelger({
    etikett: 'Hovedingrediens',
    plassholder: 'F.eks. laks',
    valg: rett && rett.hovedingrediensId ? { id: rett.hovedingrediensId } : null,
  });
  const andre = ingrediensvelger({
    etikett: 'Andre ingredienser',
    flere: true,
    plassholder: 'Skriv og trykk Ferdig, f.eks. brokkolini',
    valg: rett ? (rett.ingrediensIder || []).map((id) => ({ id })) : [],
  });

  const passer = knapperad({
    etikett: 'Passer til',
    verdi: rett ? rett.passer : 'begge',
    valg: PASSER.map((p) => ({ id: p.id, etikett: p.navn })),
  });
  const voksne = skaarvelger({ etikett: 'Voksne', verdi: rett ? rett.skarVoksne : null });
  const barn = skaarvelger({ etikett: 'Barn', verdi: rett ? rett.skarBarn : null });

  const lenke = el('input', { id: 'rett-lenke', type: 'url', inputmode: 'url', autocomplete: 'off', placeholder: 'https://' });
  lenke.value = rett ? rett.lenke || '' : '';
  const notat = el('textarea', { id: 'rett-notat', rows: 3 });
  notat.value = rett ? rett.notat || '' : '';

  const feil = el('p', { class: 'feil', role: 'alert' });

  let historikkTekst = null;
  if (rett) {
    const h = historikk(rett.id);
    historikkTekst = el('p', { class: 'hjelpetekst' },
      h.antall ? `Spist ${h.antall} ${h.antall === 1 ? 'gang' : 'ganger'}, sist ${kortDato(h.sist)}` : 'Ikke spist ennå');
  }

  tegn(ark.kropp,
    el('div', { class: 'felt' }, el('label', { for: 'rett-navn' }, 'Navn på retten'), navn),
    historikkTekst,
    hoved.node,
    andre.node,
    el('div', { class: 'felt' }, el('p', { class: 'etikett' }, 'Passer til'), passer.node),
    el('div', { class: 'felt' }, el('p', { class: 'etikett' }, 'Voksne'), voksne.node),
    el('div', { class: 'felt' }, el('p', { class: 'etikett' }, 'Barn'), barn.node),
    el('div', { class: 'felt' }, el('label', { for: 'rett-lenke' }, 'Lenke (valgfritt)'), lenke),
    el('div', { class: 'felt' }, el('label', { for: 'rett-notat' }, 'Notat (valgfritt)'), notat),
    rett && el('button', {
      type: 'button', class: 'knapp faretekst', onclick: () => slett(),
    }, 'Slett retten'));

  tegn(ark.bunn, feil, el('button', { type: 'button', class: 'knapp primaer bred', onclick: () => lagre() }, 'Lagre'));

  if (!rett) setTimeout(() => navn.focus(), 50);

  function lagre() {
    feil.textContent = '';
    const navnTekst = navn.value.trim();
    if (!navnTekst) {
      feil.textContent = 'Retten trenger et navn.';
      navn.focus();
      return;
    }
    const dublett = hentRetter().find((r) => r.id !== rettId && normaliser(r.navn) === normaliser(navnTekst));
    if (dublett) {
      feil.textContent = `Det finnes allerede en rett som heter «${dublett.navn}».`;
      return;
    }
    const ingr = { hoved: hoved.hent(), andre: andre.hent() };
    for (const [felt, valg] of [[hoved, ingr.hoved], [andre, ingr.andre]]) {
      if (valg && valg.uavklart) {
        feil.textContent = 'Velg kategori for den nye ingrediensen over.';
        felt.node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    const id = lagreRett(rettId, {
      navn: navnTekst,
      passer: passer.hent(),
      skarVoksne: voksne.hent(),
      skarBarn: barn.hent(),
      lenke: lenke.value,
      notat: notat.value,
    }, ingr);
    ark.lukk();
    melding(rett ? 'Endringene er lagret' : 'Retten er lagt i kartoteket');
    if (vedLagret) vedLagret(id);
  }

  function slett() {
    const iPlan = antallIPlan(rett.id);
    if (iPlan > 0) {
      feil.textContent = `Retten står i planen ${iPlan} ${iPlan === 1 ? 'gang' : 'ganger'}, så den kan ikke slettes.`;
      return;
    }
    if (!confirm(`Slette «${rett.navn}»?`)) return;
    slettRett(rett.id);
    ark.lukk();
    melding('Retten er slettet');
  }
}
