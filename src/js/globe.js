import { motionPreference } from './motion.js';
import { DEG_R, makeProgram, loadImage } from './globe-gl.js';
import { GLOBE_VS, GLOBE_FS } from './globe-shaders.js';
import { createGlobeMarkers } from './globe-markers.js';
import { getPois } from './poi-data.js';
import { getLocalization } from './loc.js';
import { holdLoadingScreen } from './loading-screen.js';
/*
 * Interactive Earth globe renderer.
 * Adapted from MIT-licensed source.
 *
 * Rendering: an orthographic globe, drawn as one square around it. The fragment shader
 * inverts the projection to find the lon/lat under each pixel, then reads a land and sea
 * mask, tints the land and draws the coastline and graticule. Zooming scales the globe.
 *
 * Split across: globe-shaders.js (GLSL), globe-gl.js (GL and image helpers),
 * globe-markers.js (hotspot buttons). This file owns the view, render loop and input.
 *
 * The land mask starts downloading as soon as this module runs, and the loading
 * screen waits until it is ready to draw.
 */

// Resolved from src/js/. Built from the heightmap by tools/make-land-mask.mjs.
const LAND_MASK_URL = '../../data/globe-land-mask.png';

const GLOBE_COLORS = {
  dark: { land: [0.4, 0.4, 0.4], grid: [0.2,0.2,0.2], coast: [0.9,0.9,0.9] },
  light: { land: [0.6, 0.6, 0.6], grid: [0.7,0.7,0.7], coast: [0.1,0.1,0.1] }
};

// -------------------------------------------------------- land mask load

// The decoded land mask, or null when it failed to load (already logged).
const landMaskReady = loadImage(LAND_MASK_URL).catch((err) => {
  console.error('Failed to load the globe land mask.', err);
  return null;
});

// Ends the loading screen's wait once the land mask is on the GPU, or once it cannot be.
let landMaskShown;
holdLoadingScreen('globe', new Promise(resolve => { landMaskShown = resolve; }));

// ------------------------------------------------------------------ main

