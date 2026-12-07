// Check, Feedback (Góp ý) and History panels of the studio. studio.html registers them: live.pop(S) draws the open one, live.act(a, el) answers a click.
// All state is in the page's S (S.check, S.hist, S.lanes, S.fb); the server (tools/run/studiolive.mjs) holds the truth.
export const STAGES = ['Script', 'Voice', 'Grey draft', 'People', 'Place + things', 'Light + effects', 'Camera', 'Check', 'Make the video'];
const CIRC = '①②③④⑤⑥⑦⑧⑨', esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const post = (u, b, ms = 15000) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(ms) }).then(r => r.json());
export const CHECK_MS = 100000;
export function createLive(c) {
  const { S, FILM, t, fmt, FPS, fNow, seek, render, renderLayer } = c;
  S.check = { ran: false, green: false }; S.hist = []; S.lanes = []; S.fb = { stage: 6, text: '', sent: null };
  const live = {
    async loadCheck() { S.check = await fetch(`/api/check?film=${FILM}`).then(r => r.json()); render(); },
    async loadLanes() { S.lanes = await fetch(`/api/lanes?film=${FILM}`).then(r => r.json()); if (S.pop === 'note') renderLayer(); },
    async loadHist() { S.hist = await fetch(`/api/history?film=${FILM}`).then(r => r.json()); if (S.pop === 'hist') renderLayer(); },
    pop(r) {
      const left = (o, w = 370) => `left:${Math.max(8, Math.min(r.left - o, innerWidth - w))}px`;
      if (S.pop === 'hist') { const H = S.hist;
        return `<div class="pop" style="${left(0)}"><h4>${t('live.hist.title')}</h4><div class="sub">${t('live.hist.sub')}</div>${H.length ? H.slice(0, 8).map(x => `<div class="hi"><span class="tm">${new Date(x.t).toTimeString().slice(0, 8)}</span><div>${esc(x.what)}<code>film.json</code></div>${x.now ? `<span class="bk" style="color:var(--green)">${t('live.hist.now')}</span>` : `<button class="bk" data-a="restore" data-v="${x.id}">${t('live.hist.back')}</button>`}</div>`).join('') : `<div class="sub">${t('live.hist.none')}</div>`}</div>`; }
      if (S.pop === 'check') { const k = S.check, red = (k.rows || []).filter(x => x.lvl === 'FAIL'), amb = (k.rows || []).filter(x => x.lvl !== 'FAIL');
        const sub = S.checking ? t('live.check.running') : S.checkErr ? t('live.check.failed', { msg: S.checkErr }) : !k.ran ? t('live.check.never') : k.stale ? t('live.check.stale') : red.length ? t('live.check.red', { n: red.length }) : t('live.check.green');
        const row = (x, col, go) => `<div class="ci" ${go ? `data-a="gocheck" data-v="${(k.rows || []).indexOf(x)}"` : 'style="cursor:default"'}><i class="d" style="background:var(--${col})"></i><div><b>${esc(x.gate)} · ${esc(x.where || x.id || '')}${x.frame != null ? ' · ' + fmt(x.frame / FPS) : ''}</b><p>${esc(x.msg)}</p></div>${go ? `<span class="go">${t('live.check.go')}</span>` : ''}</div>`;
        return `<div class="pop" style="${left(120)};max-height:70vh;overflow:auto"><h4>${t('live.check.title')}</h4><div class="sub">${sub}</div>${red.map(x => row(x, 'red', x.frame != null)).join('')}${amb.map(x => row(x, 'amber', false)).join('')}${k.ran && !k.stale && !red.length ? `<div class="ci" style="cursor:default"><i class="d" style="background:var(--green)"></i><div><b>${t('live.check.allok')}</b></div></div>` : ''}<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn y" data-a="runcheck" ${S.checking ? 'disabled' : ''}>${t('live.check.run')}</button></div></div>`; }
      if (S.pop === 'note') { const f = S.fb, mine = S.lanes.slice(0, 5);
        return `<div class="pop" style="${left(80, 380)};width:380px"><h4>${t('live.fb.title')}</h4><div class="sub">${t('live.fb.sub')}</div>
        <div class="kh">${STAGES.map((k, i) => `<button class="ch ${f.stage === i ? 'on' : ''}" data-a="fbstage" data-v="${i}">${CIRC[i]} ${t('live.stage.' + i)}</button>`).join('')}</div>
        <div class="gh">${t('live.fb.about', { time: fmt(S.t) })}</div><textarea class="inp" id="fbTx" rows="3" placeholder="${t('live.fb.ph')}">${esc(f.text)}</textarea>
        <div class="row" style="justify-content:flex-end;margin-top:10px">${f.sent ? `<span class="note" style="color:var(--green);margin-right:auto">${t('live.fb.sent', { stage: t('live.stage.' + (f.sent.stage - 1)) })}</span>` : ''}<button class="btn y" data-a="fbsend">${t('live.fb.send', { n: CIRC[f.stage] })}</button></div>
        ${mine.length ? `<div class="gh">${t('live.fb.items')}</div>${mine.map(x => `<div class="hi"><span class="tm" style="width:24px">${CIRC[x.stage - 1]}</span><div>${esc(x.text)}<code>${fmt(x.frame / FPS)}</code></div><span class="bk" style="color:var(--${x.status === 'done' ? 'green' : x.status === 'taken' ? 'amber' : 'dim'})">${t('live.st.' + x.status)}</span></div>`).join('')}` : ''}</div>`; }
      return '';
    },
    async act(a, v) {
      if (a === 'restore') { await post('/api/restore', { film: FILM, id: v }); S.pop = null; renderLayer(); return true; }   // film.json changed: the page reloads (external)
      if (a === 'runcheck') { if (S.checking) return true; S.checking = true; S.checkErr = null; renderLayer();
        try { const r = await post('/api/check', { film: FILM }, CHECK_MS); if (r.error) throw new Error(r.error); S.check = await fetch(`/api/check?film=${FILM}`, { signal: AbortSignal.timeout(15000) }).then(r => r.json()); }
        catch (e) { S.checkErr = e.name === 'TimeoutError' ? t('live.check.timeout') : e.message; }
        S.checking = false; render(); S.pop = 'check'; renderLayer(); return true; }
      if (a === 'gocheck') { const x = S.check.rows?.[+v]; if (!x || x.frame == null) return true; seek((x.frame + 0.01) / FPS); S.checkRed = { frame: x.frame, label: `${x.gate} · ${x.msg}`.slice(0, 90) }; S.pop = null; render(); return true; }
      if (a === 'fbstage') { S.fb.text = document.getElementById('fbTx')?.value ?? S.fb.text; S.fb.stage = +v; S.fb.sent = null; renderLayer(); return true; }
      if (a === 'fbsend') { const text = (document.getElementById('fbTx')?.value || '').trim(); if (!text) return true;
        const sel = S.sel ? { ...S.sel } : null, item = await post('/api/feedback', { film: FILM, stage: S.fb.stage + 1, frame: fNow(), selection: sel, text });
        if (item.error) { S.fb.sent = null; return true; } S.fb.text = ''; S.fb.sent = item; await live.loadLanes(); renderLayer(); return true; }
      return false;
    },
    open(a) { if (a === 'hist') live.loadHist(); if (a === 'note') { S.fb.sent = null; live.loadLanes(); } if (a === 'check') live.loadCheck(); },
  };
  return live;
}
