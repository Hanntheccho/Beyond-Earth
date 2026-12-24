// elements.js - What the scripts that draw the panels are built from: an element with a text
// in the game's words, a name after its icon, the title bar, and what a line of a list opens
// under it. The fact sheets (factsheet.js) are made of them, the ledgers' rows open what they
// do with them too (ledger.js), and the POIs' popups and tooltips take their titles from here
// (poi-data.js).
import { iconText, plainText } from './game-news.js';
import { unfold } from './unfold.js';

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

// What a press on a line of a list opens under it, an entry's or a stat's in a fact sheet, or
// a ledger row's: a box across the list, filled the first time it opens, and kept open across
// renders while openDetails holds its id. It eases open and shut (unfold.js). onToggle hears
// whether it is open. refresh() fills it anew, for a line that stays as what it is of changes.
export function detailsOf(id, openDetails, fill, onToggle) {
    const box = element('div', 'factsheet-details');
    const body = element('div', 'factsheet-details-body');
    box.append(body);
    let isOpen = openDetails.has(id);
    const set = () => {
        if (isOpen && !body.hasChildNodes()) body.append(...fill());
        if (isOpen) openDetails.add(id);
        else openDetails.delete(id);
        onToggle(isOpen);
    };
    const turn = shown => {
        if (shown === isOpen) return;
        isOpen = shown;
        set();
        unfold(box, isOpen);
    };
    box.hidden = !isOpen;
    set();
    const refresh = () => body.replaceChildren(...(isOpen ? fill() : []));
    return { box, open: () => turn(true), toggle: () => turn(!isOpen), refresh };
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

