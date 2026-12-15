// «Kartotek». Bygges ut i steg 2.

import { el, tegn } from '../ui.js';

export function vis(beholder) {
  tegn(beholder, el('section', { class: 'kort' }, el('p', {}, 'Kommer i steg 2.')));
}
