// Pointer input on the station: dragging the periscope, the tower camera and the gun; panning
// the chart and clicking it (a waypoint, or the recon square while it is being placed);
// orbiting the camera; steering the drone by drag or by touch; zooming by wheel or two fingers;
// scrolling the sonar paper; and the helm's step buttons, which act while held. Moved from
// app.js (stage 3 of "app.js to strict TypeScript, in stages", docs/plan_context/
// simulation-to-elm.md). The page hands in what these read and do (PointerPage).
import {bindTwoFinger} from './view-gestures.ts';
import {applyHelmKeys, canIssue, chartWorldAt, feedActive, orbitDrag, panChart, steerDrone, wrapHeading, zoomChart} from './controls.ts';
import {clamp} from './mechanics.ts';
import {SONAR_RANGES} from './ui.ts';

// The live patrol as the order helpers take it, so this follows them when they are typed
// against the page's world.
type Live = Parameters<typeof steerDrone>[0];
type Context = Parameters<typeof steerDrone>[1];
type Point = {x: number; y: number};
export type PointerChart = Parameters<typeof panChart>[0] & {reconArea: (Point & {size: number}) | null};

export interface PointerPage {
  viewport: HTMLElement;
  world(): Live;
  context(): Context;
  view(): string;
  instrument(): string;
  // The optical zoom of the scope, tower or gun now.
  zoom(): number;
  chart(): PointerChart;
  orbit(): {yaw: number; pitch: number};
  sonarRange(): number;
  setSonarRange(range: number): void;
  replaying(): boolean;
  pilotEnabled(): boolean;
  // Whether the layout is the compact one, where a mouse drag steers the drone.
  compact(): boolean;
  // Whether the 3D scene exists (WebGL may be unavailable).
  hasScene(): boolean;
  reconFootprint(): number;
  placingRecon(): boolean;
  endReconPlacement(): void;
  held: {press(source: string, key: string): void; release(source: string): void};
  changeZoom(factor: number): void;
  zoomOrbit(factor: number): void;
  paper(): {height: number; scrollRows(rows: number): void};
  openDrawer(name: string): void;
  toast(text: string): void;
  updateUI(): void;
}

type Drag = {pointer: number | string; x: number; y: number; startX: number; startY: number; moved: boolean};
// Controls inside the viewport keep their own pointer and wheel behavior.
const isDragControl = (target: EventTarget | null) => (target as Element).closest('button,input,select,.photo-card,.order-sheet');
const keyButton = (target: EventTarget | null) => (target as Element).closest?.('[data-key]') as HTMLButtonElement | null | undefined;

