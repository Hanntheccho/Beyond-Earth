// section-keys.js - The keys down a window's thick left border (.side-keys, buttons.css), under its
// close key: one for each of the window's sections, by the icon of its title, which goes to it, lit
// while any of it is in sight, so the lit ones say what part of the page is on the screen; and last,
// the way back (way.js), while there is one. The government window (government.js) and the market
// window (feed-panels.js) have them.
import { backKey, element, sideKey } from './elements.js';

// How much of the window's foot, in percent, a section has to reach past to be in sight.
const EDGE = 5;

// Puts them on a window (view), whose sections, each { id, text, icon }, are the nodes in it named by
// their ids (data-section); show(id) goes to one, and back() is the way back. Returns follow(), which
// takes the sections as they are drawn now, one that is not there disabling its key, and
// setWay(hasWay).
export function mountSectionKeys(view, sections, { show, back }) {
    const body = view.querySelector('.view-window-body');
    const keys = new Map(sections.map(({ id, text, icon }) => [id, sideKey(text, icon, () => show(id), { isBare: true })]));
    const wayKey = backKey(back);
    const column = element('div', 'side-keys');
    column.setAttribute('role', 'group');
    column.setAttribute('aria-label', 'Sections');
    column.append(...keys.values(), wayKey);
    view.querySelector('.close-key').after(column);

    const watcher = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
        keys.get(target.dataset.section)?.classList.toggle('is-in-sight', isIntersecting);
    }), { root: body, rootMargin: `0px 0px -${EDGE}% 0px` });
    function follow() {
        watcher.disconnect();
        keys.forEach((key, id) => {
            const node = body.querySelector(`[data-section="${id}"]`);
            key.disabled = !node;
            if (node) watcher.observe(node);
            else key.classList.remove('is-in-sight');
        });
    }
    return { follow, setWay: hasWay => { wayKey.hidden = !hasWay; } };
}

