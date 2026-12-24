// elements.js - What the scripts that draw the panels are built from: an element with a text
// in the game's words, a name after its icon, and the title bar. The fact sheets
// (factsheet.js) are made of them, and the POIs' popups and tooltips take their titles from
// here (poi-data.js).
import { iconText, plainText } from './game-news.js';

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

// A title bar (layout.css), the one every panel and popup has: its name, a heading, as text
// or as a node that says it, after its icon, if it has one, and at its end what it has to say
// at a glance (info), if anything: a text, or parts, each a text or { text, className } in the
// color of what it means, with a dot between them; the parts with nothing to say (null) are
// left out. start: a key at its start, such as a treemap's back key. title: the name's native
// tooltip. isTitle: the name of all that follows, such as a bloc's.
export function titleBar(name, { icon = '', info = null, start = null, title = '', isTitle = false } = {}) {
    const bar = element('div', `title-bar${isTitle ? ' is-title' : ''}`);
    const heading = icon ? iconed(icon, name, 'title-bar-name') : element('span', 'title-bar-name', name);
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', isTitle ? '2' : '3');
    if (title) heading.title = plainText(title);
    if (start) bar.append(start);
    bar.append(heading);
    const parts = [info].flat().filter(Boolean);
    if (parts.length) {
        const end = element('span', 'title-bar-info');
        parts.forEach((part, index) => {
            if (index) end.append(' · ');
            end.append(typeof part === 'string' ? element('span', '', part) : element('span', part.className ?? '', part.text));
        });
        bar.append(end);
    }
    return bar;
}

