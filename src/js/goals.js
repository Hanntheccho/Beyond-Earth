// goals.js - The goals of a game with a bloc (data/model/blocs.json goals, world.js goalsOf), as
// the page shows them (.goals, goals.css), in the bloc's popup, right over the key that plays it
// (pois.js): a strip (strip.js) with a tile for each, the easiest first, by the icon of how hard it
// is and in red, the deeper the harder. A press on one opens the box of its goal, as on any other
// tile (elements.js detailsOf): its name in a title bar, its line, and all that it takes, a line
// each, in green what is so already. The box opens over the strip, not under it, as the strip lies at
// the foot of the popup, and so stays where it was pressed.
// A tile fills up in green along its foot over the turns that its goal has held, and is lit in green
// once that is won. The bloc played shows how it stands, and any other how a game with it would start.
import { countdown } from './countdown.js';
import { detailsOf, element, partNodes, titleBar } from './elements.js';
import { formatMoney, formatTurnDate, goalIcon, iconMark, keyMark, numberIcon, plainText, regimeMark, turnsText, waitParts, watchedMark } from './game-news.js';
import { percent } from './numbers.js';
import { stripPart } from './strip.js';
import { DIFFICULTIES, PALACE } from '../engine/model.js';
import { claimWait, goalsOf } from '../engine/world.js';

const DIFFICULTY_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard', veryHard: 'Very hard' };
// What a goal has of a situation, by the sign of how that is to stand (.factsheet-sign has them in
// color): a good one in force, or a crisis on its way out.
const SIGNS = { inForce: 'assets/interface/boon-active.svg', over: 'assets/interface/warning-easing.svg' };

// Whether the bloc shows as it stands in the game played, rather than as a game with it would start,
// as all of them do while the player is choosing one.
const isPlayed = (game, blocKey) => blocKey === game.world.blocKey && !game.isChoosing;

// The number that decides a condition: { key, isAbove, line, level }, with isAbove whether its key has
// to be above the line, rather than below it. A situation goes by the key it watches: until it is as
// the goal has it, by the line that gets it there, and from then on, by the one that would undo it.
// Null for a condition with no such number, as a claim or a policy's.
function numberOf({ model }, bloc, { key, rises, line }, isMet) {
    const situation = model.situationById.get(key);
    if (situation) {
        return {
            key: situation.key, isAbove: rises === situation.rises, level: bloc.values[situation.key],
            line: rises === isMet ? situation.ends : situation.line
        };
    }
    return model.claimById.has(key) || key === 'debt' ? null : { key, isAbove: rises, line, level: bloc.values[key] };
}

// What a condition takes, as parts of a line (partNodes, elements.js): what has to be so, and until
// it is, what that hangs on, with where it stands.
function takeParts(game, blocKey, bloc, condition, isMet) {
    const { model } = game;
    const { key, rises } = condition;
    const stands = isPlayed(game, blocKey) ? 'now' : isMet ? 'at' : 'from';
    if (key === 'debt') {
        const debt = bloc.reserves < 0 ? `, ${stands} ${formatMoney(game, blocKey, -bloc.reserves)}` : '';
        return [{ text: `${iconMark(numberIcon('reserves'))}\u00a0No debt${debt}` }];
    }
    const claim = model.claimById.get(key);
    if (claim) {
        const name = claim.statute === PALACE ? regimeMark(model, key) : keyMark(game, blocKey, key);
        const law = bloc.laws.find(item => item.to === key);
        const wait = claimWait(bloc, model, key);
        if (isMet) return [{ text: name }];
        if (law) return [{ text: `${name}: it comes to the vote in ${turnsText(law.turnsLeft)}` }];
        if (wait.turns) return [{ text: `${name}: ` }, ...waitParts(game, blocKey, bloc, claim, wait)];
        return [{ text: `${name}: it can be put to the vote in ${keyMark(game, blocKey, claim.statute)}` }];
    }
    const { key: watched, isAbove, line, level } = numberOf(game, bloc, condition, isMet);
    const number = `${watchedMark(game, blocKey, watched)} ${isAbove ? 'above' : 'below'} ${percent(line)}, ${stands} ${percent(level)}`;
    const situation = model.situationById.get(key);
    if (!situation) return [{ text: number }];
    return [{ text: `${iconMark(rises ? SIGNS.inForce : SIGNS.over)}\u00a0${situation.name}${rises ? '' : ' over'}: ${number}` }];
}

