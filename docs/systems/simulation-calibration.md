# Simulation Calibration

## Purpose

Defines the frozen modern-FBS benchmark, metric denominators, and accepted
runtime comparison contract. Production, score, and margin misses remain
visible diagnostics; replay, state, football relationships, and rating
authority are the hard `eval:sim` gates.

## Frozen Reference

The benchmark pools completed 2023, 2024, and 2025 FBS seasons. Team production
comes from NCAA team-statistics tables. Score distributions use final
FBS-versus-FBS scoreboard contests deduplicated by contest ID.

Field-goal accuracy comes from qualified-kicker rows in the NCAA Field Goals
Per Game tables. The complete team-scoring tables supply made field goals
per game.

The [benchmark snapshot](../../scripts/evaluation/sim/calibration_benchmark.json)
owns production targets, score and margin distributions, tolerances, sample
counts, source templates, and the normalized source checksum. The snapshot
stores aggregate results.

`npm run generate:sim-benchmark` refreshes the snapshot from the network.
`npm run generate:sim-benchmark -- --check` regenerates it in memory and
compares it without writing. Routine simulation audits are offline.

## Metric Denominators

- Scrimmage snaps include runs, pass attempts, sacks, spikes, and kneels. They
  exclude kickoffs, punts, field goals, and tries.
- The resolved-play volume guardrail also excludes kickoff records. Regulation
  return touchdowns are reported separately from offensive touchdowns.
- Onside kicks are reported as combined attempts per game and kicking-team
  recoveries per attempt. The recovery rate is a single tuning parameter.
- Completion rate uses pass attempts excluding sacks. Sack rate uses all
  dropbacks. Interception rate uses pass attempts.
- NCAA rushing totals include sacks, so comparable rushing average includes
  sack attempts and losses even though pass share treats sacks as dropbacks.
- Offensive yards and yards per play include every scrimmage result and
  exclude special teams and tries.
- A red-zone trip begins with the drive's first scrimmage snap from the
  opponent's 20 or closer. A touchdown or made field goal is a score. Touchdown
  trips are also counted separately.
- Red-zone kicking counts regulation trips, field goal attempts, and makes.
  Fourth-down decision counts measure kicks and snaps from the opponent's 20
  or closer in quarters 1–3 with one through four yards to go.
- Goal-to-go snap counts break out regulation touchdowns and attempts by exact
  distance from the 1 through the 10 and by run or pass, including sacks in the
  pass denominator. The three-yard rate is a separate check on goal-line
  outcomes from the drive-level red-zone measure.
- Third- and fourth-down conversions use pre-snap yards to go. Attempt volume
  is combined team attempts per game.
- Open-field short-yardage counts break out regulation third- and fourth-down
  scrimmage snaps with one through three yards to go outside the opponent's 20.
  Run and pass attempt shares and conversion rates are checked separately.
- Open-field rushing counts regulation rushing calls outside the opponent's 20.
  The audit counts touchdowns, gains of zero or less, and gains of at least
  10, 20, 40, and 60 yards.
- Turnovers are interceptions plus lost fumbles. The rushing fumble rate
  counts both retained and lost fumbles. The production comparison counts
  only fumbles lost.

## Play-by-Play Reference

