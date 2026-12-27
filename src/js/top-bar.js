// top-bar.js - The top bar (.top-bar in index.html, placed by top-bar.css): what the bloc
// the player governs has, docked to the top left corner of the screen as in a strategy
// game. First the bloc's name, and its regime and the coalition's leading iggy (the
// whole coalition in its title), over the bloc's icon (its POI's, data/pois.json), faint:
// the government window's key, which opens and closes it (view-toggle.js). Then its
// numbers, each a gauge (gauges.js) that opens the government window scrolled to the
// section explaining it (government.js showGovernmentSection):
//   capital     political capital, and what a turn adds;    the policies
//               its meter fills toward where it settles
//   reserves    money in hand, or the debt below zero, and  the budget
//               the balance per turn; its meter is the
//               debt's share of its limit
//   legitimacy  how firmly the coalition holds power, and   the iggys
//               how far that moved last turn
//   popularity  every iggy's approval, the vote, and how    the iggys
//               far that moved last turn; its meter has a
//               mark where it is heading (heading.js), and
//               where there are elections, one at the
//               share of the vote a win takes, short of
//               which the first is red
// What comes next (the date, the laws on their way, the election, a default, a revolt) is
// in the turn panel (turn.js). Once the government has fallen, the bar says when, in red.
// The regime and the iggy it names go with their icons before them (the marks,
// game-news.js), and its tooltips and what a screen reader hears say the names alone.
import { lastMove, subscribeGame } from './game.js';
import { describeFall, formatTurnDate, formatVote, iggyName, iconText, keyMark, moneyParts, numberIcon, plainText, regimeMark } from './game-news.js';
import { createGauge } from './gauges.js';
import { headingNote, headingOf } from './heading.js';
import { amountFormat, percent, points, signedFormat } from './numbers.js';
import { getPois } from './poi-data.js';
import { showGovernmentSection } from './government.js';
import { tweenFigures } from './tween.js';
import { budgetOf, capitalChangeOf, capitalTargetOf, cloutShares, voteNeeded } from '../engine/world.js';

const bar = document.querySelector('.top-bar');
const nameKey = bar?.querySelector('.top-bar-name');
const art = nameKey?.querySelector('img');
const title = nameKey?.querySelector('.top-bar-title');
const subtitle = nameKey?.querySelector('.top-bar-sub');

// The numbers' gauges, made once, in order.
const gauges = {
    capital: createGauge({
        label: 'Capital', icon: numberIcon('capital'),
        title: 'Political capital, spent to change policies and the coalition, and what a turn adds to it. Its meter fills toward where it settles at this income',
        does: 'Opens the policies', press: () => showGovernmentSection('policies')
    }),
    reserves: createGauge({
        label: 'Reserves', icon: numberIcon('reserves'),
        title: 'Money in hand, or the debt once it runs out, and what the budget adds or takes each turn. Its meter is the debt\'s share of the limit your government defaults at',
        does: 'Opens the budget', press: () => showGovernmentSection('budget')
    }),
    legitimacy: createGauge({
        label: 'Legitimacy', icon: numberIcon('legitimacy'),
        title: 'How firmly the coalition holds power, by its share of all clout and its own approval, and how far that moved last turn',
        does: 'Opens the iggys', press: () => showGovernmentSection('iggys')
    }),
    popularity: createGauge({
        label: 'Popularity', icon: numberIcon('popularity'),
        does: 'Opens the iggys', press: () => showGovernmentSection('iggys')
    })
};
bar?.querySelector('.top-bar-items')?.append(...Object.values(gauges).map(gauge => gauge.node));

// The coalition's leading iggy: the one in it with the most clout.
function leaderOf(bloc, model) {
    const shares = cloutShares(bloc, model);
    return bloc.government.reduce((best, id) => ((shares.get(id) ?? 0) > (shares.get(best) ?? 0) ? id : best), bloc.government[0]);
}

// The bloc whose icon lies behind the name.
let artFor = null;
async function showArt(blocKey) {
    if (artFor === blocKey || !art) return;
    artFor = blocKey;
    try {
        const poi = (await getPois()).find(entry => entry.dataKey === blocKey);
        if (!poi?.icon || artFor !== blocKey) return;
        art.src = poi.icon;
        art.hidden = false;
    } catch (error) {
        console.error('[Top bar] The POIs could not be read, so the bloc has no icon.', error);
    }
}

// Its numbers tween from one turn, or one move, to the next (tween.js).
// Without the name's two lines in index.html (validate.mjs warns), the bar stays empty.
if (title && subtitle) subscribeGame(game => tweenFigures(bar, game, () => show(game)));

function show(game) {
    const { model, world, blocNames } = game;
    const { blocKey, bloc } = world;
    const { values } = bloc;
    const name = blocNames.get(blocKey) ?? blocKey;
    const regime = model.regimeById.get(bloc.regime);
    const regimeName = regime?.name ?? bloc.regime;
    const fallen = Boolean(world.over);

    // How it fell is in the turn panel, the government window and the name's title.
    title.textContent = name;
    subtitle.replaceChildren(...iconText(fallen
        ? `Fallen, ${formatTurnDate(model, world.over.turn)}`
        : `${regimeMark(model, bloc.regime)} · ${keyMark(game, blocKey, leaderOf(bloc, model))}`));
    bar.classList.toggle('is-fallen', fallen);
    const about = fallen
        ? plainText(describeFall(game))
        : `${regimeName} · ${bloc.government.map(id => iggyName(game, blocKey, id)).join(', ')}`;
    nameKey.setAttribute('aria-label', `${name}, ${about}. Government window`);
    nameKey.title = `${name}: ${about}`;
    showArt(blocKey);

    // What a turn adds to the capital: its income, less the stances' upkeep and the waning.
    // Capital that never wanes settles nowhere, so its meter is full.
    const settles = capitalTargetOf(bloc, model) ?? bloc.capital;
    gauges.capital.fill({
        value: amountFormat.format(bloc.capital),
        change: signedFormat.format(capitalChangeOf(bloc, model)), per: 'a turn',
        level: bloc.capital > 0 ? bloc.capital / settles : 0
    });

    // The reserves, or below zero the debt, in red.
    const inDebt = bloc.reserves < 0;
    const { figure, unit } = moneyParts(game, blocKey, Math.abs(bloc.reserves));
    gauges.reserves.fill({
        label: inDebt ? 'Debt' : 'Reserves', value: figure, unit,
        change: moneyParts(game, blocKey, budgetOf(bloc, model).balance, true).figure, per: 'a turn',
        level: values.debt, state: inDebt ? 'negative' : ''
    });

    gauges.legitimacy.fill({
        value: percent(values.legitimacy), change: points(lastMove('legitimacy')), per: 'last turn', level: values.legitimacy
    });
    // Where there are elections, popularity is the vote: short of what a win takes, the next
    // election is lost.
    const least = voteNeeded(bloc, model);
    const votes = least !== null;
    const format = votes ? formatVote : percent;
    const heading = headingOf(game, 'popularity', { least, format });
    gauges.popularity.fill({
        value: format(values.popularity),
        change: points(lastMove('popularity')), per: 'last turn', level: values.popularity,
        line: least, heading,
        state: votes && values.popularity < least ? 'negative' : ''
    });
    gauges.popularity.key.title = plainText([
        `Every iggy's approval, weighted by clout, and how far it moved last turn${votes ? `. It is the vote: winning an election takes ${percent(least)}` : ''}`,
        headingNote(heading)
    ].filter(Boolean).join('\n'));
}

