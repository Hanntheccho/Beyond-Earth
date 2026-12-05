// globe-markers-link.js - Clicking a globe marker opens the briefing window in front
// (bringing the content back if it was hidden) and shows the POI panel with the same id
// (for example the "poiFRA" marker opens the "poiFRA" panel), scrolled into view in it.
// Markers without a matching panel (a POI in data/pois.json with no localized name) do nothing.
//
// Uses event delegation, so it works for the markers globe-markers.js creates later.
// Needs data-id on each marker button (set in createButton in globe-markers.js).
import { motionPreference } from './motion.js';
import { setViewOpen } from './view-toggle.js';
import { POI_PANEL_GROUP } from './loc.js';

document.addEventListener('click', event => {
    const marker = event.target.closest?.('.globe-marker');
    const id = marker?.dataset.id;
    if (!id) return;

    const poiButton = document.querySelector(
        `[data-panel-group="${POI_PANEL_GROUP}"][data-panel-target="${CSS.escape(id)}"]`
    );
    const panel = document.getElementById(id);
    if (!poiButton || !panel) return;

    // POI panels live in the briefing; the data view stays as it is.
    setViewOpen('briefing', true);

    // panel-toggle.js swaps the panels and loc.js formats the text on this click.
    poiButton.click();

    panel.scrollIntoView({
        block: 'start',
        behavior: motionPreference.matches ? 'auto' : 'smooth'
    });
});

