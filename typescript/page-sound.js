import {SoundSystem} from './audio.js';

/**
 * @param {HTMLElement} node
 * @param {ConstructorParameters<typeof SoundSystem>[0]} patrol
 * @param {ConstructorParameters<typeof SoundSystem>[1]} context
 */
export function mountSoundToggle(node,patrol,context) {
  const soundToggle=globalThis.Elm.SoundToggle.init({node});
  /** @type {import('./audio.js').AudioStatus|null} */
  let audioStatus=null;
  soundToggle.ports.soundOrder.subscribe(kind=>{if(kind==='toggle'){sound.toggle();renderSound();}});
  const sound=new SoundSystem(patrol,context,status=>{audioStatus=status;renderSound();});

  function renderSound(){
    const last=audioStatus?.last;
    const status=audioStatus?{context:audioStatus.context,engines:audioStatus.engines,effects:audioStatus.effects,
      last:last?{kind:last.type??null,delay:last.delay,gain:last.gain,cutoff:last.cutoff,
        currentGain:last.currentGain??null,currentCutoff:last.currentCutoff??null}:null}:null;
    soundToggle.ports.soundReading.send({on:sound.on,status});
  }
  return {sound,renderSound};
}
