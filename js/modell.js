// Faste begreper i appen: felt, kategorier, skår og «passer til».
// Navn og emojier står bare her, så de er lette å endre.

export const FELT = [
  { id: 'hoveddel', navn: 'Hoveddel', flertall: 'Hoveddeler' },
  { id: 'tilbehor', navn: 'Tilbehør', flertall: 'Tilbehør' },
  { id: 'gront', navn: 'Grønt', flertall: 'Grønt' },
];

// Feltnavnet på retten for hver verdi-type: retten lagrer f.eks. hoveddelId.
export const RETTFELT = { hoveddel: 'hoveddelId', tilbehor: 'tilbehorId', gront: 'grontId' };

export const KATEGORIER = [
  { id: 'fet_fisk', navn: 'Fet fisk', emoji: '🐟' },
  { id: 'mager_fisk', navn: 'Mager fisk', emoji: '🐠' },
  { id: 'rodt_kjott', navn: 'Rødt kjøtt', emoji: '🥩' },
  { id: 'hvitt_kjott', navn: 'Hvitt kjøtt', emoji: '🍗' },
  { id: 'bearbeidet_kjott', navn: 'Bearbeidet kjøtt', emoji: '🌭' },
  { id: 'vegetar', navn: 'Vegetar', emoji: '🌱' },
];

export function kategori(id) {
  return KATEGORIER.find((k) => k.id === id) || null;
}

// Skår lagres som 'nei', 'ok' eller 'elsker'. Ikke skåret = null.
export const SKAAR = [
  { id: 'nei', emoji: '👎', navn: 'Liker ikke' },
  { id: 'ok', emoji: '👌', navn: 'Helt grei' },
  { id: 'elsker', emoji: '😍', navn: 'Elsker' },
];

export function skaarEmoji(id) {
  const s = SKAAR.find((x) => x.id === id);
  return s ? s.emoji : '–';
}

export const PASSER = [
  { id: 'hverdag', navn: 'Hverdag' },
  { id: 'helg', navn: 'Helg' },
  { id: 'begge', navn: 'Begge' },
];

// Navn sammenlignes uten store/små bokstaver og ekstra mellomrom,
// slik at «Kjøttdeig» og «kjøttdeig » blir samme verdi.
export function normaliser(navn) {
  return (navn || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('nb');
}

// Første bokstav stor: «kjøttdeig» -> «Kjøttdeig»
export function pentNavn(navn) {
  const t = (navn || '').trim().replace(/\s+/g, ' ');
  return t.charAt(0).toLocaleUpperCase('nb') + t.slice(1);
}
