import {
  __export,
  define_HF_TELEMETRY_OPT_OUT_VALUES_default
} from "./chunk-GDV33UJW.js";

// src/player/lib/time.ts
var STUDIO_PREVIEW_FPS = 30;
var clampToDuration = (time, duration) => Math.max(0, duration > 0 ? Math.min(duration, time) : time);
function formatTime(time) {
  if (!Number.isFinite(time) || time < 0) return "00:00";
  const mins = Math.floor(time / 60);
  const secs = Math.floor(time % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}
function secondsToFrame(time, fps) {
  if (!Number.isFinite(time) || time <= 0) return 0;
  if (!Number.isFinite(fps) || fps <= 0) return 0;
  return Math.round(time * fps);
}
function frameToSeconds(frame, fps) {
  if (!Number.isFinite(frame) || frame <= 0) return 0;
  if (!Number.isFinite(fps) || fps <= 0) return 0;
  return frame / fps;
}
function stepFrameTime(time, deltaFrames, fps) {
  const currentFrame = secondsToFrame(time, fps);
  const nextFrame = Math.max(0, currentFrame + deltaFrames);
  return frameToSeconds(nextFrame, fps);
}
function formatFrameTime(time, duration, fps) {
  const currentFrame = secondsToFrame(time, fps);
  const totalFrames = secondsToFrame(duration, fps);
  return `${currentFrame}f / ${totalFrames}f`;
}

// src/player/store/liveTime.ts
var timeListeners = /* @__PURE__ */ new Set();
var latestTime = 0;
var seekCount = 0;
var liveTime = {
  notify: (time) => {
    latestTime = time;
    timeListeners.forEach((listener) => listener(time));
  },
  notifySeek: (time) => {
    seekCount += 1;
    liveTime.notify(time);
  },
  seekCount: () => seekCount,
  latest: () => latestTime,
  subscribe: (listener) => {
    timeListeners.add(listener);
    return () => timeListeners.delete(listener);
  }
};

// src/player/store/playerStore.ts
import { create as create2 } from "zustand";

// src/player/store/playerStoreDevHandle.ts
function isDevBuild() {
  try {
    return import.meta.env.DEV === true;
  } catch {
    return false;
  }
}
function attachPlayerStoreDevHandle(store) {
  if (!isDevBuild() || typeof window === "undefined") return;
  window.__playerStore = store;
}

// src/player/lib/timelineText.ts
import {
  MAX_ELEMENT_VALUE,
  MAX_TIMELINE_TEXT,
  readTextLayer
} from "@hyperframes/core/runtime/editing-port";

// src/utils/rounding.ts
function roundTo3(val) {
  return Math.round(val * 1e3) / 1e3;
}
function roundToLayoutPx(val) {
  return Math.round(val);
}
function roundToLayoutSize(size) {
  return {
    width: roundToLayoutPx(Math.max(1, size.width)),
    height: roundToLayoutPx(Math.max(1, size.height))
  };
}
function roundToCenti(val) {
  return Math.round(val * 100) / 100;
}

// src/components/editor/colorValue.ts
function clampChannel(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}
function clampAlpha(value) {
  return Math.max(0, Math.min(1, value));
}
function toHex(value) {
  return clampChannel(value).toString(16).padStart(2, "0");
}
function formatAlpha(value) {
  return `${roundToCenti(clampAlpha(value))}`;
}
function parseComponent(value, scale) {
  return value.endsWith("%") ? Number(value.slice(0, -1)) * scale / 100 : Number(value);
}
var NUMBER = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
var COMMA_RGB = new RegExp(
  String.raw`^rgba?\(\s*(${NUMBER})\s*,\s*(${NUMBER})\s*,\s*(${NUMBER})(?:\s*,\s*(${NUMBER}))?\s*\)$`
);
var SPACE_RGB = new RegExp(
  String.raw`^rgba?\(\s*(${NUMBER}%?)\s+(${NUMBER}%?)\s+(${NUMBER}%?)(?:\s*\/\s*(${NUMBER}%?))?\s*\)$`
);
function parseSerializedColor(value) {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed === "transparent") {
    return { red: 0, green: 0, blue: 0, alpha: 0 };
  }
  const hex = trimmed.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    const digits = hex[1].length <= 4 ? [...hex[1]].map((digit) => digit + digit).join("") : hex[1];
    return {
      red: Number.parseInt(digits.slice(0, 2), 16),
      green: Number.parseInt(digits.slice(2, 4), 16),
      blue: Number.parseInt(digits.slice(4, 6), 16),
      alpha: digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1
    };
  }
  const rgba = trimmed.match(COMMA_RGB) ?? trimmed.match(SPACE_RGB);
  if (rgba) {
    return {
      red: clampChannel(parseComponent(rgba[1], 255)),
      green: clampChannel(parseComponent(rgba[2], 255)),
      blue: clampChannel(parseComponent(rgba[3], 255)),
      alpha: clampAlpha(rgba[4] != null ? parseComponent(rgba[4], 1) : 1)
    };
  }
  return null;
}
var colorContext = null;
function canResolveInBrowser(value) {
  return typeof document !== "undefined" && typeof CSS !== "undefined" && CSS.supports("color", value) && !/\bcurrentcolor\b|\bvar\s*\(|\blight-dark\s*\(/i.test(value);
}
function parseBrowserColor(value) {
  try {
    if (!canResolveInBrowser(value)) return null;
    colorContext ??= document.createElement("canvas").getContext("2d");
    if (!colorContext) return null;
    return parseCanvasColor(
      colorContext,
      `color(from ${value} srgb r g b / alpha)`,
      parseSrgbSerialization
    ) ?? parseCanvasColor(colorContext, value, parseSerializedColor);
  } catch {
    return null;
  }
}
function parseCanvasColor(context, value, parse) {
  const serialized = readCanvasColor(context, value);
  return serialized === null ? null : parse(serialized);
}
function readCanvasColor(context, value) {
  context.fillStyle = "transparent";
  context.fillStyle = value;
  const first = context.fillStyle;
  context.fillStyle = "white";
  context.fillStyle = value;
  return typeof first === "string" && first === context.fillStyle ? first : null;
}
function parseSrgbSerialization(serialized) {
  const match = serialized.match(/^color\(srgb ([^ ]+) ([^ ]+) ([^ /)]+)(?: \/ ([^)]+))?\)$/);
  if (!match) return null;
  const channels = match.slice(1, 4).map(Number);
  const alpha = match[4] === void 0 ? 1 : Number(match[4]);
  if (!channels.every(Number.isFinite) || !Number.isFinite(alpha)) return null;
  return {
    red: clampChannel(channels[0] * 255),
    green: clampChannel(channels[1] * 255),
    blue: clampChannel(channels[2] * 255),
    alpha: clampAlpha(alpha)
  };
}
function parseCssColor(value) {
  return parseSerializedColor(value) ?? parseBrowserColor(value.trim());
}
function resolvePickerColor(value, element, fallback) {
  const view = element?.ownerDocument.defaultView;
  const parsed = (value ? parseCssColor(value) : null) ?? (element && view ? parseCssColor(view.getComputedStyle(element).color) : null);
  return parsed ? toHexColor(parsed) : fallback;
}
function toHexColor(color) {
  return `#${toHex(color.red)}${toHex(color.green)}${toHex(color.blue)}`;
}
function formatCssColor(color) {
  const red = clampChannel(color.red);
  const green = clampChannel(color.green);
  const blue = clampChannel(color.blue);
  const alpha = clampAlpha(color.alpha);
  if (alpha >= 1) {
    return `rgb(${red}, ${green}, ${blue})`;
  }
  return `rgba(${red}, ${green}, ${blue}, ${formatAlpha(alpha)})`;
}
function rgbToHsv(color) {
  const red = clampChannel(color.red) / 255;
  const green = clampChannel(color.green) / 255;
  const blue = clampChannel(color.blue) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === red) {
      hue = 60 * ((green - blue) / delta % 6);
    } else if (max === green) {
      hue = 60 * ((blue - red) / delta + 2);
    } else {
      hue = 60 * ((red - green) / delta + 4);
    }
  }
  if (hue < 0) hue += 360;
  return {
    hue,
    saturation: max === 0 ? 0 : delta / max,
    value: max
  };
}
function hsvToRgb(color) {
  const hue = (color.hue % 360 + 360) % 360 / 60;
  const saturation = Math.max(0, Math.min(1, color.saturation));
  const value = Math.max(0, Math.min(1, color.value));
  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs(hue % 2 - 1));
  const m = value - chroma;
  let red = 0;
  let green = 0;
  let blue = 0;
  if (hue >= 0 && hue < 1) {
    red = chroma;
    green = x;
  } else if (hue >= 1 && hue < 2) {
    red = x;
    green = chroma;
  } else if (hue >= 2 && hue < 3) {
    green = chroma;
    blue = x;
  } else if (hue >= 3 && hue < 4) {
    green = x;
    blue = chroma;
  } else if (hue >= 4 && hue < 5) {
    red = x;
    blue = chroma;
  } else {
    red = chroma;
    blue = x;
  }
  return {
    red: clampChannel((red + m) * 255),
    green: clampChannel((green + m) * 255),
    blue: clampChannel((blue + m) * 255)
  };
}

// src/player/lib/timelineText.ts
function timelineTextOf(read) {
  if (!read) return void 0;
  const { backgroundColor, ...look } = read;
  return {
    ...look,
    background: parseCssColor(backgroundColor)?.alpha === 1 ? backgroundColor : void 0
  };
}
var isSentText = (value, max) => typeof value === "string" && value.length <= max;
function receivedTextLayer(raw) {
  if (typeof raw !== "object" || raw === null) return null;
  const { value, fontFamily, fontWeight, color, backgroundColor } = raw;
  return isSentText(value, MAX_TIMELINE_TEXT) && isSentText(fontFamily, MAX_ELEMENT_VALUE) && isSentText(fontWeight, MAX_ELEMENT_VALUE) && isSentText(color, MAX_ELEMENT_VALUE) && isSentText(backgroundColor, MAX_ELEMENT_VALUE) ? { value, fontFamily, fontWeight, color, backgroundColor } : null;
}
function readTimelineText(el) {
  return timelineTextOf(readTextLayer(el));
}
function receivedTimelineText(raw) {
  return timelineTextOf(receivedTextLayer(raw));
}
function sameTimelineText(a, b) {
  if (!a || !b) return a === b;
  return a.value === b.value && a.fontFamily === b.fontFamily && a.fontWeight === b.fontWeight && a.color === b.color && a.background === b.background;
}

// src/player/lib/timelineElementHelpers.ts
import {
  previewElementFinder,
  previewElementSourceFile as getTimelineElementSourceFile
} from "@hyperframes/core/studio-preview-mark";

