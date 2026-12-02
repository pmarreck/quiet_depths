import {SUB_DESIGN as design} from './page-catalog.js';
import {renderMath, renderScrewAngle} from './render-math-elm.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
const D = design;
const submarine = input => renderMath({operation:'submarineGeometry', ...input});
const layout = submarine({kind:'layout'});
const screw = submarine({kind:'screw'});

/** @param {number} angle @param {number} rpm @param {number} elapsed @param {number} [blades] @returns {number} */
export const renderedScrewAngle = (angle,rpm,elapsed,blades=D.propellerBlades) => renderScrewAngle(angle,rpm,elapsed,blades);

function indexedGeometry(T, mesh) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(mesh.positions, 3));
  geometry.setIndex(mesh.indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** @param {Three} T @returns {import('./vendor/three.module.js').BufferGeometry} */
export const screwBlade = T => indexedGeometry(T, screw);

function foil(T, span, chord, thickness, vertical = false) {
  return indexedGeometry(T, submarine({kind:'foil',span,chord,thickness,vertical}));
}

// Three is injected so the same mesh can be checked without a browser/WebGL.
/** @param {Three} T @returns {import('./vendor/three.module.js').Group} */
export function createSubmarine(T) {
  const root = new T.Group(), bodyMat = new T.MeshStandardMaterial({ color: D.hullColor, roughness: .92 }), trim = new T.MeshStandardMaterial({ color: 0x181b1e, roughness: .92 });
  const box = (parent, size, pos, mat = bodyMat) => { const m = new T.Mesh(new T.BoxGeometry(...size), mat); m.position.set(...pos); parent.add(m); return m; };
  const hull = new T.Mesh(new T.LatheGeometry(D.stations.map(p => new T.Vector2(p.radius, p.z)), 48), bodyMat);
  hull.geometry.rotateX(Math.PI / 2);
  root.add(hull);
  root.userData.hull = hull;
  box(root, [3.8, .3, 34], [0, 4.9, -1], trim);
  const sail = new T.Mesh(new T.CapsuleGeometry(D.sailRadius, D.sailBarrel, 7, 24), bodyMat);
  sail.scale.set(1, 1, D.sailStretch);
  sail.position.set(0, layout.sailY, D.bridgeZ);
  root.add(sail);
  const steel = new T.MeshStandardMaterial({ color: 0x8d9a9d, roughness: .65, metalness: .25 });
  const bridgeHatch = new T.Mesh(new T.CircleGeometry(.41, 24), trim);
  bridgeHatch.rotation.x = -Math.PI / 2;
  bridgeHatch.position.set(0, layout.bridgeHatchY, D.bridgeZ);
  root.add(bridgeHatch);
  const rail = new T.Mesh(new T.TorusGeometry(D.bridgeRailRadius, .027, 8, 32), steel);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(0, layout.bridgeRailY, D.bridgeZ);
  root.add(rail);
  for (const point of layout.posts) box(root,[.038,1.02,.038],point,steel);
  const mast = new T.Group();
  box(mast, [.16, 6, .16], [0, D.scopeEye - 3, D.scopeZ], trim);
  box(mast, [.4, .3, .2], [.12, D.scopeEye, D.scopeZ], trim);
  root.add(mast);
  root.userData.mast = mast;
  const fixedMasts = new T.Group();
  root.add(fixedMasts);
  root.userData.fixedMasts = fixedMasts;
  box(fixedMasts, [.18, 4, .18], [0, 13, -2.6], trim).name = 'snorkel';
  box(fixedMasts, [.12, 3, .12], [0, 12, -1.6], trim).name = 'aerial';
  for (const [key, y, z, span, chord] of [['foreplanes', 7, -5, 5.4, 2.7], ['aftplanes', 0, 27, 4.8, 3.3]]) {
    const pivot = new T.Group();
    pivot.position.set(0, y, z);
    for (const side of [-1, 1]) {
      const fin = new T.Mesh(foil(T, span, chord, .22), bodyMat);
      fin.position.x = side * 1.7;
      fin.scale.x = side;
      pivot.add(fin);
    }
    root.add(pivot);
    root.userData[key] = pivot;
  }
  const rudder = new T.Group(), rudderChord = 3.5, stockOffset = layout.rudderStock;
  // The stock sits forward of mid-chord. Both blades swing on the same vertical axis.
  rudder.position.z = 28 - stockOffset;
  for (const side of [-1, 1]) {
    const fin = new T.Mesh(foil(T, 3.5, rudderChord, .25, true), bodyMat);
    fin.position.set(0, side * .8, stockOffset);
    fin.scale.y = side;
    rudder.add(fin);
  }
  root.add(rudder);
  root.userData.rudder = rudder;
  for (const [z, radius] of layout.seams) {
    const seam = new T.Mesh(new T.TorusGeometry(radius,.025,4,40),trim);
    seam.position.z = z;
    root.add(seam);
  }
  for (const side of [-1,1]) for (const z of layout.vents) box(root,[.08,.18,1.3],[side*3.6,3.35,z],trim);
  for (const y of [-5.02, 5.05]) {
    const hatch = new T.Mesh(new T.CylinderGeometry(1, 1, .18, 16), bodyMat);
    if (y < 0) {
      const hinge = new T.Group();
      hinge.position.set(-1, y, 0);
      hatch.position.x = 1;
      hinge.add(hatch);
      root.add(hinge);
      root.userData.rescueHatch = hinge;
    }
    else {
      hatch.position.set(0, y, -17);
      root.add(hatch);
    }
  }
  const shaft = new T.Mesh(new T.CylinderGeometry(D.shaftRadius, D.shaftRadius, 3.2, 12), bodyMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 32.8;
  root.add(shaft);
  const prop = new T.Group();
  prop.position.z = D.propellerZ;
  const hub = new T.Mesh(new T.SphereGeometry(.38, 12, 8), bodyMat);
  hub.scale.z = 1.6;
  prop.add(hub);
  const bladeGeometry = screwBlade(T);
  for (const rotation of layout.blades) {
    const blade = new T.Mesh(bladeGeometry, bodyMat);
    blade.rotation.z = rotation;
    prop.add(blade);
  }
  root.add(prop);
  root.userData.prop = prop;
  root.userData.tubes = layout.tubes.map(tube => {
    const port = new T.Mesh(new T.CircleGeometry(.36,24),trim);
    port.rotation.y = Math.PI;
    port.position.set(...tube.port);
    root.add(port);
    const hinge = new T.Group();
    hinge.position.set(...tube.hinge);
    const cover = new T.Mesh(new T.CircleGeometry(.35,24),bodyMat);
    cover.rotation.y = Math.PI;
    cover.position.x = tube.coverX;
    hinge.add(cover);
    root.add(hinge);
    return hinge;
  });
  const tetherHatch = new T.Mesh(new T.CircleGeometry(.48, 20), trim);
  tetherHatch.position.set(4.65, -2, 0);
  tetherHatch.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(4.65, -2, 0).normalize());
  root.add(tetherHatch);
  root.userData.tetherHatch = tetherHatch;
  // Exposed dual-purpose mount retained on this fictional experimental refit.
  const turret = new T.Group();
  turret.position.set(0, 5.15, -16);
  const pedestal = new T.Mesh(new T.CylinderGeometry(.7, .9, .8, 12), trim);
  pedestal.position.y = .4;
  turret.add(pedestal);
  const elevation = new T.Group();
  elevation.position.y = .85;
  box(elevation, [.8, .9, .5], [0, 0, 0], trim);
  const barrel = new T.Mesh(new T.CylinderGeometry(.085, .14, 3.6, 10), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = -1.6;
  elevation.add(barrel);
  box(elevation, [1.5, 1.1, .15], [0, 0, -.5], trim);
  turret.add(elevation);
  root.add(turret);
  root.userData.gun = turret;
  root.userData.gunElevation = elevation;
  return root;
}
