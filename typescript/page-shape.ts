// Shapes of the values the page reads, written once as small runtime schemas from which the
// TypeScript types are inferred, so the type the page is checked against and the check a test
// runs on real values cannot disagree. A record shape names only the fields the page reads;
// a value may carry more. `validate` reports every mismatch by path, and which optional fields,
// enumerated words and nullable alternatives the value showed, so a test can require that each
// was seen at least once and no declaration passes only because nothing exercised it.

import {inspectPageContract, openPageContract, pageContractCoverage} from './page-schema-link.js';

export interface Report {
  problems: string[];
  seen: Set<string>;
}
export interface Shape<T> {
  readonly descriptor: Descriptor;
  check(value: unknown, path: string, report: Report): void;
  problems(value: unknown, path: string): string[];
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

type Descriptor =
  | {kind: 'number' | 'text' | 'flag'}
  | {kind: 'words'; words: readonly string[]}
  | {kind: 'nullable' | 'optional' | 'list'; shape: Descriptor}
  | {kind: 'record'; fields: [string, Descriptor][]};

type ContractName = 'custom' | 'patrol' | 'readings';

function shape<T>(descriptor: Descriptor, name: ContractName = 'custom'): Shape<T> {
  let compiled: unknown;
  const handle = () => compiled ??= openPageContract(name, descriptor);
  return {
    descriptor,
    check(value, path, report) {
      const found = inspectPageContract(handle(), path, value, true);
      for (const problem of found.problems) report.problems.push(problem);
      for (const point of found.seen) report.seen.add(point);
    },
    problems: (value, path) => inspectPageContract(handle(), path, value, false).problems,
    points: path => pageContractCoverage(handle(), path),
  };
}

// Bind an existing typed declaration to the worker's compiled Elm contract.
export function namedContract<T>(name: Exclude<ContractName, 'custom'>, declaration: Shape<T>): Shape<T> {
  return shape(declaration.descriptor, name);
}

export const num: Shape<number> = shape({kind: 'number'});
export const str: Shape<string> = shape({kind: 'text'});
export const bool: Shape<boolean> = shape({kind: 'flag'});

export function oneOf<const V extends readonly string[]>(...words: V): Shape<V[number]> {
  return shape({kind: 'words', words});
}

export function nullable<T>(member: Shape<T>): Shape<T | null> {
  return shape({kind: 'nullable', shape: member.descriptor});
}

export function optional<T>(member: Shape<T>): Shape<T> & {optional: true} {
  return {...shape<T>({kind: 'optional', shape: member.descriptor}), optional: true};
}

export function list<T>(member: Shape<T>): Shape<T[]> {
  return shape({kind: 'list', shape: member.descriptor});
}

export function record<F extends Fields>(fields: F): Shape<RecordOf<F>> {
  const descriptors: [string, Descriptor][] = Object.entries(fields).map(([key, member]) => [key, member.descriptor]);
  return shape({kind: 'record', fields: descriptors});
}

// Checks a value against a schema, appending to the same coverage report.
export function validate<T>(schema: Shape<T>, value: unknown, report: Report = {problems: [], seen: new Set()}, path = '$'): Report {
  schema.check(value, path, report);
  return report;
}
