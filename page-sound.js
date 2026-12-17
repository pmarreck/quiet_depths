import {SoundSystem} from './audio.js';

const preferenceKey='quiet-depths-sound-preference-v1';

/**
 * @param {HTMLElement} node
 * @param {ConstructorParameters<typeof SoundSystem>[0]} patrol
 * @param {ConstructorParameters<typeof SoundSystem>[1]} context
 */
export function mountSoundToggle(node,patrol,context) {
  const soundToggle=globalThis.Elm.SoundToggle.init({node});
  /** @type {import('./audio.js').AudioStatus|null} */
  let audioStatus=null;
  const sound=new SoundSystem(patrol,context,status=>{audioStatus=status;renderSound();});
  let preference;
  try{preference=localStorage.getItem(preferenceKey);}catch{ /* Storage is optional. */ }
  const touchOnly=matchMedia('(hover: none) and (pointer: coarse)').matches;
  sound.on=preference==='on'||(preference!=='off'&&!touchOnly);
  document.addEventListener('click',event=>{
    if(event.isTrusted&&!sound.ctx&&!event.target.closest?.('#sound'))sound.activate();
  },{capture:true});
  soundToggle.ports.soundOrder.subscribe(kind=>{
    if(kind!=='toggle')return;
    const enabled=sound.toggle();
    try{localStorage.setItem(preferenceKey,enabled?'on':'off');}catch{ /* Keep the session preference. */ }
    renderSound();
  });

  function renderSound(){
    const last=audioStatus?.last;
    const status=audioStatus?{context:audioStatus.context,engines:audioStatus.engines,effects:audioStatus.effects,
      last:last?{kind:last.type??null,delay:last.delay,gain:last.gain,cutoff:last.cutoff,
        currentGain:last.currentGain??null,currentCutoff:last.currentCutoff??null}:null}:null;
    soundToggle.ports.soundReading.send({on:sound.on,status});
  }
  renderSound();
  return {sound,renderSound};
}
