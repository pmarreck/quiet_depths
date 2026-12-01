// JSON storage is a host boundary. Keep these numeric bounds qualified against
// the canonical Elm check; saturation must fail before a write or download.
const minimumNormal = 2.2250738585072014e-308;

export function serializeSaved(value: unknown, space?: number): string {
  const text = JSON.stringify(value, (_key, input: unknown) => {
    const number = typeof input === 'number' ? input
      : input !== null && typeof input === 'object' && Object.prototype.toString.call(input) === '[object Number]'
        ? Number.prototype.valueOf.call(input) as number : null;
    if (number !== null && (!Number.isFinite(number) || number !== 0 &&
      !(Math.abs(number) > minimumNormal && Math.abs(number) < Number.MAX_VALUE)))
      throw new Error('Cannot save a saturated or nonfinite number.');
    return input;
  }, space);
  if (text === undefined) throw new Error('Cannot save a value without a JSON representation.');
  return text;
}
