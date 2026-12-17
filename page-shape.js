import {inspectPageContract, openPageContract, pageContractCoverage} from './render-math-elm.js';

function shape(descriptor, name = 'custom') {
  let compiled;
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

export const namedContract = name => shape(null, name);
export const num = shape({kind: 'number'});
export const str = shape({kind: 'text'});
export const bool = shape({kind: 'flag'});
export const oneOf = (...words) => shape({kind: 'words', words});
export const nullable = member => shape({kind: 'nullable', shape: member.descriptor});
export const optional = member => shape({kind: 'optional', shape: member.descriptor});
export const list = member => shape({kind: 'list', shape: member.descriptor});

export function record(fields) {
  const descriptors = Object.entries(fields).map(([key, member]) => [key, member.descriptor]);
  return shape({kind: 'record', fields: descriptors});
}

// Append to an existing coverage report so a set of real replies can show
// every optional field and alternative in a contract.
export function validate(schema, value, report = {problems: [], seen: new Set()}, path = '$') {
  schema.check(value, path, report);
  return report;
}
