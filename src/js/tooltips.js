// tooltips.js - Tooltips for elements with class "has-tooltip". data-tooltip holds a
// localization key (or the text itself); a POI's description goes under its title, which
// stays put as the text scrolls (poi-data.js poiTitle). Tooltips nest: a trigger inside an
// open tooltip opens a child tooltip, and a tooltip stays open while one of its children is.
// Uses event delegation, so triggers added later (the POI popup, tooltip content) work
// without being bound one by one.
// A tooltip stays open while the pointer is on it or its trigger, or the focus is in
// either: a clicked trigger keeps the focus, so its tooltip stays until a click elsewhere.
// Pressing a tooltip gives it the focus, so grabbing one keeps it open just the same, and
// the focus leaving it closes it. Its close key, at the top of its thick left border,
// closes it at once.
// Dragging a tooltip (drag.js), anywhere but on its own controls and scrollbar, moves it
// within the screen, where it stays while it is open; where it was moved to is not kept,
// so the next one opens at its trigger again. A tooltip rises into place as it opens and
// sinks away as it closes, like every floating box (base.css, closing.js).
import { formatLocalizationValue, localizationData } from './loc.js';
import { makeDraggable, pressesControl, withinScreen } from './drag.js';
import { bringToFront, floatingBoxOf } from './front.js';
import { closeBox } from './closing.js';
import { poiTitle } from './poi-data.js';

const TRIGGER_SELECTOR = '.has-tooltip';
// The close key's icon, from the page's folder.
const CLOSE_ICON = 'assets/btn/close.svg';
const CLOSE_DELAY = 250;  // ms after the pointer or focus leaves before a tooltip closes
const SWITCH_DELAY = 150; // ms of hover before another trigger replaces an open tooltip

let tooltipEntries = [];
let tooltipEntryId = 0;
let tooltipSwitchTimer;
let tooltipSwitchTrigger = null;

// True when entry is a child, grandchild... of ancestor.
function isDescendantOf(entry, ancestor) {
    for (let parent = entry.parent; parent; parent = parent.parent) {
        if (parent === ancestor) return true;
    }
    return false;
}

function tooltipParentFor(trigger) {
    for (let index = tooltipEntries.length - 1; index >= 0; index--) {
        if (tooltipEntries[index].popup.contains(trigger)) return tooltipEntries[index];
    }
    return null;
}

function tooltipEntryFor(trigger) {
    return tooltipEntries.find(entry => entry.trigger === trigger);
}

function tooltipHasDescendant(entry) {
    return tooltipEntries.some(candidate => isDescendantOf(candidate, entry));
}

// Removes the descendants of entry, deepest first.
function removeDescendants(entry) {
    tooltipEntries
        .filter(candidate => isDescendantOf(candidate, entry))
        .reverse()
        .forEach(child => removeTooltipEntry(child, false));
}

function removeTooltipEntry(entry, rescheduleParent) {
    removeDescendants(entry);

    clearTimeout(entry.closeTimer);
    closeBox(entry.popup, () => entry.popup.remove());
    entry.trigger.removeAttribute('aria-describedby');
    tooltipEntries = tooltipEntries.filter(candidate => candidate !== entry);

    if (rescheduleParent && entry.parent && tooltipEntries.includes(entry.parent)) {
        closeTooltip(entry.parent);
    }
}

function closeTooltip(entry) {
    clearTimeout(entry.closeTimer);
    entry.closeTimer = setTimeout(() => {
        const active = document.activeElement;
        if (entry.trigger.matches(':hover') || entry.popup.matches(':hover') ||
            active === entry.trigger || entry.popup.contains(active) || tooltipHasDescendant(entry)) {
            return;
        }
        if (tooltipEntries.includes(entry)) removeTooltipEntry(entry, true);
    }, CLOSE_DELAY);
}

