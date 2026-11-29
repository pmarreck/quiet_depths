// How long the page's timed presentation lasts, and how a test shortens it. A check proves
// the toast's timing with a display of a few milliseconds instead of waiting out the real
// 4.5 seconds: `?toast-ms=N` sets it, N a whole number of milliseconds from 1 to 60000.
// Anything else, or nothing, leaves the real time.
export const TOAST_MS = 4500;

export function toastMilliseconds(search: string): number {
  const asked = new URLSearchParams(search).get('toast-ms');
  if (asked === null || !/^[0-9]{1,5}$/.test(asked)) return TOAST_MS;
  const ms = Number(asked);
  return ms >= 1 && ms <= 60000 ? ms : TOAST_MS;
}

// `?test-clock` lets a check hold the patrol's clock still while it works controls that need no
// time to pass (window.quietDepthsTestClock), so nothing the game does on its own, such as
// dropping time compression on a new contact, can overtake a press. Play never sees it.
export function testClockAllowed(search: string): boolean {
  return new URLSearchParams(search).has('test-clock');
}
