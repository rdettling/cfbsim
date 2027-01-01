# Recruiting Model

## Purpose

This document owns the competitive model that converts public prospect
quality, team fit, positional need, competition, and weekly points into
commitments and class rankings. Lifecycle and roster rules belong in
[Roster and Recruiting Lifecycle](roster-and-recruiting.md).

## Product Contract

- Stronger programs usually sign stronger classes.
- Five-stars concentrate among prestige 6–7 programs, while four-stars remain
  uncommon at prestige 1–2 programs.
- No prestige tier is prohibited from pursuing or signing a prospect.
- Fit, need, recent success, competition, and point allocation allow upsets.
- Players and AI evaluate talent from the same public information.
- Each school plans its weekly bids independently using results from completed
  weeks. All bids for the current week are revealed together.
- Class scoring rewards elite quality with diminishing value for depth.

## Public Talent

Every ranked prospect begins on one national latent-talent continuum rather
than inside a star-specific rating distribution. Freshman talent maps through
the following 25–99 percentile curve:

| National percentile | Freshman rating |
| ---: | ---: |
| 0 | 25 |
| 1 | 27 |
| 5 | 29 |
| 10 | 29 |
| 25 | 34 |
| 50 | 50 |
| 75 | 60 |
| 90 | 69 |
| 95 | 76 |
| 99 | 86 |
| 99.8 | 92 |
| 99.98 | 96 |
| 99.998 | 98 |
| 99.9995 | 99 |
| 99.99995 | 99 |
| 100 | 99 |

The extreme tail rises more slowly from 86 through 99 so ratings of 95 and
above remain nationally exceptional. Standard one-star walk-ons use a
lower entry draw of `Normal(-1.60, 0.35)` and a below-average development draw
of `Normal(-0.90, 1)`. This preserves occasional walk-on breakouts without
making their senior expectation exceed a ranked two-star's.

Each prospect also receives an independent standard-normal development value.
Senior latent talent preserves strong career correlation while allowing
development outliers:

```text
senior latent talent =
  0.30 × freshman latent talent
  + sqrt(1 − 0.30²) × development
```

Senior talent maps to a separate curve whose 50th, 90th, 95th, and 99th
percentiles are 66, 84, 89, and 93. Every whole rating point of career growth
is independently assigned to the freshman-to-sophomore,
sophomore-to-junior, or junior-to-senior transition with 50%, 35%, and 15%
probability. Those are national timing expectations rather than a fixed path
for an individual. Ratings do not decline, and only the resulting four class
ratings persist.

Stars are scouting labels assigned after the full national pool is generated.
The configured exact counts receive five through two stars in descending order
of:

```text
scouting score =
  0.50 × freshman latent talent
  + 0.50 × senior latent talent
  + Normal(0, 0.55)
```

This keeps stars strongly informative while permitting adjacent-tier overlap,
misses, and breakouts. The scouting order is the public national rank. Exact
freshman and future ratings, along with the scouting inputs, remain hidden
during recruiting. A hidden ten-point range containing the freshman rating is
retained with the prospect and later becomes recruiting history.

AI public talent value uses the same visible stars and within-star national
rank available to the player:

```text
public talent =
  0.90 × (stars × 20)
  + 0.10 × within-star national-rank percentile
```

Playing-time fit uses the common expected freshman rating for the public star
label, not a prospect-specific hidden estimate:

| Stars | Expected freshman rating |
| ---: | ---: |
| 1 | 30 |
| 2 | 42 |
| 3 | 56 |
| 4 | 67 |
| 5 | 79 |

## Team Fit

Ordinary fit combines four prospect preferences whose weights sum to 100:

- prestige from the team's 1–7 level;
- proximity through same-state affinity;
- playing time through starter opportunity and positional roster room;
- recent success through the team's national rank.

The prestige and AI scoring parameters for each star tier
live in [recruiting configuration](../../src/domain/recruiting/config.ts).
Fit is team-specific and clamped to 0–100. Four- and five-star prospects use a
nonlinear prestige blend. Four-stars use a gentler curve so more programs can
make competitive offers:

```text
elite prestige fit = 100 × ((prestige − 1) / 6)^exponent
exponent = 1.7 for four-stars, 2 for five-stars
elite fit = 0.10 × ordinary fit + 0.90 × elite prestige fit
```

