// save.js - The saved game, so a game goes on where it was left after a reload or on the
// next visit. There is one, the last one played, and every change to it replaces it, as a
// new game does. It has two parts, each packed and taken up again by the module it belongs
// to: "game", the bloc played with its past and its news (game.js), and "market", the
// numbers it moves with (simulation.js). It is written in the page's idle time once
// something has changed (saveSoon), so a turn never waits for it, and at the latest as the
// page is left. A save that cannot be read, or of another version, is dropped, and the player
// chooses a new game.
import { readStored, writeStored } from './storage.js';

const SAVE_STORAGE_KEY = 'be-save';
// The shape of the parts: raise it when one of them changes, as the saves before it no
// longer fit.
const SAVE_VERSION = 1;
// The longest a change waits for idle time, in ms.
const SAVE_WAIT_MS = 2000;
// How many steps there are from one whole number to the next in a saved number (shortened).
const STEPS = 1e9;

const packers = new Map();
// The parts as the page found them, read once; null until then.
let found = null;
let waiting = false;
let warned = false;

function readSave() {
    const text = readStored(SAVE_STORAGE_KEY);
    if (!text) return {};
    try {
        const { version, parts } = JSON.parse(text);
        if (version === SAVE_VERSION && parts) return parts;
        console.warn('[Save] The saved game is from another version of the page, so it is dropped.');
    } catch (error) {
        console.warn('[Save] The saved game could not be read, so it is dropped.', error);
    }
    return {};
}

// A part as it was last saved, or null for none.
export function savedPart(name) {
    found ??= readSave();
    return found[name] ?? null;
}

// Keeps a part in the save from now on: pack() returns it as plain data, or null while it
// has not loaded, and what was saved of it stays.
export function keepSaved(name, pack) {
    packers.set(name, pack);
}

// A number as it is saved, far finer than any shows: its full length would only make the
// save bigger.
export const shortened = value => Math.round(value * STEPS) / STEPS;

function save() {
    if (!waiting) return;
    waiting = false;
    const parts = Object.fromEntries([...packers].map(([name, pack]) => [name, pack() ?? savedPart(name)]));
    if (writeStored(SAVE_STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, parts })) || warned) return;
    warned = true;
    console.warn('[Save] The game could not be saved, as the browser keeps no data for this page or has no room left, so it will not outlast a reload.');
}

// Saves the game once the page has a moment: changes that come together are saved once.
export function saveSoon() {
    if (waiting) return;
    waiting = true;
    if (window.requestIdleCallback) requestIdleCallback(save, { timeout: SAVE_WAIT_MS });
    else setTimeout(save, SAVE_WAIT_MS / 2);
}

// The page may never be shown again once it is hidden, so what still waits is saved then.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
});
window.addEventListener('pagehide', save);

