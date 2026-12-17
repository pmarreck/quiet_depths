const voice = new URL('./crew/honeypot-record.mp3', import.meta.url);
const record = new URL('./radio/honeypot-finale.mp3', import.meta.url);

// The record player is a scripted scene cue. It has its own gain so battle
// stations, damaged electronics and the patrol report do not cut it off.
export class HoneypotAudio {
  constructor(context) {
    this.context=context;
    this.sources=[];
  }

  stop() {
    for (const source of this.sources) source.stop();
    this.sources=[];
  }

  load() {
    return Promise.all([voice,record].map(async url=>{
      const response=await fetch(url);
      if (!response.ok) throw new Error('Honeypot audio unavailable');
      return this.context.decodeAudioData(await response.arrayBuffer());
    }));
  }

  play(buffer,volume,when,offset) {
    const source=this.context.createBufferSource(),gain=this.context.createGain();
    source.buffer=buffer;
    gain.gain.value=volume;
    source.connect(gain).connect(this.context.destination);
    this.sources.push(source);
    source.onended=()=>{
      this.sources=this.sources.filter(active=>active!==source);
      source.disconnect();
      gain.disconnect();
      if (!this.sources.length && this.playing) this.done=true;
    };
    source.start(when,offset);
  }

  update(world,enabled) {
    if (this.world!==world) {
      this.playing=false;
      this.stop();
      this.world=world;
      this.done=false;
      this.offset=undefined;
    }
    if (!world.honeypot) return;
    const arrival=world.honeypot.arrival;
    const afloat=world.status!=='lost'&&!world.imploded&&!world.cookoff&&world.hull>0;
    if (!afloat) {
      this.done=true;
      this.playing=false;
      this.stop();
      return;
    }
    if (enabled && !this.buffers && !this.loading) {
      this.loading=this.load().then(buffers=>{this.buffers=buffers;},()=>{this.done=true;});
    }
    if (arrival==null || world.time<arrival-60 || this.done) return;
    const now=this.context.currentTime;
    if (!enabled && this.playing) {
      this.offset+=now-this.started;
      this.playing=false;
      this.stop();
    }
    if (!enabled || !this.buffers || this.playing) return;
    const [line,music]=this.buffers;
    const offset=this.offset??Math.max(0,world.time-(arrival-60));
    if (offset>=line.duration+music.duration) { this.done=true;return; }
    this.offset=offset;
    this.started=now;
    this.playing=true;
    if (offset<line.duration) this.play(line,.45,now,offset);
    this.play(music,.42,now+Math.max(0,line.duration-offset),Math.max(0,offset-line.duration));
  }
}
