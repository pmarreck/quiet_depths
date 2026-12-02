import {deformWreckSkin, renderMath} from './render-math-elm.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
/** @typedef {import('./vendor/three.module.js').Object3D} RenderObject */
const wreck = input => renderMath({operation:'wreckPresentation', ...input});

/** @param {RenderObject} model @param {number} heading */
export function poseSurveyWreck(model, heading) {
  const pose = wreck({kind:'pose', heading});
  model.scale.setScalar(pose.scale);
  model.rotation.set(...pose.rotation, 'YXZ');
}

/** @param {Three} T @param {RenderObject} model @param {boolean} sub */
export function damageWreck(T, model, sub) {
  const hull = model.userData.hull, skin = hull.geometry.attributes.position;
  hull.geometry.computeBoundingBox();
  const bounds = hull.geometry.boundingBox, span = (bounds.max.z - bounds.min.z) / 2;
  deformWreckSkin(skin, span, sub);
  skin.needsUpdate = true;
  hull.geometry.computeBoundingBox();
  hull.geometry.computeVertexNormals();
  hull.geometry.computeBoundingSphere();
  if (!sub) {
    for (const fitting of model.userData.body.children) {
      if (fitting === hull) continue;
      const {x, y, z} = fitting.position;
      const move = wreck({kind:'fitting',span,x,y,z,roll:fitting.rotation.z});
      fitting.position.x = move.x;
      fitting.position.y = move.y;
      fitting.rotation.z = move.roll;
    }
  }
  const details = wreck({kind:'plates',sub});
  hull.material = hull.material.clone();
  hull.material.color.setHex(details.hullColor);
  hull.material.roughness = 1;
  const parent = model.userData.body ?? model;
  const tornSteel = hull.material.clone();
  tornSteel.vertexColors = false;
  tornSteel.color.setHex(details.plateColor);
  for (const part of details.plates) {
    const plate = new T.Mesh(new T.BoxGeometry(...details.size),tornSteel);
    plate.position.set(...part.position);
    plate.rotation.set(...part.rotation);
    parent.add(plate);
  }
  if (model.userData.mast) model.userData.mast.rotation.z = details.mastRoll;
  model.userData.wreck = true;
}
