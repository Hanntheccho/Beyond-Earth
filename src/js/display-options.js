// display-options.js - Screen effect toggles (scanlines, halftone, vignette, aberration, glitches), the aberration's split and the reduce motion toggle.
import {
    motionPreference,
    saveReducedMotionPreference,
    setReducedMotion,
    systemPrefersReducedMotion,
    watchSystemReducedMotion
} from './motion.js';
import { readFlag, readStored, writeFlag, writeStored } from './storage.js';

// Screen effects: each one starts as index.html has its toggle, checked or not, until the
// player switches it, and is hidden with body.vfx-off-<name>.
document.querySelectorAll('[data-vfx-toggle]').forEach(toggle => {
    const name = toggle.dataset.vfxToggle;
    const key = `be-vfx-${name}`;

    function applyEffect(isOn) {
        document.body.classList.toggle(`vfx-off-${name}`, !isOn);
        toggle.checked = isOn;
    }

    applyEffect(readFlag(key, toggle.defaultChecked));

    toggle.addEventListener('change', () => {
        applyEffect(toggle.checked);
        writeFlag(key, toggle.checked);
    });
});

// The aberration's split: RGB, or the lighter one, red and cyan, set on the page with
// body.vfx-aberration-<value> (vfx.css), by the value of the one picked. The one checked in
// index.html is the default.
const SPLIT_STORAGE_KEY = 'be-aberration-split';
const splits = document.querySelectorAll('input[name="aberration-split"]');

function applySplit() {
    splits.forEach(split => document.body.classList.toggle(`vfx-aberration-${split.value}`, split.checked));
}

const savedSplit = readStored(SPLIT_STORAGE_KEY);
splits.forEach(split => {
    if (split.value === savedSplit) split.checked = true;
    split.addEventListener('change', () => {
        applySplit();
        writeStored(SPLIT_STORAGE_KEY, split.value);
    });
});
applySplit();

// Reduce motion: when the OS already asks for it, the box is ticked and locked.
const motionToggle = document.getElementById('reduced-motion-toggle');

function syncMotionToggle() {
    const locked = systemPrefersReducedMotion();
    motionToggle.checked = motionPreference.matches;
    motionToggle.disabled = locked;
    motionToggle.title = locked ? 'Set by your system settings' : '';
}

if (motionToggle) {
    syncMotionToggle();
    watchSystemReducedMotion(syncMotionToggle);

    motionToggle.addEventListener('change', () => {
        setReducedMotion(motionToggle.checked);
        saveReducedMotionPreference(motionToggle.checked);
    });
}

