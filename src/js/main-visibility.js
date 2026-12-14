// main-visibility.js - Hides or shows the page content (the quote, the view windows and
// the POI popup), leaving the globe on its own; view-toggle.js and pois.js bring it back.
// Each window, and the popup, keeps its own place and open state meanwhile. The ticker
// sits outside <main>, so it stays on screen.
const toggle = document.querySelector('.main-visibility-toggle');
const mainContent = document.getElementById('main-content');

// aria-expanded="false" on the toggle means the content is hidden.
export function isMainVisible() {
    return !toggle || toggle.getAttribute('aria-expanded') !== 'false';
}

export function setMainVisible(visible) {
    if (!toggle || !mainContent) return;
    mainContent.hidden = !visible;
    toggle.setAttribute('aria-expanded', String(visible));
    toggle.setAttribute('aria-label', visible ? 'Hide content' : 'Show content');
}

toggle?.addEventListener('click', () => setMainVisible(!isMainVisible()));

