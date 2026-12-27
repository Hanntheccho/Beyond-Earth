// theme-toggle.js - Light/dark theme toggle; the choice is remembered between visits like the music.
// Most of a theme is in tokens.css; the aberration's filters are set for it here.
import { readStored, writeStored } from './storage.js';

const THEME_STORAGE_KEY = 'be-theme';

// The toggle is a checkbox: checked means light theme.
const themeToggle = document.getElementById('theme-toggle');

// The page's chromatic aberration (#vfx-aberration-* in index.html) takes its colors apart, each
// alone on black, shifts some of them, and adds them up again (screen). At the screen's edges, a
// color that has moved away leaves black, which does not show on the dark theme, but would draw a
// colored line round the light one. So there each color is alone on white, and they are multiplied,
// which comes to the same picture, with white at the edges.
const aberrationParts = name => [...document.querySelectorAll(`[id^="vfx-aberration-"] > ${name}`)];
const aberrationColors = aberrationParts('feColorMatrix');
const aberrationBlends = aberrationParts('feBlend');
// Where a matrix's rows for red, green and blue start; each ends on what it adds, and one that is
// nothing else is a color left out.
const COLOR_ROWS = [0, 5, 10];

function setAberration(isLight) {
    aberrationColors.forEach(matrix => {
        const values = matrix.getAttribute('values').trim().split(/\s+/).map(Number);
        COLOR_ROWS.forEach(row => {
            if (!values.slice(row, row + 4).some(Boolean)) values[row + 4] = isLight ? 1 : 0;
        });
        matrix.setAttribute('values', values.join(' '));
    });
    aberrationBlends.forEach(blend => blend.setAttribute('mode', isLight ? 'multiply' : 'screen'));
}

function applyTheme(isLight) {
    document.body.classList.toggle('light-theme', isLight);
    setAberration(isLight);
    if (themeToggle) themeToggle.checked = isLight;
}

// Apply the saved theme right away (module scripts run after the DOM is parsed) to avoid a flash.
applyTheme(readStored(THEME_STORAGE_KEY) === 'light');

themeToggle?.addEventListener('change', () => {
    applyTheme(themeToggle.checked);
    writeStored(THEME_STORAGE_KEY, themeToggle.checked ? 'light' : 'dark');
});

