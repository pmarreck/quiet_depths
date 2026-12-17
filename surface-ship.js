import {addModelParts} from './model-parts.js';
import {renderMath} from './render-math-elm.js';
import {surfaceHull} from './surface-hull.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
/** @typedef {Exclude<import('./surface-hull.js').HullClass, 'carrier' | 'launch'>} Class */

const classes = new Set(renderMath({operation: 'surfaceShipModel', kind: 'classes'}));

/** @param {string} kind @returns {kind is Class} */
export const isShipClass = kind => classes.has(kind);

/** @param {Three} T @param {Class} kind @returns {import('./vendor/three.module.js').Group} */
export function surfaceShip(T, kind) {
  const design = renderMath({operation: 'surfaceShipModel', kind: 'model', class: kind});
  const root = new T.Group(), body = new T.Group(), lights = new T.Group();
  root.add(body, lights);
  root.userData.body = body;
  root.userData.lights = lights;
  root.scale.setScalar(design.scale);
  const hull = new T.Mesh(surfaceHull(T, kind), new T.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: .83, metalness: .15,
  }));
  hull.name = 'hull';
  body.add(hull);
  root.userData.hull = hull;
  const parts = addModelParts(T, body, design.parts);
  if (kind === 'sailboat') {
    const rig = new T.Group();
    rig.position.z = -1;
    body.add(rig);
    for (const piece of parts.filter(part => ['boom','mainsail','jib'].includes(part.name))) {
      rig.attach(piece);
    }
    root.userData.sails = rig;
  }
  root.userData.mast = parts.find(mesh => mesh.name === 'signal mast');
  root.userData.signalAt = [...design.signalAt];
  root.userData.flagAt = [...design.flagAt];
  root.userData.bridgeAt = [...design.bridgeAt];
  root.userData.navigation = design.navigation;
  return root;
}
