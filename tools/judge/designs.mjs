// The judge designs: each turns two 5 s windows (A, B) into P(A is better), the way Kai picked on the "Chọn mù" page
// (muted, side by side, a few seconds). AI designs see frame strips; `measures` sees only measure.mjs numbers.
import { strip, img, askJson } from './ai.mjs';

export const AXES = ['story', 'place', 'characters', 'camera', 'look'];

const KAI = `You stand in for one viewer, Kai. He makes 3D stick-figure cartoon shorts (9:16) and holds them against the
"rick clip" cartoon shorts he admires. He watches two clips side by side, muted, at phone size, for a few seconds, and picks
the one that looks better as a reel. What his eye rewards: a complete, dense, believable place (a closed room or a world to
the horizon, never void, bare floor or a set floating in nothing); bright, readable frames; rich small detail (props, contact
shadows, effects, texture); a camera that glides through one world instead of chopping; characters big enough to read, with
calm cartoon faces. What he rejects: dark or murky frames, empty or flat sets, small lonely figures, stacks of captions, stiff
or fake-looking motion. Answer with one JSON object only.`;

const PURE = 'You compare two short-form vertical video clips. Answer with one JSON object only.';

const RUBRIC = `${KAI}
Score each clip 0-10 on five axes, then pick:
- story: one glance tells who does what and why; the action reads without captions.
- place: a complete, dense, believable place; foreground, middle and background layers; no void or bare floor.
- characters: who they are reads from silhouette and costume; big enough; expressive but calm faces; a crowd where it fits.
- camera: framing varies with purpose; the camera drifts or glides; motion looks real; no chopping.
- look: motivated light, harmonious palette, brightness, contrast, polish (shadows, effects, texture).`;

const strips = (a, b, opt) => [
  { type: 'text', text: `Clip A: ${opt.n || 6} frames, in order, over 5 s.` }, img(strip(a.file, a.start, 5, opt)),
  { type: 'text', text: 'Clip B: the same.' }, img(strip(b.file, b.start, 5, opt)),
];

const prefAsk = { type: 'text', text: 'Which clip would he pick? Reply {"pick":"A"|"B"|"tie","p_a":<probability he prefers A, 0..1>,"why":"<at most 12 words>"}' };
const pureAsk = { type: 'text', text: 'Which clip looks better as a short-form cartoon reel? Reply {"pick":"A"|"B"|"tie","p_a":<probability A is better, 0..1>,"why":"<at most 12 words>"}' };
const rubricAsk = { type: 'text', text: `Reply {"a":{${AXES.map((x) => `"${x}":0-10`).join(',')}},"b":{same},"pick":"A"|"B"|"tie","why":"<at most 12 words>"}` };

const sig = (x) => 1 / (1 + Math.exp(-x));
const total = (s) => AXES.reduce((t, k) => t + (+s?.[k] || 0), 0);

/** Each design: (a, b) => Promise<{ p_a, cost_usd, ms, raw }> for one order. */
export const DESIGNS = {
  'pure-sonnet': (a, b) => askJson([...strips(a, b, {}), pureAsk], PURE, { model: 'sonnet' }),
  'kai-sonnet': (a, b) => askJson([...strips(a, b, {}), prefAsk], KAI, { model: 'sonnet' }),
  'kai-haiku': (a, b) => askJson([...strips(a, b, {}), prefAsk], KAI, { model: 'haiku' }),
  'kai-opus': (a, b) => askJson([...strips(a, b, {}), prefAsk], KAI, { model: 'opus' }),
  'kai-sonnet-dense': (a, b) => askJson([...strips(a, b, { n: 15, w: 144, cols: 5 }), prefAsk], KAI, { model: 'sonnet' }),
  'rubric-sonnet': async (a, b) => {
    const r = await askJson([...strips(a, b, {}), rubricAsk], RUBRIC, { model: 'sonnet' });
    return { ...r, p_a: sig((total(r.a) - total(r.b)) / 3) };
  },
};

const READ = `You read frames of a 3D cartoon short. First, one fault: the place breaks. A break is a frame where the set
is not a complete place: a room or building floating in empty space or a coloured void, bare ground running to nothing, the
edge or back of a set showing, sky where a city or wall should be. A dark fade or black frame between shots is NOT a break.
Then count what is on screen, averaged over the frames. Answer with one JSON object only.`;

const READ_ASK = `15 frames in order over 5 s. Reply {"break":true|false,"frames":[1-based frame numbers that break],
"what":"<at most 12 words>","objects":<distinct set-dressing objects visible per frame on average: props, furniture,
vehicles, plants, signs, not people>,"people":<people visible per frame on average>,"roles":<people per frame whose job or
role reads from costume or silhouette>,"layers":<depth layers per frame on average, 0-3: something near the lens, the
middle, a far background>,"insert":<true if a close shot of an object, no face, lasts 3 frames or more>,"wide":<true if a
wide shot shows the whole place>}`;

/** One window alone, 15 frames: does the place break (catches the 0:10 floating room, passes rick 0-30 s), and what is on
 * screen (set dressing, people, roles, depth layers, an insert shot, an establishing wide) */
export const windowRead = (w) => askJson([img(strip(w.file, w.start, 5, { n: 15, w: 144, cols: 5 })), { type: "text", text: READ_ASK }], READ, { model: "sonnet" });
