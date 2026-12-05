// options-menu.js - Opens and closes the options panel (theme, audio, screen effects, motion).
// Dragging its top bar (drag.js) moves it within the screen. Where it was moved to is not
// kept: each time it opens, it is back at its spot beside its toggle (options.css).
import { makeDraggable, withinScreen } from './drag.js';

const optionsToggle = document.getElementById('options-toggle');
const optionsMenu = document.getElementById('options-menu');

function setOpen(open) {
    optionsMenu.hidden = !open;
    optionsToggle.setAttribute('aria-expanded', String(open));
    optionsToggle.setAttribute('aria-label', open ? 'Close options' : 'Open options');
    if (!open) ['left', 'top', 'right'].forEach(side => optionsMenu.style.removeProperty(side));
}

if (optionsToggle && optionsMenu) {
    optionsToggle.addEventListener('click', () => setOpen(optionsMenu.hidden));

    // Close when clicking anywhere outside the menu and its toggle.
    document.addEventListener('click', event => {
        if (optionsMenu.hidden) return;
        if (optionsMenu.contains(event.target) || optionsToggle.contains(event.target)) return;
        setOpen(false);
    });

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || optionsMenu.hidden) return;
        setOpen(false);
        optionsToggle.focus();
    });

    const bar = optionsMenu.querySelector('.div-win-top');
    if (bar) {
        makeDraggable(optionsMenu, bar, {
            // It is fixed to the screen, so the screen's left and top place it.
            onMove: (left, top) => {
                const { x, y } = withinScreen(optionsMenu, left, top);
                optionsMenu.style.left = `${Math.round(x)}px`;
                optionsMenu.style.top = `${Math.round(y)}px`;
                optionsMenu.style.right = 'auto';
            }
        });
    } else {
        console.warn('The options menu has no top bar (.div-win-top), so it cannot be moved.');
    }
}
