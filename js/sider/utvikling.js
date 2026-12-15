// «Utvikling»: enkle grafer per uke over fisk, vegetar, rødt kjøtt og bearbeidet kjøtt,
// med kostrådene som et lyst bånd eller en tynn stiplet linje.
// Uker i unntaksperioder vises som et grått felt uten stolper.
//
// Grafene tegnes som SVG, uten diagrambibliotek.

import { el, tegn, knapperad } from '../ui.js?v=1.3';
import { abonner, erLastet, unntakFor } from '../data.js?v=1.3';
import { tell } from '../kosthold.js?v=1.3';
import { idag, ukestart, leggTilDager, datoerMellom, ukenummer, periodeTekst } from '../dato.js?v=1.3';

const SVG = 'http://www.w3.org/2000/svg';

// Farger. Fet/mager fisk er to trinn av samme blåfarge (sjekket for fargeblindhet).
const FARGE = {
  fetFisk: '#1b64be',
  magerFisk: '#84b9f3',
  serie: '#4F6B55',      // salvie
  baand: '#EEE6D8',      // kostrådbånd
  rutenett: '#E4DACB',
  tekst: '#554C44',
  unntak: '#E9E6E2',
  valgt: '#F3EDE3',
};

const OMFANG = [
  { id: '13', etikett: '3 mnd', uker: 13 },
  { id: '26', etikett: '6 mnd', uker: 26 },
  { id: '52', etikett: '1 år', uker: 52 },
];

const GRAFER = [
  {
    id: 'fisk', tittel: '🐟 Fisk', raad: { fra: 2, til: 3, tekst: 'Kostråd 2–3' },
    deler: [{ felt: 'fetFisk', navn: 'Fet fisk', farge: FARGE.fetFisk }, { felt: 'magerFisk', navn: 'Mager fisk', farge: FARGE.magerFisk }],
  },
  { id: 'vegetar', tittel: '🌱 Vegetar', raad: { fra: 1, til: 2, tekst: 'Kostråd 1–2' }, deler: [{ felt: 'vegetar', navn: 'Vegetar', farge: FARGE.serie }] },
  { id: 'rodt', tittel: '🥩 Rødt kjøtt', raad: { linje: 2, tekst: 'Kostråd høyst 2' }, deler: [{ felt: 'rodt', navn: 'Rødt kjøtt', farge: FARGE.serie }] },
  { id: 'bearbeidet', tittel: '🌭 Bearbeidet kjøtt', undertittel: 'Kostråd: så lite som mulig', deler: [{ felt: 'bearbeidet', navn: 'Bearbeidet kjøtt', farge: FARGE.serie }] },
];

let omfang = localStorage.getItem('middagsboka-omfang') || '13';
let valgtUke = null; // ukestart som er trykket på

// ---------- Data per uke ----------

function lagUker(antall) {
  const denne = ukestart(idag());
  const uker = [];
  for (let i = antall - 1; i >= 0; i -= 1) {
    const start = leggTilDager(denne, -7 * i);
    const datoer = datoerMellom(start, leggTilDager(start, 6));
    const unntaksdager = datoer.filter((d) => unntakFor(d));
    const t = tell(datoer);
    uker.push({
      start,
      slutt: leggTilDager(start, 6),
      nr: ukenummer(start),
      denne: start === denne,
      // En uke regnes som unntak når minst 4 av 7 dager er i en unntaksperiode.
      unntak: unntaksdager.length >= 4 ? unntakFor(unntaksdager[0]).navn : null,
      harData: t.dager > 0,
      fisk: t.fisk, fetFisk: t.fetFisk, magerFisk: t.fisk - t.fetFisk,
      vegetar: t.vegetar, rodt: t.rodt, bearbeidet: t.bearbeidet,
    });
  }
  return uker;
}

// ---------- Tegning ----------

function s(tag, attr = {}, ...barn) {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attr)) if (v != null) n.setAttribute(k, v);
  for (const b of barn) n.append(b instanceof Node ? b : document.createTextNode(String(b)));
  return n;
}

// Stolpe med 4 px avrunding øverst og rett bunn.
function stolpe(x, y, b, h, r, farge) {
  const rr = Math.min(r, h, b / 2);
  const d = `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + b - rr} Q${x + b},${y} ${x + b},${y + rr} V${y + h} Z`;
  return s('path', { d, fill: farge });
}

