// meter.js - Meters (.meter, base.css): how much there is of something, from 0 to 1, as a
// thin track filled that far, with marks standing on it: at a line to cross, if there is one,
// and where it is heading, if anywhere. The same along the foot of a gauge (gauges.js) and in
// the entries of the fact sheets (factsheet.js), which only say where it goes.
const TONES = ['positive', 'negative', 'neutrale'];

// Colors a node by a tone (numbers.js toneOf): is-positive, is-negative or is-neutrale, or
// none of them without one.
export const paint = (node, tone) => TONES.forEach(name => node.classList.toggle(`is-${name}`, name === tone));

const share = value => Math.min(1, Math.max(0, value)).toFixed(3);

// A meter: { node, fill }, its element and what fills it anew; className: the class that says
// where it goes, and is-signed for one that shows how far something moved, which is filled from its
// middle, to the right for a rise and to the left for a fall. fill() takes, each one but the level left out for what it goes without, and
// returns the element:
//   level     how full it is, from 0 to 1
//   tone      what colors it, "positive", "negative" or "neutrale"; the text color without one
//   line      the level a mark stands at in the text color, such as where a situation begins,
//             or the share of the vote an election takes
//   heading   where it is heading, { level, tone }: the level its mark stands at, and what
//             getting there means, which colors the mark and the way to it
export function createMeter(className = '') {
    const node = document.createElement('span');
    node.className = `meter ${className}`.trim();
    node.setAttribute('aria-hidden', 'true');
    const track = document.createElement('span');
    track.className = 'meter-track';
    node.append(track);

    function fill({ level, tone = '', line = null, heading = null }) {
        paint(node, tone);
        node.style.setProperty('--level', share(level));
        node.classList.toggle('has-line', line !== null);
        if (line !== null) node.style.setProperty('--line', share(line));
        node.classList.toggle('has-heading', heading !== null);
        if (heading) {
            node.style.setProperty('--heading', share(heading.level));
            node.style.setProperty('--heading-color', `var(--clr-${heading.tone})`);
        }
        return node;
    }
    return { node, fill };
}

