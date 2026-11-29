// The head parts: hats and caps (slot head) and the monocle (slot eyes), each one of today's factories built whole.
import { bandana, flatCap, guardCap, visor } from '#engine/cast.js';
import { beanie, sunHat } from '../extras.js';
import { bowler, monocle, railCap, topHat } from '../railspecs.js';
import { fromFactory } from '../legacy.js';

const colour = (label = 'Màu') => ({ kind: 'colour', form: 'rgb', label, swatches: [[0.10, 0.15, 0.32], [0.70, 0.12, 0.10]] });
const hex = label => ({ kind: 'colour', form: 'hex', label, swatches: ['#e9eef6', '#3b5f9e'] });
const tilt = { kind: 'number', label: 'Nghiêng', min: 0, max: 30 };
const hat = (name, label, factory, params) => fromFactory({ name, slot: 'head', label, factory, params: { ...params, tilt } });

export const HEAD_PARTS = [
  hat('bandana', 'Khăn quấn', bandana, { col: colour() }),
  hat('beanie', 'Mũ len', beanie, { col: colour(), pom: colour('Quả bông') }),
  hat('bowler', 'Mũ quả dưa', bowler, { c: colour(), band: colour('Dải mũ') }),
  hat('flatCap', 'Mũ nồi', flatCap, { col: colour(), band: colour('Dải mũ') }),
  hat('guardCap', 'Mũ bảo vệ', guardCap, { col: colour() }),
  hat('railCap', 'Mũ đường sắt', railCap, { a: hex('Sọc sáng'), b: hex('Sọc tối') }),
  hat('sunHat', 'Mũ rộng vành', sunHat, { col: colour(), ribbon: colour('Ruy băng') }),
  hat('topHat', 'Mũ chóp cao', topHat, { c: colour(), band: colour('Dải mũ') }),
  hat('visor', 'Mũ lưỡi trai hở', visor, { col: colour() }),
  fromFactory({ name: 'monocle', slot: 'eyes', label: 'Kính một mắt', factory: monocle, params: { c: colour('Gọng') } }),
];
