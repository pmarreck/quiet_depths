import {readingsOf} from './worker-readings.js';
import {renderMath} from './render-math-elm.js';

/** @param {object} patrol */
export const seriousRepairs=patrol=>readingsOf(patrol).alert.seriousRepairs;

/** @param {AudioContext} context @param {AudioNode} output @param {boolean} quiet */
export function redAlertSound(context,output,quiet){
  const time=context.currentTime,filter=context.createBiquadFilter(),gain=context.createGain();
  const horn=renderMath({operation:'alarmSound',time,quiet:!!quiet});
  filter.type='lowpass';
  filter.frequency.value=horn.filter;
  filter.Q.value=horn.resonance;
  filter.connect(gain).connect(output);
  gain.gain.setValueAtTime(horn.floor,time);
  gain.gain.linearRampToValueAtTime(horn.peak,horn.rise);
  gain.gain.setValueAtTime(horn.peak,horn.hold);
  gain.gain.exponentialRampToValueAtTime(horn.floor,horn.release);
  for(const voice of horn.voices){
    const oscillator=context.createOscillator();
    oscillator.type=voice.wave;
    oscillator.frequency.setValueAtTime(voice.start,time);
    oscillator.frequency.linearRampToValueAtTime(voice.end,horn.sweep);
    oscillator.connect(filter);
    oscillator.start(time);
    oscillator.stop(horn.stop);
  }
}
