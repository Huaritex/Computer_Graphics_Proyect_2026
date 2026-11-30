import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEFAULTS } from '../../src/config/defaults.js';
import BuildingGenerator from '../../src/geometry/BuildingGenerator.js';
import { validateInput } from '../../src/data/validators/inputValidator.js';
import { parseViewerJSON } from '../../src/data/viewerJSON.js';

const building = {
  id: 'E-01', type: 'reinforced-building', ...DEFAULTS.building,
  beam: { id: 'V-01', type: 'beam', ...DEFAULTS.beam },
  column: { id: 'C-01', type: 'column', ...DEFAULTS.column },
};

describe('edificio de hormigón armado', () => {
  it('crea niveles, retícula de columnas, losas, zapatas y escaleras laterales', () => {
    expect(validateInput(building).valid).toBe(true);
    const model = new BuildingGenerator().generate(building);
    expect(model.children).toHaveLength(5);
    expect(model.children[0].children).toHaveLength(11);
    for (let level = 1; level <= 4; level++) {
      const floor = model.getObjectByName(`Nivel ${level}`);
      expect(floor).toBeDefined();
      expect(floor.children.filter(member => member.userData.element?.type === 'column')).toHaveLength(11);
      expect(floor.children.filter(member => member.userData.element?.type === 'beam')).toHaveLength(14);
      expect(floor.getObjectByName(`E-01-N${level}-losa`)).toBeDefined();
      expect(floor.getObjectByName(`E-01-N${level}-escalera`).children).toHaveLength(23);
    }
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(11.1);
    expect(size.z).toBeCloseTo(7.25);
    expect(size.y).toBeCloseTo(12.53);
  });

  it('valida límites de tamaño y restaura la configuración JSON', () => {
    expect(validateInput({ ...building, levels: 6 }).valid).toBe(false);
    expect(validateInput({ ...building, baysX: 0 }).valid).toBe(false);
    const parsed = parseViewerJSON({ model: { type: 'building', parameters: building }, state: { mode: 'xray' } });
    expect(parsed.model.parameters.levels).toBe(4);
    expect(parsed.settings.mode).toBe('xray');
  });
});
