# Draft: Statutes

Six are in the game, and so is [The Palace](#the-palace), which they lead to: a vote on the regime itself. Every name and number can still change. What each does exactly is in `data/model/statutes.json`, and what handing one over takes in `data/model/rules.json` (`statutes` and `palace`). Two more are ready, under [More statutes](#more-statutes).

## The idea

Policies ask how much. Statutes ask who.

Some things in a bloc have to be held by somebody. Six of them are in the game: the camps, the water, the papers, the archives, the guns and the radio. One iggy holds each, and three others claim it. You decide who holds it. There is no slider and no cost in money, and none can be left empty: taking the camps from the corporations means handing them to another iggy that claims them.

This is the half of Victoria 3 that sliders cannot give. Its laws are choices between ways to run a country, and each choice makes some groups stronger than others.

## The six

Each asks one question, and the four iggys that claim it each have their own answer, which does the bloc one good and one harm. Every iggy claims three of them.

### The Camps

Who runs the refugee towns and the camps.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Bureaucrats | Numbered Tents | A form for every blanket, a signature for every ration, and nobody signed out. | Authority up | Displacement up |
| Corporations | Company Stores | Work for your bread, buy it back over the counter, and riot when the price goes up. | Economy up | Public Order down |
| Faithful | Church Missions | Soup after the sermon, a quiet night, and nobody to obey but the preacher. | Public Order up | Authority down |
| Displaced | Free Towns | The tents become houses, the wire becomes a gate, and nobody works for bread alone. | Displacement down | Economy down |

### The Water

Who owns the wells, the dams and the pipes.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Syndicates | Pump Crews | The people who keep it running also know how to stop it. | Welfare up | Authority down |
| Corporations | Metered Taps | Charged by the glass, so nobody wastes a drop, or forgets who sells it. | Biosphere up | Corporate Power up |
| Regional Elites | Upstream Dams | Those nearest the source name the price, the companies pay it, and the river runs dry. | Corporate Power down | Biosphere down |
| Technocrats | Control Rooms | Every litre goes where the model sends it, thirsty or not. | Authority up | Welfare down |

### The Papers

Who counts as a citizen.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Regional Elites | Bloodlines | Whoever has a grandparent here is family. Whoever has none has a tent. | Separatism down | Displacement up |
| Syndicates | Work Cards | No shift, no card. No card, no name, and no ministry can help you. | Economy up | Authority down |
| Armed Forces | Dog Tags | Leave your trade, serve your years, and come home a citizen who follows orders. | Authority up | Economy down |
| Displaced | Arrival Stamps | Whoever gets here is from here, whatever the members say. | Displacement down | Separatism up |

### The Archives

Who keeps what is left from before the Great Mistake.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Faithful | Sealed Crypts | The old engines stay buried until they are forgiven, and so do the plans for the bridges. | Biosphere up | Reconstruction down |
| Technocrats | Lending Libraries | Every blueprint on loan, for the bridges and for the engines that broke the sky. | Reconstruction up | Biosphere down |
| Armed Forces | Classified Files | It is all written down, and no governor is cleared to read it. | Authority up | Separatism up |
| Bureaucrats | Public Records | Anyone may ask in writing, and is answered in time, even about the government. | Separatism down | Authority down |

### The Guns

Who carries them, and in whose name.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Armed Forces | Garrisons | One uniform in every town, and the neighbours have counted them all. | Separatism down | Tension up |
| Corporations | Security Firms | The same firm guards both sides of the border, and the law comes with a logo. | Tension down | Corporate Power up |
| Syndicates | Workers' Guards | Armbands at the factory gates, and a brawl for every strikebreaker the company sends. | Corporate Power down | Public Order down |
| Regional Elites | Sheriffs | Quiet roads, a jail in every county, and a border wherever two of them meet. | Public Order up | Separatism up |

### The Radio

Who tells the news.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Bureaucrats | Press Releases | The same good news in every member, and no shortage has ever been reported. | Separatism down | Welfare down |
| Displaced | Pirate Stations | They say where the bread is, who is hiding it, and which member it was meant for. | Welfare up | Separatism up |
| Faithful | Evening Prayers | The government is blessed every night at nine, between two words from the sponsors. | Authority up | Corporate Power up |
| Technocrats | Fact Checkers | They began with the adverts, and have now reached the government's speeches. | Corporate Power down | Authority down |

## The good and the harm

- What one claim spoils, another claim to the same statute mends. The Camps are a ring: the numbered tents bring the government in but keep the tents full, the free towns empty them but cost cheap hands, the company stores bring in money but start riots, the church missions keep the peace but shut the government out, and the numbered tents bring it back in. The Guns are another: the garrisons hold the members together but alarm the neighbours, the security firms calm the neighbours but answer to the companies, the workers' guards hold the companies back but brawl, the sheriffs stop the brawls but draw borders, and the garrisons wipe them out again. The other four are two arguments each, like the metered taps against the upstream dams, or the government's news against the pirates'. So there is always a reason to hand a statute on, and never a last answer.
- Every push is ten points, so a hand-over makes no bloc better, only good at something else. The Economy alone moves by five, as it also feeds Welfare and brings in the money.
- A hand-over is felt from both sides. Taking the camps from the company stores to the free towns costs the Economy twice, as the stores close and nobody works for bread alone. The riots go with the stores, and the tents with the towns.
- They come slowly, as the policies' effects do: about a quarter in the first year, and three quarters within three.
- None sets the Economy against Welfare or Reconstruction, or Welfare against Public Order. The Economy feeds Welfare, Reconstruction feeds the Economy, and Welfare feeds Public Order, so such a claim would undo itself: the first Pirate Stations brought bread and riots, and in the Union, the bread ended more riots than they started.
- For the fine-tuning: no claim is the most popular answer everywhere. The widest favourites are Work Cards and Public Records, in thirteen of the sixteen blocs, though only by about a point, and both cost the government its authority, and money with it.
- Who holds The Guns decides on war and peace. Within ten years, with nobody at the controls, a Border War comes in more than a third of the games with the Garrisons, and hardly ever with the Security Firms.

Tried with the game's own engine in all sixteen blocs, every claim still does what it says ten years on.

No two claims do the same, and every stat has at least one claim that helps it and one that harms it:

| Stat | Better with | Worse with |
| --- | --- | --- |
| Authority | Numbered Tents, Control Rooms, Dog Tags, Classified Files, Evening Prayers | Church Missions, Pump Crews, Work Cards, Public Records, Fact Checkers |
| Corporate Power | Upstream Dams, Workers' Guards, Fact Checkers | Metered Taps, Security Firms, Evening Prayers |
| Separatism | Bloodlines, Public Records, Garrisons, Press Releases | Arrival Stamps, Classified Files, Sheriffs, Pirate Stations |
| Public Order | Church Missions, Sheriffs | Company Stores, Workers' Guards |
| Welfare | Pump Crews, Pirate Stations | Control Rooms, Press Releases |
| Displacement | Free Towns, Arrival Stamps | Numbered Tents, Bloodlines |
| Tension | Security Firms | Garrisons |
| Economy | Company Stores, Work Cards | Free Towns, Dog Tags |
| Reconstruction | Lending Libraries | Sealed Crypts |
| Biosphere | Metered Taps, Sealed Crypts | Upstream Dams, Lending Libraries |

Read together, the claims of an iggy say what living under it would be like:

| Iggy | Its claims | What they come to | The regime its revolt brings in |
| --- | --- | --- | --- |
| Armed Forces | Dog Tags, Classified Files, Garrisons | Everybody follows orders, and nobody is told why | Stratocracy |
| Corporations | Company Stores, Metered Taps, Security Firms | Bread, water and protection, at a price | Corporatocracy |
| Regional Elites | Upstream Dams, Bloodlines, Sheriffs | Good for the old families, and bad for everybody else | Confederacy |
| Syndicates | Pump Crews, Work Cards, Workers' Guards | Food and work for all, and no orders from the government | Partitocracy |
| Faithful | Church Missions, Sealed Crypts, Evening Prayers | Quiet streets, a blessing at nine, and nothing rebuilt | Theocracy |
| Technocrats | Control Rooms, Lending Libraries, Fact Checkers | Everything runs, everything is checked, and people come second | Technocracy |
| Bureaucrats | Numbered Tents, Public Records, Press Releases | Everyone on file, a queue to see it, and only good news | Bureaucracy |
| Displaced | Free Towns, Arrival Stamps, Pirate Stations | Fewer tents, and nobody's rules but their own | Democracy |

## How they are named

1. A statute is "The" and one word for a thing: something an iggy can hold, guard or lock. "The" says that there is only one, and that somebody has it. An idea does not pass, so citizenship is The Papers.
2. A claim has no "The", so it never looks like a statute. It is what people meet once that iggy holds the statute, in the plural and in two words at most: Company Stores, Dog Tags, Pump Crews. It is never a rule, like "By Work".
3. Its line says what it does well and what it costs, so the good and the harm come as no surprise.
4. Nothing is said twice. A claim never repeats its statute's word, as the two always stand side by side, and no name is one the game already uses. The closest is Water, the market's good, which has no "The" and an icon of its own. Nor do two of them look alike: The Radio was The Airwaves at first, which nobody can hold, and which is easily taken for The Archives.
5. A statute's description starts with who, as Authority's starts with how far, and Corporate Power's with how much.

The words around them: an iggy holds a statute, others claim it, and a law hands it over. A claim goes by its iggy's icon, so its name does not have to say whose it is.

A new name has two tests to pass. It reads well in the line the ticker already has for a law: "Law passed: The Camps to Free Towns". And next to the iggy's other claims, it sounds like the regime that iggy would bring in, as in the table above.

## Why these six

- The subjects: the game already argues about them, but only about how much. Corporate Power is "checkpoints, water and rations", Displacement counts the people in the camps, and a sealed archive and a knock on the door for people's papers have dilemmas of their own. Nothing says yet who is in charge.
- The last two: with the palace, the guns and the radio are what every coup goes for first.
- The numbers: six statutes with four claims each make twenty-four, three for every iggy. New ones come in pairs, with a claim for every iggy between the two, so nobody ever has more at stake than the rest.
- They stay as they are: if two more come (below), these six do not change, so nothing built for them has to be done again.

## How one works

- Handing a statute over is a law, like a policy's step: it takes turns and political capital, and the iggys vote on it.
- The new holder is for it and the old one against it. The others lean, more gently, by what it does to the stats they care about: the army wants no riots, the old families no strong government, the refugees fewer tents. The game already has those links, so this takes no new data.
- Holding a statute pleases its iggy for as long as it does, and losing one hurts as much. It gives no clout of its own, as the good and the harm already see to that. Metered Taps make the Corporations about a tenth stronger in ten years, while Free Towns and Arrival Stamps empty the camps, and weaken the Displaced who hold them.
- What a bloc's first holders do is already in the numbers it starts with. Only a hand-over moves them.

## Where a bloc starts

Each statute starts with the claimant that stands out most in that bloc: by its weight in the votes, and by how that compares with what it usually weighs over the sixteen. So a church that is strong for a church can start ahead of a company that is weak for a company. Four blocs have a setup of their own. Brasilia's lore has the junta run on state propaganda, so its ministries hold the radio. In the Union the Joint Chiefs hold the guns, which are all that ARC lacks to claim The Palace. In Conosur and Polystralia the Armed Forces hold the archives, as they did before their clout followed Tension (`docs/draft-tension.md`). That gives thirteen different starts, and every iggy starts with something in at least one bloc:

| Bloc | The Camps | The Water | The Papers | The Archives | The Guns | The Radio |
| --- | --- | --- | --- | --- | --- | --- |
| North American Union | Company Stores | Metered Taps | Dog Tags | Classified Files | Garrisons | Pirate Stations |
| Brasilia | Free Towns | Metered Taps | Dog Tags | Classified Files | Garrisons | Press Releases |
| Andean Compact | Company Stores | Metered Taps | Work Cards | Public Records | Security Firms | Press Releases |
| Conosur | Free Towns | Upstream Dams | Bloodlines | Classified Files | Sheriffs | Pirate Stations |
| North Sea Alliance | Company Stores | Metered Taps | Bloodlines | Public Records | Security Firms | Pirate Stations |
| Mediterranean Bloc | Numbered Tents | Pump Crews | Work Cards | Public Records | Workers' Guards | Press Releases |
| INTEGR | Numbered Tents | Control Rooms | Work Cards | Lending Libraries | Workers' Guards | Fact Checkers |
| Slavic Federation | Free Towns | Upstream Dams | Bloodlines | Classified Files | Sheriffs | Pirate Stations |
| Bamako Compact | Free Towns | Upstream Dams | Bloodlines | Classified Files | Sheriffs | Pirate Stations |
| People's African Union | Free Towns | Pump Crews | Dog Tags | Classified Files | Garrisons | Pirate Stations |
| Kimpwanza League | Free Towns | Upstream Dams | Dog Tags | Classified Files | Garrisons | Pirate Stations |
| Al-Falah | Church Missions | Upstream Dams | Bloodlines | Classified Files | Sheriffs | Evening Prayers |
| Central Asian Federation | Numbered Tents | Pump Crews | Work Cards | Public Records | Workers' Guards | Press Releases |
| Pact of Hyderabad | Church Missions | Upstream Dams | Bloodlines | Sealed Crypts | Sheriffs | Evening Prayers |
| Pan-Asian Cooperative | Company Stores | Metered Taps | Dog Tags | Classified Files | Garrisons | Fact Checkers |
| Polystralia | Company Stores | Metered Taps | Bloodlines | Classified Files | Security Firms | Pirate Stations |

The devout blocs start with Church Missions and Evening Prayers, and INTEGR, with its Technocrats in the government, with Lending Libraries and Fact Checkers.

## What it plays like

Taking the Union's camps from ARC to the Displaced, from Company Stores to Free Towns, worked out with the game's own vote:

| Where you stand | Chance to pass |
| --- | --- |
| As the game starts | 9% |
| ARC out of the coalition | 26% |
| The Displaced and the Syndicates in its place | 63% |
| ARC suppressed as well | 76% |
| Your partners a little happier (8 points) | 91% |

The Joint Chiefs lean your way from the start, as it is they who have to put the bread riots down. It still takes a new coalition, a rival held down and allies kept content.

Ten years later, if the government lasts that long, the Union has 11 points less Displacement than with ARC, and 16 more Public Order, as the riots stop. It has also lost 8 points of its Economy: ARC's cheapest hands are gone.

## In the dilemmas

Each statute has a dilemma that knows who holds it. Two answers are always there, and a third is the holder's own, by their icon. It costs no money and no capital, pleases them, angers somebody else, and does a little more of what their claim does, for better and for worse. So handing a statute over also changes what you can answer the next time.

| Dilemma | Always there | The holder's own |
| --- | --- | --- |
| Camp Fever | Seal the Camps, or Send Field Hospitals | Numbered Tents: Number the Sick<br>Company Stores: Sell Them the Cure<br>Church Missions: Leave It to the Missions<br>Free Towns: Let Them Shut Their Own Gates |
| Day Zero (new) | Tow In an Iceberg, or One Bucket Each | Pump Crews: Let the Crews Choose<br>Metered Taps: Raise the Price<br>Upstream Dams: Ask Upstream<br>Control Rooms: Let the Model Decide |
| The Empty Classroom (new) | Write Them In, or Trust the Register | Bloodlines: Call Them Grandchildren<br>Work Cards: Call Them Apprentices<br>Dog Tags: Call Them Cadets<br>Arrival Stamps: Call Them Arrivals |
| The Sealed Archive | Open It to All, or Seal It Again | Sealed Crypts: Give It a Funeral<br>Lending Libraries: Lend It Out<br>Classified Files: Classify the Building<br>Public Records: Open a Reading Room |
| Borrowed Uniforms (new) | Post a Reward, or Blame Bandits | Garrisons: Hold a Roll Call<br>Security Firms: Send an Invoice<br>Workers' Guards: Search the Company Trucks<br>Sheriffs: Ask the Sheriffs |
| Dead Air (new) | Hold Up the Cable, or Play Some Music | Press Releases: Deny the Silence<br>Pirate Stations: Thank the Pirates<br>Evening Prayers: Call It a Sign<br>Fact Checkers: Read Out the Log |

Tried in all sixteen blocs, paying does a bloc the most good, and the holder's own answer comes out about even: it is worth it for whom it pleases, and costs whom it angers. In ten years, four or five of these dilemmas come up.

## The Palace

One more statute asks the question that all the others lead to: who rules, and who has to ask. Its claims are the regimes, and an iggy can claim it only once it has held all three of its other statutes for a year. Give the Displaced the camps, the papers and the radio, and a year later, Democracy can be put to the vote.

So a bloc can go from a stratocracy to a democracy by law rather than by revolt, or the other way, and handing a statute over now leads somewhere.

| Regime | What the palace turns into | Claimed by | Once they have held | What it brings |
| --- | --- | --- | --- | --- |
| Democracy | Ballot Box | Displaced | The Camps, The Papers, The Radio | Elections by Secret Ballots |
| Stratocracy | Barracks | Armed Forces | The Papers, The Archives, The Guns | Martial Law, Conscription, and no Elections |
| Partitocracy | Party Line | Syndicates | The Water, The Papers, The Guns | Relief Aid, Martial Law, Nationalisation, and Elections by Approved Lists |
| Confederacy | Round Table | Regional Elites | The Water, The Papers, The Guns | Member Charters |
| Corporatocracy | Boardroom | Corporations | The Camps, The Water, The Guns | Reclamation Contracts, the Customs Union, and no Corporate Levy |
| Theocracy | Pulpit | Faithful | The Camps, The Archives, The Radio | Faith Councils, Rest Days |
| Technocracy | Ivory Tower | Technocrats | The Water, The Archives, The Radio | Augmentation Grants, Scrubber Towers |
| Bureaucracy | Red Tape | Bureaucrats | The Camps, The Archives, The Radio | Civil Service |

Each regime also has a rule of its own, and its two names have their reasons: both are in [the regimes' draft](draft-regimes.md).


- It is a law like the rest, only bigger: half again the capital, and a year of debate, which whoever it would throw out spends getting angrier.
- The vote takes no numbers of its own for anybody. An iggy wants the regime that adds to its clout, fights for the one that already does, and weighs the policies the new one decrees.
- Each iggy claims the regime its own revolt would bring in, and no other gives it more clout.
- Two pairs claim the same three statutes, so one always keeps the other from the palace: the Syndicates and the Regional Elites over the water, the papers and the guns, the Bureaucrats and the Faithful over the camps, the archives and the radio.
- A regime changes who weighs how much at once, so the right one makes a government firmer, and the wrong one hollows it out. It pleases those it favours for as long as it lasts, and those who lose it mind as much.
- It brings its policies with it, with no vote on each, and they cost what they always cost. What the old one decreed stays until a law ends it.
- Elections go on under a new regime, on the same dates, unless it calls them off, or holds them its own way.

Where the blocs start fits it without any setup. In eleven of the sixteen, the iggy whose regime it is holds all three of its others as well. In the other five, and in the Mediterranean Bloc and the Pact of Hyderabad, somebody else already stands at the gate: the Armed Forces in the Pan-Asian Cooperative, the Corporations in the Andean Compact, the Syndicates and the Bureaucrats in the Central Asian Federation.

Tried with the game's own engine:

- With the right coalition, and a rival or two held down, 99 of the 112 votes there could be are at least even. In the Union, Democracy gets to 86%.
- A simple player set on one regime gets it in about one game in seven within ten years, and never did in the Union. The votes on the way are the hard part, not the wait.
- It is no free way out. A Partitocracy makes a democracy's next election easier to win, as its Approved Lists take less of the vote, but its rations and its factories bankrupt a government that does nothing about the money, at about the time it would have voted.

### Asking for it

An iggy that could have its regime put to the vote does not wait for ever to be asked. Each has a dilemma of its own, which comes once its regime is in reach, sooner or later, and again some years on if nothing came of it:

| Regime | How they ask | A yes | Put them off | Send them away |
| --- | --- | --- | --- | --- |
| Democracy | A Million Names, in forty prams | Put It to the Vote | Check the Names | Turn the Prams Round |
| Stratocracy | Boots on the Stairs | Put the Question | Return the Salute | Send Them Down Again |
| Partitocracy | Every Whistle at Once | Ask Everybody Else | Wait for the Steam | Cut the Steam |
| Confederacy | The Far End of the Table | Raise a Glass to It | Praise the Fish | Leave Before the Meat |
| Corporatocracy | A Fair Offer | Ask the Shareholders | Ask for a Better Price | Not for Sale |
| Theocracy | Candles at the Gate | Let Heaven Have Its Say | Kneel for a Photograph | Open the Windows |
| Technocracy | Proof in Nine Volumes | Check It by Vote | Ask for a Summary | Prop a Door with It |
| Bureaucracy | Sign Here | Ask for More Signatures | Send It Back | Lose the Form |

- A yes puts it to the vote at once, for no political capital, as they have done the asking. It is a law like any other from there on, with its debate and its chance, which the option shows.
- Put off, they mind a little: about 3 points of approval. Sent away, they mind for two years, by about 10. An undecided government puts them off.

### Moving Day

The day the palace changes hands, a dilemma comes for sure. Whoever makes way says goodbye in their own fashion: the Armed Forces march out in step, and take the maps with them, and the Bureaucrats hand over four hundred keys, each with a receipt, and none with a label. Then comes the rule the new regime plays by, and a choice, what becomes of those who leave:

| Answer | Those who leave | Those who move in | Else |
| --- | --- | --- | --- |
| Give Them the Good Car | 8 points happier | 3 less | It costs money |
| Count the Spoons | 3 less | | A little money |
| Put Them on Trial | 13 less | 5 more | More Authority, less Public Order |

It matters most where they are strong: within two years, those put on trial bring the government down four times as often as the others.

## In the window

A section between the iggys and the policies. Each statute is a row: its name, then the name it is held as, where a policy has its step, and under them a cell for each iggy that claims it, by its icon: white for the holder, and green or red for how a vote to hand it over would go, as on the policies' sliders. The row names the claim of the cell pointed at, and a press on it picks that claim, and opens its line, what it takes, the vote, and what it moves: the good and the harm it brings, and those that leave with the old holder. The enact key puts it to the vote. While it waits for that, the row counts down the turns, and the cell it is to go to is framed, as the turn panel lists it.

The Palace comes first, on a row of its own over the rest, with a cell for each of the eight regimes, by its banner. It is grey while its iggy is missing any of its three statutes, and the paler the closer it is, and green or red like the rest from the turn it holds them all. A grey one can be picked all the same, to see what it would bring, how the vote would go, and what is missing, in red. Once an iggy holds all three, the turn panel counts down to the day its regime can be put to the vote, and a headline says when it can.

A bloc's popup on the globe says who holds what as a game with it starts, a line each, so it shows what kind of bloc it is before it is chosen.

A statute goes by two opposed halves, each the other turned round, as the two ends of a playing card are: the full one for the iggy that holds it, and the hollow one for those that claim it.

## How it is built

- Each claim is a key that reads 1 while it is in force, so the effects, the heading marks, the links and the saved game take it as they take any other. Their keys follow their names, as the policies' do: `camps`, `companyStores`.
- A law on its way names what it is for (`key`) and where it is to go (`to`): a policy and a level, or a statute and a claim. So there is one vote, one debate and one kind of news for both.
- An option of a dilemma can name a claim (`claim` in `events.json`), and is there only while that claim is in force.
- A new statute takes an entry in `statutes.json`, and a dilemma with an option for each of its claims. Its votes and its first holders follow from what is there. `node tools/sim.mjs --set camps=freeTowns --keys statutes,order` plays a game with one handed over from the start.
- The Palace is a statute like the rest, but made from the regimes in `rules.json` and from the one each iggy's revolt brings in (`iggys.json` `seizes`). A new regime takes its two names, a line, a rule of its own and an iggy that seizes it. How long an iggy has to have held its statutes is the palace's `hold`. `--set palace=democracy` starts a bloc under another one.
- `tools/validate.mjs` warns when the iggys do not claim as many statutes each, when two claims do the same, when one does no good, or no harm, when a statute has no dilemma, or one that leaves a holder without an answer, and when a regime does nothing for the iggy that claims it.

## What comes after

### More statutes

Two more are ready, and have been tried with the six in all sixteen blocs. Between them they have a claim for every iggy, so each would claim four, and The Palace would take all four. Each still needs a dilemma of its own.

#### The Clinics

Who decides what may be done to a body.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Faithful | Hospices | A hand to hold, but no new lungs. Calm streets, and drowned districts that stay drowned. | Public Order up | Reconstruction down |
| Corporations | Showrooms | New eyes, new lungs, easy terms. | Welfare up | Corporate Power up |
| Technocrats | Medical Boards | Three doctors decide what you may become. They sell nothing, and seldom say yes. | Corporate Power down | Welfare down |
| Armed Forces | Army Surgeons | Every veteran gets a new arm, builds walls with it by day, and breaks windows with it by night. | Reconstruction up | Public Order down |

#### The Ruins

Who may dig up the old cities.

| Claimed by | Name | What it looks like | Good | Harm |
| --- | --- | --- | --- | --- |
| Bureaucrats | Guided Tours | Keep to the path, buy something, and take your rubbish home. Nobody does. | Economy up | Biosphere down |
| Syndicates | Salvage Yards | Every beam becomes something new. Whoever slept under it becomes a refugee. | Reconstruction up | Displacement up |
| Regional Elites | Hunting Grounds | The deer have the old streets, the governors have the deer, and the best land earns nothing. | Biosphere up | Economy down |
| Displaced | Squats | Find a room and keep it. Nobody rebuilds a tower with washing on every floor. | Displacement down | Reconstruction down |


### A goal to play for

The Palace could settle the open win condition: choose, as a game starts, the regime you mean to build, and win once it has stood for some years. In the Union, Democracy would be the long road, and the Corporatocracy the short one, as ARC lacks nothing but the guns.

### Smaller things

- Claims that move the affys as well: whoever believes in untouched bodies would surely notice Showrooms.
- Claims that make a policy cheaper, or keep it from going far.
- A ticker that speaks for whoever holds The Radio.

## To decide

Are six statutes enough, or eight? It can wait, as the six stay the same either way.

