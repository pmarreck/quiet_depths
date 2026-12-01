// Mirrored geometry in elm/Sim/Carrier.elm: change both; tests/sim-watch.test.mjs holds them equal.
// Fictional patrol balance and silhouette proportions, in game units.
export const carrierSize = {halfLength: 108, halfBeam: 16, deckHeight: 17} as const;
export const carrierDeck = [
  [-12,-108],[13,-108],[22,-84],[22,74],[15,102],[-16,102],
  [-28,77],[-33,5],[-34,-42],[-25,-66],[-18,-67],
] as const;
