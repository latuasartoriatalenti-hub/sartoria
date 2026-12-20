// Firebase — configurazione pubblica del progetto.
// NB: questi valori NON sono segreti: identificano il progetto.
// La sicurezza è garantita dalle Firestore Rules (firestore.rules).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const firebaseConfig = {
    apiKey: 'AIzaSyAa-bWdTgynFideaxCHdS0Ke-zXpvZmh0A',
    authDomain: 'latuasartoria-98331.firebaseapp.com',
    projectId: 'latuasartoria-98331',
    storageBucket: 'latuasartoria-98331.firebasestorage.app',
    messagingSenderId: '229229575798',
    appId: '1:229229575798:web:7da76cb377ef3fe9456957'
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
