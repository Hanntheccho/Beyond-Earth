import { motionPreference } from './motion.js';
import { DEG_R, makeProgram, loadImage } from './globe-gl.js';
import { GLOBE_VS, GLOBE_FS } from './globe-shaders.js';
import { createGlobeMarkers } from './globe-markers.js';
import { getPois } from './poi-data.js';
import { getLocalization } from './loc.js';
import { holdLoadingScreen, pageShown } from './loading-screen.js';
import { DRAG_THRESHOLD_PX } from './drag.js';
import { subscribeGame } from './game.js';
import { globeRoom, RINGS_REACH } from './globe-room.js';
/*
 * Interactive Earth globe renderer.
 * Adapted from MIT-licensed source.
 *
 * Rendering: an orthographic globe, drawn as one square around it. The fragment shader
 * inverts the projection to find the lon/lat under each pixel, then reads a land and sea
 * mask, tints the land and draws the coastline and graticule. Zooming scales the globe,
 * which starts at its smallest, as big as the screen has room for (globe-room.js).
 *
 * Split across: globe-shaders.js (GLSL), globe-gl.js (GL and image helpers),
 * globe-markers.js (hotspot buttons). This file owns the view, render loop and input.
 *
 * The globe stands still until it is dragged, except that it swings smoothly to the
 * marker of the bloc played (game.js) when a game starts or the page loads, and after
 * every turn played; not while the player is choosing one (start.js). At its smallest, it has
 * rings round it, the bloc's own above all (bloc-rings.js), and that bloc's emblem alone; zoomed in,
 * the other markers (is-zoomed, globe.css).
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
  // The colors follow the theme class on the body, so redraw once when it changes.
  const redrawOnClass = new MutationObserver(() => { dirty = true; });
  redrawOnClass.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  let lastFrame = performance.now();
  // The globe redraws only when something on it changed (a drag, a zoom, a swing, a glitch,
  // a resize or the theme): then at most once per FRAME_MS, and on every display frame
  // while it is dragged, so it keeps up with the pointer.
  const FRAME_MS = 1000 / 60; // ms per frame
  // Display frames never come exactly on time, so a frame may come up to FRAME_SLACK_MS
  // early: a screen as fast as FRAME_MS then never has one skipped.
  const FRAME_SLACK_MS = 2; // ms
  // How long the globe takes to swing to the marker of the bloc played.
  const FOCUS_MS = 1200; // ms

  let sMin = 0; // the globe at its smallest (globe-room.js), resolved on each resize
  const sMax = 7;
  // From this many times that, the globe counts as zoomed in.
  const ZOOMED = 1.02;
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
    // A globe at its smallest stays so on a screen of another size.
    const isSmallest = view.s <= sMin;
    sMin = globeRoom().radius / DEG_R;
    if (isSmallest) view.s = sMin;
    clampView();
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ------------------------------------------------------------- render

  // The rings that turn round the globe (globe.css) are sized from the globe's radius on screen, in
  // CSS px, which the preview keeps for them in --globe-radius, set only when it changes, and from how
  // far out the rings of the bloc played go (--rings-reach). None of them has room once the globe is
  // zoomed in (is-zoomed).
  const stage = canvas.parentElement;
  stage.style.setProperty('--rings-reach', `${RINGS_REACH}px`);
  let stageRadius = 0;

  function draw() {
    if (!landMaskLoaded) return;

    const radius = view.s * DEG_R;
    if (radius !== stageRadius) {
      stageRadius = radius;
      stage.style.setProperty('--globe-radius', `${radius}px`);
    }
    stage.classList.toggle('is-zoomed', view.s > sMin * ZOOMED);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uViewport, canvas.width, canvas.height);
    gl.uniform2f(u.uCenter, view.lon, view.lat);
    gl.uniform1f(u.uRadius, radius * dpr);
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
    const elapsed = now - lastFrame;
    if (!dragging && elapsed < FRAME_MS - FRAME_SLACK_MS) return;
    // Each frame counts as due one FRAME_MS after the last, never later than now, so a
    // screen whose rate is no multiple of it still averages one frame per FRAME_MS. After
    // a pause, the count starts again from now.
    lastFrame = elapsed > 2 * FRAME_MS ? now : Math.min(lastFrame + FRAME_MS, now);
    if (now < glitchUntil) {
      glitchSeed = Math.random() * 1000;
      dirty = true;
    } else if (glitchStrength > 0) {
      glitchStrength = 0; // one clean frame once the glitch is over
      dirty = true;
    }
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

  function zoomBy(factor) {
    view.s *= factor;
    clampView();
    dirty = true;
  }

  // The pointers down on the globe: where each is now, and where it went down.
  const pointers = new Map();
  const pressedAt = new Map();
  let pinchDist = 0;
  // A press only turns into a drag once its pointer has moved DRAG_THRESHOLD_PX (drag.js),
  // so a click or a double-click never fades the markers out (the dragging class,
  // globe.css) and back; a pinch, with two pointers down, is one from the start.
  let dragging = false;

  function startDragging() {
    dragging = true;
    canvas.classList.add('dragging');
  }

  canvas.addEventListener('pointerdown', (ev) => {
    try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* synthetic events */ }
    pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    pressedAt.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      startDragging();
    }
    zoomAnim = null;
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    if (!dragging) {
      const [x0, y0] = pressedAt.get(ev.pointerId);
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < DRAG_THRESHOLD_PX) return;
      // The drag starts from where the pointer went down, so no move is lost.
      startDragging();
    }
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
    pressedAt.delete(ev.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (pointers.size === 0 && dragging) {
      dragging = false;
      canvas.classList.remove('dragging');
      dirty = true; // reposition the markers for where the drag ended
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // The markers, the signs and the rings of the bloc played lie over the globe, and the wheel zooms
  // it over them just the same.
  stage.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    zoomBy(Math.exp(-ev.deltaY * 0.0016));
  }, { passive: false });

  canvas.addEventListener('dblclick', () => zoomBy(1.7));

  // The keys only reach the globe while it has the focus (a click on it gives it, or the
  // Tab key), so they never pan it while the view windows are being read or scrolled.
  canvas.addEventListener('keydown', (ev) => {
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

  // ------------------------------------------------- focus on the bloc played

  // Each bloc's marker position, by the bloc's key (the POIs' dataKey), once the POIs load.
  const blocMarkers = new Map();
  let poisLoaded = false;
  // The focus waits for the loading screen to go, so the first one is seen.
  let pageOpen = false;
  // The bloc to focus on, waiting for its marker, the land mask and the page, and whether the
  // globe zooms all the way out on the way there; and the game and its turn last focused on, so the
  // moves within a turn leave the view be.
  let focusPending = null;
  let focusZoomsOut = false;
  let focusedGame = null;
  let focusedTurn = null;

  // Swings the globe to the bloc waiting, the short way round, once it can be seen. A
  // press on the globe stops the swing (pointerdown above). With reduced motion, it jumps.
  function focusBloc() {
    if (!focusPending || !landMaskLoaded || !poisLoaded || !pageOpen) return;
    const target = blocMarkers.get(focusPending);
    if (!target) {
      console.warn(`The globe cannot focus on bloc "${focusPending}": no POI with that dataKey has a globe marker.`);
      focusPending = null;
      return;
    }
    focusPending = null;
    const s = focusZoomsOut ? sMin : view.s;
    if (reducedMotion.matches) {
      zoomAnim = null;
      view.s = s;
      view.lon = target.lon;
      view.lat = target.lat;
      clampView();
      dirty = true;
      return;
    }
    animateZoomTo(s, view.lon + wrapLon(target.lon - view.lon), target.lat, FOCUS_MS);
  }

  pageShown.then(() => {
    pageOpen = true;
    focusBloc();
  });

  subscribeGame((game) => {
    if (game.isChoosing) return;
    const { blocKey, turn, over, news } = game.world;
    if (game === focusedGame && turn === focusedTurn) return;
    // The rings round the globe are there while it is at its smallest (globe.css): the bloc's, for the
    // start of its game, and those of a goal won or of a fall.
    focusZoomsOut = game !== focusedGame || Boolean(over) || news.some(({ type }) => type === 'goal-won');
    focusedGame = game;
    focusedTurn = turn;
    focusPending = blocKey;
    focusBloc();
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
        blocKey: poi.dataKey,
        ...poi.globe,
      })));
      pois.forEach((poi) => {
        if (poi.globe && poi.dataKey && !blocMarkers.has(poi.dataKey)) {
          blocMarkers.set(poi.dataKey, { lon: poi.globe.lon, lat: poi.globe.lat });
        }
      });
      dirty = true;
    } catch (err) {
      console.error('Failed to load the POI data for the globe markers.', err);
    }
    poisLoaded = true;
    focusBloc();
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
    focusBloc();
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

