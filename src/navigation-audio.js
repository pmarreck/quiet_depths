import {renderMath} from './render-math-elm.js';

export class NavigationAudio {
  previous=null;
  patrol=null;

  update(patrol,sea,running,context,destination) {
    const previous=this.patrol===patrol?this.previous:null;
    this.patrol=patrol;
    this.previous=patrol.time;
    if(!running||previous===null||patrol.time<=previous)return;
    const effects=renderMath({operation:'navigationAids',kind:'sounds',previous,time:patrol.time,observer:patrol,sea});
    for(const effect of effects)this.play(effect,context,destination);
  }

  play(effect,context,destination) {
    const bell=effect.kind==='bell', t=context.currentTime;
    const mix=context.createGain(), pan=context.createStereoPanner();
    mix.gain.value=effect.gain*(bell ? .115 : .18);
    pan.pan.value=effect.pan;
    mix.connect(pan).connect(destination);
    const harmonics=bell?[[480,.48,.95],[912,.25,.50],[1285,.19,.33],[1920,.08,.20]]:
      [[119,.50,2.4],[238,.29,2.4],[356,.14,2.25],[480,.06,1.93]];
    let active=harmonics.length;
    for(const [frequency,volume,duration] of harmonics){
      const source=context.createOscillator(), level=context.createGain();
      source.frequency.value=frequency;
      level.gain.setValueAtTime(.0001,t);
      level.gain.exponentialRampToValueAtTime(volume,t+(bell ? .018 : .25));
      if(!bell)level.gain.setValueAtTime(volume*.72,t+duration*.68);
      level.gain.exponentialRampToValueAtTime(.0001,t+duration);
      source.connect(level).connect(mix);
      source.onended=()=>{
        source.disconnect();level.disconnect();
        if(--active===0){mix.disconnect();pan.disconnect();}
      };
      source.start(t);
      source.stop(t+duration+.02);
    }
  }
}
