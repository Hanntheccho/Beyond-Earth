// pois.js - The POI popup. Clicking a globe marker (globe-markers-link.js) shows its POI's
// description in a tooltip-like popup (tooltip.css, pois.css) in the middle of the
// screen: the "<id>-desc" localization text, with the POI's name in front as its title
// (loc.js) and its keywords highlighted once they are formatted. The {{id|text}} links in
// it open the nested POIs as tooltips (tooltips.js). Adding a POI means adding its entry
// to data/pois.json (read by poi-data.js) and its "<id>" and "<id>-desc" keys to a
// localization JSON. A POI with a "background" there shows its icon behind the text at
// that size (has-icon, --poi-icon and --poi-icon-size, styled in pois.css). A POI with a
// "dataKey" there has a second side, the fact sheet of that bloc or corp
// (factsheet.js): two icon keys in its thick left border, under its close key, switch
// between the briefing (menu.svg) and the data (data.svg), and the side last chosen is
// the one the next popup opens on, between visits too. Under them, for a bloc that can be
// played, a play key (play.svg) starts a new game as it, the bloc played included, which
// starts over. A POI with a background has the ring that turns round faint artwork round
// its icon (pois.css).
// The popup can be dragged (drag.js) while it is open; the next one opens in the middle
// again. It closes with its close key, at the top of its thick left border, on Escape,
// and when its own marker is clicked again; another marker replaces it. Unlike the
// tooltips, a press outside it leaves it open. It rises into place as it opens and sinks
// away as it closes, like every floating box (base.css, closing.js). Opened from the keyboard, it takes the
// focus, so it is read out, and closing it from within gives the focus back to its
// marker. The popup is part of the content (#main-content), like the view windows.
import { formatLocalizationValue, localizationData } from './loc.js';
import { getPois } from './poi-data.js';
import { makeDraggable, pressesControl, withinScreen } from './drag.js';
import { createCloseKey } from './tooltips.js';
import { readStored, writeStored } from './storage.js';
import { bringToFront, floatingBoxOf } from './front.js';
import { closeBox } from './closing.js';
import { renderFactsheet } from './factsheet.js';
import { newGame, subscribeGame } from './game.js';

// The side a popup with a fact sheet opens on: "briefing" or "data".
const POI_SIDE_STORAGE_KEY = 'be-poi-side';
// Each side's key: [side, its name, its icon].
const SIDES = [['briefing', 'Briefing', 'assets/btn/menu.svg'], ['data', 'Data', 'assets/btn/data.svg']];
const PLAY_ICON = 'assets/btn/play.svg';
const mainContent = document.getElementById('main-content');

// The popup on screen, { id, popup, text, story, dispose, opener } with text the box its
// description scrolls in, story the description itself, dispose what stops its fact
// sheet's updates and opener the marker or key that opened it, or null.
let open = null;

function closePoi(returnFocus = false) {
    if (!open) return;
    const { popup, opener, dispose } = open;
    open = null;
    dispose();
    // The next popup may open while this one sinks away, and takes its id.
    popup.removeAttribute('id');
    closeBox(popup, () => popup.remove());
    if (returnFocus && opener?.isConnected) opener.focus();
}

// The play key, for the bloc blocKey: a new game as it, asking first while a game is
// under way; for the bloc played, a new game in place of its own. It shows for any bloc
// with a profile (game.js starts). Returns the key and what stops it following the game.
function buildPlayKey(blocKey) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'side-key';
    key.hidden = true;
    const image = document.createElement('img');
    image.src = PLAY_ICON;
    image.alt = '';
    key.append(image);
    let game = null;
    key.addEventListener('click', () => {
        if (!game) return;
        const name = game.blocNames.get(blocKey) ?? blocKey;
        const underWay = game.world.turn > 0 && !game.world.over;
        if (underWay && !window.confirm(`Start a new game as ${name}? The game under way ends.`)) return;
        newGame(blocKey);
    });
    const stop = subscribeGame(current => {
        game = current;
        const name = current.blocNames.get(blocKey) ?? blocKey;
        key.hidden = !current.starts.has(blocKey);
        key.setAttribute('aria-label', `Play ${name}`);
        key.title = `Start a new game as ${name}`;
    });
    return { key, stop };
}

// A POI's two sides in its text box: the description (story) and the fact sheet (sheet),
// with an icon key for each, stacked in the popup's left border under its close key
// (.side-keys, buttons.css), and the play key under them. The fact sheet is only made,
// and kept up to date, once its side is shown. Returns the keys' column and what stops
// the sheet's and the play key's updates.
function buildSides(dataKey, text, story) {
    const sheet = document.createElement('div');
    sheet.hidden = true;
    text.append(sheet);
    const column = document.createElement('div');
    column.className = 'side-keys';
    column.setAttribute('role', 'group');
    column.setAttribute('aria-label', 'Popup side');
    let stopSheet = null;
    const keys = SIDES.map(([side, label, icon]) => {
        const key = document.createElement('button');
        key.type = 'button';
        key.className = 'side-key';
        key.setAttribute('aria-label', label);
        key.title = label;
        const image = document.createElement('img');
        image.src = icon;
        image.alt = '';
        key.append(image);
        key.addEventListener('click', () => show(side));
        column.append(key);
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
    const play = buildPlayKey(dataKey);
    column.append(play.key);
    return {
        column,
        dispose: () => {
            stopSheet?.();
            play.stop();
        }
    };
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
    popup.append(text, closeKey);
    let dispose = () => {};
    if (poi?.dataKey) {
        popup.classList.add('has-data');
        const sides = buildSides(poi.dataKey, text, story);
        popup.append(sides.column);
        dispose = sides.dispose;
    }
    if (poi?.background) {
        popup.classList.add('has-icon');
        popup.style.setProperty('--poi-icon', `url("${poi.icon}")`);
        popup.style.setProperty('--poi-icon-size', `${poi.background.size}%`);
        const ring = document.createElement('span');
        ring.className = 'poi-ring';
        ring.setAttribute('aria-hidden', 'true');
        popup.append(ring);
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
        closePoi(fromKeyboard);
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
    bringToFront(built.popup, floatingBoxOf(opener));
    open = { id, ...built, opener };
    if (fromKeyboard) built.text.focus({ preventScroll: true });

    formatLocalizationValue(key).then(value => {
        if (open?.popup === built.popup && typeof value === 'string') built.story.innerHTML = value;
    }).catch(error => {
        console.error(`Error formatting localization ${key}:`, error);
    });
}

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open) closePoi(open.popup.contains(document.activeElement));
});

