export function createHullWaveSums(registerFrame, sinCos, {waves, pitchArm, hullRadius, lagSeconds}) {
  const frame = registerFrame({lanes: waves.length, banks: ['f64']});
  const {rf64_0: east, rf64_1: north, rf64_2: phase,
    rf64_4: amplitude, rf64_5: input5, rf64_6: input6, rf64_7: input7} = frame.registers;
  const coefficients = [0, 1, 2, 3].map(column => Float64Array.from(waves, wave => wave[column]));
  const arm = pitchArm.toExponential(), radius = hullRadius.toExponential();

  // The pose broadcasts x, y, phase and speed across the authored waves.
  // The first program replaces the frequency with local phase and writes lag.
  const position = frame.compile(`
    ${lagSeconds.toExponential()} rf64_2 fmul rf64_7 fmul
    rf64_4 rf64_0 fmul rf64_5 rf64_1 fmul fadd rf64_6 rf64_2 fmul fadd
    wf64_2 wf64_3
  `, {uniform: ['rf64_4', 'rf64_5', 'rf64_6', 'rf64_7']});

  // Broadcast the heading and wave scale. Park the two lever angles on the
  // stack while forming height and slope, then write the three responses.
  const response = frame.compile(`
    rf64_0 rf64_5 fmul rf64_1 rf64_6 fmul fadd ${arm} fmul
    rf64_0 rf64_6 fmul rf64_1 rf64_5 fmul fsub ${radius} fmul
    rf64_4 rf64_7 fmul 1.0 rf64_3 fdup fmul fadd fdiv wf64_4
    rf64_2 sincos wf64_0 wf64_1
    rf64_4 rf64_0 rf64_3 rf64_1 fmul fsub fmul wf64_2
    rf64_4 rf64_1 rf64_3 rf64_0 fmul fadd fmul wf64_3
    sin rf64_3 fmul ${radius} fdiv wf64_4
    sincos rf64_3 fmul ${arm} fdiv wf64_1
    1.0 fadd rf64_2 fmul 2.0 fdiv wf64_0
  `, {uniform: ['rf64_5', 'rf64_6', 'rf64_7']});

  return (x, y, angle, seaPhase, speed, scale) => {
    const [headingEast, headingNorth] = sinCos(angle);
    east.set(coefficients[0]);
    north.set(coefficients[1]);
    phase.set(coefficients[2]);
    amplitude[0] = x;
    input5[0] = y;
    input6[0] = seaPhase;
    input7[0] = speed;
    position();

    amplitude.set(coefficients[3]);
    input5[0] = headingEast;
    input6[0] = headingNorth;
    input7[0] = scale;
    response();

    // Preserve the scalar fold's addition order across SIMD pairs and tail.
    let heave = 0, pitchSlope = 0, rollSlope = 0;
    for (let index = 0; index < waves.length; index++) {
      heave += east[index];
      pitchSlope += north[index];
      rollSlope += amplitude[index];
    }
    return [heave, pitchSlope, rollSlope];
  };
}
