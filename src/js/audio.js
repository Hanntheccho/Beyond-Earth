// audio.js - Background music and the interface's sounds, each with an on/off toggle and a
// volume slider in the options menu. Every choice is remembered between visits. sounds.js
// makes the sounds; which press makes which is here (PRESS_SOUNDS), but for the few that
// what the press did plays itself, as it alone knows how it came out (playSound): the turn key's
// and what a turn brings (turn.js), a new game or a globe marker's popup (pois.js), a move refused (factsheet.js).
import { makeSound } from './sounds.js';
import { readFlag, readPercent, writeFlag, writeStored } from './storage.js';

const MUSIC_STORAGE_KEY = 'be-music';
const MUSIC_VOLUME_STORAGE_KEY = 'be-music-volume';
const SFX_STORAGE_KEY = 'be-sfx';
const SFX_VOLUME_STORAGE_KEY = 'be-sfx-volume';

const backgroundMusic = document.getElementById('music');
const musicToggle = document.getElementById('music-toggle');
const sfxToggle = document.getElementById('sfx-toggle');
const sfxSlider = document.getElementById('sfx-volume');

// Volume slider, 0 to 100, which sets a volume from 0 to 1.
function bindVolume(input, readout, storageKey, setVolume) {
    function apply(percent, save) {
        setVolume(percent / 100);
        if (input) input.value = String(percent);
        if (readout) readout.textContent = `${percent}%`;
        if (save) writeStored(storageKey, String(percent));
    }

    apply(readPercent(storageKey), false);
    input?.addEventListener('input', () => apply(Number(input.value), true));
}

// ---------------------------------------------------------------- music

// Music is off until the player turns it on. The toggle is a checkbox: checked means on.
let musicWanted = readFlag(MUSIC_STORAGE_KEY, false);

function setMusicWanted(isOn) {
    musicWanted = isOn;
    writeFlag(MUSIC_STORAGE_KEY, isOn);
    if (musicToggle) musicToggle.checked = isOn;
}

if (musicToggle) musicToggle.checked = musicWanted;
bindVolume(document.getElementById('music-volume'), document.getElementById('music-volume-readout'),
    MUSIC_VOLUME_STORAGE_KEY, volume => { if (backgroundMusic) backgroundMusic.volume = volume; });

// Browsers only allow audio after a user gesture. If music was left on last visit,
// it starts with the first click or key press.
const firstGesture = new AbortController();
function resumeMusic() {
    firstGesture.abort();
    if (musicWanted && backgroundMusic?.paused) backgroundMusic.play().catch(() => {});
}
document.addEventListener('click', resumeMusic, { signal: firstGesture.signal });
document.addEventListener('keydown', resumeMusic, { signal: firstGesture.signal });

musicToggle?.addEventListener('change', () => {
    setMusicWanted(musicToggle.checked);
    if (!backgroundMusic) return;
    if (musicWanted) {
        // Playback was refused, so show the toggle as off again.
        backgroundMusic.play().catch(() => setMusicWanted(false));
    } else {
        backgroundMusic.pause();
    }
});

// ----------------------------------------------------- interface sounds

// On by default, with their own volume.
let sfxWanted = readFlag(SFX_STORAGE_KEY, true);
let sfxVolume = 1;
if (sfxToggle) sfxToggle.checked = sfxWanted;
bindVolume(sfxSlider, document.getElementById('sfx-volume-readout'),
    SFX_VOLUME_STORAGE_KEY, volume => { sfxVolume = volume; });

// Whether the press going on has made its sound, as each makes one alone.
let hasSounded = false;

// Plays a sound (sounds.js SOUNDS), while the interface sounds are on. Within a press, it
// is that press's own, in place of the one PRESS_SOUNDS has for it.
export function playSound(name) {
    hasSounded = true;
    if (sfxWanted) makeSound(name, sfxVolume);
}

// Turned on, they answer; and their slider, let go, says how loud they are now.
sfxToggle?.addEventListener('change', () => {
    sfxWanted = sfxToggle.checked;
    writeFlag(SFX_STORAGE_KEY, sfxWanted);
    playSound('on');
});
sfxSlider?.addEventListener('change', () => playSound('click'));

const isOn = key => key.matches('[aria-pressed="true"], [aria-expanded="true"]');

// What a press sounds like, by what is pressed: the first line that matches it, or what it
// lies in. Each has a sound's name, or what gives one from the key as the press left it, or
// null for what plays its own, or makes no sound.
const PRESS_SOUNDS = [
    // What shuts a box.
    ['.close-key, [data-event-done]', 'close'],
    // The keys of the windows and of the options menu, which open theirs or close it, and
    // the ones that open a window on what they show.
    ['.top-bar-name, .ticker-market, .options-toggle', key => (isOn(key) ? 'open' : 'close')],
    ['.top-bar-items .gauge, .ticker-stats, .ticker-headline, .turn-row, .globe-sign, .bloc-rings button', 'open'],
    // The player's moves.
    ['.factsheet-enact', 'enact'],
    ['.factsheet-choice-key', 'decide'],
    ['button.factsheet-banner, .factsheet-stance-key', 'commit'],
    // The play key, while it only asks to be pressed again.
    ['.poi-foot .btn-main', 'warn'],
    ['#turn-key, .globe-marker, #sfx-toggle', null],
    // What stays as it is put, and the claim to a statute that is picked.
    ['input[type="checkbox"], input[type="radio"]', key => (key.checked ? 'on' : 'off')],
    ['.factsheet-entry button.factsheet-strip-part', key => (isOn(key) ? 'on' : 'off')],
    ['input', null],
    ['.gauge-key[aria-pressed], .side-key[aria-pressed]', key => (isOn(key) ? 'on' : 'off')],
    // What opens and closes inside a box: a treemap's levels, a fact sheet's sections, what a
    // stat's sign stands for or a flow names, the details of its stats, its entries and the parts of
    // its strips, and what a ledger's rows open.
    ['.treemap-tile.has-children', 'unfold'],
    ['.btn-nav, .side-key.is-back', 'fold'],
    ['.title-bar.is-foldable', key => (key.classList.contains('is-folded') ? 'fold' : 'unfold')],
    ['.factsheet-sign-key, button.factsheet-chip', 'unfold'],
    ['.gauge:has(> .gauge-key), button.factsheet-strip-part, .factsheet-entry, .ledger-row.is-key', key => (key.classList.contains('is-open') ? 'unfold' : 'fold')],
    ['button', 'click']
];

// Heard from the window, before anything a press does and after all of it.
window.addEventListener('click', () => { hasSounded = false; }, { capture: true });
window.addEventListener('click', event => {
    if (hasSounded || event.target.closest?.(':disabled')) return;
    for (const [selector, sound] of PRESS_SOUNDS) {
        const key = event.target.closest?.(selector);
        if (!key) continue;
        const name = typeof sound === 'function' ? sound(key) : sound;
        if (name) playSound(name);
        return;
    }
});

