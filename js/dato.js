// Hjelpefunksjoner for datoer: datonøkler, ukedager, hverdag/helg og norske helligdager.
// Datoer lagres som tekst på formen "2026-12-15" (lokal tid), så de er lette å sortere og lese.

const UKEDAGER = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const MAANEDER = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli',
  'august', 'september', 'oktober', 'november', 'desember'];

// Date -> "2026-12-15"
export function tilNokkel(d) {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// "2026-12-15" -> Date (kl. 12 lokal tid, så sommertid aldri flytter datoen)
export function fraNokkel(nokkel) {
  const [aar, mnd, dag] = nokkel.split('-').map(Number);
  return new Date(aar, mnd - 1, dag, 12);
}

export function idag() {
  return tilNokkel(new Date());
}

export function leggTilDager(nokkel, antall) {
  const d = fraNokkel(nokkel);
  d.setDate(d.getDate() + antall);
  return tilNokkel(d);
}

// Alle datoer fra og med start til og med slutt.
export function datoerMellom(start, slutt) {
  const ut = [];
  for (let n = start; n <= slutt; n = leggTilDager(n, 1)) ut.push(n);
  return ut;
}

// Mandagen i uka datoen hører til (uke = mandag–søndag).
export function ukestart(nokkel) {
  const d = fraNokkel(nokkel);
  const fraMandag = (d.getDay() + 6) % 7;
  return leggTilDager(nokkel, -fraMandag);
}

export function ukedag(nokkel) {
  return UKEDAGER[fraNokkel(nokkel).getDay()];
}

// "tirsdag 15. desember"
export function pentDato(nokkel) {
  const d = fraNokkel(nokkel);
  return `${UKEDAGER[d.getDay()]} ${d.getDate()}. ${MAANEDER[d.getMonth()]}`;
}

// "15. des."
export function kortDato(nokkel) {
  const d = fraNokkel(nokkel);
  return `${d.getDate()}. ${MAANEDER[d.getMonth()].slice(0, 3)}.`;
}

// ---------- Norske helligdager ----------

// Påskedag (1. påskedag) etter den gregorianske kalenderen ("anonym gregoriansk algoritme").
function paaskedag(aar) {
  const a = aar % 19;
  const b = Math.floor(aar / 100);
  const c = aar % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mnd = Math.floor((h + l - 7 * m + 114) / 31);
  const dag = ((h + l - 7 * m + 114) % 31) + 1;
  return tilNokkel(new Date(aar, mnd - 1, dag, 12));
}

const hurtigbuffer = new Map();

// Gir et oppslag { "2026-05-17": { navn: "17. mai", fridag: true }, ... } for ett år.
// fridag: true  = offentlig helligdag/høytidsdag, regnes som helg i appen.
// fridag: false = kjent aften som bare vises med navn.
export function merkedagerForAar(aar) {
  if (hurtigbuffer.has(aar)) return hurtigbuffer.get(aar);
  const p = paaskedag(aar);
  const fra = (dager) => leggTilDager(p, dager);
  const liste = [
    [`${aar}-01-01`, 'Nyttårsdag', true],
    [fra(-7), 'Palmesøndag', true],
    [fra(-3), 'Skjærtorsdag', true],
    [fra(-2), 'Langfredag', true],
    [fra(-1), 'Påskeaften', false],
    [p, '1. påskedag', true],
    [fra(1), '2. påskedag', true],
    [`${aar}-05-01`, '1. mai', true],
    [`${aar}-05-17`, '17. mai', true],
    [fra(39), 'Kristi himmelfartsdag', true],
    [fra(48), 'Pinseaften', false],
    [fra(49), '1. pinsedag', true],
    [fra(50), '2. pinsedag', true],
    [`${aar}-12-24`, 'Julaften', false],
    [`${aar}-12-25`, '1. juledag', true],
    [`${aar}-12-26`, '2. juledag', true],
    [`${aar}-12-31`, 'Nyttårsaften', false],
  ];
  const oppslag = {};
  for (const [nokkel, navn, fridag] of liste) {
    // Hvis to merkedager faller samme dag (f.eks. 17. mai og Kristi himmelfart), slås navnene sammen.
    if (oppslag[nokkel]) {
      oppslag[nokkel] = { navn: `${oppslag[nokkel].navn} og ${navn}`, fridag: oppslag[nokkel].fridag || fridag };
    } else {
      oppslag[nokkel] = { navn, fridag };
    }
  }
  hurtigbuffer.set(aar, oppslag);
  return oppslag;
}

// { navn, fridag } eller null
export function merkedag(nokkel) {
  return merkedagerForAar(Number(nokkel.slice(0, 4)))[nokkel] || null;
}

// "hverdag" (man–tor) eller "helg" (fre–søn og helligdager)
export function dagtype(nokkel) {
  const ukedagNr = fraNokkel(nokkel).getDay(); // 0 = søndag
  if (ukedagNr === 0 || ukedagNr >= 5) return 'helg';
  const m = merkedag(nokkel);
  return m && m.fridag ? 'helg' : 'hverdag';
}

// "15.–21. des." eller "28. des. – 3. jan."
export function periodeTekst(start, slutt) {
  const a = fraNokkel(start);
  const b = fraNokkel(slutt);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${a.getDate()}.–${kortDato(slutt)}`;
  }
  return `${kortDato(start)} – ${kortDato(slutt)}`;
}

export function antallDager(start, slutt) {
  return Math.round((fraNokkel(slutt) - fraNokkel(start)) / 86400000) + 1;
}

// ISO-ukenummer (uke 1 er uka med årets første torsdag).
export function ukenummer(nokkel) {
  const d = fraNokkel(nokkel);
  const torsdag = new Date(d);
  torsdag.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const foersteTorsdag = new Date(torsdag.getFullYear(), 0, 4, 12);
  return 1 + Math.round(((torsdag - foersteTorsdag) / 86400000 - 3 + ((foersteTorsdag.getDay() + 6) % 7)) / 7);
}
