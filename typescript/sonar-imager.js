import {instruments, transmitterProfiles} from './page-catalog.js';
import {chartFor} from './coast.js';
import {renderMath, scanSonarLine, sonarRocks, validateSonarPaper} from './render-math-elm.js';
import {strips, printWreck} from './sonar-strip.js';

/** @typedef {typeof instruments[number]} Instrument */
/** @typedef {keyof typeof transmitterProfiles} Profile */
/** @typedef {Record<Instrument, Profile | null>} Transmitters */
/** @typedef {import('./sonar-strip.js').WreckPlates} WreckPlates */
/** @typedef {{x:number,y:number,depth:number,heading:number}} Pose */
/** @typedef {{x:number,y:number,depth?:number,sinkDepth?:number,heading:number,kind:string,hull:number,settled?:boolean}} Echo */
/** @typedef {Pose & {time:number,speed?:number,patrol:{seed:number},environment:{chartSeed?:number},ships:Echo[],site?:Echo|null}} World */
/** @typedef {{pixels:Uint8Array,times:Float64Array}} ArchiveChunk */
/** @typedef {{mode:Instrument,profile:Profile,x:number,y:number,fraction:number,completedLines:number,anchor:number|null,
 *   pixels:number[],line:number[]|null,archive:{pixels:number[],times:number[]}[]}} PaperSnapshot */

const {chunkSize, profiles: painterProfiles} = renderMath({operation: 'sonarPaper', kind: 'metadata'});
/** @type {Record<Profile,{range:number,width:number,height:number,rows:number}>} */
export const profiles = painterProfiles;

const rockCache = new WeakMap();
function cachedOutcrops(site, seed, chart) {
  let entry = rockCache.get(site);
  if (!entry || entry.key !== seed) {
    const rocks = sonarRocks(chart, site, seed);
    if (!rocks) throw new TypeError('Invalid sonar survey site');
    entry = {key: seed, rocks};
    rockCache.set(site, entry);
  }
  return entry.rocks;
}

/** @param {World} world @param {Instrument} mode @param {Profile} profile @param {number} row @param {WreckPlates} plates */
export function sampleLine(world, mode, profile, row, plates) {
  const scribbler = mode === 'scribbler', strip = strips[profile];
  const {range, width, height} = scribbler ? strip : profiles[profile];
  const result = new Uint8Array(width), chart = chartFor(world.environment.chartSeed);
  const rocks = world.site ? cachedOutcrops(world.site, world.patrol.seed, chart) : [];
  const readings = {scribbler, range, width, height, row, plates: Object.getOwnPropertyNames(plates)};
  const plan = scanSonarLine(chart, world, rocks, readings, strip.bands, result);
  if (!plan) throw new TypeError('Invalid sonar readings');
  for (const {kind, ...echo} of plan.wrecks) printWreck(result, strip, {...echo, plate: plates[kind]}, plan.altitude);
  return result;
}

export class ImagerPaper {
  x = 0;
  y = 0;
  version = 0;
  completedLines = 0;
  fraction = 0;
  /** @type {number | null} */
  anchor = null;
  /** @type {ArchiveChunk[]} */
  archive = [];
  /** @type {Uint8Array | undefined} */
  line;

  /** @param {Instrument} mode @param {Profile} profile @param {WreckPlates} plates */
  constructor(mode, profile, plates) {
    this.mode = mode;
    this.profile = profile;
    this.plates = plates;
    const {width, height, rows} = mode === 'scribbler' ? strips[profile] : profiles[profile];
    this.width = width;
    this.height = height;
    this.rows = rows;
    this.pixels = new Uint8Array(width * height);
  }

  get browsing() { return this.anchor !== null; }

  /** @returns {PaperSnapshot} */
  snapshot() {
    const {mode, profile, x, y, fraction, completedLines, anchor} = this;
    return {mode, profile, x, y, fraction, completedLines, anchor,
      pixels: Array.from(this.pixels), line: this.line ? Array.from(this.line) : null,
      archive: this.archive.map((chunk, index) => {
        const used = Math.min(chunkSize, this.completedLines - index * chunkSize);
        return {pixels: Array.from(chunk.pixels.subarray(0, used * this.width)), times: Array.from(chunk.times.subarray(0, used))};
      })};
  }

  /** @param {unknown} input @param {WreckPlates} plates */
  static fromSnapshot(input, plates) {
    if (!validateSonarPaper(input)) throw new Error('Invalid sonar recording.');
    const saved = /** @type {PaperSnapshot} */ (input);
    const paper = new ImagerPaper(saved.mode, saved.profile, plates);
    paper.archive = saved.archive.map(chunk => {
      const pixels = new Uint8Array(chunkSize * paper.width), times = new Float64Array(chunkSize);
      pixels.set(chunk.pixels);
      times.set(chunk.times);
      return {pixels, times};
    });
    paper.pixels.set(saved.pixels);
    paper.line = saved.line ? Uint8Array.from(saved.line) : undefined;
    paper.x = saved.x;
    paper.y = saved.y;
    paper.completedLines = saved.completedLines;
    paper.anchor = saved.anchor;
    paper.fraction = saved.fraction;
    return paper;
  }

  get topLine() { return renderMath({operation: 'sonarPaper', kind: 'topLine', paper: this}); }
  showLive() { this.anchor = null; }

  /** @param {number} rows */
  scrollRows(rows) { this.anchor = renderMath({operation: 'sonarPaper', kind: 'scroll', paper: this, rows}); }

  /** @param {number} line */
  recordedAt(line) {
    if (line < 0 || line >= this.completedLines) return undefined;
    return this.archive[Math.floor(line / chunkSize)].times[line % chunkSize];
  }

