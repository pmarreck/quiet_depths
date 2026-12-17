import {blastCloud, animateCloud} from './blast-cloud.js';
import {periodJet} from './carrier-model.js';
import {ReliefOrdnance,reliefAircraft} from './honeypot-scene.js';
import * as T from './vendor/three.module.js';
import {screwBlade} from './submarine-model.js';
import {addModelParts} from './model-parts.js';
import {combatFrame, renderMath, writeTorpedoTrail} from './render-math-elm.js';

/** @typedef {object} World */
/** @typedef {Pick<World, 'time'|'mission'|'aircraft'|'projectiles'|'gunRounds'|'impacts'> & Parameters<typeof import('./fleet-action.js').activeVolleys>[0]} Engagement */
/** @typedef {import('./environment.js').Environment} Environment */
/** @typedef {{x:number,y:number,depth:number,time:number}} TrailPoint */
/** @typedef {T.Object3D & {geometry?:T.BufferGeometry, material?:T.Material}} Disposable */
/** @typedef {[number,number,number]} Point */

/** @param {string} kind @param {object} values */
const torpedo = (kind, values = {}) => renderMath({operation: 'torpedoPresentation', kind, ...values});
const bladeAngles = torpedo('rings');
const metadata = renderMath({operation: 'combatPresentation', kind: 'metadata'});
const bubbleOpacity = .9;

/** @param {number} color */
const material = color => new T.MeshStandardMaterial({color, roughness: .7, metalness: .2});

/** @param {T.Object3D} parent @param {T.BufferGeometry} shape @param {T.Material} paint @param {Point} location */
function addMesh(parent, shape, paint, location = [0, 0, 0]) {
  const mesh = new T.Mesh(shape, paint);
  mesh.position.set(...location);
  parent.add(mesh);
  return mesh;
}

export class CombatScene {
  root = new T.Group();
  /** @type {Map<string, T.Object3D>} */
  planes = new Map();
  /** @type {Map<string|number, T.Group>} */
  torpedoes = new Map();
  /** @type {Engagement|null} */
  lastState = null;
  tracerGeometry = new T.BufferGeometry();

