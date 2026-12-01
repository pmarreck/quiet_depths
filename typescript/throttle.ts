// Mirrored geometry in elm/Sim/PowerPlant.elm: the lever positions stay paired; tests/sim-boat.test.mjs holds them equal.
export const throttlePercent = (order: number) => Math.min(100, Math.max(-100, order * 100 / (order < 0 ? 4 : 17)));
export const throttleOrder = (percent: number) => percent * (percent < 0 ? 4 : 17) / 100;
