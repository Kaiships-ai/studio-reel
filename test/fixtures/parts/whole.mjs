import { inPart } from '../../unit/parts.mjs';

const test = inPart('rest');
test('rest one', () => {});
test('rest two', () => {});
inPart('a')('a one', () => {});
for (const n of [1, 2]) inPart(n === 1 ? 'a' : 'b')(`loop ${n}`, () => {});
