import {renderMath} from './render-math-elm.js';
import {spineBlend, whaleSpine} from './whale-swim.js';

/** @typedef {typeof import('./vendor/three.module.js')} Three */
/** @typedef {import('./vendor/three.module.js').BufferGeometry} BufferGeometry */
/** @typedef {import('./vendor/three.module.js').Material} Material */

const reefShark = renderMath({operation: 'swimmerModel', whale: false});
const humpback = renderMath({operation: 'swimmerModel', whale: true});

/** @param {Three} T @param {boolean} whale @returns {import('./vendor/three.module.js').Group} */
export function createSwimmer(T, whale) {
  const plan = whale ? humpback : reefShark;
  const root = new T.Group(), tail = whale ? new T.Bone() : new T.Group();
  root.name = plan.name;

  // Bind at body-length scale before the root receives its world scale.
  /** @type {import('./vendor/three.module.js').Skeleton | undefined} */
  let skeleton;
  if (tail instanceof T.Bone) {
    const joints = whaleSpine.map((_, i) => i === whaleSpine.length - 1 ? tail : new T.Bone());
    for (const [i, bone] of joints.entries()) {
      bone.position.z = whaleSpine[i].z - (i ? whaleSpine[i - 1].z : 0);
      (joints[i - 1] ?? root).add(bone);
    }
    root.updateMatrixWorld(true);
    skeleton = new T.Skeleton(joints);
    root.userData.spine = joints;
  } else {
    tail.position.z = .32;
    root.add(tail);
  }

  /** @param {BufferGeometry} geometry @param {Material} material @param {boolean} flex */
  function mesh(geometry, material, flex) {
    if (!flex || !skeleton) return new T.Mesh(geometry, material);
    const positions = geometry.attributes.position, indices = [], weights = [];
    for (let i = 0; i < positions.count; i++) {
      const {lower, blend} = spineBlend(positions.getZ(i));
      indices.push(lower, lower + 1, 0, 0);
      weights.push(1 - blend, blend, 0, 0);
    }
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    const body = new T.SkinnedMesh(geometry, material);
    body.bind(skeleton, new T.Matrix4());
    body.boundingSphere = new T.Sphere(new T.Vector3(), .7);
    return body;
  }

  const back = new T.Color(plan.colors[0]), belly = new T.Color(plan.colors[1]);
  const skin = new T.MeshStandardMaterial({vertexColors: true, roughness: .86, side: T.DoubleSide});
  const dark = new T.MeshStandardMaterial({color: back, roughness: .78, side: T.DoubleSide});
  const pale = new T.MeshStandardMaterial({color: belly, roughness: .82, side: T.DoubleSide});
  const ink = new T.MeshStandardMaterial({color: 0x202e34, roughness: .7});

  /** @param {{positions:number[],indices:number[],ringBlend?:number[]}} figure */
  function geometry(figure) {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(figure.positions, 3));
    shape.setIndex(figure.indices);
    if (figure.ringBlend) {
      const ring = figure.ringBlend.flatMap(weight => {
        const color = back.clone().lerp(belly, weight);
        return [color.r, color.g, color.b];
      });
      const colors = new Float32Array(figure.positions.length);
      for (let i = 0; i < colors.length; i += ring.length) colors.set(ring, i);
      shape.setAttribute('color', new T.BufferAttribute(colors, 3));
    }
    shape.computeVertexNormals();
    return shape;
  }

  root.add(mesh(geometry(plan.body), skin, whale));
  tail.add(mesh(geometry(plan.tail), skin, false));
  for (const part of plan.details) {
    switch (part.kind) {
      case 'fin':
        (part.tail ? tail : root).add(mesh(geometry(part), part.pale ? pale : dark, part.flex));
        break;
      case 'sphere': {
        const sphere = new T.Mesh(new T.SphereGeometry(part.radius, 8, 6), part.dark ? dark : ink);
        sphere.position.set(...part.position);
        root.add(sphere);
        break;
      }
      case 'mark': {
        const path = new T.CatmullRomCurve3(part.outline.map(point => new T.Vector3(...point)));
        root.add(new T.Mesh(new T.TubeGeometry(path, 8, part.width, 5, false), ink));
        break;
      }
      default:
        throw new Error('Unknown swimmer detail ' + part.kind);
    }
  }
  root.scale.setScalar(plan.length);
  root.userData.tail = tail;
  return root;
}
