import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEFAULTS } from '../../src/config/defaults.js';
import { FrameGenerator } from '../../src/geometry/FrameGenerator.js';
import { validateInput } from '../../src/data/validators/inputValidator.js';
import { parseViewerJSON } from '../../src/data/viewerJSON.js';
import CollisionDetector from '../../src/structural/CollisionDetector.js';

const frame = {
  id: 'P-01', type: 'spatial-frame', spanZ: 3000,
  beam: { id: 'V-01', type: 'beam', ...DEFAULTS.beam },
  column: { id: 'C-01', type: 'column', ...DEFAULTS.column },
};

describe('estructura de hormigón armado', () => {
  it('genera zapatas, columnas, vigas y una losa armada con voladizo', () => {
    expect(validateInput(frame).valid).toBe(true);
    const model = new FrameGenerator().generate(frame);
    expect(model.children).toHaveLength(13);
    expect(new Set(model.children.map(member => member.name)).size).toBe(13);
    expect(model.children.filter(member => member.userData.element.type === 'footing')).toHaveLength(4);
    expect(model.children.filter(member => member.userData.element.type === 'column')).toHaveLength(4);
    expect(model.children.filter(member => member.userData.element.type === 'beam')).toHaveLength(4);
    expect(model.children.filter(member => member.userData.element.type === 'slab')).toHaveLength(1);
    expect(model.getObjectByName('P-01-L-01').children).toHaveLength(3);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(4.9);
    expect(size.z).toBeCloseTo(4.45);
    expect(size.y).toBeCloseTo(3.76);
    expect(model.getObjectByName('P-01-VZ-01').rotation.y).toBeCloseTo(-Math.PI / 2);
    expect(model.getObjectByName('P-01-VX-01').userData.element.length).toBe(3600);
    expect(model.getObjectByName('P-01-VZ-01').userData.element.length).toBe(2600);
    const bars = [];
    model.traverse(object => { if (object.userData.entity?.kind === 'rebar') bars.push(object); });
    expect(new CollisionDetector().detectObjectCollisions(bars, 0.025)).toHaveLength(0);
  });

  it('valida las dos luces y permite restaurar la configuración exportada', () => {
    expect(validateInput({ ...frame, spanZ: 0 }).valid).toBe(false);
    expect(validateInput({ ...frame, spanZ: 300 }).valid).toBe(false);
    expect(validateInput({ ...frame, slabThickness: 60 }).valid).toBe(false);
    expect(validateInput({ ...frame, cantilever: 2000 }).valid).toBe(false);
    const saved = parseViewerJSON({ model: { type: 'frame', parameters: frame }, state: { mode: 'xray' } });
    expect(saved.model.type).toBe('frame');
    expect(saved.model.parameters.spanZ).toBe(3000);
    expect(saved.settings.mode).toBe('xray');
  });
});
