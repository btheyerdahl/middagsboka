// Handleoversikt for en periode: hoveddeler, tilbehør og grønt, slått sammen med antall.
// Ment som huskeliste, ikke som en komplett handleliste.

import { el, tegn, aapneArk, melding } from './ui.js?v=1.0';
import { hentPlandag, hentRett, hentVerdi } from './data.js?v=1.0';
import { FELT, RETTFELT } from './modell.js?v=1.0';
import { datoerMellom, periodeTekst } from './dato.js?v=1.0';

// Gir [{ felt, navn, linjer: [{ navn, antall }] }] for perioden.
export function lagHandleoversikt(periode) {
  const telling = { hoveddel: new Map(), tilbehor: new Map(), gront: new Map() };
  const utenDeler = [];

  for (const dato of datoerMellom(periode.start, periode.slutt)) {
    const p = hentPlandag(dato);
    if (!p || p.type !== 'middag') continue;
    const rett = hentRett(p.rettId);
    if (!rett) continue;
    let harDel = false;
    for (const f of FELT) {
      const v = hentVerdi(rett[RETTFELT[f.id]]);
      if (!v) continue;
      harDel = true;
      telling[f.id].set(v.navn, (telling[f.id].get(v.navn) || 0) + 1);
    }
    if (!harDel) utenDeler.push(rett.navn);
  }

  const grupper = FELT.map((f) => ({
    felt: f.id,
    navn: f.flertall,
    linjer: [...telling[f.id]]
      .map(([navn, antall]) => ({ navn, antall }))
      .sort((a, b) => b.antall - a.antall || a.navn.localeCompare(b.navn, 'nb')),
  }));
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
      el('p', { class: 'hjelpetekst' }, 'Disse rettene har ingen hoveddel, tilbehør eller grønt registrert.'),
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
