import { isRecord, validateInput } from './validators/inputValidator.js';

const types = { beam: 'beam', column: 'column', 'beam-column-joint': 'joint', joint: 'joint', 'spatial-frame': 'frame', frame: 'frame', 'reinforced-building': 'building', building: 'building' };
const percent = minimum => value => Number.isFinite(value) && value >= minimum && value <= 100;
const settingsValidators = {
  mode: value => ['solid', 'xray', 'wireframe'].includes(value),
  exploded: value => typeof value === 'boolean',
  explodeAmount: percent(0),
  xrayOpacity: percent(5),
  wireframeOpacity: percent(0),
  clearanceThreshold: percent(0),
  lighting: value => ['Estudio', 'Exterior', 'Tenue'].includes(value),
  cameraPreset: value => ['perspective', 'top', 'front', 'right'].includes(value),
  visibility: value => isRecord(value) && Object.values(value).every(item => typeof item === 'boolean'),
};

export function parseViewerJSON(data) {
  if (!isRecord(data)) throw new Error('se esperaba un objeto');

  let model = null;
  let saved = {};
  if (Object.hasOwn(data, 'type')) {
    if (Object.hasOwn(data, 'state') || Object.hasOwn(data, 'model')) throw new Error('formato de modelo ambiguo');
    const type = typeof data.type === 'string' && Object.hasOwn(types, data.type) ? types[data.type] : undefined;
    if (!type) throw new Error('type de modelo desconocido');
    model = { type, parameters: type === 'joint' ? { ...data, type: 'beam-column-joint' } : type === 'frame' ? { ...data, type: 'spatial-frame' } : type === 'building' ? { ...data, type: 'reinforced-building' } : data };
  } else {
    saved = Object.hasOwn(data, 'state') ? data.state : data;
    if (!isRecord(saved)) throw new Error('state debe ser un objeto');
    if (data.model !== undefined && data.model !== null) {
      if (!isRecord(data.model) || !isRecord(data.model.parameters) ||
          !['beam', 'column', 'joint', 'frame', 'building'].includes(data.model.type)) throw new Error('model debe contener type y parameters válidos');
      const { type, parameters } = data.model;
      model = { type, parameters: type === 'joint'
        ? { id: 'J-01', type: 'beam-column-joint', ...parameters }
        : type === 'frame' ? { id: 'P-01', type: 'spatial-frame', ...parameters }
          : type === 'building' ? { id: 'E-01', type: 'reinforced-building', ...parameters } : parameters };
    }
  }

  const settings = {};
  for (const [key, valid] of Object.entries(settingsValidators)) {
    if (!Object.hasOwn(saved, key)) continue;
    if (!valid(saved[key])) throw new Error(`${key} tiene un valor inválido`);
    settings[key] = saved[key];
  }
  if (model) {
    const { type, parameters } = model;
    const expectedType = { joint: 'beam-column-joint', frame: 'spatial-frame', building: 'reinforced-building' }[type] || type;
    if (parameters.type !== expectedType) throw new Error('type de modelo incompatible con parameters.type');
    const result = validateInput(parameters);
    if (!result.valid) throw new Error(result.errors.join('. '));
  } else if (!Object.keys(settings).length) {
    throw new Error('el archivo no contiene ajustes reconocidos');
  }
  return { model, settings };
}
