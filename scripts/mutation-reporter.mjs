// Per-file summaries omit the synthetic successes and failures the runner
// adds when no test matched or a module crashed before registering tests.
export default async function* mutationReport(events) {
  const totals = {tests:0, passed:0, failed:0, cancelled:0};
  let final = null;
  for await (const {type,data} of events) {
    if (type !== 'test:summary') continue;
    if (data.file === undefined) {
      final = data.counts;
    } else {
      for (const name of Object.keys(totals)) totals[name] += data.counts[name];
    }
  }
  const invalid = !final || final.failed !== totals.failed || final.cancelled !== totals.cancelled;
  yield `mutation-check ${totals.tests} ${totals.passed} ${totals.failed} ${totals.cancelled} ${invalid ? 1 : 0}\n`;
}
