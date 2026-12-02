import { step, fireDeckGun } from './simulation.ts';
import { instruments } from './page-catalog.js';
import { canIssue, applyHelmKeys, feedActive } from './controls.js';
import { drawSonar, drawScope, drawGun, drawChart, drawHydrophones } from './page-canvas.ts';
import { stepReadings } from './step-notices.js';
export { stepReadings };
import { electricalStatus, equipmentOutput } from './worker-readings.ts';
import { frameElapsed, renderMath } from './render-math-elm.js';

/** @typedef {import('./patrol-world.ts').World} World */
/** @typedef {import('./scene.ts').OceanScene} OceanScene */
/** @typedef {import('./scene.ts').Orbit} Orbit */
/** @typedef {import('./instant-replay.js').ReplayRecorder} ReplayRecorder */
/** @typedef {import('./instant-replay.js').ReplayPlayback} ReplayPlayback */
/** @typedef {import('./instant-replay.js').Clip} ReplayClip */
/** @typedef {import('./audio.ts').SoundSystem} SoundSystem */
/** @typedef {import('./sonar-imager.ts').ImagerPaper} ImagerPaper */
/** @typedef {import('./sonar-imager.ts').Instrument} Instrument */
/** @typedef {import('./sonar-imager.ts').Profile} Profile */
/** @typedef {import('./page-canvas.ts').CanvasScene} CanvasScene */
/** @typedef {import('./elm-ports.ts').TorpedoCamera_Track} Track */
/** @typedef {import('./elm-ports.ts').TorpedoCamera_Focus} Focus */
/** @typedef {Omit<import('./elm-ports.ts').OrbitTools_FocusRequest,'id'>} FocusRequest */
/** @typedef {ReturnType<typeof stepReadings>} StepReadings */
/** @typedef {{briefing:HTMLDialogElement, viewport:HTMLElement, world:HTMLCanvasElement,
 * 'scope-overlay':HTMLCanvasElement, tactical:HTMLCanvasElement, hydrophones:HTMLElement,
 * 'hydrophone-trace':HTMLCanvasElement, 'mini-sonar':HTMLCanvasElement}} FrameNodes */
/**
 * @typedef {object} PageFrame
 * @property {World} state
 * @property {boolean} patrolStarted
 * @property {OceanScene|null} scene
 * @property {ReplayPlayback|null} replay
 * @property {boolean} paused
 * @property {number} rate
 * @property {string} view
 * @property {Set<string>} keys
 * @property {ReplayRecorder|null} recorder
 * @property {Track} follow
 * @property {Orbit|null} orbit
 * @property {number} zoom
 * @property {string} instrument
 * @property {boolean} lossSoundPlayed
 * @property {boolean} resultShown
 * @property {(input: FocusRequest) => Promise<Focus>} requestOrbitFocus
 * @property {Pick<SoundSystem,'update'|'loss'|'replayTailActive'>} sound
 * @property {FrameNodes} nodes
 * @property {() => NonNullable<Parameters<SoundSystem['update']>[1]>} context
 * @property {(rate: number) => void} setRate
 * @property {(mode: Instrument, profile: Profile) => Pick<ImagerPaper,'advance'>} currentPaper
 * @property {(prior: StepReadings) => void} stepNotices
 * @property {(error: unknown) => void} stepFailed
 * @property {() => void} exitReplay
 * @property {(clip: ReplayClip) => void} beginReplay
 * @property {() => void} showResult
 * @property {() => void} updateUI
 * @property {() => CanvasScene} canvasScene
 * @property {() => void} captureEvidence
 * @property {() => void} persist
 * @property {() => number} orbitMinimum
 */