  /** @param {number} row @param {number} [topLine] */
  visibleRow(row, topLine = this.topLine) {
    const {width} = this;
    if (!this.browsing) return this.pixels.subarray(row * width, (row + 1) * width);
    const line = topLine - row, offset = (line % chunkSize) * width;
    return this.archive[Math.floor(line / chunkSize)].pixels.subarray(offset, offset + width);
  }

  clear() {
    this.archive = [];
    this.anchor = null;
    this.x = this.y = this.completedLines = this.fraction = 0;
    this.line = undefined;
    this.pixels.fill(0);
    this.version++;
  }

  /** @param {World} world @param {number} dt @param {number} quality */
  advance(world, dt, quality) {
    const {mode, profile, x, y, fraction, completedLines, width} = this;
    const input = {x, y, fraction, completedLines, dt, quality, time: world.time, speed: world.speed};
    const plan = renderMath({operation: 'sonarPaper', kind: 'advance', mode, profile, input});
    if (plan.copies.length) this.version++;
    for (const copy of plan.copies) {
      this.line ??= sampleLine(world, mode, profile, copy.y, this.plates);
      this.pixels.set(this.line.subarray(copy.x, copy.end), copy.y * width + copy.x);
      if (copy.stamp) {
        const {offset, time} = copy.stamp;
        if (offset === 0) this.archive.push({pixels: new Uint8Array(chunkSize * width), times: new Float64Array(chunkSize)});
        const chunk = this.archive.at(-1);
        chunk.pixels.set(this.line, offset * width);
        chunk.times[offset] = time;
        this.pixels.copyWithin(width, 0);
        this.pixels.fill(0, 0, width);
      }
      if (copy.finished) this.line = undefined;
    }
    this.x = plan.x;
    this.y = plan.y;
    this.fraction = plan.fraction;
    this.completedLines = plan.completedLines;
  }
}

const colors = renderMath({operation: 'sonarPaperDisplay', kind: 'palette'}).flat();
const palette = new Uint32Array(Uint8ClampedArray.from(colors).buffer);

export class ImagerDisplay {
  canvas = document.createElement('canvas');
  /** @type {ImageData | undefined} */
  image;
  /** @type {Uint32Array | undefined} */
  pixels;
  /** @type {ImagerPaper | undefined} */
  previous;
  version = -1;
  completedLines = -1;
  topLine = -1;
  browsing = false;

  /** @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h @param {ImagerPaper} paper @param {boolean} writing @param {number} now */
  draw(ctx, w, h, paper, writing, now) {
    const {width, height, topLine, browsing, completedLines} = paper;
    const scribbler = paper.mode === 'scribbler';
    if (!this.image || width !== this.image.width || height !== this.image.height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.image = new ImageData(width, height);
      this.pixels = new Uint32Array(this.image.data.buffer, this.image.data.byteOffset, width * height);
    }
    const moved = this.topLine !== topLine || this.browsing !== browsing;
    if (this.previous !== paper || moved || !browsing && this.version !== paper.version) {
      const onlyTop = scribbler && this.previous === paper && !moved && !browsing && this.completedLines === completedLines;
      const rows = onlyTop ? 1 : height;
      for (let row = 0; row < rows; row++) {
        const line = paper.visibleRow(row, topLine);
        for (let column = 0; column < width; column++) this.pixels[row * width + column] = palette[line[column]];
      }
      this.canvas.getContext('2d').putImageData(this.image, 0, 0, 0, 0, width, rows);
      this.topLine = topLine;
      this.browsing = browsing;
      this.previous = paper;
      this.version = paper.version;
      this.completedLines = completedLines;
    }
    const {range, near} = strips[paper.profile];
    const times = scribbler ? Array.from({length: height + 1}, (_, row) => paper.recordedAt(topLine - row) ?? null) : [];
    const paint = renderMath({operation: 'sonarPaperDisplay', kind: 'draw',
      sheet: {width, height, range, near, scribbler, writing, browsing, blank: !completedLines && !paper.x},
      view: {width: w, height: h, x: paper.x, y: paper.y, now, times},
    });
    const {margin, top, scanWidth, scanHeight, legendY, legendX, center} = paint;
    ctx.fillStyle = '#100f0b';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, margin, top, scanWidth, scanHeight);
    ctx.font = '11px monospace';
    ctx.fillStyle = '#dec390';
    ctx.textAlign = 'left';
    ctx.fillText(paint.port, margin, legendY);
    ctx.textAlign = 'right';
    ctx.fillText(paint.starboard, legendX, legendY);
    if (scribbler) {
      ctx.textAlign = 'left';
      for (const {y, label} of paint.ages) {
        ctx.fillStyle = '#efd399';
        ctx.fillRect(margin - 6, y, 6, 1);
        if (label !== null) {
          ctx.fillStyle = '#17150cdd';
          ctx.fillRect(margin, y, ctx.measureText(label).width + 5, 13);
          ctx.fillStyle = '#efd399';
          ctx.fillText(label, margin + 2, y + 10);
        }
      }
      ctx.textAlign = 'center';
      ctx.fillText(paint.limit, center, legendY);
      for (const side of [-1, 1]) {
        const x = center + side * paint.tickOffset;
        ctx.fillRect(x, paint.tickY, 1, 4);
        ctx.fillText(paint.near, x, legendY);
      }
    }
    if (paint.prompt !== null) {
      ctx.textAlign = 'center';
      ctx.fillText(paint.prompt, center, top + scanHeight / 2);
    }
    if (paint.cursor !== null) {
      const {x, y, glow, color} = paint.cursor;
      ctx.save();
      ctx.shadowColor = '#ffc15c';
      ctx.shadowBlur = glow;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
