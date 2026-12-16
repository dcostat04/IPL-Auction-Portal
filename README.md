# IPL 2027 Auction Room

An unofficial fan simulator of the IPL 2027 mini auction (16 December 2026, Goa). Pick one of the ten franchises, check its retained squad, then bid live against nine computer-run teams.

It is a single HTML file with no build step and no dependencies. Open `index.html` in a browser, or serve the folder with any static host such as GitHub Pages.

## Features

- **Real starting point:** retained squads (184 players, 55 overseas), pre-auction trades, each team's purse and open slots, as reported after the 18 Nov 2026 retention announcement.
- **Auction pool:** the official TATA IPL 2027 auction list (updated 16 Dec 2026): 295 players in 40 sets, with official reserve prices, ages, countries and capped/uncapped/associate status. Official mode runs the sets in the official order (Set 1 to Set 40). Fresh start and Retention modes put the same 295 players into the pool alongside the 2026 squad players who are not kept.
- **Calibrated to the real auction:** the computer teams are tuned against the actual 16 Dec 2026 result (68 players sold for ₹223 Cr). Each game rolls its own market from those prices with random noise, a few surprise uncapped spikes, soft team preferences and a different set of unsold players, so no two auctions match the real one exactly. Over 30 AI-only test runs the average total was about ₹217 Cr, the top buy about ₹27.6 Cr, and 45% of sales were at base price (real: ₹223 Cr, ₹28 Cr, 59%).
- **Two kinds of AI bidder:** need-driven teams chase the player types they really lack, and go harder when it is the last of that type. Teams with spare purse sometimes jump in just to push a valuable player's price up, drop out at their own ceiling, and now and then get stuck with him (about 17 jump-ins and 4 stuck buys per auction). How often a team does this comes from how freely it really spent on 16 Dec 2026.
- **Computer teams that bid realistically:** each player has an age, form and expected price. Each team chases the gaps in its own squad, keeps money for its other needs, and spends no more than 60% of its purse on one player.
- **Real rules:** squads of 18 to 25 with at most 8 overseas, real bid steps, a hammer clock that restarts with each bid, and an accelerated round for unsold players.
- **Controls:** bid (Space), pass and simulate to the hammer, skip a set, jump to a later set, change speed, pause, and auto-finish.
- **Results:** each team's best XI is rated and compared with its pre-auction XI, and you can copy your squad.

## Data notes

Ratings, form, expected prices and team needs are game estimates, not official figures. A few base prices outside the ₹2 Cr and ₹1.5 Cr bands are also estimates. Names, countries, ages, reserve prices, capped status and set numbers in `POOL` come from the official list. Ratings, form and expected prices are estimates (hand-tuned for the best-known players, formula-based for the rest, using caps, IPL experience, age and 2026 IPL matches). The data lives in the `RET` (retained squads), `POOL` (auction pool) and `NEEDS` (team needs) blocks near the top of the script in `index.html`.

Not affiliated with the IPL or BCCI.
