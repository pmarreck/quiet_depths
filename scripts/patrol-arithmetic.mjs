// Audit the Elm compiler's output because it inlines Basics operators and
// erases Int vs Float. Both compile to binary64 arithmetic. String append
// uses + only when the generated chain contains a string literal.
import {pathToFileURL} from 'node:url';

const {parse} = await import(pathToFileURL(process.env.QD_ACORN));

const arithmetic = Object.freeze({'+':'fadd','-':'fsub','*':'fmul','/':'fdiv','%':'fmod','**':'pow'});
const relations = Object.freeze({'<':'f<','<=':'f<=','>':'f>','>=':'f>=','===':'f=','!==':'f<>'});
const mathWords = Object.freeze({
  floor:['floor',1], ceil:['ceil',1], round:['fround',1], trunc:['ftrunc',1],
  sqrt:['sqrt',1], abs:['fabs',1], min:['fmin',2], max:['fmax',2],
});
const unaryCalls = new Map([
  ...['sin','cos','tan','asin','acos','atan','sqrt','floor','ceiling','round'].map(name =>
    [`$elm$core$Basics$${name}`, {ceiling:'ceil',round:'fround'}[name] ?? name]),
  ...['abs','exp','expm1','tanh','cbrt'].map(name =>
    [`$author$project$Sim$Math$${name}`, name === 'abs' ? 'fabs' : name]),
]);
const wrappedCalls = new Map([
  ['$author$project$Sim$Math$min',['A2','fmin']], ['$author$project$Sim$Math$max',['A2','fmax']],
  ['$author$project$Sim$Math$clamp',['A3','fmin fmax']], ['$author$project$Sim$Math$remainder',['A2','fmod']],
]);

function children(node) {
  return Object.values(node).flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => value && typeof value.type === 'string');
}

function append(node) {
  return node.type === 'BinaryExpression' && node.operator === '+';
}

function stringChain(node) {
  return node.type === 'Literal' && typeof node.value === 'string' ||
    append(node) && (stringChain(node.left) || stringChain(node.right));
}

function number(node) {
  return node.type === 'Literal' && typeof node.value === 'number' ||
    node.type === 'UnaryExpression' && node.operator === '-' && number(node.argument);
}

function nonNumericLiteral(node) {
  return node.type === 'Literal' && !number(node);
}

function visit(node, callback, inStringChain = false) {
  const concatenation = append(node) && (inStringChain || stringChain(node));
  if (callback(node, concatenation)) return;
  for (const child of children(node)) visit(child, callback, concatenation);
}

function declarations(source) {
  return parse(source, {ecmaVersion:2024, locations:true}).body;
}

function roots(source) {
  const result = [];
  for (const statement of declarations(source)) visit(statement, node => {
    const name = node.id?.name;
    if (name?.startsWith('$author$project$') || name?.startsWith('$elm$core$Basics$') || name?.startsWith('_Basics_')) {
      if (node.type === 'VariableDeclarator' && node.init) result.push([name,node.init]);
      if (node.type === 'FunctionDeclaration') result.push([name,node.body]);
      return true;
    }
    return false;
  });
  if (!result.some(([name]) => name.startsWith('$author$project$Sim$')))
    throw new Error('No compiled patrol declarations found for the arithmetic audit');
  return result;
}

function operation(node, concatenation) {
  if (node.type === 'BinaryExpression') {
    if (node.operator === '|' && node.right.type === 'Literal' && node.right.value === 0) return 'toInt32';
    if (!concatenation && Object.hasOwn(arithmetic,node.operator)) return arithmetic[node.operator];
    if (Object.hasOwn(relations,node.operator) && (number(node.left) || number(node.right))) return relations[node.operator];
  }
  if (node.type === 'UnaryExpression' && node.operator === '-' && !number(node)) return 'fneg';
}

function mathAlias(node) {
  if (node.type === 'MemberExpression' &&
      (node.object.name === 'Math' || node.object.object?.name === 'globalThis' && node.object.property?.name === 'Math')) {
    const field = node.computed ? node.property.value : node.property.name;
    if (Object.hasOwn(mathWords,field)) return [field,...mathWords[field]];
  }
}

function kernelCall(node) {
  if (node.type !== 'CallExpression') return;
  const name = node.callee.name;
  if (node.arguments.length === 1 && unaryCalls.has(name)) return [unaryCalls.get(name),node.arguments];
  if (name === 'A2' || name === 'A3') {
    const [callee,...args] = node.arguments;
    const entry = wrappedCalls.get(callee?.name);
    if (entry?.[0] === name) return [entry[1],args];
  }
}

function constant(node) {
  return node.type === 'Literal' ? node.value : -constant(node.argument);
}

function float(value) {
  if (!Number.isFinite(value)) return value === Infinity ? '1.0 0.0 fdiv' : '-1.0 0.0 fdiv';
  return Object.is(value,-0) ? '-0.0' : value.toExponential();
}

