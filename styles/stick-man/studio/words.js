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
  <div class="gh">${c.t('words.voice')}</div><div class="chips"><button class="ch" data-a="reread" data-v="${esc(c.WJ[wi].line)}" ${c.voiceMsg?.busy ? 'disabled' : ''}>${c.t('words.reread')}</button></div>${c.voiceMsg ? `<p class="note" data-raw>${esc(c.voiceMsg.text)}</p>` : ''}
  <div class="gh">${c.t('words.style')}</div>${row('cap-place', PLACES, c.caps.place || 'center', 'words.place')}
  <div class="gh">${c.t('words.size')}</div>${row('cap-size', SIZES, c.caps.size || 'M', 'words.sizeOpt')}
  ${c.keep(c.t('words.keepWhat'), c.t('words.goal'))}`;
}

export function paneSound(S, c) {
  const x = c.SOUNDS[S.sel.i]; if (!x) return '';
  return `<div class="gh" style="margin-top:14px">${c.t('snd.title')} <small>${c.fmt(x.t)}</small></div>
  const chip = (act, v, on, label, raw) => `<button class="ch ${on ? 'on' : ''}" data-a="${act}" data-v="${v}" ${raw ? 'data-raw' : ''}>${label}</button>`, under = (x.strength ?? 0.5) <= 0.4;
  <div class="chips">${c.NAMES.map(n => chip('s-name', n, n === x.name, esc(c.tx('sound', n)), true)).join('')}</div>
  <div class="gh">${c.t('snd.putOn')}</div><div class="chips">${x.on ? chip('s-at', 'word', true, c.t('snd.onWord', { word: esc(x.on) }), true) : ''}${chip('s-at', 'cur', !x.on, c.t('snd.atFrame'))}</div>
  <div class="gh">${c.t('snd.volume')}</div><div class="chips">${chip('s-vol', 'under', under, c.t('snd.vol.under'))}${chip('s-vol', 'equal', !under, c.t('snd.vol.equal'))}</div>
  <p class="note">${c.t('snd.note')}</p>
  <div class="chips" style="margin-top:12px"><button class="ch" data-a="s-play">▶ ${c.t('snd.preview')}</button></div>${c.keep(c.t('snd.keepWhat'), c.t('snd.goal'))}`;
}