function graf(def, uker, vedValg) {
  const B = 340; const H = 170;
  const m = { v: 26, h: 8, t: 12, b: 26 };
  const pb = B - m.v - m.h; const ph = H - m.t - m.b;
  const maksData = Math.max(0, ...uker.map((u) => def.deler.reduce((sum, d) => sum + u[d.felt], 0)));
  const yMaks = Math.max(4, Math.ceil(maksData), def.raad ? (def.raad.til || def.raad.linje) + 1 : 0);
  const y = (v) => m.t + ph - (v / yMaks) * ph;
  const bandB = pb / uker.length;
  const stolpeB = Math.min(24, bandB * 0.62);

  const svg = s('svg', { viewBox: `0 0 ${B} ${H}`, class: 'graf', role: 'img', 'aria-label': `${def.tittel.slice(2)} per uke` });

  // Unntaksuker og valgt uke (bakgrunn)
  uker.forEach((u, i) => {
    const x = m.v + i * bandB;
    if (u.unntak) svg.append(s('rect', { x: x + 1, y: m.t, width: bandB - 2, height: ph, fill: FARGE.unntak, rx: 3 }));
    if (u.start === valgtUke) svg.append(s('rect', { x, y: m.t, width: bandB, height: ph, fill: FARGE.valgt }));
  });

  // Rutenett og y-akse
  const steg = yMaks <= 4 ? 1 : 2;
  for (let v = 0; v <= yMaks; v += steg) {
    svg.append(s('line', { x1: m.v, x2: B - m.h, y1: y(v), y2: y(v), stroke: FARGE.rutenett, 'stroke-width': 1 }));
    svg.append(s('text', { x: m.v - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'graf-akse' }, v));
  }

  // Kostråd: bånd eller linje (under stolpene)
  if (def.raad && def.raad.fra != null) {
    svg.append(s('rect', { x: m.v, y: y(def.raad.til), width: pb, height: y(def.raad.fra) - y(def.raad.til), fill: FARGE.baand }));
  }

  // Stolper
  uker.forEach((u, i) => {
    if (u.unntak || !u.harData) return;
    const x = m.v + i * bandB + (bandB - stolpeB) / 2;
    let bunn = 0;
    const synlige = def.deler.filter((d) => u[d.felt] > 0);
    synlige.forEach((d, j) => {
      const verdi = u[d.felt];
      const topp = bunn + verdi;
      const gap = j > 0 ? 2 : 0; // 2 px luft mellom stablede deler
      const h = y(bunn) - y(topp) - gap;
      svg.append(stolpe(x, y(topp), stolpeB, h, j === synlige.length - 1 ? 4 : 0, d.farge));
      bunn = topp;
    });
  });

  // Kostrådlinje (over stolpene) med navn og tall
  if (def.raad) {
    const linjer = def.raad.linje != null ? [def.raad.linje] : [def.raad.fra, def.raad.til];
    for (const v of linjer) {
      svg.append(s('line', {
        x1: m.v, x2: B - m.h, y1: y(v), y2: y(v), stroke: FARGE.tekst, 'stroke-width': 1.5, 'stroke-dasharray': '6 4', opacity: 0.6,
      }));
    }
  }

  // X-akse: ukenummer på noen uker
  const hver = Math.ceil(uker.length / 6);
  uker.forEach((u, i) => {
    const fraSlutt = uker.length - 1 - i;
    if (fraSlutt % hver !== 0) return;
    svg.append(s('text', { x: m.v + i * bandB + bandB / 2, y: H - 8, 'text-anchor': 'middle', class: 'graf-akse' },
      u.denne ? 'nå' : `u${u.nr}`));
  });

  // Trykkflater (hele høyden per uke)
  uker.forEach((u, i) => {
    const flate = s('rect', {
      x: m.v + i * bandB, y: 0, width: bandB, height: H, fill: 'transparent', tabindex: 0,
      role: 'button', 'aria-label': ukeTekst(u, def),
    });
    flate.addEventListener('click', () => vedValg(u.start));
    flate.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vedValg(u.start); } });
    svg.append(flate);
  });

  return svg;
}

