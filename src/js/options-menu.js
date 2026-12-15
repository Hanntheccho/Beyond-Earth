// options-menu.js - Opens and closes the options panel (theme, audio, screen effects, motion).
// Its toggle opens and closes it; its close key, at the top of its thick left border,
// and Escape close it too. Unlike the tooltips, a click outside it leaves it open.
// Dragging it from anywhere but its controls (drag.js) moves it within the screen. Where
// it was moved to is not kept: each time it opens, it is back at its spot beside its
// toggle (options.css). It rises into place as it opens and sinks away as it closes, like
// every floating box (base.css, closing.js).
import { makeDraggable, pressesControl, withinScreen } from './drag.js';
import { bringToFront } from './front.js';
import { cancelClose, closeBox, isClosing } from './closing.js';

const optionsToggle = document.getElementById('options-toggle');
const optionsMenu = document.getElementById('options-menu');

// Open: on screen, and not on its way out.
const isOpen = () => !optionsMenu.hidden && !isClosing(optionsMenu);

function setOpen(open) {
    optionsToggle.setAttribute('aria-expanded', String(open));
    optionsToggle.setAttribute('aria-label', open ? 'Close options' : 'Open options');
    if (open) {
        cancelClose(optionsMenu);
        optionsMenu.hidden = false;
        // It opens over the other floating boxes (front.js).
        bringToFront(optionsMenu);
    } else if (!optionsMenu.hidden) {
        // Once it has sunk away, back to its spot for the next time.
        closeBox(optionsMenu, () => {
            optionsMenu.hidden = true;
            ['left', 'top', 'right'].forEach(side => optionsMenu.style.removeProperty(side));
        });
    }
}

if (optionsToggle && optionsMenu) {
    optionsToggle.addEventListener('click', () => setOpen(!isOpen()));

    // The close key: the focus, which was on it, goes on to the toggle.
    optionsMenu.querySelector('[data-options-close]')?.addEventListener('click', () => {
        setOpen(false);
        optionsToggle.focus();
    });

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !isOpen()) return;
        setOpen(false);
        optionsToggle.focus();
    });

    makeDraggable(optionsMenu, optionsMenu, {
        // Its labels, checkboxes and sliders stay controls.
        skip: event => pressesControl(event, optionsMenu),
        // It is fixed to the screen, so the screen's left and top place it.
        onMove: (left, top) => {
            const { x, y } = withinScreen(optionsMenu, left, top);
            optionsMenu.style.left = `${Math.round(x)}px`;
            optionsMenu.style.top = `${Math.round(y)}px`;
            optionsMenu.style.right = 'auto';
        }
    });
}

