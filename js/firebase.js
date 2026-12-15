// Kobling til Firebase: innlogging (Authentication) og database (Firestore).
// Firebase hentes rett fra Googles CDN, så vi trenger ikke noe byggesteg.
// Alle andre filer henter Firebase-funksjoner herfra, så versjonen bare står ett sted.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js?v=1.3';

// De Firestore-funksjonene resten av appen bruker.
export {
  doc, collection, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot,
  serverTimestamp, writeBatch, deleteField, query, where, orderBy,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

export const erKonfigurert = !Object.values(firebaseConfig).includes('LIM_INN');

let auth = null;
export let db = null;

if (erKonfigurert) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  // Offline-cache: data lagres også på telefonen, så appen fungerer med dårlig dekning,
  // og endringer sendes når nettet er tilbake.
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
}

export function naarInnloggingEndres(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function loggInn(epost, passord) {
  await signInWithEmailAndPassword(auth, epost.trim(), passord);
}

export async function loggUt() {
  await signOut(auth);
}

export function innloggetBruker() {
  return auth ? auth.currentUser : null;
}

// Oversetter Firebase sine feilkoder til vanlig norsk.
export function feilmelding(feil) {
  const kode = feil && feil.code;
  const meldinger = {
    'auth/invalid-credential': 'Feil e-post eller passord.',
    'auth/invalid-email': 'E-postadressen ser ikke riktig ut.',
    'auth/missing-password': 'Skriv inn passordet.',
    'auth/user-disabled': 'Kontoen er slått av.',
    'auth/too-many-requests': 'For mange forsøk. Vent litt og prøv igjen.',
    'auth/network-request-failed': 'Får ikke kontakt. Sjekk nettforbindelsen.',
    'permission-denied': 'Ingen tilgang til databasen. Sjekk sikkerhetsreglene.',
    unavailable: 'Får ikke kontakt med databasen akkurat nå.',
  };
  return meldinger[kode] || `Noe gikk galt (${kode || feil}).`;
}
