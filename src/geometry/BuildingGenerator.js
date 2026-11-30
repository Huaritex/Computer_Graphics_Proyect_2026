import * as THREE from 'three';
import { DEFAULTS } from '../config/defaults.js';
import ParameterProcessor from '../structural/ParameterProcessor.js';
import ConcreteFactory from './ConcreteFactory.js';
import RebarFactory from './RebarFactory.js';
import StirrupFactory from './StirrupFactory.js';
import { mmToScene } from './GeometryUtils.js';

const pad = value => String(value).padStart(2, '0');

// An open, multi-storey concrete building inspired by the supplied reference:
// a regular beam/column grid, repeated floor plates and an external stair bay.
export class BuildingGenerator {
  constructor() {
    this.processor = new ParameterProcessor();
    this.concrete = new ConcreteFactory();
    this.rebar = new RebarFactory();
    this.stirrups = new StirrupFactory();
  }

  generate(input = {}) {
    const defaults = DEFAULTS.building;
    const id = input.id ?? 'E-01';
    const levels = input.levels ?? defaults.levels;
    const baysX = input.baysX ?? defaults.baysX;
    const baysZ = input.baysZ ?? defaults.baysZ;
    const spanZ = input.spanZ ?? defaults.spanZ;
    const slabThickness = input.slabThickness ?? defaults.slabThickness;
    const cantilever = input.cantilever ?? defaults.cantilever;
    const stairWidth = input.stairWidth ?? defaults.stairWidth;
    const beam = this.processor.process({ type: 'beam', ...input.beam });
    const column = this.processor.process({ type: 'column', ...input.column });
    const totalX = baysX * beam.length;
    const totalZ = baysZ * spanZ;
    const footingSize = Math.max(900, column.width + 500, column.depth + 500);
    const xs = Array.from({ length: baysX + 1 }, (_, i) => mmToScene((i - baysX / 2) * beam.length));
    const zs = Array.from({ length: baysZ + 1 }, (_, i) => mmToScene((i - baysZ / 2) * spanZ));
    const stairX = mmToScene(totalX / 2 + stairWidth);
    const stairZs = [-mmToScene(spanZ) / 2, mmToScene(spanZ) / 2];
    const group = new THREE.Group();
    group.name = id;
    group.userData.element = {
      id, type: 'reinforced-building', levels, baysX, baysZ, spanZ,
      slabThickness, cantilever, stairWidth, beam, column,
    };

    const columnPositions = xs.flatMap(x => zs.map(z => [x, z]));
    columnPositions.push(...stairZs.map(z => [stairX, z]));
    const footings = new THREE.Group();
    footings.name = 'Cimentación · zapatas aisladas';
    footings.userData.element = { id: `${id}-Z`, type: 'foundation', count: columnPositions.length };
    group.add(footings);
    for (const [index, [x, z]] of columnPositions.entries()) {
      const footing = this.concrete.createBox({
        width: footingSize, depth: footingSize, height: 350,
        id: `${id}-Z-${pad(index + 1)}`, elementId: id,
      });
      footing.position.set(x, -mmToScene(175), z);
      footings.add(footing);
    }

    for (let level = 0; level < levels; level++) {
      const floor = new THREE.Group();
      floor.name = `Nivel ${level + 1}`;
      floor.userData.element = { id: `N-${pad(level + 1)}`, type: 'building-level', level: level + 1, height: column.height };
      group.add(floor);
      const baseY = mmToScene(level * column.height);
      const slabY = mmToScene((level + 1) * column.height);
      for (const [index, [x, z]] of columnPositions.entries()) {
        const memberId = `${id}-N${level + 1}-C${pad(index + 1)}`;
        const member = new THREE.Group();
        member.name = memberId;
        member.userData.element = { ...column, id: memberId };
        member.position.set(x, baseY + mmToScene(column.height) / 2, z);
        member.add(this.concrete.createBox({
          width: column.width, depth: column.depth, height: column.height,
          id: `${memberId}-concrete`, elementId: memberId,
        }));
        const insetX = mmToScene(column.width / 2 - column.cover - column.rebar.diameter / 2);
        const insetZ = mmToScene(column.depth / 2 - column.cover - column.rebar.diameter / 2);
        const barHalf = mmToScene(column.height / 2 - column.cover);
        for (const bx of [-insetX, insetX]) for (const bz of [-insetZ, insetZ]) {
          member.add(this.rebar.createBar(
            new THREE.Vector3(bx, -barHalf, bz), new THREE.Vector3(bx, barHalf, bz),
            { id: `${memberId}-barra-${member.children.length}`, elementId: memberId, diameter: column.rebar.diameter, kind: 'building-rebar' },
          ));
        }
        for (let i = 0; i < 5; i++) {
          member.add(this.stirrups.createRectangularStirrup({
            width: column.width - 2 * column.cover - column.stirrup.diameter,
            depth: column.depth - 2 * column.cover - column.stirrup.diameter,
            diameter: column.stirrup.diameter, axis: 'y',
            position: new THREE.Vector3(0, -barHalf + 2 * barHalf * i / 4, 0),
            id: `${memberId}-estribo-${i + 1}`, elementId: memberId,
          }));
        }
        floor.add(member);
      }

      const addBeam = (memberId, length, x, z, rotate = false) => {
        const member = new THREE.Group();
        member.name = memberId;
        member.userData.element = { ...beam, id: memberId, length };
        member.position.set(x, slabY - mmToScene(beam.depth) / 2, z);
        if (rotate) member.rotation.y = -Math.PI / 2;
        member.add(this.concrete.createBox({
          width: length, height: beam.depth, depth: beam.width,
          id: `${memberId}-concrete`, elementId: memberId,
        }));
        const half = mmToScene(length / 2 - beam.cover);
        const y = mmToScene(beam.depth / 2 - beam.cover - beam.rebar.diameter / 2);
        for (const [label, barY] of [['superior', y], ['inferior', -y]]) {
          member.add(this.rebar.createBar(
            new THREE.Vector3(-half, barY, 0), new THREE.Vector3(half, barY, 0),
            { id: `${memberId}-${label}`, elementId: memberId, diameter: beam.rebar.diameter, kind: 'building-rebar' },
          ));
        }
        floor.add(member);
      };
      for (const z of zs) for (let i = 0; i < xs.length - 1; i++) {
        addBeam(`${id}-N${level + 1}-VX-${pad(i + 1)}-${pad(zs.indexOf(z) + 1)}`,
          beam.length - column.width, (xs[i] + xs[i + 1]) / 2, z);
      }
      for (const x of xs) for (let i = 0; i < zs.length - 1; i++) {
        addBeam(`${id}-N${level + 1}-VZ-${pad(xs.indexOf(x) + 1)}-${pad(i + 1)}`,
          spanZ - column.depth, x, (zs[i] + zs[i + 1]) / 2, true);
      }
      for (const z of stairZs) {
        addBeam(`${id}-N${level + 1}-VE-${z < 0 ? '01' : '02'}`,
          stairWidth - column.width, (xs.at(-1) + stairX) / 2, z);
      }

      const plate = new THREE.Group();
      plate.name = `${id}-N${level + 1}-losa`;
      plate.userData.element = {
        id: plate.name, type: 'building-slab', width: totalX + column.width,
        depth: totalZ + column.depth + cantilever, thickness: slabThickness,
      };
      floor.add(plate);
      const slabCenterY = slabY + mmToScene(slabThickness) / 2;
      const main = this.concrete.createBox({
        width: totalX + column.width, depth: totalZ + column.depth + cantilever,
        height: slabThickness, id: `${plate.name}-concrete`, elementId: plate.name,
      });
      main.position.set(0, slabCenterY, -mmToScene(cantilever) / 2);
      plate.add(main);
      const landing = this.concrete.createBox({
        width: stairWidth + column.width / 2, depth: level === levels - 1 ? spanZ + column.depth : 900,
        height: slabThickness, id: `${plate.name}-descanso`, elementId: plate.name,
      });
      landing.position.set((xs.at(-1) + stairX) / 2, slabCenterY, level === levels - 1 ? 0 : -mmToScene(spanZ) / 2);
      plate.add(landing);

      // Shallow soffit ribs make the underside read as a concrete floor grid.
      for (let x = -totalX / 2; x <= totalX / 2; x += 1000) {
        const rib = this.concrete.createBox({ width: 110, depth: totalZ + column.depth, height: 130,
          id: `${plate.name}-nervio-X-${x}`, elementId: plate.name });
        rib.position.set(mmToScene(x), slabY - mmToScene(65), 0);
        rib.userData.noShadow = true;
        plate.add(rib);
      }
      for (let z = -totalZ / 2; z <= totalZ / 2; z += 1000) {
        const rib = this.concrete.createBox({ width: totalX + column.width, depth: 110, height: 130,
          id: `${plate.name}-nervio-Z-${z}`, elementId: plate.name });
        rib.position.set(0, slabY - mmToScene(65), mmToScene(z));
        rib.userData.noShadow = true;
        plate.add(rib);
      }

      const stairs = new THREE.Group();
      stairs.name = `${id}-N${level + 1}-escalera`;
      stairs.userData.element = { id: stairs.name, type: 'stairs', rise: column.height, flights: 2 };
      floor.add(stairs);
      const innerX = xs.at(-1) + mmToScene(stairWidth) * 0.3;
      const outerX = xs.at(-1) + mmToScene(stairWidth) * 0.75;
      const zStart = -mmToScene(spanZ) * 0.38;
      const zEnd = mmToScene(spanZ) * 0.38;
      const halfRise = mmToScene(column.height) / 2;
      const run = zEnd - zStart;
      const incline = Math.atan2(halfRise, run);
      const slopedLength = Math.hypot(run, halfRise) / mmToScene(1);
      for (const [flight, x, y, rotation] of [
        [1, innerX, baseY + halfRise / 2, -incline],
        [2, outerX, baseY + halfRise * 1.5, incline],
      ]) {
        const stringer = this.concrete.createBox({
          width: stairWidth * 0.42, depth: slopedLength, height: 140,
          id: `${stairs.name}-losa-inclinada-${flight}`, elementId: stairs.name,
        });
        stringer.position.set(x, y - mmToScene(120), (zStart + zEnd) / 2);
        stringer.rotation.x = rotation;
        stairs.add(stringer);
      }
      for (let step = 0; step < 10; step++) {
        const t = (step + 0.5) / 10;
        for (const [flight, x, z, rise] of [
          [1, innerX, zStart + (zEnd - zStart) * t, (step + 1) / 20],
          [2, outerX, zEnd - (zEnd - zStart) * t, 0.5 + (step + 1) / 20],
        ]) {
          const tread = this.concrete.createBox({ width: stairWidth * 0.42, depth: spanZ * 0.09, height: 120,
            id: `${stairs.name}-tramo-${flight}-peldaño-${step + 1}`, elementId: stairs.name });
          tread.position.set(x, baseY + mmToScene(column.height * rise), z);
          tread.userData.noShadow = true;
          stairs.add(tread);
        }
      }
      const midLanding = this.concrete.createBox({ width: stairWidth, depth: 650, height: slabThickness,
        id: `${stairs.name}-descanso-intermedio`, elementId: stairs.name });
      midLanding.position.set((innerX + outerX) / 2, baseY + mmToScene(column.height) / 2, zEnd);
      stairs.add(midLanding);
    }
    return group;
  }
}

export default BuildingGenerator;
