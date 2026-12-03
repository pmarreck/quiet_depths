// Play the actual shipped recordings with the browser's Web Audio decoder.
import assert from 'node:assert/strict';
import {eventually, heardSince, openPage} from './cdp.mjs';

const [cdp, site] = process.argv.slice(2);
const page = await openPage(cdp);
try {
  await page.clear(site);
  await page.load(site);
  await page.evaluate(`(async () => {
    const [{CrewAmbience}, {SoundSystem}, {elmSimulation, workerTransport},
      {rememberReadings, readingsOf}] = await Promise.all([
      import('./crew-ambience.js'), import('./audio.js'), import('./elm-simulation.js'), import('./worker-readings.js')
    ]);
    const worker = new Worker('sim-worker-core-math.js');
    let world;
    try {
      const sim = await elmSimulation(workerTransport(worker));
      world = await sim.create('recon', 1, {weather:'clear', changing:false});
    } finally {
      worker.terminate();
    }
    const readings = readingsOf(world);
    const watch = period => rememberReadings(world, {
      ...readings, audio:{...readings.audio, period, hushed:false, restClear:true},
      crew:{onAlert:false,offDutyAlert:false},
    });
    const makeContext = seconds => new OfflineAudioContext(1, seconds * 44100, 44100);
    const voice = makeContext(2), evening = makeContext(11);
    const mess = new CrewAmbience(voice, voice.destination);
    const radio = new CrewAmbience(evening, evening.destination);
    watch('meal');
    mess.update(world, {hour:18,holiday:null}, true);
    window.ambienceProbe = {world, watch, mess, radio, voice, evening, makeContext, SoundSystem};
  })()`);
  await eventually(() => page.evaluate(`(() => {
    const {mess,radio} = window.ambienceProbe;
    return (mess.clipsReady ?? true) && (radio.clipsReady ?? true) && mess.clips.has('mmm') && radio.clips.has('mmm');
  })()`), assert.ok);
  const playback = await page.evaluate(`(async () => {
    const {world,watch,mess,radio,voice,evening} = window.ambienceProbe;
    const peak = buffer => buffer.getChannelData(0).reduce((max,z) => Math.max(max,Math.abs(z)),0);
    watch('meal');
    mess.update(world,{hour:18,holiday:null},true);
    const spoken = [...mess.routineSources].filter(source => source.buffer).length;
    const voicePeak = peak(await voice.startRendering());
    watch('music');
    const play = radio.playMusic.bind(radio);
    let clip;
    radio.playMusic = seed => (clip = play(seed));
    radio.update(world,{hour:20,holiday:null},true);
    await clip;
    const music = radio.radio.playing?.source.buffer.duration ?? 0;
    const musicPeak = peak(await evening.startRendering());
    return {spoken,voicePeak,music,musicPeak};
  })()`);
  console.log('seeded browser audio', JSON.stringify(playback));
  assert.equal(playback.spoken, 1, 'the eligible first watch slot plays the decoded voice');
  assert.ok(playback.voicePeak > .005, 'the voice reaches the output');
  assert.ok(playback.music > 10 && playback.musicPeak > .005, 'the selected MP3 excerpt reaches the output');
  const shutter = await page.evaluate(`(async () => {
    const {world,makeContext,SoundSystem} = window.ambienceProbe;
    const camera = makeContext(2);
    const source = await fetch('./film-shutter.mp3');
    if (!source.ok) throw Error('The film shutter asset is missing');
    const sound = new SoundSystem(() => world, () => ({view:'scope'}));
    sound.ctx = camera; sound.master = camera.destination; sound.on = true;
    sound.photoBuffer = await camera.decodeAudioData(await source.arrayBuffer());
    sound.tone('photo');
    const captured = await camera.startRendering();
    const peak = captured.getChannelData(0).reduce((max,z) => Math.max(max,Math.abs(z)),0);
    return {peak,length:sound.photoBuffer.duration};
  })()`);
  assert.ok(shutter.length < 1 && shutter.peak > .02, 'the mechanical shutter reaches the output');
  assert.equal(heardSince(page.heard), 'quiet');
} finally {
  await page.close();
}
