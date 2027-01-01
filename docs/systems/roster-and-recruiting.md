# Roster and Recruiting Lifecycle

## Purpose

This document owns roster scale and the annual path from player progression
through recruiting, Signing Day, roster cuts, and preseason preparation. The
competitive formulas used to value and pursue prospects belong in the
[Recruiting Model](recruiting-model.md).

## Roster Contract

Every finalized roster contains 80 active players:

| Position | Players | Starters |
| --- | ---: | ---: |
| QB | 5 | 1 |
| RB | 6 | 2 |
| WR | 9 | 3 |
| TE | 6 | 1 |
| OL | 15 | 5 |
| DL | 11 | 4 |
| LB | 9 | 3 |
| CB | 8 | 2 |
| S | 7 | 2 |
| K | 2 | 1 |
| P | 2 | 1 |

`src/domain/rosterConfig.ts` derives the 80-player final size, four-player
oversign allowance, and 84-player maximum from this positional configuration.

New leagues generate full rosters, then reconstruct at least four seasons before
the dynasty starts. Reconstruction starts are staggered across teams to spread
out graduating classes. In each year the highest-rated players start, eligible
backups use their redshirt, players progress or graduate, and a new class
fills the position openings. No games are simulated. The first reconstructed
roster uses four 20-player enrollment cohorts. Later and playable rosters have
variable class sizes and exactly 80 players.

Each incoming class uses the prestige from its entry year. When recorded
history is unavailable for an entry year, bootstrap uses the nearest
recorded prestige strictly before the dynasty start, with the earlier year
winning an equal-distance tie. A program without pre-start history uses its
current prestige. Initial origins record the dynasty start as the acquisition
year and include the eligibility class at start.

Each national class is allocated against immutable team snapshots containing
that class's resolved prestige. The authoritative `Team.prestige` is never
rewritten, and initial origins continue to record the dynasty start as their
acquisition year plus their class at start. Annual recruiting needs no
historical reconstruction because players acquired under each live season's
prestige already remain on the roster.

Bootstrap allocation has no star-tier eligibility wall and no team-rating
target. Each recruit ranks willing destinations from a soft preference score:
four- and five-stars use the annual model's nonlinear elite-prestige curve,
three-stars use a strong linear prestige signal, and lower labels use a weaker
linear signal. Seeded preference noise permits recruiting upsets at every
tier. A recruit considers the strongest 70% of those destinations, programs
retain the best available talent for each positional need, and unresolved
needs receive standard walk-ons. The four valid 20-player positional class
patterns rotate across programs so national demand is not artificially
synchronized while every team still begins with its exact 80-player position
totals.

Team ratings are deterministic projections of the selected starters. Each
position group is averaged before its weight produces raw side quality:

```text
raw offense = 40% QB + 10% RB + 25% WR + 5% TE + 20% OL
raw defense = 35% DL + 20% LB + 30% CB + 15% S
```

Each raw side then maps through one global 25–99 team-strength function. For
raw quality `x` from 25 through 90, the function is:

```text
25 + 71 × ((x - 25) / 65)^2.15
```

Raw quality from 90 through 99 tapers linearly from team strength 96 through
99. The resulting reference values are:

| Raw starter quality | Team strength |
| ---: | ---: |
| 25 | 25 |
| 40 | 28 |
| 50 | 34 |
| 60 | 44 |
| 70 | 57 |
| 75 | 65 |
| 80 | 75 |
| 90 | 96 |
| 99 | 99 |

Exact weighted side quality and the exact
`60% raw offense + 40% raw defense` combination first round to their integer
raw ratings, then each maps once through the function. This preserves raw
overall ordering and ties rather than letting nonlinear side interactions or
fractional conversion artifacts reorder teams. The global power function lets
a compressed set of starter averages use more of the rating scale while the
linear final segment preserves rare 96–99 endpoints. It remains a single
player-derived transform and assigns no result to a team or prestige tier.
Kicker and punter ratings do not enter team strength. A missing required
starting group fails calculation because every
finalized roster must already satisfy the starter contract. There is no
coaching, cohesion, form, Prestige, or random adjustment in the rating formula.
Prestige affects ratings only indirectly through acquired and developed
players.

