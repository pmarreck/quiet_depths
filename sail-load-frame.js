// Wind in km/h, boat speed in m/s and compass heading in degrees.
export function compileSailLoad(batch, uncertified) {
  // Direct Worth supports the wrap, atan2 and power together. The register
  // backend keeps the resulting forces resident for the rest of the model.
  const apparentWind = batch.compileDirect(`
    90.0 $2 fsub 540.0 fadd 360.0 fmod 180.0 fsub pi fmul 180.0 fdiv sincos
    $0 3.6 fdiv fmul fdup f. fabs fswap
    $0 3.6 fdiv fmul $1 fadd fdup f.
    atan2 fdup f. 2.0 fdiv sin 4.0 pow f.
  `, ['f64','f64','f64'], ['f64','f64','f64','f64']);
  const frame = batch.registerFrame({lanes:1, banks:['f64']});
  const {rf64_0: windOrDrive, rf64_1: heel, rf64_2: angleOrSheet,
    rf64_3: sideAir, rf64_4: foreAir, rf64_7: dragShape} = frame.registers;
  const load = frame.compile(`

    54.0 rf64_0 32.0 fsub 0.62 fmul fsub 54.0 fmin 14.0 fmax wf64_0
    0.6125 rf64_4 fdup fmul rf64_3 fdup fmul fadd fmul rf64_0 fmul wf64_4
    rf64_2 0.34 fsub 0.35 fdiv 1.0 fmin 0.0 fmax wf64_1
    rf64_2 sincos wf64_5 wf64_6
    rf64_4 0.06 rf64_1 0.17 0.38 rf64_7 fmul fadd fmul fadd fmul wf64_0
    rf64_4 rf64_1 fmul 0.86 fmul rf64_5 fmul wf64_7

    rf64_3 0.0 f< -1.0 rf64_3 0.0 f> 1.0 rf64_3 fselect fselect wf64_3
    rf64_7 0.0 rf64_6 fmax fmul rf64_0 rf64_5 fmul fadd rf64_3 fmul 4.6 fmul
    9.81 1800.0 1.35 fmul 6100.0 0.68 fmul fadd fmul fdiv
    0.88 fmin -0.88 fmax asin wf64_1
    rf64_7 rf64_5 fmul rf64_0 rf64_6 fmul fsub wf64_0
    rf64_3 fneg 0.6 rf64_2 0.42 fsub fmul 1.38 fmin 0.08 fmax fmul wf64_2
  `);
  return (wind, speed, heading) => {
    try {
      const [side, forward, angle, drag] = apparentWind(wind, speed, heading);
      windOrDrive[0] = wind;
      angleOrSheet[0] = angle;
      sideAir[0] = side;
      foreAir[0] = forward;
      dragShape[0] = drag;
      load();
    } catch (error) {
      if (error?.code !== 'unresolved_rounding') throw error;
      uncertified();
      return [NaN,NaN,NaN];
    }
    return [windOrDrive[0],heel[0],angleOrSheet[0]];
  };
}
