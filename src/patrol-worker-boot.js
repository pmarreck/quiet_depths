import {elmSimulation,workerTransport} from './elm-simulation.js';
import {nativeMathProvider,providerSimulation} from './math-provider.js';
import {defaultMathProvider} from './game-math.js';

/**
 * @param {ReturnType<typeof import('./play-recording.js').playRecorder>|null} playRecording
 * @param {(text: string) => void} toast
 */
export async function startPatrolWorker(playRecording,toast) {
  const active=await openWorker(defaultMathProvider,playRecording,toast);
  if(active.mathProvider!==defaultMathProvider)throw new Error('The game loaded the wrong math worker');
  return providerSimulation(defaultMathProvider,id=>id===defaultMathProvider?active
    :id===nativeMathProvider?openWorker(nativeMathProvider,playRecording,toast):null);
}

async function openWorker(provider,playRecording,toast) {
  const worker=provider===nativeMathProvider?new Worker('sim-worker.js'):new Worker('sim-worker-core-math.js');
  /** @type {Promise<never>} */
  const failed=new Promise((_,reject)=>{
    worker.addEventListener('error',event=>reject(new Error(event.message||'the worker did not load')),{once:true});
  });
  // A field the page writes outside the orders would be lost.
  try{
    return await Promise.race([elmSimulation(workerTransport(worker),{reports:playRecording??undefined,
      onStray:fields=>console.warn('Elm simulation: the page wrote '+fields.join(', ')+', which only the simulation changes; the write is lost.')}),failed]);
  }catch(error){
    worker.terminate();
    toast('The patrol could not start. Reload to try again.');
    throw error;
  }
}
