// flow.js - What moves something, and what it moves, drawn as Democracy 4 draws its web of causes,
// so no words need to say which is which: its icon in the middle, with links that run into it and
// out of it, each from a chip, or to one, that names what is at its other end (flow). The fact
// sheets (factsheet.js) draw one for all that opens there, and the market window one for what pushes
// what on the market (feed-links.js). factsheet.css has their look.
import { element, iconImage } from './elements.js';
import { lightOwn } from './own-bloc.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { appendSvg } from './svg.js';

// A push at least this big gets a double arrow.
const STRONG_PUSH = 0.15;
// The links (flowArm) are drawn in units of their own, which factsheet.css stretches to the room
// they have: how wide they are, how tall a row is, and at the hub, how far apart they end, in rows,
// and the most rows all of them take there.
const LINK_WIDTH = 100;
const LINK_ROW = 20;
const LINK_GAP = 0.3;
const HUB_ROWS = 1.4;

// ----------------------------------------------------------------- chips

// An arrow for the way a push goes, up or down, doubled when that is far (STRONG_PUSH).
export const arrowsOf = push => (push > 0 ? '↑' : '↓').repeat(Math.abs(push) >= STRONG_PUSH ? 2 : 1);

// A chip: the icon and name of what is at a push's other end, in the color of what the push means:
// good news, bad news, or neither; and after its name, quieter, another icon, where the first does not
// say it all (beside, a mark of game-news.js): of what there is of it, such as an iggy's approval or its
// clout, or of whose it is, such as a statute's holder. title: its tooltip, if it has one. It is a key
// where a press on it opens what it names (open).
function chipOf({ key, icon, name, beside, title, tone, open }, ...rest) {
    const chip = element(open ? 'button' : 'span', `factsheet-chip icon-name is-${tone}${open ? ' btn-plain' : ''}`);
    const mark = beside ? [element('span', 'factsheet-beside', beside)] : [];
    chip.append(iconImage(icon), element('span', 'factsheet-chip-name', name), ...mark, ...rest);
    if (title) chip.title = title;
    if (!open) return chip;
    chip.type = 'button';
    if (key) chip.dataset.focusKey = `chip:${key}`;
    chip.addEventListener('click', open);
    return chip;
}

// One with the push's arrow (arrowsOf).
export const effectChip = item => chipOf(item, element('span', '', arrowsOf(item.push)));

// One with a figure, how far it pushes, or what it brings, and the past of that, if it has one of
// its own. itemKey: the item of a feed that it names, if it does: the player's bloc is lit among them,
// as everywhere (own-bloc.js).
export function figureChip(item) {
    const { figure, past = null, itemKey = null, tone } = item;
    const chip = chipOf(item, element('span', 'factsheet-chip-figure', figure));
    if (past) updateSparkline(createSparkline(chip), past, tone !== 'negative');
    if (itemKey) {
        chip.dataset.itemKey = itemKey;
        lightOwn(chip);
    }
    return chip;
}

// The good news first and the bad news last, so in an arm of a flow the links of a color run
// side by side, and the strongest first in each.
const TONES = ['positive', 'neutrale', 'negative'];
const inOrder = pushes => pushes.slice().sort((a, b) => TONES.indexOf(a.tone) - TONES.indexOf(b.tone) || Math.abs(b.push) - Math.abs(a.push));

// Chips in a list, a row each (chip). label: what it holds, in words, for a screen reader.
function chipList(className, pushes, label, chip) {
    const list = element('div', className);
    list.setAttribute('role', 'list');
    list.setAttribute('aria-label', label);
    list.append(...pushes.map(item => {
        const row = element('div');
        row.setAttribute('role', 'listitem');
        row.append(chip(item));
        return row;
    }));
    return list;
}

// Pushes there is nothing of now, such as those of the policies and the claims not in force: a chip
// each, in the order of an arm of a flow, but with no links, as those are what pushes.
export const unlinked = (pushes, label) => chipList('factsheet-unlinked', inOrder(pushes), label, effectChip);

// ----------------------------------------------------------------- flows

// One arm of a flow (flow), on the side "left" or "right" of its hub: a chip a row (chip),
// and a link from each to the hub, or from the hub to each, which gather there. A link is as
// thick as its push is strong, in its color, and pulses run down it the way it pushes, as
// bright as there is of it now: its own level, or the flow's (factsheet.css). into: whether
// the arm pushes into the hub, or out of it; label: what it holds, in words, for a screen
// reader; isSteady: whether its pushes keep the order they come in, whichever way each goes, or
// else are put in one (inOrder). An arm with nothing to show stays empty.
function flowArm(side, { pushes, into = false, label, isSteady = false }, chip) {
    const arm = element('div', `factsheet-flow-arm is-${side} ${into ? 'is-in' : 'is-out'}`);
    if (!pushes.length) return arm;
    const items = isSteady ? pushes : inOrder(pushes);
    const names = chipList('factsheet-flow-names', items, label, chip);
    const links = element('div', 'factsheet-flow-links');
    links.setAttribute('aria-hidden', 'true');
    const height = items.length * LINK_ROW;
    const svg = appendSvg(links, 'svg', { viewBox: `0 0 ${LINK_WIDTH} ${height}`, preserveAspectRatio: 'none' });
    const gap = Math.min(LINK_GAP, HUB_ROWS / items.length) * LINK_ROW;
    const [atName, atHub] = side === 'left' ? [0, LINK_WIDTH] : [LINK_WIDTH, 0];
    items.forEach((item, index) => {
        const ends = [[atName, (index + 0.5) * LINK_ROW], [atHub, height / 2 + (index - (items.length - 1) / 2) * gap]];
        const [[fromX, fromY], [toX, toY]] = into ? ends : ends.reverse();
        const path = `M${fromX},${fromY} C${LINK_WIDTH / 2},${fromY} ${LINK_WIDTH / 2},${toY} ${toX},${toY}`;
        const link = appendSvg(svg, 'g', { class: `is-${item.tone}` });
        link.style.setProperty('--index', String(index));
        link.style.setProperty('--push', Math.abs(item.push).toFixed(3));
        if (item.key) link.dataset.key = item.key;
        if (item.level !== undefined) link.style.setProperty('--flow-level', item.level.toFixed(3));
        appendSvg(link, 'path', { d: path });
        appendSvg(link, 'path', { class: 'factsheet-pulse', d: path });
    });
    arm.append(...(side === 'left' ? [names, links] : [links, names]));
    return arm;
}

// A flow: its icon in the middle, the hub, and an arm on each side (flowArm). level: how much of it
// there is now, from 0 to 1. chip: what makes the chips; sum: what goes under the icon, if anything,
// such as what the links come to together.
export function flow(icon, level, left, right, { className = '', chip = effectChip, sum = null } = {}) {
    const node = element('div', `factsheet-flow ${className}`.trim());
    node.style.setProperty('--flow-level', String(level));
    node.append(flowArm('left', left, chip), iconImage(icon, 'factsheet-flow-hub'), flowArm('right', right, chip));
    if (sum) node.append(sum);
    return node;
}

