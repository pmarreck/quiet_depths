// Also runs in the page through CDP. Observe completed simulation calls so
// an older step landing after a rate change is credited to its original rate.
export function observePatrol(recordPlay, recording) {
  const progress = {normal: 0, accelerated: 0, slowdowns: 0};
  let previousRate = 1;
  recordPlay({
    setReporting(enabled) { recording?.setReporting(enabled); },
    async callAsync(name, world, args, job) {
      const before = world?.time;
      const result = await (recording ? recording.callAsync(name, world, args, job) : job());
      if (name === 'step' && world.time > before) {
        const rate = args[1].timeRate;
        if (rate === 1) progress.normal += world.time - before;
        if (rate === 20) progress.accelerated += world.time - before;
        if (previousRate === 20 && rate === 1) progress.slowdowns++;
        previousRate = rate;
      }
      return result;
    },
  });
  return progress;
}

// A contact from the last normal step can cancel a click before even one
// accelerated step starts. Land that step and its notices, issue one real
// order and confirm both the port and the button before allowing a new step.
export async function acceleratePatrol(page) {
  const button = `document.querySelector('.time-controls [data-time="20"]')`;
  const held = await page.evaluate('window.quietDepthsTestClock.hold()');
  try {
    await page.until(`!${button}.disabled`);
    await page.evaluate(`${button}.click()`);
    await page.until(`window.quietDepthsTestClock.rate === 20 && ${button}.classList.contains("active")`);
  } finally {
    const released = await page.evaluate('window.quietDepthsTestClock.release()');
    if (held !== released) throw Error('The patrol advanced during the speed order');
  }
}

// A new contact can legitimately end time compression. Resume it once per
// observed transition. A missed click or a frozen worker must fail the check.
export function nextMilestone({normal, accelerated, slowdowns, result, clock}, goals, resumed) {
  const time = /^(\d{2,}):([0-5]\d)$/.exec(clock);
  const shown = time ? Number(time[1]) * 60 + Number(time[2]) : 0;
  if (result && !(normal >= goals.normal && accelerated > 0)) throw Error('Patrol ended before both rates ran');
  if (result) return 'done';
  if (normal < goals.normal || shown < Math.ceil(goals.normal)) return 'wait';
  if (accelerated >= goals.accelerated) return shown >= Math.ceil(goals.normal + goals.accelerated) ? 'done' : 'wait';
  if (slowdowns > resumed) return 'accelerate';
  return 'wait';
}
