import {renderMath} from './render-math-elm.js';
import {electricalStatus,extractionPrompt} from './worker-readings.ts';

/** @typedef {import('./patrol-world.ts').World} World */
/** @typedef {{kind:'slow'} | {kind:'sound',tone:'caution'|'photo'|'contact'|'damage'} | {kind:'toast'|'remember',text:string} | {kind:'arm',armed:boolean} | {kind:'ask'}} NoticeEffect */

/** @param {string} mode @param {object} facts */
const notices = (mode, facts) => renderMath({operation:'stepNotices',mode,...facts});

/** @param {World} patrol */
export function stepReadings(patrol) {
  return {
    watch:{...patrol.watchWarnings},
    electrical:electricalStatus(patrol),
    pressure:patrol.pressureAlarm,
    event:patrol.events[0],
    alert:patrol.alert,
    outsidePickup:/** @type {boolean} */ (notices('outside',{boat:patrol,home:patrol.home})),
    rescued:patrol.operation?.rescued || 0,
    holding:patrol.operation?.holding,
    route:!!patrol.route,
  };
}

/** @param {Omit<ReturnType<typeof stepReadings>,'outsidePickup'>} step */
const readings = step => ({
  battery:step.watch.battery ?? null,
  bottom:!!step.watch.bottom,
  critical:!!step.electrical?.critical,
  pressure:step.pressure,
  rescued:step.rescued,
  holding:!!step.holding,
  route:step.route,
  alert:step.alert,
});

/** @param {ReturnType<typeof stepReadings>} before @param {World} patrol @param {{armed:boolean,rate:number,lastToast:string}} page @returns {NoticeEffect[]} */
export function stepEffects(before, patrol, page) {
  const event=patrol.events[0];
  const power=electricalStatus(patrol);
  return notices('after',{
    before:readings(before),
    after:{
      readings:readings({
        watch:patrol.watchWarnings,electrical:power,pressure:patrol.pressureAlarm,event,alert:patrol.alert,
        rescued:patrol.operation?.rescued || 0,holding:patrol.operation?.holding,route:!!patrol.route,
      }),
      blackout:power.blackout,
      pickup:{outside:before.outsidePickup,mission:patrol.mission,phase:patrol.phase,boat:patrol,home:patrol.home},
      mission:patrol.mission,
      extraction:extractionPrompt(page.armed,patrol),
      showSuspicion:!!patrol.difficulty.showSuspicion,
      event:before.event!==event ? event ?? null : null,
      rate:page.rate,
      lastToast:page.lastToast,
    },
  });
}
