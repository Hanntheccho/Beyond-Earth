// globe-markers-link.js - Clicking a globe marker shows its POI's popup in the middle of
// the screen (pois.js), or closes it when that POI is already showing (while the content
// is hidden, it brings the content back instead). A marker whose POI has no localized
// description opens nothing.
//
// Uses event delegation, so it works for the markers globe-markers.js creates later.
// Needs data-id on each marker button (set in createButton in globe-markers.js).
import { togglePoi } from './pois.js';

document.addEventListener('click', event => {
    const marker = event.target.closest?.('.globe-marker');
    const id = marker?.dataset.id;
    // A click from the keyboard (Enter or Space on the marker) has no pointer detail.
    if (id) togglePoi(id, marker, event.detail === 0);
});
