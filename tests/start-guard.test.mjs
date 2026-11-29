// The start guard (typescript/start-guard.ts) loads the page once more when
// the game's scripts fail to load, and never loops. Its own source runs here,
// types stripped, against stand-ins for the page.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

const source = stripTypeScriptTypes(readFileSync(new URL('../typescript/start-guard.ts', import.meta.url), 'utf8'));
const page = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');

// A page with the guard loaded: its storage (or a throwing one), its reloads and its notices.
function guarded({stored, storage = true, now = 1_000_000} = {}) {
  class HTMLScriptElement { constructor(src) { this.src = src; } getAttribute(name) { return name === 'src' ? this.src : null; } }
  const listeners = [], notices = [], store = new Map(stored === undefined ? [] : [['quiet-depths-start-retry', String(stored)]]);
  const sessionStorage = storage ? {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v)} : {getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }};
  const context = {
    HTMLScriptElement, sessionStorage, Date: {now: () => now}, Number, String, Set,
    location: {reloads: 0, reload() { this.reloads++; }},
    addEventListener: (type, fn, capture) => listeners.push({type, fn, capture}),
    document: {
      querySelector: q => q === '.start-failed' && notices.length ? notices[0] : null,
      createElement: () => ({attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }}),
      body: {prepend: n => notices.push(n)},
    },
  };
  vm.runInNewContext(source, context);
  assert.deepEqual(listeners.map(l => [l.type, l.capture]), [['error', true]], 'one capturing error listener, which sees script elements\' errors');
  return {fail: src => listeners[0].fn({target: new HTMLScriptElement(src)}), failOther: target => listeners[0].fn({target}), context, notices, store};
}

test('the game\'s script failing to load reloads the page once, remembering when', () => {
  for (const src of ['app.js', 'mission-picker.js']) {
    const g = guarded();
    g.fail(src);
    assert.equal(g.context.location.reloads, 1, src);
    assert.equal(g.store.get('quiet-depths-start-retry'), '1000000');
    assert.equal(g.notices.length, 0);
  }
});

test('a second failure within 30 s says so instead of reloading again, once', () => {
  const g = guarded({stored: 1_000_000 - 10_000});
  g.fail('app.js');
  g.fail('app.js');
  assert.equal(g.context.location.reloads, 0);
  assert.equal(g.notices.length, 1);
  assert.equal(g.notices[0].textContent, 'The game could not load. Reload the page to try again.');
  assert.deepEqual([g.notices[0].className, g.notices[0].attributes.role], ['start-failed', 'alert']);
});

test('a failure long after an earlier retry reloads again', () => {
  const g = guarded({stored: 1_000_000 - 40_000});
  g.fail('app.js');
  assert.equal(g.context.location.reloads, 1);
});

test('without session storage it never reloads, so it cannot loop', () => {
  const g = guarded({storage: false});
  g.fail('app.js');
  assert.equal(g.context.location.reloads, 0);
  assert.equal(g.notices.length, 1);
});

test('other scripts and other errors are left alone', () => {
  const g = guarded();
  g.fail('install.js');
  g.failOther({tagName: 'IMG'});
  g.failOther(null);
  assert.deepEqual([g.context.location.reloads, g.notices.length], [0, 0]);
});

test('the guard is the page\'s first script, before the scripts it watches', () => {
  assert.match(page, /<script src="start-guard\.js"><\/script><script src="mission-picker\.js"><\/script>/);
  const scripts = [...page.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]);
  assert.equal(scripts[0], 'start-guard.js');
  assert.ok(scripts.indexOf('app.js') > 0);
});
