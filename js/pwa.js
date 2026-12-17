/* Application installable : service worker et bouton « Installer ».
   Le bouton n'apparaît que si le navigateur propose l'installation (Chrome, Edge, Android…).
   Sur iPhone / iPad : Partager → « Sur l'écran d'accueil ». */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => { /* hors site : sans conséquence */ });
  });
}

let deferred = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  if (standalone()) return;
  deferred = event;
  if (document.querySelector(".pwa-install")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pwa-install";
  btn.innerHTML = '<span aria-hidden="true">⤓</span> Installer l\'application';
  btn.title = "Installer Almageste sur cet appareil";
  btn.addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    btn.remove();
  });
  document.body.appendChild(btn);
});

window.addEventListener("appinstalled", () => {
  deferred = null;
  document.querySelector(".pwa-install")?.remove();
});
