import * as THREE from 'three';
import ParameterProcessor from '../structural/ParameterProcessor.js';
import BeamGenerator from './BeamGenerator.js';
import ColumnGenerator from './ColumnGenerator.js';
import ConcreteFactory from './ConcreteFactory.js';
import RebarFactory from './RebarFactory.js';
import SlabGenerator from './SlabGenerator.js';
import { mmToScene } from './GeometryUtils.js';
import { DEFAULTS } from '../config/defaults.js';

// A one-storey reinforced concrete skeleton with four footings, four columns,
// four beams and a suspended slab with a front cantilever.
export class FrameGenerator {
  constructor() {
    this.processor = new ParameterProcessor();
    this.beams = new BeamGenerator();
    this.columns = new ColumnGenerator();
    this.slabs = new SlabGenerator();
    this.footings = new ConcreteFactory();
    this.footingBars = new RebarFactory();
  }

  generate(input = {}) {
    const id = input.id ?? 'P-01';
    const beam = this.processor.process({ type: 'beam', ...input.beam });
    const column = this.processor.process({ type: 'column', ...input.column });
    const spanZ = input.spanZ;
    const slabThickness = input.slabThickness ?? DEFAULTS.frame.slabThickness;
    const cantilever = input.cantilever ?? DEFAULTS.frame.cantilever;
    const footingWidth = input.footingWidth ?? DEFAULTS.frame.footingWidth;
    const footingHeight = input.footingHeight ?? DEFAULTS.frame.footingHeight;
    const clearX = beam.length - column.width;
    const clearZ = spanZ - column.depth;
    const halfX = mmToScene(beam.length) / 2;
    const halfZ = mmToScene(spanZ) / 2;
    const top = mmToScene(column.height) / 2;
    const group = new THREE.Group();
    group.name = id;
    group.userData.element = {
      id, type: 'spatial-frame', spanZ, slabThickness, cantilever,
      footingWidth, footingHeight, beam, column,
    };

    let index = 1;
    for (const x of [-halfX, halfX]) {
      for (const z of [-halfZ, halfZ]) {
        const suffix = String(index++).padStart(2, '0');
        const footingId = `${id}-Z-${suffix}`;
        const footing = new THREE.Group();
        footing.name = footingId;
        footing.userData.element = { id: footingId, type: 'footing', width: footingWidth, depth: footingWidth, height: footingHeight };
        footing.position.set(x, -mmToScene(column.height + footingHeight) / 2, z);
        footing.add(this.footings.createBox({
          width: footingWidth, depth: footingWidth, height: footingHeight,
          id: `${footingId}-concrete`, elementId: footingId,
        }));
        const inset = mmToScene(75);
        const halfFoot = mmToScene(footingWidth) / 2 - inset;
        for (let i = 0; i < 4; i++) {
          const p = -halfFoot + 2 * halfFoot * i / 3;
          const y = -mmToScene(footingHeight) / 2 + inset + mmToScene(6);
          footing.add(this.footingBars.createBar(
            new THREE.Vector3(-halfFoot, y, p), new THREE.Vector3(halfFoot, y, p),
            { id: `${footingId}-X-${i + 1}`, elementId: footingId, diameter: 12, kind: 'footing-rebar' },
          ));
          footing.add(this.footingBars.createBar(
            new THREE.Vector3(p, y + mmToScene(14), -halfFoot), new THREE.Vector3(p, y + mmToScene(14), halfFoot),
            { id: `${footingId}-Z-${i + 1}`, elementId: footingId, diameter: 12, kind: 'footing-rebar' },
          ));
        }
        group.add(footing);
        const member = this.columns.generate({ ...column, id: `${id}-C-${suffix}` });
        member.position.set(x, 0, z);
        group.add(member);
      }
    }

    for (const [index, z] of [-halfZ, halfZ].entries()) {
      const member = this.beams.generate({ ...beam, length: clearX, id: `${id}-VX-${String(index + 1).padStart(2, '0')}` });
      member.position.set(0, top, z);
      group.add(member);
    }
    for (const [index, x] of [-halfX, halfX].entries()) {
      const member = this.beams.generate({ ...beam, length: clearZ, id: `${id}-VZ-${String(index + 1).padStart(2, '0')}` });
      member.rotation.y = -Math.PI / 2;
      member.position.set(x, top, 0);
      group.add(member);
    }
    const slab = this.slabs.generate({
      id: `${id}-L-01`,
      width: beam.length + column.width,
      depth: spanZ + column.depth + cantilever,
      thickness: slabThickness,
    });
    slab.position.set(0, top + mmToScene(beam.depth + slabThickness) / 2, -mmToScene(cantilever) / 2);
    group.add(slab);
    return group;
  }
}

export default FrameGenerator;