The player-rating floor is 25. Team ratings are absolute deterministic
transformations of their contributing starters, not season-relative
percentiles, so a team is not expected or forced to reach 25. Identical
starters always produce the same team ratings regardless of the rest of the
league.

New leagues receive deterministic ratings during bootstrap. Existing leagues
retain their persisted ratings during an active season and receive the current
formula through normal roster finalization before their next preseason; reads
never rewrite or repair ratings.

When historical realignment introduces a program, bootstrap reconstructs its
roster through the most recently completed season using current prestige.
The league, entry players, and `program_entry` origins commit in one
transaction. The entry roster participates in the same progression and
recruiting cycle as the rest of the league.

## Annual Supply

Every recruiting year contains 3,372 prospects:

| Stars | Prospects |
| ---: | ---: |
| 5 | 32 |
| 4 | 340 |
| 3 | 1,000 |
| 2 | 2,000 |

The three-star tier is sized for national signing demand. Two-stars are a
lower-rated pool of recruits that programs can use to fill out a class.
Ratings come from one national 25–99 talent continuum, and the exact star
counts are assigned from noisy scouting rank after the whole class is
generated. One-star walk-ons are lower-tail draws generated when a team
needs players to reach 80 after Signing Day. AI planning aims for three
oversignings within the legal allowance of four.

## Preseason Lineup and Redshirts

Roster finalization and new-league creation select the highest-rated starters
at each position. During Set Starters, the user may reorder any position on
the depth chart. The position's first slots are starters. The remaining slots
determine backup order. The command validates
the season, position, previous order, and every player ID before saving the
order and starter changes in one transaction.

Start Season locks the lineup. At offseason progression, backups in the
locked lineup on user and AI teams who have never redshirted use their
redshirt for the completed season and keep their class and rating. Players
with a prior redshirt advance or graduate normally. A redshirt counts toward
the same 80-player roster. Returning redshirt freshmen are eligible for
cuts. Protection applies to new signees and walk-ons.

## Progression

Roster Progression is a read-only preview of departing seniors and returning
players' next class, redshirt status, and rating. Advancing calls `initializeRecruiting()`, which
uses one transaction to:

1. progress returning players and record new redshirts;
2. remove departing seniors from active rosters;
3. retain the required player identity and season history;
4. generate the seeded prospect pool and team recruiting state;
5. move the league from `progression` to `recruiting`.

## Recruiting Loop

Recruiting lasts six rounds. The player can:

1. add up to 25 prospects to the recruiting board, with additional room when
   the school's maximum signing capacity exceeds 25;
2. assign any portion of the weekly point budget;
3. advance one round, allowing AI to spend the remaining feasible budget;
4. review public interest standings and which targets your team leads;
5. continue through round six or select the future **Signing Day** stage in the
   offseason navigation.

The simulation action preserves the current round's submitted allocations,
gives AI control of later rounds, resolves the remaining offers, creates
freshmen, and opens the Signing Day results atomically.

**My Board** shows targets with weekly point fields. **Prospect Market** opens
the list of recruits. Selecting a prospect
shows their board action and a race chart that combines current interest with
forecast gains and bid points. The chart prioritizes current and projected
contenders and shows prospect preferences beneath the chart. Other schools can
be expanded in the same dialog. Prospects on the board can have their weekly
bid edited in either view. Selecting a roster need opens the market filtered
to that position. The chart previews the user's AI-only bid when the user has
no draft allocations for the week. Drafting points updates the user's projected
interest in the chart using only the assigned points. Advancing a week updates
the current interest and standings. Signing Day shows the signed classes.

With zero assigned points, the team follows the same AI plan whether the
player advances one week or selects **Signing Day**. AI-managed weeks can drop
inactive pursuits from the board. With assigned points, the AI honors those
minimums and spends the remaining feasible budget.

The page exposes names, states, positions, stars, national ranks, preferences,
team fit, offers, lifetime points, standings, and commitments. Exact ratings,
future ratings, seeds, and AI scores remain private.
Roster Cuts is the first stage that reveals a freshman's exact current rating.

## Points and Commitments

