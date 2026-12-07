// The Words tab and the Sound pane of the studio (prototype: Words panel, Words/Voice/Sound lanes).
// Pure markup from the studio's state; the studio wires the clicks (data-a="cap-size" | "cap-place", #capIn) and posts /api/words.
// Data: film.json acts[0].words.captions { mode, size?, place?, text? } (engine/captions.js); the voice and words.json never change here.
export const SIZES = ['S', 'M', 'L'], PLACES = ['center', 'bottom', 'follow'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// the word under the selection, else under the playhead
export const wordOf = (S, wordAtT) => S.sel?.k === 'word' ? S.sel.w : wordAtT(S.t);

export function paneWords(S, c) {   // c: { t, WORDS, WJ, LINES, caps, wordAtT, fmt, keep, chunkOf }
  const wi = wordOf(S, c.wordAtT), w = c.WORDS[wi], key = `${c.WJ[wi].line}:${c.WJ[wi].i}`, shown = c.caps.text?.[key] ?? w[0], ch = c.chunkOf(wi);
  const row = (act, arr, cur, lab) => `<div class="chips">${arr.map(o => `<button class="ch ${o === cur ? 'on' : ''}" data-a="${act}" data-v="${o}" ${o === 'follow' ? 'disabled style="opacity:.4" title="' + c.t('toast.soon') + '"' : ''}>${c.t(`${lab}.${o}`)}</button>`).join('')}</div>`;
  return `<p class="hint">${c.t('words.hint')}</p>
  <div class="gh">${c.t('words.onScreen')} <small data-raw>${c.t('words.shownAs', { word: esc(w[0]), time: c.fmt(w[1]) })}</small></div>
  <input class="inp" id="capIn" value="${esc(shown)}" data-w="${wi}" data-key="${key}" data-orig="${esc(w[0])}">
  <p class="note">${c.t('words.perBeat', { n: ch.words.length, text: `<b data-raw>${esc(ch.text)}</b>` })}</p>
  <div class="gh">${c.t('words.line', { n: w[3] })}</div><textarea class="inp" rows="3" readonly data-raw>${esc(c.LINES[w[3]])}</textarea>
  <p class="note">${c.t('words.voiceKept')}</p>
  <div class="gh">${c.t('words.style')}</div>${row('cap-place', PLACES, c.caps.place || 'center', 'words.place')}
  <div class="gh">${c.t('words.size')}</div>${row('cap-size', SIZES, c.caps.size || 'M', 'words.sizeOpt')}
  ${c.keep(c.t('words.keepWhat'), c.t('words.goal'))}`;
}

export function paneSound(S, c) {   // read-only: the cue's name, time, word and strength
  const x = c.SOUNDS[S.sel.i]; if (!x) return '';
  return `<div class="gh" style="margin-top:14px">${c.t('snd.title')} <small>${c.fmt(x.t)}</small></div>
  <div class="prow on"><b data-raw>${esc(c.tx('sound', x.name))}</b></div>
  <p class="note">${c.t('snd.on', { word: `<b data-raw>${esc(x.on || '–')}</b>`, time: c.fmt(x.t) })}${x.strength != null ? ' · ' + c.t('snd.strength', { n: x.strength }) : ''}</p>
  <p class="note">${c.t('snd.readonly')}</p>${c.keep(c.t('snd.keepWhat'), c.t('toast.soon'))}`;
}
