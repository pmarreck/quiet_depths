function waveSum(waves, x, y, phase) {
  const float = value => Object.is(value, -0) ? '-0.0' : value.toExponential();
  return '0.0 ' + waves.map(([east, north, rate, amplitude]) => `
    ${float(amplitude)}
    ${x} ${float(east)} fmul ${y} ${float(north)} fmul fadd ${phase} ${float(rate)} fmul fadd
    sin fmul fadd
  `).join(' ');
}

export function compileSurfaceHeight(batch, waves) {
  return batch.compileDirect('$3 ' + waveSum(waves, '$0', '$1', '$2') + ' fmul f.',
    ['f64', 'f64', 'f64', 'f64'], ['f64']);
}

// Each buoy needs the center and four neighbors. Keep a fixed frame for
// any number of marks. No program compilation as marks enter or leave view.
export function createSurfaceSampler(registerFrame, waves) {
  const lanes = 5;
  const frame = registerFrame({lanes, banks: ['f64']});
  const sample = frame.compile('rf64_3 ' + waveSum(waves, 'rf64_0', 'rf64_1', 'rf64_2') +
    ' fmul wf64_4', {uniform: ['rf64_2', 'rf64_3']});
  const {rf64_0: east, rf64_1: north, rf64_2: phase, rf64_3: scale, rf64_4: heights} = frame.registers;
  return (clock, amplitude, points) => {
    phase[0] = clock;
    scale[0] = amplitude;
    const result = new Array(points.length);
    for (let start = 0; start < points.length; start += lanes) {
      const count = Math.min(lanes, points.length - start);
      for (let i = 0; i < count; i++) {
        east[i] = points[start + i].a;
        north[i] = points[start + i].b;
      }
      sample();
      for (let i = 0; i < count; i++) result[start + i] = heights[i];
    }
    return result;
  };
}

export function createWakeCutSampler(registerFrame, hullAxes, waves) {
  const frames = new Map();

  function build(lanes) {
    const frame = registerFrame({lanes, banks: ['f64']});
    // A lane tracks one centerline point. Each stage broadcasts the relevant
    // pose values and keeps the projected point resident for the next stage.
    const roll = frame.compile(`
      0.0 rf64_6 fmul rf64_1 rf64_5 fmul fadd wf64_2
      rf64_1 rf64_6 fmul 0.0 rf64_5 fmul fsub wf64_3
    `, {uniform: ['rf64_5', 'rf64_6']});
    const pitch = frame.compile(`
      rf64_0 rf64_6 fmul rf64_3 rf64_5 fmul fadd wf64_4
      rf64_7 rf64_0 rf64_5 fmul fsub rf64_3 rf64_6 fmul fadd wf64_3
    `, {uniform: ['rf64_5', 'rf64_6', 'rf64_7']});
    const heading = frame.compile(`
      rf64_7 rf64_2 rf64_0 fmul fadd rf64_4 rf64_5 fmul fadd
      rf64_6 rf64_2 rf64_5 fmul fsub rf64_4 rf64_0 fmul fadd
      wf64_4 wf64_2
    `, {uniform: ['rf64_0', 'rf64_5', 'rf64_6', 'rf64_7']});
    const clearance = frame.compile('rf64_3 fneg rf64_6 ' + waveSum(waves, 'rf64_2', 'rf64_4', 'rf64_5') +
      ' fmul fsub wf64_3', {uniform: ['rf64_5', 'rf64_6']});
    return {registers: frame.registers, roll, pitch, heading, clearance};
  }

  return ([x, y, depth], [heading, pitch, roll], [phase, scale], columns) => {
    const lanes = columns.length * 2;
    if (lanes === 0) return [];
    let frame = frames.get(lanes);
    if (!frame) {
      frame = build(lanes);
      frames.set(lanes, frame);
    }
    const {rf64_0: forward, rf64_1: down, rf64_2: east, rf64_3: clearance, rf64_4: north,
      rf64_5: input5, rf64_6: input6, rf64_7: input7} = frame.registers;
    for (let index = 0; index < columns.length; index++) {
      const [along, upper, lower] = columns[index];
      const lane = index * 2;
      forward[lane] = along;
      forward[lane + 1] = along;
      down[lane] = upper;
      down[lane + 1] = lower;
    }
    const [headingSin, headingCos, pitchSin, pitchCos, rollSin, rollCos] = hullAxes(heading, pitch, roll);
    input5[0] = rollSin;
    input6[0] = rollCos;
    frame.roll();
    input5[0] = pitchSin;
    input6[0] = pitchCos;
    input7[0] = depth;
    frame.pitch();
    input5[0] = headingSin;
    forward[0] = headingCos;
    input6[0] = y;
    input7[0] = x;
    frame.heading();
    input5[0] = phase;
    input6[0] = scale;
    frame.clearance();
    const sample = lane => [east[lane], north[lane], clearance[lane]];
    return Array.from({length: columns.length}, (_, index) => [sample(index * 2), sample(index * 2 + 1)]);
  };
}
