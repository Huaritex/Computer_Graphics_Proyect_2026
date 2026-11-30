import * as THREE from 'three';
import ConcreteFactory from './ConcreteFactory.js';
import RebarFactory from './RebarFactory.js';
import { mmToScene } from './GeometryUtils.js';

// Two layers emphasize the load path: top bars run through the cantilever,
// while lower bars span the supported panel in the perpendicular direction.
export class SlabGenerator {
  constructor() {
    this.concrete = new ConcreteFactory();
    this.rebar = new RebarFactory();
  }

  generate({ id, width, depth, thickness, cover = 30, spacing = 250, diameter = 12 }) {
    const group = new THREE.Group();
    group.name = id;
    group.userData.element = { id, type: 'slab', width, depth, thickness, cover, spacing, diameter };
    group.add(this.concrete.createBox({ width, depth, height: thickness, id: `${id}-concrete`, elementId: id }));

    const halfW = mmToScene(width - 2 * cover) / 2;
    const halfD = mmToScene(depth - 2 * cover) / 2;
    const topY = mmToScene(thickness / 2 - cover - diameter / 2);
    const bottomY = -topY;
    const xCount = Math.max(2, Math.ceil((width - 2 * cover) / spacing) + 1);
    const zCount = Math.max(2, Math.ceil((depth - 2 * cover) / spacing) + 1);
    const topBars = new THREE.Group();
    topBars.name = 'Armadura superior del voladizo';
    const bottomBars = new THREE.Group();
    bottomBars.name = 'Armadura inferior de la losa';

    for (let i = 0; i < xCount; i++) {
      const x = -halfW + 2 * halfW * i / (xCount - 1);
      topBars.add(this.rebar.createBar(
        new THREE.Vector3(x, topY, -halfD), new THREE.Vector3(x, topY, halfD),
        { id: `${id}-superior-${i + 1}`, elementId: id, diameter, kind: 'slab-rebar' },
      ));
    }
    for (let i = 0; i < zCount; i++) {
      const z = -halfD + 2 * halfD * i / (zCount - 1);
      bottomBars.add(this.rebar.createBar(
        new THREE.Vector3(-halfW, bottomY, z), new THREE.Vector3(halfW, bottomY, z),
        { id: `${id}-inferior-${i + 1}`, elementId: id, diameter, kind: 'slab-rebar' },
      ));
    }
    group.add(topBars, bottomBars);
    return group;
  }
}

export default SlabGenerator;
