// Word-by-word captions from words.json: 1-3 words per chunk, swapped on the frame that contains the chunk's first
// word t0. Drawn on a 2D canvas over the WebGL one (round-joined stroke, which CSS text-stroke cannot do).
export const MAX_WORDS = 3, MAX_CHARS = 14;
// px at 1080 wide; stroke = px outside the glyph; track = letter spacing. Measured 11/11 on 28 reference frames
// (tools/gates/look_measure.mjs): glyph stem 15-16 px, black stroke median 7 px (5-9), text rows centred at 70.2-70.6 % of the
// height, a wide heavy face. Ours at 800 / 6 px measured stem 13, stroke 6: thinner and narrower (judge t1 "small").
export const CAP = { size: 74, weight: 900, stroke: 8, track: 1.5 };   // stroke 8 drawn measures 7 (anti-aliased edge)
// trailing punctuation stays ("pink.", "minutes,", as the reference captions do); only quote marks go
const clean = w => w.replace(/^["“]+|["”]+$/g, '');

// mode 'word' (reel `captions: { mode: 'word' }`): one content word a caption, the small words before it ride with it
// ("a canyon", "on the job.", "in May."), the rail reference's rhythm: 2.67 captions a second, ~1.25 words each
const FUNC = new Set('a an the to of in on at by for with from into over his her my your their its our and but or as'.split(' '));
export function chunkWords(words, lines, mode = 'chunk', text = {}) {
  const out = [];
  for (const id of lines) {
    const ws = words.filter(w => w.line === id).sort((a, b) => a.i - b.i);
    let cur = [];
    const flush = () => { if (cur.length) out.push({ line: id, words: cur, text: cur.map(w => text[`${w.line}:${w.i}`] ?? clean(w.word)).join(' '), t0: cur[0].t0, t1: cur[cur.length - 1].t1 }); cur = []; };
    ws.forEach((w, k) => {
      cur.push(w);
      const nx = ws[k + 1], chars = cur.map(x => clean(x.word)).join(' ').length;
      const content = mode === 'word' && !FUNC.has(clean(w.word).toLowerCase().replace(/[^a-z']/g, ''));
      if (!nx || content || cur.length >= MAX_WORDS || /[.,!?;:]["”]?$/.test(w.word) || chars + 1 + clean(nx.word).length > MAX_CHARS || nx.t0 - w.t1 > 0.25) flush();
    });
    flush();
  }
  return out;
}

// film.json acts[0].words.captions = { mode, size?, place?, text? } (the studio's Words tab writes them; the voice and the words.json timing never change)
//   size  'S' | 'M' | 'L'        the caption's size, M the measured reference
//   place 'center' | 'bottom' | 'follow'    where the caption sits ('center' is the reference's 70 % of the height; 'follow' sits under the lead's head)
//   text  { '<line>:<i>': 'caption text' }  a word shown as other text; the voice still says the original word
export const CAP_SIZE = { S: 0.8, M: 1, L: 1.25 }, CAP_PLACE = { center: 0.70, bottom: 0.84 };
export function createCaptions({ words, lines, fps, width, height, font = 'InterReel', mode = 'chunk', style = {} }) {
  let chunks = [], sizeK = 1, py = CAP_PLACE.center, place = 'center', head = null;
  // a chunk stays up until the next one starts, unless the voice pauses for more than 0.6 s
  function set(st = {}) {
    sizeK = CAP_SIZE[st.size] ?? 1; py = CAP_PLACE[st.place] ?? CAP_PLACE.center; place = st.place ?? 'center';
    chunks = chunkWords(words, lines, mode, st.text || {});
    chunks.forEach((c, i) => { const nx = chunks[i + 1]; c.until = nx && nx.t0 - c.t1 < 0.6 ? nx.t0 : c.t1 + 0.35; });
    return chunks;
  }
  set(style);
  const cv = document.createElement('canvas'); cv.width = width; cv.height = height; cv.id = 'captions';
  const g = cv.getContext('2d'), k = width / 1080;
  const spot = tw => { const w = Math.min(tw, 940 * k); return place === 'follow' && head ? [Math.min(width - w / 2 - 30 * k, Math.max(w / 2 + 30 * k, head[0])), Math.min(height * 0.9, Math.max(height * 0.12, head[1] + height * 0.09))] : [width / 2, height * py]; };
  const chunkAt = f => { const t = f / fps; for (const c of chunks) if (t >= c.t0 && t < c.until) return c; return null; };
  function draw(f) {
    g.clearRect(0, 0, width, height);
    const c = chunkAt(f); if (!c) return null;
    const pop = 1;                                                     // the reference cuts in at final size (no pop)
    // measured on the reference frames (GATES.md "Look gates"): ascender height 54 px at 1920 tall, a ~6 px black
    // stroke outside the glyph, a hard drop shadow down-right; bold, not black weight; centre at 70 % of the height
    let size = CAP.size * sizeK * k;
    g.font = `${CAP.weight} ${size}px ${font}`; g.letterSpacing = `${CAP.track * k}px`;
    const w = g.measureText(c.text).width; if (w > 940 * k) { size *= 940 * k / w; g.font = `${CAP.weight} ${size}px ${font}`; }
    const [cx, cy] = spot(w); g.save(); g.translate(cx, cy); g.scale(pop, pop);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
    g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 1.5 * k; g.shadowOffsetX = 3 * k; g.shadowOffsetY = 5 * k;
    g.lineWidth = 2 * CAP.stroke * k; g.strokeStyle = '#000'; g.strokeText(c.text, 0, 0);
    g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.fillText(c.text, 0, 0);
    g.restore();
    return c.text;
  }
  // the caption on frame f as a box in shares of the frame (its glyphs, stroke and shadow), or null
  function boxAt(f) {
    const c = chunkAt(f); if (!c) return null;
    g.save(); let size = CAP.size * sizeK * k; g.font = `${CAP.weight} ${size}px ${font}`; g.letterSpacing = `${CAP.track * k}px`;
    let w = g.measureText(c.text).width; if (w > 940 * k) { size *= 940 * k / w; w = 940 * k; } g.restore();
    const pad = (2 * CAP.stroke + 5) * k, [cx, y] = spot(w);
    return { text: c.text, box: [cx - w / 2 - pad, y - 0.62 * size - pad, cx + w / 2 + pad, y + 0.62 * size + pad].map((v, i) => +(v / (i % 2 ? height : width)).toFixed(4)) };
  }
  return { canvas: cv, get chunks() { return chunks; }, get place() { return place; }, follow: p => { head = p; }, set, draw, chunkAt, boxAt };
}
