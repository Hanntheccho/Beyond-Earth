# Draft: Votes

On hold since 2026-12-28, at the user's word. Nothing of this is in the game yet: it is for choosing from. The numbers come from a copy of the engine that votes this way, played by the same automated players as in [the policies' draft](draft-policies.md#a-little-of-everything), on 2026-12-28.

## How a vote works today

1. You move a policy into another step, or hand a statute over. The political capital is gone at once.
2. The law waits: one to six turns for a policy, six for a statute, twelve for The Palace. Meanwhile, each iggy's approval of you goes up or down a little, by what the law would do for it.
3. On its last turn, every iggy takes a stance from 0% to 100%: how much it approves of you, and up or down from there by what the law would do for it. The stances are averaged, each by its iggy's clout, and twice that for your partners.
4. That average makes one chance, a little lower for a government with little legitimacy, and one roll of it decides. An average of 40% passes about one time in ten, 50% one in two, and 60% nine in ten.

## What is wrong with it

- **Nothing to do.** You pay, you wait, and one roll decides.
- **For and against are one number.** An iggy that does not care counts as half for the law, so "nobody minds" and "half love it, half hate it" look the same.
- **It is about you, not about the law.** Whoever likes you votes for anything, so a popular government passes nearly everything. That is Democracy 4's voter, not Victoria 3's interest group.
- **Spending passes, and money does not.** At the start of a game, a new policy passes 81% of the time, a step more of what brings in money 42%, and ending a policy 22%.

## How Victoria 3 does it

[Since its version 1.3](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-80-law-enactment-and-revolution-clock-in-13), a law goes through three phases. At every check it can succeed and go on to the next, be debated, which brings an event with a choice, or stall, which can bring a setback. The third success passes it, and the third setback ends it for good. The chances come from who in the government is for the law and who is against it, each apart.

## The proposal: three steps, three setbacks

Every month, one iggy has the floor, each as likely as its weight.

| Who has the floor | What happens |
| --- | --- |
| One that is for the law | It goes a step ahead. The third step passes it. |
| One that is against it | A setback. The third setback ends it. |
| One with no side | A month of talk. |

So there is a chance to go on and a separate chance to fail, and the rest is time. The strip that a policy already has is all there is to read: its green is the chance of a step, its red the chance of a setback.

### Who is on which side

| The iggy | Its side |
| --- | --- |
| gains by the law | for it |
| loses by the law | against it |
| neither, and is your partner | for it: partners back their government, unless it hurts them |
| neither, and is loyal, or angry | for it, or against it, whatever it is |
| neither | none |

Its weight is its clout. A partner's counts for more the more legitimate the government is: twice as much at half, three times in full.

An iggy below 5% of the clout never has the floor. The user settled that for today's votes too: below the line, it has no vote, no place in the coalition, and no crisis or boom of its own. So bolstering one can bring it back to the table, and suppressing one can silence it.

### Two laws in the Union

| | For | No side | Against | Today | Then |
| --- | --- | --- | --- | --- | --- |
| Income Tax, to Household Tax | Joint Chiefs 38%, ARC 24% | 17% | District Cliques 10%, Strike Action 7%, Central Bureaus 4% | 7% | 89% |
| Embassies, to Letters | ARC 24%, Evangelical Fire 5%, District 8 Laboratories 3% | 30% | Joint Chiefs 38% | 55% | 42% |

The tax passes because it hurts neither partner. The embassies are in trouble because they hurt the bigger one. So who you govern with decides what you can do, which is the choice a coalition should be.

## What you can do while it lasts

1. **Stances**, as now: bolster and suppress, but in the strip itself, where the odds change as you press.
2. **Take the floor**, new: once for each law, for as much political capital as the law cost, this month's step is yours. Those against it take it badly.
3. **Withdraw it**, new: half of its capital back, before the last setback.
4. **Answer a debate**, new: a month of talk can bring a small dilemma about the law itself. Four to begin with, the names in brackets going by who is on which side:

| Debate | What happens | Your answers |
| --- | --- | --- |
| The Telephone Book | The (heaviest against) have had the floor since Tuesday. They are reading out the telephone book, and have reached the letter C. | Let Them Finish: two months of talk, and no setback in them. Cut the Lights: a step ahead, and they will not forget it. |
| One Small Word | The (heaviest against) would vote for the law with one small change. The change is the word "not". | Meet Them Halfway: they take no side, and the law goes only half as far. Keep Every Word: nothing changes, and they are angrier. |
| No Opinion | The (heaviest with no side) have no opinion on the law. They would like to know what one costs these days. | Buy One: money, and they are for it. Do Without: they are against it. |
| A Sunny Day | It is a sunny day, and your side of the chamber is empty. The other side has brought sandwiches. | Ring the Bell: political capital. Adjourn: a setback. |

## What it does to the game

The chance to pass at the start of a game, over the sixteen blocs:

| | Today | Then | With two stances | Taking the floor | Both |
| --- | --- | --- | --- | --- | --- |
| Bringing in a policy | 81% | 75% | 79% | 82% | 86% |
| Raising more money | 42% | 61% | 69% | 69% | 75% |
| Ending a policy | 22% | 56% | 61% | 65% | 69% |
| Handing a statute over | 30% | 48% | 54% | 60% | 65% |

A law takes four to five months on average, and never less than three.

Whole games, without the floor and the debates, which the automated players cannot use yet:

| Automated player | Today | Then |
| --- | --- | --- |
| Only first steps: lasts twenty years | 28% | 34% |
| Whole sliders: lasts twenty years | 34% | 25% |
| Set on a regime: gets it | 44% | 41% |
| Careless with money: lasts ten years | 41% | 42% |

So it moves power from the dice to the player, and leaves the game as hard as it is. The floor and the debates would make it a little easier, which is what their price is for.

## The regimes

| Regime | Its rule on votes |
| --- | --- |
| Stratocracy, Theocracy | Their orders still need no vote. |
| Technocracy | Nothing is left to luck: every month is a step ahead if more are for the law than against it, and a setback if not. |
| Partitocracy | All partners take the side of the strongest. |
| Bureaucracy | Half the political capital, and six steps and six setbacks. |

## What it takes

- **Engine:** a law keeps its steps and setbacks in place of the turns left, with one roll a month; the sides above; two new moves, the floor and the withdrawal; and the forecast, which has to count months of talk. Laws under way in a saved game would start again.
- **Interface:** three lamps ahead and three back by the strip, the same in the turn panel, and keys for the stances, the floor and the withdrawal.
- **Content:** the debates, the regimes' words, and the numbers in `rules.json`. The policies' and statutes' own `turns` go, but for a 0, which still means at once.

## To decide

1. **Three steps and three setbacks** (my pick), or one: whoever takes a side first decides. That is quicker, a month or so, but it is one roll again.
2. **Partners back you unless a law hurts them** (my pick), or only for what they gain, as in Victoria 3. Then a new policy passes 54% of the time and more money 34%, and a law takes most of a year, as so many have no side.
3. **Taking the floor**, at the law's own price (my pick), or not at all.
4. **The Palace** in three steps like the rest (my pick), or four. With four, the player set on a regime gets it in 34% of games, not 41%.
5. **The debates** with the rest, or later (my pick), once the votes themselves feel right.

Settled: no vote below 5% of the clout. At the start of a game, 8 of the 128 iggys are below the line, and it moves a law's chance by less than a point on average, but one suppression would push 25 more below it. That is no easy way: an automated player that silences every angry iggy it can does no better than one that does not.

Tried and not needed then: taxes with no vote at all, as Victoria 3 lets a government set how high they are. On today's votes, it made the easy way easier: 31% and 42% of games lasting twenty years, against 28% and 34%.

