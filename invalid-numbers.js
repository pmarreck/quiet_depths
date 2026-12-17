// Send the Elm simulation's invalid-number outbox to the browser or test host.

/** @typedef {{where: string, value: number}} InvalidNumber */
/** @typedef {(problem: InvalidNumber) => void} InvalidNumberReporter */

/** @type {InvalidNumberReporter} */
export const throwOnInvalidNumber = ({where, value}) => {
  throw new Error(`Invalid number in ${where}: ${value}`);
};

/** @type {InvalidNumberReporter} */
export const warnOnInvalidNumber = ({where, value}) => {
  console.warn(new Error(`Quiet Depths ignored an invalid number in ${where}: ${value}`));
};

let reporter = throwOnInvalidNumber;

/** @param {InvalidNumberReporter} next */
export function setInvalidNumberReporter(next) {
  const previous = reporter;
  reporter = next;
  return previous;
}

/** @param {string} where @param {number} value */
export function reportInvalidNumber(where, value) {
  reporter({where, value});
}

/**
 * @template T
 * @param {() => T} work
 * @returns {{result: T, reports: InvalidNumber[]}}
 */
export function collectInvalidNumbers(work) {
  /** @type {InvalidNumber[]} */
  const reports = [];
  const previous = setInvalidNumberReporter(problem => { reports.push(problem); });
  try {
    return {result: work(), reports};
  } finally {
    setInvalidNumberReporter(previous);
  }
}
