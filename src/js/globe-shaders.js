/*
 * globe-shaders.js - GLSL for the globe mesh (see src/js/globe.js).
 *
 * The vertex shader blends an equirectangular flat map and an orthographic
 * globe by uMorph. The fragment shader reads the coast mask, tints the land and
 * draws the coastline and graticule; the sea stays clear.
 * During a glitch it also tears the globe and lays a gray ghost of it beside itself.
 */

import { DEG_R } from './globe-gl.js';

// Opacity of the land tint.
const LAND_ALPHA = 0.1;

// Glitch: screen rows of a random height between these, in device pixels; the
// share of rows thrown sideways and blacked out at full strength; the largest
// sideways throw and ghost offset, in device pixels; and the ghost's opacity.
const GLITCH_ROW_PX_MIN = 3;
const GLITCH_ROW_PX_MAX = 28;
const GLITCH_TORN_SHARE = 0.45;
const GLITCH_DROPOUT_SHARE = 0.12;
const GLITCH_SHIFT_PX = 40;
const GLITCH_GHOST_PX = 6;
const GLITCH_GHOST_ALPHA = 0.5;

// GLSL float literal: a whole number needs its decimal point.
const glslFloat = (value) => value.toFixed(4);

export const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aLonLat;
uniform vec2 uCenter;
uniform float uScale;
uniform float uMorph;
uniform vec2 uViewport;
uniform float uCopyOffset;
out vec2 vLonLat;
void main() {
  float lon = aLonLat.x + uCopyOffset;
  float lat = aLonLat.y;
  vLonLat = vec2(lon, lat);
  float dlon = lon - uCenter.x;
  vec2 flatPos = vec2(dlon, lat - uCenter.y) * uScale;
  float R = uScale * ${DEG_R};
  float lam = radians(dlon);
  float phi = radians(lat);
  float phi0 = radians(uCenter.y);
  vec3 p = vec3(cos(phi) * sin(lam), sin(phi), cos(phi) * cos(lam));
  float y2 = p.y * cos(phi0) - p.z * sin(phi0);
  float z2 = p.y * sin(phi0) + p.z * cos(phi0);
  vec2 globePos = vec2(p.x, y2) * R;
  vec2 pos = mix(flatPos, globePos, uMorph);
  gl_Position = vec4(pos * 2.0 / uViewport, -z2 * uMorph * 0.5, 1.0);
}`;

export const MESH_FS = `#version 300 es
precision highp float;
in vec2 vLonLat;
// Coast mask (tools/make-coast-mask.mjs): sea below the middle of its range, land
// above, and the coastline where it crosses the middle.
uniform sampler2D uCoast;
uniform float uAlpha;
// Glitch (globe.js): its strength (0 between glitches), and a new seed for every
// glitch frame.
uniform float uGlitch;
uniform float uGlitchSeed;
out vec4 fragColor;

uniform vec3 uLandColor;
uniform vec3 uGridColor;
uniform vec3 uCoastColor;

// Pseudo-random number from 0 to 1 for any input.
float hash(float n) { return fract(sin(n) * 43758.5453); }

// top laid over under; neither color is premultiplied.
vec4 over(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  return vec4((top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-6), a);
}

// The surface at one map point: its color (not premultiplied) and coverage, before uAlpha.
vec4 shade(vec2 ll) {
  // Positive on land, negative at sea. The mask repeats around the globe.
  float rel = texture(uCoast, vec2(ll.x / 360.0 + 0.5, 0.5 - ll.y / 180.0)).r - 0.5;
  float coast = 1.0 - smoothstep(0.0, 1.0, abs(rel) / max(fwidth(rel), 1e-7));

  vec2 gf = ll / 15.0;
  vec2 gg = abs(fract(gf + 0.5) - 0.5) / max(fwidth(gf), vec2(1e-7));
  float grid = 1.0 - smoothstep(0.0, 1.0, min(gg.x, gg.y));

  vec4 c = vec4(uLandColor, rel < 0.0 ? 0.0 : ${glslFloat(LAND_ALPHA)});
  c = over(vec4(uGridColor, grid), c);
  return over(vec4(uCoastColor, coast), c);
}

void main() {
  // How far one screen pixel to the right moves on the map. Taken first, outside any
  // branch, where derivatives are always defined.
  vec2 llPerPx = dFdx(vLonLat);

  vec4 c;
  if (uGlitch > 0.0) {
    // Glitch: cut the screen into rows of a random height, throw some of them sideways
    // and black out a few, and lay a faint gray ghost of the picture over it, pulled
    // sideways.
    float rowPx = mix(${glslFloat(GLITCH_ROW_PX_MIN)}, ${glslFloat(GLITCH_ROW_PX_MAX)}, hash(uGlitchSeed));
    float row = floor(gl_FragCoord.y / rowPx);
    float torn = step(1.0 - uGlitch * ${glslFloat(GLITCH_TORN_SHARE)}, hash(row * 1.731 + uGlitchSeed));
    float throwPx = (hash(row * 3.117 + uGlitchSeed) * 2.0 - 1.0) * ${glslFloat(GLITCH_SHIFT_PX)};
    vec2 ll = vLonLat + llPerPx * torn * throwPx * uGlitch;
    vec4 base = shade(ll);
    vec4 ghost = shade(ll + llPerPx * ${glslFloat(GLITCH_GHOST_PX)} * uGlitch);
    float ghostAlpha = ghost.a * ${glslFloat(GLITCH_GHOST_ALPHA)};
    float ghostGray = dot(ghost.rgb, vec3(0.2126, 0.7152, 0.0722)); // Rec. 709 luma
    float alpha = ghostAlpha + base.a * (1.0 - ghostAlpha);
    vec3 covered = vec3(ghostGray) * ghostAlpha + base.rgb * base.a * (1.0 - ghostAlpha);
    c = vec4(covered / max(alpha, 1e-6), alpha);
    float dropout = step(1.0 - uGlitch * ${glslFloat(GLITCH_DROPOUT_SHARE)}, hash(row * 5.371 + uGlitchSeed));
    c.a *= 1.0 - dropout;
  } else {
    c = shade(vLonLat);
  }
  fragColor = vec4(c.rgb, c.a * uAlpha);
}`;

