import { DEFAULTS } from '../../config/defaults.js';
import { barIntervals } from '../../structural/columnBarLayout.js';

export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function isFinitePositive(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function validateInput(input) {
  const errors = [];
  if (!isRecord(input)) {
    return { valid: false, errors: ['Input must be an object'] };
  }
  if (typeof input.id !== 'string' || !input.id.trim()) errors.push('id debe ser un texto no vacío');
  if (input.units !== undefined && input.units !== 'mm') errors.push('units debe ser mm');
  if (!input.type) errors.push('type is required');
  if (input.type && !['beam', 'column', 'beam-column-joint', 'spatial-frame', 'reinforced-building'].includes(input.type)) {
    errors.push(`Unsupported structural type: ${input.type}`);
  }

  if (input.type === 'beam') {
    for (const key of ['width', 'depth', 'length']) {
      if (!isFinitePositive(input[key])) errors.push(`${key} must be a positive number`);
    }
  } else if (input.type === 'column') {
    for (const key of ['width', 'depth', 'height']) {
      if (!isFinitePositive(input[key])) errors.push(`${key} must be a positive number`);
    }
  } else if (['beam-column-joint', 'spatial-frame', 'reinforced-building'].includes(input.type)) {
    for (const [key, type] of [['beam', 'beam'], ['column', 'column']]) {
      const member = input[key];
      if (!isRecord(member)) errors.push(`${key} debe ser un objeto`);
      else if (member.type !== undefined && member.type !== type) errors.push(`${key}.type debe ser ${type}`);
      else {
        errors.push(...validateInput({ id: `${input.id}-${key}`, ...member, type }).errors.map(error => key + ': ' + error));
      }
    }
    const beamId = input.beam?.id ?? `${input.id}-beam`;
    const columnId = input.column?.id ?? `${input.id}-column`;
    if (beamId === columnId) errors.push('beam.id y column.id deben ser distintos');
    if (input.type === 'spatial-frame') {
      if (!isFinitePositive(input.spanZ)) errors.push('spanZ debe ser una luz transversal positiva');
      if (isRecord(input.beam) && isRecord(input.column)) {
        if (input.beam.length <= input.column.width) errors.push('La luz longitudinal debe superar el ancho de columna');
        if (input.spanZ <= input.column.depth) errors.push('La luz transversal debe superar la profundidad de columna');
        const minimumClear = 2 * (input.beam.cover ?? DEFAULTS.beam.cover)
          + (input.beam.stirrup?.diameter ?? DEFAULTS.stirrup.diameter);
        if (input.beam.length - input.column.width <= minimumClear) errors.push('La viga longitudinal no deja espacio para recubrimiento y estribos');
        if (input.spanZ - input.column.depth <= minimumClear) errors.push('La viga transversal no deja espacio para recubrimiento y estribos');
        const slabThickness = input.slabThickness ?? DEFAULTS.frame.slabThickness;
        const cantilever = input.cantilever ?? DEFAULTS.frame.cantilever;
        const footingWidth = input.footingWidth ?? DEFAULTS.frame.footingWidth;
        const footingHeight = input.footingHeight ?? DEFAULTS.frame.footingHeight;
        if (!isFinitePositive(slabThickness) || slabThickness <= 72) errors.push('La losa debe permitir recubrimiento y dos capas de armadura');
        if (!Number.isFinite(cantilever) || cantilever < 0 || cantilever > input.spanZ / 2) errors.push('El voladizo debe estar entre 0 y la mitad de la luz transversal');
        if (!isFinitePositive(footingWidth) || footingWidth <= Math.max(input.column.width, input.column.depth) + 150) errors.push('La zapata debe sobresalir de la columna');
        if (!isFinitePositive(footingHeight) || footingHeight <= 170) errors.push('La zapata debe permitir recubrimiento y armadura');
      }
    }
    if (input.type === 'reinforced-building') {
      const d = DEFAULTS.building;
      const levels = input.levels ?? d.levels;
      const baysX = input.baysX ?? d.baysX;
      const baysZ = input.baysZ ?? d.baysZ;
      const spanZ = input.spanZ ?? d.spanZ;
      const slabThickness = input.slabThickness ?? d.slabThickness;
      const cantilever = input.cantilever ?? d.cantilever;
      const stairWidth = input.stairWidth ?? d.stairWidth;
      if (!Number.isInteger(levels) || levels < 2 || levels > 5) errors.push('levels debe ser un entero entre 2 y 5');
      for (const [name, count] of [['baysX', baysX], ['baysZ', baysZ]]) {
        if (!Number.isInteger(count) || count < 1 || count > 3) errors.push(`${name} debe ser un entero entre 1 y 3`);
      }
      if (!isFinitePositive(spanZ)) errors.push('spanZ debe ser una luz transversal positiva');
      if (!isFinitePositive(slabThickness) || slabThickness < 120 || slabThickness > 400) errors.push('slabThickness debe estar entre 120 y 400 mm');
      if (!Number.isFinite(cantilever) || cantilever < 0 || cantilever > Math.min(spanZ / 2, 1500)) errors.push('cantilever debe estar entre 0 y 1500 mm y no superar media luz transversal');
      if (!isFinitePositive(stairWidth) || stairWidth < 1600 || stairWidth > 4000) errors.push('stairWidth debe estar entre 1600 y 4000 mm');
      if (isRecord(input.beam) && isRecord(input.column)) {
        const minClear = 2 * (input.beam.cover ?? DEFAULTS.beam.cover) + (input.beam.stirrup?.diameter ?? DEFAULTS.stirrup.diameter);
        if (input.beam.length - input.column.width <= minClear) errors.push('La luz longitudinal no deja espacio para las vigas entre columnas');
        if (spanZ - input.column.depth <= minClear) errors.push('La luz transversal no deja espacio para las vigas entre columnas');
        if (stairWidth - input.column.width <= minClear) errors.push('La caja de escalera no deja espacio para sus vigas');
      }
    }
  }
  if (input.cover !== undefined && (!Number.isFinite(input.cover) || input.cover < 0)) {
    errors.push('cover must be a non-negative number');
  }
  if (input.type === 'beam' || input.type === 'column') {
    if (input.rebar !== undefined && !isRecord(input.rebar)) errors.push('rebar debe ser un objeto');
    if (input.stirrup !== undefined && !isRecord(input.stirrup)) errors.push('stirrup debe ser un objeto');
    const read = (group, key, fallback) => group?.[key] === undefined ? fallback : group[key];
    const diameter = read(input.rebar, 'diameter', read(input.rebar, 'longitudinalDiameter', DEFAULTS.rebar.diameter));
    const stirrupDiameter = read(input.stirrup, 'diameter', DEFAULTS.stirrup.diameter);
    const spacing = read(input.stirrup, 'spacing', DEFAULTS.stirrup.spacing);
    const cover = input.cover ?? DEFAULTS[input.type].cover;
    if (!isFinitePositive(diameter)) errors.push('El diámetro de barras debe ser positivo');
    if (!isFinitePositive(stirrupDiameter)) errors.push('El diámetro de estribo debe ser positivo');
    if (!isFinitePositive(spacing)) errors.push('La separación de estribos debe ser positiva');
    const inset = cover + stirrupDiameter + diameter / 2;
    const width = input.width - 2 * inset;
    const depth = input.depth - 2 * inset;
    if (width < diameter || depth < diameter) {
      errors.push('El recubrimiento y los diámetros no caben en la sección');
    }
    const minimums = { topCount: 1, bottomCount: 1, longitudinalCount: 4 };
    for (const [key, minimum] of Object.entries(minimums)) {
      const count = read(input.rebar, key, DEFAULTS.rebar[key]);
      if (!Number.isInteger(count) || count < minimum || count > 1000) {
        errors.push(`rebar.${key} debe ser un entero entre ${minimum} y 1000`);
        continue;
      }
      const relevantBeamCount = input.type === 'beam' && key !== 'longitudinalCount';
      const relevantColumnCount = input.type === 'column' && key === 'longitudinalCount';
      if ((relevantBeamCount && count > barIntervals(width, diameter) + 1) ||
          (relevantColumnCount && count > 2 * (barIntervals(width, diameter) + barIntervals(depth, diameter)))) {
        errors.push(`rebar.${key} no cabe en la sección`);
      }
    }
    const length = input.type === 'beam' ? input.length : input.height;
    if (Number.isFinite(length) && isFinitePositive(spacing) && length / spacing > 1000) {
      errors.push('La cantidad de estribos supera el límite de 1000');
    }
    if (Number.isFinite(length) && length < 2 * cover + stirrupDiameter) {
      errors.push('length / height debe permitir el recubrimiento y el diámetro del estribo');
    }
  }
  return { valid: errors.length === 0, errors };
}

export const validate = validateInput;
export default validateInput;
