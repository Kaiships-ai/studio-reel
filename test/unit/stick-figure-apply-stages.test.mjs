// fig.apply is a transaction: a throw at the start of each of its stages (onStage), on a hair swap and on a figure
// rebuild, leaves the figure as it was (test/unit/figure-tx.mjs says what that means), then it still swaps.
import test from 'node:test';
import { DRESS, FIGURE, cache, figure } from './figure-tx.mjs';

test.after(() => cache.clear());

test('a throw at each stage of a dress apply (a hair swap) leaves the figure, the cache and the scene as they were', t => {
  const f = figure(t);
  for (const at of ['parse', 'check', 'shape', 'dress', 'commit']) f.refuses({ patch: DRESS, at, error: new RegExp(`stage ${at}`) });
  f.swaps();
});

test('a throw at each stage of a figure apply (a shirt) leaves the figure, the cache and the scene as they were', t => {
  const f = figure(t);
  for (const at of ['parse', 'check', 'shape', 'dress', 'costume', 'commit']) f.refuses({ patch: FIGURE, at, error: new RegExp(`stage ${at}`) });
  f.swaps();
});
