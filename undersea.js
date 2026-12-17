import * as T from './vendor/three.module.js';
import {createSwimmer} from './marine-life.js';
import {swimWhale} from './whale-swim.js';
import {surfaceHull} from './surface-hull.js';
import {poseSurveyWreck} from './wrecks.js';
import {schoolFishShape} from './school-fish.js';
import {bottom, rad} from './mechanics.js';
import {floorHeights, floorSurface} from './seafloor.js';
import {advanceUndersea, renderMath} from './render-math-elm.js';

/** @typedef {Pick<object, 'time' | 'x' | 'y' | 'depth' | 'heading' | 'pitch' | 'site' | 'patrol' | 'environment' | 'operation' | 'mission'>} Seabed */
/** @typedef {import('./environment.js').Environment} Environment */
/** @typedef {(spec: {kind:string,wreck:boolean}) => T.Object3D} ShipMaker */
/** @typedef {[number,number,number]} Point */
/** @typedef {[number,number,number,number]} Ground */
/** @typedef {{scale:Point,ground:Ground}} Piece */
/** @typedef {T.Object3D & {geometry?:T.BufferGeometry,material?:T.Material|T.Material[],isInstancedMesh?:boolean,dispose?:()=>void}} Disposable */

const beatPhases = renderMath({operation: 'underseaPhases'});
/** @param {number} color */
const material = color => new T.MeshStandardMaterial({color, roughness: .72});
const up = new T.Vector3(0, 1, 0), groundNormal = new T.Vector3();
const shallowReefLimit = -6;

/** Test the model's whole grounded footprint after applying the chart slope. */
function submergedReefPiece(object) {
  return new T.Box3().setFromObject(object).max.y < shallowReefLimit;
}

/** @param {T.Object3D} root */
function disposeReefPiece(root) {
  root.traverse(node => {
    const object = /** @type {Disposable} */ (node);
    object.geometry?.dispose();
    if (object.isInstancedMesh) object.dispose?.();
    if (object.material) for (const paint of Array.isArray(object.material) ? object.material : [object.material]) paint.dispose();
  });
}

/** @param {number | undefined} seed @param {T.Object3D} object @param {Ground} location */
function groundOnChart(seed, object, [x, north, yaw, lift]) {
  const {height, slopeX, slopeZ} = floorSurface(x, north, seed);
  groundNormal.set(-slopeX, 1, -slopeZ).normalize();
  object.position.set(x, height, -north).addScaledVector(groundNormal, lift);
  object.quaternion.setFromUnitVectors(up, groundNormal);
  object.rotateY(yaw);
}

/** @param {T.Object3D} group @param {Point} size @param {Point} position @param {T.Material} paint */
function ellipsoid(group, size, position, paint) {
  const mesh = new T.Mesh(new T.SphereGeometry(1, 12, 8), paint);
  mesh.scale.set(...size);
  mesh.position.set(...position);
  group.add(mesh);
}

function diver() {
  const group = new T.Group(), suit = material(0x18292e), tank = material(0xd1b95e), skin = material(0xbd9b7d);
  ellipsoid(group, [.23, .24, .7], [0, 0, 0], suit);
  ellipsoid(group, [.2, .2, .22], [0, 0, -.85], skin);
  ellipsoid(group, [.18, .2, .5], [0, .25, 0], tank);
  const mask = new T.Mesh(new T.BoxGeometry(.3, .15, .08), material(0x9be8e0));
  mask.position.set(0, .03, -1.04);
  group.add(mask);
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(side * .17, 0, .5);
    ellipsoid(leg, [.11, .12, .4], [0, 0, .25], suit);
    const foot = new T.Mesh(new T.BoxGeometry(.22, .06, .5), tank);
    foot.position.z = .7;
    leg.add(foot);
    group.add(leg);
    legs.push(leg);
    ellipsoid(group, [.08, .09, .48], [side * .35, 0, -.2], suit);
  }
  const passenger = new T.Group();
  ellipsoid(passenger, [.22, .22, .65], [0, -.5, 0], material(0xba8e59));
  ellipsoid(passenger, [.19, .19, .22], [0, -.5, -.8], skin);
  group.add(passenger);
  group.userData.passenger = passenger;
  group.userData.legs = legs;
  return group;
}