function positionTooltip(popup, trigger) {
    const bounds = trigger.getBoundingClientRect();
    const padding = 8;
    const gap = 10;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const aboveSpace = Math.max(0, bounds.top - gap - padding);
    const belowSpace = Math.max(0, viewportHeight - bounds.bottom - gap - padding);
    const preferredSide = bounds.top < 140 ? 'bottom' : 'top';
    const preferredSpace = preferredSide === 'top' ? aboveSpace : belowSpace;
    const side = preferredSpace >= Math.min(420, viewportHeight * 0.6)
        ? preferredSide
        : (aboveSpace >= belowSpace ? 'top' : 'bottom');
    const sideSpace = side === 'top' ? aboveSpace : belowSpace;

    popup.style.maxHeight = `${Math.min(420, viewportHeight * 0.6, sideSpace)}px`;
    const popupBounds = popup.getBoundingClientRect();
    let left = bounds.left + (bounds.width - popupBounds.width) / 2;
    const top = side === 'top'
        ? bounds.top - popupBounds.height - gap
        : bounds.bottom + gap;

    left = Math.max(padding, Math.min(left, viewportWidth - popupBounds.width - padding));

    popup.style.left = `${left + window.scrollX}px`;
    popup.style.top = `${top + window.scrollY}px`;
}

// A close key (.close-key, buttons.css) for a popup's thick left border, named label for
// screen readers; the POI popup (pois.js) takes one too.
export function createCloseKey(label) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'close-key';
    key.setAttribute('aria-label', label);
    const icon = document.createElement('img');
    icon.src = CLOSE_ICON;
    icon.alt = '';
    key.append(icon);
    return key;
}

// Fills elements inside the tooltip whose class is a localization key (nested POI titles).
function localizeTooltipContent(popup) {
    if (!localizationData) return;

    popup.querySelectorAll('[class]').forEach(element => {
        const localizationKey = Array.from(element.classList)
            .find(className => Object.hasOwn(localizationData, className));
        if (!localizationKey) return;

        element.innerHTML = localizationData[localizationKey];
        formatLocalizationValue(localizationKey).then(value => {
            if (element.isConnected) element.innerHTML = value;
        }).catch(error => {
            console.error('Error formatting tooltip localization:', error);
        });
    });
}

