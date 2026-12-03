import {surveyedShelfDepth} from './core-math-runtime.js';

// Columns 0–4 hold east, north, depth, the offshore blend and island scratch.
// Column 5 holds the band's across-track position in the primary frame.
// Column 6 marks offshore lanes and column 7 masks unused offset samples.
const xy = ': x rf64_0 ; : y rf64_1 ; ';
const square = ': square fdup fmul ; ';
const activeGuard = 'rf64_7 0.0 f<> if ';
const outsideGuard = 'rf64_6 0.0 f<> if ';
const baseDepth = surveyedShelfDepth('x', 'y') + ' wf64_2';

function literal(value) {
  if (Object.is(value, -0)) return '-0.0';
  const text = String(value);
  return /[.e]/i.test(text) ? text : text + '.0';
}

function chartStages(coast, masked) {
  const phase = literal(coast.phase), second = literal(coast.second), mainland = literal(coast.mainland);
  const blend = `
    1.0 0.0 x fabs 4500.0 fsub 2800.0 fdiv fmax
    y 5600.0 fsub 2600.0 fdiv fmax y fneg 4500.0 fsub 2600.0 fdiv fmax fmin wf64_3
    rf64_2
    243.0 33.0 x 3700.0 fdiv y 5900.0 fdiv ${phase} fadd sin fadd sin fmul fadd
    24.0 y 3100.0 fdiv x 7600.0 fdiv fadd ${second} fadd cos fmul fadd rf64_2 fsub
    rf64_3 fmul fadd wf64_2
    1.0 wf64_6
  `;
  const shelf = 'x fabs 4500.0 f< y 5600.0 f< band y -4500.0 f> band' +
    (masked ? ' rf64_7 0.0 f= bor' : '') + ' if 0.0 wf64_6 else ' + blend + ' then';
  const shore = `
    ${literal(coast.mainland - 5600)} y f<
    rf64_6 0.0 f<> band if
      ${mainland}
      2500.0 x 5200.0 fdiv ${phase} fadd sin fmul fadd
      1300.0 x 1900.0 fdiv ${second} fadd sin fmul fadd
      440.0 x 670.0 fdiv ${phase} fadd sin fmul fadd
      y fsub 0.12 fmul rf64_2 fswap fmin wf64_2
    else then
  `;
  const islands = [];
  for (const {length, width, x, y, cos: cosine, sin: sine, height, phase: angle} of coast.islands) {
    const reach = literal(length * 2.5 + width);
    const island = `
      : dx x ${literal(x)} fsub ; : dy y ${literal(y)} fsub ;
      dx fabs ${reach} f<= dy fabs ${reach} f<= band rf64_6 0.0 f<> band if
        dx ${literal(cosine)} fmul dy ${literal(sine)} fmul fadd ${literal(length)} fdiv wf64_4
        dy ${literal(cosine)} fmul dx ${literal(sine)} fmul fsub ${literal(width)} fdiv
        0.24 2.9 rf64_4 fmul ${literal(angle)} fadd sin fmul fadd
        0.08 5.0 rf64_4 fmul ${literal(angle)} fadd sin fmul fadd square
        rf64_4 square fswap fadd -1.3 fswap fmul exp wf64_4
        rf64_2 rf64_3 ${literal(height)} fmul rf64_4 fmul fsub wf64_2
      else then
    `;
    islands.push(island);
  }
  return [shelf, shore, ...islands, outsideGuard + '-360.0 rf64_2 fmax wf64_2 else then'];
}

function depthFrame(registerFrame, lanes, masked, ordered) {
  const frame = registerFrame({lanes, banks: ['f64']});
  const runBase = frame.compile(xy + (masked ? activeGuard + baseDepth + ' else then' : baseDepth));
  const charts = new WeakMap();
  const {rf64_0: x, rf64_1: y} = frame.registers;
  const insideShelf = index => Math.abs(x[index]) < 4500 && y[index] < 5600 && y[index] > -4500;
  return {
    registers: frame.registers, compile: frame.compile,
    sample(coast) {
      runBase();
      // Across-band coordinates are monotone. An inner endpoint pair rules
      // out offshore samples; uncharted water only uses the surveyed shelf.
      if (coast === null || (ordered && insideShelf(0) && insideShelf(lanes - 1))) return;
      let stages = charts.get(coast);
      if (!stages) {
        stages = chartStages(coast, masked).map(source => frame.compile(xy + square + source));
        charts.set(coast, stages);
      }
      for (const run of stages) run();
    },
  };
}

export function createSonarDepthSampler(registerFrame) {
  const bandSamplers = new WeakMap();
  const charts = new WeakMap();

  function prepare(bands) {
    const width = bands.length;
    const ordered = bands.every((band, index) => index === 0 || bands[index - 1].center <= band.center);
    const primary = depthFrame(registerFrame, width, false, ordered);
    const offset = depthFrame(registerFrame, width, true, ordered);
    const {rf64_0: x, rf64_1: y, rf64_2: depth, rf64_3: startY,
      rf64_4: headingSin, rf64_5: across, rf64_6: headingCos} = primary.registers;
    // Projection reserves the first depth register as its uniform x. Chart
    // stages can reuse it after the coordinates have been written.
    const project = primary.compile(`
      rf64_2 rf64_4 0.0 fmul fadd rf64_6 rf64_5 fmul fadd wf64_0
      rf64_3 rf64_6 0.0 fmul fadd rf64_4 rf64_5 fmul fsub wf64_1
    `, {uniform: ['rf64_2', 'rf64_3', 'rf64_4', 'rf64_6']});
    const {rf64_0: offsetX, rf64_1: offsetY, rf64_2: slopeDepth, rf64_7: active} = offset.registers;
    for (let index = 0; index < width; index++) across[index] = bands[index].center;
    const result = [x, y, depth, slopeDepth];
    return (chart, startX, startNorth, sin, cos, poseDepth, rangeSquared) => {
      depth[0] = startX;
      startY[0] = startNorth;
      headingSin[0] = sin;
      headingCos[0] = cos;
      project();
      primary.sample(chart);
      const xShift = 5 * cos, yShift = 5 * sin;
      let visible = 0;
      for (let index = 0; index < width; index++) {
        const drop = depth[index] - poseDepth;
        const column = across[index];
        active[index] = drop < 0 || rangeSquared < column * column + drop * drop ? 0 : 1;
        visible += active[index];
        offsetX[index] = x[index] + xShift;
        offsetY[index] = y[index] - yShift;
      }
      if (visible) offset.sample(chart);
      return result;
    };
  }

  return (bands, chart, encodeChart, x, y, sine, cosine, depth, rangeSquared) => {
    let sample = bandSamplers.get(bands);
    if (!sample) {
      sample = prepare(bands);
      bandSamplers.set(bands, sample);
    }
    if (!charts.has(chart)) charts.set(chart, encodeChart(chart));
    return sample(charts.get(chart), x, y, sine, cosine, depth, rangeSquared);
  };
}
