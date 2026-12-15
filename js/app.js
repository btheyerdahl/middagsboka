// Startpunktet for appen: innlogging, fanene nederst og bytte mellom sider.

import { el, tegn, melding } from './ui.js?v=1.2';
import { startSynk, stoppSynk } from './data.js?v=1.2';
import { erKonfigurert, naarInnloggingEndres, loggInn, feilmelding } from './firebase.js?v=1.2';
import * as idag from './sider/idag.js?v=1.2';
import * as plan from './sider/plan.js?v=1.2';
import * as kartotek from './sider/kartotek.js?v=1.2';
import * as utvikling from './sider/utvikling.js?v=1.2';
import * as innstillinger from './sider/innstillinger.js?v=1.2';
import * as verdier from './sider/verdier.js?v=1.2';

// Fanene nederst. Innstillinger nås fra tannhjulet øverst.
const FANER = [
  { id: 'idag', tittel: 'I dag', ikon: '🍽️', side: idag },
  { id: 'plan', tittel: 'Plan', ikon: '📅', side: plan },
  { id: 'kartotek', tittel: 'Kartotek', ikon: '📖', side: kartotek },
  { id: 'utvikling', tittel: 'Utvikling', ikon: '📈', side: utvikling },
];
// Sider som ikke er egne faner. «fane» sier hvilken fane som skal lyse.
const ALLE_SIDER = [
  ...FANER,
  { id: 'innstillinger', tittel: 'Innstillinger', side: innstillinger },
  { id: 'verdier', tittel: 'Ingredienser', side: verdier, fane: 'kartotek' },
];

const rot = document.getElementById('app');
let ryddOppForrigeSide = null;

// ---------- Innlogging ----------

function visInnlogging() {
  const feil = el('p', { class: 'feil', role: 'alert' });
  const epost = el('input', { type: 'email', id: 'epost', autocomplete: 'username', required: true });
  const passord = el('input', { type: 'password', id: 'passord', autocomplete: 'current-password', required: true });
  const knapp = el('button', { type: 'submit', class: 'knapp primaer bred' }, 'Logg inn');

  const skjema = el('form', {
    class: 'kort innlogging',
    onsubmit: async (e) => {
      e.preventDefault();
      knapp.disabled = true;
      knapp.textContent = 'Logger inn …';
      feil.textContent = '';
      try {
        await loggInn(epost.value, passord.value);
      } catch (err) {
        feil.textContent = feilmelding(err);
        knapp.disabled = false;
        knapp.textContent = 'Logg inn';
      }
    },
  },
  el('label', { for: 'epost' }, 'E-post'), epost,
  el('label', { for: 'passord' }, 'Passord'), passord,
  feil,
  knapp);

  tegn(rot, el('main', { class: 'innloggingsside' },
    el('h1', { class: 'logo' }, 'Middagsboka'),
    el('p', {}, 'Logg inn med den felles kontoen.'),
    skjema));
}

function visIkkeKonfigurert() {
  tegn(rot, el('main', { class: 'innloggingsside' },
    el('h1', { class: 'logo' }, 'Middagsboka'),
    el('div', { class: 'kort' },
      el('p', {}, 'Appen er nesten klar. Firebase-oppsettet mangler i filen js/firebase-config.js.'))));
}

// ---------- App-skallet ----------

function lagSkall() {
  const tittel = el('h1', { class: 'sidetittel' });
  const innhold = el('main', { id: 'innhold' });
  const nav = el('nav', { class: 'faner', 'aria-label': 'Hovedmeny' },
    FANER.map((f) => el('a', { href: `#${f.id}`, class: 'fane', 'data-fane': f.id },
      el('span', { class: 'fane-ikon', 'aria-hidden': 'true' }, f.ikon),
      el('span', { class: 'fane-tekst' }, f.tittel))));
  const topp = el('header', { class: 'topp' },
    tittel,
    el('a', { href: '#innstillinger', class: 'ikonknapp', 'aria-label': 'Innstillinger' }, '⚙️'));

  tegn(rot, topp, innhold, nav);
  return { tittel, innhold, nav };
}

function visSide(skall) {
  const id = location.hash.slice(1) || 'idag';
  const valgt = ALLE_SIDER.find((s) => s.id === id) || ALLE_SIDER[0];

  if (ryddOppForrigeSide) ryddOppForrigeSide();
  ryddOppForrigeSide = null;

  skall.tittel.textContent = valgt.tittel;
  for (const a of skall.nav.querySelectorAll('.fane')) {
    if (a.dataset.fane === (valgt.fane || valgt.id)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  tegn(skall.innhold);
  window.scrollTo(0, 0);
  // En side kan returnere en funksjon som rydder opp (f.eks. stopper sanntidslyttere).
  ryddOppForrigeSide = valgt.side.vis(skall.innhold) || null;
}

// ---------- Start ----------

if (!erKonfigurert) {
  visIkkeKonfigurert();
} else {
  let skall = null;
  window.addEventListener('hashchange', () => skall && visSide(skall));
  naarInnloggingEndres((bruker) => {
    if (bruker) {
      startSynk({ vedFeil: melding });
      skall = lagSkall();
      visSide(skall);
    } else {
      if (ryddOppForrigeSide) ryddOppForrigeSide();
      ryddOppForrigeSide = null;
      skall = null;
      stoppSynk();
      document.querySelectorAll('.ark-bakgrunn').forEach((a) => a.remove());
      document.body.classList.remove('ark-aapent');
      visInnlogging();
    }
  });
}