function ukeTekst(u, def) {
  const hode = `Uke ${u.nr} (${periodeTekst(u.start, u.slutt)})`;
  if (u.unntak) return `${hode}: ${u.unntak}, telles ikke med`;
  if (!u.harData) return `${hode}: ingen planlagte middager`;
  if (def.id === 'fisk') return `${hode}: ${u.fisk} fisk, ${u.fetFisk} av dem fet`;
  return `${hode}: ${u[def.deler[0].felt]} ${def.deler[0].navn.toLowerCase()}`;
}

// Forklaring over grafen: seriene (når det er flere) og kostrådet, og unntak hvis noen.
function forklaring(def, uker) {
  const deler = def.deler.length > 1
    ? def.deler.map((d) => el('span', { class: 'forklaring-del' },
      el('span', { class: 'forklaring-farge', style: `background:${d.farge}` }), d.navn))
    : [];
  if (def.raad) {
    deler.push(el('span', { class: 'forklaring-del' },
      el('span', { class: def.raad.linje != null ? 'forklaring-linje' : 'forklaring-baand' }), def.raad.tekst));
  }
  const unntak = [...new Set(uker.filter((u) => u.unntak).map((u) => u.unntak))];
  if (unntak.length) {
    deler.push(el('span', { class: 'forklaring-del' },
      el('span', { class: 'forklaring-farge', style: `background:${FARGE.unntak}` }), unntak.join(', ')));
  }
  return deler.length ? el('div', { class: 'graf-forklaring' }, deler) : null;
}

function tabell(uker) {
  return el('details', { class: 'kort tabellvisning' },
    el('summary', {}, 'Vis som tabell'),
    el('div', { class: 'tabellrull' },
      el('table', {},
        el('thead', {}, el('tr', {}, ['Uke', '🐟 Fisk', 'Fet', '🌱 Veg.', '🥩 Rødt', '🌭 Bearb.'].map((t) => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, [...uker].reverse().map((u) => el('tr', {},
          el('th', { scope: 'row' }, u.denne ? `${u.nr} (nå)` : `${u.nr}`),
          u.unntak
            ? el('td', { colspan: 5 }, `${u.unntak} – telles ikke`)
            : (u.harData
              ? [u.fisk, u.fetFisk, u.vegetar, u.rodt, u.bearbeidet].map((v) => el('td', {}, v))
              : el('td', { colspan: 5 }, '–'))))))));
}

// ---------- Siden ----------

export function vis(beholder) {
  function tegnSide() {
    if (!erLastet()) { tegn(beholder, el('p', {}, 'Henter …')); return; }
    const valg = OMFANG.find((o) => o.id === omfang) || OMFANG[0];
    const uker = lagUker(valg.uker);

    const velger = knapperad({
      etikett: 'Tidsrom', verdi: valg.id,
      valg: OMFANG.map((o) => ({ id: o.id, etikett: o.etikett })),
      vedEndring: (ny) => { omfang = ny; localStorage.setItem('middagsboka-omfang', ny); valgtUke = null; tegnSide(); },
    });

    if (!uker.some((u) => u.harData)) {
      tegn(beholder, velger.node,
        el('div', { class: 'kort tomt' }, el('p', {}, 'Her kommer grafene når dere har brukt planen en stund.')));
      return;
    }

    const vedValg = (start) => { valgtUke = valgtUke === start ? null : start; tegnSide(); };
    const valgt = uker.find((u) => u.start === valgtUke);

    tegn(beholder,
      el('div', { class: 'felt' }, velger.node),
      el('p', { class: 'hjelpetekst' }, 'Middager per uke. Trykk på en uke for å se tallene.'),
      GRAFER.map((def) => el('section', { class: 'kort grafkort' },
        el('h2', {}, def.tittel),
        def.undertittel && el('p', { class: 'hjelpetekst' }, def.undertittel),
        forklaring(def, uker),
        graf(def, uker, vedValg),
        valgt && el('p', { class: 'graf-detalj', 'aria-live': 'polite' }, ukeTekst(valgt, def)))),
      el('p', { class: 'hjelpetekst' },
        'Restedager og ute/annet telles ikke. Uker der dere bare har planlagt noen dager, får lavere stolper. '
        + 'Grå felt er unntaksperioder.'),
      tabell(uker));
  }
  return abonner(tegnSide);
}