// src/player/lib/playbackAdapter.ts
function isFinitePositive(value) {
  return Number.isFinite(value) && value > 0;
}
function clampTime(time, duration) {
  const safeDuration = Math.max(0, Number.isFinite(duration) ? duration : 0);
  const safeTime = Math.max(0, Number.isFinite(time) ? time : 0);
  return safeDuration > 0 ? Math.min(safeTime, safeDuration) : safeTime;
}
function getAdapterDuration(adapter) {
  if (!adapter) return 0;
  try {
    const duration = Number(adapter.getDuration());
    return isFinitePositive(duration) ? duration : 0;
  } catch {
    return 0;
  }
}
function getDefaultStaticSeekPlaybackClock(win) {
  return {
    now: () => win.performance.now(),
    requestAnimationFrame: (callback) => win.requestAnimationFrame(callback),
    cancelAnimationFrame: (handle) => win.cancelAnimationFrame(handle)
  };
}
function createStaticSeekPlaybackAdapter(player, duration, clock, getPlaybackRate = () => 1) {
  const safeDuration = Math.max(0, Number.isFinite(duration) ? duration : 0);
  let currentTime = clampTime(Number(player.getTime?.() ?? 0), safeDuration);
  let playing = false;
  let rafId = 0;
  let playStartTime = currentTime;
  let playStartNow = clock.now();
  const renderSeek = (time) => {
    currentTime = clampTime(time, safeDuration);
    if (typeof player.renderSeek === "function") {
      player.renderSeek(currentTime);
      return;
    }
    player.seek?.(currentTime);
  };
  const stopTicker = () => {
    if (rafId) {
      clock.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
  const tick = (now) => {
    if (!playing) return;
    const playbackRate = Math.max(0.1, Number(getPlaybackRate()) || 1);
    const elapsed = (now - playStartNow) / 1e3 * playbackRate;
    renderSeek(playStartTime + elapsed);
    if (currentTime >= safeDuration) {
      playing = false;
      rafId = 0;
      return;
    }
    rafId = clock.requestAnimationFrame(tick);
  };
  return {
    play: () => {
      if (playing || safeDuration <= 0) return;
      if (currentTime >= safeDuration) renderSeek(0);
      playing = true;
      playStartTime = currentTime;
      playStartNow = clock.now();
      stopTicker();
      rafId = clock.requestAnimationFrame(tick);
    },
    pause: () => {
      playing = false;
      stopTicker();
    },
    seek: (time, options) => {
      renderSeek(time);
      if (options?.keepPlaying) {
        if (playing) {
          playStartTime = currentTime;
          playStartNow = clock.now();
        }
        return;
      }
      playing = false;
      stopTicker();
    },
    getTime: () => currentTime,
    getDuration: () => safeDuration,
    isPlaying: () => playing
  };
}
function releaseStaticSeekCache(cache, warned) {
  cache.current?.adapter.pause();
  cache.current = null;
  warned.current = false;
}
function resolveStaticSeekFallback(opts) {
  const { cache, warned, bestAdapter, effectiveDuration, docDuration } = opts;
  const cached2 = cache.current;
  if (cached2?.player === bestAdapter && cached2.duration === effectiveDuration) {
    return cached2.adapter;
  }
  cached2?.adapter.pause();
  if (!warned.current) {
    warned.current = true;
    console.warn(
      `[useTimelinePlayer] Selected adapter duration (${getAdapterDuration(bestAdapter)}s) does not cover the document duration (${docDuration}s); falling back to seek-driven playback, which never starts media elements or WebAudio. Audio will not play in preview. Extend the GSAP timeline to cover the declared data-duration.`
    );
  }
  const adapter = createStaticSeekPlaybackAdapter(
    bestAdapter,
    effectiveDuration,
    opts.clock,
    opts.getPlaybackRate
  );
  cache.current = { player: bestAdapter, duration: effectiveDuration, adapter };
  return adapter;
}
function wrapTimeline(tl) {
  return {
    play: () => tl.play(),
    pause: () => tl.pause(),
    seek: (t, options) => {
      const shouldPause = !options?.keepPlaying;
      if (shouldPause) tl.pause();
      tl.seek(t);
      if (shouldPause) tl.pause();
    },
    getTime: () => tl.time(),
    getDuration: () => tl.duration(),
    isPlaying: () => tl.isActive()
  };
}

// src/utils/sourceScopedSelectorIndex.ts
var activePass = null;
function withSelectorIndexPass(doc, run, kept) {
  const previous = activePass;
  const bySelector = kept?.get(doc) ?? /* @__PURE__ */ new Map();
  kept?.set(doc, bySelector);
  activePass = { doc, bySelector };
  try {
    return run();
  } finally {
    activePass = previous;
  }
}
function buildOccurrences(doc, selector, resolveSourceFile) {
  const occurrences = /* @__PURE__ */ new Map();
  const counts = /* @__PURE__ */ new Map();
  for (const candidate of doc.querySelectorAll(selector)) {
    const scope = resolveSourceFile(candidate) ?? "index.html";
    const index = counts.get(scope) ?? 0;
    counts.set(scope, index + 1);
    occurrences.set(candidate, { scope, index });
  }
  return occurrences;
}
function getSourceScopedSelectorIndex(doc, el, selector, sourceFile, resolveSourceFile) {
  if (!selector || selector.startsWith("#") || selector.startsWith("[data-composition-id=")) {
    return void 0;
  }
  try {
    const pass = activePass?.doc === doc ? activePass : null;
    let occurrences = pass?.bySelector.get(selector);
    if (!occurrences) {
      occurrences = buildOccurrences(doc, selector, resolveSourceFile);
      pass?.bySelector.set(selector, occurrences);
    }
    const hit = occurrences.get(el);
    return hit && hit.scope === (sourceFile ?? "index.html") ? hit.index : void 0;
  } catch {
    return void 0;
  }
}

// src/player/lib/timelineElementHelpers.ts
import { HF_AUDIO_GROUP_TAG } from "@hyperframes/core/audio-groups";
import { readElementFades } from "@hyperframes/core/audio-fade";
import { isHtmlElement, isImageElement, isMediaElement } from "@hyperframes/core/runtime/dom-realm";

// src/player/lib/storedVolume.ts
function parseStoredVolume(text) {
  const volume = Number.parseFloat(text ?? "");
  return Number.isFinite(volume) ? volume : void 0;
}
var elementVolume = (el, media) => parseStoredVolume(el.getAttribute("data-volume") ?? media.getAttribute("data-volume"));

// src/player/lib/timelineElementHelpers.ts
import { HF_COLOR_GRADING_ATTR } from "@hyperframes/core/color-grading";
import { HF_AUDIO_CARVE_ATTR } from "@hyperframes/core/audio-carve";

// src/components/editor/cropPresetStore.ts
import { create } from "zustand";
var useCropPresetBarStore = create((set) => ({
  openFor: null,
  open: (target) => set({ openFor: target }),
  close: () => set({ openFor: null })
}));
function isCropBarTarget(element, target) {
  if (!target) return false;
  const hfId = element.getAttribute("data-hf-id");
  if (target.hfId && hfId) return target.hfId === hfId;
  return Boolean(target.id) && element.id === target.id;
}
function committedClipPath(element) {
  const style = element.getAttribute("style") ?? "";
  const match = /(?:^|;)\s*clip-path\s*:\s*([^;]+)/i.exec(style);
  return match?.[1]?.trim() ?? null;
}

// src/player/lib/timelineElementHelpers.ts
import {
  clampPlaybackRate,
  readMediaOffsetSeconds
} from "@hyperframes/parsers/media-duration";
var LAYER_REVEAL_PRIOR_Z_ATTR = "data-hf-reveal-prior-z";
var LAYER_REVEAL_PRIOR_POSITION_ATTR = "data-hf-reveal-prior-pos";
function readLayerRevealPriorZ(el) {
  const raw = el.getAttribute(LAYER_REVEAL_PRIOR_Z_ATTR);
  if (raw == null) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}
function readTimelineElementZIndex(el) {
  const prior = readLayerRevealPriorZ(el);
  if (prior != null) return prior;
  const html = el;
  const parseZ = (value) => {
    if (value == null || value === "" || value === "auto") return null;
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) ? n : null;
  };
  const fromInline = parseZ(html.style?.zIndex);
  if (fromInline != null) return fromInline;
  const view = el.ownerDocument?.defaultView;
  if (view?.getComputedStyle) {
    const fromComputed = parseZ(view.getComputedStyle(html).zIndex);
    if (fromComputed != null) return fromComputed;
  }
  return 0;
}
function readDurationAttribute(el) {
  if (!el) return 0;
  const duration = Number.parseFloat(el.getAttribute("data-duration") ?? "") || Number.parseFloat(el.getAttribute("data-hf-authored-duration") ?? "");
  return isFinitePositive(duration) ? duration : 0;
}
function isTimelineIgnoredElement(el) {
  if (el.tagName.toLowerCase() === HF_AUDIO_GROUP_TAG) return true;
  return Boolean(
    el.closest(
      [
        "[data-hyperframes-ignore]",
        "[data-hyperframes-picker-ignore]",
        "[data-hf-ignore]",
        "[data-hf-color-grading-canvas]"
      ].join(",")
    )
  );
}
function furthestClipEndFromDocument(doc) {
  if (!doc) return 0;
  const root = doc.querySelector("[data-composition-id]");
  let maxEnd = 0;
  for (const node of Array.from(doc.querySelectorAll("[data-start]"))) {
    if (node === root || isTimelineIgnoredElement(node)) continue;
    const start = Number.parseFloat(node.getAttribute("data-start") ?? "");
    const duration = readDurationAttribute(node);
    if (!Number.isFinite(start) || start < 0 || duration <= 0) continue;
    maxEnd = Math.max(maxEnd, start + duration);
  }
  return maxEnd;
}
function readRootDeclaredDuration(doc) {
  return readDurationAttribute(doc?.querySelector("[data-composition-id]"));
}
function readTimelineDurationFromDocument(doc) {
  if (!doc) return 0;
  const rootDuration = readDurationAttribute(doc.querySelector("[data-composition-id]"));
  if (rootDuration > 0) return rootDuration;
  return furthestClipEndFromDocument(doc);
}
function isCompositionHost(el) {
  return el.hasAttribute("data-composition-id") || el.hasAttribute("data-composition-src") || el.hasAttribute("data-composition-file");
}
function resolveMediaElement(el) {
  if (isMediaElement(el) || isImageElement(el)) return el;
  if (isCompositionHost(el)) return null;
  const candidate = el.querySelector("video, audio, img");
  return isMediaElement(candidate) || isImageElement(candidate) ? candidate : null;
}
function readPlaybackStartAttributes(getAttr) {
  const playbackStartAttr = getAttr("data-playback-start") != null ? "playback-start" : getAttr("data-media-start") != null ? "media-start" : void 0;
  return playbackStartAttr ? { playbackStart: readMediaOffsetSeconds(getAttr), playbackStartAttr } : {};
}
function playbackStartAttributeForElement(element) {
  return element.playbackStartAttr === "playback-start" || element.kind === "composition" ? "data-playback-start" : "data-media-start";
}
function applyPlaybackMetadataFromElement(entry, el) {
  Object.assign(
    entry,
    readPlaybackStartAttributes((n) => el.getAttribute(n))
  );
  const authoredPlaybackRate = Number.parseFloat(el.getAttribute("data-playback-rate") ?? "");
  if (Number.isFinite(authoredPlaybackRate) && authoredPlaybackRate > 0) {
    entry.playbackRate = clampPlaybackRate(authoredPlaybackRate);
  }
}
function setOptional(entry, key, value) {
  if (value === void 0) delete entry[key];
  else entry[key] = value;
}
function isVideoAudible(opts) {
  if (opts.hasAudioAttr === "true") return true;
  if (opts.hasAudioAttr === "false" || opts.hasAudioAttr === "") return false;
  return opts.tag.toLowerCase() === "video" && !opts.muted;
}
function isAudibleVideoNode(el) {
  if (el.tagName.toLowerCase() !== "video" || el.hasAttribute("muted")) return false;
  return isVideoAudible({
    tag: "video",
    hasAudioAttr: el.getAttribute("data-has-audio"),
    muted: false
  });
}
function applyAudioMetadataFromElement(entry, el) {
  const media = resolveMediaElement(el) ?? el;
  const muted = el.hasAttribute("muted") || media.hasAttribute("muted");
  const sound = isVideoAudible({
    tag: el.tagName,
    hasAudioAttr: el.getAttribute("data-has-audio"),
    muted
  });
  setOptional(entry, "hasAudio", sound ? true : void 0);
  setOptional(entry, "muted", muted ? true : void 0);
  setOptional(entry, "volume", elementVolume(el, media));
}
function applyFadeMetadataFromElement(entry, el) {
  const fades = readElementFades(el);
  setOptional(entry, "fadeIn", fades.fadeIn > 0 ? fades.fadeIn : void 0);
  setOptional(entry, "fadeOut", fades.fadeOut > 0 ? fades.fadeOut : void 0);
}
function readBadgeFields(el) {
  return {
    colorGrading: el.getAttribute(HF_COLOR_GRADING_ATTR) ?? void 0,
    clipPath: committedClipPath(el) ?? void 0,
    carve: el.getAttribute(HF_AUDIO_CARVE_ATTR) ?? void 0
  };
}
function applyMediaMetadataFromElement(entry, el) {
  setOptional(entry, "text", readTimelineText(el));
  const badge = readBadgeFields(el);
  setOptional(entry, "colorGrading", badge.colorGrading);
  setOptional(entry, "clipPath", badge.clipPath);
  setOptional(entry, "carve", badge.carve);
  applyPlaybackMetadataFromElement(entry, el);
  applyAudioMetadataFromElement(entry, el);
  applyFadeMetadataFromElement(entry, el);
  const mediaEl = resolveMediaElement(el);
  if (!mediaEl) return;
  entry.tag = mediaEl.tagName.toLowerCase();
  const src = mediaEl.getAttribute("src");
  if (src) entry.src = src;
  if (!isMediaElement(mediaEl)) return;
  const sourceDurationAttr = el.getAttribute("data-source-duration") ?? mediaEl.getAttribute("data-source-duration");
  const sourceDuration = sourceDurationAttr ? parseFloat(sourceDurationAttr) : mediaEl.duration;
  if (Number.isFinite(sourceDuration) && sourceDuration > 0) {
    entry.sourceDuration = sourceDuration;
  }
  setOptional(entry, "loop", mediaEl.hasAttribute("loop") ? true : void 0);
  const playbackRate = mediaEl.defaultPlaybackRate;
  if (entry.playbackRate == null && Number.isFinite(playbackRate) && playbackRate > 0) {
    entry.playbackRate = clampPlaybackRate(playbackRate);
  }
}
function getTimelineElementDisplayLabel(input) {
  const label = input.label?.trim();
  if (label) return label;
  const id = input.id?.trim();
  if (id) return id;
  const tag = input.tag?.trim().toLowerCase();
  return tag ? `${tag} clip` : "Timeline clip";
}
function getTimelineElementSelector(el) {
  if (isHtmlElement(el) && el.id) return `#${CSS.escape(el.id)}`;
  const compId = el.getAttribute("data-composition-id");
  if (compId) return `[data-composition-id="${CSS.escape(compId)}"]`;
  if (isHtmlElement(el)) {
    const classes = el.className.split(/\s+/).filter(Boolean);
    const firstClass = classes.find((className) => className !== "clip") ?? classes[0];
    if (firstClass) return `.${CSS.escape(firstClass)}`;
  }
  return void 0;
}
function getTimelineElementSelectorIndex(doc, el, selector) {
  return getSourceScopedSelectorIndex(
    doc,
    el,
    selector,
    getTimelineElementSourceFile(el),
    getTimelineElementSourceFile
  );
}
function buildTimelineElementKey(params) {
  const scope = params.sourceFile ?? "index.html";
  if (params.domId) return `${scope}#${params.domId}`;
  if (params.selector) return `${scope}:${params.selector}:${params.selectorIndex ?? 0}`;
  return `${scope}:${params.id}:${params.fallbackIndex}`;
}
function splitTimelineElementKey(key) {
  const hashIndex = key.lastIndexOf("#");
  if (hashIndex < 0) return { sourceFile: null, domId: key };
  return { sourceFile: key.slice(0, hashIndex), domId: key.slice(hashIndex + 1) };
}
function buildTimelineElementIdentity(params) {
  const id = params.preferredId?.trim() || buildTimelineElementKey({
    id: params.label,
    fallbackIndex: params.fallbackIndex,
    domId: params.domId,
    selector: params.selector,
    selectorIndex: params.selectorIndex,
    sourceFile: params.sourceFile
  });
  const key = buildTimelineElementKey({
    id,
    fallbackIndex: params.fallbackIndex,
    domId: params.domId,
    selector: params.selector,
    selectorIndex: params.selectorIndex,
    sourceFile: params.sourceFile
  });
  return { id, key };
}
function getTimelineElementIdentity(element) {
  return element.key ?? element.id;
}
function runtimeAudioId(element) {
  return element.domId || null;
}
function deriveTimelineStoreKey(params) {
  const domId = params.domId || params.hfId;
  if (!domId && !params.selector) return void 0;
  return buildTimelineElementKey({ id: "", fallbackIndex: 0, ...params, domId });
}
function deriveTimelineStoreKeyForDomId(domId, sourceFile) {
  return deriveTimelineStoreKey({ domId, sourceFile });
}
function getTimelineDomNodes(doc) {
  const rootComp = doc.querySelector("[data-composition-id]");
  return Array.from(doc.querySelectorAll("[data-start]")).filter(
    (node) => node !== rootComp && !isTimelineIgnoredElement(node)
  );
}
function numbersNearlyEqual(a, b) {
  return Math.abs(a - b) < 1e-3;
}
var MANIFEST_CLIP_ATTRS = [
  ["data-start", (clip) => clip.start],
  ["data-duration", (clip) => clip.duration],
  ["data-track-index", (clip) => clip.track]
];
function nodeMatchesClipTag(node, clip) {
  return !clip.tagName || node.tagName.toLowerCase() === clip.tagName.toLowerCase();
}
function nodeMatchesManifestClip(node, clip) {
  if (!nodeMatchesClipTag(node, clip)) return false;
  return MANIFEST_CLIP_ATTRS.every(([attr, expected]) => {
    const actual = Number.parseFloat(node.getAttribute(attr) ?? "");
    return !Number.isFinite(actual) || numbersNearlyEqual(actual, expected(clip));
  });
}
function nodeInClipScope(node, clip) {
  const scope = clip.compositionAncestors;
  if (!scope) return true;
  const ids = [];
  for (let cursor = node.parentElement; cursor; cursor = cursor.parentElement) {
    const id = cursor.getAttribute("data-composition-id");
    if (id) ids.unshift(id);
  }
  return ids.length === scope.length && ids.every((id, index) => id === scope[index]);
}
function findInClipScope(doc, clip, selectors) {
  let lone = null;
  for (const selector of selectors) {
    const nodes = Array.from(doc.querySelectorAll(selector));
    const scoped = nodes.find((node) => nodeInClipScope(node, clip));
    if (scoped) return scoped;
    if (nodes.length === 1) lone ??= nodes[0];
  }
  return lone;
}
function findClipElementById(doc, clip) {
  if (!clip.id) return null;
  const first = doc.getElementById(clip.id);
  if (!first || nodeInClipScope(first, clip)) return first;
  return findInClipScope(doc, clip, [`[id="${CSS.escape(clip.id)}"]`]);
}
function findTimelineDomNode(doc, clip) {
  if (!clip.id) return null;
  const first = doc.getElementById(clip.id);
  if (first && nodeInClipScope(first, clip)) return first;
  const id = CSS.escape(clip.id);
  const byOtherKeys = [`[data-hf-id="${id}"]`, `[data-composition-id="${id}"]`, `.${id}`];
  return findInClipScope(doc, clip, first ? [`[id="${id}"]`, ...byOtherKeys] : byOtherKeys);
}
function findTimelineDomNodeForClip(doc, clip, fallbackIndex, usedNodes = /* @__PURE__ */ new Set(), getCandidates = () => getTimelineDomNodes(doc)) {
  const byIdentity = findTimelineDomNode(doc, clip);
  if (byIdentity && !usedNodes.has(byIdentity) && nodeMatchesClipTag(byIdentity, clip))
    return byIdentity;
  const candidates = getCandidates().filter((node) => !usedNodes.has(node));
  const exact = candidates.find((node) => nodeMatchesManifestClip(node, clip));
  if (exact) return exact;
  const positional = candidates[fallbackIndex];
  return positional && nodeMatchesClipTag(positional, clip) ? positional : null;
}
function createTimelineDomNodeResolver(doc) {
  let candidates;
  const usedNodes = /* @__PURE__ */ new Set();
  const getCandidates = () => candidates ??= getTimelineDomNodes(doc);
  return (clip, index) => {
    const node = findTimelineDomNodeForClip(doc, clip, index, usedNodes, getCandidates);
    if (node) usedNodes.add(node);
    return node;
  };
}

// src/player/store/playerStoreSelection.ts
function nextSelectionSet(current, id, preserveSet) {
  if (preserveSet) return id && current.has(id) ? new Set(current) : /* @__PURE__ */ new Set();
  return id ? /* @__PURE__ */ new Set([id]) : /* @__PURE__ */ new Set();
}
function revealTargetsSelection(request, id) {
  if (!request || id === null) return false;
  return request.elementKey === splitTimelineElementKey(id).domId;
}

// src/utils/studioUiPreferences.ts
import { isPreviewQuality } from "@hyperframes/core/preview-quality";

// src/components/dock/panelRegistry.ts
var PANEL_IDS = [
  "preview",
  "timeline",
  "compositions",
  "assets",
  "code",
  "catalog",
  "design",
  "layers",
  "renders",
  "variables",
  "slideshow",
  "motionBlur"
];
var PANEL_DEFINITIONS = {
  preview: {
    title: "Preview",
    zone: "center",
    reopen: { near: "timeline", direction: "above" },
    keepMounted: true
  },
  timeline: {
    title: "Timeline",
    zone: "center",
    reopen: { near: "preview", direction: "below" },
    keepMounted: true
  },
  compositions: {
    title: "Compositions",
    zone: "left",
    reopen: { near: "preview", direction: "left" }
  },
  assets: { title: "Assets", zone: "left", reopen: { near: "compositions", direction: "within" } },
  code: { title: "Code", zone: "left", reopen: { near: "compositions", direction: "within" } },
  catalog: {
    title: "Catalog",
    zone: "left",
    reopen: { near: "compositions", direction: "within" }
  },
  design: { title: "Design", zone: "right", reopen: { near: "preview", direction: "right" } },
  layers: { title: "Layers", zone: "right", reopen: { near: "design", direction: "within" } },
  renders: { title: "Renders", zone: "right", reopen: { near: "design", direction: "within" } },
  variables: { title: "Variables", zone: "right", reopen: { near: "design", direction: "within" } },
  slideshow: { title: "Slideshow", zone: "right", reopen: { near: "design", direction: "within" } },
  motionBlur: {
    title: "Blur",
    zone: "right",
    reopen: { near: "design", direction: "within" }
  }
};
function isPanelId(value) {
  return typeof value === "string" && PANEL_IDS.includes(value);
}
function panelsInZone(zone) {
  return PANEL_IDS.filter((id) => PANEL_DEFINITIONS[id].zone === zone);
}

// src/components/dock/dockLayoutSchema.ts
var DOCK_PANEL_COMPONENT = "panel";
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function collectLeafViews(node, into) {
  if (!isRecord(node)) return false;
  if (node.type === "leaf") {
    if (!isRecord(node.data) || !Array.isArray(node.data.views)) return false;
    into.push(...node.data.views);
    return true;
  }
  if (node.type === "branch") {
    return Array.isArray(node.data) && node.data.every((child) => collectLeafViews(child, into));
  }
  return false;
}
function hasGridShape(grid) {
  const oriented = grid.orientation === "HORIZONTAL" || grid.orientation === "VERTICAL";
  return oriented && typeof grid.width === "number" && typeof grid.height === "number";
}
function panelsAreRegistered(panels, allowed2) {
  const ids = Object.keys(panels);
  return ids.length > 0 && ids.every((id) => {
    const state = panels[id];
    return isPanelId(id) && allowed2.includes(id) && isRecord(state) && state.id === id && state.contentComponent === DOCK_PANEL_COMPONENT;
  });
}
function collectFloatingViews(floating, into) {
  if (floating === void 0) return true;
  if (!Array.isArray(floating)) return false;
  return floating.every((group) => {
    if (!isRecord(group) || !isRecord(group.data) || !Array.isArray(group.data.views)) return false;
    into.push(...group.data.views);
    return true;
  });
}
function parseDockLayout(value, allowed2 = PANEL_IDS) {
  if (!isRecord(value) || !isRecord(value.grid) || !isRecord(value.panels)) return null;
  const { grid, panels } = value;
  if (!hasGridShape(grid) || !panelsAreRegistered(panels, allowed2)) return null;
  const views = [];
  if (!collectLeafViews(grid.root, views)) return null;
  if (!collectFloatingViews(value.floatingGroups, views)) return null;
  const everyViewIsAPanel = views.every((id) => typeof id === "string" && id in panels);
  const everyPanelIsPlaced = Object.keys(panels).every((id) => views.includes(id));
  return everyViewIsAPanel && everyPanelIsPlaced ? value : null;
}

// src/utils/studioUiPreferences.ts
var STUDIO_UI_PREFERENCES_KEY = "hf-studio-ui-preferences";
function isRecord2(value) {
  return typeof value === "object" && value !== null;
}
function getBrowserStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
function storageKeyFor(projectId, key) {
  return projectId ? `${key}:${projectId}` : key;
}
function readStorage(storage, key) {
  if (!storage) return {};
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!isRecord2(parsed)) return {};
    const preferences = {};
    if (typeof parsed.timelineVisible === "boolean") {
      preferences.timelineVisible = parsed.timelineVisible;
    }
    if (typeof parsed.playbackRate === "number" && Number.isFinite(parsed.playbackRate)) {
      preferences.playbackRate = parsed.playbackRate;
    }
    if (isPreviewQuality(parsed.previewQuality)) {
      preferences.previewQuality = parsed.previewQuality;
    }
    if (typeof parsed.audioMuted === "boolean") {
      preferences.audioMuted = parsed.audioMuted;
    }
    if (typeof parsed.audioVolume === "number" && Number.isFinite(parsed.audioVolume) && parsed.audioVolume >= 0 && parsed.audioVolume <= 1) {
      preferences.audioVolume = parsed.audioVolume;
    }
    if (parsed.thumbnailMode === "adaptive" || parsed.thumbnailMode === "hidden") {
      preferences.thumbnailMode = parsed.thumbnailMode;
    } else if (typeof parsed.thumbnailsEnabled === "boolean") {
      preferences.thumbnailMode = parsed.thumbnailsEnabled ? "adaptive" : "hidden";
    }
    if (Array.isArray(parsed.recentBlocks)) {
      preferences.recentBlocks = parsed.recentBlocks.filter(
        (v) => typeof v === "string"
      );
    }
    if (typeof parsed.snapEnabled === "boolean") {
      preferences.snapEnabled = parsed.snapEnabled;
    }
    if (typeof parsed.gridVisible === "boolean") {
      preferences.gridVisible = parsed.gridVisible;
    }
    if (typeof parsed.rulerVisible === "boolean") {
      preferences.rulerVisible = parsed.rulerVisible;
    }
    if (typeof parsed.safeMarginsVisible === "boolean") {
      preferences.safeMarginsVisible = parsed.safeMarginsVisible;
    }
    if (typeof parsed.gridSpacing === "number" && Number.isFinite(parsed.gridSpacing)) {
      preferences.gridSpacing = parsed.gridSpacing;
    }
    if (typeof parsed.snapToGrid === "boolean") {
      preferences.snapToGrid = parsed.snapToGrid;
    }
    if (typeof parsed.timelineSnapEnabled === "boolean") {
      preferences.timelineSnapEnabled = parsed.timelineSnapEnabled;
    }
    if (typeof parsed.audioMetersVisible === "boolean") {
      preferences.audioMetersVisible = parsed.audioMetersVisible;
    }
    if (typeof parsed.rippleEditEnabled === "boolean") {
      preferences.rippleEditEnabled = parsed.rippleEditEnabled;
    }
    if (parsed.theme === "light" || parsed.theme === "dark") preferences.theme = parsed.theme;
    if (parsed.timeDisplayMode === "time" || parsed.timeDisplayMode === "frame") {
      preferences.timeDisplayMode = parsed.timeDisplayMode;
    }
    if (parsed.timelineZoomMode === "fit" || parsed.timelineZoomMode === "manual") {
      preferences.timelineZoomMode = parsed.timelineZoomMode;
    }
    if (typeof parsed.timelineManualZoomPercent === "number" && Number.isFinite(parsed.timelineManualZoomPercent)) {
      preferences.timelineManualZoomPercent = parsed.timelineManualZoomPercent;
    }
    if (typeof parsed.agentToolsEnabled === "boolean") {
      preferences.agentToolsEnabled = parsed.agentToolsEnabled;
    }
    if (typeof parsed.linkedSelectionEnabled === "boolean") {
      preferences.linkedSelectionEnabled = parsed.linkedSelectionEnabled;
    }
    if (typeof parsed.syncIndicatorsVisible === "boolean") {
      preferences.syncIndicatorsVisible = parsed.syncIndicatorsVisible;
    }
    const dockLayout = parseDockLayout(parsed.dockLayout);
    if (dockLayout) preferences.dockLayout = dockLayout;
    return preferences;
  } catch {
    return {};
  }
}
function readStudioUiPreferences(storage = getBrowserStorage(), projectId = null, key = STUDIO_UI_PREFERENCES_KEY) {
  const scoped = readStorage(storage, storageKeyFor(projectId, key));
  if (!projectId || Object.keys(scoped).length > 0) return scoped;
  return readStorage(storage, key);
}
function writeStudioUiPreferences(patch, storage = getBrowserStorage(), projectId = null, key = STUDIO_UI_PREFERENCES_KEY) {
  if (!storage) return;
  try {
    const next = {
      ...readStudioUiPreferences(storage, projectId, key),
      ...patch
    };
    storage.setItem(storageKeyFor(projectId, key), JSON.stringify(next));
  } catch {
  }
}

// src/player/components/timelineZoom.ts
var MIN_TIMELINE_ZOOM_PERCENT = 10;
var TIMELINE_RANGE_MARGIN_PX = 24;
var MAX_TIMELINE_FRAME_WIDTH_PX = 48;
var ZOOM_OUT_FACTOR = 0.5;
var ZOOM_IN_FACTOR = 2;
var PINCH_ZOOM_SENSITIVITY = 0.014;
function getMaxTimelineZoomPercent(fitPixelsPerSecond) {
  if (!Number.isFinite(fitPixelsPerSecond) || fitPixelsPerSecond <= 0) return 100;
  const frameLevelPixelsPerSecond = STUDIO_PREVIEW_FPS * MAX_TIMELINE_FRAME_WIDTH_PX;
  return Math.max(100, Math.round(frameLevelPixelsPerSecond / fitPixelsPerSecond * 100));
}
function clampTimelineZoomPercent(percent, fitPixelsPerSecond) {
  if (!Number.isFinite(percent)) return 100;
  const maxZoomPercent = getMaxTimelineZoomPercent(fitPixelsPerSecond);
  return Math.max(MIN_TIMELINE_ZOOM_PERCENT, Math.min(maxZoomPercent, Math.round(percent)));
}
function getTimelineZoomPercent(zoomMode, manualZoomPercent, fitPixelsPerSecond) {
  return zoomMode === "fit" ? 100 : clampTimelineZoomPercent(manualZoomPercent, fitPixelsPerSecond);
}
function computePinnedZoomPercent(currentPixelsPerSecond, fitPixelsPerSecond) {
  if (!Number.isFinite(currentPixelsPerSecond) || currentPixelsPerSecond <= 0 || !Number.isFinite(fitPixelsPerSecond) || fitPixelsPerSecond <= 0) {
    return 100;
  }
  return clampTimelineZoomPercent(
    currentPixelsPerSecond / fitPixelsPerSecond * 100,
    fitPixelsPerSecond
  );
}
function getTimelinePixelsPerSecond(fitPixelsPerSecond, zoomMode, manualZoomPercent) {
  if (!Number.isFinite(fitPixelsPerSecond) || fitPixelsPerSecond <= 0) return 100;
  const zoomPercent = getTimelineZoomPercent(zoomMode, manualZoomPercent, fitPixelsPerSecond);
  return zoomMode === "fit" ? fitPixelsPerSecond : fitPixelsPerSecond * (zoomPercent / 100);
}
function getNextTimelineZoomPercent(direction, zoomMode, manualZoomPercent, fitPixelsPerSecond) {
  const current = getTimelineZoomPercent(zoomMode, manualZoomPercent, fitPixelsPerSecond);
  const next = direction === "in" ? current * ZOOM_IN_FACTOR : current * ZOOM_OUT_FACTOR;
  return clampTimelineZoomPercent(next, fitPixelsPerSecond);
}
function getPinchTimelineZoomPercent(deltaY, zoomMode, manualZoomPercent, fitPixelsPerSecond) {
  const current = getTimelineZoomPercent(zoomMode, manualZoomPercent, fitPixelsPerSecond);
  if (!Number.isFinite(deltaY) || deltaY === 0) return current;
  return clampTimelineZoomPercent(
    current * Math.exp(-deltaY * PINCH_ZOOM_SENSITIVITY),
    fitPixelsPerSecond
  );
}
var LOG_MIN = Math.log(MIN_TIMELINE_ZOOM_PERCENT);
function timelineZoomPercentToSlider(percent, fitPixelsPerSecond) {
  const clamped = clampTimelineZoomPercent(percent, fitPixelsPerSecond);
  const logMax = Math.log(getMaxTimelineZoomPercent(fitPixelsPerSecond));
  return (Math.log(clamped) - LOG_MIN) / (logMax - LOG_MIN) * 100;
}
function timelineSliderToZoomPercent(slider, fitPixelsPerSecond) {
  const clampedSlider = Math.max(0, Math.min(100, slider));
  const logMax = Math.log(getMaxTimelineZoomPercent(fitPixelsPerSecond));
  const logValue = LOG_MIN + clampedSlider / 100 * (logMax - LOG_MIN);
  return clampTimelineZoomPercent(Math.exp(logValue), fitPixelsPerSecond);
}
function positiveClipSpan(clips) {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const clip of clips) {
    if (!Number.isFinite(clip.start) || !Number.isFinite(clip.end) || !(clip.end > clip.start)) {
      continue;
    }
    if (clip.start < start) start = clip.start;
    if (clip.end > end) end = clip.end;
  }
  if (!Number.isFinite(start) || !(end > start)) return null;
  return { start, end };
}
function zoomToSelectedClips(input) {
  const margin = input.marginPx ?? TIMELINE_RANGE_MARGIN_PX;
  const span = positiveClipSpan(input.clips);
  const fitPps = input.fitPixelsPerSecond;
  const viewport = input.viewportWidth;
  const origin = input.contentOrigin;
  if (!span) return null;
  if (!Number.isFinite(fitPps) || !(fitPps > 0)) return null;
  if (!Number.isFinite(viewport) || !Number.isFinite(origin) || !(viewport > origin)) return null;
  const usable = Math.max(1, viewport - origin - margin * 2);
  const zoomPercent = clampTimelineZoomPercent(
    usable / (span.end - span.start) / fitPps * 100,
    fitPps
  );
  return { start: span.start, end: span.end, zoomPercent };
}

