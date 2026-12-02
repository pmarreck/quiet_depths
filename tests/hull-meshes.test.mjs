import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import * as THREE from '../vendor/three.module.js';
import {createSubmarine} from '../src/submarine-model.js';
import {damageWreck} from '../src/wrecks.js';

test('the submarine retains its indexed mesh and the wreck deformation preserves the existing silhouette', () => {
  const submarine = createSubmarine(THREE);
  const hash = createHash('sha256');
  const readMeshes = () => {
    for (const part of ['hull', 'foreplanes', 'aftplanes', 'rudder', 'prop']) {
      submarine.userData[part].traverse(node => {
        if (!node.isMesh) return;
        for (const attribute of ['position', 'normal'])
          hash.update(Buffer.from(node.geometry.attributes[attribute].array.buffer));
        if (node.geometry.index) hash.update(Buffer.from(node.geometry.index.array.buffer));
      });
    }
  };
  readMeshes();
  damageWreck(THREE, submarine, true);
  readMeshes();
  assert.equal(hash.digest('hex'), '9024e3078a81e6b6979780edefe22c774c76ef78d78d527da99a315e171bf758');
});
