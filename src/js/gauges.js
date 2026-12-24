// gauges.js - Gauges (.gauge, gauges.css): one of a bloc's numbers at a glance, the same in
// the top bar (top-bar.js) and in the fact sheets (factsheet.js): its icon if it has one,
// its value with its unit and how far it moves, over its name, a sparkline of its past if
// it is given one, and a meter along its foot, with a mark where it is heading, if anywhere.
// A gauge that does something when pressed is a key.
import { createSparkline, updateSparkline } from './sparkline.js';

const TONES = ['positive', 'negative', 'neutrale'];
const paint = (node, tone) => TONES.forEach(name => node.classList.toggle(`is-${name}`, name === tone));

// A gauge: { node, fill }, its element and what fills it anew. options:
//   icon      its icon's path, if any
//   label     its name, which fill can change
//   title     its tooltip
//   press     what a press on it runs, if anything, which makes the gauge a key; and does,
//             what that does, in words, for a screen reader
// fill() takes, each one left out for what the gauge goes without:
//   label     its name anew
//   value     its value, as text, and unit, after it
//   change    how far it moves, as text; tone, "positive", "negative" or "neutrale", the
//             color of that, its sign's by default; and per, over what, for a screen reader
//   level     how full its meter is, from 0 to 1; nature, the tone of having more of it,
//             which colors the meter (the text color without one)
//   heading   where it is heading, if anywhere, { value, level, tone }: as text, for a screen
//             reader, as the level its mark stands at on the meter, and what getting there
//             means, which colors the mark and the way to it
//   state     "positive" or "negative" for good or bad news as it stands, such as money
//             that comes in or a debt, which colors its value and its meter
//   history   its past, oldest first, for its sparkline; trend, the sparkline's tone
export function createGauge({ icon = '', label = '', title = '', does = '', press = null }) {
    const span = (className, text = '') => {
        const node = document.createElement('span');
        node.className = className;
        node.textContent = text;
        return node;
    };
    const node = document.createElement(press ? 'button' : 'div');
    node.className = press ? 'gauge btn-plain' : 'gauge';
    if (press) {
        node.type = 'button';
        node.addEventListener('click', () => press());
    }
    if (title) node.title = title;
    if (icon) {
        const image = document.createElement('img');
        image.src = icon;
        image.alt = '';
        node.append(image);
    }
    const figures = span('gauge-figures');
    const [valueEl, unitEl, changeEl] = ['gauge-value', 'gauge-unit', 'gauge-change'].map(name => span(name));
    figures.append(valueEl, ' ', unitEl, ' ', changeEl);
    const labelEl = span('gauge-label', label);
    node.append(figures, labelEl);
    let meter = null;
    let mark = null;
    let spark = null;

    function fill({ label: name, value, unit = '', change = '', tone, per = '', level = null, nature = '', heading = null, state = '', history = null, trend = 'neutrale' }) {
        if (name !== undefined) labelEl.textContent = name;
        valueEl.textContent = value;
        unitEl.textContent = unit;
        changeEl.textContent = change;
        paint(valueEl, state);
        paint(changeEl, tone ?? (change.startsWith('+') ? 'positive' : change.startsWith('-') ? 'negative' : 'neutrale'));
        if (level !== null) {
            if (!meter) {
                meter = span('gauge-meter meter');
                meter.setAttribute('aria-hidden', 'true');
                node.append(meter);
            }
            meter.style.setProperty('--level', Math.min(1, Math.max(0, level)).toFixed(3));
            paint(meter, state || nature);
            meter.classList.toggle('has-heading', Boolean(heading));
            if (heading) {
                meter.style.setProperty('--heading', heading.level.toFixed(3));
                meter.style.setProperty('--heading-color', `var(--clr-${heading.tone})`);
                if (!mark) {
                    mark = span('gauge-heading');
                    mark.setAttribute('aria-hidden', 'true');
                    node.append(mark);
                }
                mark.style.setProperty('--heading', heading.level.toFixed(3));
                paint(mark, heading.tone);
            }
            if (mark) mark.hidden = !heading;
        }
        if (history && history.length > 1) {
            spark ??= createSparkline(node, 'gauge-spark');
            updateSparkline(spark, history, trend === 'neutrale' ? null : trend === 'positive');
        }
        if (press) node.setAttribute('aria-label', `${labelEl.textContent}: ${value}${unit ? ` ${unit}` : ''}${change ? `, ${change} ${per}`.trimEnd() : ''}${heading ? `, heading for ${heading.value}` : ''}. ${does}`);
        return node;
    }
    return { node, fill };
}