Three-star prospects use a strong linear prestige blend:

```text
three-star fit = 0.35 × ordinary fit + 0.65 × prestige fit
```

These curves preserve program-quality separation as generated classes replace
bootstrap rosters without creating eligibility cutoffs. Two- and one-star fit
remains entirely preference-driven. A shortage of starters receives hard AI
priority only for three- and two-star targets.

Initial-roster allocation works without annual rounds and point spending.
Elite recruits in that allocation use the squared prestige curve,
three-stars receive a strong linear signal, and lower labels receive a weaker
linear signal. Seeded individual preference noise and a willing-destination
set create overlap without assigning or targeting any team's eventual rating.

## AI Strategy

The pure AI strategy follows three stages:

```text
rank eligible candidates → admit active pursuits → allocate weekly points
```

Candidate scoring starts with 35% public talent, 30% fit, 25% positional need,
and 10% competition viability. A stable, seeded preference gives each school
its own order among similar prospects. That preference varies more for depth
targets than for nationally ranked elite prospects. Below a fit of 31,
three-stars receive a score penalty equal to the shortfall. This makes
well-fitting two-stars a viable target for schools likely to lose
three-star races.

Each school receives its own board and budget alongside the same snapshot of
commitments and cumulative interest from bids resolved in previous weeks.
AI schools cannot see other schools' watchlists or current bids. Several
schools can independently open a pursuit on the same prospect in the same week.
Weekly bids add interest. All prospects decide on Signing Day.
The player-facing bid forecast previews those independent bids for the current
week without feeding any forecast back into an AI school's plan.

An active pursuit requires 10 lifetime points. A single rival within reach
of a weekly bid is a viable opening at any star tier. A crowded race or a
lead that is difficult to close makes joining less attractive. Teams open their best
fundable pursuits within their own class target, board capacity, and budget.
In the last three weeks, teams compare the pursuits they lead with their base
slots and starter needs. Teams missing either target prioritize safer
recruits. They may resume one previously funded elite pursuit when the school
fits the recruit and a capped bid could close the gap.

Submitted user allocations remain exact minimums within legal capacity, even
after the assistant reaches its signing target. A new manual bid can qualify
the user for a pursuit without blocking a rival's AI admission that week.
New admissions first receive the points needed to reach 10 lifetime points.
Before the final week, schools with room on the board and points left after
those admissions may open one extra challenge against a sole established rival
they could catch with a capped bid. The remaining budget tops up bids in priority
order.
AI boards contain active pursuits, while the player's board may also contain
unfunded watchlist entries.

## Class Ranking

Signing Day scores stars, not hidden ratings or national rank. Recruits
are ordered from highest to lowest stars:

```text
star value = stars²
slot weight = exp(-0.5 × ((slot − 1) / 17)²)
class score = Σ(star value × slot weight)
```

Every recruit adds positive value, with diminishing weight beyond a normal
class size. Teams rank by the unrounded score; the UI displays one decimal.
Exact-score ties use team name.

## Balance Contract

Repeated seeded evaluation checks:

- deterministic replay and input-order invariance;
- one commitment per prospect and legal team capacities;
- base classes filling without systematic walk-ons;
- reasonable oversigning and signed supply by star tier;
- positive prestige-to-class-score correlation;
- distinct low-, middle-, and elite-tier class quality;
- occasional lower-tier wins;
- legal final rosters and complete starter coverage.

The annual supply targets a signing for every three-star. The report tracks
unsigned prospects by tier alongside meaningful contention, low-prestige
elite share, class sizes, and score ties. A three-star can finish unsigned
when no eligible school has an active offer. The competition report shows
the share of the total pool at each star tier receiving at least 10 lifetime
points from two or more schools.
It also counts how many prospects are still on the boards of at least two such
schools on Signing Day. The league-wide competition rate uses only prospects
who received at least one meaningful bid as its denominator. Each team-season
also records offense, defense, overall,
roster-mean, and the 23 non-specialist starters that contribute to the team
rating, including their elite-rating counts. These diagnostics expose how the
player distribution becomes the mature roster and team-rating distribution
without involving game simulation.