// src/player/store/keyframeSlice.ts
function isRevealedAudioFxRequestCurrent(request, state) {
  return request.projectId === state.timelineProjectId && request.sessionEpoch === state.timelineSessionEpoch;
}
function isFocusedEaseRequestCurrent(request, state) {
  return request.projectId === state.timelineProjectId && request.sessionEpoch === state.timelineSessionEpoch && request.elementId === state.selectedElementId;
}
function createKeyframeSlice(set, getTimelineSessionIdentity) {
  return {
    selectedKeyframes: /* @__PURE__ */ new Set(),
    toggleSelectedKeyframe: (key) => set((state) => {
      const next = new Set(state.selectedKeyframes);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { selectedKeyframes: next };
    }),
    clearSelectedKeyframes: () => set({ selectedKeyframes: /* @__PURE__ */ new Set() }),
    expandedClipIds: /* @__PURE__ */ new Set(),
    toggleClipExpanded: (id) => set((state) => {
      const next = new Set(state.expandedClipIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { expandedClipIds: next };
    }),
    setClipExpanded: (id, expanded) => set((state) => {
      if (state.expandedClipIds.has(id) === expanded) return state;
      const next = new Set(state.expandedClipIds);
      if (expanded) next.add(id);
      else next.delete(id);
      return { expandedClipIds: next };
    }),
    expandClips: (ids) => set((state) => {
      if (ids.every((id) => state.expandedClipIds.has(id))) return state;
      const next = new Set(state.expandedClipIds);
      for (const id of ids) next.add(id);
      return { expandedClipIds: next };
    }),
    collapsedGroupIds: /* @__PURE__ */ new Set(),
    toggleGroupExpanded: (id) => set((state) => {
      const next = new Set(state.collapsedGroupIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { collapsedGroupIds: next };
    }),
    expandedLaneOwnerIds: /* @__PURE__ */ new Set(),
    toggleLaneOwnerExpanded: (id) => set((state) => {
      const next = new Set(state.expandedLaneOwnerIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { expandedLaneOwnerIds: next };
    }),
    focusedEaseSegment: null,
    focusedEaseRequestNonce: 0,
    setFocusedEaseSegment: (target) => set((state) => {
      const nonce = state.focusedEaseRequestNonce + 1;
      const { timelineProjectId, timelineSessionEpoch } = getTimelineSessionIdentity();
      return {
        focusedEaseRequestNonce: nonce,
        focusedEaseSegment: {
          ...target,
          projectId: timelineProjectId,
          sessionEpoch: timelineSessionEpoch,
          nonce
        }
      };
    }),
    clearFocusedEaseSegment: (nonce) => set(
      (state) => state.focusedEaseSegment?.nonce === nonce ? { focusedEaseSegment: null } : state
    ),
    revealedAudioFxTarget: null,
    revealedAudioFxNonce: 0,
    setRevealedAudioFxTarget: (target) => set((state) => {
      const nonce = state.revealedAudioFxNonce + 1;
      const { timelineProjectId, timelineSessionEpoch } = getTimelineSessionIdentity();
      return {
        revealedAudioFxNonce: nonce,
        revealedAudioFxTarget: {
          ...target,
          projectId: timelineProjectId,
          sessionEpoch: timelineSessionEpoch,
          nonce
        }
      };
    }),
    clearRevealedAudioFxTarget: (nonce) => set(
      (state) => state.revealedAudioFxTarget?.nonce === nonce ? { revealedAudioFxTarget: null } : state
    ),
    keyframeCache: /* @__PURE__ */ new Map(),
    setKeyframeCache: (elementId, data) => set((state) => {
      if (data ? state.keyframeCache.get(elementId) === data : !state.keyframeCache.has(elementId))
        return state;
      const next = new Map(state.keyframeCache);
      if (data) next.set(elementId, data);
      else next.delete(elementId);
      return { keyframeCache: next };
    }),
    gsapAnimations: /* @__PURE__ */ new Map(),
    setGsapAnimations: (elementId, animations) => set((state) => {
      if (animations ? state.gsapAnimations.get(elementId) === animations : !state.gsapAnimations.has(elementId))
        return state;
      const next = new Map(state.gsapAnimations);
      if (animations) next.set(elementId, animations);
      else next.delete(elementId);
      return { gsapAnimations: next };
    })
  };
}

// src/player/store/automationSelectionSlice.ts
function createAutomationSelectionSlice(set) {
  return {
    automationSelection: null,
    setAutomationSelection: (sel) => set({
      automationSelection: {
        ...sel,
        t0: Math.min(sel.t0, sel.t1),
        t1: Math.max(sel.t0, sel.t1),
        v0: Math.min(sel.v0, sel.v1),
        v1: Math.max(sel.v0, sel.v1)
      }
    }),
    clearAutomationSelection: () => set({ automationSelection: null })
  };
}

// src/player/store/editingModeSlice.ts
function createEditingModeSlice(set) {
  return {
    motionPathArmed: false,
    setMotionPathArmed: (armed) => set({ motionPathArmed: armed }),
    motionPathCreateAvailable: false,
    setMotionPathCreateAvailable: (available) => set({ motionPathCreateAvailable: available }),
    autoKeyframeEnabled: true,
    setAutoKeyframeEnabled: (enabled) => set({ autoKeyframeEnabled: enabled })
  };
}

// src/player/store/previewQualitySlice.ts
import { isPreviewQuality as isPreviewQuality2 } from "@hyperframes/core/preview-quality";
import { isMessageList } from "@hyperframes/core/runtime/protocol";
function createPreviewQualitySlice(set, get) {
  const saved = readStudioUiPreferences().previewQuality;
  return {
    previewQuality: saved ?? 1,
    previewQualityChosenBy: saved === void 0 ? null : "person",
    setPreviewQuality: (previewQuality, options) => {
      const stale = previewQuality === get().previewQuality ? {} : { playbackHealth: null };
      if (options?.by === "app") {
        if (get().previewQualityChosenBy !== "person") {
          set({ previewQuality, previewQualityChosenBy: "app", ...stale });
        }
        return;
      }
      writeStudioUiPreferences({ previewQuality });
      set({ previewQuality, previewQualityChosenBy: "person", ...stale });
    },
    previewCopies: null,
    setPreviewCopies: (previewCopies) => set({ previewCopies }),
    previewCopiesRetry: 0,
    retryPreviewCopies: () => set((state) => ({ previewCopiesRetry: state.previewCopiesRetry + 1 })),
    playbackHealth: null,
    setPlaybackHealth: (playbackHealth) => set({ playbackHealth }),
    previewFacts: null,
    setPreviewFacts: (previewFacts) => set({ previewFacts }),
    mediaLoadFailure: null,
    setMediaLoadFailure: (mediaLoadFailure) => set({ mediaLoadFailure }),
    previewFactsRequests: 0,
    requestPreviewFacts: () => set((state) => ({ previewFactsRequests: state.previewFactsRequests + 1 }))
  };
}
function parsePreviewCopies(value) {
  if (typeof value !== "object" || value === null) return null;
  const { total, ready, failed, progress, error } = value;
  const counts = [total, ready, failed].every((count) => typeof count === "number");
  if (!counts || typeof progress !== "number") return null;
  return {
    total,
    ready,
    failed,
    progress,
    error: typeof error === "string" ? error : null
  };
}
var optionalNumber = (n) => typeof n === "number" ? n : void 0;
var MAX_METRIC_COUNT = 1e6;
var MAX_MEDIA_STEP_MS = 6e4;
var MAX_BLUR_ATTR_LEN = 32;
var BLUR_STATES = ["on", "off"];
var BLUR_TIERS = ["filter", "capture"];
var boundedNonNegInt = (value, max) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.min(Math.round(value), max) : void 0;
var optionalBoundedNullableInt = (value, max) => value === null ? null : boundedNonNegInt(value, max);
var nullableShortString = (value, maxLen) => value === null ? null : typeof value === "string" && value.length <= maxLen ? value : void 0;
function parseMotionBlur(value) {
  if (value === null) return null;
  if (typeof value !== "object") return void 0;
  const raw = value;
  const state = BLUR_STATES.find((known) => known === raw.state);
  const tier = raw.tier === null ? null : BLUR_TIERS.find((known) => known === raw.tier);
  const attr = nullableShortString(raw.attr, MAX_BLUR_ATTR_LEN);
  const shutter = nullableShortString(raw.shutter, MAX_BLUR_ATTR_LEN);
  const movers = optionalBoundedNullableInt(raw.movers, MAX_METRIC_COUNT);
  if (!state || tier === void 0 || attr === void 0 || shutter === void 0 || movers === void 0)
    return void 0;
  return { attr, shutter, state, tier, movers };
}
function parseFrameShape(value) {
  if (typeof value !== "object" || value === null) return void 0;
  const raw = value;
  const canvas = boundedNonNegInt(raw.canvas, MAX_METRIC_COUNT);
  const svg = boundedNonNegInt(raw.svg, MAX_METRIC_COUNT);
  const filter = boundedNonNegInt(raw.filter, MAX_METRIC_COUNT);
  const tweens = optionalBoundedNullableInt(raw.tweens, MAX_METRIC_COUNT);
  if (canvas === void 0 || svg === void 0 || filter === void 0 || tweens === void 0)
    return void 0;
  return { canvas, svg, filter, tweens };
}
var CLOCK_SOURCES = ["audio", "webaudio", "monotonic"];
var optionalClock = (clock) => CLOCK_SOURCES.find((known) => known === clock);
function parseHeldBy(value) {
  if (value === null) return null;
  if (typeof value !== "object") return void 0;
  const { kind, readyState, networkState, fetchMs } = value;
  if (kind !== "audio" && kind !== "video") return void 0;
  if (typeof readyState !== "number" || typeof networkState !== "number") return void 0;
  if (typeof fetchMs !== "number" && fetchMs !== null) return void 0;
  return { kind, readyState, networkState, fetchMs };
}
function parsePlaybackHealth(value) {
  if (typeof value !== "object" || value === null) return null;
  const extra = value;
  const { droppedShare, seconds, choppy, fps, worstFrameMs } = value;
  const numbers = [droppedShare, seconds, fps, worstFrameMs].every((n) => typeof n === "number");
  if (!numbers || typeof choppy !== "boolean") return null;
  return {
    droppedShare,
    seconds,
    choppy,
    fps,
    worstFrameMs,
    skippedShare: optionalNumber(extra.skippedShare),
    waitingShare: optionalNumber(extra.waitingShare),
    frozenShare: optionalNumber(extra.frozenShare),
    gapP50Ms: optionalNumber(extra.gapP50Ms),
    gapP95Ms: optionalNumber(extra.gapP95Ms),
    clockSource: optionalClock(extra.clockSource),
    heldBy: parseHeldBy(extra.heldBy),
    mediaStepP90Ms: optionalBoundedNullableInt(extra.mediaStepP90Ms, MAX_MEDIA_STEP_MS),
    over16: boundedNonNegInt(extra.over16, MAX_METRIC_COUNT),
    over33: boundedNonNegInt(extra.over33, MAX_METRIC_COUNT),
    motionBlur: parseMotionBlur(extra.motionBlur),
    mode: "play"
  };
}
function parsePreviewFacts(value) {
  if (typeof value !== "object" || value === null) return null;
  const {
    sceneCount,
    mountedElementCount,
    durationSeconds,
    videos,
    copiesReady,
    lighterAt,
    frameShape
  } = value;
  const numbers = [sceneCount, mountedElementCount, durationSeconds].every(
    (n) => typeof n === "number"
  );
  if (!numbers || !isMessageList(videos) || typeof copiesReady !== "boolean") return null;
  const grouped = videos.flatMap((video) => {
    if (typeof video !== "object" || video === null) return [];
    const { codec, width, height, bitDepth, count } = video;
    const ok = typeof codec === "string" && [width, height, bitDepth, count].every((n) => typeof n === "number");
    return ok ? [
      {
        codec,
        width,
        height,
        bitDepth,
        count
      }
    ] : [];
  });
  const shape = parseFrameShape(frameShape);
  return {
    lighterAt: isMessageList(lighterAt) ? lighterAt.filter(isPreviewQuality2) : [],
    sceneCount,
    mountedElementCount,
    durationSeconds,
    videos: grouped,
    copiesReady,
    ...shape ? { frameShape: shape } : {}
  };
}

// src/player/store/timelineFocusState.ts
function createTimelineFocusRequest(id, projectId, sessionEpoch, nonce) {
  return { id, projectId, sessionEpoch, nonce };
}

// src/player/lib/thumbnailPolicy.ts
var rawPolicy = import.meta.env?.VITE_STUDIO_TIMELINE_THUMBNAIL_POLICY;
var studioThumbnailRuntimePolicy = rawPolicy === "force-hidden" || rawPolicy === "legacy-default" ? rawPolicy : "follow-preference";
function defaultThumbnailMode(storedMode, policy = studioThumbnailRuntimePolicy) {
  return storedMode ?? (policy === "legacy-default" ? "hidden" : "adaptive");
}
function effectiveThumbnailMode(preferredMode, policy = studioThumbnailRuntimePolicy) {
  return policy === "force-hidden" ? "hidden" : preferredMode;
}

// src/player/store/thumbnailSlice.ts
var EVERY_COMPOSITION = "*";
function revisionKey(path) {
  return (path.split(/[?#]/)[0] ?? "").replace(/\\/g, "/").replace(/^\.?\//, "");
}
function thumbnailRevisionOf(revisions, compositionPath) {
  return (revisions[EVERY_COMPOSITION] ?? 0) + (revisions[revisionKey(compositionPath)] ?? 0);
}
function createThumbnailSlice(set) {
  return {
    thumbnailMode: defaultThumbnailMode(readStudioUiPreferences().thumbnailMode),
    thumbnailRevisions: {},
    setThumbnailMode: (mode) => {
      writeStudioUiPreferences({ thumbnailMode: mode });
      set({ thumbnailMode: mode });
    },
    bumpThumbnailRevisions: (compositions) => set(({ thumbnailRevisions }) => {
      const next = { ...thumbnailRevisions };
      for (const path of compositions?.map(revisionKey) ?? [EVERY_COMPOSITION]) {
        next[path] = (next[path] ?? 0) + 1;
      }
      return { thumbnailRevisions: next };
    })
  };
}

// src/player/store/readinessSlice.ts
import { settleCompositionReadiness } from "@hyperframes/core/composition-readiness";
var timelineReadyGeneration = 0;
var loadStepDocs = /* @__PURE__ */ new WeakSet();
var awaitingLoadStep = null;
function resetPlaybackReadinessState() {
  timelineReadyGeneration++;
  return { timelineReady: false, previewBooted: false, previewFailed: false };
}
function createPlaybackReadinessSlice(set) {
  const settle = (doc, generation2) => settleCompositionReadiness(doc, () => {
    if (generation2 === timelineReadyGeneration) set({ timelineReady: true });
  });
  return {
    timelineReady: false,
    previewBooted: false,
    previewFailed: false,
    markPreviewBooted: () => set({ previewBooted: true }),
    setPreviewFailed: (failed) => set({ previewFailed: failed }),
    playLocked: false,
    setPlayLocked: (locked) => set({ playLocked: locked }),
    setTimelineReady: (ready) => {
      timelineReadyGeneration++;
      set({ timelineReady: ready });
    },
    requestTimelineReady: (doc) => {
      const generation2 = ++timelineReadyGeneration;
      if (!doc) return set({ timelineReady: true });
      if (!loadStepDocs.has(doc)) {
        awaitingLoadStep = { doc, generation: generation2 };
        return;
      }
      settle(doc, generation2);
    },
    markPreviewLoadStep: (doc) => {
      loadStepDocs.add(doc);
      if (awaitingLoadStep?.doc !== doc) return;
      const { generation: generation2 } = awaitingLoadStep;
      awaitingLoadStep = null;
      settle(doc, generation2);
    }
  };
}

// src/player/store/rangeSelectionSlice.ts
function createRangeSelectionSlice() {
  return { rangeSelection: null };
}

// src/player/store/timelineResetState.ts
function createTimelineResetState() {
  return {
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    ...resetPlaybackReadinessState(),
    beatDragging: false,
    elements: [],
    selectedElementId: null,
    zEditVersion: 0,
    inPoint: null,
    outPoint: null,
    rangeSelection: null,
    activeTool: "select",
    activeKeyframePct: null,
    motionPathArmed: false,
    motionPathCreateAvailable: false,
    selectedKeyframes: /* @__PURE__ */ new Set(),
    // Ephemeral like every other selection here. A range surviving a project
    // switch can match a same-keyed clip in the new project and redirect a
    // paste through `sel.elementKey === paste.elementKey` to a stale t0.
    automationSelection: null,
    expandedClipIds: /* @__PURE__ */ new Set(),
    // Per-composition: ids from comp A match nothing in B, silencing all of it.
    collapsedGroupIds: /* @__PURE__ */ new Set(),
    expandedLaneOwnerIds: /* @__PURE__ */ new Set(),
    focusedEaseSegment: null,
    revealedAudioFxTarget: null,
    selectedElementIds: /* @__PURE__ */ new Set(),
    requestedSeekTime: null,
    lintFindingsByElement: /* @__PURE__ */ new Map(),
    timelineFocus: null,
    keyframeCache: /* @__PURE__ */ new Map(),
    gsapAnimations: /* @__PURE__ */ new Map(),
    beatAnalysis: null,
    beatEdits: null,
    beatUndo: [],
    beatRedo: [],
    beatPersist: null,
    clipManifest: null,
    clipParentMap: /* @__PURE__ */ new Map(),
    domClipChildren: [],
    subCompositionHostState: /* @__PURE__ */ new Map()
  };
}

// src/player/store/elementPatchQueue.ts
var queued = null;
function queueElementPatch(key, updates) {
  if (!queued) return false;
  queued.set(key, { ...queued.get(key), ...updates });
  return true;
}
function collectElementPatches(run) {
  if (queued) {
    run();
    return null;
  }
  const patches = queued = /* @__PURE__ */ new Map();
  try {
    run();
  } finally {
    queued = null;
  }
  return patches;
}
function patchElements(elements, patches) {
  return elements.map((el) => {
    const patch = patches.get(el.key ?? el.id);
    return patch ? { ...el, ...patch } : el;
  });
}

// src/player/store/playerStore.ts
function resolveElementSelection(ids, anchor) {
  const selectedElementIds = new Set(ids);
  if (selectedElementIds.size === 0) {
    return { selectedElementIds, selectedElementId: null };
  }
  if (anchor && selectedElementIds.has(anchor)) {
    return { selectedElementIds, selectedElementId: anchor };
  }
  return {
    selectedElementIds,
    selectedElementId: selectedElementIds.values().next().value ?? null
  };
}
function selectAroundPlayhead(state, keep) {
  const playhead = state.isPlaying ? liveTime.latest() : state.currentTime;
  const ids = state.elements.filter((el) => keep(el, playhead)).map((el) => el.key ?? el.id);
  state.setSelectedElementId(ids[0] ?? null);
  state.setSelectedElementIds(new Set(ids));
}
var usePlayerStore = create2((set, get) => ({
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  timelineSessionEpoch: 0,
  timelineProjectId: null,
  beatDragging: false,
  elements: [],
  selectedElementId: null,
  playbackRate: readStudioUiPreferences().playbackRate ?? 1,
  audioMuted: readStudioUiPreferences().audioMuted ?? false,
  audioVolume: readStudioUiPreferences().audioVolume ?? 1,
  loopEnabled: false,
  zoomMode: "fit",
  manualZoomPercent: 100,
  userZoomCount: 0,
  zEditVersion: 0,
  timelinePps: 100,
  timelineFitPps: 100,
  inPoint: null,
  outPoint: null,
  activeTool: "select",
  setActiveTool: (tool) => set({ activeTool: tool }),
  selectLeftward: () => selectAroundPlayhead(get(), (el, t) => el.start < t),
  selectRightward: () => selectAroundPlayhead(get(), (el, t) => el.start + el.duration > t),
  ...createKeyframeSlice(set, () => ({
    timelineProjectId: get().timelineProjectId,
    timelineSessionEpoch: get().timelineSessionEpoch
  })),
  ...createThumbnailSlice(set),
  ...createAutomationSelectionSlice(set),
  ...createEditingModeSlice(set),
  ...createPreviewQualitySlice(set, get),
  ...createRangeSelectionSlice(),
  ...createPlaybackReadinessSlice(set),
  activeKeyframePct: null,
  setActiveKeyframePct: (pct) => set({ activeKeyframePct: pct }),
  selectedElementIds: /* @__PURE__ */ new Set(),
  setSelection: (ids, anchor) => set(resolveElementSelection(ids, anchor)),
  addSelectedElementId: (id) => set((s) => {
    const next = new Set(s.selectedElementIds);
    next.add(id);
    return resolveElementSelection(next, s.selectedElementId);
  }),
  toggleSelectedElementId: (id) => set((s) => {
    const next = new Set(s.selectedElementIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return resolveElementSelection(next, s.selectedElementId);
  }),
  clearSelection: () => set({ selectedElementId: null, selectedElementIds: /* @__PURE__ */ new Set() }),
  requestedSeekTime: null,
  requestSeek: (time) => set({ requestedSeekTime: time }),
  clearSeekRequest: () => set({ requestedSeekTime: null }),
  playbackRequest: null,
  requestPlayback: (playing, returnTo = null) => set((s) => ({
    playbackRequest: { playing, returnTo, nonce: (s.playbackRequest?.nonce ?? 0) + 1 }
  })),
  clearPlaybackRequest: () => set({ playbackRequest: null }),
  clipRevealRequest: null,
  requestClipReveal: (elementId) => set((s) => ({
    clipRevealRequest: { elementId, nonce: (s.clipRevealRequest?.nonce ?? 0) + 1 }
  })),
  clearClipRevealRequest: () => set({ clipRevealRequest: null }),
  timelineFocus: null,
  timelineFocusNonce: 0,
  requestTimelineFocus: (id) => set((s) => {
    const nonce = s.timelineFocusNonce + 1;
    return {
      timelineFocusNonce: nonce,
      timelineFocus: createTimelineFocusRequest(
        id,
        s.timelineProjectId,
        s.timelineSessionEpoch,
        nonce
      )
    };
  }),
  clearTimelineFocus: (nonce) => set((s) => s.timelineFocus?.nonce === nonce ? { timelineFocus: null } : s),
  lintFindingsByElement: /* @__PURE__ */ new Map(),
  setLintFindingsByElement: (map) => set({ lintFindingsByElement: map }),
  beatAnalysis: null,
  setBeatAnalysis: (analysis) => set({ beatAnalysis: analysis }),
  beatEdits: null,
  setBeatEdits: (edits) => set({ beatEdits: edits }),
  beatUndo: [],
  beatRedo: [],
  beatPersist: null,
  setBeatPersist: (fn) => set({ beatPersist: fn }),
  commitBeatEdits: (next, label) => {
    set((s) => ({
      beatEdits: next,
      beatUndo: [...s.beatUndo, { restore: s.beatEdits, at: Date.now(), label }],
      beatRedo: []
    }));
    get().beatPersist?.();
  },
  undoBeatEdits: () => {
    const s = get();
    const entry = s.beatUndo[s.beatUndo.length - 1];
    if (!entry) return null;
    set({
      beatEdits: entry.restore,
      beatUndo: s.beatUndo.slice(0, -1),
      beatRedo: [...s.beatRedo, { restore: s.beatEdits, at: entry.at, label: entry.label }]
    });
    get().beatPersist?.();
    return entry.label;
  },
  resetBeatHistory: () => set({ beatUndo: [], beatRedo: [] }),
  redoBeatEdits: () => {
    const s = get();
    const entry = s.beatRedo[s.beatRedo.length - 1];
    if (!entry) return null;
    set({
      beatEdits: entry.restore,
      beatRedo: s.beatRedo.slice(0, -1),
      beatUndo: [...s.beatUndo, { restore: s.beatEdits, at: entry.at, label: entry.label }]
    });
    get().beatPersist?.();
    return entry.label;
  },
  clipManifest: null,
  setClipManifest: (clips) => set({ clipManifest: clips }),
  clipParentMap: /* @__PURE__ */ new Map(),
  setClipParentMap: (map) => set({ clipParentMap: map }),
  domClipChildren: [],
  setDomClipChildren: (children) => set({ domClipChildren: children }),
  subCompositionHostState: /* @__PURE__ */ new Map(),
  setSubCompositionHostState: (state) => set({ subCompositionHostState: state }),
  setIsPlaying: (playing) => {
    if (get().isPlaying === playing) return;
    set({ isPlaying: playing });
  },
  setPlaybackRate: (rate) => {
    writeStudioUiPreferences({ playbackRate: rate });
    set({ playbackRate: rate });
  },
  setAudioMuted: (muted) => {
    writeStudioUiPreferences({ audioMuted: muted });
    set({ audioMuted: muted });
  },
  setAudioVolume: (volume) => {
    const nextVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
    writeStudioUiPreferences({ audioVolume: nextVolume });
    set({ audioVolume: nextVolume });
  },
  setLoopEnabled: (enabled) => set({ loopEnabled: enabled }),
  setZoomMode: (mode) => set({ zoomMode: mode }),
  clearSelectedElementIds: () => set({ selectedElementIds: /* @__PURE__ */ new Set() }),
  setSelectedElementIds: (ids) => set({ selectedElementIds: new Set(ids) }),
  timelineSnapEnabled: readStudioUiPreferences().timelineSnapEnabled ?? true,
  setTimelineSnapEnabled: (enabled) => {
    writeStudioUiPreferences({ timelineSnapEnabled: enabled });
    set({ timelineSnapEnabled: enabled });
  },
  rippleEditEnabled: readStudioUiPreferences().rippleEditEnabled ?? true,
  // default on
  setRippleEditEnabled: (enabled) => {
    writeStudioUiPreferences({ rippleEditEnabled: enabled });
    set({ rippleEditEnabled: enabled });
  },
  timeDisplayMode: readStudioUiPreferences().timeDisplayMode ?? "time",
  setTimeDisplayMode: (mode) => {
    writeStudioUiPreferences({ timeDisplayMode: mode });
    set({ timeDisplayMode: mode });
  },
  pinTimelineZoom: (currentPixelsPerSecond, fitPixelsPerSecond) => set((s) => {
    if (s.zoomMode === "manual") return {};
    const percent = computePinnedZoomPercent(currentPixelsPerSecond, fitPixelsPerSecond);
    writeStudioUiPreferences({
      timelineZoomMode: "manual",
      timelineManualZoomPercent: percent
    });
    return { zoomMode: "manual", manualZoomPercent: percent };
  }),
  setTimelineScale: (pps, fitPps) => {
    const state = get();
    if (state.timelinePps === pps && state.timelineFitPps === fitPps) return;
    set({ timelinePps: pps, timelineFitPps: fitPps });
  },
  setInPoint: (time) => set((state) => {
    const t = time !== null && Number.isFinite(time) ? time : null;
    return {
      inPoint: t,
      outPoint: t !== null && state.outPoint !== null && t >= state.outPoint ? null : state.outPoint,
      // Setting a work-area marker implies the user wants playback bounded by it.
      // Auto-enable loop so the playhead respects the marker instead of running past.
      loopEnabled: t !== null ? true : state.loopEnabled
    };
  }),
  setOutPoint: (time) => set((state) => {
    const t = time !== null && Number.isFinite(time) ? time : null;
    return {
      outPoint: t,
      inPoint: t !== null && state.inPoint !== null && t <= state.inPoint ? null : state.inPoint,
      loopEnabled: t !== null ? true : state.loopEnabled
    };
  }),
  setManualZoomPercent: (percent) => set((state) => ({
    manualZoomPercent: clampTimelineZoomPercent(percent, state.timelineFitPps)
  })),
  bumpZEditVersion: () => set((state) => ({ zEditVersion: state.zEditVersion + 1 })),
  setCurrentTime: (time) => set({ currentTime: Number.isFinite(time) ? time : 0 }),
  setDuration: (duration) => set({ duration: Number.isFinite(duration) ? duration : 0 }),
  setBeatDragging: (dragging) => set({ beatDragging: dragging }),
  setElements: (elements) => set({ elements }),
  // A genuine single selection: always collapse the set to just this element. User
  // intent (timeline click, preview click via applyDomSelection) flows here; DOM sync
  // echoes that must preserve a group go through setSelectionAnchor instead.
  setSelectedElementId: (id, options) => set((s) => {
    const selectedElementIds = nextSelectionSet(s.selectedElementIds, id, options?.preserveSet);
    const revealSurvives = revealTargetsSelection(s.revealedAudioFxTarget, id);
    return id !== s.selectedElementId ? {
      selectedElementId: id,
      selectedElementIds,
      activeKeyframePct: null,
      motionPathArmed: false,
      focusedEaseSegment: null,
      ...revealSurvives ? {} : { revealedAudioFxTarget: null }
    } : { selectedElementId: id, selectedElementIds };
  }),
  // Move the anchor within an active multi-selection WITHOUT collapsing it — used by
  // DOM->store sync echoes while a group gesture re-patches the preview. A non-member
  // id is treated as a genuine new single selection.
  setSelectionAnchor: (id) => set((s) => {
    if (id != null && s.selectedElementIds.size > 1 && s.selectedElementIds.has(id)) {
      return {
        selectedElementId: id,
        focusedEaseSegment: id === s.selectedElementId ? s.focusedEaseSegment : null
      };
    }
    return {
      selectedElementId: id,
      selectedElementIds: id ? /* @__PURE__ */ new Set([id]) : /* @__PURE__ */ new Set(),
      focusedEaseSegment: id === s.selectedElementId ? s.focusedEaseSegment : null
    };
  }),
  updateElement: (elementId, updates) => {
    if (queueElementPatch(elementId, updates)) return;
    set((state) => ({ elements: patchElements(state.elements, /* @__PURE__ */ new Map([[elementId, updates]])) }));
  },
  // UI preferences intentionally survive reset. So do timelineSessionEpoch and
  // focusedEaseRequestNonce: the epoch advances only when project identity
  // changes, while a monotonic nonce prevents collisions with stale consumers.
  beginTimelineSession: (projectId) => set((state) => {
    if (state.timelineProjectId === projectId) return state;
    return {
      ...createTimelineResetState(),
      timelineSessionEpoch: state.timelineSessionEpoch + 1,
      timelineProjectId: projectId
    };
  }),
  reset: () => set(createTimelineResetState())
}));
attachPlayerStoreDevHandle(usePlayerStore);
function isPreviewBooted(projectId) {
  const { previewBooted, timelineProjectId } = usePlayerStore.getState();
  return previewBooted && timelineProjectId === projectId;
}
function whenPreviewBooted(projectId) {
  const openedFrom = usePlayerStore.getState().timelineProjectId;
  let seen = false;
  const settle = (state) => {
    if (state.timelineProjectId === projectId) {
      seen = true;
      return state.previewBooted ? true : null;
    }
    return seen || state.timelineProjectId !== openedFrom ? false : null;
  };
  return new Promise((resolve) => {
    const now = settle(usePlayerStore.getState());
    if (now !== null) return resolve(now);
    const stop = usePlayerStore.subscribe((state) => {
      const result = settle(state);
      if (result === null) return;
      stop();
      resolve(result);
    });
  });
}

// src/utils/projectRouting.ts
var PROJECT_HASH_PREFIX = "#project/";
var WINDOWS_DRIVE_PREFIX = /^[a-z]:/i;
function isValidProjectId(value) {
  return value.length > 0 && value !== "." && value !== ".." && !WINDOWS_DRIVE_PREFIX.test(value) && !value.includes("/") && !value.includes("\\") && !Array.from(value).some((char) => char.charCodeAt(0) < 32);
}
function decodeHashProjectId(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
function normalizeHashParams(params) {
  if (!params) return new URLSearchParams();
  if (params instanceof URLSearchParams) return params;
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (!key || value == null || value === "") continue;
    next.set(key, value);
  }
  return next;
}
function encodeProjectId(projectId) {
  if (!isValidProjectId(projectId)) throw new Error("Invalid project ID");
  return encodeURIComponent(projectId);
}
function buildProjectHash(projectId, params) {
  const search = normalizeHashParams(params).toString();
  return `${PROJECT_HASH_PREFIX}${encodeProjectId(projectId)}${search ? `?${search}` : ""}`;
}
function parseProjectHashRoute(hash) {
  if (!hash.startsWith(PROJECT_HASH_PREFIX)) return null;
  const route = hash.slice(PROJECT_HASH_PREFIX.length);
  const queryIndex = route.indexOf("?");
  const encodedProjectId = queryIndex >= 0 ? route.slice(0, queryIndex) : route;
  if (!encodedProjectId || encodedProjectId.includes("/")) return null;
  const projectId = decodeHashProjectId(encodedProjectId);
  if (!isValidProjectId(projectId)) return null;
  const rawParams = queryIndex >= 0 ? route.slice(queryIndex + 1) : "";
  return {
    projectId,
    params: new URLSearchParams(rawParams)
  };
}
function parseProjectIdFromHash(hash) {
  return parseProjectHashRoute(hash)?.projectId ?? null;
}
function buildProjectApiPath(projectId, suffix = "") {
  const normalizedSuffix = suffix && !suffix.startsWith("/") ? `/${suffix}` : suffix;
  return `/api/projects/${encodeProjectId(projectId)}${normalizedSuffix}`;
}

// src/utils/generateId.ts
function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// src/utils/safeStorage.ts
function safeLocalStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
function safeSessionStorage() {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

// src/telemetry/distinctId.ts
var DISTINCT_ID_KEY = "hyperframes-studio:anonymousId";
var LEGACY_STUDIO_ANON_ID_KEY = "hf-studio-anon-id";
var cachedId = null;
function getCliDistinctId() {
  try {
    const id = typeof window === "undefined" ? void 0 : window.__HF_CLI_DISTINCT_ID;
    return typeof id === "string" && id.length > 0 ? id : null;
  } catch {
    return null;
  }
}
function persist(ls, id) {
  for (const key of [DISTINCT_ID_KEY, LEGACY_STUDIO_ANON_ID_KEY]) {
    try {
      ls.setItem(key, id);
    } catch {
    }
  }
}
function resolveStudioDistinctId() {
  if (cachedId) return cachedId;
  const ls = safeLocalStorage();
  const cliId = getCliDistinctId();
  if (cliId) {
    cachedId = cliId;
    if (ls) persist(ls, cliId);
    return cliId;
  }
  if (ls) {
    let existing = null;
    try {
      existing = ls.getItem(DISTINCT_ID_KEY) ?? ls.getItem(LEGACY_STUDIO_ANON_ID_KEY);
    } catch {
    }
    if (existing) {
      cachedId = existing;
      persist(ls, existing);
      return existing;
    }
  } else {
    cachedId = generateId();
    return cachedId;
  }
  const id = generateId();
  cachedId = id;
  persist(ls, id);
  return id;
}

// src/telemetry/config.ts
var OPT_OUT_KEY = "hyperframes-studio:telemetryDisabled";
var NOTICE_KEY = "hyperframes-studio:telemetryNoticeShown";
function getAnonymousId() {
  return resolveStudioDistinctId();
}
function readStoredFlag(key) {
  try {
    return safeLocalStorage()?.getItem(key) === "1";
  } catch {
    return false;
  }
}
function isOptedOut() {
  return readStoredFlag(OPT_OUT_KEY);
}
function hasShownNotice() {
  return readStoredFlag(NOTICE_KEY);
}
function markNoticeShown() {
  try {
    safeLocalStorage()?.setItem(NOTICE_KEY, "1");
  } catch {
  }
}
var SESSION_FIRED_KEY = "hyperframes-studio:sessionStartFired";
function hasFiredSessionStart() {
  return safeSessionStorage()?.getItem(SESSION_FIRED_KEY) === "1";
}
function markSessionStartFired() {
  try {
    safeSessionStorage()?.setItem(SESSION_FIRED_KEY, "1");
  } catch {
  }
}

// src/telemetry/policy.ts
var POSTHOG_API_KEY = "phc_zjjbX0PnWxERXrMHhkEJWj9A9BhGVLRReICgsfTMmpx";
var LEGACY_OPT_OUT_KEY = "hf-studio-telemetry-opt-out";
function isLegacyOptedOut() {
  try {
    return localStorage.getItem(LEGACY_OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}
function isDoNotTrackOn() {
  return typeof navigator !== "undefined" && navigator.doNotTrack === "1";
}
function isApiKeyConfigured() {
  return POSTHOG_API_KEY.startsWith("phc_");
}
function isBuildTimeOptOut() {
  try {
    const value = import.meta.env.VITE_HYPERFRAMES_NO_TELEMETRY?.trim();
    if (!value) return false;
    if (typeof define_HF_TELEMETRY_OPT_OUT_VALUES_default === "undefined") return true;
    return define_HF_TELEMETRY_OPT_OUT_VALUES_default.includes(value.toLowerCase());
  } catch {
    return false;
  }
}
function isViteDevMode() {
  try {
    return import.meta.env.DEV === true;
  } catch {
    return false;
  }
}
function browserTelemetryAllowed() {
  try {
    return allowed();
  } catch {
    return false;
  }
}
function allowed() {
  return isApiKeyConfigured() && !isBuildTimeOptOut() && !(typeof window !== "undefined" && window.__HF_CLI_TELEMETRY_DISABLED === true) && !isViteDevMode() && !isOptedOut() && !isLegacyOptedOut() && !isDoNotTrackOn();
}

// src/telemetry/canary.ts
import {
  canaryFeatureProperties,
  evaluateCanary,
  parseCanaryOverride
} from "@hyperframes/core/canary";
import { CANARIES, findCanary } from "@hyperframes/core/canary-registry";
function canaryParamName(name) {
  return `hf_canary_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
}
function cliDecision(name) {
  try {
    if (typeof window === "undefined") return void 0;
    const decision = window.__HF_CLI_CANARY_DECISIONS?.[name];
    if (typeof decision?.enabled !== "boolean") return void 0;
    return { enabled: decision.enabled, forced: decision.forced === true };
  } catch {
    return void 0;
  }
}
function resolveBucketUnit() {
  try {
    const seed = typeof window === "undefined" ? void 0 : window.__HF_CLI_BUCKET_SEED;
    if (typeof seed === "string" && seed.length > 0) return seed;
  } catch {
  }
  return resolveStudioDistinctId();
}
var STORAGE_PREFIX = "hyperframes-studio:canary:";
function readOverride(name) {
  if (typeof window === "undefined") return void 0;
  const key = canaryParamName(name);
  const storageKey = `${STORAGE_PREFIX}${name}`;
  const store = safeSessionStorage();
  let raw = null;
  try {
    raw = new URLSearchParams(window.location.search).get(key);
  } catch {
    raw = null;
  }
  if (raw !== null) {
    if (raw.trim().toLowerCase() === "reset") {
      store?.removeItem(storageKey);
      return void 0;
    }
    try {
      store?.setItem(storageKey, raw);
    } catch {
    }
    return parseCanaryOverride(raw);
  }
  return parseCanaryOverride(store?.getItem(storageKey) ?? void 0);
}
function isAutomatedBrowser() {
  if (typeof navigator === "undefined") return false;
  return navigator.webdriver === true;
}
var decisions = /* @__PURE__ */ new Map();
var forcedOutcome = (enabled) => ({
  enabled,
  reason: enabled ? "forced_on" : "forced_off"
});
var cohortOutcome = (enabled) => ({
  enabled,
  reason: enabled ? "in_cohort" : "out_of_cohort"
});
function decideStudioCanary(name) {
  const definition = findCanary(name);
  if (!definition) return { enabled: false, reason: "out_of_cohort" };
  const fromCli = cliDecision(definition.name);
  if (fromCli?.forced) return forcedOutcome(fromCli.enabled);
  const override = readOverride(definition.name);
  if (override === void 0) {
    if (!browserTelemetryAllowed()) return { enabled: false, reason: "telemetry_opt_out" };
    if (isAutomatedBrowser()) return { enabled: false, reason: "excluded" };
    if (fromCli !== void 0) return cohortOutcome(fromCli.enabled);
  }
  if (override !== void 0) return forcedOutcome(override);
  return evaluateCanary({
    feature: definition.name,
    unitId: resolveBucketUnit(),
    percentage: definition.percentage,
    exclude: isAutomatedBrowser()
  });
}
function resolveCanary(name) {
  const cached2 = decisions.get(name);
  if (cached2) return cached2;
  const decision = decideStudioCanary(name);
  decisions.set(name, decision);
  return decision;
}
function canaryEventProperties() {
  return canaryFeatureProperties(
    CANARIES.map((c) => {
      const { enabled, reason } = resolveCanary(c.name);
      return { name: c.name, enabled, reason };
    })
  );
}

// src/telemetry/agentRuntime.ts
var resolved;
function resolveAgentRuntime() {
  if (resolved !== void 0) return resolved;
  if (typeof window === "undefined") {
    resolved = null;
    return resolved;
  }
  const raw = window.__HF_CLI_AGENT_RUNTIME;
  resolved = typeof raw === "string" && raw.length > 0 ? raw : null;
  return resolved;
}
function agentRuntimeProperty() {
  return resolveAgentRuntime() ?? "none";
}

// src/telemetry/tabId.ts
var cached = null;
function resolveTabId() {
  if (cached === null) cached = generateId();
  return cached;
}
function tabIdProperty() {
  return resolveTabId();
}

// src/components/editor/manualEditingAvailability.ts
var manualEditingAvailability_exports = {};
__export(manualEditingAvailability_exports, {
  STUDIO_API_SAME_ORIGIN_CREDENTIALS: () => STUDIO_API_SAME_ORIGIN_CREDENTIALS,
  STUDIO_FLAT_INSPECTOR_ENABLED: () => STUDIO_FLAT_INSPECTOR_ENABLED,
  STUDIO_OPAQUE_PREVIEW_ENABLED: () => STUDIO_OPAQUE_PREVIEW_ENABLED,
  STUDIO_SDK_CUTOVER_ENABLED: () => STUDIO_SDK_CUTOVER_ENABLED,
  STUDIO_SDK_CUTOVER_FAMILIES: () => STUDIO_SDK_CUTOVER_FAMILIES,
  STUDIO_SDK_RESOLVER_SHADOW_ENABLED: () => STUDIO_SDK_RESOLVER_SHADOW_ENABLED,
  resolveStudioBooleanEnvFlag: () => resolveStudioBooleanEnvFlag
});

// src/utils/sdkCutoverPolicy.ts
var STUDIO_SDK_OPERATION_FAMILIES = [
  "dom",
  "timing",
  "gsap-animation",
  "gsap-keyframe",
  "lifecycle"
];
function resolveEnabledSdkFamilies(env2, masterEnabled) {
  if (!masterEnabled) return /* @__PURE__ */ new Set();
  const raw = env2["VITE_STUDIO_SDK_CUTOVER_FAMILIES"];
  if (typeof raw !== "string" || raw.trim() === "") return new Set(STUDIO_SDK_OPERATION_FAMILIES);
  const requested = raw.split(",").map((family) => family.trim()).filter(Boolean);
  const known = new Set(STUDIO_SDK_OPERATION_FAMILIES);
  const unknown = requested.filter((family) => !known.has(family));
  if (unknown.length > 0) {
    throw new Error(`Unknown Studio SDK cutover families: ${unknown.join(", ")}`);
  }
  return new Set(requested);
}
function isSdkFamilyEnabled(masterEnabled, configured, family) {
  return masterEnabled && (configured?.has(family) ?? true);
}

// src/components/editor/manualEditingAvailability.ts
var TRUTHY_ENV_VALUES = /* @__PURE__ */ new Set(["1", "true", "yes", "on", "enabled"]);
var FALSY_ENV_VALUES = /* @__PURE__ */ new Set(["0", "false", "no", "off", "disabled"]);
function resolveStudioBooleanEnvFlag(env2, names, fallback) {
  for (const name of names) {
    const value = env2[name];
    if (typeof value === "boolean") return value;
    if (typeof value !== "string") continue;
    const normalized = value.trim().toLowerCase();
    if (!normalized) continue;
    if (TRUTHY_ENV_VALUES.has(normalized)) return true;
    if (FALSY_ENV_VALUES.has(normalized)) return false;
  }
  return fallback;
}
var runtimeEnv = typeof window !== "undefined" ? window.__HF_STUDIO_ENV__ ?? {} : {};
var env = { ...import.meta.env ?? {}, ...runtimeEnv };
var STUDIO_SDK_CUTOVER_ENABLED = resolveStudioBooleanEnvFlag(
  env,
  ["VITE_STUDIO_SDK_CUTOVER_ENABLED"],
  true
);
var STUDIO_SDK_CUTOVER_FAMILIES = resolveEnabledSdkFamilies(
  env,
  STUDIO_SDK_CUTOVER_ENABLED
);
var STUDIO_SDK_RESOLVER_SHADOW_ENABLED = resolveStudioBooleanEnvFlag(
  env,
  ["VITE_STUDIO_SDK_RESOLVER_SHADOW_ENABLED"],
  true
);
var STUDIO_FLAT_INSPECTOR_ENABLED = resolveStudioBooleanEnvFlag(
  env,
  ["VITE_STUDIO_ENABLE_FLAT_INSPECTOR", "VITE_STUDIO_FLAT_INSPECTOR_ENABLED"],
  true
);
var STUDIO_API_SAME_ORIGIN_CREDENTIALS = resolveStudioBooleanEnvFlag(
  env,
  ["VITE_STUDIO_API_SAME_ORIGIN_CREDENTIALS"],
  false
);
var STUDIO_OPAQUE_PREVIEW_ENABLED = resolveStudioBooleanEnvFlag(
  env,
  ["VITE_STUDIO_OPAQUE_PREVIEW_ENABLED"],
  false
);

// src/utils/studioApiFetch.ts
var LOOPBACK_HOSTS = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "[::1]"]);
function studioApiCredentials() {
  if (STUDIO_API_SAME_ORIGIN_CREDENTIALS) return "same-origin";
  const host = globalThis.location?.hostname;
  return !host || LOOPBACK_HOSTS.has(host) ? "omit" : "same-origin";
}
function studioApiFetch(input, init) {
  return globalThis.fetch(input, { ...init, credentials: studioApiCredentials() });
}

// src/telemetry/eventShape.ts
import { redactTelemetryString } from "@hyperframes/core/telemetry-redaction";

// src/hooks/sdkSelfWriteRegistry.ts
var SELF_WRITE_TTL_MS = 2e3;
var registry = /* @__PURE__ */ new Map();
function hashContent(content) {
  let h = 2166136261;
  for (let i = 0; i < content.length; i++) {
    h ^= content.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
function prune(entries, now) {
  return entries.filter((e) => now - e.at < SELF_WRITE_TTL_MS);
}
function markSelfWrite(path, content, now = Date.now()) {
  const next = prune(registry.get(path) ?? [], now);
  next.push({ hash: hashContent(content), at: now });
  registry.set(path, next);
}
function isSelfWriteEcho(path, content, now = Date.now()) {
  const entries = prune(registry.get(path) ?? [], now);
  const hash = hashContent(content);
  const idx = entries.findIndex((e) => e.hash === hash);
  if (idx === -1) {
    registry.set(path, entries);
    return false;
  }
  entries.splice(idx, 1);
  registry.set(path, entries);
  return true;
}

// src/telemetry/eventShape.ts
var PATH_KEYS = /* @__PURE__ */ new Set([
  "file_path",
  "target_source_file",
  "source_file",
  "path",
  "composition",
  "render_composition"
]);
var SELECTOR_KEYS = /* @__PURE__ */ new Set(["target_selector", "selector", "target_id", "animationId"]);
var MESSAGE_KEYS = /* @__PURE__ */ new Set(["error_message", "error", "render_error", "render_stage"]);
var KEPT_AS_TYPED = {
  studio_feedback: /* @__PURE__ */ new Set(["comment"])
};
var SALT_KEY = "hyperframes-studio:telemetrySalt";
var sessionSalt;
function newSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function installSalt() {
  try {
    const saved = localStorage.getItem(SALT_KEY);
    if (saved && /^[0-9a-f]{32}$/.test(saved)) return saved;
    const salt = newSalt();
    localStorage.setItem(SALT_KEY, salt);
    return salt;
  } catch {
    sessionSalt ??= newSalt();
    return sessionSalt;
  }
}
var hashOf = (value) => hashContent(`${installSalt()}\0${value}`).padStart(8, "0");
var KINDS = {
  html: "composition",
  htm: "composition",
  js: "script",
  mjs: "script",
  cjs: "script",
  ts: "script",
  tsx: "script",
  jsx: "script",
  css: "style",
  scss: "style",
  less: "style"
};
function pathFacts(key, value) {
  const paths = value.split(",").filter((p) => p.trim().length > 0);
  const first = paths[0] ?? value;
  const segments = first.split(/[\\/]/).filter(Boolean);
  const name = segments.at(-1) ?? "";
  const dot = name.lastIndexOf(".");
  const raw = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const ext = /^[a-z0-9]{1,8}$/.test(raw) ? raw : "none";
  const kind = ext === "none" ? "other" : KINDS[ext] ?? "asset";
  return {
    [`${key}_ext`]: ext,
    [`${key}_kind`]: kind,
    [`${key}_depth`]: Math.max(segments.length - 1, 0),
    [`${key}_hash`]: hashOf(first),
    ...paths.length > 1 ? { [`${key}_count`]: paths.length } : {}
  };
}
function selectorFacts(key, value) {
  const s = value.trim();
  const kind = key === "target_id" ? "id" : s.startsWith("#") ? "id" : s.startsWith(".") ? "class" : s.startsWith("[") ? "attribute" : "other";
  return { [`${key}_kind`]: kind, [`${key}_hash`]: hashOf(s) };
}
function messageFacts(key, value) {
  const line = redactTelemetryString(value.split("\n", 1)[0] ?? "", Number.MAX_SAFE_INTEGER).replace(/\b(?:https?|blob|data|file|[a-z-]+-extension):\S*/gi, "<url>").replace(/(^|[\s(])[#.][A-Za-z_][\w-]*/g, "$1<sel>").replace(/(["'`]).*?\1/g, "?").replace(/\d+/g, "#");
  const status = /(?:\(|HTTP |status |failed: )([1-5]\d\d)\b/.exec(value)?.[1];
  return {
    [`${key}_shape`]: hashOf(line),
    ...status ? { [`${key}_status`]: Number(status) } : {}
  };
}
function bundleFile(url) {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const at = new URL(url);
    if (at.origin !== location.origin || at.pathname.startsWith("/api/")) return null;
    const name = at.pathname.split("/").pop() ?? "";
    return /^[\w.-]+\.(?:m?js|tsx?|jsx?)$/.test(name) ? name : null;
  } catch {
    return null;
  }
}
var V8_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/;
var GECKO_FRAME = /^(.*?)@(.+?):(\d+):(\d+)\s*$/;
function shapedFrames(stack) {
  const frames = [];
  for (const line of stack.split("\n")) {
    const m = V8_FRAME.exec(line) ?? GECKO_FRAME.exec(line);
    if (!m) continue;
    const file = bundleFile(m[2] ?? "");
    frames.push(file ? `${m[1]?.trim() || "<anonymous>"}@${file}:${m[3]}:${m[4]}` : "?");
    if (frames.length === 20) break;
  }
  return frames.join("\n");
}
var componentNames = (stack) => [...stack.matchAll(/^\s*(?:at|in)\s+([A-Za-z_$][\w$.]*)/gm)].slice(0, 30).map((m) => m[1]).join("\n");
var ATTRIBUTE_SELECTOR = /\[[\w:-]+(?:[~|^$*]?=[^\]]*)?\]/;
var ID_OR_CLASS = /^\s*[#.][A-Za-z_-][\w-]*/;
var HEX_COLOUR = /^#[0-9a-f]{3,8}$/i;
function readsAsPathOrSelector(value) {
  if (redactTelemetryString(value, Number.MAX_SAFE_INTEGER) !== value) return true;
  return ATTRIBUTE_SELECTOR.test(value) || ID_OR_CLASS.test(value) && !HEX_COLOUR.test(value.trim());
}
var single = (shape) => (key, value) => {
  const shaped = shape(value);
  return shaped === null ? null : { [key]: shaped };
};
var otherValue = (key, value) => readsAsPathOrSelector(value) ? null : { [key]: value };
var SHAPERS = {
  ...Object.fromEntries([...MESSAGE_KEYS].map((key) => [key, messageFacts])),
  ...Object.fromEntries([...PATH_KEYS].map((key) => [key, pathFacts])),
  ...Object.fromEntries([...SELECTOR_KEYS].map((key) => [key, selectorFacts])),
  stack_trace: single(shapedFrames),
  component_stack: single(componentNames),
  filename: single(bundleFile)
};
function shapeEventProperties(event, properties) {
  const kept = KEPT_AS_TYPED[event];
  const out = {};
  const dropped = [];
  for (const [key, value] of Object.entries(properties)) {
    if (typeof value !== "string" || value === "" || kept?.has(key)) {
      out[key] = value;
      continue;
    }
    const facts = (SHAPERS[key] ?? otherValue)(key, value);
    if (facts) Object.assign(out, facts);
    else dropped.push(key);
  }
  if (dropped.length > 0) out.dropped_fields = dropped.join(",");
  return out;
}

// src/utils/studioTelemetry.ts
var POSTHOG_API_KEY2 = "phc_zjjbX0PnWxERXrMHhkEJWj9A9BhGVLRReICgsfTMmpx";
var POSTHOG_HOST = "https://us.i.posthog.com";
var FLUSH_INTERVAL_MS = 3e4;
var FLUSH_TIMEOUT_MS = 5e3;
var queue = [];
var flushTimer = null;
function getDistinctId() {
  return resolveStudioDistinctId();
}
function isEnabled() {
  return browserTelemetryAllowed();
}
function studioRouteKind(hash) {
  if (parseProjectHashRoute(hash)) return "project";
  if (hash === "" || hash === "#") return "home";
  return "other";
}
var ROUTE_IDS_KEY = "hyperframes-studio:routeIds";
var routeIds;
function isRouteIdEntry(entry) {
  return Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && typeof entry[1] === "string" && /^[0-9a-f]{8}$/.test(entry[1]);
}
function readRouteIds() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(ROUTE_IDS_KEY) ?? "[]");
    return new Map(Array.isArray(stored) ? stored.filter(isRouteIdEntry) : []);
  } catch {
    return /* @__PURE__ */ new Map();
  }
}
function studioRouteId(hash) {
  routeIds ??= readRouteIds();
  const route = hash.split("?")[0];
  const existing = routeIds.get(route);
  if (existing !== void 0) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  routeIds.set(route, id);
  try {
    sessionStorage.setItem(ROUTE_IDS_KEY, JSON.stringify([...routeIds]));
  } catch {
  }
  return id;
}
function getSessionProperties() {
  return {
    studio_version: typeof __STUDIO_VERSION__ !== "undefined" ? __STUDIO_VERSION__ : "dev",
    // On EVERY event, not just the audio ones. "Which of these sessions was a
    // person and which was an agent" is a question worth asking of any feature,
    // and a property that only some events carry cannot answer it — the
    // breakdown silently reads as though the agent never used the rest.
    agent_runtime: agentRuntimeProperty(),
    // Which page load this came from — distinct_id identifies the browser, not
    // the page, so two tabs are otherwise one indistinguishable stream.
    tab_id: tabIdProperty(),
    screen_width: window.screen?.width,
    screen_height: window.screen?.height,
    viewport_width: window.innerWidth,
    viewport_height: window.innerHeight,
    user_agent: navigator.userAgent,
    // Route names and query parameters are user content. Send only the route kind.
    url_hash: studioRouteKind(location.hash),
    url_route_id: studioRouteId(location.hash)
  };
}
function trackStudioEvent(event, properties = {}) {
  if (!isEnabled()) return;
  queue.push({
    event: `studio:${event}`,
    // Canary assignments on every event, matching the CLI and the newer
    // studio client — "every telemetry event carries the assignment" has to
    // include this path or a cohort breakdown silently omits `studio:*`.
    properties: {
      ...canaryEventProperties(),
      ...shapeEventProperties(`studio:${event}`, properties),
      ...getSessionProperties()
    },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (!flushTimer) {
    flushTimer = setInterval(flushEvents, FLUSH_INTERVAL_MS);
  }
}
function drainBatch() {
  const batch = queue.map((e) => ({
    event: e.event,
    properties: { ...e.properties, $ip: null },
    distinct_id: getDistinctId(),
    timestamp: e.timestamp
  }));
  queue = [];
  return batch;
}
async function flushEvents() {
  if (queue.length === 0) return;
  const batch = drainBatch();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FLUSH_TIMEOUT_MS);
  try {
    await studioApiFetch(`${POSTHOG_HOST}/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: POSTHOG_API_KEY2, batch }),
      signal: controller.signal
    });
  } catch {
  } finally {
    clearTimeout(timeout);
  }
}
function flushViaBeacon() {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0) return;
  const batch = drainBatch();
  const body = JSON.stringify({ api_key: POSTHOG_API_KEY2, batch });
  try {
    navigator.sendBeacon(`${POSTHOG_HOST}/batch/`, body);
  } catch {
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushViaBeacon();
  });
}

// src/utils/studioSaveDiagnostics.ts
var STUDIO_SAVE_ATTEMPT_PROPERTY = "__studioSaveAttempt";
var SERVER_WHY = /* @__PURE__ */ new Set([
  "nul",
  "dangling_symlink",
  "outside_project",
  "protected_path",
  "busy",
  "permission",
  "not_a_file",
  "too_large",
  "binary",
  "link",
  "project_dir_missing"
]);
var StudioSaveHttpError = class extends Error {
  statusCode;
  alreadyToasted;
  heldFile;
  why;
  constructor(message, statusCode, options = {}) {
    super(message);
    this.name = "StudioSaveHttpError";
    this.statusCode = statusCode;
    this.alreadyToasted = options.alreadyToasted ?? false;
    this.heldFile = options.heldFile ?? false;
    this.why = options.why ?? null;
  }
};
var StudioSaveNetworkError = class extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "StudioSaveNetworkError";
  }
};
var StudioFileConflictError = class extends StudioSaveHttpError {
  filePath;
  currentVersion;
  currentContent;
  attemptedContent;
  constructor(input) {
    super(`Save conflict: ${input.filePath} changed outside this Studio session`, 409);
    this.name = "StudioFileConflictError";
    this.filePath = input.filePath;
    this.currentVersion = input.currentVersion;
    this.currentContent = input.currentContent;
    this.attemptedContent = input.attemptedContent;
  }
};
function readNumericProperty(value, key) {
  const record = value;
  const property = record[key];
  return typeof property === "number" && Number.isFinite(property) ? property : void 0;
}
function createStudioSaveAbortError() {
  if (typeof DOMException !== "undefined") return new DOMException("Save aborted", "AbortError");
  const error = new Error("Save aborted");
  error.name = "AbortError";
  return error;
}
function throwIfStudioSaveAborted(signal) {
  if (signal?.aborted) throw createStudioSaveAbortError();
}
function attachStudioSaveAttempt(error, attempt) {
  if (!error || typeof error !== "object") return error;
  try {
    Object.defineProperty(error, STUDIO_SAVE_ATTEMPT_PROPERTY, {
      value: attempt,
      configurable: true
    });
  } catch {
  }
  return error;
}
function getStudioSaveErrorTone(error) {
  return error instanceof Error && "tone" in error && error.tone === "info" ? "info" : "error";
}
function getStudioSaveErrorMessage(error) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "Unknown save failure";
}
function markStudioSaveErrorAlreadyToasted(error) {
  if (!error || typeof error !== "object") return error;
  try {
    Object.defineProperty(error, "alreadyToasted", { value: true, configurable: true });
  } catch {
  }
  return error;
}
function isStudioSaveErrorAlreadyToasted(error) {
  if (!error || typeof error !== "object") return false;
  if (error.alreadyToasted === true) return true;
  const cause = error.cause;
  return cause !== error && isStudioSaveErrorAlreadyToasted(cause);
}
function getStudioSaveStatusCode(error) {
  if (!error || typeof error !== "object") return void 0;
  const direct = readNumericProperty(error, "statusCode") ?? readNumericProperty(error, "status") ?? readNumericProperty(error, "status_code");
  if (direct != null) return direct;
  const cause = error.cause;
  if (cause && cause !== error) return getStudioSaveStatusCode(cause);
  return void 0;
}
function getStudioSaveAttempt(error) {
  if (!error || typeof error !== "object") return void 0;
  const direct = readNumericProperty(error, STUDIO_SAVE_ATTEMPT_PROPERTY);
  if (direct != null) return direct;
  const cause = error.cause;
  if (cause && cause !== error) return getStudioSaveAttempt(cause);
  return void 0;
}
function isStudioSaveAbortError(error) {
  return error instanceof Error && error.name === "AbortError";
}
function isRetryableStudioSaveError(error) {
  if (isStudioSaveAbortError(error)) return false;
  if (error instanceof StudioSaveNetworkError) return true;
  const statusCode = getStudioSaveStatusCode(error);
  if (statusCode == null) return false;
  return statusCode === 408 || statusCode === 425 || statusCode === 429 || statusCode >= 500;
}
function buildStudioSaveFailureProperties(input) {
  const statusCode = input.statusCode ?? getStudioSaveStatusCode(input.error) ?? null;
  const attempt = input.attempt ?? getStudioSaveAttempt(input.error) ?? void 0;
  return {
    source: input.source,
    ...studioSaveErrorCodes(input.error),
    status_code: statusCode,
    file_path: input.filePath ?? input.targetSourceFile ?? void 0,
    mutation_type: input.mutationType ?? void 0,
    attempt,
    label: input.label ?? void 0,
    target_id: input.targetId ?? void 0,
    target_selector: input.targetSelector ?? void 0,
    target_source_file: input.targetSourceFile ?? void 0,
    block_detail: gsapBlockDetail(input.error)
  };
}
var isNamed = (name) => (error) => error instanceof Error && error.name === name;
var ERROR_KEYS = [
  ["conflict", (error) => findCause(error, StudioFileConflictError) !== null],
  ["held", (error) => findCause(error, StudioSaveHttpError)?.heldFile === true],
  ["http", (error) => findCause(error, StudioSaveHttpError) !== null],
  ["network", (error) => findCause(error, StudioSaveNetworkError) !== null],
  ["aborted", isNamed("AbortError")],
  ["blocked", isNamed("GsapEditBlockedError")],
  ["unresolvable", isNamed("DomEditPersistUnresolvableError")],
  ["unsafe-value", isNamed("DomEditPersistUnsafeValueError")]
];
var studioSaveErrorKey = (error) => ERROR_KEYS.find(([, matches]) => matches(error))?.[0] ?? "unknown";
function studioSaveErrorCodes(error) {
  const failure = error instanceof Error ? error : null;
  const http = findCause(error, StudioSaveHttpError);
  return {
    error_class: failure?.name ?? typeof error,
    error_key: studioSaveErrorKey(error),
    server_why: http ? http.why ?? "other" : void 0,
    block_reason: blockReason(error)
  };
}
var toastFailure = (operation, error) => ({ operation, ...studioSaveErrorCodes(error) });
function findCause(error, type) {
  for (let at = error, depth = 0; at && typeof at === "object" && depth < 5; depth++) {
    if (at instanceof type) return at;
    at = at.cause;
  }
  return null;
}
function blockReason(error) {
  if (!(error instanceof Error) || error.name !== "GsapEditBlockedError") return void 0;
  const reason = error.reason;
  return typeof reason === "string" ? reason : void 0;
}
function gsapBlockDetail(error) {
  if (!(error instanceof Error) || error.name !== "GsapEditBlockedError") return void 0;
  const detail = error.detail;
  return typeof detail === "string" ? detail : void 0;
}
function trackStudioSaveFailure(input) {
  trackStudioEvent("save_failure", buildStudioSaveFailureProperties(input));
}
function trackStudioEditBlocked(input) {
  trackStudioEvent("edit_blocked", buildStudioSaveFailureProperties(input));
}
var HELD_FILE_WORDS = {
  busy: (file) => `${file} is open in another program. Close it there, then try again.`,
  permission: (file) => `${file} can't be changed: it is read-only or protected. Check its permissions, then try again.`
};
function heldFileMessage(body, path) {
  if (!path) return null;
  try {
    const why = JSON.parse(body).why;
    if (why !== "busy" && why !== "permission") return null;
    return HELD_FILE_WORDS[why](path.split(/[\\/]/).pop() ?? path);
  } catch {
    return null;
  }
}
var withStatus = (words, response) => `${words} (${response.status})`;
async function heldFileWordsOf(response, path) {
  return heldFileMessage(
    await response.clone().text().catch(() => ""),
    path
  );
}
async function createStudioSaveHttpError(response, fallbackMessage, options = {}) {
  let body = "";
  try {
    body = await response.text();
  } catch {
    body = "";
  }
  const detail = body.trim().slice(0, 300);
  const held = heldFileMessage(body, options.path);
  const why = serverWhy(body);
  const message = held ?? (detail ? `${fallbackMessage} (${response.status}): ${detail}` : `${fallbackMessage} (${response.status})`);
  return new StudioSaveHttpError(message, response.status, {
    ...options,
    heldFile: held !== null,
    why
  });
}
function serverWhy(body) {
  try {
    return serverWhyOf(JSON.parse(body));
  } catch {
    return null;
  }
}
function serverWhyOf(body) {
  const why = body?.why;
  return typeof why === "string" && SERVER_WHY.has(why) ? why : null;
}
var heldFileWords = (error) => error instanceof StudioSaveHttpError && error.heldFile ? error.message : null;
async function retryStudioSave(operation, options = {}) {
  const retries = options.retries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 500;
  const maxDelayMs = options.maxDelayMs ?? 8e3;
  const jitterRatio = options.jitterRatio ?? 0.25;
  const random = options.random ?? Math.random;
  const shouldRetry = options.shouldRetry ?? isRetryableStudioSaveError;
  const sleep = options.sleep ?? ((delayMs, signal) => new Promise((resolve, reject) => {
    throwIfStudioSaveAborted(signal);
    const onAbort = () => {
      globalThis.clearTimeout(timeout);
      reject(createStudioSaveAbortError());
    };
    const timeout = globalThis.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    signal?.addEventListener("abort", onAbort, { once: true });
  }));
  const maxAttempts = retries + 1;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      throwIfStudioSaveAborted(options.signal);
      return await operation(attempt);
    } catch (error) {
      const failure = attachStudioSaveAttempt(error, attempt);
      if (attempt >= maxAttempts || !shouldRetry(failure, attempt)) throw failure;
      const retryIndex = attempt - 1;
      const exponentialDelay = Math.min(baseDelayMs * 2 ** retryIndex, maxDelayMs);
      const jitterSpan = exponentialDelay * jitterRatio;
      const jitteredDelay = Math.round(exponentialDelay + (random() * 2 - 1) * jitterSpan);
      const delayMs = Math.max(0, Math.min(maxDelayMs, jitteredDelay));
      await sleep(delayMs, options.signal);
    }
  }
  throw new Error("Save retry loop exited unexpectedly");
}

// src/utils/studioPendingEdits.ts
import { isTypingTarget } from "@hyperframes/core/typing-target";

// src/player/lib/frameFacts.ts
var generation = 0;
var listeners = /* @__PURE__ */ new Set();
function frameFactsChanged(change) {
  generation += 1;
  for (const listener of listeners) listener(change);
}
var FRAME_READS = /* @__PURE__ */ new Set([
  "hello",
  "runtime-snapshot",
  "wait-for-seek",
  "frame-presented",
  "computed-styles",
  "authored-styles",
  "font-faces",
  "elements-at-point",
  "pointer-targets",
  "describe",
  "ancestors",
  "query",
  "geometry",
  "layers",
  "gesture-start",
  "gesture-base",
  "console-errors",
  "watch-keys",
  "arm-canvas-keys",
  "caption-words",
  "color-grading-status",
  "watch-geometry",
  "watch-pointer",
  "audio-meter",
  "document-markup",
  "gsap-snapshot",
  "max-z-index",
  "stacking-family",
  "motion-path-home",
  "stage-measure",
  "assets-unloaded"
]);
function frameRequestSent(kind) {
  if (FRAME_READS.has(kind)) return;
  frameFactsChanged(kind === "draft" ? "draft" : "write");
}
var frameFactsGeneration = () => generation;
function onFrameFactsChanged(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// src/utils/studioPendingEdits.ts
var STUDIO_FLUSH_PENDING_EDITS_EVENT = "hf-studio-flush-pending-edits";
var pendingEdits = /* @__PURE__ */ new Map();
var historyClaims = () => 0;
function setStudioPendingEditClaimClock(read) {
  historyClaims = read ?? (() => 0);
}
var allSettled = null;
function setStudioPendingEditsSettled(run) {
  allSettled = run;
}
var NOT_SAVED = () => Promise.resolve(false);
var cancelWaitingPress = null;
function setStudioWaitingPressCancel(cancel) {
  cancelWaitingPress = cancel;
}
function cancelNewestStudioWaitingPress() {
  return cancelWaitingPress?.() ?? false;
}
var adopting = null;
function adoptingStudioPendingEdit() {
  return adopting;
}
function waitForPostBlurEffects() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
function inspectDrainFailures(results) {
  let firstFailure;
  for (const result of results) {
    if (result.status !== "rejected") continue;
    if (result.reason instanceof StudioFileConflictError) return { conflict: result.reason };
    firstFailure ??= result;
  }
  return { firstFailure };
}
function focusedField() {
  const active = document.activeElement;
  return active instanceof HTMLElement && isTypingTarget(active) ? active : null;
}
function hasStudioPendingEdits() {
  return pendingEdits.size > 0 || focusedField() !== null;
}
var shownRestores = /* @__PURE__ */ new Set();
function beginStudioShownRestore() {
  let end = () => {
  };
  const landed = new Promise((resolve) => end = resolve);
  shownRestores.add(landed);
  markEditsSavingOnPage();
  void landed.then(() => {
    shownRestores.delete(landed);
    markEditsSavingOnPage();
  });
  return end;
}
function isStudioEditSaving() {
  return pendingEdits.size > 0 || shownRestores.size > 0;
}
function markEditsSavingOnPage() {
  frameFactsChanged("save");
  globalThis.document?.documentElement.toggleAttribute(
    "data-studio-edits-saving",
    isStudioEditSaving()
  );
}
function afterStudioPendingEdits(run) {
  let waiting = true;
  const check = () => {
    if (!waiting) return;
    if (isStudioEditSaving()) {
      void Promise.allSettled([...pendingEdits.keys(), ...shownRestores]).then(check);
      return;
    }
    waiting = false;
    run();
  };
  check();
  return () => {
    waiting = false;
  };
}
function trackStudioPendingEdit(result) {
  if (!result) return void 0;
  const promise = Promise.resolve(result);
  if (adopting) return promise;
  pendingEdits.set(promise, {
    revert: null,
    landed: NOT_SAVED,
    redraws: [],
    showAgain: null,
    claimsAtBegin: historyClaims()
  });
  markEditsSavingOnPage();
  const done = () => {
    pendingEdits.delete(promise);
    markEditsSavingOnPage();
    if (!pendingEdits.size) allSettled?.();
  };
  promise.then(done, done);
  return promise;
}
var flushedSavesStillWriting = null;
function commitOlderDebouncedEdits() {
  if (typeof window === "undefined" || adopting) return;
  const detail = { promises: [] };
  window.dispatchEvent(
    new CustomEvent(STUDIO_FLUSH_PENDING_EDITS_EVENT, { detail })
  );
  if (!detail.promises.length) return;
  const saves = Promise.allSettled([flushedSavesStillWriting, ...detail.promises]);
  flushedSavesStillWriting = saves;
  void saves.then(() => {
    if (flushedSavesStillWriting === saves) flushedSavesStillWriting = null;
  });
}
function afterOlderSaves(run) {
  return flushedSavesStillWriting && flushedSavesStillWriting.then(run);
}
function trackedStudioEdit(edit, { afterOlderSaves: waits = false } = {}) {
  return (...args) => {
    commitOlderDebouncedEdits();
    const deferred = waits && !adopting ? afterOlderSaves(() => edit(...args)) : null;
    if (deferred) return trackStudioPendingEdit(deferred);
    const result = edit(...args);
    if (result instanceof Promise) trackStudioPendingEdit(result);
    return result;
  };
}
function beginStudioPendingEdit(revert) {
  commitOlderDebouncedEdits();
  let settle;
  const promise = trackStudioPendingEdit(new Promise((resolve) => settle = resolve));
  const entry = pendingEdits.get(promise);
  entry.revert = revert;
  let landed = Promise.resolve(false);
  let saved = false;
  entry.landed = () => landed;
  const inFlight = {
    reverted: () => entry.revert === null && revert !== null,
    within(run) {
      const outer = adopting;
      adopting = inFlight;
      try {
        return run();
      } finally {
        adopting = outer;
      }
    },
    drawUnlessUndone(draw) {
      if (inFlight.reverted()) entry.redraws.push(draw);
      else draw();
    },
    drawKeepingUndone(draw) {
      if (!inFlight.reverted()) return draw();
      entry.showAgain?.();
      try {
        return draw();
      } finally {
        entry.showAgain = revert();
      }
    },
    markSaved: () => void (saved = true)
  };
  return {
    settle,
    reverted: inFlight.reverted,
    // Only what `start` registers synchronously is adopted; a later write joins only through `within`.
    adopt(start) {
      try {
        const deferred = afterOlderSaves(() => inFlight.within(start));
        const committed = deferred ?? inFlight.within(start);
        landed = Promise.resolve(committed).then(
          () => true,
          () => saved
        );
        return committed;
      } catch (error) {
        settle();
        throw error;
      }
    }
  };
}
function paintBackNewestStudioPendingEdit() {
  const newest = [...pendingEdits.values()].at(-1);
  const revert = newest?.revert;
  if (!newest || !revert) return null;
  newest.revert = null;
  newest.showAgain = revert();
  return {
    showAgain: () => {
      newest.showAgain?.();
      for (const redraw of newest.redraws.splice(0)) redraw();
    },
    landed: newest.landed,
    claimsAtBegin: newest.claimsAtBegin
  };
}
function revertNewestStudioPendingEdit() {
  return paintBackNewestStudioPendingEdit()?.showAgain ?? null;
}
var openEdits = /* @__PURE__ */ new Set();
function settleOnDrain(settle) {
  openEdits.add(settle);
  return () => openEdits.delete(settle);
}
async function flushStudioPendingEdits({
  onlyCurrent = false
} = {}) {
  const active = focusedField();
  if (active) {
    active.blur();
    await Promise.resolve();
    await waitForPostBlurEffects();
  }
  for (const settle of [...openEdits]) trackStudioPendingEdit(settle());
  const detail = { promises: [] };
  window.dispatchEvent(
    new CustomEvent(STUDIO_FLUSH_PENDING_EDITS_EVENT, { detail })
  );
  const current = onlyCurrent ? new Set(pendingEdits.keys()) : null;
  const waiting = () => [...pendingEdits.keys()].filter((edit) => !current || current.has(edit));
  let conflict;
  let firstFailure;
  while (detail.promises.length > 0 || waiting().length > 0) {
    const promises = [...detail.promises, ...waiting()];
    detail.promises = [];
    const batchFailures = inspectDrainFailures(await Promise.allSettled(promises));
    conflict ??= batchFailures.conflict;
    firstFailure ??= batchFailures.firstFailure;
  }
  if (conflict) return { status: "conflict", error: conflict };
  return firstFailure ? { status: "failed", error: firstFailure.reason } : { status: "clean" };
}
function addStudioPendingEditFlushListener(handler) {
  const listener = (event) => {
    const detail = event.detail;
    if (!detail?.promises) return;
    const promise = trackStudioPendingEdit(handler());
    if (promise) detail.promises.push(promise);
  };
  window.addEventListener(STUDIO_FLUSH_PENDING_EDITS_EVENT, listener);
  return () => window.removeEventListener(STUDIO_FLUSH_PENDING_EDITS_EVENT, listener);
}

// src/player/lib/studioLoads.ts
import {
  EDITING_CONNECT,
  EDITING_PORT,
  EDITING_PROTOCOL_VERSION
} from "@hyperframes/core/runtime/editing-port";
var AGENT_PROBE_MS = 1e3;
function previewFrameOpaque(iframe) {
  const win = iframe.contentWindow;
  if (!win) return false;
  try {
    void win.document;
    return false;
  } catch {
    return true;
  }
}
var beforeOtherLoadHandlers = { capture: true };
var studioLoads = /* @__PURE__ */ new WeakMap();
function portOffer(event) {
  const data = event.data;
  if (data?.source !== "hf-preview" || data.type !== EDITING_PORT) return null;
  return data.v === EDITING_PROTOCOL_VERSION && event.ports.length === 1 ? event.ports[0] : null;
}
function expectPreviewDocument(iframe, secret) {
  const state = studioLoads.get(iframe);
  if (state) state.secret = secret;
}
function sealedByAttribute(iframe) {
  const flags = iframe.getAttribute("sandbox");
  return flags !== null && !flags.split(/\s+/).includes("allow-same-origin");
}
function fromExpectedPage(iframe, { secret }, data) {
  if (secret === void 0) return !sealedByAttribute(iframe);
  return secret !== null && data.doc === secret;
}
function watchStudioNavigations(iframe) {
  if (studioLoads.has(iframe)) return () => {
  };
  const state = {
    writes: 0,
    wrote: false,
    offered: null,
    awaiting: null,
    takeWrites: () => {
    },
    secret: void 0,
    port: null,
    settle: null,
    unclaimed: null
  };
  state.port = new Promise((resolve) => state.settle = resolve);
  studioLoads.set(iframe, state);
  const hand = (port) => {
    if (state.awaiting) clearTimeout(state.awaiting);
    state.awaiting = null;
    state.unclaimed?.close();
    state.unclaimed = state.settle ? null : port;
    if (state.settle) state.settle(port);
    else state.port = Promise.resolve(port);
    state.settle = null;
  };
  const onWrite = () => {
    state.writes += 1;
    state.wrote = true;
    state.offered?.close();
    state.offered = null;
  };
  const writes = new MutationObserver(onWrite);
  writes.observe(iframe, { attributeFilter: ["src", "srcdoc"] });
  state.takeWrites = () => void (writes.takeRecords().length && onWrite());
  const onOffer = (event) => {
    if (event.source !== iframe.contentWindow) return;
    const port = portOffer(event);
    if (!port || !fromExpectedPage(iframe, state, event.data)) return;
    if (state.awaiting) hand(port);
    else if (state.wrote && state.writes === 1 && !state.offered) state.offered = port;
  };
  window.addEventListener("message", onOffer);
  const onLoad = () => {
    const frameEmptyFirstDocument = state.writes === 0;
    if (frameEmptyFirstDocument) return;
    const writesLoad = state.wrote && state.writes === 1;
    const port = writesLoad ? state.offered : null;
    state.wrote = false;
    state.offered = null;
    if (writesLoad && !port && !previewFrameOpaque(iframe)) {
      state.awaiting = setTimeout(() => hand(null), AGENT_PROBE_MS);
      askReleasedRuntime(iframe);
      return;
    }
    hand(port);
  };
  iframe.addEventListener("load", onLoad, beforeOtherLoadHandlers);
  return () => {
    writes.disconnect();
    window.removeEventListener("message", onOffer);
    iframe.removeEventListener("load", onLoad, beforeOtherLoadHandlers);
    if (state.awaiting) clearTimeout(state.awaiting);
    state.offered?.close();
    state.unclaimed?.close();
    state.settle?.(null);
    studioLoads.delete(iframe);
  };
}
function askReleasedRuntime(iframe) {
  try {
    iframe.contentWindow?.postMessage(
      { source: "hf-parent", type: EDITING_CONNECT, v: EDITING_PROTOCOL_VERSION },
      "*"
    );
  } catch {
  }
}

// src/player/lib/previewChannel.ts
import {
  createEditingPortClient,
  EDITING_REQUEST_TIMEOUT_MS,
  EditingPortError,
  MAX_FONT_FACES,
  MAX_QUERY_MATCHES
} from "@hyperframes/core/runtime/editing-port";
import { isMessageList as isMessageList3 } from "@hyperframes/core/runtime/protocol";

// src/player/lib/manifestClips.ts
import { isMessageList as isMessageList2 } from "@hyperframes/core/runtime/protocol";
import { TRANSITION_LABEL_PREFIX } from "@hyperframes/core/studio-preview-mark";
var MAX_FRAME_CLIPS = 1e5;
var MAX_TRANSITION_LABEL = 200;
var MAX_CLIP_ID = 512;
var MAX_CLIP_LABEL = 200;
var ID_FIELDS = [
  "id",
  "kind",
  "tagName",
  "compositionId",
  "parentCompositionId",
  "compositionSrc",
  "stackingContextId"
];
var boundedId = (value) => value == null || typeof value === "string" && value.length <= MAX_CLIP_ID;
var stringsOnly = (fields) => ID_FIELDS.every((name) => boundedId(fields[name])) && (fields.label == null || typeof fields.label === "string") && (fields.assetUrl == null || typeof fields.assetUrl === "string") && (fields.compositionAncestors == null || isMessageList2(fields.compositionAncestors) && fields.compositionAncestors.every(
  (ancestor) => typeof ancestor === "string" && boundedId(ancestor)
));
var OPTIONAL_NUMBERS = ["zIndex", "playbackStart", "playbackRate", "timelineDuration"];
var clipNumber = (value) => typeof value === "number" && Number.isFinite(value) ? value : null;
var clipTrack = (value) => typeof value === "number" && Number.isSafeInteger(value) ? value : null;
function wellFormedClip(clip) {
  if (typeof clip !== "object" || clip === null) return false;
  const fields = clip;
  if (clipNumber(fields.start) === null || clipNumber(fields.duration) === null) return false;
  if (clipTrack(fields.track) === null || !stringsOnly(fields)) return false;
  return OPTIONAL_NUMBERS.every(
    (name) => fields[name] == null || clipNumber(fields[name]) !== null
  );
}
var transitionLabelOf = (value) => typeof value === "string" && value.length <= MAX_TRANSITION_LABEL && value.startsWith(TRANSITION_LABEL_PREFIX) ? value : void 0;
function wellFormedClips(clips) {
  if (!isMessageList2(clips, MAX_FRAME_CLIPS)) return null;
  return clips.filter(wellFormedClip).map(({ transitionLabel, ...clip }) => {
    const label = transitionLabelOf(transitionLabel);
    const bounded = typeof clip.label === "string" && clip.label.length > MAX_CLIP_LABEL ? { ...clip, label: clip.label.slice(0, MAX_CLIP_LABEL) } : clip;
    return label ? { ...bounded, transitionLabel: label } : bounded;
  });
}

// src/utils/cssLoads.ts
var SPELLS = /\\|\/\*/;
var callTo = (names) => new RegExp(`(?<![\\w-])(?:-webkit-|-moz-)?(?:${names})\\(`, "i");
var LOADS = callTo("src|image|image-set|cross-fade|element|paint");
var DEFERS = callTo("var|env|attr");
var URL_FUNCTION = callTo("url");
function cssValueCanLoad(value, keep = {}) {
  if (SPELLS.test(value) || LOADS.test(value)) return true;
  if (!keep.varInsideOneClosedGradient && DEFERS.test(value)) return true;
  return !keep.urlShownOnlyAsText && URL_FUNCTION.test(value);
}
function parensCloseInOrder(value) {
  let depth = 0;
  for (const char of value) {
    if (char === "(") depth += 1;
    else if (char === ")" && --depth < 0) return false;
  }
  return depth === 0;
}
function cssString(value) {
  return JSON.stringify(value).replace(/</g, "\\3c ");
}

// src/player/lib/previewChannel.ts
var clients = /* @__PURE__ */ new WeakMap();
var loopStarts = /* @__PURE__ */ new WeakMap();
var testPorts = /* @__PURE__ */ new WeakMap();
var readAskedAt = null;
var missListeners = /* @__PURE__ */ new Set();
function onPreviewRequestMiss(listener) {
  missListeners.add(listener);
  return () => void missListeners.delete(listener);
}
function missOutcome(err) {
  if (!(err instanceof EditingPortError)) return "rejected";
  if (err.code === "timeout") return "timeout";
  if (err.code === "disposed") return "frame-gone";
  return "rejected";
}
function reportMiss(kind, outcome, at) {
  const miss = { kind, outcome, elapsedMs: performance.now() - at };
  for (const listener of [...missListeners]) {
    try {
      listener(miss);
    } catch (error) {
      console.error("[Studio] preview request miss listener threw", error);
    }
  }
}
function previewEditingClient(iframe) {
  const open = clients.get(iframe);
  if (open) return open.client;
  const loads = studioLoads.get(iframe);
  loads?.takeWrites();
  const emptyFirstDocument = loads?.writes === 0;
  const opened = emptyFirstDocument ? void 0 : testPorts.get(iframe)?.();
  const beforeLoad = !opened && !emptyFirstDocument && !!loads?.settle;
  const port = opened ? Promise.resolve(opened) : !emptyFirstDocument && loads?.port || Promise.resolve(null);
  if (loads && !emptyFirstDocument) {
    loads.port = Promise.resolve(null);
    loads.unclaimed = null;
  }
  const client = createEditingPortClient({ port });
  const onTextEditSelection = client.onTextEditSelection;
  client.onTextEditSelection = (listener) => onTextEditSelection((event) => listener(frameColoursOnly(event)));
  const request = client.request;
  client.request = (kind, params, options) => {
    const startedAt = missListeners.size ? readAskedAt ?? performance.now() : null;
    const sent = request(kind, params, options);
    if (startedAt !== null) void sent.catch((err) => reportMiss(kind, missOutcome(err), startedAt));
    return sent;
  };
  if (emptyFirstDocument) return client;
  const retire = () => {
    iframe.removeEventListener("load", retire, beforeOtherLoadHandlers);
    client.dispose();
    if (clients.get(iframe)?.client === client) clients.delete(iframe);
  };
  clients.set(iframe, { client, retire });
  const retireOnNextLoad = () => {
    if (clients.get(iframe)?.client === client)
      iframe.addEventListener("load", retire, { ...beforeOtherLoadHandlers, once: true });
  };
  if (beforeLoad) void port.then(retireOnNextLoad);
  else retireOnNextLoad();
  return client;
}
var accepting = /* @__PURE__ */ new WeakMap();
function frameAccepts(iframe) {
  const client = previewEditingClient(iframe);
  const open = accepting.get(client);
  if (open) return open;
  const entry = {
    asked: previewRequest(iframe, "hello", {}).then((reply) => {
      const listed = reply?.accepts;
      const accepts = new Set(
        Array.isArray(listed) ? listed.filter((a) => typeof a === "string") : []
      );
      if (reply) entry.known = accepts;
      else accepting.delete(client);
      return accepts;
    })
  };
  accepting.set(client, entry);
  return entry;
}
function frameColoursOnly(event) {
  const { selection, caret } = event;
  return {
    ...event,
    caret: caret && colourOnly(caret.color) ? caret : null,
    selection: selection && selectionColoursOnly(selection)
  };
}
var URL_SHOWN_ONLY_AS_TEXT = "background-image";
function frameStyleValue(name, value) {
  if (typeof value !== "string" || !value || name.startsWith("--")) return null;
  if (cssValueCanLoad(value, { urlShownOnlyAsText: name === URL_SHOWN_ONLY_AS_TEXT })) return null;
  const probe = document.createElement("i").style;
  probe.setProperty(name, value);
  return probe.getPropertyValue(name) ? value : null;
}
var colourOnly = (value) => frameStyleValue("color", value);
function selectionColoursOnly(selection) {
  const { color, ...styles } = selection.styles;
  const agreed = colourOnly(color);
  return {
    ...selection,
    styles: agreed ? { ...styles, color: agreed } : styles,
    colours: selection.colours.filter((value) => colourOnly(value) !== null),
    painted: colourOnly(selection.painted)
  };
}
function samePreviewLoad(iframe) {
  const client = previewEditingClient(iframe);
  return () => clients.get(iframe)?.client === client;
}
var sharedShownFrameCells = /* @__PURE__ */ new WeakMap();
function notePreviewPromoted(retired, live) {
  const cell = sharedShownFrameCells.get(retired) ?? { frame: live };
  cell.frame = live;
  sharedShownFrameCells.set(retired, cell);
  sharedShownFrameCells.set(live, cell);
}
function shownPreviewFrame(iframe) {
  return sharedShownFrameCells.get(iframe)?.frame ?? iframe;
}
function retirePreviewEditingClient(iframe) {
  clients.get(iframe)?.retire();
}
function setFrameLoopStart(iframe, seconds) {
  if (!previewFrameOpaque(iframe)) {
    try {
      iframe.contentWindow?.__hf?.setLoopStart?.(seconds);
    } catch {
    }
    return;
  }
  const client = previewEditingClient(iframe);
  if (loopStarts.has(client) && loopStarts.get(client) === seconds) return;
  loopStarts.set(client, seconds);
  client.request("set-loop-start", { seconds }).catch(() => {
    if (loopStarts.get(client) === seconds) loopStarts.delete(client);
  });
}
var agents = /* @__PURE__ */ new WeakMap();
var pendingProbes = /* @__PURE__ */ new WeakMap();
var turnsWaiting = /* @__PURE__ */ new WeakMap();
function agentConnectedInCallOrder(client) {
  const pending = pendingProbes.get(client);
  if (pending) return pending;
  const known = agents.get(client);
  if (known !== void 0) return known;
  const probe = probeAgent(client).finally(() => pendingProbes.delete(client));
  pendingProbes.set(client, probe);
  return probe;
}
async function probeAgent(client) {
  const connected = await client.ready.then(
    () => true,
    () => false
  );
  agents.set(client, connected);
  return connected;
}
var PREVIEW_REJECTED = /* @__PURE__ */ Symbol("preview-rejected");
var PREVIEW_STALE = /* @__PURE__ */ Symbol("preview-stale");
async function previewAnswer(iframe, kind, params, timeoutMs, admit, priority = "now") {
  frameRequestSent(kind);
  const askedAt = performance.now();
  const startedAt = missListeners.size ? askedAt : null;
  const client = previewEditingClient(iframe);
  const connected = agentConnectedInCallOrder(client);
  const earlier = turnsWaiting.get(client);
  if (typeof connected === "boolean" && !earlier)
    return connected ? sendInTurn(client, kind, params, timeoutMs, admit, priority, askedAt) : noRuntime(kind, startedAt);
  const turn = (earlier ?? Promise.resolve()).then(() => connected);
  turnsWaiting.set(client, turn);
  const budget = timeoutMs ?? EDITING_REQUEST_TIMEOUT_MS;
  let timer;
  const outOfTime = new Promise((resolve) => timer = setTimeout(resolve, budget, "late"));
  const ready = await Promise.race([turn, outOfTime]);
  clearTimeout(timer);
  if (turnsWaiting.get(client) === turn) turnsWaiting.delete(client);
  if (ready === "late") {
    if (startedAt !== null) reportMiss(kind, "timeout", startedAt);
    return null;
  }
  const left = budget - (performance.now() - askedAt);
  return ready ? sendInTurn(client, kind, params, left, admit, priority, askedAt) : noRuntime(kind, startedAt);
}
function noRuntime(kind, startedAt) {
  if (startedAt !== null) reportMiss(kind, "frame-gone", startedAt);
  return null;
}
var gestureHolds = /* @__PURE__ */ new Set();
var heldReads = /* @__PURE__ */ new Map();
function holdRefreshReadsWhile(held) {
  gestureHolds.add(held);
}
function gestureHeld() {
  for (const held of gestureHolds) {
    if (held()) return true;
    gestureHolds.delete(held);
  }
  return false;
}
function releaseEndedGestureHolds() {
  if (gestureHeld()) return;
  for (const client of [...heldReads.keys()]) releaseHeldReads(client);
}
function releaseHeldReads(client) {
  const queue2 = heldReads.get(client);
  heldReads.delete(client);
  queue2?.forEach((send) => send());
}
function sendInTurn(client, kind, params, timeoutMs, admit, priority, askedAt) {
  if (priority === "now" || !gestureHeld()) {
    const sent = sendForAnswer(client, kind, params, timeoutMs, admit, askedAt);
    if (kind === "draft") releaseHeldReads(client);
    return sent;
  }
  let queue2 = heldReads.get(client);
  if (!queue2) {
    const waiting = [];
    heldReads.set(client, queue2 = waiting);
    requestAnimationFrame(() => heldReads.get(client) === waiting && releaseHeldReads(client));
  }
  const held = queue2;
  return new Promise(
    (resolve) => held.push(() => resolve(sendForAnswer(client, kind, params, timeoutMs, admit, askedAt)))
  );
}
function sendForAnswer(client, kind, params, timeoutMs, admit, askedAt) {
  if (admit && !admit()) return PREVIEW_STALE;
  readAskedAt = askedAt;
  const sent = client.request(kind, params, { timeoutMs });
  readAskedAt = null;
  return sent.catch((err) => {
    const noReply = err instanceof EditingPortError && (err.code === "timeout" || err.code === "disposed");
    return noReply ? null : PREVIEW_REJECTED;
  });
}
async function previewRequest(iframe, kind, params, timeoutMs, priority = "now") {
  const answer = await previewAnswer(iframe, kind, params, timeoutMs, void 0, priority);
  return answer === PREVIEW_REJECTED || answer === PREVIEW_STALE ? null : answer;
}
async function previewSeekPainted(iframe, timeoutMs) {
  await previewRequest(iframe, "wait-for-seek", {}, timeoutMs);
}
async function previewClipManifest(iframe) {
  const snapshot = await previewRequest(iframe, "runtime-snapshot", {});
  const manifest = snapshot?.clipManifest;
  if (typeof manifest !== "object" || manifest === null) return null;
  const { clips, durationInFrames, scenes } = manifest;
  const wellFormed = wellFormedClips(clips);
  if (!wellFormed || typeof durationInFrames !== "number") return null;
  if (!Number.isFinite(durationInFrames)) return null;
  const listedScenes = isMessageList3(scenes) ? scenes : [];
  return { ...manifest, clips: wellFormed, scenes: listedScenes };
}
async function previewClipParents(iframe) {
  const snapshot = await previewRequest(iframe, "runtime-snapshot", {});
  const pairs = snapshot?.clipParents;
  const parents = /* @__PURE__ */ new Map();
  if (!isMessageList3(pairs, MAX_FRAME_CLIPS)) return parents;
  for (const pair of pairs) {
    if (Array.isArray(pair) && typeof pair[0] === "string" && typeof pair[1] === "string")
      parents.set(pair[0], pair[1]);
  }
  return parents;
}
async function previewConsoleErrors(iframe, from, priority = "now") {
  const reply = await previewRequest(iframe, "console-errors", { from }, void 0, priority);
  const errors = reply?.errors;
  if (!isMessageList3(errors, MAX_QUERY_MATCHES) || typeof reply?.truncated !== "boolean")
    return null;
  if (!errors.every((error) => typeof error === "string")) return null;
  return { errors, truncated: reply.truncated };
}
async function previewComputedStyles(iframe, target, properties) {
  const element = typeof target === "string" ? { selector: target } : { handle: target.handle };
  const reply = await previewRequest(iframe, "computed-styles", { ...element, properties });
  return readStyles(reply?.styles, properties);
}
async function previewAuthoredStyles(iframe, handle, properties) {
  const reply = await previewRequest(iframe, "authored-styles", { handle, properties });
  return readStyles(reply?.styles, properties);
}
function readStyles(styles, properties) {
  if (typeof styles !== "object" || styles === null) return null;
  const read = {};
  for (const name of properties) {
    const value = frameStyleValue(name, Object.getOwnPropertyDescriptor(styles, name)?.value);
    if (value) read[name] = value;
  }
  return read;
}
async function previewComputedStylesOfEvery(iframe, selector, properties) {
  const reply = await previewRequest(iframe, "computed-styles", {
    selector,
    every: true,
    properties
  });
  const matches = reply?.matches;
  if (!isMessageList3(matches, MAX_QUERY_MATCHES) || typeof reply?.truncated !== "boolean")
    return null;
  return {
    matches: matches.map((entry) => readStyles(entry, properties)),
    truncated: reply.truncated
  };
}
async function previewFontFaces(iframe) {
  const reply = await previewRequest(iframe, "font-faces", {});
  const { families, ownFaces } = reply ?? {};
  const isText = (value) => typeof value === "string";
  const isFace = (face) => typeof face === "object" && face !== null && isText(face.family) && isText(face.src);
  if (!isMessageList3(families, MAX_FONT_FACES) || !families.every(isText)) return null;
  if (!isMessageList3(ownFaces, MAX_FONT_FACES) || !ownFaces.every(isFace)) return null;
  return { families, ownFaces: ownFaces.map(({ family, src }) => ({ family, src })) };
}
async function previewAssetsUnloaded(iframe) {
  const reply = await previewRequest(iframe, "assets-unloaded", {});
  return typeof reply?.unloaded === "boolean" ? reply.unloaded : null;
}
async function documentMarkup(iframe) {
  const reply = await previewRequest(iframe, "document-markup", {});
  if (typeof reply?.html !== "string" || typeof reply.baseURI !== "string") return null;
  return { html: reply.html, baseURI: reply.baseURI };
}
async function previewDocumentMarkup(iframe) {
  return (await documentMarkup(iframe))?.html ?? null;
}
async function previewDocumentCopy(iframe) {
  const markup = await documentMarkup(iframe);
  if (!markup) return null;
  const doc = new DOMParser().parseFromString(markup.html, "text/html");
  const base = doc.createElement("base");
  base.setAttribute("href", markup.baseURI);
  doc.head.prepend(base);
  return doc;
}

// src/utils/studioFileVersion.ts
var WRITE_TOKEN_TTL_MS = 5 * 6e4;
var studioWriteTokens = /* @__PURE__ */ new Map();
var fileRevision = 0;
function studioFileRevision() {
  return fileRevision;
}
function pruneStudioWriteTokens(now) {
  for (const [token, createdAt] of studioWriteTokens) {
    if (now - createdAt >= WRITE_TOKEN_TTL_MS) studioWriteTokens.delete(token);
  }
}
function markStudioWriteToken(token, now = Date.now()) {
  pruneStudioWriteTokens(now);
  studioWriteTokens.set(token, now);
  fileRevision += 1;
}
function consumeStudioWriteToken(token, now = Date.now()) {
  pruneStudioWriteTokens(now);
  if (!token || !studioWriteTokens.has(token)) return false;
  studioWriteTokens.delete(token);
  return true;
}
async function studioFileContentVersion(content) {
  const bytes = new TextEncoder().encode(content);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
  return `"sha256:${hex}"`;
}
async function studioExpectedFileVersion(versions, path, expectedContent) {
  if (expectedContent !== void 0) return studioFileContentVersion(expectedContent);
  return versions.get(path);
}
function createStudioWriteToken() {
  const webCrypto = globalThis.crypto;
  if (typeof webCrypto?.randomUUID === "function") return webCrypto.randomUUID();
  if (typeof webCrypto?.getRandomValues !== "function") {
    throw new Error("Web Crypto getRandomValues is required for Studio write identity");
  }
  const bytes = webCrypto.getRandomValues(new Uint8Array(16));
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
function studioWriteHeaders() {
  const token = createStudioWriteToken();
  markStudioWriteToken(token);
  return { "X-Hyperframes-Write-Token": token };
}

// src/utils/studioDebug.ts
function makeStudioDebugLogger(name) {
  let enabled = null;
  return (stage, data = {}) => {
    if (enabled === null) {
      try {
        enabled = localStorage.getItem(`hf-${name}-debug`) === "1";
      } catch {
        enabled = false;
      }
    }
    if (!enabled) return;
    const details = typeof data === "function" ? data() : data;
    if (!details) return;
    console.log(
      `[hf-${name}] ${JSON.stringify({ stage, t: Math.round(performance.now()), ...details })}`
    );
  };
}

// src/utils/reloadDebug.ts
var logReload = makeStudioDebugLogger("reload");

// src/player/lib/timelineViewportBudgets.ts
var MEBIBYTE = 1024 * 1024;
var DAY_MS = 24 * 60 * 60 * 1e3;
var MAX_VISIBLE_THUMBNAIL_FRAMES = Math.ceil(3840 / (66 * (16 / 9)));
var TIMELINE_VIEWPORT_BUDGETS = Object.freeze({
  directScrollSafetyPx: 8e6,
  rowOverscanPerSide: 2,
  timeOverscanViewportRatio: 0.25,
  maxMountedRows: 64,
  maxMountedClipRoots: 512,
  maxMountedClipRootsPerRow: 128,
  maxMountedTimelineDescendants: 5e3,
  posterMaxPhysicalWidth: 240,
  posterMaxPhysicalHeight: 135,
  posterDprCap: 1.5,
  richPreviewFrameCount: MAX_VISIBLE_THUMBNAIL_FRAMES,
  concurrentVideoDecodes: 2,
  concurrentMetadataJobs: 4,
  concurrentCompositionFetches: 2,
  concurrentServerPages: 1,
  thumbnailLoadTimeoutMs: 3e4,
  thumbnailCacheBytes: 64 * MEBIBYTE,
  sharedFrameCacheBytes: 32 * MEBIBYTE,
  thumbnailSourceIdleMs: 1e4,
  thumbnailCacheEntries: 256,
  thumbnailCacheEntriesPerProject: 96,
  metadataRegistryEntries: 512,
  metadataFailureTtlMs: 3e4,
  waveformCacheBytes: 16 * MEBIBYTE,
  waveformCacheEntries: 256,
  compositionDiskCacheBytes: 512 * MEBIBYTE,
  compositionDiskCacheMaxAgeMs: 14 * DAY_MS,
  interactionP95Ms: 50,
  frameIntervalP95Ms: 33.3,
  constrainedInteractionP95Ms: 75,
  constrainedFrameIntervalP95Ms: 75,
  ciVirtualizedInteractionP95Ms: 58.3,
  ciVirtualizedFrameIntervalP95Ms: 25,
  longTaskLimitMs: 50,
  constrainedLongTaskLimitMs: 300,
  memoryReturnToleranceRatio: 0.15,
  posterColdP95Ms: 750,
  posterCachedP95Ms: 250,
  constrainedPosterColdP95Ms: 1200,
  constrainedPosterCachedP95Ms: 400,
  posterCoverageRatio: 0.9,
  posterCoverageSettleMs: 1500,
  constrainedPosterCoverageSettleMs: 2500,
  richPreviewP95Ms: 750,
  constrainedRichPreviewP95Ms: 1200,
  supportedFixtureFallbackRatio: 0.02,
  scrollSamplesPerRun: 63,
  warmupRuns: 3,
  measuredRuns: 5,
  requiredPassingRuns: 4
});

// src/player/lib/thumbnailScheduler.ts
var decodedImageBytes = (width, height) => width * height * 4;
var PRIORITY_SCORE = {
  overscan: 0,
  visible: 1,
  interaction: 2
};
var EMPTY_SNAPSHOT = Object.freeze({ status: "idle" });
function concurrencyBucket(kind) {
  if (kind === "video") return "video";
  if (kind === "composition") return "composition";
  return "general";
}
function errorFrom(reason) {
  return reason instanceof Error ? reason : new Error(String(reason));
}
function createThumbnailKey(parts) {
  return Object.entries(parts).filter((entry) => entry[1] !== void 0).sort(([left], [right]) => left.localeCompare(right)).map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`).join("&");
}
function createThumbnailRequestIdentity(request) {
  return createThumbnailKey({
    project: request.projectId,
    session: request.sessionEpoch,
    request: request.key,
    kind: request.kind,
    rich: request.rich ? 1 : 0
  });
}
var ThumbnailScheduler = class {
  entries = /* @__PURE__ */ new Map();
  budgets;
  nextLeaseId = 1;
  nextSequence = 1;
  scrolling = false;
  previewReloading = false;
  playbackActive = false;
  pageHidden = false;
  cacheBytes = 0;
  waveformCacheBytes = 0;
  activeByBucket = { video: 0, composition: 0, general: 0 };
  activeByKind = {
    video: 0,
    image: 0,
    composition: 0,
    waveform: 0
  };
  now;
  constructor(budgets = TIMELINE_VIEWPORT_BUDGETS, now = Date.now) {
    this.budgets = budgets;
    this.now = now;
  }
  acquire(request, listener) {
    const scopedKey = createThumbnailRequestIdentity(request);
    let entry = this.entries.get(scopedKey);
    if (entry?.state === "error" && entry.failedAt !== void 0 && this.now() - entry.failedAt >= this.budgets.metadataFailureTtlMs) {
      this.deleteEntry(scopedKey, entry);
      entry = this.entries.get(scopedKey);
    }
    if (!entry) {
      entry = {
        request,
        scopedKey,
        state: "queued",
        leases: /* @__PURE__ */ new Map(),
        listeners: /* @__PURE__ */ new Map(),
        controller: null,
        weight: 0,
        disposed: false,
        cached: false,
        lastAccess: this.nextSequence++,
        snapshot: Object.freeze({ status: "queued" }),
        preempted: false
      };
      this.entries.set(scopedKey, entry);
    }
    const leaseId = this.nextLeaseId++;
    entry.leases.set(leaseId, request.priority);
    entry.listeners.set(leaseId, listener);
    entry.lastAccess = this.nextSequence++;
    this.pump();
    let released = false;
    return {
      updatePriority: (priority) => {
        const current = this.entries.get(scopedKey);
        if (!current || !current.leases.has(leaseId)) return;
        current.leases.set(leaseId, priority);
        current.lastAccess = this.nextSequence++;
        this.pump();
      },
      release: () => {
        if (released) return;
        released = true;
        const current = this.entries.get(scopedKey);
        if (!current) return;
        current.leases.delete(leaseId);
        current.listeners.delete(leaseId);
        if (current.leases.size === 0) {
          if (current.state === "queued") {
            this.deleteEntry(scopedKey, current);
          } else if (current.state === "loading") {
            current.controller?.abort();
            this.deleteEntry(scopedKey, current);
          } else if (current.state === "ready" && !current.cached) {
            this.deleteEntry(scopedKey, current);
          }
        }
        this.evict();
      }
    };
  }
  getSnapshot(request) {
    const entry = this.entries.get(createThumbnailRequestIdentity(request));
    if (!entry) return EMPTY_SNAPSHOT;
    return entry.snapshot;
  }
  setScrolling(scrolling) {
    if (this.scrolling === scrolling) return;
    this.scrolling = scrolling;
    if (!scrolling) this.pump();
  }
  /** Holds composition renders while the preview loads: same server, and the preview is what the person awaits. */
  setPreviewReloading(reloading2) {
    if (this.previewReloading === reloading2) return;
    this.previewReloading = reloading2;
    if (!reloading2) {
      this.pump();
      return;
    }
    for (const entry of this.entries.values()) {
      if (entry.state !== "loading" || entry.request.kind !== "composition") continue;
      this.preempt(entry);
    }
  }
  setPlaybackActive(active) {
    if (this.playbackActive === active) return;
    this.playbackActive = active;
    if (!active) this.pump();
  }
  setPageHidden(hidden) {
    if (this.pageHidden === hidden) return;
    this.pageHidden = hidden;
    if (!hidden) {
      this.pump();
      return;
    }
    for (const entry of this.entries.values()) {
      if (entry.state === "loading") this.preempt(entry);
    }
  }
  preempt(entry) {
    entry.preempted = true;
    entry.controller?.abort();
  }
  /** Evict project cache entries that are no longer owned by mounted consumers. */
  invalidateProject(projectId) {
    for (const [key, entry] of this.entries) {
      if (entry.request.projectId !== projectId) continue;
      if (entry.leases.size > 0) continue;
      entry.controller?.abort();
      this.deleteEntry(key, entry);
    }
  }
  getDiagnostics() {
    let queued2 = 0;
    let active = 0;
    let leases = 0;
    let cacheEntries = 0;
    let waveformCacheEntries = 0;
    for (const entry of this.entries.values()) {
      if (entry.state === "queued") queued2++;
      if (entry.state === "loading") active++;
      if (entry.cached) {
        if (entry.request.kind === "waveform") waveformCacheEntries++;
        else cacheEntries++;
      }
      leases += entry.leases.size;
    }
    return {
      queued: queued2,
      active,
      leases,
      cacheEntries,
      cacheBytes: this.cacheBytes,
      waveformCacheEntries,
      waveformCacheBytes: this.waveformCacheBytes,
      activeByKind: { ...this.activeByKind }
    };
  }
  pump() {
    if (this.pageHidden) return;
    const queued2 = Array.from(this.entries.values()).filter((entry) => entry.state === "queued" && entry.leases.size > 0).sort((left, right) => {
      const priorityDelta = this.entryPriority(right) - this.entryPriority(left);
      return priorityDelta || left.lastAccess - right.lastAccess;
    });
    for (const entry of queued2) {
      if (this.isHeld(entry)) continue;
      const bucket = concurrencyBucket(entry.request.kind);
      if (this.activeByBucket[bucket] >= this.bucketLimit(bucket)) continue;
      if (entry.request.discardWhenReleased && this.activeByBucket[bucket] > 0) continue;
      this.start(entry, bucket);
    }
  }
  isHeld(entry) {
    const { kind, rich } = entry.request;
    if (this.scrolling && rich) return true;
    if (this.previewReloading && kind === "composition") return true;
    return this.playbackActive && kind === "video" && this.entryPriority(entry) < PRIORITY_SCORE.interaction;
  }
  start(entry, bucket) {
    entry.state = "loading";
    entry.snapshot = Object.freeze({ status: "loading" });
    const controller = new AbortController();
    entry.controller = controller;
    this.activeByBucket[bucket]++;
    this.activeByKind[entry.request.kind]++;
    let slotFree = false;
    const freeSlot = () => {
      if (slotFree) return;
      slotFree = true;
      this.activeByBucket[bucket]--;
      this.activeByKind[entry.request.kind]--;
      queueMicrotask(() => this.pump());
    };
    controller.signal.addEventListener("abort", freeSlot, { once: true });
    this.notify(entry);
    const pending = this.loadWithTimeout(entry, controller);
    void pending.then((result) => this.acceptResult(entry, controller, result)).catch((reason) => {
      if (this.entries.get(entry.scopedKey) !== entry) return;
      if (controller.signal.aborted && entry.leases.size === 0) {
        this.deleteEntry(entry.scopedKey, entry);
        return;
      }
      if (this.requeuePreempted(entry)) return;
      entry.state = "error";
      entry.error = errorFrom(reason);
      entry.failedAt = this.now();
      entry.snapshot = Object.freeze({ status: "error", error: entry.error });
      this.notify(entry);
      this.evictFailures();
    }).finally(() => {
      if (entry.controller === controller) entry.controller = null;
      freeSlot();
      this.pump();
    });
  }
  acceptResult(entry, controller, result) {
    if (controller.signal.aborted || this.entries.get(entry.scopedKey) !== entry) {
      this.safeDispose(result.dispose);
      this.requeuePreempted(entry);
      return;
    }
    this.validateResult(result);
    entry.state = "ready";
    entry.value = result.value;
    entry.weight = result.weight;
    entry.dispose = result.dispose;
    this.cacheResult(entry);
    entry.snapshot = Object.freeze({ status: "ready", value: result.value });
    this.notify(entry);
    this.evict();
    if (!entry.cached && entry.leases.size === 0) this.deleteEntry(entry.scopedKey, entry);
  }
  requeuePreempted(entry) {
    if (!entry.preempted || this.entries.get(entry.scopedKey) !== entry) return false;
    entry.preempted = false;
    entry.state = "queued";
    entry.snapshot = Object.freeze({ status: "queued" });
    this.notify(entry);
    return true;
  }
  validateResult(result) {
    if (Number.isFinite(result.weight) && result.weight >= 0) return;
    this.safeDispose(result.dispose);
    throw new RangeError("Thumbnail result weight must be finite and non-negative");
  }
  cacheResult(entry) {
    const isWaveform = entry.request.kind === "waveform";
    const byteBudget = isWaveform ? this.budgets.waveformCacheBytes : this.budgets.thumbnailCacheBytes;
    entry.cached = !entry.request.discardWhenReleased && entry.weight <= byteBudget;
    if (!entry.cached) return;
    if (isWaveform) this.waveformCacheBytes += entry.weight;
    else this.cacheBytes += entry.weight;
  }
  entryPriority(entry) {
    let score = -1;
    for (const priority of entry.leases.values()) {
      score = Math.max(score, PRIORITY_SCORE[priority]);
    }
    return score;
  }
  bucketLimit(bucket) {
    if (bucket === "video") return this.budgets.concurrentVideoDecodes;
    if (bucket === "composition") return this.budgets.concurrentCompositionFetches;
    return this.budgets.concurrentMetadataJobs;
  }
  evict() {
    this.evictPartition(false);
    this.evictPartition(true);
  }
  evictPartition(waveform) {
    const cached2 = Array.from(this.entries.values()).filter(
      (entry) => entry.cached && entry.request.kind === "waveform" === waveform
    );
    const perProject = /* @__PURE__ */ new Map();
    for (const entry of cached2) {
      perProject.set(entry.request.projectId, (perProject.get(entry.request.projectId) ?? 0) + 1);
    }
    cached2.sort((left, right) => left.lastAccess - right.lastAccess);
    let cacheEntries = cached2.length;
    for (const entry of cached2) {
      const projectEntries = perProject.get(entry.request.projectId) ?? 0;
      if (!this.isCacheOverBudget(waveform, cacheEntries, projectEntries)) continue;
      this.uncache(entry);
      cacheEntries--;
      perProject.set(entry.request.projectId, projectEntries - 1);
      if (entry.leases.size === 0) this.deleteEntry(entry.scopedKey, entry);
    }
  }
  isCacheOverBudget(waveform, cacheEntries, projectEntries) {
    const entryBudget = waveform ? this.budgets.waveformCacheEntries : this.budgets.thumbnailCacheEntries;
    const byteBudget = waveform ? this.budgets.waveformCacheBytes : this.budgets.thumbnailCacheBytes;
    const cacheBytes = waveform ? this.waveformCacheBytes : this.cacheBytes;
    const projectOverBudget = !waveform && projectEntries > this.budgets.thumbnailCacheEntriesPerProject;
    return cacheEntries > entryBudget || cacheBytes > byteBudget || projectOverBudget;
  }
  uncache(entry) {
    entry.cached = false;
    if (entry.request.kind === "waveform") this.waveformCacheBytes -= entry.weight;
    else this.cacheBytes -= entry.weight;
  }
  notify(entry) {
    for (const listener of new Set(entry.listeners.values())) listener();
  }
  loadWithTimeout(entry, controller) {
    let load;
    try {
      load = entry.request.load(controller.signal);
    } catch (reason) {
      load = Promise.reject(reason);
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        const message = `Thumbnail load timed out after ${this.budgets.thumbnailLoadTimeoutMs}ms`;
        controller.abort(new DOMException(message, "TimeoutError"));
        reject(new Error(message));
      }, this.budgets.thumbnailLoadTimeoutMs);
      load.then(
        (result) => {
          if (settled) {
            this.safeDispose(result.dispose);
            return;
          }
          settled = true;
          clearTimeout(timeout);
          resolve(result);
        },
        (reason) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          reject(reason);
        }
      );
    });
  }
  deleteEntry(key, entry) {
    if (this.entries.get(key) !== entry) return;
    this.entries.delete(key);
    entry.snapshot = EMPTY_SNAPSHOT;
    this.notify(entry);
    if (entry.cached) {
      entry.cached = false;
      if (entry.request.kind === "waveform") this.waveformCacheBytes -= entry.weight;
      else this.cacheBytes -= entry.weight;
    }
    if (!entry.disposed) {
      entry.disposed = true;
      this.safeDispose(entry.dispose);
    }
    entry.listeners.clear();
    entry.leases.clear();
  }
  evictFailures() {
    const failed = Array.from(this.entries.values()).filter((entry) => entry.state === "error" && entry.leases.size === 0).sort((left, right) => left.lastAccess - right.lastAccess);
    const overflow = failed.length - this.budgets.thumbnailCacheEntries;
    for (const entry of failed.slice(0, Math.max(0, overflow))) {
      this.deleteEntry(entry.scopedKey, entry);
    }
  }
  safeDispose(dispose) {
    try {
      dispose?.();
    } catch {
    }
  }
};
var thumbnailScheduler = new ThumbnailScheduler();

// src/player/previewReloading.ts
var reloading = false;
var reloadRequested = false;
var scriptWrites = 0;
var changes = 0;
var previewChangesOutsideTextSaves = () => changes;
var givenUp = false;
var changing = () => reloading || reloadRequested || scriptWrites > 0;
var noteIdle = () => {
  if (!changing()) givenUp = false;
  globalThis.document?.documentElement.toggleAttribute(
    "data-preview-changing",
    isPreviewChanging()
  );
};
function giveUpOnPreviewChange() {
  givenUp = changing();
  noteIdle();
}
function setPreviewReloading(next) {
  if (next) changes += 1;
  reloading = next;
  thumbnailScheduler.setPreviewReloading(next);
  noteIdle();
}
function requestPreviewReload() {
  changes += 1;
  reloadRequested = true;
  noteIdle();
}
function previewReloadBegun() {
  reloadRequested = false;
  noteIdle();
}
async function whileScriptWrites(write) {
  changes += 1;
  scriptWrites += 1;
  noteIdle();
  try {
    return await write();
  } finally {
    scriptWrites -= 1;
    noteIdle();
  }
}
function isPreviewChanging() {
  return changing() && !givenUp;
}

// src/player/sceneSwap.ts
import { markScenesStaleIn } from "@hyperframes/core/runtime/scenes";
var SCENES_SWAPPED = "hf-scenes-swapped";
var SCENE_SWAP_MS = 5e3;
var PREVIEW_DOCUMENT_LOADED = "hf-preview-document-loaded";
function announcePreviewDocumentLoaded(iframe) {
  frameFactsChanged("load");
  iframe.dispatchEvent(new Event(PREVIEW_DOCUMENT_LOADED));
}
function onPreviewDocumentLoaded(iframe, onLoaded) {
  iframe.addEventListener(PREVIEW_DOCUMENT_LOADED, onLoaded);
  return () => iframe.removeEventListener(PREVIEW_DOCUMENT_LOADED, onLoaded);
}
var RESTORED_IN_PLACE = "hf-preview-restored-in-place";
function announcePreviewRestoredInPlace(iframe) {
  const announce = () => {
    frameFactsChanged("history");
    iframe.dispatchEvent(new Event(RESTORED_IN_PLACE));
  };
  queueMicrotask(() => afterStudioPendingEdits(announce));
}
function onPreviewRestoredInPlace(iframe, onRestored) {
  iframe.addEventListener(RESTORED_IN_PLACE, onRestored);
  return () => iframe.removeEventListener(RESTORED_IN_PLACE, onRestored);
}
function onPreviewContentReplaced(iframe, onReplaced) {
  const stopLoaded = onPreviewDocumentLoaded(iframe, onReplaced);
  iframe.addEventListener(SCENES_SWAPPED, onReplaced);
  return () => {
    stopLoaded();
    iframe.removeEventListener(SCENES_SWAPPED, onReplaced);
  };
}
var PREVIEW_PROMOTED = "hf-preview-promoted";
function announcePreviewPromoted(promotion) {
  frameFactsChanged("load");
  if (promotion.retired) notePreviewPromoted(promotion.retired, promotion.live);
  promotion.live.ownerDocument.dispatchEvent(
    new CustomEvent(PREVIEW_PROMOTED, { detail: promotion })
  );
}
function onPreviewPromoted(doc, listener) {
  const handle = (event) => listener(event.detail);
  doc.addEventListener(PREVIEW_PROMOTED, handle);
  return () => doc.removeEventListener(PREVIEW_PROMOTED, handle);
}
function markScenesStale(iframe, files) {
  if (iframe && previewFrameOpaque(iframe)) {
    void previewRequest(iframe, "mark-scenes-stale", { files: [...files] });
    return;
  }
  const doc = iframe?.contentDocument;
  if (doc) markScenesStaleIn(doc, files);
}
var supersededByNewerEdit = () => new DOMException("superseded by a newer edit", "AbortError");
var SWAP_REFETCHES_BEFORE_THE_COPY_IN_HAND_WINS = 5;
function swapFreshly(swap, url, isCurrent, cancel, reloadWholeFilm, attempt = 0) {
  const at = studioFileRevision();
  const fresh = () => studioFileRevision() === at;
  const again = () => {
    url.searchParams.set("_t", String(Date.now()));
    swapFreshly(swap, url, isCurrent, cancel, reloadWholeFilm, attempt + 1);
  };
  const retries = attempt < SWAP_REFETCHES_BEFORE_THE_COPY_IN_HAND_WINS;
  const gate = retries ? () => isCurrent() && fresh() : isCurrent;
  whileScriptWrites(() => swap(url.toString(), gate, cancel)).then(() => {
    if (isCurrent() && !fresh() && retries) again();
  }).catch((error) => {
    if (!isCurrent()) return;
    if (!fresh() && retries) return again();
    logReload("scene-swap-refused", { reason: String(error) });
    reloadWholeFilm(url.toString());
  });
}
function reachableSwap(iframe) {
  const win = iframe.contentWindow;
  const swap = win?.__hfSwapScenes;
  return typeof swap === "function" ? (html, signal) => swap.call(win, html, signal) : null;
}
var sceneSwapAnswers = /* @__PURE__ */ new WeakMap();
function notePreviewSceneSwap(iframe, sceneSwap) {
  if (typeof sceneSwap === "boolean") sceneSwapAnswers.set(iframe, sceneSwap);
}
function sealedSwap(iframe) {
  if (sceneSwapAnswers.get(iframe) === false) return null;
  return async (html) => {
    const reply = await previewRequest(
      iframe,
      "swap-scenes",
      { html, timeoutMs: SCENE_SWAP_MS },
      SCENE_SWAP_MS
    );
    const { swapped, reason } = reply ?? {};
    if (swapped === true && Object.keys(reply).length === 1) return;
    const why = typeof reason === "string" ? reason.slice(0, 500) : "no answer";
    throw new Error(`the preview did not swap its scenes: ${why}`);
  };
}
function sceneSwapFor(iframe) {
  const apply = previewFrameOpaque(iframe) ? sealedSwap(iframe) : reachableSwap(iframe);
  if (!apply) return null;
  return async (url, isCurrent, cancel) => {
    if (cancel?.aborted) throw cancel.reason;
    const deadline = new AbortController();
    const timer = setTimeout(
      () => deadline.abort(new Error("the preview took too long to swap")),
      SCENE_SWAP_MS
    );
    const onCancel = () => deadline.abort(cancel?.reason);
    cancel?.addEventListener("abort", onCancel, { once: true });
    const swapping = (async () => {
      const response = await studioApiFetch(url, { signal: deadline.signal });
      if (!response.ok) throw new Error(`preview request failed with ${response.status}`);
      const html = await response.text();
      if (!isCurrent()) throw new Error("superseded by a newer reload");
      await apply(html, deadline.signal);
    })();
    const expired = new Promise(
      (_resolve, reject) => deadline.signal.addEventListener("abort", () => reject(deadline.signal.reason))
    );
    try {
      await Promise.race([swapping, expired]);
    } finally {
      clearTimeout(timer);
      cancel?.removeEventListener("abort", onCancel);
    }
    frameFactsChanged("load");
    iframe.dispatchEvent(new Event(SCENES_SWAPPED));
  };
}

// src/hooks/useMountEffect.ts
import { useEffect } from "react";
function useMountEffect(effect) {
  useEffect(effect, []);
}

// src/player/lib/runtimeProtocol.ts
import {
  frameDisplayScale,
  inspectRuntimeProtocol,
  runtimeProtocolMetadata
} from "@hyperframes/core/runtime/protocol";
function createRuntimeControlMessage(action, payload = {}, fps = 30) {
  return {
    ...payload,
    source: "hf-parent",
    type: "control",
    action,
    ...runtimeProtocolMetadata(fps)
  };
}
function postRuntimeControlMessage(target, action, payload = {}, fps = 30) {
  target?.postMessage(createRuntimeControlMessage(action, payload, fps), "*");
}
function postFrameDisplayScale(iframe) {
  const scale = iframe && frameDisplayScale(iframe);
  if (scale) postRuntimeControlMessage(iframe.contentWindow, "set-display-scale", { scale });
}
function inspectStudioRuntimeMessage(value) {
  return inspectRuntimeProtocol(value, 30);
}
function dispatchRuntimeProtocolError(inspection) {
  if (inspection.status !== "unsupported") return;
  window.dispatchEvent(
    new CustomEvent("runtimeprotocolerror", {
      detail: {
        code: inspection.code,
        receivedVersion: inspection.receivedVersion
      }
    })
  );
}
function acceptStudioRuntimeMessage(value) {
  const inspection = inspectStudioRuntimeMessage(value);
  if (inspection.status !== "unsupported") return inspection;
  dispatchRuntimeProtocolError(inspection);
  return null;
}
function acceptedRuntimeMessageFps(value) {
  const inspection = inspectStudioRuntimeMessage(value);
  return inspection.status === "supported" ? inspection.fps : 30;
}

// src/player/lib/bridgePlayback.ts
var SEEK_CONFIRM_MS = 500;
var LOWEST_FPS = 1;
var mirrors = /* @__PURE__ */ new WeakMap();
function mirrorOf(iframe) {
  const frame = iframe.contentWindow;
  if (!frame) return null;
  let mirror = mirrors.get(frame);
  if (!mirror) {
    mirror = {
      iframe,
      time: 0,
      duration: 0,
      playing: false,
      seekTo: null,
      seekUntil: 0,
      stageSize: null,
      shown: null,
      playSeq: 0,
      stopping: false,
      timelinePosted: false
    };
    mirrors.set(frame, mirror);
  }
  mirror.iframe = iframe;
  return mirror;
}
function watchPreviewFrame(iframe) {
  mirrorOf(iframe);
}
function previewStageSize(iframe) {
  const frame = iframe.contentWindow;
  return (frame && mirrors.get(frame)?.stageSize) ?? null;
}
function previewRootHasNoSize(iframe) {
  const frame = iframe.contentWindow;
  const mirror = frame ? mirrors.get(frame) : void 0;
  return !!mirror?.timelinePosted && !mirror.stageSize;
}
function whenPreviewStageSized(iframe, maxMs) {
  const until = performance.now() + maxMs;
  return new Promise((resolve) => {
    const check = () => {
      if (previewStageSize(iframe) || performance.now() >= until) resolve();
      else requestAnimationFrame(check);
    };
    check();
  });
}
function frameOrigins(iframe) {
  const sandbox = iframe.getAttribute("sandbox")?.toLowerCase().split(/\s+/);
  if (sandbox && !sandbox.includes("allow-same-origin")) return ["null"];
  const loaded = loadedOrigins(iframe);
  return previewFrameOpaque(iframe) && !loaded.includes("null") ? [...loaded, "null"] : loaded;
}
function loadedOrigins(iframe) {
  const src = iframe.getAttribute("src");
  if (iframe.hasAttribute("srcdoc") || !src) return [window.location.origin];
  try {
    const url = new URL(src, window.location.href);
    if (url.protocol === "about:") return [window.location.origin];
    return [url.protocol === "data:" ? "null" : url.origin];
  } catch {
    return [];
  }
}
var finiteAtLeastZero = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
var finitePositive = (value) => finiteAtLeastZero(value) && value > 0;
function confirmsSeek(currentTime, seekTo, fps) {
  if (fps === null) return Math.abs(currentTime - seekTo) <= 0.5 / LOWEST_FPS;
  return Math.abs(currentTime - Math.floor(seekTo * fps + 1e-9) / fps) < 0.5 / fps;
}
function runtimePost(data) {
  if (typeof data !== "object" || data === null) return null;
  const message = data;
  if (message.source !== "hf-preview") return null;
  const inspection = inspectStudioRuntimeMessage(message);
  if (inspection.status === "unsupported") return null;
  return { message, fps: inspection.status === "supported" ? inspection.fps : null };
}
function tellStopped(mirror) {
  if (!mirror.stopping) return;
  mirror.stopping = false;
  for (const listener of stoppedListeners) listener(mirror.iframe);
}
var NO_PLAY_SINCE_LOAD = 0;
function fromAnEarlierPlay(mirror, playSeq) {
  return typeof playSeq === "number" && playSeq !== NO_PLAY_SINCE_LOAD && playSeq < mirror.playSeq;
}
function mirrorState(mirror, currentTime, playing, fps, playSeq) {
  if (fromAnEarlierPlay(mirror, playSeq)) return;
  const { seekTo } = mirror;
  const waiting = seekTo !== null && performance.now() < mirror.seekUntil;
  if (waiting && !confirmsSeek(currentTime, seekTo, fps)) return;
  mirror.seekTo = null;
  mirror.time = currentTime;
  mirror.playing = playing;
  if (playing) return;
  tellStopped(mirror);
  if (mirror.shown === currentTime) return;
  mirror.shown = currentTime;
  for (const listener of shownListeners) listener(mirror.iframe);
}
var shownListeners = /* @__PURE__ */ new Set();
var stoppedListeners = /* @__PURE__ */ new Set();
function onFrameStopped(listener) {
  stoppedListeners.add(listener);
  return () => void stoppedListeners.delete(listener);
}
function onFrameShowsTime(listener) {
  shownListeners.add(listener);
  return () => void shownListeners.delete(listener);
}
function mirrorPost(mirror, message, fps) {
  if (message.type === "timeline" && finiteAtLeastZero(message.durationSeconds)) {
    mirror.duration = message.durationSeconds;
    mirror.timelinePosted = true;
  } else if (message.type === "state" && finiteAtLeastZero(message.currentTime)) {
    mirrorState(mirror, message.currentTime, message.isPlaying === true, fps, message.playSeq);
  } else if (message.type === "stage-size") {
    const measured = message.measuredSize;
    const { width, height } = measured ?? message;
    if (finitePositive(width) && finitePositive(height)) mirror.stageSize = { width, height };
  }
}
function studioPreviewMirror(event) {
  const mirror = event.source ? mirrors.get(event.source) : void 0;
  return mirror && frameOrigins(mirror.iframe).includes(event.origin) ? mirror : void 0;
}
var fromStudioPreview = (event) => studioPreviewMirror(event) !== void 0;
function mirrorRuntimePlayback(event) {
  const mirror = studioPreviewMirror(event);
  if (!mirror) return;
  const post = runtimePost(event.data);
  if (post) mirrorPost(mirror, post.message, post.fps);
}
if (typeof window !== "undefined") window.addEventListener("message", mirrorRuntimePlayback);
function bridgePlaybackAdapter(iframe) {
  const frame = iframe.contentWindow;
  const mirror = mirrorOf(iframe);
  if (!frame || !mirror) return null;
  const send = (action, payload) => postRuntimeControlMessage(frame, action, payload);
  return {
    play: () => {
      send("play", { playSeq: ++mirror.playSeq });
      Object.assign(mirror, { playing: true, stopping: false });
    },
    pause: () => {
      send("pause");
      Object.assign(mirror, { playing: false, stopping: mirror.stopping || mirror.playing });
    },
    seek: (time, options) => {
      const seekMode = options?.settled === false ? "drag" : options?.settled === true ? "commit" : void 0;
      send("seek", seekMode ? { timeSeconds: time, seekMode } : { timeSeconds: time });
      const seekUntil = performance.now() + SEEK_CONFIRM_MS;
      Object.assign(mirror, { time, seekTo: time, seekUntil, stopping: false });
    },
    getTime: () => mirror.time,
    getDuration: () => mirror.duration,
    isPlaying: () => mirror.playing
  };
}

export {
  buildProjectHash,
  parseProjectHashRoute,
  parseProjectIdFromHash,
  buildProjectApiPath,
  useMountEffect,
  roundTo3,
  roundToLayoutPx,
  roundToLayoutSize,
  roundToCenti,
  parseCssColor,
  resolvePickerColor,
  toHexColor,
  formatCssColor,
  rgbToHsv,
  hsvToRgb,
  readTimelineText,
  receivedTimelineText,
  sameTimelineText,
  getAdapterDuration,
  getDefaultStaticSeekPlaybackClock,
  releaseStaticSeekCache,
  resolveStaticSeekFallback,
  wrapTimeline,
  withSelectorIndexPass,
  getSourceScopedSelectorIndex,
  parseStoredVolume,
  elementVolume,
  useCropPresetBarStore,
  isCropBarTarget,
  committedClipPath,
  previewElementFinder,
  getTimelineElementSourceFile,
  LAYER_REVEAL_PRIOR_Z_ATTR,
  LAYER_REVEAL_PRIOR_POSITION_ATTR,
  readLayerRevealPriorZ,
  readTimelineElementZIndex,
  isTimelineIgnoredElement,
  furthestClipEndFromDocument,
  readRootDeclaredDuration,
  readTimelineDurationFromDocument,
  resolveMediaElement,
  readPlaybackStartAttributes,
  playbackStartAttributeForElement,
  isVideoAudible,
  isAudibleVideoNode,
  readBadgeFields,
  applyMediaMetadataFromElement,
  getTimelineElementDisplayLabel,
  getTimelineElementSelector,
  getTimelineElementSelectorIndex,
  buildTimelineElementKey,
  splitTimelineElementKey,
  buildTimelineElementIdentity,
  getTimelineElementIdentity,
  runtimeAudioId,
  deriveTimelineStoreKey,
  deriveTimelineStoreKeyForDomId,
  findClipElementById,
  createTimelineDomNodeResolver,
  PANEL_IDS,
  PANEL_DEFINITIONS,
  isPanelId,
  panelsInZone,
  DOCK_PANEL_COMPONENT,
  parseDockLayout,
  readStudioUiPreferences,
  writeStudioUiPreferences,
  STUDIO_PREVIEW_FPS,
  clampToDuration,
  formatTime,
  secondsToFrame,
  frameToSeconds,
  stepFrameTime,
  formatFrameTime,
  TIMELINE_RANGE_MARGIN_PX,
  clampTimelineZoomPercent,
  getTimelineZoomPercent,
  computePinnedZoomPercent,
  getTimelinePixelsPerSecond,
  getNextTimelineZoomPercent,
  getPinchTimelineZoomPercent,
  timelineZoomPercentToSlider,
  timelineSliderToZoomPercent,
  positiveClipSpan,
  zoomToSelectedClips,
  isRevealedAudioFxRequestCurrent,
  isFocusedEaseRequestCurrent,
  parsePreviewCopies,
  parsePlaybackHealth,
  parsePreviewFacts,
  effectiveThumbnailMode,
  thumbnailRevisionOf,
  createTimelineResetState,
  collectElementPatches,
  patchElements,
  liveTime,
  usePlayerStore,
  isPreviewBooted,
  whenPreviewBooted,
  isSdkFamilyEnabled,
  STUDIO_SDK_CUTOVER_ENABLED,
  STUDIO_SDK_CUTOVER_FAMILIES,
  STUDIO_SDK_RESOLVER_SHADOW_ENABLED,
  STUDIO_FLAT_INSPECTOR_ENABLED,
  STUDIO_OPAQUE_PREVIEW_ENABLED,
  manualEditingAvailability_exports,
  studioApiFetch,
  studioFileRevision,
  markStudioWriteToken,
  consumeStudioWriteToken,
  studioFileContentVersion,
  studioExpectedFileVersion,
  studioWriteHeaders,
  makeStudioDebugLogger,
  logReload,
  frameFactsChanged,
  frameFactsGeneration,
  onFrameFactsChanged,
  generateId,
  getAnonymousId,
  hasShownNotice,
  markNoticeShown,
  hasFiredSessionStart,
  markSessionStartFired,
  browserTelemetryAllowed,
  canaryEventProperties,
  resolveAgentRuntime,
  agentRuntimeProperty,
  resolveTabId,
  tabIdProperty,
  hashContent,
  markSelfWrite,
  isSelfWriteEcho,
  shapeEventProperties,
  trackStudioEvent,
  flushViaBeacon,
  StudioSaveHttpError,
  StudioSaveNetworkError,
  StudioFileConflictError,
  getStudioSaveErrorTone,
  getStudioSaveErrorMessage,
  markStudioSaveErrorAlreadyToasted,
  isStudioSaveErrorAlreadyToasted,
  getStudioSaveStatusCode,
  buildStudioSaveFailureProperties,
  studioSaveErrorCodes,
  toastFailure,
  trackStudioSaveFailure,
  trackStudioEditBlocked,
  withStatus,
  heldFileWordsOf,
  createStudioSaveHttpError,
  serverWhyOf,
  heldFileWords,
  retryStudioSave,
  setStudioPendingEditClaimClock,
  setStudioPendingEditsSettled,
  setStudioWaitingPressCancel,
  cancelNewestStudioWaitingPress,
  adoptingStudioPendingEdit,
  hasStudioPendingEdits,
  beginStudioShownRestore,
  isStudioEditSaving,
  afterStudioPendingEdits,
  trackStudioPendingEdit,
  trackedStudioEdit,
  beginStudioPendingEdit,
  paintBackNewestStudioPendingEdit,
  revertNewestStudioPendingEdit,
  settleOnDrain,
  flushStudioPendingEdits,
  addStudioPendingEditFlushListener,
  MAX_VISIBLE_THUMBNAIL_FRAMES,
  TIMELINE_VIEWPORT_BUDGETS,
  decodedImageBytes,
  createThumbnailKey,
  createThumbnailRequestIdentity,
  thumbnailScheduler,
  previewChangesOutsideTextSaves,
  giveUpOnPreviewChange,
  setPreviewReloading,
  requestPreviewReload,
  previewReloadBegun,
  whileScriptWrites,
  isPreviewChanging,
  clipNumber,
  clipTrack,
  wellFormedClips,
  cssValueCanLoad,
  parensCloseInOrder,
  cssString,
  previewFrameOpaque,
  expectPreviewDocument,
  watchStudioNavigations,
  onPreviewRequestMiss,
  previewEditingClient,
  frameAccepts,
  frameStyleValue,
  samePreviewLoad,
  shownPreviewFrame,
  retirePreviewEditingClient,
  setFrameLoopStart,
  PREVIEW_REJECTED,
  PREVIEW_STALE,
  previewAnswer,
  holdRefreshReadsWhile,
  releaseEndedGestureHolds,
  previewRequest,
  previewSeekPainted,
  previewClipManifest,
  previewClipParents,
  previewConsoleErrors,
  previewComputedStyles,
  previewAuthoredStyles,
  previewComputedStylesOfEvery,
  previewFontFaces,
  previewAssetsUnloaded,
  previewDocumentMarkup,
  previewDocumentCopy,
  announcePreviewDocumentLoaded,
  onPreviewDocumentLoaded,
  announcePreviewRestoredInPlace,
  onPreviewRestoredInPlace,
  onPreviewContentReplaced,
  announcePreviewPromoted,
  onPreviewPromoted,
  markScenesStale,
  supersededByNewerEdit,
  swapFreshly,
  notePreviewSceneSwap,
  sceneSwapFor,
  postRuntimeControlMessage,
  postFrameDisplayScale,
  inspectStudioRuntimeMessage,
  acceptStudioRuntimeMessage,
  acceptedRuntimeMessageFps,
  watchPreviewFrame,
  previewStageSize,
  previewRootHasNoSize,
  whenPreviewStageSized,
  frameOrigins,
  onFrameStopped,
  onFrameShowsTime,
  fromStudioPreview,
  bridgePlaybackAdapter
};
