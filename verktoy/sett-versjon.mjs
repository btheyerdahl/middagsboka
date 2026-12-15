// Setter et versjonsnummer på alle filene appen laster, så telefonen ikke blander
// gamle og nye filer etter en oppdatering. Kjøres før hver publisering:
//
//   node verktoy/sett-versjon.mjs 1.1
//
// Lokale importer får «?v=<versjon>», og js/versjon.js får det nye nummeret.

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const versjon = process.argv[2];
if (!versjon || !/^[\w.-]+$/.test(versjon)) {
  console.error('Bruk: node verktoy/sett-versjon.mjs <versjon>   (f.eks. 1.1)');
  process.exit(1);
}
const rot = new URL('..', import.meta.url).pathname;

function jsFiler(mappe) {
  return readdirSync(mappe).flatMap((navn) => {
    const sti = join(mappe, navn);
    if (statSync(sti).isDirectory()) return jsFiler(sti);
    return navn.endsWith('.js') ? [sti] : [];
  });
}

// from './x.js' / from '../x.js?v=gammel' -> from './x.js?v=ny'
const lokalImport = /(from\s*['"])(\.{1,2}\/[^'"?]+\.js)(\?v=[^'"]*)?(['"])/g;

for (const fil of jsFiler(join(rot, 'js'))) {
  const foer = readFileSync(fil, 'utf8');
  let etter = foer.replace(lokalImport, `$1$2?v=${versjon}$4`);
  if (fil.endsWith(join('js', 'versjon.js'))) {
    etter = etter.replace(/VERSJON = '[^']*'/, `VERSJON = '${versjon}'`);
  }
  if (etter !== foer) writeFileSync(fil, etter);
}

const html = join(rot, 'index.html');
writeFileSync(html, readFileSync(html, 'utf8')
  .replace(/(href="css\/app\.css)(\?v=[^"]*)?"/, `$1?v=${versjon}"`)
  .replace(/(src="js\/app\.js)(\?v=[^"]*)?"/, `$1?v=${versjon}"`));

console.log(`Versjon satt til ${versjon}`);
