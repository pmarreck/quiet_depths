import {addModelParts} from './model-parts.js';
import {renderMath} from './render-math-elm.js';
import {surfaceHull} from './surface-hull.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
const fromElm = input => renderMath({operation: 'carrierModel', ...input});
const design = fromElm({kind: 'carrier'});
const phantom = fromElm({kind: 'jet', phantom: true});
const skyhawk = fromElm({kind: 'jet', phantom: false});

/** @param {Three} T @param {boolean} isPhantom @returns {import('./vendor/three.module.js').Group} */
export function periodJet(T, isPhantom) {
  const model = isPhantom ? phantom : skyhawk;
  const jet = new T.Group();
  jet.name = model.name;
  addModelParts(T, jet, model.parts);
  return jet;
}

/** @param {Three} T */
export const carrierFighter = T => periodJet(T, true);

/** @param {Three} T @returns {import('./vendor/three.module.js').Group} */
export function makeCarrier(T) {
  const root = new T.Group(), body = new T.Group(), lights = new T.Group();
  root.add(body, lights);
  root.userData.body = body;
  root.userData.lights = lights;
  const hull = new T.Mesh(surfaceHull(T, 'carrier'), new T.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: .86, metalness: .15,
  }));
  body.add(hull);
  root.userData.hull = hull;
  addModelParts(T, body, design.body);
  addModelParts(T, lights, design.lights, color => new T.MeshBasicMaterial({color, toneMapped: false}));
  const parked = new T.Group();
  body.add(parked);
  for (const location of design.parked) {
    const fighter = carrierFighter(T);
    fighter.position.set(...location);
    fighter.rotation.y = design.parkedYaw;
    parked.add(fighter);
  }
  root.userData.parked = parked;
  return root;
}
