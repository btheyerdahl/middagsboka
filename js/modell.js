// Faste begreper i appen: felt, kategorier, skår og «passer til».
// Navn og emojier står bare her, så de er lette å endre.

// ---------- Ingredienskategorier ----------
//
// Hver ingrediens har én kategori. Fisk og kjøtt bestemmer hva slags middag det er
// (se rettKategori i kosthold.js). «teller» sier hva kategorien gir i statuslinjen:
//   'gront'    -> 🥦 middager med grønt
//   'fullkorn' -> 🌾 middager med fullkorn
// Egne kategorier lagres i databasen (samlingen «kategorier») og kommer etter disse.

export const FISK_OG_KJOTT = ['fet_fisk', 'mager_fisk', 'rodt_kjott', 'hvitt_kjott', 'bearbeidet_kjott'];

export const FASTE_KATEGORIER = [
  { id: 'fet_fisk', navn: 'Fet fisk', emoji: '🐟', teller: null },
  { id: 'mager_fisk', navn: 'Mager fisk', emoji: '🐠', teller: null },
  { id: 'rodt_kjott', navn: 'Rødt kjøtt', emoji: '🥩', teller: null },
  { id: 'hvitt_kjott', navn: 'Hvitt kjøtt', emoji: '🍗', teller: null },
  { id: 'bearbeidet_kjott', navn: 'Bearbeidet kjøtt', emoji: '🌭', teller: null },
  { id: 'vegetarprotein', navn: 'Vegetarprotein', emoji: '🌱', teller: null },
  { id: 'gronnsaker', navn: 'Grønnsaker', emoji: '🥦', teller: 'gront' },
  { id: 'sopp', navn: 'Sopp', emoji: '🍄', teller: 'gront' },
  { id: 'belgvekster', navn: 'Belgvekster', emoji: '🫘', teller: 'gront' },
  { id: 'frukt', navn: 'Frukt og bær', emoji: '🍎', teller: 'gront' },
  { id: 'fullkorn', navn: 'Fullkorn', emoji: '🌾', teller: 'fullkorn' },
  { id: 'karbo', navn: 'Ris, pasta og brød', emoji: '🍚', teller: null },
  { id: 'poteter', navn: 'Poteter', emoji: '🥔', teller: null },
  { id: 'meieri', navn: 'Meieri og egg', emoji: '🧀', teller: null },
  { id: 'notter', navn: 'Nøtter og frø', emoji: '🥜', teller: null },
  { id: 'annet', navn: 'Saus, krydder og annet', emoji: '🫙', teller: null },
];

export const TELLER = [
  { id: 'gront', navn: '🥦 Grønt' },
  { id: 'fullkorn', navn: '🌾 Fullkorn' },
  { id: 'ingen', navn: 'Ingen av delene' },
];

// ---------- Hva slags middag ----------
// Utledes av ingrediensene (se rettKategori i kosthold.js). Brukes i filter og emoji.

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
