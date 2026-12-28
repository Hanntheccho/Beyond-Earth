# Draft: New policies

These eight are in the game, and every name and number can still change. A ninth came later, Elections, with the regimes: it is in [their draft](draft-regimes.md#who-gets-a-vote). Two more, Embassies and Border Forts, came with Tension, and are in [its own](draft-tension.md), and the last two, War Bonds and Tariffs, for [the money](#money-and-who-pays-for-it). What each does exactly is in `data/model/policies.json` and `data/model/effects.json`, and their dilemmas are in `data/model/events.json`.

## Why these eight

Corporate Power, Separatism and the Biosphere had one policy each that improved them. The Bureaucrats had nothing worth fighting for, and the Technocrats nothing to fight against. So two of the new ones work against Corporate Power, three against Separatism and three for the Biosphere. Each iggy has one of them to fight for and one to fight against. None takes a movement's side, so they suit any bloc.

| Policy | Its steps | Good | Harm | Wanted by | Hated by |
| --- | --- | --- | --- | --- | --- |
| Nationalisation | Golden Shares, Key Industries, Command Economy | Corporate Power down | Economy down | Syndicates | Corporations |
| Civil Service | Entry Exams, Field Offices, Endless Forms | Corporate Power down, Authority up | Economy down | Bureaucrats | Armed Forces |
| Customs Union | Cheaper Tolls, Open Gates, Single Currency | Separatism down, Economy up | Corporate Power up | Corporations | Syndicates |
| Conscription | Volunteers, Draft Lottery, Everyone Serves | Separatism down, Public Order up | Economy down | Armed Forces | Displaced |
| Common Treasury | Road Money, Pooled Taxes, One Purse | Separatism down, Reconstruction up, Welfare up | Authority down | Regional Elites | Bureaucrats |
| Land Reform | Idle Fields, Broken Estates, Common Land | Biosphere up, Displacement down | Economy down, Public Order down | Displaced | Regional Elites |
| Rest Days | Quiet Days, Dark Weeks, Fallow Years | Biosphere up | Economy down | Faithful | Technocrats |
| Scrubber Towers | Test Towers, City Rings, Tower Forests | Biosphere up | Corporate Power up | Technocrats | Faithful |

All of them cost money every turn, the Common Treasury the most, and Land Reform and Rest Days the least.

## Their dilemmas

Each has one, which can come from the policy's middle step on, and grows likelier the further it goes. It came past half at first, where nine of the policies hardly ever go, so most of these were never seen.

| Policy | Its dilemma | What happens |
| --- | --- | --- |
| Nationalisation | Left Boots | A state bootworks doubles its quota, and they are all left boots. |
| Civil Service | Dead on Paper | Four hundred living people are on file as dead, and only they can correct it, in person. |
| Customs Union | Cheaper Hands | Every mill moves to the member that pays its workers least, and the rest block the road. |
| Conscription | Home for the Harvest | A regiment walks home to bring in the harvest, and leaves a note. |
| Common Treasury | The Dry Bridge | A governor builds a bridge with no river under it, and asks for the river next. |
| Land Reform | Salted Fields | An old family salts its fields the night before it loses them. |
| Rest Days | Still Water | The pumps rest too, and the lower town goes under. |
| Scrubber Towers | Black Bricks | The smoke comes back out of the air as bricks, and people find out that they burn. |

## Where they start

Six policies are in force in a bloc whose lore says nothing about them: Relief Aid, Reclamation Contracts, the Corporate Levy, the Income Tax, the Civil Service and Member Charters. A regime brings some of its own, and so do a bloc's leading movements. The rest is from the lore (`data/model/blocs.json` `policies`), all sixteen gone over on 2026-12-27, in the order they are worked on:

| Bloc | Also starts with | Goes without | From its lore |
| --- | --- | --- | --- |
| North American Union | Standing Contracts, Land Grants, Sea Walls, and half the usual Income Tax | | ARC rebuilds the coasts and runs what it rebuilds. Its Settlement Committee "has resettled two million refugees", and most Districts pay Central "nothing beyond lip service". |
| Mediterranean Bloc | Single Currency, Secret Ballots, Watchtowers, Harbour Dues | Member Charters | Franco-Iberia has "nothing but contempt for the weakened nation-states" around it, and its hold on the sea's trade routes is "a cornerstone of its wealth". |
| INTEGR | Ration Cards, Fair Share, Approved Lists, Field Offices, Road Money, Quiet Days | Reclamation Contracts | Green Austerity goes "from rationing to direct oversight of land use", in a "mutually supportive" economy. |
| Pact of Hyderabad | Sovereign Members, Draft Lottery, Road Money, Fortified Lines | Reclamation Contracts | It is "closer to an extensive non-aggression pact than to a union", and "only Bharat's money and reinforcements" keep West Bengal's government alive. |
| Pan-Asian Cooperative | Cheaper Tolls, Field Offices | Member Charters | It is "tied together by trade", and regional autonomy is what its two cliques are fighting over. |
| Polystralia | New Towns, Approved Lists, and half the usual Relief Aid | Member Charters | Resettlement "shapes nearly everything" in Nusantara, aid budgets are shrinking, and the smaller partners "are not getting a fair go". |
| Slavic Federation | Golden Shares, Road Money | Reclamation Contracts | The Balkans had "decades of prosperity under a single economic plan", Eurasia "sends out regular relief aid", and restoring Siberia is "an impossible task". |
| Brasilia | Everyone Serves, Key Industries, Watchtowers, Victory Stamps, and half the usual Relief Aid | Reclamation Contracts, Member Charters | "The stifling dirigisme of the military regime", in a bloc that is fully mobilised. |
| North Sea Alliance | Home Rule, Road Money, Envoys, Harbour Dues | Corporate Levy | Iceland "keeps a great deal of autonomy", and gives companies "a safe place to dodge taxes". The Alliance "commands the North Sea and the polar trade routes beyond it". England has "its benefactors in the Scottish Highlands". |
| People's African Union | Draft Lottery, Fair Share, Field Offices, Road Money | Reclamation Contracts, Member Charters | "The second-largest army in the world", boards that report to boards, railways, and a dream of "a united, centralized Africa". |
| Andean Compact | Idle Fields, Standing Contracts, Home Rule | Civil Service | Its indigenous groups "hold the land", under "a modest central government", in "a confederation more than a state". It has no Conscription, as its generals complain. |
| Central Asian Federation | Field Offices, Envoys | Reclamation Contracts | It has "thousands of statisticians", and "escaped most of the Great Mistake", so there is little to rebuild. Its people are "hard to mobilize". |
| Al-Falah | Draft Lottery, Quiet Days | Income Tax | Egypt's armies are "poor, hungry and enormous". The oil pays for the rest. |
| Bamako Compact | Standing Contracts | Civil Service | Morgan Industries is "negotiating the handover of the country's public services" in Benin. |
| Kimpwanza League | Golden Shares, Fortified Lines | Reclamation Contracts | It "distrusts corporations". |
| Conosur | Road Money | Corporate Levy | Its capital sends local centres "aid to keep them afloat", and the rich give "donations" in place of taxes. |

Tried with an automated player that only wants to stay in power, in six games of every bloc, before and after:

- About as many games last ten years (76% before, 77% now) and twenty (53% and 56%).
- The first two years differ more. Two blocs have 35% of their moves in common on average, against 39%, and the two most alike 59%, against 83%: Conosur and the Slavic Federation then, more alike than two games of the same bloc (67%).
- The last years do not. After twenty years, the player has brought most of the six back in, Reclamation Contracts in 84% of its games, though only nine blocs of sixteen start with them. What makes them so good is still to be looked at.
- With no Income Tax at all, the Union seemed to fall sooner: 47% of 32 games lasted ten years, against 66%. So it keeps a small one, with which 53% of 40 do, against 63%, which could be chance.

## What each brings for its price

Measured on 2026-12-28, for the fine-tuning: every bloc from its start, with each policy at a level and without it, three years on, with nobody playing and no events. Popularity and the ten stats together are in points, on average over the sixteen blocs, and money in units a turn, of which a bloc's output is a hundred.

| Policy | First step: popularity | Money | Ten stats | In full: popularity | Money | Ten stats |
| --- | --- | --- | --- | --- | --- | --- |
| Relief Aid | +5.5 | -10 | +38 | +6.6 | -21.1 | +66 |
| Faith Councils | +3.4 | -1.4 | +6 | +8.4 | -2.7 | +15 |
| Resettlement | +3.9 | -6.9 | +22 | +3.7 | -16 | +45 |
| Reclamation Contracts | +4.6 | -7.2 | +18 | +8.2 | -15.4 | +24 |
| Martial Law | +3.4 | -6.4 | +20 | -1.5 | -14.1 | +47 |
| Member Charters | +4.6 | -3.9 | +15 | +5.3 | -8.5 | +21 |
| Terraforming | +4.3 | -7.2 | +11 | +9.2 | -15 | +14 |
| Embassies | +2.5 | -3.9 | +17 | +0.3 | -8.4 | +24 |
| Border Forts | +4 | -7.3 | +17 | +0.5 | -18.5 | +17 |
| Augmentation Grants | +2.4 | -4.6 | +3 | +6.5 | -8.5 | +8 |
| Heritage Schools | +3.4 | -1.4 | +3 | +4.6 | -2.9 | +1 |
| Common Treasury | +4 | -8.6 | +16 | +3.9 | -20.8 | +21 |
| Elections | +2.6 | -2.2 | +6 | +2.7 | -6 | +12 |
| Conscription | +3.4 | -6.5 | +11 | +0.2 | -15.6 | -1 |
| Customs Union | +2.2 | -3 | +11 | -1.4 | -7 | +9 |
| Biosphere Regeneration | +2 | -5.5 | +9 | +2.7 | -11.8 | +12 |
| Civil Service | +1.5 | -4.9 | +10 | -2.2 | -10.4 | +11 |
| Scrubber Towers | +2.1 | -6.4 | +9 | +1.8 | -12.8 | +17 |
| Land Reform | +1.6 | -3.6 | +6 | -2.2 | -11 | +12 |
| Rest Days | +2.2 | -3.5 | +3 | +0.9 | -9.2 | +2 |
| Rejuvenation Licences | +0.7 | +2.8 | 0 | -1.7 | +7.9 | -11 |
| Corporate Levy | -1 | +4.6 | +4 | -5.2 | +9.7 | -9 |
| Nationalisation | +1.3 | -6.2 | +8 | +0.3 | -14.6 | +15 |
| Income Tax | -0.9 | +6.5 | -1 | -7.6 | +15.2 | -19 |
| Tariffs | -1.7 | +3.1 | -8 | -6.1 | +7 | -36 |
| War Bonds | -1.8 | +2.5 | -8 | -6.2 | +6.7 | -32 |

- Member Charters were the one policy with no price in money, and so were in force in nearly every game. Now the members keep a share of the taxes. A player that weighs them goes past half in 27% of its games, against 59%.
- Relief Aid brings the most by far, and still does. A higher price made the game harder and no less certain to have it, so its price stays, but its top step now costs the Economy a little and angers the Corporations more. A careful player went there in nine games of ten, and now does in one of four.
- Faith Councils look cheap for what they bring. Their price is the zealots they grow, which was not enough for Heritage Schools: they angered nobody by themselves, and were at 89% on average, after ten years, in the games of a player that uses whole sliders. Now the Technocrats mind them, and so do the Displaced, whose children are taught somebody else's forebears. The same player keeps them at 41%, and only one game in ten has them on their top step.
- Scrubber Towers, Biosphere Regeneration and the Civil Service brought the least for their money. They now cost less, and the towers and the clerks do a little more.
- Martial Law, Nationalisation, Land Reform and Rest Days pay only when taken far: their main good builds up along the slider, where that of the others levels off. Nobody used to take them to their top step, so nobody saw a Command Economy or a Fallow Year. Now it happens in about one game in ten, and in one in three for Land Reform.
- The first step of every policy but the two taxes, Tariffs and War Bonds makes the government more popular in nearly every bloc, and it brought more than half of the good for a third of the price. So the easiest way to play was a little of everything, see below. Now a price levels off along the slider as the good does, and the first step costs as much of it as it brings. The price in full is what it was, and so are the taxes.

### A little of everything

The easiest way to play, made harder in four steps on 2026-12-28. Two automated players only keep the budget in the black and take whatever helps, one of them never past a policy's first step, and a third is set on the regime nearest to it. Each number is from 64 games or 128.

| | Before | Dearer first steps | Favours | Schools | Levy and licences |
| --- | --- | --- | --- | --- | --- |
| Only first steps: lasts ten years | 92% | 94% | 89% | 83% | 75% |
| Lasts twenty | 83% | 52% | 41% | 34% | 28% |
| Whole sliders: lasts ten years | 89% | 83% | 84% | 78% | 80% |
| Lasts twenty | 83% | 50% | 53% | 47% | 31% |
| Popularity after twenty, of both | 70% and 79% | 56% and 66% | 56% and 62% | 57% and 60% | 54% and 59% |
| Set on a regime: gets it | 55% | 53% | 50% | 46% | 47% |

- Dearer first steps: a price levels off along the slider as the good does. After twenty years, the first two have 14 or 15 of the 24 policies in force, not 19 to 21.
- Favours: a dilemma for each iggy that has grown fond of the government, so that being loved by all has a price.
- Schools: the Technocrats and the Displaced mind Heritage Schools.
- Levy and licences: the Corporate Levy and the Rejuvenation Licences bring in money in a straight line, but angered those who hate them only once taken far, so their first steps paid in money and in popularity at once, and nearly every easy game had both. Now the anger is a straight line too, felt from the first step.
- A player set on a regime loses a little by it all, as it goes broke more often, but nothing by the last step. One that hardly watches its money loses the most: 38% of its games last ten years, against 78%.
- Tried and left out: a policy that angers its worst enemy from the first step on, whichever it is, which did less against the easy way and more against a player set on a regime.

## Money, and who pays for it

On 2026-12-28, the user found that there was too little to raise money with. At the start of a game, over the sixteen blocs, a new policy passes 78% of the time, but a step more of the Corporate Levy 54%, of the Rejuvenation Licences 51% and of the Income Tax 16%, and those were the only sources. In half of the blocs, none of the three was likely to pass (70% or more).

So there are two more, each with one iggy to like it, where the others had nobody or the wrong one:

| | War Bonds | Tariffs |
| --- | --- | --- |
| Its steps | Victory Stamps, Office Collections, Forced Loans | Harbour Dues, Import Duties, Closed Markets |
| Liked by | Armed Forces | Regional Elites |
| Paid for by | Syndicates, Displaced, a little by the Bureaucrats | Corporations, Technocrats |
| Harm | Tension up, Welfare down | Tension up, Welfare and Economy down |
| Its dilemma | After the Victory: they fall due after the next victory, and there has been no war. | Three Hundred Funerals: heavy coffins cross the border, and nobody has died. |
| Starts in | Brasilia | the Mediterranean Bloc and the North Sea Alliance |

- 14 blocs now have a source that is likely to pass, against 8, and all sixteen do with the right stances. In the Union, War Bonds have 29% as it stands, and 71% with stances: the Armed Forces, who like them, count for less where Tension is low.
- They are the dearest money there is, for when nothing else passes: they please little, and all they do is minded from the first step. The first try pleased as other policies do, and brought the easy way back at once, from 28% to 83% of its games lasting twenty years. As they are, it stays at 28%, and at 34% for a player that uses whole sliders, against 31%.

## How it plays

An automated player set on one stat, over ten years, in two games of every bloc. About as many of its games last as before.

| Set on | Before | Now | The price |
| --- | --- | --- | --- |
| Corporate Power | 35% | 24% | Economy at 39%, not 45% |
| Separatism | 41% | 23% | Economy at 42%, not 45% |
| Biosphere | 43% | 55% | Economy at 31%, not 36% |

With no such aim, it lasts as long as it did, ends more popular (65% against 61%) and faces 17 votes a game instead of 12.

A careless one, which never notices an iggy about to revolt, falls more often: 31 of its 64 games last, against 37 before. It taxes the Corporations to pay for the new policies, until they take over.

## Left out for now

- Public Credit: cheap loans for small shops, a softer way against Corporate Power.
- Emission quotas: free for the government, paid by the Economy.
- Broadcasts: the only idea so far that would calm every movement at once.

