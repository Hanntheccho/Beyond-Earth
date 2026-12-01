/*
 * globe-shaders.js - GLSL for the globe (see src/js/globe.js).
 *
 * The vertex shader covers the square around the globe. The fragment shader inverts
 * the orthographic projection to find the point of the globe under each pixel, reads
 * the land mask there, tints the land and draws the coastline and graticule; the sea
 * and the space around the globe stay clear.
 * During a glitch it also tears the globe and lays a gray ghost of it beside itself.
 */

// Opacity of the land tint.
const LAND_ALPHA = 0.1;
// Spacing of the graticule, in degrees.
const GRID_DEG = 15;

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

export const GLOBE_VS = `#version 300 es
uniform vec2 uViewport;
uniform float uRadius;
uniform float uGlitch;
void main() {
  // The square around the globe, wide enough for its antialiased edge and for glitch
  // rows thrown sideways. Corners in strip order: bottom left, bottom right, top left,
  // top right.
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float reach = uRadius + 1.0;
  vec2 halfSize = vec2(reach + uGlitch * ${glslFloat(GLITCH_SHIFT_PX + GLITCH_GHOST_PX)}, reach);
  gl_Position = vec4(corner * halfSize * 2.0 / uViewport, 0.0, 1.0);
}`;

export const GLOBE_FS = `#version 300 es
precision highp float;
// View (globe.js): the center in degrees of lon/lat, and the globe's radius and the
// drawing buffer's size in device pixels.
uniform vec2 uCenter;
uniform float uRadius;
uniform vec2 uViewport;
// Land mask (tools/make-land-mask.mjs): sea below the middle of its range, land
// above, and the coastline where it crosses the middle.
uniform sampler2D uLandMask;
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

// The globe at one point of the drawing buffer, in device pixels: its color (not
// premultiplied) and coverage.
vec4 shade(vec2 px) {
  // The orthographic projection inverted: the point of the globe under px in view space
  // (x right, y up, z toward the viewer), turned by the view's latitude into the globe's
  // own space (y toward the north pole). Past the edge it takes the nearest edge point,
  // and the coverage fades out over the edge pixel.
  vec2 p = (px - 0.5 * uViewport) / uRadius;
  float r = length(p);
  float onGlobe = clamp((1.0 - r) * uRadius + 0.5, 0.0, 1.0);
  p /= max(r, 1.0);
  float z = sqrt(max(0.0, 1.0 - dot(p, p)));
  float phi0 = radians(uCenter.y);
  vec3 w = vec3(p.x, p.y * cos(phi0) + z * sin(phi0), z * cos(phi0) - p.y * sin(phi0));
  vec2 ll = vec2(uCenter.x + degrees(atan(w.x, w.z)), degrees(asin(clamp(w.y, -1.0, 1.0))));

  // How fast lon and lat change from pixel to pixel, so lines keep the same width on
  // screen everywhere. Longitude jumps a whole turn somewhere on screen whenever a pole is
  // in view, so its rate comes from the compass direction, which never jumps.
  vec2 compass = w.xz / max(length(w.xz), 1e-6);
  vec2 llPerPx = vec2(degrees(length(dFdx(compass)) + length(dFdy(compass))), fwidth(ll.y));

  // Positive on land, negative at sea. The mask repeats around the globe.
  float rel = texture(uLandMask, vec2(ll.x / 360.0 + 0.5, 0.5 - ll.y / 180.0)).r - 0.5;
  float coast = 1.0 - smoothstep(0.0, 1.0, abs(rel) / max(fwidth(rel), 1e-7));

  vec2 gridDist = abs(fract(ll / ${glslFloat(GRID_DEG)} + 0.5) - 0.5);
  vec2 gg = gridDist / max(llPerPx / ${glslFloat(GRID_DEG)}, vec2(1e-7));
  float grid = 1.0 - smoothstep(0.0, 1.0, min(gg.x, gg.y));

  vec4 c = vec4(uLandColor, rel < 0.0 ? 0.0 : ${glslFloat(LAND_ALPHA)});
  c = over(vec4(uGridColor, grid), c);
  c = over(vec4(uCoastColor, coast), c);
  return vec4(c.rgb, c.a * onGlobe);
}

void main() {
  vec4 c;
  if (uGlitch > 0.0) {
    // Glitch: cut the screen into rows of a random height, throw some of them sideways
    // and black out a few, and lay a faint gray ghost of the picture over it, pulled
    // sideways.
    float rowPx = mix(${glslFloat(GLITCH_ROW_PX_MIN)}, ${glslFloat(GLITCH_ROW_PX_MAX)}, hash(uGlitchSeed));
    float row = floor(gl_FragCoord.y / rowPx);
    float torn = step(1.0 - uGlitch * ${glslFloat(GLITCH_TORN_SHARE)}, hash(row * 1.731 + uGlitchSeed));
    float throwPx = (hash(row * 3.117 + uGlitchSeed) * 2.0 - 1.0) * ${glslFloat(GLITCH_SHIFT_PX)};
    vec2 px = gl_FragCoord.xy + vec2(torn * throwPx * uGlitch, 0.0);
    vec4 ghost = shade(px + vec2(${glslFloat(GLITCH_GHOST_PX)} * uGlitch, 0.0));
    float ghostGray = dot(ghost.rgb, vec3(0.2126, 0.7152, 0.0722)); // Rec. 709 luma
    c = over(vec4(vec3(ghostGray), ghost.a * ${glslFloat(GLITCH_GHOST_ALPHA)}), shade(px));
    float dropout = step(1.0 - uGlitch * ${glslFloat(GLITCH_DROPOUT_SHARE)}, hash(row * 5.371 + uGlitchSeed));
    c.a *= 1.0 - dropout;
  } else {
    c = shade(gl_FragCoord.xy);
  }
  // Premultiplied, as the canvas expects. Nothing is blended: each pixel is drawn once.
  fragColor = vec4(c.rgb * c.a, c.a);
}`;