/** @param {PageFrame} page */
export function pageLoop(page) {
    const $ = (id)=>page.nodes[id];
    let last = performance.now(), lastUI = 0, lastSave = 0, frameRequest = null, renderClock = 0, presentationSeconds = 0;
    // Accrue time for the next request while the current worker step lands.
    let shaking = false, stepping = false, unsteppedTime = 0, gunFiring = false, stepInFlight = null, clockHeld = false;
    let orbitSample = null, orbitReading = false;
    function followOrbit() {
        const camera = page.orbit, patrol = page.state, track = page.follow;
        if (page.view !== 'orbit' || !camera) {
            orbitSample = null;
            return;
        }
        camera.distance = Math.max(page.orbitMinimum(), camera.distance);
        if (track.follow === null) {
            delete camera.focus;
            orbitSample = null;
            return;
        }
        const time = patrol.time;
        if (orbitReading || orbitSample?.camera === camera && orbitSample.patrol === patrol && orbitSample.track === track && orbitSample.time === time) return;
        const reading = {
            camera,
            patrol,
            time,
            track
        };
        orbitSample = reading;
        orbitReading = true;
        void page.requestOrbitFocus({
            track,
            shots: patrol.projectiles,
            time
        }).then((result)=>{
            orbitReading = false;
            if (orbitSample !== reading || page.view !== 'orbit' || camera !== page.orbit || patrol !== page.state || track !== page.follow) return;
            page.follow = result.state;
            reading.track = result.state;
            if (result.focus) camera.focus = result.focus;
            else delete camera.focus;
        }, (error)=>{
            orbitReading = false;
            console.warn('Orbit camera focus unavailable', error);
        });
    }
    function scheduleFrame() {
        if (page.patrolStarted && frameRequest === null && !$('briefing').open) frameRequest = requestAnimationFrame(frame);
    }
    $('briefing').addEventListener('close', ()=>{
        last = performance.now();
        scheduleFrame();
    });
    function frame(now) {
        frameRequest = null;
        if (!page.patrolStarted || $('briefing').open) return;
        // A callback stamped before the briefing closed contributes zero time.
        const realDt = frameElapsed(now, last);
        last = now;
        const ctx = page.context();
        if (page.replay) {
            if (!page.scene) throw new Error('A replay requires a scene');
            const r = page.nodes.viewport.getBoundingClientRect();
            if (page.replay.advance(realDt)) {
                page.scene.resize(r.width, r.height);
                page.scene.render(page.replay.world, 'replay', 1, page.replay.cursor, page.replay.camera(), page.replay.cursor);
            } else page.exitReplay();
            scheduleFrame();
            return;
        }
        if (canIssue(page.state, ctx)) {
            applyHelmKeys(page.state, ctx, page.keys, realDt);
            const s = page.state;
            const {fire, observation, look} = renderMath({
                operation: 'framePlan', kind: 'observe', view: page.view, feed: !!feedActive(s, page.view),
                trigger: page.keys.has('KeyJ'), gunBusy: gunFiring, heading: s.heading,
                look: {scope: s.scopeAngle, drone: s.drone.heading, gun: s.gun.angle, tower: s.towerAngle, elevation: s.gun.elevation},
            });
            if (fire) {
                gunFiring = true;
                fireDeckGun(s, fire).then((fired)=>{
                    if (fired) page.setRate(1);
                }).finally(()=>{
                    gunFiring = false;
                });
            }
            if (!clockHeld) unsteppedTime += realDt * page.rate;
            if (!stepping && !clockHeld) {
                const patrol = page.state, dt = unsteppedTime;
                let sampleTime = page.state.time, prior = null;
                unsteppedTime = 0;
                stepping = true;
                stepInFlight = step(patrol, dt, {
                    timeRate: page.rate,
                    lampInView: page.scene?.lampView === page.view ? page.scene.lampSource : null,
                    beforeTicks: (s)=>{
                        prior = stepReadings(s);
                    },
                    afterTick: (s)=>{
                        const quality = equipmentOutput(s, 'sonar');
                        if (quality > 0 && !electricalStatus(s).blackout) for (const mode of instruments){
                            const profile = s.imagers[mode];
                            if (profile) page.currentPaper(mode, profile).advance(s, s.time - sampleTime, quality);
                        }
                        sampleTime = s.time;
                        page.recorder?.capture(s);
                        if (s === page.state) renderClock = s.time;
                    },
                    observation, look,
                }).then(()=>{
                    if (patrol === page.state) {
                        if (!prior) throw new Error('A completed step omitted its prior readings');
                        page.stepNotices(prior);
                    }
                }, (error)=>{
                    if (patrol === page.state && page.patrolStarted) page.stepFailed(error);
                }).finally(()=>{
                    stepping = false;
                });
            }
            presentationSeconds += realDt;
            page.sound.update(page.state, ctx);
        }
        if (page.patrolStarted && !ctx.modal && !page.paused) {
            const {ended, playLoss} = renderMath({operation: 'framePlan', kind: 'ending', status: page.state.status, lossPlayed: page.lossSoundPlayed});
            if (playLoss) {
                page.sound.loss(page.state);
                page.lossSoundPlayed = true;
            }
            const clip = page.recorder?.take(page.state.time, ended, (event)=>page.sound.replayTailActive(event));
            if (clip) {
                page.beginReplay(clip);
                scheduleFrame();
                return;
            }
            if (ended) {
                const result = renderMath({
                    operation: 'framePlan', kind: 'result', ended, cookoff: !!page.state.cookoff, visible: page.resultShown,
                    pending: !!page.recorder?.pending.length, time: page.state.time, clock: renderClock, dt: realDt,
                });
                renderClock = result.clock;
                if (result.show) page.showResult();
            }
        }
        if (String(feedActive(page.state, page.view)) !== $('world').dataset.online) page.updateUI();
        const shake = renderMath({operation: 'framePlan', kind: 'shock', shaking, amount: Number(page.state.shock), clock: renderClock});
        if (shake) {
            shaking = shake.shaking;
            page.nodes.viewport.style.setProperty('--shock-x', shake.x + 'px');
            page.nodes.viewport.style.setProperty('--shock-y', shake.y + 'px');
        }
        const r = page.nodes.viewport.getBoundingClientRect();
        followOrbit();
        if (page.scene && feedActive(page.state, page.view)) {
            page.scene.resize(r.width, r.height);
            page.scene.render(page.state, page.view, page.zoom, renderClock, page.orbit, presentationSeconds);
        }
        const canvasView = page.canvasScene();
        if (page.view === 'scope' && feedActive(page.state, 'scope')) drawScope($('scope-overlay'), canvasView);
        if (page.view === 'gun' && feedActive(page.state, 'gun')) drawGun($('scope-overlay'));
        if (page.view === 'sonar') {
            drawSonar($('tactical'), false, renderClock, canvasView);
            if (page.instrument === 'bearings' && !$('hydrophones').hidden) drawHydrophones($('hydrophone-trace'), renderClock, canvasView);
        }
        if (page.view === 'chart') drawChart($('tactical'), canvasView);
        drawSonar($('mini-sonar'), true, renderClock, canvasView);
        page.captureEvidence();
        const refresh = renderMath({
            operation: 'framePlan', kind: 'refresh', time: now, lastUi: lastUI, lastSave, modal: !!ctx.modal,
        });
        if (refresh.ui) {
            page.updateUI();
            page.sound.update();
            lastUI = now;
        }
        if (refresh.save && !page.paused) {
            page.persist();
            lastSave = now;
        }
        scheduleFrame();
    }
    return {
        suspend () {
            if (frameRequest !== null) {
                cancelAnimationFrame(frameRequest);
                frameRequest = null;
            }
        },
        resetClock () {
            last = performance.now();
        },
        resetPatrolClock (time) {
            renderClock = time;
            unsteppedTime = 0;
        },
        get presentationSeconds () {
            return presentationSeconds;
        },
        testClock: {
            // Resolve after the pending step and its notices have landed.
            hold () {
                clockHeld = true;
                return Promise.resolve(stepInFlight).then(()=>page.state.time, ()=>page.state.time);
            },
            release () {
                clockHeld = false;
                return page.state.time;
            }
        }
    };
}