Weekly budgets range from 100 to 160 by prestige. A team may spend at most 20%
of its budget on one prospect. Initial interest is 40% of team fit, and weekly
interest uses:

```text
interest gain = points × (0.75 + fit / 200)
```

On Signing Day after Week 6, prospects sign in national-rank order. Each signs
with the eligible school that has the most interest. Eligibility requires an
active offer, 10 lifetime points, and room in the class when the prospect
decides. Exact ties use the persisted recruiting seed.

## Persisted State and Commands

`RecruitingState` is a versioned singleton separate from `LeagueState`. It
contains the prospect pool, team boards and totals, round, status, seed,
version, and pending user cut IDs.

Commands in `src/domain/league/commands/recruiting.ts` own initialization, board
updates, round advancement, AI completion, and Signing Day. Each command checks
the expected stage, year, round, status, and version inside its transaction.
Stale or invalid commands leave every store unchanged.

`loadRecruiting()` returns a read-only public projection. The loader and AI
snapshot both derive positional needs and signing room from
`src/domain/recruiting/capacity.ts`. Weekly point edits remain local until
round advancement. Board changes persist immediately.
Conflicts reload IndexedDB instead of merging assumptions into newer state.

## Signing Day and Roster Cuts

Signing Day requires round six and `ready_for_signing_day`. Finalization
resolves remaining commitments, converts each commitment into one freshman,
advances the player ID counter, marks recruiting finalized, and enters
`recruiting_summary` in one transaction. Manual Signing Day and AI completion
share the same result writes.

`initializeRosterFinalization()` validates that aggregate, generates walk-ons
for shortages, and enters `roster_cuts`. Incoming freshmen are protected. User
selections persist immediately and must preserve positional starter minimums.

`finalizeRoster()` keeps the user's cuts, fills any remaining user and AI cuts
with the recommendation engine, validates every 80-player roster, selects
starters, recalculates ratings, prepares preseason, clears prior play-by-play,
deletes recruiting state, and enters `set_starters` atomically.

## Invariants

- IndexedDB is authoritative; loaders are read-only.
- Initial bootstrap, program entry, and annual recruiting are distinct creation
  paths with shared roster rules.
- Each player may use one automatic redshirt, and the season in which it was
  used persists on the active player record.
- Freshmen and walk-ons are created exactly once within guarded transactions.
- Human and AI allocations resolve simultaneously under the same rules.
- Prospect generation and tie resolution are deterministic from persisted
  state and seed.
- Hidden prospect data never crosses the page or AI snapshot boundary.
- The Signing Day results are read-only and preserve public national-rank order.
- Every finalized roster contains exactly 80 players and satisfies every
  starter minimum.
- Identical starting lineups always produce identical offense, defense, and
  overall ratings regardless of player input order.

## Trace the Offseason Actions

- **Advance Week.** [The recruiting workspace](../../src/pages/recruiting/useRecruitingWorkspace.ts)
  submits the draft to `advanceRecruitingRound` in the
  [recruiting commands](../../src/domain/league/commands/recruiting.ts). Follow
  the [weekly model](recruiting-model.md#trace-the-model) from there. The
  [command tests](../../src/domain/league/commands/recruiting.integration.test.ts)
  cover manual bids, AI assistance, and reloads.
- **Preview a bid.** [`loadRecruiting`](../../src/domain/league/loaders/loadRecruiting.ts)
  gets the [bid forecast](../../src/domain/recruiting/bidForecast.ts) from the
  team planner. [The race chart](../../src/pages/recruiting/ProspectInterestRace.tsx)
  updates the user's row from the local draft. The
  [loader tests](../../src/domain/league/loaders/loadRecruiting.test.ts) cover
  the public projection and the difference between eligible leaders and forecast bidders.
- **Finish recruiting.** [Offseason navigation](../../src/domain/league/commands/offseasonFlow.ts)
  sends **Signing Day** to `completeRecruitingWithAi` during an active week or
  to `finalizeRecruiting` once bidding closes. The manual resolve action also calls
  `finalizeRecruiting`. Both commands share `saveRecruitingResults`. The
  [lifecycle test](../../src/domain/league/commands/recruitingLifecycle.integration.test.ts)
  covers atomic signing, reloads, and roster cuts.
