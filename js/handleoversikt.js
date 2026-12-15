// Handleoversikt for en periode: alle ingredienser, gruppert etter kategori, med antall.
// Ment som huskeliste, ikke som en komplett handleliste.

import { el, tegn, aapneArk, melding } from './ui.js?v=1.3';
import { hentPlandag, hentRett, rettIngredienser, hentKategorier, hentKategori } from './data.js?v=1.3';
import { datoerMellom, periodeTekst } from './dato.js?v=1.3';

// Gir { grupper: [{ navn, linjer: [{ navn, antall }] }], utenDeler: [rettnavn] } for perioden.
export function lagHandleoversikt(periode) {
  const telling = new Map(); // kategori-id -> Map(navn -> antall)
  const utenDeler = [];

  for (const dato of datoerMellom(periode.start, periode.slutt)) {
    const p = hentPlandag(dato);
    if (!p || p.type !== 'middag') continue;
    const rett = hentRett(p.rettId);
    if (!rett) continue;
    const ingredienser = rettIngredienser(rett);
    if (!ingredienser.length) utenDeler.push(rett.navn);
    for (const v of ingredienser) {
      const k = hentKategori(v.kategori).id;
      if (!telling.has(k)) telling.set(k, new Map());
      telling.get(k).set(v.navn, (telling.get(k).get(v.navn) || 0) + 1);
    }
  }

  // Samme rekkefølge som kategorilisten; ingredienser uten kategori til slutt.
  const rekkefolge = [...hentKategorier().map((k) => k.id), null];
  const grupper = rekkefolge.filter((id) => telling.has(id)).map((id) => {
    const k = hentKategori(id);
    return {
      navn: `${k.emoji} ${k.navn}`,
      linjer: [...telling.get(id)]
        .map(([navn, antall]) => ({ navn, antall }))
        .sort((a, b) => b.antall - a.antall || a.navn.localeCompare(b.navn, 'nb')),
    };
  });
  return { grupper, utenDeler: [...new Set(utenDeler)] };
}

function linjeTekst({ navn, antall }) {
  return antall > 1 ? `${navn} ×${antall}` : navn;
}

// Som ren tekst, til kopiering og deling.
export function somTekst(periode, oversikt) {
  const deler = [`Middagsboka ${periodeTekst(periode.start, periode.slutt)}`];
  for (const g of oversikt.grupper) {
    if (!g.linjer.length) continue;
    deler.push('', g.navn, ...g.linjer.map((l) => `- ${linjeTekst(l)}`));
  }
  if (oversikt.utenDeler.length) deler.push('', 'Andre retter', ...oversikt.utenDeler.map((n) => `- ${n}`));
  return deler.join('\n');
}

async function kopier(tekst) {
  try {
    await navigator.clipboard.writeText(tekst);
    return true;
  } catch {
    // Reserveløsning for eldre nettlesere.
    const felt = el('textarea', { readonly: true, style: 'position:fixed;opacity:0' });
    felt.value = tekst;
    document.body.append(felt);
    felt.select();
    const ok = document.execCommand('copy');
    felt.remove();
    return ok;
  }
}

export function visHandleoversikt(periode) {
  const ark = aapneArk({ tittel: `Handleoversikt ${periodeTekst(periode.start, periode.slutt)}`, lukkTekst: 'Lukk' });
  const oversikt = lagHandleoversikt(periode);
  const tom = oversikt.grupper.every((g) => !g.linjer.length) && !oversikt.utenDeler.length;

  if (tom) {
    tegn(ark.kropp, el('p', {}, 'Ingen middager er planlagt i perioden ennå.'));
    ark.bunn.remove();
    return;
  }

  tegn(ark.kropp,
    el('p', { class: 'hjelpetekst' }, 'En huskeliste over det viktigste. Sjekk skapet før du handler.'),
    oversikt.grupper.filter((g) => g.linjer.length).map((g) => el('section', { class: 'handlegruppe' },
      el('h3', {}, g.navn),
      el('ul', { class: 'handleliste' }, g.linjer.map((l) => el('li', {}, linjeTekst(l)))))),
    oversikt.utenDeler.length > 0 && el('section', { class: 'handlegruppe' },
      el('h3', {}, 'Andre retter'),
      el('p', { class: 'hjelpetekst' }, 'Disse rettene har ingen ingredienser registrert.'),
      el('ul', { class: 'handleliste' }, oversikt.utenDeler.map((n) => el('li', {}, n)))));

  const tekst = somTekst(periode, oversikt);
  const knapper = [
    el('button', {
      type: 'button', class: 'knapp primaer',
      onclick: async () => melding(await kopier(tekst) ? 'Kopiert – lim inn i Notater eller en melding' : 'Klarte ikke å kopiere'),
    }, 'Kopier'),
  ];
  if (navigator.share) {
    knapper.push(el('button', {
      type: 'button', class: 'knapp',
      onclick: () => navigator.share({ text: tekst }).catch(() => {}),
    }, 'Del …'));
  }
  tegn(ark.bunn, el('div', { class: 'knapperad' }, knapper));
}
