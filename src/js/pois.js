// pois.js - The POI popup. Clicking a globe marker (globe-markers-link.js) shows its POI's
// description in a tooltip-like popup (tooltip.css, pois.css) in the middle of the
// screen: the "<id>-desc" localization text, with the POI's name in front as its title
// (loc.js) and its keywords highlighted once they are formatted. The {{id|text}} links in
// it open the nested POIs as tooltips (tooltips.js). Adding a POI means adding its entry
// to data/pois.json (read by poi-data.js) and its "<id>" and "<id>-desc" keys to a
// localization JSON. A POI with a "background" there shows its icon behind the text at
// that size (has-icon, --poi-icon and --poi-icon-size, styled in pois.css). A POI with a
// "dataKey" there has a second side, the fact sheet of that bloc or corp
// (factsheet.js): two keys over the text switch between the briefing and the data, and
// the side last chosen is the one the next popup opens on, between visits too.
// The popup can be dragged (drag.js) while it is open; the next one opens in the middle
// again. It closes with its close key, at the top of its thick left border, on Escape,
// and when its own marker is clicked again; another marker replaces it. Unlike the
// tooltips, a press outside it leaves it open. Opened from the keyboard, it takes the
// focus, so it is read out, and closing it from within gives the focus back to its
// marker.
// The briefing key in the header (#briefing-toggle) opens the last POI shown again, and
// closes it like its marker; it is pressed while the popup is open. Which POI that was is
// remembered between visits (storage.js); until one has been shown, the key is disabled.
// The popup is part of the content (#main-content), like the view windows: the content
// toggle hides it with them, and opening it brings the content back (main-visibility.js).
// While the content is hidden, the popup stays as it is, and its marker or the briefing
// key brings it back instead of closing it.
import { formatLocalizationValue, localizationData } from './loc.js';
import { getPois } from './poi-data.js';
import { makeDraggable, pressesControl, withinScreen } from './drag.js';
import { createCloseKey } from './tooltips.js';
import { readStored, writeStored } from './storage.js';
import { isMainVisible, setMainVisible } from './main-visibility.js';
import { renderFactsheet } from './factsheet.js';

const LAST_POI_STORAGE_KEY = 'be-last-poi';
// The side a popup with a fact sheet opens on: "briefing" or "data".
const POI_SIDE_STORAGE_KEY = 'be-poi-side';
const SIDES = [['briefing', 'Briefing'], ['data', 'Data']];
const briefingKey = document.getElementById('briefing-toggle');
const mainContent = document.getElementById('main-content');

// The popup on screen, { id, popup, text, story, dispose, opener } with text the box its
// description scrolls in, story the description itself, dispose what stops its fact
// sheet's updates and opener the marker or key that opened it, or null.
let open = null;
// The id of the last POI shown, which the briefing key opens, or null.
let lastId = readStored(LAST_POI_STORAGE_KEY) || null;

function updateBriefingKey() {
    if (!briefingKey) return;
    briefingKey.disabled = !lastId;
    briefingKey.setAttribute('aria-pressed', String(Boolean(open)));
    briefingKey.setAttribute('aria-label', open ? 'Hide point of interest' : 'Show last point of interest');
}

function closePoi(returnFocus = false) {
    if (!open) return;
    const { popup, opener, dispose } = open;
    open = null;
    dispose();
    popup.remove();
    updateBriefingKey();
    if (returnFocus && opener?.isConnected) opener.focus();
}

// A POI's two sides in its text box: the description (story) and the fact sheet (sheet),
// with a key for each over the box. The fact sheet is only made, and kept up to date,
// once its side is shown. Returns the keys' row and what stops the sheet's updates.
function buildSides(dataKey, text, story) {
    const sheet = document.createElement('div');
    sheet.hidden = true;
    text.append(sheet);
    const tabs = document.createElement('div');
    tabs.className = 'poi-tabs';
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Popup side');
    let stopSheet = null;
    const keys = SIDES.map(([side, label]) => {
        const key = document.createElement('button');
        key.type = 'button';
        key.textContent = label;
        key.addEventListener('click', () => show(side));
        tabs.append(key);
        return [side, key];
    });
    function show(side) {
        story.hidden = side !== 'briefing';
        sheet.hidden = side !== 'data';
        keys.forEach(([keySide, key]) => key.setAttribute('aria-pressed', String(keySide === side)));
        if (side === 'data' && !stopSheet) stopSheet = renderFactsheet(sheet, dataKey);
        text.scrollTop = 0;
        writeStored(POI_SIDE_STORAGE_KEY, side);
    }
    show(readStored(POI_SIDE_STORAGE_KEY) === 'data' ? 'data' : 'briefing');
    return { tabs, dispose: () => stopSheet?.() };
}

