import {
  HyperframesLoader
} from "./chunk-5N2THHCR.js";
import {
  announcePreviewDocumentLoaded,
  announcePreviewPromoted,
  buildProjectApiPath,
  expectPreviewDocument,
  previewAssetsUnloaded,
  previewFrameOpaque,
  retirePreviewEditingClient,
  studioApiFetch,
  useMountEffect,
  usePlayerStore,
  watchPreviewFrame,
  watchStudioNavigations
} from "./chunk-RDZTWEO2.js";

// src/player/lib/frameToken.ts
var PREVIEW_PATH = /^(\/api\/projects\/[^/?#]+)\/preview(?:\/~[\w-]{43})?(?=[/?#]|$)/;
var FRAME_TOKEN_DEADLINE_MS = 5e3;
function fetchStudioJson(path) {
  const abort = new AbortController();
  const deadline = setTimeout(() => abort.abort(), FRAME_TOKEN_DEADLINE_MS);
  const expired = new Promise(
    (done) => abort.signal.addEventListener("abort", () => done(null))
  );
  const lookup = studioApiFetch(path, { signal: abort.signal }).then((res) => res.ok ? res.json() : null).catch(() => null);
  return Promise.race([lookup, expired]).finally(() => clearTimeout(deadline));
}
async function fetchFrameToken(frameTokenPath) {
  const body = await fetchStudioJson(frameTokenPath);
  return typeof body?.token === "string" ? body.token : null;
}
async function fetchDocumentTicket(src) {
  const { pathname } = new URL(src, window.location.origin);
  const project = PREVIEW_PATH.exec(pathname)?.[1];
  const body = project ? await fetchStudioJson(`${project}/preview-ticket`) : null;
  const { ticket, secret } = body ?? {};
  return typeof ticket === "string" && typeof secret === "string" ? { ticket, secret } : null;
}
function underDocumentTicket(src, ticket) {
  if (!ticket) return src;
  const url = new URL(src, window.location.origin);
  url.searchParams.set("hf-doc", ticket.ticket);
  return url.pathname + url.search + url.hash;
}
function previewWithoutFrameToken(href) {
  if (!URL.canParse(href)) return href.replace(PREVIEW_PATH, "$1/preview");
  const url = new URL(href);
  if (url.origin !== window.location.origin) return href;
  url.pathname = url.pathname.replace(PREVIEW_PATH, "$1/preview");
  return url.href;
}
var primed = null;
function primeFrameToken(next) {
  primed = next;
}
async function underCurrentFrameToken(src) {
  const project = PREVIEW_PATH.exec(src)?.[1];
  if (!project) return src;
  const token = await fetchFrameToken(`${project}/frame-token`);
  return token ? src.replace(PREVIEW_PATH, `$1/preview/~${token}`) : src;
}
async function previewUnderFrameToken(src, onStale) {
  const project = PREVIEW_PATH.exec(src)?.[1];
  if (!project) return src;
  const given = primed && buildProjectApiPath(primed.projectId) === project ? primed.token : null;
  primed = null;
  if (given === null) return underCurrentFrameToken(src);
  const under = src.replace(PREVIEW_PATH, `$1/preview/~${given}`);
  void underCurrentFrameToken(under).then((current) => {
    if (current !== under) onStale?.(current);
  });
  return under;
}

// src/player/components/Player.tsx
import { forwardRef, useEffect, useRef, useState } from "react";
import { installAcceleratedCanvasTracker } from "@hyperframes/core/page-motion-blur";

// src/hooks/previewVariablesStore.ts
import { create } from "zustand";
var usePreviewVariablesStore = create((set) => ({
  values: null,
  setValues: (values) => set({ values: values && Object.keys(values).length > 0 ? values : null })
}));
function applyPreviewVariablesToUrl(url) {
  const values = usePreviewVariablesStore.getState().values;
  if (values) {
    url.searchParams.set("variables", JSON.stringify(values));
  } else {
    url.searchParams.delete("variables");
  }
}

// src/player/components/playerSwap.ts
function handFrameToRef(ref, iframe) {
  if (typeof ref === "function") ref(iframe);
  else if (ref) ref.current = iframe;
}
function clearFrameRef(ref, iframe) {
  if (typeof ref !== "function" && ref && ref.current === iframe) ref.current = null;
}
function enableInteractiveIframe(player) {
  const root = player.shadowRoot;
  if (!root) return;
  root.querySelector(".hfp-container")?.style.setProperty("pointer-events", "auto");
  root.querySelector(".hfp-iframe")?.style.setProperty("pointer-events", "auto");
}
function hideWhileLoading(player, hidden) {
  player.style.visibility = hidden ? "hidden" : "";
  player.style.position = hidden ? "absolute" : "";
  player.style.inset = hidden ? "0" : "";
}
function staleTokenSwap(canceled) {
  let loadInFreshPlayer = null;
  let fresher = null;
  let retries = 0;
  return {
    onStale(fresh) {
      if (canceled() || retries > 0) return;
      fresher = fresh;
      loadInFreshPlayer?.(fresh);
    },
    src: (primed2) => fresher ?? primed2,
    show(load) {
      loadInFreshPlayer = load;
    },
    retry(primed2, load, askAgain) {
      const attempt = ++retries;
      if (!askAgain) return load(fresher ?? primed2);
      void askAgain().then((current) => {
        if (canceled() || attempt !== retries) return;
        fresher = current;
        load(current);
      });
    }
  };
}

// src/player/components/previewAssetWait.ts
import { previewAssetsUnloaded as previewAssetsUnloaded2 } from "@hyperframes/core/runtime/lottie-readiness";
function hasUnloadedAssets(iframe, lastResult) {
  try {
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    if (!win || !doc) return lastResult;
    return previewAssetsUnloaded2(doc, win.__hfLottie);
  } catch {
    return lastResult;
  }
}
var POLL_MS = 100;
var MAX_POLLS = 100;
function waitForPreviewAssets(iframe, wait) {
  if (wait.refresh) {
    wait.setLoading(false);
    return;
  }
  const sealed = previewFrameOpaque(iframe);
  let state = sealed ? "checking" : hasUnloadedAssets(iframe, false);
  wait.setLoading(state);
  if (state === false) return;
  let polls = 0;
  let asking = false;
  const handle = setInterval(() => tick(), POLL_MS);
  wait.pollRef.current = handle;
  const live = () => wait.pollRef.current === handle && wait.isCurrent();
  const stop = () => {
    clearInterval(handle);
    wait.pollRef.current = null;
    wait.setLoading(false);
  };
  const ask = async () => sealed ? previewAssetsUnloaded(iframe) : hasUnloadedAssets(iframe, state === true);
  const tick = () => {
    if (!live()) return clearInterval(handle);
    polls += 1;
    if (polls > MAX_POLLS) {
      console.debug(
        "[studio] asset readiness poll hit the 10s cap, continuing with unloaded assets"
      );
      return stop();
    }
    if (asking) return;
    asking = true;
    void ask().then((unloaded) => {
      asking = false;
      if (!live() || unloaded === null) return;
      if (!unloaded) return stop();
      if (state === true) return;
      state = true;
      wait.setLoading(true);
    });
  };
  if (sealed) tick();
}

// src/player/components/Player.tsx
import { jsx, jsxs } from "react/jsx-runtime";
var playerModule = null;
function loadPlayerModule() {
  playerModule ??= import("@hyperframes/player").catch((err) => {
    playerModule = null;
    throw err;
  });
  return playerModule;
}
if (typeof window !== "undefined") void loadPlayerModule().catch(() => {
});
if (typeof window !== "undefined") installAcceleratedCanvasTracker();
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function getShaderTransitionLoading(event) {
  if (!(event instanceof CustomEvent)) return null;
  const detail = event.detail;
  if (!isRecord(detail)) return null;
  const state = detail.state;
  if (!isRecord(state)) return null;
  return state.loading === true && state.ready !== true;
}
var COMPOSITION_LOADING_OVERLAY_DELAY_MS = 400;
var PREVIEW_BOOT_DEADLINE_MS = 5e3;
var DEFAULT_PREVIEW_ERROR = "The composition preview did not become ready.";
function shouldShowCompositionLoadingOverlay(compositionLoading) {
  return compositionLoading;
}
function readPreviewErrorMessage(event) {
  if (!(event instanceof CustomEvent) || !isRecord(event.detail)) return DEFAULT_PREVIEW_ERROR;
  return typeof event.detail.message === "string" && event.detail.message.trim() ? event.detail.message : DEFAULT_PREVIEW_ERROR;
}
var studioDraws = (wait, loadingUi) => wait && loadingUi !== "host";
async function playerSrc(previewSource, opaque, onStale) {
  const url = new URL(previewSource, window.location.origin);
  applyPreviewVariablesToUrl(url);
  const src = url.pathname + url.search;
  return opaque ? previewUnderFrameToken(src, onStale) : src;
}
function expectTicketedPage(iframe, sealed, ticket) {
  if (sealed) expectPreviewDocument(iframe, ticket?.secret ?? null);
}
var runtimeBootedIn = (iframe) => iframe.contentWindow?.__playerReady === true;
var Player = forwardRef(
  ({
    projectId,
    directUrl,
    onLoad,
    onReadyToShowChange,
    onPreviewError,
    onCompositionLoadingChange,
    onPainted,
    portrait,
    style,
    suppressLoadingOverlay,
    noLoadTimeout,
    ...host
  }, ref) => {
    const containerRef = useRef(null);
    const loadCountRef = useRef(0);
    const assetPollRef = useRef(null);
    const assetFadeRef = useRef(null);
    const retryPreviewRef = useRef(null);
    const loadStartedAtRef = useRef(0);
    const loadIdRef = useRef(0);
    const retryCountRef = useRef(0);
    const onLoadRef = useRef(onLoad);
    onLoadRef.current = onLoad;
    const onReadyToShowChangeRef = useRef(onReadyToShowChange);
    onReadyToShowChangeRef.current = onReadyToShowChange;
    const onPreviewErrorRef = useRef(onPreviewError);
    onPreviewErrorRef.current = onPreviewError;
    const [loaded, setLoaded] = useState(false);
    const [assetsLoading, setAssetsLoading] = useState(false);
    const [assetOverlayVisible, setAssetOverlayVisible] = useState(false);
    const [assetOverlayFading, setAssetOverlayFading] = useState(false);
    const [assetWaitLong, setAssetWaitLong] = useState(false);
    const [shaderTransitionLoading, setShaderTransitionLoading] = useState(false);
    const [compositionLoading, setCompositionLoading] = useState(true);
    const [painted, setPainted] = useState(false);
    const [compositionOverlayDeferred, setCompositionOverlayDeferred] = useState(true);
    const [previewError, setPreviewError] = useState(null);
    useEffect(() => {
      if (!compositionLoading) {
        setCompositionOverlayDeferred(true);
        return;
      }
      const timer = setTimeout(
        () => setCompositionOverlayDeferred(false),
        COMPOSITION_LOADING_OVERLAY_DELAY_MS
      );
      return () => clearTimeout(timer);
    }, [compositionLoading]);
    useMountEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      const previewSource = directUrl || (projectId ? buildProjectApiPath(projectId, "/preview") : null);
      if (!previewSource) return;
      const carriesRuntime = !directUrl;
      let canceled = false;
      let cleanup;
      let replacement = null;
      const opaque = host.sandboxOrigin === "opaque";
      const swap = staleTokenSwap(() => canceled);
      const source = playerSrc(previewSource, opaque, swap.onStale);
      const ticketed = opaque ? fetchDocumentTicket(previewSource) : null;
      void Promise.all([loadPlayerModule(), source, ticketed]).then((opened) => {
        const [, primed2, firstTicket] = opened;
        if (canceled) return;
        let shownIframe = null;
        let remounts = 0;
        const remount = async (src, retrying = false) => {
          const asked = ++remounts;
          const ticket = opaque ? await fetchDocumentTicket(src) : null;
          if (canceled || asked !== remounts) return;
          replacement?.();
          replacement = null;
          const retired = { iframe: shownIframe, unmount: cleanup };
          let promoted = false;
          const unmount = mount(src, ticket, retrying, (live, nextUnmount) => {
            promoted = true;
            retired.unmount?.();
            cleanup = nextUnmount;
            replacement = null;
            shownIframe = live;
            if (retired.iframe) announcePreviewPromoted({ retired: retired.iframe, live });
          });
          if (!promoted) replacement = unmount;
        };
        const mount = (src, ticket, retrying, takeOver) => {
          const player = document.createElement("hyperframes-player");
          const retryPreview = () => {
            retryCountRef.current += 1;
            const attempt = retryCountRef.current;
            setPreviewError(null);
            setCompositionLoading(true);
            const load = (current) => {
              const retryUrl = new URL(current, window.location.origin);
              retryUrl.searchParams.set("_hfStudioRetry", String(attempt));
              void remount(retryUrl.pathname + retryUrl.search, true);
            };
            const askAgain = () => underCurrentFrameToken(swap.src(primed2));
            swap.retry(primed2, load, opaque ? askAgain : void 0);
          };
          retryPreviewRef.current = retryPreview;
          const iframe = player.iframeElement;
          const stopWatchingLoads = watchStudioNavigations(iframe);
          expectTicketedPage(iframe, opaque, ticket);
          const preventToggle = (e) => e.stopImmediatePropagation();
          const handleShaderTransitionState = (event) => {
            const loading = getShaderTransitionLoading(event);
            if (loading !== null) setShaderTransitionLoading(loading);
          };
          let loadedDocument = null;
          const handleReady = () => {
            setPreviewError(null);
            setCompositionLoading(false);
            if (iframe.contentDocument && runtimeBootedIn(iframe)) handleLoad();
          };
          const handlePainted = () => {
            setPainted(true);
            onPainted?.({ iframe, startedAt: loadStartedAtRef.current, loadId: loadIdRef.current });
          };
          const handleError = (event) => {
            const message = readPreviewErrorMessage(event);
            onPreviewErrorRef.current?.(message);
            setPreviewError(message);
            setCompositionLoading(false);
          };
          let connecting = false;
          const isPreNavigationBlankLoad = () => connecting && !iframe.hasAttribute("src") && !iframe.hasAttribute("srcdoc");
          let takeOverOnLoad;
          const handleLoad = () => {
            if (isPreNavigationBlankLoad()) return;
            const promote = takeOverOnLoad;
            takeOverOnLoad = void 0;
            promote?.();
            const doc = iframe.contentDocument;
            if (doc && doc === loadedDocument) return;
            loadedDocument = doc;
            loadCountRef.current++;
            setLoaded(true);
            setPreviewError(null);
            setShaderTransitionLoading(false);
            setCompositionLoading(!player.ready);
            setPainted(Boolean(player.painted));
            if (loadCountRef.current > 1) {
              container.classList.remove("preview-revealing");
              void container.offsetWidth;
              container.classList.add("preview-revealing");
              const onEnd = () => container.classList.remove("preview-revealing");
              container.addEventListener("animationend", onEnd, { once: true });
            }
            onLoadRef.current();
            announcePreviewDocumentLoaded(iframe);
            if (assetPollRef.current) clearInterval(assetPollRef.current);
            assetPollRef.current = null;
            const load = loadCountRef.current;
            waitForPreviewAssets(iframe, {
              refresh: load > 1,
              pollRef: assetPollRef,
              isCurrent: () => loadCountRef.current === load,
              setLoading: setAssetsLoading
            });
          };
          const unmount = () => {
            iframe.removeEventListener("load", handleLoad);
            player.removeEventListener("click", preventToggle, { capture: true });
            player.removeEventListener("shadertransitionstate", handleShaderTransitionState);
            player.removeEventListener("ready", handleReady);
            player.removeEventListener("painted", handlePainted);
            player.removeEventListener("error", handleError);
            if (assetPollRef.current) clearInterval(assetPollRef.current);
            assetPollRef.current = null;
            retirePreviewEditingClient(iframe);
            stopWatchingLoads();
            player.remove();
            if (retryPreviewRef.current === retryPreview) retryPreviewRef.current = null;
            clearFrameRef(ref, iframe);
          };
          takeOverOnLoad = takeOver && (() => {
            hideWhileLoading(player, false);
            handFrameToRef(ref, iframe);
            takeOver(iframe, unmount);
          });
          iframe.addEventListener("load", handleLoad);
          player.addEventListener("click", preventToggle, { capture: true });
          player.addEventListener("shadertransitionstate", handleShaderTransitionState);
          player.addEventListener("ready", handleReady);
          player.addEventListener("painted", handlePainted);
          player.addEventListener("error", handleError);
          if (opaque) player.toggleAttribute("sandbox-origin", true);
          if (opaque && carriesRuntime) player.toggleAttribute("src-carries-runtime", true);
          if (!takeOver) {
            shownIframe = iframe;
            handFrameToRef(ref, iframe);
          }
          player.setAttribute("shader-capture-scale", "1");
          player.setAttribute("shader-loading", "player");
          player.setAttribute("low-power-idle", "");
          player.toggleAttribute("no-load-timeout", noLoadTimeout === true && !retrying);
          player.setAttribute("width", String(portrait ? 1080 : 1920));
          player.setAttribute("height", String(portrait ? 1920 : 1080));
          player.style.width = "100%";
          player.style.height = "100%";
          player.style.display = "block";
          player.style.background = "transparent";
          loadStartedAtRef.current = performance.now();
          loadIdRef.current += 1;
          player.setAttribute("src", underDocumentTicket(src, ticket));
          hideWhileLoading(player, !!takeOver);
          connecting = true;
          try {
            container.appendChild(player);
          } finally {
            connecting = false;
          }
          watchPreviewFrame(iframe);
          enableInteractiveIframe(player);
          return unmount;
        };
        cleanup = mount(swap.src(primed2), firstTicket, false);
        swap.show((fresh) => void remount(fresh));
      });
      return () => {
        canceled = true;
        replacement?.();
        replacement = null;
        cleanup?.();
        cleanup = void 0;
      };
    });
    useEffect(() => {
      if (assetsLoading !== true) {
        setAssetWaitLong(false);
        return;
      }
      const timer = setTimeout(() => setAssetWaitLong(true), 3e3);
      return () => clearTimeout(timer);
    }, [assetsLoading]);
    useEffect(() => {
      if (assetFadeRef.current) {
        clearTimeout(assetFadeRef.current);
        assetFadeRef.current = null;
      }
      if (assetsLoading === true) {
        setAssetOverlayVisible(true);
        setAssetOverlayFading(false);
        return;
      }
      setAssetOverlayFading(true);
      assetFadeRef.current = setTimeout(() => {
        setAssetOverlayVisible(false);
        setAssetOverlayFading(false);
        assetFadeRef.current = null;
      }, 240);
      return () => {
        if (assetFadeRef.current) {
          clearTimeout(assetFadeRef.current);
          assetFadeRef.current = null;
        }
      };
    }, [assetsLoading]);
    const handleContinueAnyway = () => {
      if (assetPollRef.current) {
        clearInterval(assetPollRef.current);
        assetPollRef.current = null;
      }
      setAssetsLoading(false);
    };
    const firstFrameShown = loaded && painted && !compositionLoading && !shaderTransitionLoading && !previewError;
    const readyToShow = firstFrameShown && !assetsLoading;
    useEffect(() => {
      if (firstFrameShown) usePlayerStore.getState().markPreviewBooted();
    }, [firstFrameShown]);
    useEffect(() => {
      if (!readyToShow) {
        onReadyToShowChangeRef.current?.(false);
        return;
      }
      let second = 0;
      const first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => onReadyToShowChangeRef.current?.(true));
      });
      return () => {
        cancelAnimationFrame(first);
        cancelAnimationFrame(second);
      };
    }, [readyToShow]);
    useEffect(() => {
      if (previewError) usePlayerStore.getState().markPreviewBooted();
    }, [previewError]);
    useEffect(() => {
      const timer = setTimeout(
        () => usePlayerStore.getState().markPreviewBooted(),
        PREVIEW_BOOT_DEADLINE_MS
      );
      return () => clearTimeout(timer);
    }, [projectId]);
    const compositionWaitShown = !suppressLoadingOverlay && !compositionOverlayDeferred && shouldShowCompositionLoadingOverlay(compositionLoading);
    const assetWaitShown = assetOverlayVisible && !shaderTransitionLoading && !compositionWaitShown && !previewError;
    const showCompositionOverlay = studioDraws(compositionWaitShown, host.loadingUi);
    const showAssetOverlay = studioDraws(assetWaitShown, host.loadingUi);
    useEffect(() => {
      onCompositionLoadingChange?.(compositionWaitShown || assetWaitShown);
    }, [onCompositionLoadingChange, compositionWaitShown, assetWaitShown]);
    return /* @__PURE__ */ jsxs(
      "div",
      {
        className: "relative w-full h-full max-w-full max-h-full overflow-hidden flex items-center justify-center",
        style,
        children: [
          /* @__PURE__ */ jsx("div", { ref: containerRef, className: "w-full h-full" }),
          showCompositionOverlay && /* @__PURE__ */ jsx(
            "div",
            {
              className: "absolute inset-0 bg-black flex items-center justify-center z-30 select-none",
              "data-hyperframes-ignore": "",
              "data-testid": "composition-loading-overlay",
              draggable: false,
              onDragStart: (event) => event.preventDefault(),
              onMouseDown: (event) => event.preventDefault(),
              onPointerDown: (event) => event.preventDefault(),
              children: /* @__PURE__ */ jsx(
                HyperframesLoader,
                {
                  title: "Loading composition",
                  detail: "Preparing the Studio preview.",
                  size: 56
                }
              )
            }
          ),
          showAssetOverlay && /* @__PURE__ */ jsx(
            "div",
            {
              className: "absolute inset-0 bg-black flex items-center justify-center z-20 select-none",
              "data-hyperframes-ignore": "",
              draggable: false,
              style: {
                opacity: assetOverlayFading ? 0 : 1,
                pointerEvents: assetOverlayFading ? "none" : "auto",
                transition: "opacity 180ms ease-in"
              },
              onDragStart: (event) => event.preventDefault(),
              onMouseDown: (event) => event.preventDefault(),
              children: /* @__PURE__ */ jsxs("div", { className: "flex flex-col items-center gap-3", children: [
                /* @__PURE__ */ jsx(
                  HyperframesLoader,
                  {
                    title: "Preparing preview assets",
                    detail: "Waiting for media and motion assets before playback starts.",
                    size: 56
                  }
                ),
                assetWaitLong && /* @__PURE__ */ jsx(
                  "button",
                  {
                    type: "button",
                    onClick: handleContinueAnyway,
                    className: "px-3 py-1.5 text-[11px] rounded-md border border-neutral-700 text-neutral-300 hover:border-neutral-500 hover:bg-neutral-800 transition-colors",
                    children: "Continue anyway"
                  }
                )
              ] })
            }
          ),
          previewError && /* @__PURE__ */ jsx(
            "div",
            {
              className: "absolute inset-0 z-40 flex items-center justify-center bg-black/90 px-6 text-center",
              "data-hyperframes-ignore": "",
              "data-testid": "composition-preview-error",
              children: /* @__PURE__ */ jsxs("div", { className: "max-w-sm", children: [
                /* @__PURE__ */ jsx("p", { className: "text-sm font-semibold text-white", children: "Preview failed to load" }),
                /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs text-neutral-400", children: previewError }),
                /* @__PURE__ */ jsx(
                  "button",
                  {
                    type: "button",
                    className: "mt-4 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-neutral-200",
                    onClick: () => retryPreviewRef.current?.(),
                    children: "Retry preview"
                  }
                )
              ] })
            }
          )
        ]
      }
    );
  }
);
Player.displayName = "Player";

export {
  usePreviewVariablesStore,
  applyPreviewVariablesToUrl,
  PREVIEW_PATH,
  fetchFrameToken,
  previewWithoutFrameToken,
  primeFrameToken,
  underCurrentFrameToken,
  Player
};
