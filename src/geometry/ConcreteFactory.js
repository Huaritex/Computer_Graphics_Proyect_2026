import * as THREE from 'three';
import { DEFAULT_MATERIALS } from '../config/constants.js';
import { mmToScene, makeEntity } from './GeometryUtils.js';
import { concreteTextures, tileBoxUVs } from './ConcreteTexture.js';

export class ConcreteFactory {
  constructor(materialOptions = {}) {
    const texture = concreteTextures();
    this.material = new THREE.MeshStandardMaterial({
      color: materialOptions.color ?? DEFAULT_MATERIALS.concrete,
      map: texture.color,
      bumpMap: texture.bump,
      bumpScale: 0.006,
      roughness: 0.92,
      transparent: materialOptions.transparent ?? false,
      opacity: materialOptions.opacity ?? 1,
    });
  }

  createBox({ width, depth, height, x = 0, y = 0, z = 0, id, elementId }) {
    const w = mmToScene(width);
    const h = mmToScene(height);
    const d = mmToScene(depth);
    const geometry = tileBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d);
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.position.set(mmToScene(x), mmToScene(y), mmToScene(z));
    mesh.name = id || elementId || 'concrete';
    return makeEntity(mesh, {
      id: mesh.name,
      elementId: elementId || mesh.name,
      kind: 'concrete',
      position: mesh.position.clone(),
      length: height,
    });
  }

  createBeam(data = {}) {
    const length = mmToScene(data.length);
    const depth = mmToScene(data.depth);
    const width = mmToScene(data.width);
    const geometry = tileBoxUVs(new THREE.BoxGeometry(length, depth, width), length, depth, width);
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.name = `${data.id}-concrete`;
    return makeEntity(mesh, {
      id: mesh.name,
      elementId: data.id,
      kind: 'concrete',
      position: mesh.position.clone(),
      length: data.length,
    });
  }

  createColumn(data = {}) {
    return this.createBox({
      width: data.width,
      depth: data.depth,
      height: data.height,
      id: `${data.id}-concrete`,
      elementId: data.id,
    });
  }
}

export default ConcreteFactory;