// How long a goal has to hold yet, at the end of its title: all the turns it takes, or while it
// holds, the ones left, a triangle each; or the date it was won.
function standing({ model }, { held, won, met }) {
    const { hold } = model.rules.goals;
    if (won !== null) return { info: { text: formatTurnDate(model, won), className: 'is-positive' }, words: `won ${formatTurnDate(model, won)}` };
    if (held && met.every(Boolean)) return { info: countdown(hold - held, 'is-positive'), words: `held for ${held} of ${turnsText(hold)}` };
    return { info: turnsText(hold), words: `has to hold for ${turnsText(hold)}` };
}

// Fills host with the goals of a game with the bloc blocKey, or hides it for one with none, and keeps
// the focus on the tile that had it. openDetails: what is open there (detailsOf), which stays so from
// one fill to the next, and by which another part of the page can open one (openById, elements.js).
export function renderGoals(host, game, blocKey, openDetails) {
    const { model } = game;
    const bloc = isPlayed(game, blocKey) ? game.world.bloc : game.starts.get(blocKey);
    const goals = bloc ? goalsOf(bloc, model) : [];
    const focused = host.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
    const strip = element('div', 'factsheet-strip');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'Goals');
    const boxes = goals.map(stands => {
        const { goal, held, won, met } = stands;
        const { info, words } = standing(game, stands);
        const icon = goalIcon(goal.difficulty);
        const takes = goal.when.map((condition, index) => takeParts(game, blocKey, bloc, condition, met[index]));
        const tile = element('button', `goals-tile btn-plain is-${goal.difficulty}`);
        tile.type = 'button';
        tile.dataset.focusKey = `details:${goal.id}`;
        stripPart(tile, icon, {
            share: 1 / goals.length,
            depth: won === null ? DIFFICULTIES.indexOf(goal.difficulty) / (DIFFICULTIES.length - 1) : 1,
            tone: won === null ? 'negative' : 'positive',
            title: plainText([
                `${goal.name}, ${DIFFICULTY_NAMES[goal.difficulty].toLowerCase()}: ${words}`,
                ...takes.map(parts => parts.map(({ text }) => text).join('').trim())
            ].join('\n'))
        });
        tile.setAttribute('aria-label', tile.title);
        if (won === null && held) {
            const bar = element('span', 'goals-tile-held');
            bar.style.setProperty('--held', String(held / model.rules.goals.hold));
            tile.append(bar);
        }
        strip.append(tile);
        const details = detailsOf(goal.id, openDetails, strip, () => {
            const title = titleBar(goal.name, { icon, info, title: DIFFICULTY_NAMES[goal.difficulty] });
            title.querySelector('.title-bar-info').title = plainText(words);
            const list = element('div', 'goals-takes');
            list.append(...takes.map((parts, index) => {
                const line = element('p', met[index] ? 'is-positive' : '');
                line.append(...partNodes(parts));
                return line;
            }));
            return [title, element('p', 'goals-line', goal.desc), list];
        }, shown => {
            tile.setAttribute('aria-expanded', String(shown));
            tile.classList.toggle('is-open', shown);
        });
        tile.addEventListener('click', () => details.toggle());
        return details.box;
    });
    host.classList.add('factsheet', 'goals');
    host.hidden = !goals.length;
    host.replaceChildren(...boxes, strip);
    if (focused) host.querySelector(`[data-focus-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