// The popup, and in it the box its description scrolls in (tooltip.css), which takes the
// focus when it opens from the keyboard, so the arrow keys scroll the text, and its close
// key. A POI with a dataKey gets its two sides (above).
function buildPopup(id, poi, description) {
    const popup = document.createElement('div');
    popup.id = 'poi-popup';
    popup.className = 'tooltip-popup poi-popup';
    popup.setAttribute('role', 'dialog');
    const name = localizationData?.[id];
    popup.setAttribute('aria-label', typeof name === 'string' ? name : id);
    const text = document.createElement('div');
    text.className = 'tooltip-text';
    text.tabIndex = -1;
    const story = document.createElement('div');
    story.innerHTML = description;
    text.append(story);
    const closeKey = createCloseKey('Close point of interest');
    closeKey.addEventListener('click', () => closePoi(popup.contains(document.activeElement)));
    let dispose = () => {};
    if (poi?.dataKey) {
        popup.classList.add('has-data');
        const sides = buildSides(poi.dataKey, text, story);
        popup.append(sides.tabs);
        dispose = sides.dispose;
    }
    popup.append(text, closeKey);
    if (poi?.background) {
        popup.classList.add('has-icon');
        popup.style.setProperty('--poi-icon', `url("${poi.icon}")`);
        popup.style.setProperty('--poi-icon-size', `${poi.background.size}%`);
    }
    makeDraggable(popup, popup, {
        skip: event => pressesControl(event, popup),
        // Fixed to the screen: once dragged, it is placed by its left and top instead of
        // centered.
        onMove: (left, top) => {
            const { x, y } = withinScreen(popup, left, top);
            popup.style.inset = 'auto';
            popup.style.left = `${Math.round(x)}px`;
            popup.style.top = `${Math.round(y)}px`;
        }
    });
    return { popup, text, story, dispose };
}

// Shows a POI's popup in place of any other, or closes it when it is the one already on
// screen. opener: the marker or key pressed; fromKeyboard: it was pressed with a key.
export async function togglePoi(id, opener, fromKeyboard = false) {
    if (open?.id === id) {
        if (isMainVisible()) {
            closePoi(fromKeyboard);
        } else {
            setMainVisible(true);
            if (fromKeyboard) open.text.focus({ preventScroll: true });
        }
        return;
    }
    const key = `${id}-desc`;
    const text = localizationData?.[key];
    if (typeof text !== 'string') {
        console.warn(`POI "${id}" has no "${key}" localization, so nothing opens.`);
        return;
    }
    let poi = null;
    try {
        poi = (await getPois()).find(entry => entry.id === id) ?? null;
    } catch (error) {
        console.error('Error reading the POIs, so the popup has no background icon:', error);
    }
    // Closed only now, so of two markers clicked in quick succession the last one wins.
    closePoi();
    const built = buildPopup(id, poi, text);
    (mainContent || document.body).append(built.popup);
    open = { id, ...built, opener };
    lastId = id;
    writeStored(LAST_POI_STORAGE_KEY, id);
    updateBriefingKey();
    if (!isMainVisible()) setMainVisible(true);
    if (fromKeyboard) built.text.focus({ preventScroll: true });

    formatLocalizationValue(key).then(value => {
        if (open?.popup === built.popup && typeof value === 'string') built.story.innerHTML = value;
    }).catch(error => {
        console.error(`Error formatting localization ${key}:`, error);
    });
}

// Escape only closes the popup while it is on screen, that is, while the content is shown.
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open && isMainVisible()) closePoi(open.popup.contains(document.activeElement));
});

// A click from the keyboard (Enter or Space on the key) has no pointer detail.
briefingKey?.addEventListener('click', event => {
    if (lastId) togglePoi(lastId, briefingKey, event.detail === 0);
});
updateBriefingKey();

