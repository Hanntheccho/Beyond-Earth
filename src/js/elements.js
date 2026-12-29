// elements.js - What the scripts that draw the panels are built from: an element with a text
// in the game's words, a name after its icon, the title bar, and what a line of a list opens
// under it. The fact sheets (factsheet.js) are made of them, the ledgers' rows open what they
// do with them too (ledger.js), and the POIs' popups and tooltips take their titles from here
// (poi-data.js).
import { iconText, plainText } from './game-news.js';
import { openUnder, scrollerOf, unfold } from './unfold.js';

// An element, with its class and its text, in which political capital goes by its icon
// (CAPITAL, iconText in game-news.js).
export function element(tag, className = '', text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.append(...iconText(text));
    return node;
}

// An icon's image, which says nothing of itself: the name it goes with does.
export function iconImage(icon, className = '') {
    const image = element('img', className);
    image.src = icon;
    image.alt = '';
    return image;
}

// A side key (.side-key, buttons.css), in the thick left border of a window or a popup: its icon
// alone, with its name for a tooltip. isBare: the icon has no frame of its own.
export function sideKey(name, icon, press, { isBare = false } = {}) {
    const node = element('button', 'side-key');
    node.type = 'button';
    node.title = name;
    node.setAttribute('aria-label', name);
    node.append(iconImage(icon, isBare ? 'is-bare' : ''));
    node.addEventListener('click', press);
    return node;
}

// The one that goes back to where a sheet was (factsheet.js), there only while it can.
export function backKey(press) {
    const node = sideKey('Back to where you were', 'assets/btn/back.svg', press);
    node.classList.add('is-back');
    node.hidden = true;
    return node;
}

// The nodes of a line made of parts, each { text, className }, in the color of what it means,
// if it has one.
export const partNodes = parts => parts.flatMap(({ text, className }) => (className ? [element('span', className, text)] : iconText(text)));

// What comes after an icon, on its line (.icon-name, base.css).
export function iconed(icon, content, className = '') {
    const node = element('span', `icon-name ${className}`.trim());
    node.append(iconImage(icon), content);
    return node;
}

// A title bar (layout.css), the one every panel and popup has: its name, a heading, after its
// icon, if it has one, and at its end what it has to say at a glance (info), if anything, as
// titleInfo makes it. title: the name's native tooltip. isTitle: the name of all that follows,
// such as a bloc's.
export function titleBar(name, { icon = '', info = null, title = '', isTitle = false } = {}) {
    const bar = element('div', `title-bar${isTitle ? ' is-title' : ''}`);
    const heading = icon ? iconed(icon, name, 'title-bar-name') : element('span', 'title-bar-name', name);
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', isTitle ? '2' : '3');
    if (title) heading.title = plainText(title);
    bar.append(heading);
    const end = titleInfo(info);
    if (end.hasChildNodes()) bar.append(end);
    return bar;
}

// What is open under a line in each window, by what the window keeps of it (openDetails); and what
// opens each thing there, by its id (openById).
const openIn = new WeakMap();
const openers = new WeakMap();

// What a press opens under a line of a list, an entry, a stat, the affys' strip or a ledger's row, or
// over the goals' strip, which stays at the foot of what it is in: a box across the list, filled the
// first time it opens, and kept open across renders while openDetails holds its id. It is the same
// wherever it is pressed, on its line or on a tile that stands for it: one is open at a time in a
// window, so it shuts the one before it, and it comes into sight with its line, all easing
// (unfold.js). onToggle hears whether it is open. refresh() fills it anew, for a line that stays as
// what it is of changes; a shut one, as it opens next, so one that is still easing shut keeps what it
// had.
export function detailsOf(id, openDetails, line, fill, onToggle) {
    const box = element('div', 'factsheet-details');
    const body = element('div', 'factsheet-details-body');
    box.append(body);
    let isOpen = openDetails.has(id);
    let isDue = true;
    const refresh = () => {
        isDue = !isOpen;
        if (isOpen || box.hidden) body.replaceChildren(...(isOpen ? fill() : []));
    };
    const set = shown => {
        isOpen = shown;
        if (isOpen && isDue) refresh();
        if (isOpen) openDetails.add(id);
        else openDetails.delete(id);
        if (isOpen) openIn.set(openDetails, { id, line, box, shut: () => set(false) });
        else if (openIn.get(openDetails)?.box === box) openIn.delete(openDetails);
        onToggle(isOpen);
    };
    const show = at => {
        const before = isOpen ? null : openIn.get(openDetails);
        before?.shut();
        set(true);
        openUnder(line, box, before ? [before.box] : [], at);
    };
    const open = () => {
        if (!isOpen) show();
    };
    const toggle = () => {
        if (!isOpen) {
            open();
            return;
        }
        set(false);
        unfold(box, false);
    };
    box.hidden = !isOpen;
    set(isOpen);
    if (!openers.has(openDetails)) openers.set(openDetails, new Map());
    openers.get(openDetails).set(id, at => {
        if (box.isConnected) show(at);
        return box.isConnected;
    });
    return { box, open, toggle, refresh };
}

// Opens what a window has under the line of an id, as a press on that line would, or if it is open
// already, only brings it into sight. at: how far down the box it scrolls in its line is to end up,
// if that is known. Returns whether the window has it, as it may have gone since, like a situation
// that has ended.
export const openById = (openDetails, id, at) => openers.get(openDetails)?.get(id)?.(at) ?? false;

// What is open in a window: its id, its section, and how far down the box it scrolls in its line is
// (at), for openById to bring it back there; or nothing, as while its section is folded away.
export function openNow(openDetails) {
    const { id, line } = openIn.get(openDetails) ?? {};
    if (!line?.offsetParent) return {};
    const at = line.getBoundingClientRect().top - scrollerOf(line).getBoundingClientRect().top;
    return { id, section: line.closest('[data-section]')?.dataset.section, at };
}

// Shuts what is open in a window, if anything.
export function shutOpen(openDetails) {
    const open = openIn.get(openDetails);
    if (!open) return;
    open.shut();
    unfold(open.box, false);
}

// Puts nodes in host, in order: what is not among them leaves, what is in its place already
// is left alone, and the rest goes in around it.
export function placeNodes(host, nodes) {
    const keep = new Set(nodes);
    [...host.children].forEach(child => {
        if (!keep.has(child)) child.remove();
    });
    let next = host.firstElementChild;
    nodes.forEach(node => {
        if (node === next) {
            next = next.nextElementSibling;
            return;
        }
        host.insertBefore(node, next);
    });
}

// What a title bar says at its end: a text, or parts, each a text, { text, className } in the
// color of what it means, or a node, with a dot between them; the parts with nothing to say
// (null) are left out.
export function titleInfo(info) {
    const end = element('span', 'title-bar-info');
    [info].flat().filter(Boolean).forEach((part, index) => {
        if (index) end.append(element('span', 'title-bar-dot', ' · '));
        if (part instanceof Node) end.append(part);
        else end.append(typeof part === 'string' ? element('span', '', part) : element('span', part.className ?? '', part.text));
    });
    return end;
}

