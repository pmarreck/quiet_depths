// Loads the page once more if the game's own scripts fail to load. Chromium
// sometimes cancels the requests for the game's modules while the offline
// service worker serves them (about one load in three hundred under test,
// 2026-11-28), and a module whose imports fail never runs: the page shows no
// briefing and nothing is said. One more load starts. This is a classic
// script, placed first, so it runs before the deferred modules and its
// listener is there when a script reports the failure. A second failure
// within 30 s, or no session storage to remember the first, shows a message
// instead, so it can never reload in a loop.
{
  const key = 'quiet-depths-start-retry';
  const scripts = new Set(['mission-picker.js', 'app.js']);
  addEventListener('error', event => {
    const script = event.target;
    if (!(script instanceof HTMLScriptElement) || !scripts.has(script.getAttribute('src') ?? '')) return;
    let last: number | null;
    try { last = Number(sessionStorage.getItem(key)) || 0; } catch { last = null; }
    if (last !== null && Date.now() - last > 30000) {
      try {
        sessionStorage.setItem(key, String(Date.now()));
        location.reload();
        return;
      } catch { /* Without storage to remember this retry, say so instead. */ }
    }
    if (document.querySelector('.start-failed')) return;
    const notice = document.createElement('p');
    notice.className = 'start-failed';
    notice.setAttribute('role', 'alert');
    notice.textContent = 'The game could not load. Reload the page to try again.';
    document.body.prepend(notice);
  }, true);
}
