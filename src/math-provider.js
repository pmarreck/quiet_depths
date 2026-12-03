export const nativeMathProvider = 'native-elm/1';

export function mathProviderId(value) {
  return value === nativeMathProvider ||
    (typeof value === 'string' && /^core-math-wasm\/sha256:[0-9a-f]{64}$/.test(value));
}

// Old patrol files were produced by the stock Elm worker.
export function savedMathProvider(save) {
  if (!Object.hasOwn(save, 'mathProvider')) return nativeMathProvider;
  return mathProviderId(save.mathProvider) ? save.mathProvider : null;
}

/**
 * Keep each patrol with the worker that created or restored it. Workers are
 * initialized once per provider, on demand, and verify their identity first.
 */
export function providerSimulation(defaultProvider, open) {
  const workers = new Map(), owners = new WeakMap();
  const worker = id => {
    if (!workers.has(id)) {
      const started = Promise.resolve().then(() => open(id)).then(sim => {
        if (!sim || sim.mathProvider !== id) throw new Error('Patrol math provider unavailable: ' + id);
        return sim;
      });
      workers.set(id, started);
      started.catch(() => workers.delete(id));
    }
    return workers.get(id);
  };
  const adopt = (sim, world) => {
    if (!world) return world;
    Object.defineProperty(world, 'mathProvider', {value: sim.mathProvider, enumerable: true});
    owners.set(world, sim);
    return world;
  };
  const owner = world => {
    const sim = owners.get(world);
    if (!sim) throw new Error('The Elm simulation was handed a patrol it did not create or restore');
    return sim;
  };
  return {
    async create(mission, seed, {mathProvider = defaultProvider, ...options} = {}) {
      if (!mathProviderId(mathProvider)) throw new Error('Invalid patrol math provider');
      const sim = await worker(mathProvider);
      return adopt(sim, await sim.create(mission, seed, options));
    },
    async restore(raw) {
      let save;
      try { save = JSON.parse(raw); } catch { return null; }
      if (!save || typeof save !== 'object' || Array.isArray(save)) return null;
      const id = savedMathProvider(save);
      if (!id) return null;
      // A save is a world snapshot. A retired digest describes its origin.
      // The current provider can continue a snapshot the Elm decoder accepts.
      const sim = id === defaultProvider ? await worker(id) : await worker(id).catch(() => worker(defaultProvider));
      const {mathProvider: _, ...legacyShape} = save;
      return adopt(sim, await sim.restore(JSON.stringify(legacyShape)));
    },
    step: (s, ...args) => owner(s).step(s, ...args),
    act: (s, ...args) => owner(s).act(s, ...args),
    async photoLibrary(photos) { return (await worker(defaultProvider)).photoLibrary(photos); },
    async photoInsertion(exposure) { return (await worker(defaultProvider)).photoInsertion(exposure); },
    async shortcutSettings(preferences) { return (await worker(defaultProvider)).shortcutSettings(preferences); },
    async shortcutAssignment(assignment) { return (await worker(defaultProvider)).shortcutAssignment(assignment); },
  };
}