function launch() {
  const group = new T.Group();
  group.add(new T.Mesh(surfaceHull(T, 'launch'), new T.MeshStandardMaterial({vertexColors: true, roughness: .82})));
  for (const z of [-1, .45, 1.4]) {
    const seat = new T.Mesh(new T.BoxGeometry(1.7, .1, .32), material(0x805e47));
    seat.position.set(0, .37, z);
    group.add(seat);
  }
  ellipsoid(group, [.27, .54, .28], [-.3, .86, -1], material(0xd5b67e));
  const jacket = material(0xd87944), skin = material(0xbd9b7d);
  group.userData.passengers = [[.3, .45], [-.3, 1.4]].map(([x, z]) => {
    const seat = new T.Group();
    ellipsoid(seat, [.27, .33, .23], [x, .76, z], jacket);
    ellipsoid(seat, [.16, .19, .16], [x, 1.14, z], skin);
    seat.visible = false;
    group.add(seat);
    return seat;
  });
  group.visible = false;
  return group;
}

export class UnderseaLife {
  /** @type {Seabed | null} */
  lastState = null;
  /** @type {number | null} */
  lastTime = null;
  /** @type {T.Object3D | null} */
  site = null;
  root = new T.Group();
  staticRoot = new T.Group();
  anchor = {x: 0, y: 0};
  swimClock = {value: 0};
  dummy = new T.Object3D();
  fishTracks = new Float64Array(beatPhases.length * 5);
  rememberFish = false;
  floor = floorHeights();
  swimCeiling = 0;

