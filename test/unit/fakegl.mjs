export function fakeGL() {
  const canvas = { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {}, getContext() { return gl; }, clientWidth: 64, clientHeight: 64 };
  const ids = {};
  const target = { canvas, drawingBufferWidth: 64, drawingBufferHeight: 64,
    getContextAttributes: () => ({ alpha: true, antialias: false }), getParameter: p => (p === 7938 ? 'WebGL 2.0' : p === 35724 ? 'GLSL ES 3.00' : p === 7936 || p === 7937 ? 'fake' : 4096),
    getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }), getExtension: () => null, getSupportedExtensions: () => [],
    getProgramParameter: (pr, p) => (p === ids.LINK_STATUS ? true : 0), getShaderParameter: () => true, getProgramInfoLog: () => '', getShaderInfoLog: () => '', checkFramebufferStatus: () => 36053,
    getError: () => 0, getActiveAttrib: () => null, getActiveUniform: () => null, getAttribLocation: () => 0, getUniformLocation: () => ({}), getUniformBlockIndex: () => 0, isContextLost: () => false };
  const gl = new Proxy(target, { get(t, k) { if (k in t) return t[k]; if (typeof k !== 'string') return undefined; if (k === 'VERSION') return 7938; if (k === 'SHADING_LANGUAGE_VERSION') return 35724; if (/^[A-Z0-9_]+$/.test(k)) return (ids[k] ??= 100000 + Object.keys(ids).length); return () => ({}); } });
  return gl;
}
