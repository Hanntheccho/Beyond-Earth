// pois.js - The POI popup. Clicking a globe marker (globe-markers-link.js) shows its POI's
// description in a tooltip-like popup (tooltip.css, pois.css) in the middle of the
// screen: the "<id>-desc" localization text, with its keywords highlighted once they are
// formatted (loc.js), under the POI's name and what it is about, a title that stays put as
// the text scrolls (poi-data.js poiTitle). The {{id|text}} links in it open the nested POIs
// as tooltips (tooltips.js). Adding a POI means adding its entry to data/pois.json (read by
// poi-data.js) and its "<id>" and "<id>-desc" keys to a localization JSON. A POI with a
// "background" there shows its icon behind the text at that size (poi-data.js showPoiArt).
// A POI with a "dataKey" there has a second side, a preview of that bloc, how a game with it
// starts (factsheet.js): two icon keys in its thick left border, under its close key, switch
// between the briefing (menu.svg) and the data (data.svg), and the side last chosen is the
// one the next popup opens on, between visits too, as are the sections folded away. Both
// sides are under the one title, which has the bloc's regime. At its foot, on either side,
// for a bloc that can be played, are the goals of a game with it (goals.js), a tile each, which opens
// over them, right over a play key that starts a new one, the bloc played included, which starts
// over; while a game is under way it is only an outline, and asks to be pressed again before it ends
// it.
// The popup can be dragged (drag.js) while it is open; the next one opens in the middle
// again. It closes with its close key, at the top of its thick left border, on Escape (front.js),
// and when its own marker is clicked again; another marker replaces it. Unlike the
// tooltips, a press outside it leaves it open. It rises into place as it opens and sinks
// away as it closes, like every floating box (base.css, closing.js). Opened from the
// keyboard, it takes the focus, so it is read out, and closing it from within gives the
// focus back to its marker. The popup is part of the content (#main-content), like the
// view windows.
import { formatLocalizationValue, localizationData } from './loc.js';
import { getPois, poiTitle, showPoiArt } from './poi-data.js';
import { makeDraggable, pressesControl, withinScreen } from './drag.js';
import { createCloseKey } from './tooltips.js';
import { readStored, writeStored } from './storage.js';
import { bringToFront, floatingBoxOf } from './front.js';
import { closeBox } from './closing.js';
import { backKey, openById, sideKey } from './elements.js';
import { POI_SECTIONS, renderFactsheet } from './factsheet.js';
import { regimeMark } from './game-news.js';
import { newGame, subscribeGame } from './game.js';
import { renderGoals } from './goals.js';
import { playSound } from './audio.js';

// The side a popup with a fact sheet opens on: "briefing" or "data".
const POI_SIDE_STORAGE_KEY = 'be-poi-side';
// Where the sections of their fact sheets folded away are kept between visits.
const POI_FOLDED_STORAGE_KEY = 'be-folded-poi';
// Each side's key: [side, its name, its icon].
const SIDES = [['briefing', 'Briefing', 'assets/btn/menu.svg'], ['data', 'Data', 'assets/btn/data.svg']];
const PLAY_ICON = 'assets/btn/play.svg';
// How long the play key waits for the second press that ends the game under way, in ms.
const CONFIRM_MS = 4000;
const mainContent = document.getElementById('main-content');

// The popup on screen, { id, popup, text, story, dispose, showGoal, opener } with text the box its
// description scrolls in, story the description itself, dispose what stops its fact
// sheet's updates, showGoal what opens a goal at its foot and opener the marker or key that opened
// it, or null.
let open = null;

// Closes the popup on screen, if there is one; returnFocus: whether the focus goes back to what
// opened it.
export function closePoi(returnFocus = false) {
    if (!open) return;
    const { popup, opener, dispose } = open;
    open = null;
    dispose();
    // The next popup may open while this one sinks away, and takes its id.
    popup.removeAttribute('id');
    closeBox(popup, () => popup.remove());
    if (returnFocus && opener?.isConnected) opener.focus();
}

// The popup's foot, with the goals of a game with the bloc blocKey (goals.js), and under them the
// play key for it, a main key (.btn-main, buttons.css): a new game as it, in place of the one on,
// which closes the popup, as the globe turns to the bloc. While a game is under way the key is
// quiet, and a first press only asks, in red, for a second one within CONFIRM_MS. It shows for any
// bloc with a profile (game.js starts). Returns the foot, what opens one of the goals there, by its
// id, and what stops it following the game.
function buildPlayFoot(blocKey) {
    const foot = document.createElement('div');
    foot.className = 'poi-foot';
    foot.hidden = true;
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'btn-main';
    const words = document.createElement('span');
    const image = document.createElement('img');
    image.src = PLAY_ICON;
    image.alt = '';
    key.append(words, image);
    const goals = document.createElement('div');
    const openGoals = new Set();
    foot.append(goals, key);
    let game = null;
    let asking = 0;
    const underWay = () => game.world.turn > 0 && !game.world.over;
    const show = () => {
        const name = game.blocNames.get(blocKey) ?? blocKey;
        const again = !game.isChoosing && game.world.blocKey === blocKey;
        foot.hidden = !game.starts.has(blocKey);
        words.textContent = asking ? 'End the game under way?' : again ? 'Start over' : `Play as ${name}`;
        key.title = `${asking ? 'Press again to start' : 'Start'} a new game as ${name}`;
        key.classList.toggle('is-warning', asking > 0);
        key.classList.toggle('is-quiet', !asking && (underWay() || (again && !game.world.over)));
    };
    const stopAsking = () => {
        clearTimeout(asking);
        asking = 0;
    };
    key.addEventListener('click', () => {
        if (underWay() && !asking) {
            asking = setTimeout(() => {
                asking = 0;
                show();
            }, CONFIRM_MS);
            show();
            return;
        }
        closePoi(foot.contains(document.activeElement));
        playSound('start');
        newGame(blocKey);
    });
    const unsubscribe = subscribeGame(current => {
        game = current;
        renderGoals(goals, game, blocKey, openGoals);
        show();
    });
    return {
        foot,
        showGoal: id => openById(openGoals, id),
        stop: () => {
            stopAsking();
            unsubscribe();
        }
    };
}