  /** @param {T.Object3D} scene @param {() => T.Group} makeSub @param {ShipMaker} makeShip */
  constructor(scene, makeSub, makeShip) {
    this.makeSub = makeSub;
    this.makeShip = makeShip;
    scene.add(this.root);
    const shape = schoolFishShape(), fishGeometry = new T.BufferGeometry();
    fishGeometry.setAttribute('position', new T.Float32BufferAttribute(shape.positions, 3));
    fishGeometry.setAttribute('color', new T.Float32BufferAttribute(shape.colors, 3));
    fishGeometry.setIndex(shape.indices);
    fishGeometry.computeVertexNormals();
    fishGeometry.setAttribute('beatPhase', new T.InstancedBufferAttribute(Float32Array.from(beatPhases), 1));
    const fishSkin = new T.MeshStandardMaterial({vertexColors: true, roughness: .62, side: T.DoubleSide});
    fishSkin.onBeforeCompile = shader => {
      shader.uniforms.swimClock = this.swimClock;
      shader.vertexShader = 'uniform float swimClock; attribute float beatPhase;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x += .18 * smoothstep(-.1,1.,position.z) * sin(swimClock*6. + beatPhase - position.z*2.8);');
    };
    this.fish = new T.InstancedMesh(fishGeometry, fishSkin, beatPhases.length);
    this.fish.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.fish.frustumCulled = false;
    this.animals = Array.from({length: 4}, (_, i) => createSwimmer(T, i === 3));
    this.divers = Array.from({length: 3}, () => diver());
    this.launch = launch();
    this.root.add(this.fish, ...this.animals, ...this.divers, this.launch, this.staticRoot);
  }

  /** @param {Seabed} s */
  reset(s) {
    for (const child of [...this.staticRoot.children]) {
      disposeReefPiece(child);
      this.staticRoot.remove(child);
    }
    this.site = null;
    this.lastTime = null;
    this.anchor = {x: s.site?.x ?? s.x, y: s.site?.y ?? s.y};
    this.lastState = s;
    this.floor = floorHeights(s.environment?.chartSeed);
    if (s.site) {
      const {kind, x, y, depth, heading} = s.site;
      this.site = kind === 'sub' ? this.makeSub() : this.makeShip({kind: kind === 'wreck' ? 'merchant' : 'fishing', wreck: kind === 'wreck'});
      this.site.position.set(x, -depth, -y);
      if (kind === 'wreck') poseSurveyWreck(this.site, rad(heading));
      else this.site.rotation.set(.04, -rad(heading), .18);
      this.staticRoot.add(this.site);
      if (kind !== 'surface') {
        const rust = material(0x705343);
        this.site.traverse(node => {
          const mesh = /** @type {T.Mesh} */ (node);
          if (mesh.isMesh) mesh.material = rust;
        });
      }
      if (kind === 'wreck') {
        const chest = new T.Mesh(new T.BoxGeometry(2, 1.5, 1.4), material(0xa18b53));
        chest.position.set(6, -1, 4);
        this.site.add(chest);
      }
    }
    this.addReef(s);
  }

  /** @param {Seabed} s */
  addReef(s) {
    const layout = renderMath({operation: 'reefLayout', anchor: this.anchor, seed: s.patrol.seed, site: s.site ?? null});
    const chartSeed = s.environment?.chartSeed;
    const gravel = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), material(0x73766a), layout.patches.length * 4);
    const sponges = new T.InstancedMesh(new T.CylinderGeometry(.34, .23, 1, 8, 1, true),
      new T.MeshStandardMaterial({color: 0xa77d60, roughness: 1, side: T.DoubleSide}), layout.patches.length);
    sponges.name = 'Sponges';
    let spongeCount = 0;
    const piece = new T.Object3D();

    const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), material(0xffffff),
      layout.patches.length + layout.outcrops.length);
    rocks.name = 'Reef rocks';
    const color = new T.Color();
    // Ground the full plant before accepting any of its stems. Reuse the
    // same four shapes for both the shoreline test and the final instances.
    const plant = new T.Group();
    const kelp = layout.kelpStems.map(([height, x, y, roll]) => {
      const stem = new T.Mesh(new T.CylinderGeometry(.12, .3, height, 5), material(0x426a4f));
      stem.position.set(x, y, 0);
      stem.rotation.z = roll;
      plant.add(stem);
      const stems = new T.InstancedMesh(stem.geometry, stem.material, layout.patches.length);
      stems.name = 'Kelp';
      return stems;
    });
    let plantCount = 0;

    /** @param {T.InstancedMesh} mesh @param {number} index @param {Piece} pose */
    const instance = (mesh, index, pose) => {
      piece.scale.set(...pose.scale);
      groundOnChart(chartSeed, piece, pose.ground);
      piece.updateMatrix();
      mesh.setMatrixAt(index, piece.matrix);
    };

    for (const [index, patch] of layout.patches.entries()) {
      instance(rocks, index, patch.rock);
      rocks.setColorAt(index, color.setHex(patch.color));
      for (const [j, pose] of patch.gravel.entries()) instance(gravel, index * 4 + j, pose);
      instance(sponges, spongeCount, patch.sponge);
      // The tilted cylinder fits inside a sphere of this radius.
      if (piece.position.y + Math.hypot(.34, .5 * patch.sponge.scale[1]) < shallowReefLimit) spongeCount++;
      if (patch.kelp) {
        groundOnChart(chartSeed, plant, patch.kelp);
        if (submergedReefPiece(plant)) {
          plant.children.forEach((stem, i) => kelp[i].setMatrixAt(plantCount, stem.matrixWorld));
          plantCount++;
        }
      }
    }
    sponges.count = spongeCount;
    this.staticRoot.add(gravel);
    if (spongeCount) this.staticRoot.add(sponges);
    else disposeReefPiece(sponges);
    for (const stems of kelp) {
      stems.count = plantCount;
      if (plantCount) this.staticRoot.add(stems);
      else disposeReefPiece(stems);
    }
    for (const [i, pose] of layout.outcrops.entries()) {
      const index = layout.patches.length + i;
      instance(rocks, index, pose);
      rocks.setColorAt(index, color.setHex(0x62675c));
    }
    this.staticRoot.add(rocks);
    for (const pose of layout.octopusGround) {
      const octopus = new T.Group(), paint = material(0x9b657d);
      octopus.name = 'Octopus';
      ellipsoid(octopus, [.8, 1.1, .8], [0, .6, 0], paint);
      for (const arm of layout.octopusArms) {
        const path = new T.CatmullRomCurve3(arm.map((/** @type {Point} */ point) => new T.Vector3(...point)));
        octopus.add(new T.Mesh(new T.TubeGeometry(path, 8, .13, 4), paint));
      }
      groundOnChart(chartSeed, octopus, pose);
      if (submergedReefPiece(octopus)) this.staticRoot.add(octopus);
      else disposeReefPiece(octopus);
    }
  }

  /** @param {number} index @param {number} x @param {number} y @param {number} z @param {number} pitch @param {number} yaw @param {number} roll @param {number} length */
  writeFish(index, x, y, z, pitch, yaw, roll, length) {
    const radius = Math.max(.8, length * .9);
    const floor = this.highestFloor(x, -z, radius);
    y = Math.min(this.swimCeiling - radius, Math.max(floor + radius, y));
    if (this.rememberFish) {
      const offset = index * 5;
      this.fishTracks[offset] = x;
      this.fishTracks[offset + 1] = y;
      this.fishTracks[offset + 2] = z;
      this.fishTracks[offset + 3] = yaw;
      this.fishTracks[offset + 4] = pitch;
    }
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(pitch, yaw, roll, 'YXZ');
    if (floor + radius > y) this.dummy.scale.setScalar(0);
    else this.dummy.scale.set(.6, .7, length);
    this.dummy.updateMatrix();
    this.fish.setMatrixAt(index, this.dummy.matrix);
  }

  /** @param {number} index @param {number} x @param {number} y @param {number} z @param {number} pitch @param {number} yaw @param {number} stroke */
  writeSwimmer(index, x, y, z, pitch, yaw, stroke) {
    const animal = this.animals[index];
    const whale = index === 3;
    const verticalRoom = whale ? 3.7 : 1.45;
    const floor = this.highestFloor(x, -z, whale ? 8 : 2.5);
    y = Math.min(this.swimCeiling - verticalRoom, Math.max(floor + verticalRoom, y));
    animal.visible = floor + verticalRoom <= y;
    animal.position.set(x, y, z);
    animal.rotation.set(pitch, yaw, 0, 'YXZ');
    if (animal.userData.spine) swimWhale(animal.userData.spine, this.swimClock.value, stroke);
    else animal.userData.tail.rotation.y = stroke;
  }

  highestFloor(x, north, reach) {
    const floor = this.floor;
    return Math.max(floor(x, north), floor(x - reach, north - reach), floor(x + reach, north - reach),
      floor(x - reach, north + reach), floor(x + reach, north + reach));
  }

  /** @param {Seabed} state @param {Environment} sea */
  update(state, sea) {
    if (this.lastState !== state) this.reset(state);
    const {anchor, lastTime} = this;
    this.rememberFish = lastTime === null || state.time > lastTime;
    this.lastTime = state.time;
    this.swimClock.value = state.time;
    this.swimCeiling = -.25 - renderMath({operation: 'surfaceGeometry', kind: 'heightBound', scale: sea.waveScale});
    advanceUndersea({boat: state, anchor, previousTime: lastTime}, bottom(anchor.x, anchor.y, state.environment?.chartSeed), this);
    this.fish.instanceMatrix.needsUpdate = true;

    const rescue = renderMath({operation: 'rescuePresentation', state, sea});
    if (this.site && rescue.site) {
      this.site.position.set(rescue.site.position[0], rescue.site.position[1], rescue.site.position[2]);
      if (rescue.site.rotation) {
        const [pitch, yaw, roll] = rescue.site.rotation;
        this.site.rotation.set(pitch, yaw, roll, 'YXZ');
      }
    }
    for (const [i, group] of this.divers.entries()) {
      group.visible = rescue.diversVisible;
      const pose = rescue.divers[i];
      if (!pose) continue;
      group.position.set(pose.position[0], pose.position[1], pose.position[2]);
      group.lookAt(pose.look[0], pose.look[1], pose.look[2]);
      group.rotateY(Math.PI);
      group.userData.passenger.visible = pose.passenger;
      for (const [j, leg] of group.userData.legs.entries()) leg.rotation.x = pose.legs[j];
    }
    const launchPose = rescue.launch;
    this.launch.visible = launchPose !== null;
    if (launchPose) {
      this.launch.position.set(...launchPose.position);
      this.launch.rotation.set(...launchPose.rotation, 'YXZ');
      for (const [i, seat] of this.launch.userData.passengers.entries()) seat.visible = i < launchPose.passengers;
    }
  }
}