function showTooltip(trigger) {
    clearTimeout(tooltipSwitchTimer);
    const existing = tooltipEntryFor(trigger);
    if (existing) {
        clearTimeout(existing.closeTimer);
        if (!existing.moved) positionTooltip(existing.popup, trigger);
        return;
    }

    // A trigger inside an open tooltip replaces that tooltip's children; any other
    // trigger replaces every open tooltip.
    const parent = tooltipParentFor(trigger);
    if (parent) {
        removeDescendants(parent);
    } else {
        tooltipEntries.slice().reverse().forEach(entry => removeTooltipEntry(entry, false));
    }

    // The popup, and in it its title, for a POI, the box its text scrolls in (tooltip.css) and
    // its close key.
    const popup = document.createElement('div');
    popup.id = `tooltip-popup-${++tooltipEntryId}`;
    popup.className = 'tooltip-popup';
    const text = document.createElement('div');
    text.className = 'tooltip-text';
    const tooltipValue = trigger.dataset.tooltip || '';
    const localizationKey = localizationData && Object.hasOwn(localizationData, tooltipValue)
        ? tooltipValue
        : null;
    text.innerHTML = localizationKey ? localizationData[localizationKey] : tooltipValue;
    const closeKey = createCloseKey('Close tooltip');
    popup.append(text, closeKey);
    const poiId = localizationKey?.endsWith('-desc') ? localizationKey.slice(0, -'-desc'.length) : null;
    if (poiId && Object.hasOwn(localizationData, poiId)) popup.prepend(poiTitle(poiId));
    popup.setAttribute('role', 'tooltip');
    // Focusable, but not with the Tab key: pressing it takes the focus off its trigger and
    // into it, rather than onto the page, which would close it.
    popup.tabIndex = -1;

    // moved: dragged off the spot positionTooltip() gave it, which it then keeps.
    const entry = { trigger, popup, parent, closeTimer: null, moved: false };
    // The close key closes it there and then, with the tooltips opened from it; its
    // trigger keeps the focus it may have, without opening it again.
    closeKey.addEventListener('click', () => removeTooltipEntry(entry, true));
    popup.addEventListener('pointerenter', () => {
        clearTimeout(entry.closeTimer);
        clearTimeout(tooltipSwitchTimer);
    });
    popup.addEventListener('pointerleave', () => closeTooltip(entry));
    makeDraggable(popup, popup, {
        skip: event => pressesControl(event, popup),
        // It lies on the page, so the page's scroll is added to the screen's left and top.
        onMove: (left, top) => {
            entry.moved = true;
            const { x, y } = withinScreen(popup, left, top);
            // Rounded down, like withinScreen() at the edges, as the scroll can be a
            // fraction of a px.
            popup.style.left = `${Math.floor(x + window.scrollX)}px`;
            popup.style.top = `${Math.floor(y + window.scrollY)}px`;
        }
    });

    // On top of the floating boxes, and from then on brought up with the box its trigger
    // lies in, such as a window or the tooltip it nests in (front.js).
    document.body.appendChild(popup);
    bringToFront(popup, floatingBoxOf(trigger));
    trigger.setAttribute('aria-describedby', popup.id);
    tooltipEntries.push(entry);
    positionTooltip(popup, trigger);

    function finishTooltipContent() {
        if (!popup.isConnected) return;
        localizeTooltipContent(popup);
        if (!entry.moved) positionTooltip(popup, trigger);
    }

    if (localizationKey) {
        formatLocalizationValue(localizationKey).then(value => {
            if (popup.isConnected) text.innerHTML = value;
            finishTooltipContent();
        }).catch(error => {
            console.error('Error formatting tooltip localization:', error);
        });
    } else {
        finishTooltipContent();
    }
}

function onTriggerEnter(trigger) {
    const existing = tooltipEntryFor(trigger);
    if (existing) {
        clearTimeout(existing.closeTimer);
        return;
    }

    if (tooltipEntries.length) {
        clearTimeout(tooltipSwitchTimer);
        tooltipSwitchTrigger = trigger;
        tooltipSwitchTimer = setTimeout(() => {
            if (trigger.matches(':hover')) showTooltip(trigger);
        }, SWITCH_DELAY);
    } else {
        showTooltip(trigger);
    }
}

function onTriggerLeave(trigger) {
    if (tooltipSwitchTrigger === trigger) {
        clearTimeout(tooltipSwitchTimer);
        tooltipSwitchTrigger = null;
    }
    const entry = tooltipEntryFor(trigger);
    if (entry) closeTooltip(entry);
}

function triggerFrom(node) {
    return node instanceof Element ? node.closest(TRIGGER_SELECTOR) : null;
}

// pointerover/pointerout bubble, unlike pointerenter/pointerleave. Moves between a
// trigger and its own children are ignored, so each fires once per trigger.
document.addEventListener('pointerover', event => {
    const trigger = triggerFrom(event.target);
    if (trigger && !trigger.contains(event.relatedTarget)) onTriggerEnter(trigger);
});
document.addEventListener('pointerout', event => {
    const trigger = triggerFrom(event.target);
    if (trigger && !trigger.contains(event.relatedTarget)) onTriggerLeave(trigger);
});
document.addEventListener('focusin', event => {
    const trigger = triggerFrom(event.target);
    if (trigger) showTooltip(trigger);
});
document.addEventListener('focusout', event => {
    const trigger = triggerFrom(event.target);
    const entry = trigger && tooltipEntryFor(trigger);
    if (entry) closeTooltip(entry);
    // The focus leaving a tooltip it was in (pressed, or one of its links). closeTooltip()
    // keeps it open if the focus only moved within it.
    const holder = tooltipEntries.find(candidate => candidate.popup.contains(event.target));
    if (holder) closeTooltip(holder);
});

