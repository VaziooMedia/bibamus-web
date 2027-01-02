// Ce fichier tourne en dehors de l'app React, dans un contexte séparé (service worker) —
// il gère les notifications reçues quand l'app est fermée ou en arrière-plan. Il doit rester
// à la racine du site (public/) pour pouvoir intercepter les requêtes de toute l'app.

// Sept Push ont leur propre destination, reconnus à leur titre (décidé par Mehdi le 2026-12-23) :
//  - « BibaCal » (un rappel d'événement, ou une alerte d'événement privé) : l'app ouvre la fiche de l'événement quand c'est une alerte d'événement privé (invitation, modification, annulation, masqué, rétabli),
//    sinon le centre de notifications, où se trouve la ligne du rappel avec ses gestes (décidé par Mehdi le 2026-12-27 : le toucher doit mener à l'événement) ;
//  - « BibaFlash » (une nouvelle anecdote) ouvre l'écran BibaFlash ;
//  - « BibaPlay » (une contribution validée, des Fizz gagnés, 2026-12-31) ouvre le portefeuille ;
//  - « BibaCare » (le rappel du soir, 2026-12-30) ouvre la page de la pause à remplir (alcool ou cigarette ; l'app choisit) ;
//  - « À toi de jouer » et « Partie terminée » (2027-01-02) : l'app ouvre la partie en ligne concernée (Dart Fever, The Pool Game, The Pinball Game ou les dames), sinon BibaPlay ;
//  - « BibaMeet » (2027-01-02) : l'app ouvre « Mes propositions » sur la proposition de l'alerte (retrouvée dans le centre de notifications), sinon le centre de notifications ;
//  - « Verre à <lieu> » (2027-01-02, demande de Mehdi « 2 - Oui » à 18 h 12) : le message de la conversation d'une rencontre (le titre du Push de BibaPing est celui de la conversation) ; l'app ouvre cette
//    conversation dans BibaPing (retrouvée par son titre et par le texte du message), sinon la liste de BibaPing. Reconnu au début du titre (PUSH_TITLE_PREFIXES), le lieu changeant à chaque rencontre ;
// Sur un iPhone, ramener l'app au premier plan ne la fait pas toujours naviguer (le toucher la rouvrait sur son dernier écran) : au toucher, ce gestionnaire NOTE donc la destination dans le téléphone
// (IndexedDB « bibamus-push », magasin « pending », clé « destination » : { kind, body, at } ; mêmes noms que src/data/pushDestination.js) ; l'app la lit dès qu'elle revient au premier plan et décide de l'écran
// (c'est elle qui retrouve l'événement à partir du texte du Push). Le message et l'adresse ci-dessous restent en secours, quand la note ne peut pas être écrite.
// Ce gestionnaire est déclaré AVANT l'initialisation de Firebase, exprès : celui de Firebase (déclaré à l'initialisation) arrête sinon la suite
// des gestionnaires. Les autres notifications ne sont pas touchées : on sort sans rien faire et elles gardent leur comportement habituel
// (ouvrir l'app sur l'accueil).
const PUSH_DESTINATIONS = {
  BibaCal: { kind: "bibacal", message: "open-notifications-feed", start: "/?ouvrir=notifications" },
  BibaFlash: { kind: "bibaflash", message: "open-bibaflash", start: "/?ouvrir=flash" },
  BibaCare: { kind: "bibacare", message: "open-bibacare", start: "/?ouvrir=care" },
  BibaPlay: { kind: "bibaplay", message: "open-wallet", start: "/?ouvrir=fizz" },
  BibaMeet: { kind: "bibameet", message: "open-notifications-feed", start: "/?ouvrir=notifications" },
  "À toi de jouer": { kind: "turn", message: "open-games", start: "/?ouvrir=jeux" },
  "Partie terminée": { kind: "turn", message: "open-games", start: "/?ouvrir=jeux" },
};
const PUSH_TITLE_PREFIXES = [{ prefix: "Verre à ", kind: "bibameetchat", message: "open-bibaping", start: "/?ouvrir=ping" }];
function destinationFor(title) {
  const text = String(title || "");
  return PUSH_DESTINATIONS[text] || PUSH_TITLE_PREFIXES.find((p) => text.startsWith(p.prefix)) || null;
}
function rememberPushDestination(record) {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open("bibamus-push", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("pending");
      open.onerror = () => resolve();
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction("pending", "readwrite");
          tx.objectStore("pending").put(record, "destination");
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = tx.onabort = () => { db.close(); resolve(); };
        } catch (e) {
          db.close();
          resolve();
        }
      };
    } catch (e) {
      resolve();
    }
  });
}
self.addEventListener("notificationclick", (event) => {
  const destination = destinationFor(event.notification.title);
  if (!destination) return;
  event.stopImmediatePropagation();
  event.notification.close();
  const record = { kind: destination.kind, body: event.notification.body || "", title: event.notification.title || "", at: Date.now() };
  event.waitUntil(
    rememberPushDestination(record)
      .then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true }))
      .then((clientsArr) => {
        if (clientsArr.length > 0) {
          // L'app est déjà ouverte : on la ramène au premier plan et on la prévient (elle lit alors la note).
          clientsArr[0].postMessage({ type: destination.message });
          return clientsArr[0].focus().catch(() => {});
        }
        // L'app est fermée : on l'ouvre (l'adresse est nettoyée par l'app au démarrage ; la note décide ensuite de l'écran).
        return self.clients.openWindow(destination.start);
      })
  );
});

importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");

// Même configuration que src/firebaseClient.js — dupliquée ici car un service worker ne peut
// pas importer depuis le bundle de l'app.
firebase.initializeApp({
  apiKey: "AIzaSyDuszqCissxj-dgrQReBPfdBQm_zjKfM5s",
  authDomain: "bibamus-app.firebaseapp.com",
  projectId: "bibamus-app",
  storageBucket: "bibamus-app.firebasestorage.app",
  messagingSenderId: "581878300200",
  appId: "1:581878300200:web:b2c8f4a98994a85097ff1d",
});

const messaging = firebase.messaging();

// PAS de gestionnaire onBackgroundMessage ici volontairement : notre fonction serveur envoie un
// message avec un champ "notification" (title/body), que Firebase affiche déjà tout seul
// automatiquement quand l'app est en arrière-plan. Ajouter un onBackgroundMessage qui appelle
// SA PROPRE showNotification() pour ce même message causait un AFFICHAGE EN DOUBLE (celui
// automatique de Firebase + le nôtre) — c'était la cause des notifications reçues deux fois.

// Au clic sur la notification, ouvre ou ramène l'app au premier plan.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsArr) => {
      if (clientsArr.length > 0) {
        return clientsArr[0].focus();
      }
      return self.clients.openWindow("/");
    })
  );
});
