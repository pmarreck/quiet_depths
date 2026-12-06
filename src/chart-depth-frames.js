// The patrol samples one point. Sonar evaluates the same surveyed shelf in rows.
export function surveyedShelfDepth(x, y) {
  return `230.0 30.0 ${x} 1100.0 fdiv sin fmul ${y} 900.0 fdiv cos fmul fadd ` +
    `155.0 ${x} 1900.0 fsub fdup fmul ${y} 700.0 fsub fdup fmul fadd fneg 470000.0 fdiv exp fmul fsub ` +
    `460.0 ${x} 3800.0 fadd fdup fmul ${y} 4000.0 fsub fdup fmul fadd fneg 1900000.0 fdiv exp fmul fsub`;
}

export function compileShelfPredicate(batch) {
  const within = batch.compileDirect(`
    i32 f64 stacktypes
    $1 -4500.0 f> 0 $1 5600.0 f< select 0 $0 fabs 4500.0 f< select .
  `, ['f64','f64'], ['i32']);
  return (x,y) => within(x,y) !== 0;
}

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
    ${mainland} 5600.0 fsub y f<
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
    const reach = `${literal(length)} 2.5 fmul ${literal(width)} fadd`;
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

export function createChartDepthFrame(registerFrame, lanes, {masked = false, ordered = false, withinShelf} = {}) {
  const frame = registerFrame({lanes, banks: ['f64']});
  const runBase = frame.compile(xy + (masked ? activeGuard + baseDepth + ' else then' : baseDepth));
  const charts = new WeakMap();
  const {rf64_0: x, rf64_1: y} = frame.registers;
  const insideShelf = withinShelf
    ? index => withinShelf(x[index],y[index])
    : index => Math.abs(x[index]) < 4500 && y[index] < 5600 && y[index] > -4500;
  function entirelyInsideShelf() {
    if (ordered) return insideShelf(0) && insideShelf(lanes - 1);
    for (let index = 0; index < lanes; index++) {
      if (!insideShelf(index)) return false;
    }
    return true;
  }
  return {
    registers: frame.registers, compile: frame.compile,
    sample(coast) {
      runBase();
      // On a monotone strip, an inner endpoint pair rules out offshore samples.
      if (coast === null || entirelyInsideShelf()) return;
      let stages = charts.get(coast);
      if (!stages) {
        stages = chartStages(coast, masked).map(source => frame.compile(xy + square + source));
        charts.set(coast, stages);
      }
      for (const run of stages) run();
    },
  };
}

// The host owns the lifetime of a chart handle. Worth sees the same coast
// descriptor for scalar soundings, mesh triangles and full sonar strips.
export function createChartDepthSamplers(registerFrame, withinShelf) {
  const charts = new WeakMap();
  let point, triangle;

  function describe(chart, encode, unwrap) {
    if (!charts.has(chart)) charts.set(chart, unwrap(encode(chart)));
    return charts.get(chart);
  }

  const sampleOffshoreDepth = (chart, encode, unwrap, x, y) => {
    point ??= createChartDepthFrame(registerFrame, 1, {ordered:true, withinShelf});
    const {rf64_0: east, rf64_1: north, rf64_2: depth} = point.registers;
    east[0] = x;
    north[0] = y;
    point.sample(describe(chart, encode, unwrap));
    return depth[0];
  };

  const sampleChartTriple = (chart, encode, unwrap, ax, ay, bx, by, cx, cy) => {
    triangle ??= createChartDepthFrame(registerFrame, 3, {withinShelf});
    const {rf64_0: east, rf64_1: north, rf64_2: depth} = triangle.registers;
    east[0] = ax;
    east[1] = bx;
    east[2] = cx;
    north[0] = ay;
    north[1] = by;
    north[2] = cy;
    triangle.sample(describe(chart, encode, unwrap));
    return depth;
  };

  return {sampleOffshoreDepth, sampleChartTriple};
}

// Chart tiles are rectangular, so opposite corners bound the shelf test.
export function createChartGridSampler(registerFrame, tileSize, spacing) {
  const stride = tileSize / spacing + 1;
  const frame = createChartDepthFrame(registerFrame, stride * stride, {ordered:true});
  const {rf64_0: east, rf64_1: north, rf64_2: depth} = frame.registers;
  const charts = new WeakMap();
  return (chart, encode, column, row, scale) => {
    if (!charts.has(chart)) charts.set(chart, encode(chart));
    for (let y = 0; y < stride; y++) {
      const latitude = -(row * tileSize + y * spacing) / scale;
      for (let x = 0; x < stride; x++) {
        const index = y * stride + x;
        east[index] = (column * tileSize + x * spacing) / scale;
        north[index] = latitude;
      }
    }
    frame.sample(charts.get(chart));
    return depth.slice();
  };
}