// The title of the popup of a POI with a fact sheet, over both its sides: the POI's own on
// its briefing, and on its data that of the bloc the numbers are of (blocKey), which the game
// may call by another name. Both have the bloc's regime at the end, which can change while
// the popup is open. Returns what shows a side's, and what stops it following the game.
function buildTitle(id, blocKey, popup) {
    let bar = null;
    let game = null;
    let shown = 'briefing';
    const show = (side = shown) => {
        shown = side;
        const bloc = blocKey === game?.world.blocKey ? game.world.bloc : game?.starts.get(blocKey);
        const info = bloc ? regimeMark(game.model, bloc.regime) : null;
        const next = poiTitle(id, side === 'data' ? { name: game?.blocNames.get(blocKey), kind: 'bloc', info } : { info });
        if (bar) bar.replaceWith(next);
        else popup.prepend(next);
        bar = next;
    };
    const stop = subscribeGame(current => {
        game = current;
        show();
    });
    return { show, stop };
}

// A POI's two sides in its text box: the description (story) and the fact sheet (sheet),
// with an icon key for each, stacked in the popup's left border under its close key
// (.side-keys, buttons.css), over the one that goes back to where the fact sheet was, there only
// while it can. The fact sheet is only made, and kept up to date, once its side is shown. onSide
// hears of each side shown. Returns the keys' column and what stops the sheet's updates.
function buildSides(dataKey, text, story, onSide) {
    const sheet = document.createElement('div');
    sheet.hidden = true;
    text.append(sheet);
    const column = document.createElement('div');
    column.className = 'side-keys';
    column.setAttribute('role', 'group');
    column.setAttribute('aria-label', 'Popup side');
    let data = null;
    let hasWay = false;
    const keys = SIDES.map(([side, label, icon]) => [side, sideKey(label, icon, () => show(side))]);
    const back = backKey(() => data?.back());
    const showBack = () => { back.hidden = !hasWay || sheet.hidden; };
    column.append(...keys.map(([, key]) => key), back);
    function show(side) {
        story.hidden = side !== 'briefing';
        sheet.hidden = side !== 'data';
        keys.forEach(([keySide, key]) => key.setAttribute('aria-pressed', String(keySide === side)));
        showBack();
        onSide(side);
        if (side === 'data') {
            data ??= renderFactsheet(sheet, dataKey, {
                sections: POI_SECTIONS, isPreview: true, foldedKey: POI_FOLDED_STORAGE_KEY,
                onWay: is => {
                    hasWay = is;
                    showBack();
                }
            });
        }
        text.scrollTop = 0;
        writeStored(POI_SIDE_STORAGE_KEY, side);
    }
    show(readStored(POI_SIDE_STORAGE_KEY) === 'data' ? 'data' : 'briefing');
    return { column, dispose: () => data?.stop() };
}

// The popup, and in it its title, the box its description scrolls in (tooltip.css), which
// takes the focus when it opens from the keyboard, so the arrow keys scroll the text, and its
// close key. A POI with a dataKey gets its two sides, and the goals and the play key at its foot (above).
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
    let showGoal = () => {};
    if (poi?.dataKey) {
        popup.classList.add('has-data');
        const title = buildTitle(id, poi.dataKey, popup);
        const sides = buildSides(poi.dataKey, text, story, side => {
            title.show(side);
            // The box of a goal has the type of the side it is under (pois.css).
            popup.classList.toggle('is-briefing', side === 'briefing');
        });
        const play = buildPlayFoot(poi.dataKey);
        popup.append(sides.column, play.foot);
        showGoal = play.showGoal;
        dispose = () => {
            title.stop();
            sides.dispose();
            play.stop();
        };
    } else {
        popup.prepend(poiTitle(id));
    }
    showPoiArt(popup, poi);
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
    return { popup, text, story, dispose, showGoal };
}

// Shows a POI's popup in place of any other, or closes it when it is the one already on
// screen. opener: the marker or key pressed; fromKeyboard: it was pressed with a key.
export async function togglePoi(id, opener, fromKeyboard = false) {
    if (open?.id === id) {
        playSound('close');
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
    playSound('open');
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

// Opens one of the goals of the bloc blocKey, by its id, in the bloc's popup, which opens for it or
// comes in front: for what tells of the goal elsewhere on the page (turn.js, ticker.js).
export async function showGoal(blocKey, id) {
    try {
        const poi = (await getPois()).find(entry => entry.dataKey === blocKey);
        if (!poi) return;
        if (open?.id === poi.id) bringToFront(open.popup);
        else await togglePoi(poi.id, null);
        open?.showGoal(id);
    } catch (error) {
        console.error('Error reading the POIs, so the goal has no popup to open in:', error);
    }
}

