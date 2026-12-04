import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { linkCoreMath } from './link-core-math.mjs';

const [output, raw, core] = process.argv.slice(2);
if (!output || !raw) throw new Error('Usage: build-render-math.mjs MODULE.js COMPILER-OUTPUT.js');
execFileSync('elm', ['make', 'elm/RenderMath.elm', '--optimize', '--output=' + raw], {stdio: 'inherit'});

// The browser draws and photographs a frame synchronously. Link the compiled
// pure calculation at build time so it can use the renderer's current frame,
// with no Elm runtime or port scheduler changes. Fail if the pinned compiler
// changes the wrapper, JSON functions or symbol this adapter depends on.
const source = readFileSync(raw, 'utf8').trimEnd();
const exportStart = "\n_Platform_export({'RenderMath':";
const compilerWrapper = '}(this));';
const calculate = '$author$project$RenderMath$calculate';
const scalar = {
  exp: '$author$project$Sim$Math$exp',
  expm1: '$author$project$Sim$Math$expm1',
  tanh: '$author$project$Sim$Math$tanh',
  cbrt: '$author$project$Sim$Math$cbrt',
  savable: '$author$project$Sim$Finite$savable',
  lensFilter: '$author$project$InstrumentDamage$lensFilter',
  tetherDeployed: '$author$project$TetherMesh$deployed',
  rad: '$author$project$Sim$Mechanics$rad',
  interiorStation: '$author$project$StationSound$interior',
  stretchWaterCoordinate: '$author$project$SceneTerrain$stretch',
};
const opacity = '$author$project$InstrumentDamage$signalOpacity';
const sonarRange = '$author$project$SonarPlot$rangeFraction';
const hydrophoneStrength = '$author$project$SonarPlot$strength';
const hydrophoneTrace = '$author$project$SonarPlot$trace';
const tetherPath = '$author$project$TetherMesh$plan';
const surfaceHeight = '$author$project$RenderSurface$height';
const surfaceHash = '$author$project$Sim$SurfaceMotion$hash01';
const clamp = '$author$project$Sim$Math$clamp';
const delta = '$author$project$Sim$Mechanics$delta';
const bearing = '$author$project$RenderMechanics$bearing';
const distance = '$author$project$RenderMechanics$distance';
const separation = '$author$project$RenderMechanics$separation';
const chartContext = '$author$project$RenderTerrain$chartContext';
const chartDepth = '$author$project$Sim$Coast$chartDepth';
const floorSample = '$author$project$RenderTerrain$floorSample';
const chartGrid = '$author$project$ChartTiles$sampleGrid';
const chartPixel = '$author$project$ChartTiles$pixel';
const fillChartPixels = '$author$project$ChartTiles$fillPixels';
const chartTileSize = '$author$project$ChartTiles$tileSize';
const chartTileSpacing = '$author$project$ChartTiles$spacing';
const encodeChart = '$author$project$Sim$Coast$encodeChart';
const frameElapsed = '$author$project$FramePlan$elapsed';
const reconEligible = '$author$project$ReconEvidence$eligible';
const replayWheelScale = '$author$project$ReplayGestures$wheelScale';
const stationWeather = '$author$project$StationSound$weatherMix';
const crewSnore = '$author$project$CrewSound$synthesize';
const crewBreath = '$author$project$CrewSound$initialBreath';
const floodAdvance = '$author$project$FloodParticles$advance';
const floodEmpty = '$author$project$FloodParticles$empty';
const sternAdvance = '$author$project$SternParticles$advance';
const sternEmpty = '$author$project$SternParticles$empty';
const wakeRibbons = '$author$project$WakeRibbons$advance';
const blastUniforms = '$author$project$BlastPresentation$cloud';
const blastFlash = '$author$project$BlastPresentation$flash';
const wreckPrint = '$author$project$SonarStrip$printWreck';
const sonarScan = '$author$project$SonarImaging$scanLine';
const sonarRocks = '$author$project$SonarImaging$acousticRocks';
const sonarPaper = '$author$project$SonarPaper$validate';
const photoRows = '$author$project$PhotoCapture$flipRows';
const filmExposure = '$author$project$PhotoCapture$expose';
const cloudPixels = '$author$project$WeatherGeometry$cloudPixels';
const weatherEffects = '$author$project$WeatherEffects$calculate';
const replayDigest = '$author$project$ReplayCodec$digest';
const replaySampled = '$author$project$ReplayCodec$sampled';
const screwAngle = '$author$project$SubmarineGeometry$screwAngle';
const wreckSkin = '$author$project$WreckPresentation$deform';
const underseaMotion = '$author$project$UnderseaMotion$advance';
const combatFrame = '$author$project$CombatPresentation$frame';
const torpedoTrail = '$author$project$TorpedoPresentation$trace';
const seaLighting = '$author$project$SceneLighting$frame';
const seaVessels = '$author$project$SceneVessels$frame';
const seaTerrain = '$author$project$SceneTerrain$paintMesh';
const seaDrift = '$author$project$SceneTerrain$driftBuffer';
const pageContract = '$author$project$PageContracts$resolve';
const pageValidation = '$author$project$PageSchema$validate';
const pageCoverage = '$author$project$PageSchema$coverage';
if (!/^\(function\(scope\)\{/.test(source) ||
  !source.endsWith(compilerWrapper) ||
  source.split(exportStart).length !== 2 ||
  !source.includes('var ' + calculate + ' = function (') ||
  !source.includes('var ' + opacity + ' = F4(') ||
  !source.includes('var ' + sonarRange + ' = F3(') ||
  !source.includes('var ' + hydrophoneStrength + ' = F3(') ||
  !source.includes('var ' + hydrophoneTrace + ' = F5(') ||
  !source.includes('var ' + tetherPath + ' = F3(') ||
  !source.includes('var ' + surfaceHeight + ' = F8(') ||
  !source.includes('var ' + surfaceHash + ' = F2(') ||
  !source.includes('var ' + clamp + ' = F3(') ||
  !source.includes('var ' + delta + ' = F2(') ||
  !source.includes('var ' + bearing + ' = F4(') ||
  !source.includes('var ' + distance + ' = F4(') ||
  !source.includes('var ' + separation + ' = F6(') ||
  !source.includes('var ' + chartContext + ' = F2(') ||
  !source.includes('var ' + chartDepth + ' = F3(') ||
  !source.includes('var ' + floorSample + ' = F3(') ||
  !source.includes('var ' + chartGrid + ' = F4(') ||
  !source.includes('var ' + chartPixel + ' = F3(') ||
  !source.includes('var ' + fillChartPixels + ' = F3(') ||
  !source.includes('var ' + chartTileSize + ' = ') ||
  !source.includes('var ' + chartTileSpacing + ' = ') ||
  !source.includes('var ' + encodeChart + ' = function (') ||
  !source.includes('var ' + frameElapsed + ' = F2(') ||
  !source.includes('var ' + reconEligible + ' = F4(') ||
  !source.includes('var ' + replayWheelScale + ' = F2(') ||
  !source.includes('var ' + stationWeather + ' = F7(') ||
  !source.includes('var ' + crewSnore + ' = F5(') ||
  !source.includes('var ' + crewBreath + ' = ') ||
  !source.includes('var ' + floodAdvance + ' = F6(') ||
  !source.includes('var ' + floodEmpty + ' = ') ||
  !source.includes('var ' + sternAdvance + ' = F6(') ||
  !source.includes('var ' + sternEmpty + ' = ') ||
  !source.includes('var ' + wakeRibbons + ' = F5(') ||
  !source.includes('var ' + blastUniforms + ' = F5(') ||
  !source.includes('var ' + blastFlash + ' = F4(') ||
  !source.includes('var ' + wreckPrint + ' = F7(') ||
  !source.includes('var ' + sonarScan + ' = F9(') ||
  !source.includes('var ' + sonarRocks + ' = F3(') ||
  !source.includes('var ' + sonarPaper + ' = F3(') ||
  !source.includes('var ' + photoRows + ' = F5(') ||
  !source.includes('var ' + filmExposure + ' = F7(') ||
  !source.includes('var ' + cloudPixels + ' = F2(') ||
  !source.includes('var ' + weatherEffects + ' = F3(') ||
  !source.includes('var ' + replayDigest + ' = F3(') ||
  !source.includes('var ' + replaySampled + ' = F2(') ||
  !source.includes('var ' + screwAngle + ' = F4(') ||
  !source.includes('var ' + wreckSkin + ' = F6(') ||
  !source.includes('var ' + underseaMotion + ' = F8(') ||
  !source.includes('var ' + combatFrame + ' = F2(') ||
  !source.includes('var ' + torpedoTrail + ' = F5(') ||
  !source.includes('var ' + seaLighting + ' = function (') ||
  !source.includes('var ' + seaVessels + ' = F2(') ||
  !source.includes('var ' + seaTerrain + ' = F7(') ||
  !source.includes('var ' + seaDrift + ' = F4(') ||
  !source.includes('var ' + pageContract + ' = F2(') ||
  !source.includes('var ' + pageValidation + ' = F6(') ||
  !source.includes('var ' + pageCoverage + ' = F2(') ||
  !source.includes('function _List_fromArray(') ||
  !source.includes('function _List_toArray(') ||
  !source.includes('function _Json_wrap(') ||
  !source.includes('function _Json_unwrap(')) {
  throw new Error('Unexpected optimized Elm format for the render calculation');
}

// Linked unary functions accept the native value directly, including -0 and
// nonfinite numbers, and need no request object on each render or save call.
for (const [name, symbol] of Object.entries(scalar)) {
  if (!source.includes('var ' + symbol + ' = function ('))
    throw new Error('Missing optimized Elm scalar function ' + name);
}
const assignments = Object.entries(scalar).map(([name, symbol]) => `scope.${name} = ${symbol};`).join('\n');
const body = source.slice(0, source.indexOf(exportStart));
const header = "import {gameMath as Math} from './game-math.js';\nconst render = {};\n";
const moduleText = body + `
scope.calculate = input => _Json_unwrap(${calculate}(_Json_wrap(input)));
${assignments}
scope.signalOpacity = (health, phase, seconds, reducedMotion) => A4(${opacity}, health, phase, seconds, reducedMotion);
scope.sonarRangeFraction = (range, scale) => _Json_unwrap(A3(${sonarRange}, range !== null, range ?? 0, scale));
scope.hydrophoneStrength = (angles, bearing) => A3(${hydrophoneStrength}, Math.exp, _List_fromArray(angles), bearing);
scope.hydrophoneTrace = (angles, width, height, time) => _List_toArray(A5(${hydrophoneTrace}, Math.exp, _List_fromArray(angles), width, height, time));
const nativeHypot = F3(Math.hypot);
const planarHypot = F2(Math.hypot);
const readFishMotion = F3((index, component, scene) => scene.fishTracks[index * 5 + component]);
const writeFishMotion = F9((index, x, y, z, pitch, yaw, roll, length, scene) => {
  scene.writeFish(index, x, y, z, pitch, yaw, roll, length);
  return scene;
});
const writeSwimmerMotion = F8((index, x, y, z, pitch, yaw, stroke, scene) => {
  scene.writeSwimmer(index, x, y, z, pitch, yaw, stroke);
  return scene;
});
scope.advanceUndersea = (input, bottom, scene) => {
  const result = A8(${underseaMotion}, planarHypot, nativeHypot, readFishMotion, writeFishMotion, writeSwimmerMotion, _Json_wrap(input), bottom, scene);
  if (result.a === undefined) throw new Error('Invalid undersea frame');
};
scope.combatFrame = input => _Json_unwrap(A2(${combatFrame}, Math.exp, _Json_wrap(input)));
scope.sceneLighting = input => _Json_unwrap(${seaLighting}(_Json_wrap(input)));
scope.sceneVessels = input => _Json_unwrap(A2(${seaVessels}, planarHypot, _Json_wrap(input)));
scope.openPageContract = (name, descriptor) => {
  const result = A2(${pageContract}, name, _Json_wrap(descriptor));
  if (result.a === undefined) throw new Error('Unknown or invalid page contract ' + name);
  return result.a;
};
const pageValueKind = wrapped => {
  const value = _Json_unwrap(wrapped);
  return value === null ? 'null' : Array.isArray(value) ? 'an array' : typeof value;
};
const pageOwnField = F2((key, wrapped) => {
  const object = _Json_unwrap(wrapped);
  return Object.hasOwn(object, key) ? $elm$core$Maybe$Just(_Json_wrap(object[key])) : $elm$core$Maybe$Nothing;
});
scope.inspectPageContract = (shape, path, value, collect) =>
  _Json_unwrap(A6(${pageValidation}, pageValueKind, pageOwnField, collect, shape, path, _Json_wrap(value)));
scope.pageContractCoverage = (shape, path) => _List_toArray(A2(${pageCoverage}, shape, path));
const readTerrainVertex = F3((index, east, data) => east ? data.positions.getX(index) : data.positions.getY(index));
const writeTerrainVertex = F5((index, height, color, shade, data) => {
  data.write(index, height, color, shade);
  return data;
});
scope.paintTerrain = (chart, east, north, positions, write) =>
  A7(${seaTerrain}, readTerrainVertex, writeTerrainVertex, chart, east, north, positions.count, {positions, write});
const writeDriftingBubble = F5((index, x, y, z, positions) => {
  positions.setXYZ(index, x, y, z);
  return positions;
});
scope.driftingBubbles = (chart, input, positions) => {
  const result = A4(${seaDrift}, writeDriftingBubble, chart, _Json_wrap(input), positions);
  if (result.a < 0) throw new Error('Invalid underwater particle frame');
  return result.a;
};
const writeTorpedoPoint = F6((bubble, index, x, y, z, buffers) => {
  (bubble ? buffers.bubbles : buffers.foam).setXYZ(index, x, y, z);
  return buffers;
});
scope.writeTorpedoTrail = (time, path, sea, foam, bubbles) => {
  const result = A5(${torpedoTrail}, writeTorpedoPoint, time, _Json_wrap(path), _Json_wrap(sea), {foam, bubbles});
  if (result.a === undefined) throw new Error('Invalid torpedo trail');
  const counts = result.a.a;
  return {foam: counts.a, bubbles: counts.b};
};
scope.tetherPath = input => _Json_unwrap(A3(${tetherPath}, Math.exp, nativeHypot, _Json_wrap(input)));
scope.surfaceHeight = (x, y, time, scale, speed, phased, phase, sampledAt) =>
  A8(${surfaceHeight}, x, y, time, scale, speed, phased, phase, sampledAt);
scope.surfaceHash = (seed, draw) => A2(${surfaceHash}, seed, draw);
scope.clamp = (value, low, high) => A3(${clamp}, low, high, value);
scope.delta = (a, b) => A2(${delta}, a, b);
scope.bearing = (a, b) => A4(${bearing}, a.x, a.y, b.x, b.y);
scope.distance = (a, b) => A4(${distance}, a.x, a.y, b.x, b.y);
scope.separation = (a, b) => A6(${separation}, a.x, a.y, a.depth, b.x, b.y, b.depth);
scope.chartContext = (seeded, seed) => A2(${chartContext}, seeded, seed);
scope.chartDepth = (chart, x, y) => A3(${chartDepth}, chart, x, y);
scope.floorSample = (chart, x, north) => _Json_unwrap(A3(${floorSample}, chart, x, north));
let tileSampler;
scope.chartGrid = (chart, column, row, scale) => {
  if (!chartDepthGrid) return _List_toArray(A4(${chartGrid}, chart, column, row, scale));
  tileSampler ??= chartDepthGrid(${chartTileSize}, ${chartTileSpacing});
  return tileSampler(chart, value => _Json_unwrap(${encodeChart}(value)), column, row, scale);
};
scope.chartPixel = (get, x, y) => A3(${chartPixel}, get, x, y);
const writeChartPixel = F5((index, red, green, blue, buffer) => {
  const offset = index * 4;
  buffer[offset] = red;
  buffer[offset + 1] = green;
  buffer[offset + 2] = blue;
  buffer[offset + 3] = 255;
  return buffer;
});
scope.fillChartPixels = (grid, buffer) => A3(${fillChartPixels}, index => grid[index], writeChartPixel, buffer);
scope.frameElapsed = (now, previous) => A2(${frameElapsed}, now, previous);
scope.reconEligible = (phase, packet, sequence, archived) => A4(${reconEligible}, phase, packet, sequence, archived);
scope.replayWheelScale = delta => A2(${replayWheelScale}, Math.exp, delta);
scope.stationWeather = (depth, view, camera, drone) =>
  _Json_unwrap(A7(${stationWeather}, Math.exp, depth, view, camera != null, camera ?? 0, drone != null, drone ?? 0));
const writeCrewSample = F3((index, sample, buffer) => {
  buffer[index] = sample;
  return buffer;
});
scope.fillCrewSnore = (buffer, rate) => {
  A5(${crewSnore}, writeCrewSample, rate, buffer.length, ${crewBreath}, buffer);
};
const writeFloodParticle = F6((index, x, y, z, width, buffers) => {
  const offset = 3 * index;
  buffers.positions[offset] = x;
  buffers.positions[offset + 1] = y;
  buffers.positions[offset + 2] = z;
  buffers.sizes[index] = width;
  return buffers;
});
scope.emptyFloodParticles = ${floodEmpty};
scope.advanceFloodParticles = (surface, time, leaks, state, buffers) =>
  A6(${floodAdvance}, F2(surface), writeFloodParticle, time, _Json_wrap(leaks), state, buffers);
const writeSternParticle = F7((index, x, y, z, opacity, width, buffers) => {
  const offset = 3 * index;
  buffers.positions[offset] = x;
  buffers.positions[offset + 1] = y;
  buffers.positions[offset + 2] = z;
  buffers.opacity[index] = opacity;
  buffers.widths[index] = width;
  return buffers;
});
scope.emptySternParticles = ${sternEmpty};
scope.advanceSternParticles = (surface, changed, frame, state, buffers) =>
  A6(${sternAdvance}, F3(surface), writeSternParticle, changed, _Json_wrap(frame), state, buffers);
const writeWakeVertex = F6((index, x, y, z, foam, buffers) => {
  const offset = 3 * index;
  buffers.positions[offset] = x;
  buffers.positions[offset + 1] = y;
  buffers.positions[offset + 2] = z;
  buffers.foam[index] = foam;
  return buffers;
});
const writeWakeIndices = F8((index, a, b, c, d, e, f, buffers) => {
  buffers.indices[index] = a;
  buffers.indices[index + 1] = b;
  buffers.indices[index + 2] = c;
  buffers.indices[index + 3] = d;
  buffers.indices[index + 4] = e;
  buffers.indices[index + 5] = f;
  return buffers;
});
scope.fillWakeRibbons = (boat, sea, buffers) =>
  A5(${wakeRibbons}, writeWakeVertex, writeWakeIndices, _Json_wrap(boat), _Json_wrap(sea), buffers);
scope.blastUniforms = (age, extent, spray, seed, ignited) =>
  _Json_unwrap(A5(${blastUniforms}, age, extent, spray, seed, ignited));
scope.blastFlash = (age, depth, underwater) =>
  _Json_unwrap(A4(${blastFlash}, Math.exp, age, depth, underwater));
const wreckHypot = F2(Math.hypot);
const writeWreckPixel = F3((index, value, line) => {
  line[index] = value;
  return line;
});
const bandReader = bands => F2((index, half) => half ? bands[index].half : bands[index].center);
scope.printSonarWreck = (line, bands, echo, altitude) =>
  A7(${wreckPrint}, wreckHypot, bandReader(bands),
    index => echo.plate.data[index] ?? 0, index => line[index], writeWreckPixel,
    _Json_wrap({length: line.length, altitude, echo}), line);
scope.sonarRocks = (chart, site, seed) => _Json_unwrap(A3(${sonarRocks}, chart, _Json_wrap(site), seed));
scope.scanSonarLine = (chart, world, rocks, scan, bands, line) => {
  const sample = sonarDepthSampler === null ? $elm$core$Maybe$Nothing : $elm$core$Maybe$Just(F8(
    (coast, encodeChart, east, north, sine, cosine, depth, rangeSquared) => {
      const [x, y, bottom, offset] = sonarDepthSampler(bands, coast, value => _Json_unwrap(encodeChart(value)),
        east, north, sine, cosine, depth, rangeSquared);
      return index => _Utils_Tuple3(x[index], y[index], _Utils_Tuple2(bottom[index], offset[index]));
    }));
  return _Json_unwrap(A9(${sonarScan}, chart, wreckHypot, nativeHypot, _Utils_Tuple2(bandReader(bands), sample),
    writeWreckPixel, _Json_wrap(world), _Json_wrap(rocks), _Json_wrap(scan), line).b);
};
const checkPaperBytes = F2((length, raw) => {
  const bytes = _Json_unwrap(raw);
  return Array.isArray(bytes) && bytes.length === length &&
    bytes.every(byte => Number.isInteger(byte) && byte >= 0 && byte <= 255);
});
const checkPaperTimes = F2((length, raw) => {
  const times = _Json_unwrap(raw);
  return Array.isArray(times) && times.length === length && times.every(Number.isFinite);
});
scope.validateSonarPaper = input => A3(${sonarPaper}, checkPaperBytes, checkPaperTimes, _Json_wrap(input));
const copyPhotoRow = F4((source, destination, stride, buffers) => {
  buffers.result ??= new Uint8ClampedArray(buffers.input.length);
  buffers.result.set(buffers.input.subarray(source, source + stride), destination);
  return buffers;
});
scope.flipPhotoRows = (input, width, height) => {
  const flipped = A5(${photoRows}, copyPhotoRow, width, height, input.length, {input, result: null});
  if (!flipped.a) throw new RangeError('Invalid photographic pixel buffer');
  return flipped.b.result;
};
const readFilm = F2((index, pixels) => (pixels[index] << 16) | (pixels[index + 1] << 8) | pixels[index + 2]);
const writeFilm = F5((index, r, g, b, pixels) => {
  pixels[index] = r;
  pixels[index + 1] = g;
  pixels[index + 2] = b;
  pixels[index + 3] = 255;
  return pixels;
});
const integerMultiply = F2(Math.imul);
scope.exposePhoto = (pixels, seed, gray) =>
  A7(${filmExposure}, integerMultiply, readFilm, writeFilm, seed, gray, pixels.length, pixels);
const writeCloud = F3((index, shade, pixels) => {
  pixels[index] = shade;
  pixels[index + 1] = shade;
  pixels[index + 2] = shade;
  pixels[index + 3] = 255;
  return pixels;
});
scope.fillSkyClouds = pixels => A2(${cloudPixels}, writeCloud, pixels);
scope.weatherEffects = input => _Json_unwrap(A3(${weatherEffects}, Math.exp, nativeHypot, _Json_wrap(input)));
scope.replayDigest = text => A3(${replayDigest}, integerMultiply, index => text.charCodeAt(index), text.length);
scope.replaySampled = (call, steps) => A2(${replaySampled}, call, steps);
scope.renderScrewAngle = (angle, rpm, elapsed, blades) => A4(${screwAngle}, angle, rpm, elapsed, blades);
const positionReaders = ['getX', 'getY', 'getZ'];
const readWreck = F3((index, axis, skin) => skin[positionReaders[axis]](index));
const writeWreck = F4((index, x, y, skin) => {
  skin.setX(index, x);
  skin.setY(index, y);
  return skin;
});
scope.deformWreckSkin = (skin, span, sub) => A6(${wreckSkin}, readWreck, writeWreck, span, sub, skin.count, skin);
}(render));
export const {exp, expm1, tanh, cbrt, savable, lensFilter, signalOpacity, tetherDeployed} = render;
export const {sonarRangeFraction, hydrophoneStrength, hydrophoneTrace} = render;
export const {surfaceHeight, surfaceHash} = render;
export const {rad, clamp, delta, bearing, distance, separation} = render;
export const {chartContext, chartDepth, floorSample} = render;
export const {chartGrid, chartPixel, fillChartPixels} = render;
export const {frameElapsed} = render;
export const {reconEligible} = render;
export const {replayWheelScale} = render;
export const {interiorStation, stationWeather} = render;
export const {fillCrewSnore} = render;
export const {advanceFloodParticles, emptyFloodParticles} = render;
export const {advanceSternParticles, emptySternParticles} = render;
export const {fillWakeRibbons} = render;
export const {blastUniforms, blastFlash} = render;
export const {printSonarWreck} = render;
export const {scanSonarLine, sonarRocks} = render;
export const {validateSonarPaper} = render;
export const {flipPhotoRows, exposePhoto} = render;
export const {fillSkyClouds, weatherEffects} = render;
export const {replayDigest, replaySampled} = render;
export const {renderScrewAngle, deformWreckSkin, advanceUndersea} = render;
export const {writeTorpedoTrail} = render;
export const {paintTerrain, stretchWaterCoordinate, driftingBubbles} = render;
export const {openPageContract, inspectPageContract, pageContractCoverage} = render;
function answer(result) {
  if (Object.hasOwn(result, 'problem')) throw new Error(result.problem);
  return result.answer;
}
export const renderMath = input => answer(render.calculate(input));
export const combatFrame = input => answer(render.combatFrame(input));
export const sceneLighting = input => answer(render.sceneLighting(input));
export const sceneVessels = input => answer(render.sceneVessels(input));
export const tetherPath = input => answer(render.tetherPath(input));
`;
writeFileSync(output, header + 'const sonarDepthSampler = null;\nconst chartDepthGrid = null;\n' + moduleText);
if (core) {
  const sampler = "import {registerFrame,sampleOffshoreDepth,sampleChartTriple,sampleHullWaves,sampleWaveHeight,sampleWakeCuts,sampleHullAxes} from './game-math.js';\n" +
    "import {createSonarDepthSampler} from './sonar-chart-depths.js';\n" +
    "import {createChartGridSampler} from './chart-depth-frames.js';\n" +
    'const sonarDepthSampler = createSonarDepthSampler(registerFrame);\n' +
    'const chartDepthGrid = (size, spacing) => createChartGridSampler(registerFrame, size, spacing);\n';
  writeFileSync(core, header + sampler + linkCoreMath(moduleText, 'renderer'));
}
