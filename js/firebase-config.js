// Firebase-konfigurasjonen for Middagsboka.
//
// Dette er IKKE hemmelig. Den forteller bare hvilket Firebase-prosjekt appen skal snakke med,
// omtrent som en adresse. Det som stopper uvedkommende, er sikkerhetsreglene i Firestore
// (se firestore.rules) og passordet til den felles kontoen.
//
// Verdiene limes inn fra Firebase-konsollen: Prosjektinnstillinger → Dine apper → Konfigurasjon.

export const firebaseConfig = {
  apiKey: 'LIM_INN',
  authDomain: 'LIM_INN',
  projectId: 'LIM_INN',
  storageBucket: 'LIM_INN',
  messagingSenderId: 'LIM_INN',
  appId: 'LIM_INN',
};
