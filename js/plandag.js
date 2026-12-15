// Felles visning av én dag i planen. Brukes på «Plan» og «I dag».

import { el } from './ui.js?v=1.0';
import { hentPlandag, hentRett, hentVerdi, unntakFor } from './data.js?v=1.0';
import { kategori } from './modell.js?v=1.0';
import { idag, ukedag, kortDato, merkedag, dagtype } from './dato.js?v=1.0';

export const TYPER = {
  rest: { navn: 'Restedag', emoji: '🥡' },
  ute: { navn: 'Ute / annet', emoji: '🍴' },
};

// Hva skal vi ha denne dagen? Gir { type, tittel, emoji, rett, deler }.
export function dagInnhold(dato) {
  const p = hentPlandag(dato);
  if (!p) return { type: null, tittel: 'Ikke planlagt', emoji: '' };
  if (p.type !== 'middag') return { type: p.type, tittel: TYPER[p.type].navn, emoji: TYPER[p.type].emoji };
  const rett = hentRett(p.rettId);
  if (!rett) return { type: 'middag', tittel: '(Slettet rett)', emoji: '🍽️' };
  const hoveddel = hentVerdi(rett.hoveddelId);
  const k = hoveddel && kategori(hoveddel.kategori);
  const deler = ['hoveddelId', 'tilbehorId', 'grontId'].map((f) => hentVerdi(rett[f])).filter(Boolean);
  return {
    type: 'middag', tittel: rett.navn, emoji: k ? k.emoji : '🍽️', rett,
    deler: deler.map((d) => d.navn).join(' · '),
  };
}

// Én rad i en liste over dager. Helg og helligdager får varm bakgrunn, i dag får kant.
// ekstra: en knapp som vises til høyre for raden (f.eks. «nytt forslag»).
export function dagRad(dato, { vedTrykk, ekstra } = {}) {
  const innhold = dagInnhold(dato);
  const m = merkedag(dato);
  const u = unntakFor(dato);
  const erIdag = dato === idag();
  const klasser = ['dagrad', dagtype(dato)];
  if (erIdag) klasser.push('idag');
  if (dato < idag()) klasser.push('forbi');
  if (!innhold.type) klasser.push('tom');

  const barn = [
    el('span', { class: 'dagrad-dato' },
      el('span', { class: 'dagrad-ukedag' }, ukedag(dato).slice(0, 3)),
      el('span', { class: 'dagrad-dag' }, kortDato(dato))),
    el('span', { class: 'dagrad-innhold' },
      (erIdag || m || u) && el('span', { class: 'dagrad-merker' },
        erIdag && el('span', { class: 'merke idag-merke' }, 'I dag'),
        m && el('span', { class: 'merke' }, m.navn),
        u && el('span', { class: 'merke unntak-merke' }, u.navn)),
      el('span', { class: 'dagrad-tittel' },
        innhold.emoji && el('span', { 'aria-hidden': 'true' }, `${innhold.emoji} `),
        innhold.tittel),
      innhold.deler && el('span', { class: 'dagrad-deler' }, innhold.deler)),
  ];
  const rad = vedTrykk
    ? el('button', { type: 'button', class: klasser.join(' '), onclick: () => vedTrykk(dato) }, barn)
    : el('div', { class: klasser.join(' ') }, barn);
  return ekstra ? el('div', { class: 'dagrad-ramme' }, rad, ekstra) : rad;
}
