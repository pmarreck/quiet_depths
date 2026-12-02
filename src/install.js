// Keep the native installation prompt within the click gesture.
await globalThis.quietDepthsElmReady;
const touch = matchMedia('(hover: none) and (pointer: coarse)');
const ports = globalThis.Elm?.DeviceProfile?.init({
  node: document.getElementById('install-root'),
  flags: {
    touchFirst: touch.matches,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    agent: navigator.userAgent,
    platform: navigator.platform,
    touches: navigator.maxTouchPoints ?? 0,
  },
}).ports;

if (ports) {
  function keydown(event) {
    const target = event.target;
    ports.hardwareKey.send({trusted: event.isTrusted, key: event.key,
      target: target ? {tagName: target.tagName ?? '', editable: target.isContentEditable === true} : null});
  }
  window.addEventListener('keydown', keydown, true);
  touch.addEventListener('change', event => ports.touchFirstChanged.send(event.matches));
  ports.keyboardHints.subscribe(({visible, seen}) => {
    document.documentElement.classList.toggle('touch-only', !visible);
    if (seen) window.removeEventListener('keydown', keydown, true);
  });
}

let offer;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  offer = event;
});
window.addEventListener('appinstalled', () => {
  offer = undefined;
  ports?.installed.send(null);
});
document.addEventListener('click', async event => {
  if (event.target?.id !== 'install-game') return;
  if (offer) {
    const prompt = offer;
    offer = undefined;
    try {
      await prompt.prompt();
      await prompt.userChoice;
      return;
    } catch {
      // A saved installation offer can expire in the background.
    }
  }
  ports?.toggleInstallHelp.send(null);
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  const workers = navigator.serviceWorker;
  const updateLink = document.getElementById('update-game');
  let previous = workers.controller;
  workers.addEventListener('controllerchange', () => {
    if (previous && workers.controller !== previous) {
      updateLink.textContent = 'New build ready · Reopen game';
      updateLink.href = './';
    }
    previous = workers.controller;
  });
  workers.register('./service-worker.js', {updateViaCache: 'none'}).then(registration => {
    if (!ports) return;
    ports.checkForUpdate.subscribe(() => registration.update().catch(() => {}));
    function observe() {
      ports.updateObservation.send({visible: !document.hidden, online: navigator.onLine,
        active: !!registration.active, now: performance.now()});
    }
    observe();
    document.addEventListener('visibilitychange', observe);
    window.addEventListener('pageshow', observe);
    window.addEventListener('online', observe);
  }).catch(error => console.warn('Quiet Depths offline install unavailable', error));
}
