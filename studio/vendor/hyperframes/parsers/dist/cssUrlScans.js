// src/cssUrlScans.ts
var WS = /\s/;
var WORD = /\w/;
var BACKGROUND = /background/iy;
var IMAGE_SUFFIX = /-image/iy;
var URL_OPEN = /url\(/iy;
var REMOTE_SCHEME = /https?:\/\//iy;
var NON_LOCAL_SCHEME = /data:|file:|https?:\/\//iy;
var isWs = (char) => char !== void 0 && WS.test(char);
var isQuote = (char) => char === '"' || char === "'";
function endOfMatchAt(pattern, source, index) {
  pattern.lastIndex = index;
  return pattern.test(source) ? pattern.lastIndex : -1;
}
function memoForward(search) {
  let from = 0;
  let at = -1;
  return (start) => {
    if (start < from || start > at) {
      from = start;
      at = search(start);
    }
    return at;
  };
}
function finder(source, pattern) {
  return memoForward((start) => {
    pattern.lastIndex = start;
    return pattern.exec(source)?.index ?? source.length;
  });
}
function firstAccepted(source, candidates, accept) {
  return memoForward((start) => {
    let i = candidates(start);
    while (i < source.length && !accept(i)) i = candidates(i + 1);
    return i;
  });
}
function urlFinders(source) {
  return {
    ws: finder(source, /\S/g),
    stop: finder(source, /[)"']/g),
    close: finder(source, /\S/g)
  };
}
function quotedArgument(source, w, f, trimmed) {
  const quote = source[w];
  const e = f.stop(w + 1);
  if (e === w + 1 || source[e] !== quote) return null;
  if (trimmed && (isWs(source[w + 1]) || isWs(source[e - 1]))) return null;
  const z = f.close(e + 1);
  return source[z] === ")" ? { end: z + 1, quote, url: source.slice(w + 1, e) } : null;
}
function rawUrlArgument(source, start, f) {
  const w = f.ws(start);
  if (isQuote(source[w])) return quotedArgument(source, w, f, false);
  if (source[w] === ")") return w > start ? { end: w + 1, quote: "", url: source[w - 1] } : null;
  const e = f.stop(w);
  return source[e] === ")" ? { end: e + 1, quote: "", url: source.slice(w, e) } : null;
}
function trimmedUrlArgument(source, start, f) {
  const w = f.ws(start);
  if (isQuote(source[w])) return quotedArgument(source, w, f, true);
  const e = f.stop(w);
  if (source[w] === ")" || source[e] !== ")") return null;
  let j = e;
  while (isWs(source[j - 1])) j--;
  return { end: e + 1, quote: "", url: source.slice(w, j) };
}
function* urlMatches(source, argument) {
  const opener = /\burl\(/g;
  const f = urlFinders(source);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const arg = argument(source, open.index + 4, f);
    if (!arg) continue;
    yield { index: open.index, parts: [source.slice(open.index, arg.end), arg.quote, arg.url] };
    opener.lastIndex = arg.end;
  }
}
var cssUrlMatches = (source) => urlMatches(source, trimmedUrlArgument);
var rawCssUrlMatches = (source) => urlMatches(source, rawUrlArgument);
function replaceMatches(source, matches, replace) {
  const call = replace;
  let out = "";
  let kept = 0;
  for (const { index, parts } of matches) {
    out += source.slice(kept, index) + call(...parts);
    kept = index + parts[0].length;
  }
  return out + source.slice(kept);
}
function importTarget(source, w, f, quoteStop) {
  if (source.startsWith("url(", w)) {
    const arg = rawUrlArgument(source, w + 4, f);
    return arg && { end: arg.end, groups: [arg.quote, arg.url, void 0, void 0] };
  }
  const quote = source[w];
  if (!isQuote(quote)) return null;
  const e = quoteStop(w + 1);
  if (e === w + 1 || source[e] !== quote) return null;
  return { end: e + 1, groups: [void 0, void 0, quote, source.slice(w + 1, e)] };
}
function* cssImportMatches(source) {
  const opener = /@import/g;
  const ws = finder(source, /\S/g);
  const quoteStop = finder(source, /["']/g);
  const semicolon = finder(source, /;/g);
  const tail = finder(source, /\S/g);
  const f = urlFinders(source);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const w = ws(open.index + 7);
    const target = w > open.index + 7 ? importTarget(source, w, f, quoteStop) : null;
    if (!target) continue;
    const media = tail(target.end);
    const semi = semicolon(media);
    if (semi === source.length) continue;
    const end = tail(semi + 1);
    const full = source.slice(open.index, end);
    yield { index: open.index, parts: [full, ...target.groups, source.slice(media, semi)] };
    opener.lastIndex = end;
  }
}
function* urlHashRefMatches(source) {
  const opener = /url\(/gi;
  const ws = finder(source, /\S/g);
  const idEnd = finder(source, /[\s"')]/g);
  const close = finder(source, /\S/g);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const w = ws(open.index + 4);
    const quote = isQuote(source[w]) ? source[w] : "";
    const hash = w + quote.length;
    const e = source[hash] === "#" ? idEnd(hash + 1) : hash + 1;
    if (e === hash + 1 || quote && source[e] !== quote) continue;
    const post = e + quote.length;
    const z = close(post);
    if (source[z] !== ")") continue;
    const full = source.slice(open.index, z + 1);
    const id = source.slice(hash + 1, e);
    yield {
      index: open.index,
      parts: [full, source.slice(open.index, w), quote, id, source.slice(post, z + 1)]
    };
    opener.lastIndex = z + 1;
  }
}
function sceneFinders(source) {
  const closeWs = finder(source, /\S/g);
  const closer = (quote) => firstAccepted(
    source,
    finder(source, new RegExp(quote, "g")),
    (j) => source[closeWs(j + 1)] === ")"
  );
  let runEnd = -1;
  let runStart = -1;
  const wsRunStart = (end) => {
    if (end !== runEnd) {
      for (runEnd = runStart = end; isWs(source[runStart - 1]); ) runStart--;
    }
    return runStart;
  };
  return {
    ws: finder(source, /\S/g),
    lineEnd: finder(source, /[\n\r\u2028\u2029]/g),
    paren: finder(source, /\)/g),
    close: finder(source, /\S/g),
    closer: { '"': closer('"'), "'": closer("'") },
    quote: { '"': finder(source, /"/g), "'": finder(source, /'/g) },
    wsRunStart
  };
}
function sceneUrlAt(source, open, f) {
  const w = f.ws(open + 4);
  const quote = source[w];
  const line = f.lineEnd(w);
  const closing = isQuote(quote) ? f.closer[quote](w + 1) : line;
  if (closing < line) {
    const groups = [quote, source.slice(w + 1, closing), void 0, void 0];
    return { end: f.close(closing + 1) + 1, groups };
  }
  const paren = f.paren(w);
  if (paren === source.length) return null;
  const bodyEnd = Math.max(w, f.wsRunStart(paren));
  if (bodyEnd > line) return null;
  return { end: paren + 1, groups: ["", source.slice(w, bodyEnd), void 0, void 0] };
}
function sceneImportAt(source, open, f) {
  const w = f.ws(open + 7);
  const quote = source[w];
  if (w === open + 7 || !isQuote(quote)) return null;
  const closing = f.quote[quote](w + 1);
  if (closing >= f.lineEnd(w + 1)) return null;
  return { end: closing + 1, groups: [void 0, void 0, quote, source.slice(w + 1, closing)] };
}
function* sceneCssUrlMatches(source) {
  const opener = /url\(|@import/gi;
  const f = sceneFinders(source);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const at = open[0].length === 4 ? sceneUrlAt : sceneImportAt;
    const match = at(source, open.index, f);
    if (!match) continue;
    yield { index: open.index, parts: [source.slice(open.index, match.end), ...match.groups] };
    opener.lastIndex = match.end;
  }
}
function importRuleClose(source, w, paren, quote) {
  const url = endOfMatchAt(URL_OPEN, source, w);
  if (url >= 0) return paren(url) < source.length ? paren(url) : -1;
  if (!isQuote(source[w])) return -1;
  const close = quote(w + 1);
  return close > w + 1 && close < source.length ? close : -1;
}
function* importRuleMatches(source) {
  const opener = /@import/gi;
  const ws = finder(source, /\S/g);
  const paren = finder(source, /\)/g);
  const quote = finder(source, /["']/g);
  const tail = finder(source, /\S/g);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const w = ws(open.index + 7);
    const close = w > open.index + 7 ? importRuleClose(source, w, paren, quote) : -1;
    const z = close < 0 ? -1 : tail(close + 1);
    if (source[z] !== ";") continue;
    yield { index: open.index, parts: [source.slice(open.index, z + 1)] };
    opener.lastIndex = z + 1;
  }
}
function backgroundValueStart(source, at, ws) {
  let k = endOfMatchAt(BACKGROUND, source, at);
  if (k < 0) return -1;
  k = Math.max(k, endOfMatchAt(IMAGE_SUFFIX, source, k));
  const colon = ws(k);
  return source[colon] === ":" ? colon + 1 : -1;
}
function hasBackgroundImageDeclaration(source) {
  const ws = finder(source, /\S/g);
  const colonWs = finder(source, /\S/g);
  const valueEnd = finder(source, /[;}]/g);
  const tokenWs = finder(source, /\S/g);
  const imageValue = firstAccepted(source, finder(source, /gradient|url/gi), (i) => {
    const gradient = source[i] === "g" || source[i] === "G";
    if (gradient && WORD.test(source[i - 1] ?? "")) return false;
    return source[tokenWs(i + (gradient ? 8 : 3))] === "(";
  });
  const opener = /[;{]/g;
  for (let start = 0; start !== null; ) {
    const value = backgroundValueStart(source, ws(start), colonWs);
    if (value >= 0 && imageValue(value) < valueEnd(value)) return true;
    const next = opener.exec(source);
    start = next ? next.index + 1 : null;
  }
  return false;
}
function bareUrlArgument(source, start, f, head) {
  const w = f.ws ? f.ws(start) : start;
  const from = isQuote(source[w]) ? w + 1 : w;
  const body = head(from);
  const e = body < 0 ? body : f.stop(body);
  if (e <= body) return null;
  const close = isQuote(source[e]) ? f.close ? f.close(e + 1) : e + 1 : e;
  return source[close] === ")" ? { end: close + 1, quote: "", url: source.slice(from, e) } : null;
}
var remoteHead = (source) => (at) => endOfMatchAt(REMOTE_SCHEME, source, at);
var localHead = (source) => (at) => endOfMatchAt(NON_LOCAL_SCHEME, source, at) < 0 ? at : -1;
function* remoteBackgroundUrlMatches(source) {
  const opener = /background/gi;
  const ws = finder(source, /\S/g);
  const valueEnd = finder(source, /[;}"']/g);
  const f = urlFinders(source);
  const head = remoteHead(source);
  const urlAt = (open) => bareUrlArgument(source, open + 4, f, head);
  const firstUrl = firstAccepted(source, finder(source, /url\(/gi), (i) => urlAt(i) !== null);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const value = backgroundValueStart(source, open.index, ws);
    if (value < 0) continue;
    const start = ws(value);
    const url = firstUrl(start);
    const arg = url < valueEnd(start) ? urlAt(url) : null;
    if (!arg) continue;
    yield { index: open.index, parts: [source.slice(open.index, arg.end), arg.url] };
    opener.lastIndex = arg.end;
  }
}
function* fontFaceUrlMatches(source, head) {
  const opener = /url\(/gi;
  const f = { stop: finder(source, /[)"']/g) };
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const arg = bareUrlArgument(source, open.index + 4, f, head);
    if (!arg) continue;
    yield { index: open.index, parts: [source.slice(open.index, arg.end), arg.url] };
    opener.lastIndex = arg.end;
  }
}
var remoteFontFaceUrlMatches = (source) => fontFaceUrlMatches(source, remoteHead(source));
var localFontFaceUrlMatches = (source) => fontFaceUrlMatches(source, localHead(source));
function bareOrQuotedFinders(source) {
  return {
    ws: finder(source, /\S/g),
    quote: { '"': finder(source, /"/g), "'": finder(source, /'/g) },
    bareEnd: finder(source, /[\s"')]/g),
    quotedClose: finder(source, /\S/g),
    bareClose: finder(source, /\S/g)
  };
}
function bareOrQuotedArgument(source, start, f) {
  const w = f.ws(start);
  const quote = source[w];
  if (isQuote(quote)) {
    const e2 = f.quote[quote](w + 1);
    if (e2 === w + 1 || e2 === source.length) return null;
    const body = source.slice(w + 1, e2);
    const z2 = f.quotedClose(e2 + 1);
    const groups = quote === '"' ? [body, void 0, void 0] : [void 0, body, void 0];
    return source[z2] === ")" ? { end: z2 + 1, groups } : null;
  }
  const e = f.bareEnd(w);
  const z = e === w ? -1 : f.bareClose(e);
  return source[z] === ")" ? { end: z + 1, groups: [void 0, void 0, source.slice(w, e)] } : null;
}
function* bareOrQuotedCssUrlMatches(source) {
  const opener = /\burl\(/gi;
  const f = bareOrQuotedFinders(source);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const arg = bareOrQuotedArgument(source, open.index + 4, f);
    if (!arg) continue;
    yield { index: open.index, parts: [source.slice(open.index, arg.end), ...arg.groups] };
    opener.lastIndex = arg.end;
  }
}
function lastUrlBefore(source) {
  const f = bareOrQuotedFinders(source);
  let acceptedArg = null;
  const nextUrl = firstAccepted(source, finder(source, /url\(/gi), (i) => {
    acceptedArg = bareOrQuotedArgument(source, i + 4, f);
    return acceptedArg !== null;
  });
  let last = null;
  let next = nextUrl(0);
  let nextArg = acceptedArg;
  return (limit) => {
    while (next < limit && nextArg) {
      last = { at: next, arg: nextArg };
      next = nextUrl(next + 1);
      nextArg = acceptedArg;
    }
    return last;
  };
}
function* maskImageUrlMatches(source) {
  const opener = /\b(?:-webkit-)?mask-image/gi;
  const ws = finder(source, /\S/g);
  const valueEnd = finder(source, /[;{}]/g);
  const urlBefore = lastUrlBefore(source);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const colon = ws(opener.lastIndex);
    const value = source[colon] === ":" ? ws(colon + 1) : -1;
    const url = value < 0 ? null : urlBefore(valueEnd(value));
    if (!url || url.at < value) continue;
    const { end, groups } = url.arg;
    yield { index: open.index, parts: [source.slice(open.index, end), ...groups] };
    opener.lastIndex = end;
  }
}
function* styleBlockMatches(source) {
  const opener = /<style\b/gi;
  const tagEnd = finder(source, />/g);
  const closer = finder(source, /<\/style>/gi);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const body = tagEnd(open.index + 6) + 1;
    const close = body > source.length ? source.length : closer(body);
    if (close === source.length) return;
    yield {
      index: open.index,
      parts: [source.slice(open.index, close + 8), source.slice(body, close)]
    };
    opener.lastIndex = close + 8;
  }
}
function* fontFaceBlockMatches(source) {
  const opener = /@font-face/gi;
  const ws = finder(source, /\S/g);
  const brace = finder(source, /\}/g);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const w = ws(open.index + 10);
    const close = source[w] === "{" ? brace(w + 1) : source.length;
    if (close === source.length) continue;
    yield {
      index: open.index,
      parts: [source.slice(open.index, close + 1), source.slice(w + 1, close)]
    };
    opener.lastIndex = close + 1;
  }
}
function* blockCommentMatches(source) {
  const opener = /\/\*/g;
  const closer = finder(source, /\*\//g);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const close = closer(open.index + 2);
    if (close === source.length) return;
    yield { index: open.index, parts: [source.slice(open.index, close + 2)] };
    opener.lastIndex = close + 2;
  }
}
function* stylesheetLinkMatches(source) {
  const opener = /<link\b/gi;
  const tagEnd = finder(source, />/g);
  const rel = finder(source, /\brel=["']stylesheet["']/gi);
  for (let open = opener.exec(source); open; open = opener.exec(source)) {
    const end = tagEnd(open.index + 5);
    if (end === source.length) return;
    if (rel(open.index + 5) > end) continue;
    yield { index: open.index, parts: [source.slice(open.index, end + 1)] };
    opener.lastIndex = end + 1;
  }
}
function* cssRuleMatches(source) {
  const ruleStart = finder(source, /[^{}]/g);
  const brace = finder(source, /[{}]/g);
  const close = finder(source, /\}/g);
  for (let at = 0; at < source.length; ) {
    const start = ruleStart(at);
    const open = brace(start);
    if (source[open] !== "{") {
      at = open + 1;
      continue;
    }
    const end = close(open + 1);
    if (end === source.length) return;
    const selector = source.slice(start, open);
    yield {
      index: start,
      parts: [source.slice(start, end + 1), selector, source.slice(open + 1, end)]
    };
    at = end + 1;
  }
}
export {
  bareOrQuotedCssUrlMatches,
  blockCommentMatches,
  cssImportMatches,
  cssRuleMatches,
  cssUrlMatches,
  fontFaceBlockMatches,
  hasBackgroundImageDeclaration,
  importRuleMatches,
  localFontFaceUrlMatches,
  maskImageUrlMatches,
  rawCssUrlMatches,
  remoteBackgroundUrlMatches,
  remoteFontFaceUrlMatches,
  replaceMatches,
  sceneCssUrlMatches,
  styleBlockMatches,
  stylesheetLinkMatches,
  urlHashRefMatches
};
