# Draft: Tension

It is in the game, and every name and number can still change. What each part does exactly is in `data/model`.

## Why

Most blocs have a neighbour to fear in their lore, and nothing in the game came from outside. Tension is how close the neighbours are to war with the bloc: a stat like the rest, with no rival governments behind it.

## What moves it

- **By itself:** it creeps up a little every turn, and swings more by chance than any other stat, as the neighbours have moods of their own.
- **From inside:** a dying land, full camps and members that pull away all invite guests.
- **By policy:** Embassies and Border Forts bring it down. Conscription and Terraforming push it up, as the neighbours count your soldiers, and rivers do not stop at the border.
- **By statute:** The Guns. Garrisons push it up, as the neighbours count the uniforms too, and Security Firms bring it down, as the same firm guards both sides of the border (`docs/draft-statutes.md`).

And what it does is not all bad. It costs the Economy, and the Corporations, the Faithful and the Displaced mind it. But the Armed Forces are wanted, and nothing holds the members together like a neighbour with tanks.

The Armed Forces' clout grows with it too (`iggys.json`), as the Corporations' does with Corporate Power, so with a war at the door the generals weigh the most. In a deep peace they can fall below the 5% line (`data/model/model.md`, `clout`), and a government that leans on them loses its partner to its own embassies.

## Its two situations

| | Begins | What it is like |
| --- | --- | --- |
| Border War | above 65% | Shells land on both sides of the line. While it lasts, the government can fall, and the likelier the less the Armed Forces approve of it: the front holds for as long as they care to hold it. |
| Bored Sentries | below 20% | The sentries on either side play cards through the wire. It helps the Economy, the camps, the Corporations and the Faithful. |

## Its two policies

| Policy | Its steps | Good | Harm | Wanted by | Hated by |
| --- | --- | --- | --- | --- | --- |
| Embassies | Letters, Envoys, Joint Councils | Tension down, Economy up | Authority down | Technocrats | Armed Forces |
| Border Forts | Watchtowers, Fortified Lines, Closed Borders | Tension down, Displacement down | Economy down | Regional Elites | Displaced |

So there are two ways to peace, talk and walls, each with somebody for it and somebody against.

## Its dilemmas

| Dilemma | Comes with | What happens |
| --- | --- | --- |
| The Arrested Cow | Tension | The neighbours have arrested a cow for spying. Ask for it back, or fetch it by night. |
| The Second Cow | fetching it, about a year later | Your men brought back two. The neighbours have sent a division to ask for theirs. |
| Only an Exercise | high Tension | Sixty thousand men on the border, and a question about hotels. |
| Two Goals Each | low Tension | The two garrisons have played each other at football. Good news. |
| The Wrong Way Round | Border Forts | The longest fort is finished, and its guns point inward. |
| It Hums a Little | Embassies | The neighbours have found your microphone, and send it back with a complaint. |

## Where the blocs start

| Bloc | Tension | From its lore |
| --- | --- | --- |
| Brasilia | 62% | Its wealth went into its army "in anticipation of a potential war with the Compact". |
| Andean Compact | 58% | "Brazil is preparing for war." |
| Kimpwanza League | 58% | It and the East African Federation "have watched each other across the Mwitanzige Rift for decades". |
| Pact of Hyderabad | 58% | East Bengal fights "a war of national survival". |
| Mediterranean Bloc | 50% | INTEGR is "posing an existential threat". |
| INTEGR | 50% | "Many Europeans believe the continent is on the road to war." |
| Slavic Federation | 50% | The Balkans may rework their plan "for short-term militarization". |
| People's African Union | 50% | It is "surrounded by hostiles". |
| Al-Falah | 50% | Egypt is "both the bloc's sword and its greatest worry". |
| Pan-Asian Cooperative | 45% | For Beijing, Assam is "a series of small skirmishes along a long-forgotten front". |
| Central Asian Federation | 40% | Since the Great Betrayal, "its people have longed for a peaceful age". |
| Conosur, Bamako Compact | 35% | What a bloc starts at when its lore says nothing. |
| North American Union | 30% | An ocean on either side, and enough wars of its own. |
| North Sea Alliance | 30% | England is "leaving its defence to its allies". |
| Polystralia | 20% | Nobody lives near enough to argue with, so it starts with Bored Sentries. |

Some start with one of the policies too: Fortified Lines in the Pact of Hyderabad, for the Dam, and in the Kimpwanza League, whose "armies, fortifications and politics" face east; Watchtowers in Brasilia, behind the Salles Line, and in the Mediterranean Bloc, whose ports are "fortified and modernized"; and Envoys in the North Sea Alliance, which lives by "trade deals and alliances", and in the Central Asian Federation, "balancing between Eurasia to the north and China to the east".

## How it plays

Tried with two simple players, in seven games of every bloc each:

- A Border War comes in about one game in seven, as often as most crises, and three governments of 224 fell to one. Bored Sentries come in about one in twelve.
- The game is as hard as it was: 77% of a careful player's games last ten years, and 23% of a careless one's, against 76% and 25%.
- Both answers to every dilemma get picked.
- The Armed Forces' clout was the same number everywhere before it followed Tension. On average they start as strong as they did, from 8% of all clout in Polystralia to 39% in Brasilia, and the game is as hard: a careful player lasts twenty years in 29 of 320 games, against 32, and one set on a regime gets it in 42 of 96, against 47. Siding with the army is no easy way (1 of 48 games, against 4), and neither is peace (10 of 48, against 8).

## Left open

- When a government falls to a war, the headline still calls it a Revolution, as for the zealots. That is for the page.

