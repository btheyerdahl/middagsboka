// Små hjelpere for å lage HTML-elementer fra JavaScript.
//
//   el('button', { class: 'knapp', onclick: lagre }, 'Lagre')
//
// Tekst settes alltid som tekst (ikke HTML), så navn på retter kan aldri ødelegge siden.

export function el(tag, egenskaper = {}, ...barn) {
  const node = document.createElement(tag);
  for (const [navn, verdi] of Object.entries(egenskaper || {})) {
    if (verdi === false || verdi == null) continue;
    if (navn.startsWith('on') && typeof verdi === 'function') {
      node.addEventListener(navn.slice(2), verdi);
    } else if (navn === 'class') {
      node.className = verdi;
    } else if (verdi === true) {
      node.setAttribute(navn, '');
    } else {
      node.setAttribute(navn, verdi);
    }
  }
  for (const b of barn.flat(Infinity)) {
    if (b == null || b === false) continue;
    node.append(b instanceof Node ? b : String(b));
  }
  return node;
}

// Bytter ut alt innhold i et element.
export function tegn(beholder, ...innhold) {
  beholder.replaceChildren(...innhold.flat(Infinity).filter((x) => x != null && x !== false));
}

// ---------- Kort beskjed nederst på skjermen ----------

let meldingTimer = null;
export function melding(tekst) {
  let boks = document.getElementById('melding');
  if (!boks) {
    boks = el('div', { id: 'melding', class: 'melding', role: 'status', 'aria-live': 'polite' });
    document.body.append(boks);
  }
  boks.textContent = tekst;
  boks.classList.add('synlig');
  clearTimeout(meldingTimer);
  meldingTimer = setTimeout(() => boks.classList.remove('synlig'), 2500);
}

// ---------- Ark (skjema som dekker skjermen) ----------
//
//   const ark = aapneArk({ tittel: 'Ny rett' });
//   tegn(ark.kropp, ...);  tegn(ark.bunn, lagreKnapp);  ark.lukk();

export function aapneArk({ tittel, vedLukk, lukkTekst = 'Avbryt' }) {
  const kropp = el('div', { class: 'ark-kropp' });
  const bunn = el('div', { class: 'ark-bunn' });
  const lukkKnapp = el('button', { type: 'button', class: 'knapp lenkeknapp', onclick: () => lukk() }, lukkTekst);
  const ark = el('div', { class: 'ark', role: 'dialog', 'aria-modal': 'true', 'aria-label': tittel },
    el('header', { class: 'ark-topp' }, lukkKnapp, el('h2', {}, tittel)),
    kropp,
    bunn);
  const bakgrunn = el('div', { class: 'ark-bakgrunn' }, ark);
  document.body.append(bakgrunn);
  document.body.classList.add('ark-aapent');

  function lukk() {
    bakgrunn.remove();
    if (!document.querySelector('.ark-bakgrunn')) document.body.classList.remove('ark-aapent');
    if (vedLukk) vedLukk();
  }
  return { kropp, bunn, lukk };
}

// ---------- Knapperad: velg én av flere ----------
//
//   knapperad({ valg: [{ id, etikett }], verdi, kanTommes, vedEndring })
// kanTommes: trykk på valgt knapp igjen fjerner valget.

export function knapperad({ valg, verdi = null, kanTommes = false, vedEndring, klasse = '', etikett }) {
  let valgt = verdi;
  const knapper = valg.map((v) => el('button', {
    type: 'button',
    class: 'valgknapp',
    'aria-label': v.ariaEtikett || null,
    onclick: () => {
      valgt = (kanTommes && valgt === v.id) ? null : v.id;
      oppdater();
      if (vedEndring) vedEndring(valgt);
    },
  }, v.etikett));
  function oppdater() {
    knapper.forEach((k, i) => k.setAttribute('aria-pressed', String(valg[i].id === valgt)));
  }
  oppdater();
  const node = el('div', { class: `knapperad ${klasse}`, role: 'group', 'aria-label': etikett || null }, knapper);
  return { node, hent: () => valgt };
}
