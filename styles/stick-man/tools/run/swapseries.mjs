// The perf-swap probe's schedule (lookbench.mjs perf-swap), kept apart so a test can run it on a fake page. go(style, opts) is
// the page's window.__apply of that toon hair style and returns its row ({ plan, frameMs, cache }); the figure starts in styles[0].
//   swapSeries(go, styles, reps)   -> { warm, cold }: every style worn once (each shape built in the warm cache), then
//                                     reps x styles warm steps, then reps x styles cold steps (each on a new cache). Every
//                                     step wears the style after the one the figure has on: none is a no-op
//   seriesFaults({ warm, cold })   -> the steps that measured something else: an empty plan, a warm step off the warm cache,
//                                     a cold step on it
export async function swapSeries(go, styles, reps) {
  let at = 0;
  const step = cold => { at = (at + 1) % styles.length; return go(styles[at], { compare: false, cold }); };
  for (let i = 0; i < styles.length; i++) await step(false);
  const warm = [], cold = [];
  for (let i = 0; i < reps * styles.length; i++) warm.push(await step(false));
  for (let i = 0; i < reps * styles.length; i++) cold.push(await step(true));
  return { warm, cold };
}

export const seriesFaults = ({ warm, cold }) => [
  ...warm.map((r, i) => [`warm ${i}`, r, 'warm']), ...cold.map((r, i) => [`cold ${i}`, r, 'cold']),
].flatMap(([at, r, cache]) => [...(r.plan?.steps?.length ? [] : [`${at}: empty plan`]), ...(r.cache === cache ? [] : [`${at}: on the ${r.cache} cache`])]);