export function pagePointer(page: PointerPage) {
  const vp = page.viewport;
  let drag: Drag | null = null, sonarZoomDelta = 0;
  const can = () => canIssue(page.world(), page.context());

  // A step that acts while held, wherever it is drawn (the fixed helm's are Elm's): it captures
  // the pointer, so a thumb sliding off still holds it.
  document.addEventListener('pointerdown', e => {
    const button = keyButton(e.target);
    if (!button || button.disabled) return;
    e.preventDefault(); e.stopPropagation();
    const key = button.dataset.key as string;
    if (!can() || key !== 'KeyJ' && !page.pilotEnabled()) return;
    button.setPointerCapture(e.pointerId); page.held.press('touch:' + e.pointerId, key);
    applyHelmKeys(page.world(), page.context(), new Set([key]), .12); button.classList.add('held'); page.updateUI();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) document.addEventListener(type, e => {
    const button = keyButton(e.target);
    if (!button) return;
    page.held.release('touch:' + e.pointerId); button.classList.remove('held');
  });

  function zoomStation(factor: number, x: number, y: number) {
    const view = page.view();
    if (view === 'orbit') { page.zoomOrbit(1 / factor); return; }
    if (view === 'chart') { const r = vp.getBoundingClientRect(); zoomChart(page.chart(), factor, x - r.left, y - r.top, r.width, r.height, page.world()); page.updateUI(); return; }
    if (view === 'sonar' && page.instrument() === 'bearings') {
      sonarZoomDelta += Math.log(factor);
      const steps = Math.trunc(sonarZoomDelta / .17);
      if (steps) {
        const index = SONAR_RANGES.indexOf(page.sonarRange());
        page.setSonarRange(SONAR_RANGES[clamp(index - steps, 0, SONAR_RANGES.length - 1)] as number); sonarZoomDelta -= steps * .17; page.updateUI();
      }
    } else if (['scope', 'tower', 'gun'].includes(view)) page.changeZoom(factor);
  }
  function scrollPaper(pixels: number) {
    const paper = page.paper(), height = vp.getBoundingClientRect().height;
    paper.scrollRows(pixels * paper.height / Math.max(1, height - 95)); page.updateUI();
  }
  const viewGesture = bindTwoFinger(vp, () => !page.replaying() && (['scope', 'tower', 'gun', 'chart', 'orbit'].includes(page.view()) || page.view() === 'sonar' && page.instrument() !== 'painter'),
    () => { drag = null; sonarZoomDelta = 0; }, g => {
      if (page.view() === 'sonar' && page.instrument() === 'scribbler') { if (g.kind === 'scroll') scrollPaper(g.scroll); }
      else zoomStation(g.factor, g.x, g.y);
    });
  const canSteerDrone = () => page.hasScene() && page.pilotEnabled() && can();
  function beginViewDrag(pointer: number | string, x: number, y: number) { drag = {pointer, x, y, startX: x, startY: y, moved: false}; }
  function steerFromDrag(d: Drag, x: number, y: number) {
    const {moved, startX, startY} = d;
    if (!moved && Math.hypot(x - startX, y - startY) <= 6) return;
    steerDrone(page.world(), page.context(), x - (moved ? d.x : startX), y - (moved ? d.y : startY));
    d.x = x; d.y = y; d.moved = true;
  }
  vp.addEventListener('pointerdown', e => {
    if (viewGesture() || drag || isDragControl(e.target)) return;
    const view = page.view();
    if (view === 'drone') {
      if (e.pointerType === 'touch' || !page.compact() || !canSteerDrone()) return;
    } else if (!['chart', 'orbit'].includes(view) && (!['scope', 'tower', 'gun'].includes(view) || !feedActive(page.world(), view) || !can())) return;
    e.preventDefault(); beginViewDrag(e.pointerId, e.clientX, e.clientY); vp.setPointerCapture(e.pointerId);
  });
  vp.addEventListener('pointermove', e => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const view = page.view();
    if (view === 'drone') { steerFromDrag(drag, e.clientX, e.clientY); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) drag.moved = true;
    const s = page.world();
    if (view === 'orbit') orbitDrag(page.orbit(), dx, dy);
    if (view === 'scope' && feedActive(s, 'scope') && can()) { s.scopeSteerBearing = null; s.scopeAngle = wrapHeading(s.scopeAngle + dx * .16 / page.zoom()); }
    if (view === 'tower' && feedActive(s, 'tower') && can()) { s.towerAngle = wrapHeading(s.towerAngle + dx * .16 / page.zoom()); s.towerPitch = clamp(s.towerPitch - dy * .003 / page.zoom(), -1.45, .75); }
    if (view === 'gun' && feedActive(s, 'gun') && can()) { s.gun.angle = wrapHeading(s.gun.angle + dx * .12 / page.zoom()); s.gun.elevation = clamp(s.gun.elevation - dy * .12 / page.zoom(), -15, 85); }
    if (view === 'chart' && drag.moved) { const r = vp.getBoundingClientRect(); panChart(page.chart(), dx, dy, r.width, r.height, s); }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  vp.addEventListener('pointerup', e => {
    if (drag?.pointer !== e.pointerId) return;
    if (drag && page.view() === 'chart' && !drag.moved && can()) {
      const r = vp.getBoundingClientRect(), point = chartWorldAt(page.chart(), e.clientX - r.left, e.clientY - r.top, r.width, r.height, page.world());
      if (page.placingRecon()) {
        page.chart().reconArea = {...point, size: page.reconFootprint()}; page.endReconPlacement(); page.openDrawer('recon');
        page.toast(page.chart().reconArea!.size / 1000 + ' km search square placed. Review conditions and request the pass.');
      } else {
        const s = page.world();
        s.scopeSteerBearing = null; s.route = point; s.targetSpeed = Math.max(4, s.targetSpeed); s.silent = false;
        page.toast('Waypoint plotted. Holding requested depth.');
      }
    }
    drag = null; page.updateUI();
  });
  for (const type of ['pointercancel', 'lostpointercapture'] as const) vp.addEventListener(type, e => { if (drag?.pointer === e.pointerId) drag = null; });
  // Touch events follow the initiating finger even when the browser does not deliver a
  // captured pointer stream to the live view.
  vp.addEventListener('touchstart', e => {
    if (page.view() !== 'drone' || drag || isDragControl(e.target) || !canSteerDrone()) return;
    const touch = e.changedTouches[0] as Touch;
    e.preventDefault(); beginViewDrag(`touch:${touch.identifier}`, touch.clientX, touch.clientY);
  }, {passive: false});
  vp.addEventListener('touchmove', e => {
    const d = drag;
    if (page.view() !== 'drone' || !d) return;
    const touch = Array.from(e.changedTouches).find(t => `touch:${t.identifier}` === d.pointer);
    if (!touch) return;
    e.preventDefault(); steerFromDrag(d, touch.clientX, touch.clientY);
  }, {passive: false});
  for (const type of ['touchend', 'touchcancel'] as const) vp.addEventListener(type, e => {
    const d = drag;
    if (d && Array.from(e.changedTouches).some(t => `touch:${t.identifier}` === d.pointer)) { drag = null; page.updateUI(); }
  });
  vp.addEventListener('wheel', e => {
    if (isDragControl(e.target)) return;
    const view = page.view(), instrument = page.instrument();
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vp.clientHeight : 1);
    if (view === 'sonar' && instrument === 'scribbler') { e.preventDefault(); scrollPaper(dy); return; }
    if (['chart', 'orbit', 'scope', 'tower', 'gun'].includes(view) || view === 'sonar' && instrument === 'bearings') {
      e.preventDefault(); const sensitivity = view === 'orbit' ? .001 : view === 'chart' ? .0015 : .002;
      zoomStation(Math.exp(-dy * sensitivity), e.clientX, e.clientY);
    }
  }, {passive: false});

  return {
    // A drag in progress ends (the patrol paused, a replay began, the window resized).
    cancelDrag() { drag = null; },
    // The sonar range was set directly, so a partial wheel or pinch step starts over.
    resetSonarZoom() { sonarZoomDelta = 0; },
  };
}