These diagnostic comparisons use regulation snaps in 2023–25 FBS-versus-FBS
regular-season games. Run `eval:box-scores` for the corresponding simulation
counts. [CFBD play-by-play release](https://github.com/sportsdataverse/sportsdataverse-data/releases/tag/cfbfastR_cfb_pbp)

- Goal-to-go snaps from the 3 produced touchdowns on 42.2% of 1,717 snaps.
  Offenses favored by at least seven points scored on 46.1% of runs from the
  3, compared with 33.2% for underdogs of at least seven points.
- Outside the opponent's 20, runs accounted for 87.6% of third-and-1 snaps
  and converted 79.4% of the time. On third-and-3 the run share was 47.5%
  and the run conversion rate was 56.5%.
- Drives with a red-zone scrimmage snap attempted field goals on 25.6% of
  15,429 trips and made 86.1% of those attempts. In quarters 1–3 inside the
  20, teams kicked on 8.6% of fourth-and-1 snaps, 36.9% on fourth-and-2,
  67.3% on fourth-and-3, and 81.6% on fourth-and-4.
- Across 2,264 games, there were 322 interception, 101 kickoff, and 82 punt
  return touchdowns. Compare their rates per game in `eval:box-scores`.

| Open-field rushing gain (125,073 attempts) | FBS |
| --- | ---: |
| 0 or fewer yards | 16.75% |
| 10 or more yards | 15.62% |
| 20 or more yards | 4.67% |
| 40 or more yards | 1.15% |
| 60 or more yards | 0.37% |

## Commands and Acceptance

`npm run eval:sim` is the authoritative single-seed audit. Its default uses
seed `20260809`, 1,000 games at rating differences 0/7/14/21, and exact state,
relationship, rating, and replay gates while reporting production comparisons.
Passing `--rating-differences` with unique comma-separated gaps from `-74`
through `74` runs the same resolver as a diagnostic response grid without
applying or replacing the default checksum baseline. Each gap reports both
teams' yards per play, points per drive, completion rate, sack rate, turnover
rate, explosive-play rate, scoring distribution, win rate, and margin. Extreme
gaps shift the two valid 25–99 team ratings while preserving the requested
difference.

`npm run eval:box-scores` runs the shared production season corpus and measures
every regular-season game across three deterministic roster-and-schedule seeds
by default. It uses the same drive collector and frozen benchmark as
`eval:sim`, but its natural mix of team strengths makes national score and
margin distributions meaningful. It reports pooled metrics, seed-block
variation, and findings grouped as pace, play mix, base efficiency,
explosiveness, turnovers, downs, finishing, kicking, and score distribution.
Structural incompleteness or invalid field position fails the command;
calibration gaps remain diagnostic and do not replace any accepted evaluator.

`npm run eval:win-probability -- --profile smoke` exports a CPU-simulated
season for training and one for validation. The `iterate` profile exports five
training seasons and keeps the same validation season for a given `--seed`.
The starting seed always belongs to validation. Subsequent seeds belong to
training. Reuse an existing export to compare models on the same games.

Each run writes `summary.json` and `games.jsonl` to a fresh directory under
`.artifacts/win-probability`, or under the directory passed to `--output`.
The summary records counts, split seeds, and the reproduction command.
Each JSON line represents one game and includes its pregame probability for
team A, eventual winner, and ordered states. The first state is the opening
snap. Each subsequent snap state reflects the score, clock, and possession
after the preceding play and any resulting drive or period transition. Field
position is measured from the offense's own goal line. Try states capture the
score before the attempt. The final state records the result for charting and
is excluded from model fitting and in-game calibration.

Run `npm run fit:win-probability -- --input <path-to-games.jsonl>` to fit and
compare the score-and-clock baseline and the full game-state model using that
export. The opening point uses the stored pregame probability. Each fit writes `coefficients.json` with
candidate weights ordered by feature name, `report.json` with held-out Brier
score, log loss, and calibration bins, and `examples.html` with sample game
curves. Reports break out regulation, the final five minutes within eight
points, and overtime. The export's split assignments are used as-is.

For more overtime coverage, run `eval:win-probability` with `--profile overtime`
and a separate seed range. This simulates 30 training and 12 validation seasons
and saves the games that reached overtime naturally. Pass that corpus to
`fit:win-probability` via `--overtime-input` alongside the regular `--input`.
The first two overtime rounds fit separate possession and reply models. From
the third round, the model estimates conversion rates for the opening attempt
and for each reply situation, then accounts for a repeated round after
matching results. The report
compares these predictions with the single overtime regression on the same
held-out states and breaks them out by first possession, reply, and shootout.

The browser uses the accepted coefficients in
`src/domain/sim/winProbabilityCoefficients.json`. They come from the
`iterate` corpus starting at seed `20260901` and the `overtime` corpus
starting at seed `20261001`. Offline reports and the browser call the same
predictor. The coefficients estimate outcomes under typical CPU play calling.

`npm run eval:season-balance` is the authoritative full-season competitive-
balance audit. It runs production roster generation, scheduling, game
simulation, record updates, and Week 14 rankings through the shared offline
season corpus. Rankings define the reported Top 5, Top 10, and Top 25 cohorts;
their ordering is an independent product result. Every ranked-cohort record
range remains diagnostic so ranking order cannot become an indirect tuning
control. Ranking-independent undefeated and clean-record metrics are the hard
elite-season gates.

The command supports `smoke`, `iterate`, and `acceptance` profiles containing
1, 10, and 120 independently generated seasons. Acceptance also replays one
seed. Structural or replay failures exit `1`; balance gaps are diagnostic in
smoke and iterate, while acceptance gaps exit `2` with `needs_tuning`.

The [season-balance evaluator](../../scripts/evaluation/seasonBalance/evaluation.ts)
owns the accepted ranges and diagnostic targets. The
[historical reference](../../scripts/evaluation/seasonBalance/historicalReference.ts)
supplies the modern FBS-only comparison. Every simulated team plays twelve
FBS opponents, so the acceptance ranges allow more elite losses than the
historical sample. Ranked-cohort losses, the No. 1 loss distribution, and the
strongest preseason team's expected losses are diagnostics.

Odds-implied records and Prestige 7 rating and record distributions help
distinguish schedule difficulty from realized results and tier averages from
roster-cycle variation within a tier. Representative-season margin mean,
deviation, and P25/P50/P75/P90 must stay within the frozen score-distribution
tolerances.

The historical report also retains the broader 2014–2025 non-COVID reference
and per-season rows. Historical undefeated and zero-or-one-loss counts are raw
upper context because extra FBS games can only remove teams from those groups.
Ranked-loss twelve-game equivalents are computed per team as
`losses * 12 / FBS games`. Historical ranked cohorts use the bundled final
ranking and remain contextual; they never evaluate or constrain the app's
Week 14 ranking calculation.

`npm run tune:sim` runs the real resolver over three deterministic 200-game
equal-team seeds. It searches 13 bounded global controls from causal and
drive-consistency basins, groups them by calibration stage, and prints the two
refined finalists as a shortlist with the best candidate first. It always
restores committed tuning and never writes `tuning.json`.

`npm run eval:sim-stability` regenerates that candidate, measures committed and
candidate tuning over five disjoint 1,000-game held-out blocks, and evaluates
all ±5% parameter perturbations on three shared 200-game seeds. Each parameter
is labeled with the same causal stage used by the tuner. Production and rating
gaps are findings; malformed data, invariants, nondeterminism, seed overlap, or
leaked tuning fail the command. The tuner and sensitivity audit reject starting
values outside their configured bounds before simulating games.

The [rating preservation check](../../scripts/evaluation/sim/calibrationMetrics.ts)
owns the win-rate and margin bands for the current rating model and requires
win rates to increase strictly with rating difference. The representative
box-score corpus supplies the mixed-rating comparison for national score and
margin diagnostics.

## Calibration Order

Interpret candidate changes in causal order: pace, play mix, base efficiency,
explosiveness, turnovers, downs, finishing, kicking, and finally the resulting
score distribution. Re-measure downstream groups after an upstream change
because their totals depend on it. Evaluate candidates with the equal-team
production audit, representative box-score corpus, rating-response audit,
and season-balance acceptance. For a near-boundary season result, use
independent seeds and the observed gameplay effects to judge the change.
Keep the historical targets fixed during gameplay tuning.

## Accepted Baseline

The [committed tuning](../../src/domain/sim/tuning.json) is the accepted
runtime baseline. The [simulation evaluator](../../scripts/evaluation/sim/evaluation.ts)
owns its replay checksum. It hashes complete drive artifacts, so changes to
the persisted record shape can change the checksum. Verify that gameplay
metrics match before updating the replay checksum for a shape change.

Use audit output for current results. Change the baseline for a concrete
gameplay problem or a deliberate benchmark refresh and verify the rating
preservation bands. [League News](league-news.md#offline-audit) owns the
downstream news-content check.