export function lowerPatrolArithmetic(source) {
  const programs = [], indices = new Map(), edits = [];
  const program = (code, inputs, relation) => {
    const key = `${inputs}|${relation}|${code}`;
    if (!indices.has(key)) {
      indices.set(key,programs.length);
      programs.push({inputs, relation, code:code+(relation?' .':' f.')});
    }
    return `patrolExpressions[${indices.get(key)}]`;
  };

  function rewrite(root) {
    visit(root, (node, concatenation) => {
      const alias = mathAlias(node);
      if (alias) {
        const [,word,arity] = alias;
        const args = Array.from({length:arity},(_,index) => `$${index}`);
        edits.push([node.start,node.end,program(`${args.join(' ')} ${word}`,arity,false)]);
        return true;
      }
      const call = kernelCall(node);
      const word = call?.[0] ?? operation(node,concatenation);
      if (!word) return false;
      if (word === 'toInt32') {
        const start = edits.length;
        rewrite(node.left);
        const value = applyEdits(source,node.left.start,node.left.end,edits.splice(start));
        edits.push([node.start,node.end,`patrolMath.toInt32((${value}))`]);
        return true;
      }
      const args = [];
      const emit = term => {
        if (number(term)) return float(constant(term));
        const kernel = kernelCall(term);
        if (kernel) return `${kernel[1].map(emit).join(' ')} ${kernel[0]}`;
        const inner = operation(term,append(term) && stringChain(term));
        if (inner && inner !== 'toInt32' && !(term.type === 'BinaryExpression' && Object.hasOwn(relations,term.operator))) {
          if (term.type === 'UnaryExpression') return `${emit(term.argument)} ${inner}`;
          return `${emit(term.left)} ${emit(term.right)} ${inner}`;
        }
        args.push(term);
        return `$${args.length-1}`;
      };
      const relation = node.type === 'BinaryExpression' && Object.hasOwn(relations,node.operator);
      const operands = call?.[1] ?? (node.type === 'UnaryExpression' ? [node.argument] : [node.left,node.right]);
      const code = `${operands.map(emit).join(' ')} ${word}`;
      const editStart = edits.length;
      for (const arg of args) rewrite(arg);
      const nested = edits.splice(editStart);
      const params = args.map(arg => {
        const value = applyEdits(source,arg.start,arg.end,nested.filter(([start,end]) => arg.start <= start && end <= arg.end));
        return arg.type === 'SequenceExpression' ? `(${value})` : value;
      });
      edits.push([node.start,node.end,`${program(code,args.length,relation)}(${params.join(', ')})`]);
      return true;
    });
  }

  for (const [,root] of roots(source)) rewrite(root);
  const linked = applyEdits(source,0,source.length,edits);
  auditPatrolArithmetic(linked);
  return {source:linked, programs};
}

// Generic Elm equality and ordering also serve strings, lists and tuples.
// Route only the numeric pair through Worth; the recursive structural logic
// and its integer order results keep the compiler's representations.
const numericKernelBranches = Object.freeze({
  _Utils_eqHelp:'patrolMath.equalNumbers(x, y) !== 0',
  _Utils_cmp:'patrolMath.compareNumbers(x, y)',
});

export function linkNumericKernels(source) {
  const edits = [];
  const found = new Set();
  for (const statement of declarations(source)) visit(statement,node => {
    const name = node.id?.name;
    if (node.type === 'FunctionDeclaration' && name === '_Basics_isInfinite') {
      if (node.params[0]?.name !== 'n') throw new Error(`Unexpected Elm ${name} parameter`);
      edits.push([node.body.start,node.body.end,'{ return patrolMath.isInfinite(n) !== 0; }']);
      found.add(name);
      return true;
    }
    if (node.type === 'VariableDeclarator' && name === '_Basics_isNaN') {
      edits.push([node.init.start,node.init.end,'n => patrolMath.isNaN(n) !== 0']);
      found.add(name);
      return true;
    }
    if (node.type !== 'FunctionDeclaration' || !Object.hasOwn(numericKernelBranches,name)) return false;
    if (node.params[0]?.name !== 'x' || node.params[1]?.name !== 'y') throw new Error(`Unexpected Elm ${name} parameters`);
    const point = node.body.start+1;
    edits.push([point,point,`\n  if (typeof x === 'number' && typeof y === 'number') return ${numericKernelBranches[name]};\n`]);
    found.add(name);
    return true;
  });
  if (found.size !== 4 || edits.length !== 4) throw new Error('Missing or duplicate Elm numeric kernel');
  return applyEdits(source,0,source.length,edits);
}

function applyEdits(source, start, end, edits) {
  const slices = [];
  for (const [from,to,value] of edits.sort(([a],[b]) => a-b)) {
    if (from < start || to > end) throw new Error('Overlapping compiled arithmetic edits');
    slices.push(source.slice(start,from),value);
    start = to;
  }
  return slices.join('')+source.slice(start,end);
}

export function auditPatrolArithmetic(source) {
  for (const [name,root] of roots(source)) {
    visit(root, (node, concatenation) => {
      const raw = operation(node,concatenation) ?? kernelCall(node)?.[0] ?? mathAlias(node)?.[0];
      if (raw) throw new Error(`Raw patrol arithmetic ${raw} at ${name}:${node.loc.start.line}`);
      // Elm emits _Utils_cmp/_Utils_eq for generic comparables. A direct
      // comparison without a known non-number cannot bypass those kernels.
      if (node.type === 'BinaryExpression' && Object.hasOwn(relations,node.operator) &&
          !(name === '_Basics_xor' && node.operator === '!==') &&
          !nonNumericLiteral(node.left) && !nonNumericLiteral(node.right))
        throw new Error(`Raw patrol arithmetic ${node.operator} at ${name}:${node.loc.start.line}`);
      return false;
    });
  }
}
