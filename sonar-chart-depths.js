import {createChartDepthFrame} from './chart-depth-frames.js';

export function createSonarDepthSampler(registerFrame) {
  const bandSamplers = new WeakMap();
  const charts = new WeakMap();

  function prepare(bands) {
    const width = bands.length;
    const ordered = bands.every((band, index) => index === 0 || bands[index - 1].center <= band.center);
    const primary = createChartDepthFrame(registerFrame, width, {ordered});
    const offset = createChartDepthFrame(registerFrame, width, {masked:true, ordered});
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
