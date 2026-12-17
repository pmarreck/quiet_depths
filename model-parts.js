function geometryFor(T, part) {
  switch (part.kind) {
    case 'box':
      return new T.BoxGeometry(...part.size);
    case 'column':
      return new T.CylinderGeometry(...part.size);
    case 'sphere':
      return new T.SphereGeometry(...part.size);
    case 'plate': {
      const shape = new T.Shape(part.outline.map(point => new T.Vector2(...point)));
      return new T.ExtrudeGeometry(shape, {depth: part.thickness, bevelEnabled: false}).rotateX(-Math.PI / 2);
    }
    default:
      throw new Error('Unknown mesh geometry ' + part.kind);
  }
}

const standardParts = new WeakSet();

export function addModelParts(T, group, parts, paint) {
  const materials = new Map();
  const coat = paint ?? (color => new T.MeshStandardMaterial({color, roughness: .8, metalness: .12}));
  return parts.map(part => {
    if (!materials.has(part.color)) materials.set(part.color, coat(part.color));
    const mesh = new T.Mesh(geometryFor(T, part.geometry), materials.get(part.color));
    if (!paint) standardParts.add(mesh);
    mesh.name = part.name;
    mesh.position.set(...part.position);
    if (part.rotation) mesh.rotation.set(...part.rotation);
    if (part.scale) mesh.scale.set(...part.scale);
    group.add(mesh);
    return mesh;
  });
}

// Combine only the fixed, uniformly painted parts made above. Sails, lights,
// parked aircraft and the deformable hull keep their own transforms. The
// resulting mesh is also used by the station lamp's occlusion ray.
export function batchFittings(T, model) {
  const {body, mast} = model.userData;
  const parts = body.children.filter(part => part !== mast && standardParts.has(part));
  if (parts.length < 2) return;
  const positions = [], normals = [], colors = [], indices = [];
  for (const part of parts) {
    part.updateMatrix();
    const geometry = part.geometry;
    geometry.applyMatrix4(part.matrix);
    const {position, normal} = geometry.attributes;
    const {r, g, b} = part.material.color;
    const start = positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(r, g, b);
    }
    const index = geometry.index;
    const mirrored = part.matrix.determinant() < 0;
    const at = i => start + (index ? index.getX(i) : i);
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      indices.push(at(i), at(i + (mirrored ? 2 : 1)), at(i + (mirrored ? 1 : 2)));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const material = parts[0].material.clone();
  material.color.setHex(0xffffff);
  material.vertexColors = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Deck fittings';
  body.remove(...parts);
  body.add(mesh);
}
