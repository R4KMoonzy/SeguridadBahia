/**
 * Configuración de Firebase (Firestore + Auth).
 * Proyecto: seguridadbahia
 * Consola: https://console.firebase.google.com
 *
 * Si se deja en blanco, el sistema usará almacenamiento local persistente
 * (modo local) para que la plataforma siga siendo funcional.
 */
window.FB_CONFIG = {
  apiKey: "AIzaSyC0UL04Pn2XS6UNbemF5p438MUT5wjCcbY",
  authDomain: "seguridadbahia.firebaseapp.com",
  projectId: "seguridadbahia",
  storageBucket: "seguridadbahia.firebasestorage.app",
  messagingSenderId: "159356368606",
  appId: "1:159356368606:web:daa649f608c93de276f44f",
  measurementId: "G-HPMBT7BJF6"
};

window.firebaseConfigured = function () {
  return !!(window.FB_CONFIG && window.FB_CONFIG.apiKey && window.FB_CONFIG.projectId);
};
