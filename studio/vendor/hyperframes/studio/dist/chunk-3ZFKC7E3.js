// src/player/lib/mediaFetch.ts
var describe = (reader, status, code, retries) => `${reader} range fetch failed: ${status === null ? `network ${code}` : `HTTP ${status}`} after ${retries} retries`;
var MediaFetchError = class extends Error {
  constructor(reader, status, code, start = null) {
    super(describe(reader, status, code, 0));
    this.reader = reader;
    this.status = status;
    this.code = code;
    this.start = start;
  }
  reader;
  status;
  code;
  start;
  name = "MediaFetchError";
  retries = 0;
  setRetries(retries) {
    this.retries = retries;
    this.message = describe(this.reader, this.status, this.code, retries);
  }
};
var MAX_RETRIES = 2;
var SILENT_BODY_STALL_MS = 8e3;
var THUMBNAIL_RANGE_BYTES = 512 * 1024;
var POOLED_READER_CACHE_BYTES = 16 * 1024 * 1024;
var rangeStart = (init, closed) => (closed ? /^bytes=(\d+)-\d*$/ : /^bytes=(\d+)-$/).exec(
  new Headers(init?.headers).get("Range") ?? ""
)?.[1];
function boundedRange(init) {
  const start = rangeStart(init, false);
  if (start === void 0) return init;
  const headers = new Headers(init?.headers);
  headers.set("Range", `bytes=${start}-${Number(start) + THUMBNAIL_RANGE_BYTES - 1}`);
  return { ...init, headers };
}
function rangesReadable(init, response) {
  const asked = rangeStart(init, true);
  const shown = /^bytes (\d+)-\d+\/\d+$/.exec(response.headers.get("Content-Range") ?? "")?.[1];
  return response.status === 206 && asked !== void 0 && shown === asked;
}
var isAbort = (error) => error?.name === "AbortError";
function networkCode(error) {
  const cause = error?.cause;
  if (typeof cause?.code === "string") return cause.code;
  const name = error?.name;
  return typeof name === "string" ? name : "unknown";
}
var typedFailure = (reader, error, start) => isAbort(error) ? error : new MediaFetchError(reader, null, networkCode(error), start);
function watchedRequest(reader, parents, end) {
  const controller = new AbortController();
  let stalled = false;
  let timer;
  const unlinks = parents.map((parent) => {
    const follow = () => controller.abort(parent.reason);
    parent.addEventListener("abort", follow, { once: true });
    return () => parent.removeEventListener("abort", follow);
  });
  const done = () => {
    clearTimeout(timer);
    for (const unlink of unlinks.splice(0)) unlink();
  };
  controller.signal.addEventListener("abort", done, { once: true });
  for (const parent of parents) if (parent.aborted) controller.abort(parent.reason);
  const wait = (pending) => {
    if (reader !== "thumbnail") return pending;
    return new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        stalled = true;
        const reason = new DOMException(`No bytes for ${SILENT_BODY_STALL_MS} ms`, "TimeoutError");
        reject(reason);
        controller.abort(reason);
      }, SILENT_BODY_STALL_MS);
      void pending.then(resolve, reject).finally(() => clearTimeout(timer));
    });
  };
  const failure = (error, start) => stalled ? new MediaFetchError(reader, null, "stalled", start) : typedFailure(reader, error, start);
  return { signal: controller.signal, wait, done, failure, end };
}
function typedBody(body, start, request) {
  const source = body.getReader();
  const stopped = () => request.end?.atTarget?.aborted && request.end.ended(start);
  request.signal.addEventListener("abort", stopped, { once: true });
  return new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await request.wait(source.read());
        if (!done) return controller.enqueue(value);
        request.done();
        request.end?.ended(start);
        controller.close();
      } catch (error) {
        request.done();
        controller.error(request.failure(error, start));
      }
    },
    cancel: (reason) => {
      request.done();
      return source.cancel(reason);
    }
  });
}
async function typedFetch(reader, input, sent, asked, request) {
  let response;
  try {
    response = await fetch(input, { ...sent, cache: "no-store", signal: request.signal });
  } catch (error) {
    request.done();
    throw request.failure(error, asked);
  }
  if (response.ok) return response;
  request.done();
  throw new MediaFetchError(reader, response.status, null, asked);
}
function typedResponse(response, asked, request) {
  if (!response.body) {
    request.done();
    return response;
  }
  const { status, statusText, headers } = response;
  const body = typedBody(response.body, status === 206 ? asked : 0, request);
  return new Response(body, { status, statusText, headers });
}
var OTHER_ADDRESS = "OtherAddress";
var addressOf = (input) => typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
function oneAddress(reader) {
  let address;
  return (input, asked) => {
    address ??= addressOf(input);
    if (addressOf(input) !== address) throw new MediaFetchError(reader, null, OTHER_ADDRESS, asked);
  };
}
var EMPTY_RANGE_MESSAGE = "Range response ended without delivering any data.";
var exhaustedFailures = /* @__PURE__ */ new WeakMap();
var reportedFailures = /* @__PURE__ */ new WeakSet();
var startOf = (error) => error instanceof MediaFetchError ? error.start : null;
var rememberExhausted = (reader, error, failed) => {
  if (error instanceof MediaFetchError) error.setRetries(failed);
  else if (error && typeof error === "object") {
    exhaustedFailures.set(error, exhaustedError(reader, error, failed));
  }
};
var exhaustedError = (reader, error, retries) => {
  if (error instanceof MediaFetchError) {
    error.setRetries(retries);
    return error;
  }
  const code = error instanceof Error && error.message === EMPTY_RANGE_MESSAGE ? "ERR_EMPTY_RESPONSE" : networkCode(error);
  const wrapped = new MediaFetchError(reader, null, code, null);
  wrapped.setRetries(retries);
  return wrapped;
};
var neverRetried = (error) => error instanceof MediaFetchError && (error.code === OTHER_ADDRESS || error.status !== null && error.status < 500);
function selfContainedFormats(mediabunny) {
  return mediabunny.ALL_FORMATS.filter((format) => format !== mediabunny.HLS);
}
function mediaUrlSourceOptions(reader) {
  const only = oneAddress(reader);
  const failuresByStart = /* @__PURE__ */ new Map();
  const inFlightReads = new AbortController();
  let ranges = reader === "thumbnail" ? "unknown" : "hidden";
  let etag;
  const noteEtag = (response) => void (etag ??= response.headers.get("ETag") ?? void 0);
  const fetchFn = async (input, init) => {
    const sent = ranges === "readable" ? boundedRange(init) : init;
    const asked = Number(rangeStart(sent, true) ?? 0);
    only(input, asked);
    const request = watchedRequest(
      reader,
      init?.signal ? [inFlightReads.signal, init.signal] : [inFlightReads.signal],
      { ended: (start) => failuresByStart.delete(start), atTarget: init?.signal }
    );
    const response = await typedFetch(reader, input, sent ?? {}, asked, request);
    if (ranges !== "hidden") ranges = rangesReadable(sent, response) ? "readable" : "hidden";
    noteEtag(response);
    return typedResponse(response, asked, request);
  };
  const getRetryDelay = (_previousAttempts, error) => {
    if (isAbort(error) || inFlightReads.signal.aborted) return null;
    const start = startOf(error);
    const failed = failuresByStart.get(start) ?? 0;
    if (neverRetried(error) || failed >= MAX_RETRIES) {
      rememberExhausted(reader, error, failed);
      return null;
    }
    if (error instanceof MediaFetchError) error.setRetries(failed);
    failuresByStart.set(start, failed + 1);
    return 0.5 * (failed + 1);
  };
  const cancelReads = () => inFlightReads.abort(new DOMException("Media reads cancelled", "AbortError"));
  const etagOf = () => etag;
  if (reader === "probe") return { fetchFn, getRetryDelay, cancelReads, etagOf };
  return { fetchFn, getRetryDelay, cancelReads, etagOf, maxCacheSize: POOLED_READER_CACHE_BYTES };
}
var RETRY_LOG_MESSAGES = /* @__PURE__ */ new Set([
  "Retrying failed fetch. Error:",
  "Error while reading response stream. Attempting to resume.",
  "Retrying range request that ended without delivering any data."
]);
var configuredLoggers = /* @__PURE__ */ new WeakSet();
function configureMediabunnyLogging(mediabunny) {
  if (!("Logging" in mediabunny) || !("LogLevel" in mediabunny)) return;
  const { Logging, LogLevel } = mediabunny;
  if (!Logging || !LogLevel || configuredLoggers.has(Logging)) return;
  configuredLoggers.add(Logging);
  Logging.level = LogLevel.Silent;
  Logging.on("error", (args) => {
    if (typeof args[0] === "string" && RETRY_LOG_MESSAGES.has(args[0])) {
      console.warn(...args);
    } else {
      console.error(...args);
    }
  });
  Logging.on("warn", (args) => console.warn(...args));
  Logging.on("info", (args) => console.info(...args));
}
var mediaFailureOf = (error) => {
  if (error instanceof MediaFetchError) return error;
  if (error && typeof error === "object") return exhaustedFailures.get(error) ?? null;
  return null;
};
function reportMediaFetchFailure(error) {
  const failure = mediaFailureOf(error);
  if (!failure) return false;
  if (!reportedFailures.has(failure)) {
    reportedFailures.add(failure);
    console.error(failure);
  }
  return true;
}

export {
  MediaFetchError,
  selfContainedFormats,
  mediaUrlSourceOptions,
  configureMediabunnyLogging,
  reportMediaFetchFailure
};
