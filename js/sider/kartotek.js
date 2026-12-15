// «Kartotek»: alle retter, med søk og enkle filtre.

import { el, tegn } from '../ui.js?v=1.0';
import { abonner, erLastet, hentRetter, hentVerdi, historikk } from '../data.js?v=1.0';
import { KATEGORIER, kategori, skaarEmoji, normaliser } from '../modell.js?v=1.0';
import { kortDato } from '../dato.js?v=1.0';
import { aapneRettskjema } from '../rettskjema.js?v=1.0';

// Filtrene huskes mens appen er åpen, også om man bytter fane.
const filter = { sok: '', kategori: null, dagtype: null };

export function vis(beholder) {
  const sok = el('input', {
    type: 'search', placeholder: 'Søk etter rett eller ingrediens', 'aria-label': 'Søk', autocomplete: 'off',
  });
  sok.value = filter.sok;
  sok.addEventListener('input', () => { filter.sok = sok.value; tegnListe(); });

  const filterrad = el('div', { class: 'filterrad', role: 'group', 'aria-label': 'Filtre' });
  const liste = el('div', { class: 'rettliste' });
  const antall = el('p', { class: 'hjelpetekst' });

  function brikke(etikett, aktiv, vedTrykk) {
    return el('button', { type: 'button', class: 'brikke', 'aria-pressed': String(aktiv), onclick: vedTrykk }, etikett);
  }

  function tegnFilter() {
    tegn(filterrad,
      ['hverdag', 'helg'].map((d) => brikke(d === 'hverdag' ? 'Hverdag' : 'Helg', filter.dagtype === d, () => {
        filter.dagtype = filter.dagtype === d ? null : d;
        tegnFilter(); tegnListe();
      })),
      KATEGORIER.map((k) => brikke(`${k.emoji} ${k.navn}`, filter.kategori === k.id, () => {
        filter.kategori = filter.kategori === k.id ? null : k.id;
        tegnFilter(); tegnListe();
      })));
  }

  function passerFilter(rett) {
    const hoveddel = hentVerdi(rett.hoveddelId);
    if (filter.kategori && (!hoveddel || hoveddel.kategori !== filter.kategori)) return false;
    if (filter.dagtype && rett.passer !== filter.dagtype && rett.passer !== 'begge') return false;
    const s = normaliser(filter.sok);
    if (s) {
      const tekster = [rett.navn, ...['hoveddelId', 'tilbehorId', 'grontId'].map((f) => (hentVerdi(rett[f]) || {}).navn)];
      if (!tekster.some((t) => t && normaliser(t).includes(s))) return false;
    }
    return true;
  }

  function tegnListe() {
    if (!erLastet()) {
      tegn(liste, el('p', {}, 'Henter kartoteket …'));
      return;
    }
    const alle = hentRetter();
    if (alle.length === 0) {
      tegn(liste, el('div', { class: 'kort tomt' },
        el('p', {}, 'Kartoteket er tomt.'),
        el('p', {}, 'Trykk «Ny rett» nederst for å legge inn den første.')));
      tegn(antall);
      return;
    }
    const treff = alle.filter(passerFilter);
    tegn(antall, treff.length === alle.length ? `${alle.length} retter` : `${treff.length} av ${alle.length} retter`);
    tegn(liste, treff.length ? treff.map(rettKort) : el('p', {}, 'Ingen retter passer med søket.'));
  }

  tegnFilter();
  tegn(beholder,
    el('div', { class: 'felt' }, sok),
    filterrad,
    antall,
    liste,
    el('a', { href: '#verdier', class: 'knapp bred sekundaer' }, 'Se og rediger verdier'),
    el('button', {
      type: 'button', class: 'knapp primaer flytknapp', onclick: () => aapneRettskjema(),
    }, '+ Ny rett'));

  return abonner(tegnListe);
}

function rettKort(rett) {
  const deler = ['hoveddelId', 'tilbehorId', 'grontId'].map((f) => hentVerdi(rett[f])).filter(Boolean);
  const hoveddel = hentVerdi(rett.hoveddelId);
  const k = hoveddel && kategori(hoveddel.kategori);
  const h = historikk(rett.id);
  const passerTekst = { hverdag: 'Hverdag', helg: 'Helg', begge: null }[rett.passer];

  return el('button', {
    type: 'button', class: 'kort rettkort', onclick: () => aapneRettskjema({ rettId: rett.id }),
  },
  el('span', { class: 'rettkort-ikon', 'aria-hidden': 'true' }, k ? k.emoji : '🍽️'),
  el('span', { class: 'rettkort-tekst' },
    el('span', { class: 'rettkort-navn' }, rett.navn),
    deler.length > 0 && el('span', { class: 'rettkort-deler' }, deler.map((d) => d.navn).join(' · ')),
    el('span', { class: 'rettkort-info' },
      el('span', {}, `Voksne ${skaarEmoji(rett.skarVoksne)}`),
      el('span', {}, `Barn ${skaarEmoji(rett.skarBarn)}`),
      passerTekst && el('span', {}, passerTekst)),
    el('span', { class: 'rettkort-info' },
      h.antall ? `Sist spist ${kortDato(h.sist)} · ${h.antall} ${h.antall === 1 ? 'gang' : 'ganger'}` : 'Ikke spist ennå')));
}
