// Kortet på «I dag» som spør hvordan gårsdagens middag var.
// Store emoji-knapper, så barna kan trykke selv.
// Kortet forsvinner når både voksne og barn har trykket, eller når det lukkes.
// Det lagres på dagen i planen, så det forsvinner på begge telefonene.

import { el } from './ui.js?v=1.0';
import { hentPlandag, hentRett, lagreSkaar, avsluttSkaarkort } from './data.js?v=1.0';
import { SKAAR } from './modell.js?v=1.0';
import { idag, leggTilDager } from './dato.js?v=1.0';

// Hva som er trykket på kortet. Huskes når siden tegnes på nytt.
let trykket = { dato: null, voksne: false, barn: false };

// «Taco» -> «taco», men «BBQ-kylling» beholdes.
function smaaForbokstav(navn) {
  if (navn.length > 1 && navn[1] === navn[1].toLocaleUpperCase('nb') && navn[1] !== navn[1].toLocaleLowerCase('nb')) {
    return navn;
  }
  return navn.charAt(0).toLocaleLowerCase('nb') + navn.slice(1);
}

export function skaarkort() {
  const igaar = leggTilDager(idag(), -1);
  const plandag = hentPlandag(igaar);
  if (!plandag || plandag.type !== 'middag' || plandag.skaarkort === 'ferdig') return null;
  const rett = hentRett(plandag.rettId);
  if (!rett) return null;

  if (trykket.dato !== igaar) trykket = { dato: igaar, voksne: false, barn: false };
  const ferdig = trykket.voksne && trykket.barn;

  function rad(hvem, etikett, felt) {
    return el('div', { class: 'skaarkort-rad' },
      el('p', { class: 'skaarkort-hvem' }, etikett),
      el('div', { class: 'knapperad skaarrad stor-skaar', role: 'group', 'aria-label': etikett },
        SKAAR.map((s) => el('button', {
          type: 'button',
          class: 'valgknapp',
          'aria-label': `${etikett}: ${s.navn}`,
          'aria-pressed': String(rett[felt] === s.id),
          onclick: () => {
            trykket[hvem] = true;
            lagreSkaar(rett.id, { [felt]: s.id });
            if (trykket.voksne && trykket.barn) {
              // Vis «Takk!» et lite øyeblikk før kortet forsvinner.
              setTimeout(() => avsluttSkaarkort(igaar), 1500);
            }
          },
        }, s.emoji))));
  }

  return el('section', { class: 'kort skaarkort', 'aria-label': 'Skår gårsdagens middag' },
    el('button', {
      type: 'button', class: 'lukkeknapp', 'aria-label': 'Lukk', onclick: () => avsluttSkaarkort(igaar),
    }, '×'),
    el('h2', { class: 'skaarkort-tittel' }, `Hvordan var ${smaaForbokstav(rett.navn)} i går?`),
    ferdig
      ? el('p', { class: 'skaarkort-takk' }, 'Takk! 😊')
      : [rad('voksne', 'Voksne', 'skarVoksne'), rad('barn', 'Barn', 'skarBarn')]);
}
