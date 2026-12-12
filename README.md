# IPL 2027 Auction Room

An unofficial fan simulator of the IPL 2027 mini auction (16 December 2026, Goa). Pick one of the ten franchises, check its retained squad, then bid live against nine computer-run teams.

It is a single HTML file with no build step and no dependencies. Open `index.html` in a browser, or serve the folder with any static host such as GitHub Pages.

## Features

- **Real starting point:** retained squads (184 players, 55 overseas), pre-auction trades, each team's purse and open slots, as reported after the 18 Nov 2026 retention announcement.
- **Auction pool:** 59 players reported in the 282-player shortlist. Withdrawn players (Head, Starc, Bethell, Brook, Duckett, Ferguson, Matt Henry, Matthew Short) are left out.
- **Computer teams that bid realistically:** each player has an age, form and expected price. Each team chases the gaps in its own squad, keeps money for its other needs, and spends no more than 60% of its purse on one player.
- **Real rules:** squads of 18 to 25 with at most 8 overseas, real bid steps, a hammer clock that restarts with each bid, and an accelerated round for unsold players.
- **Controls:** bid (Space), pass and simulate to the hammer, skip a set, jump to a later set, change speed, pause, and auto-finish.
- **Results:** each team's best XI is rated and compared with its pre-auction XI, and you can copy your squad.

## Data notes

Ratings, form, expected prices and team needs are game estimates, not official figures. A few base prices outside the ₹2 Cr and ₹1.5 Cr bands are also estimates. The data lives in the `RET` (retained squads), `POOL` (auction pool) and `NEEDS` (team needs) blocks near the top of the script in `index.html`.

Not affiliated with the IPL or BCCI.
