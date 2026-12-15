// Firebase-konfigurasjonen for Middagsboka.
//
// Dette er IKKE hemmelig. Den forteller bare hvilket Firebase-prosjekt appen skal snakke med,
// omtrent som en adresse. Det som stopper uvedkommende, er sikkerhetsreglene i Firestore
// (se firestore.rules) og passordet til den felles kontoen.
//
// Verdiene limes inn fra Firebase-konsollen: Prosjektinnstillinger → Dine apper → Konfigurasjon.

export const firebaseConfig = {
  apiKey: 'AIzaSyAgHAuo_CYOpcwVbZmAIQQ3rsXmWx9NiHI',
  authDomain: 'middagsboka-b86e8.firebaseapp.com',
  projectId: 'middagsboka-b86e8',
  storageBucket: 'middagsboka-b86e8.firebasestorage.app',
  messagingSenderId: '646671031638',
  appId: '1:646671031638:web:6ad2166ca178a9ee8dcaf7',
};
