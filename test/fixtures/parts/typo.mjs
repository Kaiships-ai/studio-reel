import { declareParts } from '../../unit/parts.mjs';

const inPart = declareParts('rest', 'a');
inPart('rest')('rest one', () => {});
inPart('b')('b one', () => {});