function main() {
  const canvas = document.getElementById('map');
  const markerLayer = document.getElementById('globe-markers');
  if (!markerLayer) {
    console.error('The globe marker layer is missing; markers cannot be displayed.');
    landMaskShown();
    return;
  }
  // The shader antialiases the globe's edge and nothing overlaps, so neither
  // multisampling nor a depth buffer is needed.
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    alpha: true,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    console.error('WebGL2 is not available; the globe cannot render.');
    landMaskShown();
    return;
  }

  // One program and one texture: each is bound once and stays bound. The program needs
  // no vertex buffers (see globe-shaders.js).
  const { prog, u } = makeProgram(gl, GLOBE_VS, GLOBE_FS);
  gl.useProgram(prog);

  // Land mask texture: one channel, filtered by the GPU, repeating around the globe.
  let landMaskLoaded = false;
  function uploadLandMask(img) {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    landMaskLoaded = true;
    dirty = true;
  }

  // --------------------------------------------------------- view state

  const params = new URLSearchParams(canvas.dataset.view);
  const num = (k, d) => (params.has(k) && isFinite(+params.get(k)) ? +params.get(k) : d);

  const markers = createGlobeMarkers(markerLayer, canvas);
  const coordinateReadout = document.createElement('output');
  coordinateReadout.className = 'globe-coordinates';
  coordinateReadout.setAttribute('aria-label', 'Cursor coordinates');
  coordinateReadout.hidden = true;
  canvas.parentElement.append(coordinateReadout);
  let pointerPosition = null;

  let vw = 0, vh = 0, dpr = 1;
  const reducedMotion = motionPreference;
  const view = {
    lon: num('lon', 105),
    lat: num('lat', 25),
    s: num('z', 0), // px per degree; 0 -> globe fit, resolved on first resize
  };
  let dirty = true;
  // Each globe glitch (glitch.js) tears the globe (globe-shaders.js) with a new seed
  // on every frame until it ends.
  let glitchStrength = 0;
  let glitchUntil = 0;
  let glitchSeed = 0;
  window.addEventListener('globeglitch', (ev) => {
    glitchStrength = ev.detail.strength;
    glitchUntil = performance.now() + ev.detail.duration;
    dirty = true;
  });
  // Markers are only positioned while the globe is emphasized (the marker layer is
  // invisible and inert otherwise), and the colors follow the theme class on the body,
  // so redraw once when either class changes.
  const redrawOnClass = new MutationObserver(() => { dirty = true; });
  redrawOnClass.observe(canvas, { attributes: true, attributeFilter: ['class'] });
  redrawOnClass.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  let lastFrame = performance.now();
  const SPIN_DEG_PER_SEC = 3.6; // constant angular velocity
  // While content covers the globe it is only a faint backdrop (see .globe-canvas.is-loaded
  // in globe.css), so it redraws less often. It redraws more often while the globe is the
  // focus or an animation is playing, and on every display frame while it is grabbed, so it
  // keeps up with the pointer. The spin uses real elapsed time, so its speed is the same.
  const FRAME_MS_FOCUSED = 33;  // ms per frame while the globe is the focus
  const FRAME_MS_BACKDROP = 80; // ms per frame while it is a backdrop

  const sMin = 240 / DEG_R; // the globe fit
  const sMax = 7;
  const wrapLon = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

  function clampView() {
    view.s = Math.min(sMax, Math.max(sMin, view.s));
    view.lat = Math.min(90, Math.max(-90, view.lat));
    view.lon = wrapLon(view.lon);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    vw = canvas.clientWidth;
    vh = canvas.clientHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    if (view.s === 0) view.s = sMin;
    clampView();
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ------------------------------------------------------------- render

  function draw() {
    updateCoordinateReadout();
    if (!landMaskLoaded) return;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uViewport, canvas.width, canvas.height);
    gl.uniform2f(u.uCenter, view.lon, view.lat);
    gl.uniform1f(u.uRadius, view.s * DEG_R * dpr);
    gl.uniform1f(u.uGlitch, glitchStrength);
    gl.uniform1f(u.uGlitchSeed, glitchSeed);

    const c = GLOBE_COLORS[document.body.classList.contains('light-theme') ? 'light' : 'dark'];
    gl.uniform3fv(u.uLandColor, c.land);
    gl.uniform3fv(u.uGridColor, c.grid);
    gl.uniform3fv(u.uCoastColor, c.coast);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    markers.render(view, vw, vh);
  }

  // ---------------------------------------------------------- animation

  let zoomAnim = null; // { s0, s1, lon0, lon1, lat0, lat1, t0, dur }

  let hidden = document.hidden || false;
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (!hidden) {
      lastFrame = performance.now();
      requestAnimationFrame(frame);
    }
  });

  function frame(now) {
    if (hidden) return; // pause when tab hidden
    requestAnimationFrame(frame);
    const grabbed = pointers.size > 0;
    const minFrameMs = grabbed ? 0
      : canvas.classList.contains('is-emphasized') || zoomAnim ? FRAME_MS_FOCUSED : FRAME_MS_BACKDROP;
    if (now - lastFrame < minFrameMs) return;
    // The spin pauses while the globe is grabbed, so it never pulls against the drag.
    if (landMaskLoaded && !reducedMotion.matches && !grabbed) {
      const dt = (now - lastFrame) / 1000;
      view.lon = wrapLon(view.lon + SPIN_DEG_PER_SEC * dt);
      dirty = true;
    }
    if (now < glitchUntil) {
      glitchSeed = Math.random() * 1000;
      dirty = true;
    } else if (glitchStrength > 0) {
      glitchStrength = 0; // one clean frame once the glitch is over
      dirty = true;
    }
    lastFrame = now;
    if (zoomAnim) {
      const a = Math.min(1, (now - zoomAnim.t0) / zoomAnim.dur);
      const e = 1 - (1 - a) * (1 - a);
      view.s = zoomAnim.s0 + (zoomAnim.s1 - zoomAnim.s0) * e;
      view.lon = zoomAnim.lon0 + (zoomAnim.lon1 - zoomAnim.lon0) * e;
      view.lat = zoomAnim.lat0 + (zoomAnim.lat1 - zoomAnim.lat0) * e;
      clampView();
      if (a >= 1) zoomAnim = null;
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      draw();
      // Only once: classList.add() rewrites the class attribute even when the class is
      // already there, and the observer above would answer that with another redraw.
      if (landMaskLoaded && !canvas.classList.contains('is-loaded')) canvas.classList.add('is-loaded');
    }
  }

  function animateZoomTo(s1, lon1, lat1, dur = 400) {
    zoomAnim = {
      s0: view.s, s1, lon0: view.lon, lon1: lon1 ?? view.lon,
      lat0: view.lat, lat1: lat1 ?? view.lat, t0: performance.now(), dur,
    };
  }

  // -------------------------------------------------------- interaction

  // The inverse of the globe's orthographic projection, as in shade() in globe-shaders.js.
  function screenToLonLat(px, py) {
    const R = view.s * DEG_R;
    const X = (px - vw / 2) / R, Y = -(py - vh / 2) / R;
    const r2 = X * X + Y * Y;
    if (r2 > 1) return null;
    const Z = Math.sqrt(1 - r2);
    const phi0 = view.lat / DEG_R;
    const y = Y * Math.cos(phi0) + Z * Math.sin(phi0);
    const z = -Y * Math.sin(phi0) + Z * Math.cos(phi0);
    return [wrapLon(view.lon + Math.atan2(X, z) * DEG_R), Math.asin(Math.max(-1, Math.min(1, y))) * DEG_R];
  }

  function updateCoordinateReadout() {
    if (!pointerPosition) {
      coordinateReadout.hidden = true;
      return;
    }
    const coordinates = screenToLonLat(pointerPosition.x, pointerPosition.y);
    if (!coordinates || coordinates[1] < -90 || coordinates[1] > 90) {
      coordinateReadout.hidden = true;
      return;
    }
    const [lon, lat] = coordinates;
    coordinateReadout.textContent = `LAT ${lat >= 0 ? '+' : ''}${lat.toFixed(2)}°   LON ${lon >= 0 ? '+' : ''}${lon.toFixed(2)}°`;
    coordinateReadout.hidden = false;
  }

  const globePreview = canvas.parentElement;
  globePreview.addEventListener('pointermove', (ev) => {
    const bounds = canvas.getBoundingClientRect();
    pointerPosition = { x: ev.clientX - bounds.left, y: ev.clientY - bounds.top };
    updateCoordinateReadout(); // only the text changes, so the globe is not redrawn
  });
  globePreview.addEventListener('pointerleave', () => {
    pointerPosition = null;
    coordinateReadout.hidden = true;
  });

  function zoomBy(factor) {
    view.s *= factor;
    clampView();
    dirty = true;
  }

  const pointers = new Map();
  let pinchDist = 0;

  canvas.addEventListener('pointerdown', (ev) => {
    try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* synthetic events */ }
    pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    canvas.classList.add('dragging');
    zoomAnim = null;
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    const prev = pointers.get(ev.pointerId);
    pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pointers.size === 1) {
      view.lon -= (ev.clientX - prev[0]) / view.s;
      view.lat += (ev.clientY - prev[1]) / view.s;
      clampView();
      dirty = true;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinchDist > 0 && d > 0) zoomBy(d / pinchDist);
      pinchDist = d;
    }
  });

  const endPointer = (ev) => {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (pointers.size === 0) {
      canvas.classList.remove('dragging');
      dirty = true; // reposition the markers for where the drag ended
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    zoomBy(Math.exp(-ev.deltaY * 0.0016));
  }, { passive: false });

  canvas.addEventListener('dblclick', () => zoomBy(1.7));

  window.addEventListener('keydown', (ev) => {
    if (!canvas.classList.contains('is-emphasized')) return;
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
    const pan = 60 / view.s;
    let handled = true;
    if (ev.key === '+' || ev.key === '=') zoomBy(1.35);
    else if (ev.key === '-') zoomBy(1 / 1.35);
    else if (ev.key === 'ArrowLeft') view.lon -= pan;
    else if (ev.key === 'ArrowRight') view.lon += pan;
    else if (ev.key === 'ArrowUp') view.lat += pan;
    else if (ev.key === 'ArrowDown') view.lat -= pan;
    else if (ev.key === 'Home') animateZoomTo(sMin);
    else handled = false;
    if (handled) {
      clampView();
      dirty = true;
      ev.preventDefault();
    }
  });

  // ------------------------------------------------------ markers, land mask
  (async () => {
    try {
      // POIs with a globe block get a marker, labeled with their localized name. Without
      // the localization the markers still show, labeled with their ids.
      const [pois, localization] = await Promise.all([
        getPois(),
        getLocalization().catch((err) => {
          console.warn('Globe markers are labeled with POI ids: the localization did not load.', err);
          return {};
        }),
      ]);
      markers.add(pois.filter((poi) => poi.globe).map((poi) => ({
        id: poi.id,
        label: typeof localization[poi.id] === 'string' ? localization[poi.id] : poi.id,
        icon: poi.icon,
        ...poi.globe,
      })));
      dirty = true;
    } catch (err) {
      console.error('Failed to load the POI data for the globe markers.', err);
    }
  })();

  // Uploading marks the view dirty, so the next frame draws the globe. The wait ends
  // at the upload rather than that frame, which a background tab would never run.
  landMaskReady.then(img => {
    if (img) {
      try {
        uploadLandMask(img);
      } catch (err) {
        console.error('Failed to upload the globe land mask.', err);
      }
    }
    landMaskShown();
  });

  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    location.reload();
  });

  requestAnimationFrame(frame);
}

// Start as soon as the other modules have run: the loading screen is waiting on the
// globe, so there is no reason to hold it back until every other file has loaded.
function start() {
  try {
    main();
  } catch (err) {
    console.error('The globe could not start.', err);
    landMaskShown();
  }
}
if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 500 });
else setTimeout(start, 0);