The audit reports prestige movement as a diagnostic. It applies the prestige
rules to rankings based on roster strength. A multi-year simulation with
completed games measures how often prestige changes during normal play.

Mature-roster overlap is measured as the share of within-season team pairs in
which the lower-prestige team has the strictly higher overall rating. Ties are
reported separately. Initial diagnostic targets express the intended product
shape without acting as recruiting acceptance gates:

| Prestige gap | Lower tier rated higher |
| ---: | ---: |
| 1 | 20–35% |
| 2 | 5–15% |
| 3 | 0–2% |

Larger gaps remain visible diagnostics. These comparisons use absolute team
ratings and never normalize a league's best or worst roster to a fixed endpoint.

```bash
npm run eval:recruiting-balance -- \
  --seed 20260727 --seeds 3 --seasons 4 --replay-seeds 1
```

The effort benchmark starts each policy from the same first-year team,
roster, and prospect pool. It compares AI-only recruiting, up to two maximum
bids by national rank in Weeks 3 and 4, and up to two maximum bids informed by
Prospect Market in five schedules. Those policies look for the highest-ranked
prospects who fill different roster needs, could lead after a maximum bid,
and would receive less than that bid from the AI. They bid in Weeks 1 and 2,
Weeks 3 and 4, Weeks 2 and 6, Week 6 only, or every week. The report compares the
AI class score with the same-prestige peer average. It counts outcomes above or below
the same school's AI baseline and tracks manual targets signed only in the
manual run. It uses the production walk-on, cut, and starter rules to measure
roster strength alongside class scores. Bid counts describe effort. Completion
time is measured in the app.

```bash
npm run eval:recruiting-effort -- --seed 20260727 --seeds 3 --tiers 2,4,7
npm run eval:recruiting-effort -- --seed 20260727 --seeds 3 --team 'Boise State'
```

The deterministic player-rating audit owns the national 90+, 95+, 98+, and 99
rarity bands, class percentiles, star-label means, monotonic development,
50%/35%/15% timing shares, three-star-over-five-star senior crossover, and
walk-on ordering. Its multi-league active-roster report also records initial
team-rating percentiles, star composition, and lower-prestige rating inversions
for direct comparison with the mature-roster recruiting diagnostics:

| Rating | Players per active league |
| ---: | ---: |
| 90+ | 200–300 |
| 95+ | 25–50 |
| 98+ | 3–8 |
| 99 | 0–2 |

```bash
npm run eval:player-ratings
```

## Invariants

- AI receives no exact ratings, future ratings, or hidden
  bonuses.
- All teams use the same public talent, fit, capacity, and commitment rules.
- AI considers other schools' recruiting activity only after the week in which
  it occurred. Opponent boards and current allocations are outside the team's
  planner input.
- Recruiting formulas stay in pure domain modules; persisted commands only
  coordinate and apply their results.

## Trace the Model

- **Generate prospects.** [Generation](../../src/domain/recruiting/generation.ts)
  assigns talent and stars. [Public value](../../src/domain/recruiting/publicValue.ts)
  and [fit](../../src/domain/recruiting/fit.ts) supply inputs to the team planner.
- **Plan a week.** [`prepareRecruitingRound`](../../src/domain/recruiting/aiRound.ts)
  builds the snapshot and applies the output of the
  [team planner](../../src/domain/recruiting/aiStrategy.ts). The planner ranks
  candidates, admits pursuits, and allocates points. The
  [strategy tests](../../src/domain/recruiting/aiStrategy.test.ts) cover the
  public-information boundary, manual bids, and forecast parity.
- **Resolve bids and commitments.** The [resolver](../../src/domain/recruiting/resolution.ts)
  applies weekly bids and evaluates [eligible schools](../../src/domain/recruiting/standings.ts)
  on Signing Day. The [resolution tests](../../src/domain/recruiting/resolution.test.ts)
  cover late comebacks and signing capacity.
- **Rank classes and evaluate a full cycle.** [Class scoring](../../src/domain/recruiting/classScoring.ts)
  feeds the Signing Day results. The [evaluation runner](../../scripts/evaluation/recruiting/recruitingCycle.ts)
  uses the same pure planner and resolver as the app.
