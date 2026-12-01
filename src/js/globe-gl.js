/*
 * globe-gl.js - WebGL and image helpers for the globe (see src/js/globe.js).
 * Pure functions with no shared state.
 */

export const DEG_R = 57.29577951308232; // 180/pi: globe radius = scale(px/deg) * DEG_R
export const EARTH_RADIUS_KM = 6371;

// ----------------------------------------------------------- GL utilities

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
  }
  return sh;
}

export function makeProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Link error: ' + gl.getProgramInfoLog(p));
  }
  const uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name;
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { prog: p, u: uniforms };
}

// ------------------------------------------------------------- data load

// The decoded image, ready to upload. url is resolved from src/js/, this file's directory.
export async function loadImage(url) {
  // Load through an image element so the globe also works when the site is
  // opened directly from disk, where fetch() cannot read file:// URLs.
  const img = new Image();
  img.src = new URL(url, import.meta.url);
  try {
    await img.decode();
  } catch (err) {
    throw new Error(`Could not decode image ${img.src}: ${err.message}`);
  }
  return img;
}