  /** @param {T.Object3D} scene @param {T.Texture|null} glow */
  constructor(scene, glow) {
    this.glow = glow;
    scene.add(this.root);
    this.relief=new ReliefOrdnance(T,this.root);
    this.tracerGeometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(metadata.tracerLimit * 6), 3));
    this.tracers = new T.LineSegments(this.tracerGeometry, new T.LineBasicMaterial({
      color: 0xffb867, transparent: true, opacity: .95, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
    }));
    this.root.add(this.tracers);
    this.effects = Array.from({length: metadata.impactLimit}, () => {
      const group = new T.Group(), splash = blastCloud(T), cloud = blastCloud(T);
      const flash = new T.Sprite(new T.SpriteMaterial({
        map: glow, color: 0xffb35b, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
      }));
      flash.scale.set(6, 6, 1);
      group.add(flash, splash, cloud);
      group.userData = {splash, cloud, flash};
      this.root.add(group);
      return group;
    });
    const runway = new T.Group(), plan = metadata.runway;
    addModelParts(T, runway, plan.parts, material);
    runway.position.set(plan.position[0], plan.position[1], plan.position[2]);
    runway.rotation.y = plan.yaw;
    this.root.add(runway);
  }

  /** @param {boolean} fighter */
  plane(fighter = false) {
    const jet = periodJet(T, fighter);
    const fire = new T.Sprite(new T.SpriteMaterial({map: this.glow, color: 0xff6c28, transparent: true, depthWrite: false, blending: T.AdditiveBlending}));
    fire.scale.set(7, 7, 1);
    jet.add(fire);
    jet.userData.fire = fire;
    return jet;
  }

  torpedo() {
    const group = new T.Group();
    addMesh(group, new T.CapsuleGeometry(.28, 4.6, 4, 12), material(0xaab9b6)).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) addMesh(group, new T.BoxGeometry(1, .08, .7), material(0x253b3d), [side * .45, 0, 2.1]);
    const metal = material(0x9c9074), blade = screwBlade(T);
    addMesh(group, new T.CylinderGeometry(.075, .075, .44, 10), metal, [0, 0, 2.65]).rotation.x = Math.PI / 2;
    const screws = [1, -1].map((hand, index) => {
      const rotor = new T.Group();
      rotor.position.z = 2.61 + index * .18;
      rotor.scale.set(.17, .17, hand * .17);
      rotor.rotation.z = index * Math.PI / bladeAngles.length;
      for (const rotation of bladeAngles) addMesh(rotor, blade, metal).rotation.z = rotation;
      group.add(rotor);
      return rotor;
    });
    const wake = this.trailPoints(80, 4, 0xe3f0e8, .8);
    const bubbles = this.trailPoints(240, 2, 0xd5f0ef, bubbleOpacity);
    const shell = new T.MeshBasicMaterial({color: 0xa1d2c9, transparent: true, opacity: 0, depthWrite: false});
    // A grazing view catches more of the shell. The center stays almost clear.
    shell.onBeforeCompile = shader => {
      shader.vertexShader = 'varying float facing;\n' + shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nfacing = abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));');
      shader.fragmentShader = 'varying float facing;\n' + shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a *= .18 + .82 * pow(1. - clamp(facing, 0., 1.), 1.4);');
    };
    const ring = addMesh(group, new T.SphereGeometry(1, 48, 32), shell);
    group.userData = {wake, bubbles, ring, screws};
    return group;
  }

  /** @param {number} count @param {number} size @param {number} color @param {number} opacity */
  trailPoints(count, size, color, opacity) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(count * 3), 3));
    const points = new T.Points(geometry, new T.PointsMaterial({map: this.glow, size, color, transparent: true, opacity, depthWrite: false}));
    this.root.add(points);
    return points;
  }

  /** @param {T.Object3D} group */
  dispose(group) {
    group.traverse(node => {
      const object = /** @type {Disposable} */ (node);
      object.geometry?.dispose();
      object.material?.dispose();
    });
    group.parent?.remove(group);
  }

  /** @param {T.Object3D} group */
  removeTorpedo(group) {
    this.dispose(group.userData.wake);
    this.dispose(group.userData.bubbles);
    this.dispose(group);
  }

  /** @param {T.Object3D} group @param {TrailPoint[]} path @param {number} time @param {Environment} sea */
  updateTrail(group, path, time, sea) {
    const {wake, bubbles} = /** @type {{wake:T.Points,bubbles:T.Points}} */ (group.userData);
    const counts = writeTorpedoTrail(time, path, sea, wake.geometry.attributes.position, bubbles.geometry.attributes.position);
    for (const [points, count] of /** @type {const} */ ([[wake, counts.foam], [bubbles, counts.bubbles]])) {
      points.geometry.attributes.position.needsUpdate = true;
      points.geometry.setDrawRange(0, count);
      points.geometry.computeBoundingSphere();
    }
  }

  /** @param {Engagement} state @param {Environment} sea @param {boolean} orbiting @param {number} time */
  update(state, sea, orbiting = false, time = state.time) {
    if (this.lastState !== state) {
      for (const plane of this.planes.values()) this.dispose(plane);
      for (const projectile of this.torpedoes.values()) this.removeTorpedo(projectile);
      this.planes.clear();
      this.torpedoes.clear();
      this.lastState = state;
    }
    const frame = combatFrame({state, sea, time});
    this.updatePlanes([...frame.aircraft,...reliefAircraft(state.honeypot)], state.mission === 'big-kahuna');
    this.relief.update(state.honeypot?.shots,time);
    this.updateTorpedoes(state, sea, orbiting);
    const positions = this.tracerGeometry.attributes.position;
    for (const [index, tracer] of frame.tracers.entries()) {
      positions.setXYZ(index * 2, tracer[0], tracer[1], tracer[2]);
      positions.setXYZ(index * 2 + 1, tracer[3], tracer[4], tracer[5]);
    }
    positions.needsUpdate = true;
    this.tracerGeometry.setDrawRange(0, frame.tracers.length * 2);
    this.tracerGeometry.computeBoundingSphere();
    this.updateImpacts(frame.impacts);
  }

  /** @param {{id:string,position:Point,yaw:number,roll:number,onFire:boolean,fighter?:boolean,friendly?:boolean}[]} planes @param {boolean} fighters */
  updatePlanes(planes, fighters) {
    const live = new Set();
    for (const actor of planes) {
      live.add(actor.id);
      let model = this.planes.get(actor.id);
      if (!model) {
        model = this.plane(actor.fighter??fighters);
        if (actor.friendly) {
          addMesh(model,new T.BoxGeometry(9,.16,1.1),material(0x658caf),[0,.8,2]);
          if (!actor.fighter) model.scale.setScalar(1.42);
        }
        this.planes.set(actor.id, model);
        this.root.add(model);
      }
      model.position.set(...actor.position);
      model.rotation.set(0, actor.yaw, actor.roll, 'YXZ');
      model.userData.fire.visible = actor.onFire;
    }
    for (const [id, model] of this.planes) {
      if (live.has(id)) continue;
      this.dispose(model);
      this.planes.delete(id);
    }
  }

  /** @param {Engagement} state @param {Environment} sea @param {boolean} orbiting */
  updateTorpedoes(state, sea, orbiting) {
    const volleys = torpedo('volleys', {state, time: state.time});
    const ids = new Set();
    for (const projectile of [...state.projectiles, ...volleys]) {
      ids.add(projectile.id);
      let model = this.torpedoes.get(projectile.id);
      if (!model) {
        model = this.torpedo();
        this.torpedoes.set(projectile.id, model);
        this.root.add(model);
      }
      const {age, pingAge, heading, pitch, path} = projectile;
      const {ring, screws: [front, rear], lastAge} = model.userData;
      const pose = torpedo('pose', {age, pingAge, heading, angle: front.rotation.z, elapsed: age - (lastAge ?? age), orbiting});
      model.position.set(projectile.x, -projectile.depth, -projectile.y);
      model.rotation.set(pitch, pose.yaw, 0, 'YXZ');
      front.rotation.z = pose.front;
      rear.rotation.z = pose.rear;
      model.userData.lastAge = age;
      ring.visible = !!pose.ring;
      if (pose.ring) {
        ring.scale.setScalar(pose.ring.scale);
        ring.material.opacity = pose.ring.opacity;
      }
      model.userData.path = path;
      this.updateTrail(model, path, state.time, sea);
    }
    for (const [id, model] of this.torpedoes) {
      if (ids.has(id)) continue;
      model.visible = false;
      model.userData.retiredAt ??= state.time;
      const fade = torpedo('fade', {elapsed: state.time - model.userData.retiredAt});
      if (!fade) {
        this.removeTorpedo(model);
        this.torpedoes.delete(id);
        continue;
      }
      model.userData.wake.material.opacity = .8 * fade;
      model.userData.bubbles.material.opacity = bubbleOpacity * fade;
      this.updateTrail(model, model.userData.path, state.time, sea);
    }
  }

  /** @param {{id:number, position:Point, age:number, extent:number, ignite:boolean, showCloud:boolean, depth:number, splashAge:number, splashExtent:number, showSplash:boolean, showFlash:boolean, flashColor:number, flashScale:number, flashOpacity:number}[]} poses */
  updateImpacts(poses) {
    for (const [i, group] of this.effects.entries()) {
      const pose = poses[i];
      group.visible = !!pose;
      if (!pose) continue;
      const {splash, cloud, flash} = group.userData;
      group.position.set(...pose.position);
      animateCloud(cloud, pose.age, pose.extent, false, pose.id, pose.ignite);
      cloud.visible &&= pose.showCloud;
      splash.position.y = pose.depth;
      animateCloud(splash, pose.splashAge, pose.splashExtent, true, pose.id);
      splash.visible &&= pose.showSplash;
      flash.visible = pose.showFlash;
      flash.material.color.setHex(pose.flashColor);
      flash.scale.setScalar(pose.flashScale);
      flash.material.opacity = pose.flashOpacity;
    }
  }
}
