// Shapes of the values the page reads, written once as small runtime schemas from which the
// TypeScript types are inferred, so the type the page is checked against and the check a test
// runs on real values cannot disagree. A record shape names only the fields the page reads;
// a value may carry more. `validate` reports every mismatch by path, and which optional fields,
// enumerated words and nullable alternatives the value showed, so a test can require that each
// was seen at least once and no declaration passes only because nothing exercised it.

export interface Report {
  problems: string[];
  seen: Set<string>;
}
export interface Shape<T> {
  check(value: unknown, path: string, report: Report): void;
  // The coverage points under `path`: what `check` adds to `seen` when a value shows them.
  points(path: string): string[];
  readonly optional?: true;
  // Never set: carries the type the shape describes.
  readonly described?: T;
}
export type TypeOf<S> = S extends Shape<infer T> ? T : never;
type Fields = Record<string, Shape<unknown>>;
type RequiredKeys<F extends Fields> = {[K in keyof F]: F[K] extends {optional: true} ? never : K}[keyof F];
type OptionalKeys<F extends Fields> = {[K in keyof F]: F[K] extends {optional: true} ? K : never}[keyof F];
type Flatten<T> = {[K in keyof T]: T[K]};
export type RecordOf<F extends Fields> = Flatten<{[K in RequiredKeys<F>]: TypeOf<F[K]>} & {[K in OptionalKeys<F>]?: TypeOf<F[K]>}>;

const describe = (v: unknown) => v === null ? 'null' : Array.isArray(v) ? 'an array' : typeof v;
const primitive = <T>(name: string, test: (v: unknown) => boolean): Shape<T> => ({
  check(v, path, report) { if (!test(v)) report.problems.push(`${path}: expected ${name}, got ${describe(v)}`); },
  points: () => [],
});

export const num: Shape<number> = primitive('a number', v => typeof v === 'number');
export const str: Shape<string> = primitive('a string', v => typeof v === 'string');
export const bool: Shape<boolean> = primitive('a boolean', v => typeof v === 'boolean');

// One of the given words.
export function oneOf<const V extends readonly string[]>(...words: V): Shape<V[number]> {
  return {
    check(v, path, report) {
      if (typeof v === 'string' && words.includes(v)) report.seen.add(`${path}=${v}`);
      else report.problems.push(`${path}: expected one of ${words.join(', ')}, got ${typeof v === 'string' ? JSON.stringify(v) : describe(v)}`);
    },
    points: path => words.map(w => `${path}=${w}`),
  };
}

export function nullable<T>(shape: Shape<T>): Shape<T | null> {
  return {
    check(v, path, report) {
      if (v === null) { report.seen.add(path + ' null'); return; }
      report.seen.add(path + ' value');
      shape.check(v, path, report);
    },
    points: path => [path + ' null', path + ' value', ...shape.points(path)],
  };
}

// A field a value may lack; inside `record` it becomes an optional property.
export function optional<T>(shape: Shape<T>): Shape<T> & {optional: true} {
  return {...shape, optional: true};
}

export function list<T>(shape: Shape<T>): Shape<T[]> {
  return {
    check(v, path, report) {
      if (!Array.isArray(v)) { report.problems.push(`${path}: expected an array, got ${describe(v)}`); return; }
      for (const item of v) shape.check(item, path + '[]', report);
    },
    points: path => shape.points(path + '[]'),
  };
}

export function record<F extends Fields>(fields: F): Shape<RecordOf<F>> {
  return {
    check(v, path, report) {
      if (typeof v !== 'object' || v === null || Array.isArray(v)) { report.problems.push(`${path}: expected a record, got ${describe(v)}`); return; }
      for (const [key, shape] of Object.entries(fields)) {
        const at = path + '.' + key, present = Object.hasOwn(v, key);
        if (!present) { if (!shape.optional) report.problems.push(`${at}: missing`); continue; }
        if (shape.optional) report.seen.add(at + ' present');
        shape.check((v as Record<string, unknown>)[key], at, report);
      }
    },
    points: path => Object.entries(fields).flatMap(([key, shape]) => [...(shape.optional ? [`${path}.${key} present`] : []), ...shape.points(`${path}.${key}`)]),
  };
}

// Checks `value` against `shape`, adding to `report` (a fresh one when none is given).
export function validate<T>(shape: Shape<T>, value: unknown, report: Report = {problems: [], seen: new Set()}, path = '$'): Report {
  shape.check(value, path, report);
  return report;
}
