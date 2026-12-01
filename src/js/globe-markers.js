/*
 * globe-markers.js - Hotspot buttons drawn over the globe (see src/js/globe.js).
 *
 * Markers are HTML buttons in #globe-markers, positioned each frame with the same
 * orthographic projection as the globe shader. globe-markers-link.js relies on
 * the data-id set on each button. globe.js passes one entry per POI with a globe
 * marker, already checked by poi-data.js: { id, label, icon, lat, lon, altitudeKm, size }.
 */

import { DEG_R, EARTH_RADIUS_KM } from './globe-gl.js';

export function createGlobeMarkers(layer, canvas) {
  const instances = [];

  function createButton(entry) {
    const button = document.createElement('button');
    button.className = 'globe-marker btn-plain';
    button.type = 'button';
    button.hidden = true;
    button.style.setProperty('--marker-size', `${entry.size}px`);
    button.setAttribute('aria-label', entry.label);
    button.dataset.label = entry.label;
    button.dataset.id = entry.id;
    button.title = entry.label;
    const image = document.createElement('img');
    // poi-data.js has already resolved the icon to a full URL.
    image.src = entry.icon;
    image.alt = '';
    image.draggable = false;
    image.addEventListener('error', () => {
      console.error(`Could not load globe marker icon for "${entry.id}": ${image.src}`);
    }, { once: true });
    button.append(image);
    layer.append(button);
    return button;
  }

  function add(definitions) {
    if (!Array.isArray(definitions)) {
      throw new TypeError('Globe markers must be given as an array.');
    }
    definitions.forEach((marker) => {
      const entry = { ...marker };
      instances.push({ entry, button: createButton(entry) });
    });
  }

  // view: { lon, lat, s }; vw/vh: viewport in CSS px.
  function render(view, vw, vh) {
    // Markers are only positioned while the globe is emphasized (the layer is
    // invisible and inert otherwise).
    if (!canvas.classList.contains('is-emphasized')) return;
    // Markers are hidden by CSS while the globe is grabbed; they update once it is released.
    if (canvas.classList.contains('dragging')) return;
    const phi0 = view.lat / DEG_R;
    const cosPhi0 = Math.cos(phi0), sinPhi0 = Math.sin(phi0);
    const globeRadius = view.s * DEG_R;

    instances.forEach((instance) => {
      const { entry, button } = instance;
      const phi = entry.lat / DEG_R;
      const cosPhi = Math.cos(phi), sinPhi = Math.sin(phi);
      const radialScale = 1 + entry.altitudeKm / EARTH_RADIUS_KM;
      const visibleHorizon = -Math.sqrt(Math.max(0, 1 - 1 / (radialScale * radialScale)));

      const lam = (entry.lon - view.lon) / DEG_R;
      const px = cosPhi * Math.sin(lam);
      const py = sinPhi;
      const pz = cosPhi * Math.cos(lam);
      const y2 = py * cosPhi0 - pz * sinPhi0;
      const z2 = py * sinPhi0 + pz * cosPhi0;
      const x = vw / 2 + px * globeRadius * radialScale;
      const y = vh / 2 - y2 * globeRadius * radialScale;
      const visibility = Math.min(1, Math.max(0, (z2 - visibleHorizon + 0.025) / 0.05));
      const visible = visibility > 0.01
        && x > -entry.size && x < vw + entry.size
        && y > -entry.size && y < vh + entry.size;

      if (!visible) {
        if (!button.hidden) button.hidden = true;
        return;
      }
      if (button.hidden) button.hidden = false;

      // transform moves the button without a layout pass; left/top are 0 in globe.css.
      // Only write what changed, so steady markers cost nothing.
      const transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) translate(-50%, -50%)`;
      if (instance.transform !== transform) {
        button.style.transform = transform;
        instance.transform = transform;
      }
      const opacity = String(visibility);
      if (instance.opacity !== opacity) {
        button.style.opacity = opacity;
        instance.opacity = opacity;
      }
    });
  }

  return { add, render };
}

