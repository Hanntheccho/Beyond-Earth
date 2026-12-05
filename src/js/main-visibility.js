// main-visibility.js - Hides or shows the page content (the view windows),
// leaving the globe on its own; view-toggle.js and globe-markers-link.js bring the
// content back. Each window keeps its own place and open or closed state meanwhile. The
// ticker sits outside <main>, so it stays on screen.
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

