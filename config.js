// Configuration de la synchronisation (Firebase Realtime Database du projet tapis-poker).
// Mettre firebase: null pour revenir au serveur MQTT public de secours.
window.TAPIS_CONFIG = {
  firebase: {
    projectId: 'tapis-poker',
    databaseURL: 'https://tapis-poker-default-rtdb.europe-west1.firebasedatabase.app'
  }
};
