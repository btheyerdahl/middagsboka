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
  for (const b of barn.flat()) {
    if (b == null || b === false) continue;
    node.append(b instanceof Node ? b : String(b));
  }
  return node;
}

// Bytter ut alt innhold i et element.
export function tegn(beholder, ...innhold) {
  beholder.replaceChildren(...innhold.flat().filter((x) => x != null && x !== false));
}
