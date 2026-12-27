// way.js - The way back in a window, or in a popup, whose parts lead to one another: a fact
// sheet's (factsheet.js), and the market window's (feed-panels.js). A press that is about to
// lead elsewhere in it leaves the place it is at behind (leave): what is open there, if anything
// (openNow, elements.js), and how far it is scrolled. back() undoes the last of these: what was open
// then opens again, where it was on the screen, or if nothing was, what is open shuts, and it scrolls
// to where it was.
import { openById, openNow, shutOpen } from './elements.js';
import { motionPreference } from './motion.js';
import { scrollerOf } from './unfold.js';

// The way back in what host holds, which scrolls in its box (scrollerOf), and whose open details
// openDetails keeps (detailsOf, elements.js). options:
//   onWay(hasWay)    hears whether there is a way back, as that changes
//   levels()         what else makes a place what it is, if anything, such as the levels that the
//                    window's treemaps are at: a list, of the same things in the same order each time
//   prepare(place)   brings back what a place needs before what was open there can open, such as
//                    those levels, or a section that has been folded away since
export function createWay(host, openDetails, { onWay = () => {}, levels = () => [], prepare = () => {} } = {}) {
    // The places left behind, the last one last.
    const places = [];
    const tell = () => onWay(places.length > 0);
    const placeNow = () => ({ ...openNow(openDetails), top: scrollerOf(host)?.scrollTop ?? 0, levels: levels() });
    const isSame = (place, now) => place.id === now.id && Math.abs(place.top - now.top) < 1
        && place.levels.every((level, index) => level === now.levels[index]);
    const scrollTo = (top, isAtOnce = false) => scrollerOf(host)?.scrollTo({ top, behavior: isAtOnce || motionPreference.matches ? 'instant' : 'smooth' });

    function leave() {
        places.push(placeNow());
        tell();
    }
    // Drops the last places left that are no other than where it is now, as going back to them would
    // do nothing.
    function tidy() {
        const now = placeNow();
        while (places.length && isSame(places.at(-1), now)) places.pop();
        tell();
    }
    // Scrolls to where a section starts (data-section), or as far as there is to scroll. Returns
    // whether that is anywhere else than where it is.
    function goTo(section, isAtOnce) {
        const node = host.querySelector(`[data-section="${CSS.escape(section)}"]`);
        const box = scrollerOf(host);
        if (!node || !box) return false;
        const start = box.scrollTop + node.getBoundingClientRect().top - box.getBoundingClientRect().top;
        const top = Math.max(0, Math.min(start, box.scrollHeight - box.clientHeight));
        if (Math.abs(top - box.scrollTop) < 1) return false;
        scrollTo(top, isAtOnce);
        return true;
    }
    async function back() {
        tidy();
        const place = places.pop();
        tell();
        if (!place) return;
        await prepare(place);
        if (openById(openDetails, place.id, place.at)) return;
        shutOpen(openDetails);
        scrollTo(place.top);
    }
    function forget() {
        places.length = 0;
        tell();
    }
    return { leave, tidy, goTo, back, forget };
}

