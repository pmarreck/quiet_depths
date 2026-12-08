// Play the actual shipped recordings with the browser's Web Audio decoder.
import assert from 'node:assert/strict';
import {beginSeededPatrol, eventually, heardSince, openPage} from './cdp.mjs';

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
    const voice = makeContext(2), evening = makeContext(16), cabin = makeContext(6);
    const mess = new CrewAmbience(voice, voice.destination);
    const radio = new CrewAmbience(evening, evening.destination);
    const sleeping = new CrewAmbience(cabin, cabin.destination);
    watch('meal');
    mess.update(world, {hour:18,holiday:null}, true);
    window.ambienceProbe = {world, watch, mess, radio, sleeping, voice, evening, cabin, makeContext, SoundSystem};
  })()`);
  await eventually(() => page.evaluate(`(() => {
    const {mess,radio,sleeping} = window.ambienceProbe;
    return (mess.clipsReady ?? true) && (radio.clipsReady ?? true) && mess.clips.has('mmm') &&
      radio.clips.has('mmm') && sleeping.clips.has('snore');
  })()`), assert.ok);
  const playback = await page.evaluate(`(async () => {
    const {world,watch,mess,radio,sleeping,voice,evening,cabin} = window.ambienceProbe;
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
    const musicOutput = await evening.startRendering();
    const musicPeak = peak(musicOutput);
    const lateMusic = musicOutput.getChannelData(0).slice(13*44100,14*44100).reduce((max,z)=>Math.max(max,Math.abs(z)),0);
    sleeping.bus.gain.value=1;
    sleeping.playSnore();
    const snore=sleeping.snore.source.buffer.duration;
    const snorePeak=peak(await cabin.startRendering());
    return {spoken,voicePeak,music,musicPeak,lateMusic,snore,snorePeak};
  })()`);
  console.log('seeded browser audio', JSON.stringify(playback));
  assert.equal(playback.spoken, 1, 'the eligible first watch slot plays the decoded voice');
  assert.ok(playback.voicePeak > .005, 'the voice reaches the output');
  assert.ok(playback.music > 15 && playback.musicPeak > .005 && playback.lateMusic > .001,
    'the selected MP3 is still playing after the old ten-second cutoff');
  assert.ok(playback.snore>4.8 && playback.snore<5.1 && playback.snorePeak>.015,'the decoded field recording reaches the output');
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
  const record=await page.evaluate(`(async()=>{
    const {HoneypotAudio}=await import('./honeypot-audio.js');
    const context=new OfflineAudioContext(1,129*22050,22050),cue=new HoneypotAudio(context);
    cue.buffers=await cue.load();
    const [voice,music]=cue.buffers;
    cue.update({time:140,hull:1,status:'patrol',honeypot:{arrival:200}},true);
    const audio=(await context.startRendering()).getChannelData(0);
    const peak=(from,to)=>audio.slice(from*22050,to*22050).reduce((a,b)=>Math.max(a,Math.abs(b)),0);
    return {voice:voice.duration,music:music.duration,speech:peak(0,2),start:peak(3,8),ending:peak(115,123),after:peak(128.1,129)};
  })()`);
  assert.ok(record.voice>2.4&&record.voice<2.9&&record.music>125&&record.music<126,JSON.stringify(record));
  assert.ok(record.speech>.01&&record.start>.007&&record.ending>.007&&record.after===0,JSON.stringify(record));
  await page.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await beginSeededPatrol(page,site,'honeypot',17);
  await page.until(`document.getElementById('objective-label').textContent === 'DRAW OUT THE AIRCRAFT'`);
  const savedHoneypot=await page.evaluate(`(() => {
    const save=JSON.parse(localStorage.getItem('quiet-depths-v1'));
    if (save.mission!=='honeypot' || save.ships.length!==3 || save.ships.some(v=>v.side!=='hostile'))
      throw Error('Honeypot did not start an all-hostile patrol');
    return JSON.stringify({...save,depth:0,targetDepth:0,alert:100,
      honeypot:{...save.honeypot,launched:true,arrival:save.time+160}});
  })()`);
  await page.setStorage(site,{'quiet-depths-v1':savedHoneypot});
  await page.load(site);
  await page.until("document.getElementById('briefing').open && !document.getElementById('resume').classList.contains('hidden')");
  await page.evaluate("document.getElementById('resume').click()");
  await page.until(`document.getElementById('objective-label').textContent === 'KEEP THEM ENGAGED'`);
  const relief=()=>page.evaluate(`(() => {
    const timer=document.getElementById('honeypot-countdown');
    return timer?.getClientRects().length ? timer.textContent : '';
  })()`);
  await eventually(relief,label=>assert.match(label,/relief.*\d:\d{2}/i));
  await page.send('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:3,mobile:true});
  await eventually(relief,label=>assert.match(label,/relief.*\d:\d{2}/i));
  assert.equal(heardSince(page.heard), 'quiet');
} finally {
  await page.close();
}
