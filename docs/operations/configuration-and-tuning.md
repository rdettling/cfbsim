# Configuration and Tuning

## Purpose

This document identifies the authoritative configuration surfaces, how they
enter runtime behavior, who may mutate them, and the verification risk of
changing them. Subsystem documents own the resulting product rules and
acceptance contracts.

## Configuration Ownership

| Surface | Authority | Runtime path | Mutation rule |
| --- | --- | --- | --- |
| Simulation tuning | `src/domain/sim/tuning.json` | Imported as `SIM_TUNING` by simulation modules | Deliberate tracked model change only |
| Active season settings | `LeagueState.seasonSettings` | Schedule, standings, playoff, and league views | New League and realignment advancement |
| Next-season draft | `LeagueState.nextSeason` | Historical resolution and offseason commands | Stage-gated command in `realignment` |
| Recruiting and AI rules | `src/domain/recruiting/config.ts` | Pure recruiting engine and AI planners | Deliberate tracked product or balance change |
| Roster shape | `src/domain/rosterConfig.ts` | Bootstrap, recruiting, cuts, and starter selection | Deliberate tracked product change |
| Team-rating formula | `src/domain/rosterRatings.ts` | Bootstrap, program entry, annual finalization, odds, rankings, and game resolution | Deliberate tracked balance change |
| Poll-ranking formula | `src/domain/sim/rankingScores.ts` and `rankings.ts` | Preseason initialization, weekly polls, playoff selection input, and final rankings | Deliberate tracked balance change |
| Performance-index formula | `src/domain/league/utils/stats/performanceIndex.ts` and `teamPerformance.ts` | Completed-game performance adjusted by opponent Team Ratings | Deliberate tracked model change |
| Static-data cache epoch | `STATIC_DATA_VERSION` | `src/constants/staticAssets.ts` | Increment once for a released public-data or logo change |
| Persisted-schema epoch | `DB_VERSION` | `src/db/db.ts` | Increment with an exact current-schema change |

Production constants stay with the domain operation that owns their meaning.
Do not introduce a generic configuration registry, environment override, or
second source of truth.

The poll-ranking owner defines the résumé, Performance Index, Evidence Score,
Team Score, and completed-game prior decay. `eval:rankings` runs deterministic
production seasons and audits ranked loss movement, early top-five loss
containment, winner and bye stability,
loss-then-win recovery, Week 14 record composition, exact formula application,
zero prior after eight games, score integrity, and exact replay. It reports the
committed model and never rewrites production values.

The advanced-statistics owner defines the public play metrics, Five
Factors-inspired component weights, opponent-rating adjustment, and index
scale. Performance Index contributes to Poll Score but
does not affect the simulation's forward-looking Team Rating.

## Runtime Flows

### Simulation

`src/domain/sim/config.ts` validates and exposes `SIM_TUNING`. Clock,
playcalling, concepts, defensive intent, outcomes, conversions, and kickoffs
read the relevant fields directly. The engine is stochastic, so tuning changes
must be evaluated over seeded samples rather than individual games.

Offline simulation commands reuse the production resolver. `eval:sim` audits
the committed model, `eval:box-scores` measures representative mixed-strength
seasons, `tune:sim` searches bounded candidates in memory,
`eval:sim-stability` measures held-out behavior and sensitivity, and
`generate:sim-benchmark` owns the external benchmark snapshot. None of the
evaluation or tuning commands rewrites `tuning.json` automatically.

[Simulation Calibration](../systems/simulation-calibration.md) owns metric
denominators, accepted values, hard gates, and benchmark refresh behavior.

### League topology

New League initializes the active settings and draft together. The stage-gated
update command edits the draft in `realignment`. Preview and advancement share
the historical resolver for `currentYear + 1`. The advancement transaction
verifies the draft used for planning before activating the resolved season
settings.

Supported fields contain 2, 4, 12, or 24 teams. The 12- and 24-team formats
both support custom champion bids and priority seeds. The 24-team format also
offers official CFP selection, which checks for the required conferences and
uses the CFP scheduling standards. The year file supplies the historical
default. Historical source resolution may use the closest bundled year.

[Season State Machine](../architecture/season-state-machine.md) owns transition
guards, and [Rankings, Playoff, and Awards](../systems/rankings-playoff-and-awards.md)
owns postseason behavior.

### Recruiting and rosters

Recruiting configuration separates locked product rules from values that may
be deliberately balance-tuned. Class scoring owns public class value;
recruiting configuration owns generation, interest, commitment, and AI
planning; roster configuration owns positional totals, roster capacity, and
starter requirements. Team-rating composition is a deterministic projection
of current starters; it does not own a separate tuning or randomness surface.

`eval:player-ratings` audits the generated national continuum and rarity bands.
`eval:recruiting-balance` reads the same current rules and runs repeated seasons
in memory. Neither command writes configuration, IndexedDB, or tracked data.

[Recruiting Model](../systems/recruiting-model.md) owns formulas and balance
expectations. [Roster and Recruiting Lifecycle](../systems/roster-and-recruiting.md)
owns persistence and annual flow.

### Static data

Static data is an architectural input rather than a tuning surface. Canonical
inputs, generated projections, ingestion, and cache invalidation are owned by
[Static Data System](../architecture/static-data.md). Any script that rewrites
tracked JSON is a model or data change requiring review of the resulting diff.

## Change Risk

| Change | Risk | Required handling |
| --- | --- | --- |
| Documentation-only correction | Low | Documentation integrity checks |
| One bounded tuning value | Medium | Targeted tests, typecheck, and relevant seeded audit |
| Cross-surface simulation tuning | High | Full simulation audit and stability review |
| Recruiting or roster balance | High | Recruiting evaluation and lifecycle scenarios |
| League/postseason topology | High | Lifecycle and 2/4/12/24 postseason scenarios |
| Persisted schema | High | Exact validators, repository tests, destructive epoch bump |
| Canonical or generated data | Medium–High | Static-data build/check and affected domain tests |

Use [Validation and Test Strategy](validation-and-test-strategy.md) to select
the concrete commands.

## Invariants

- Every active setting has one production owner.
- Evaluation commands do not silently accept or persist candidates.
- Persisted settings are fully required current-schema records.
- Schema evolution replaces the current epoch; it does not migrate old saves.
- Generated data changes only through its owning deterministic workflow.
- Missing or malformed input is an error, distinct from a valid product-level
  historical resolution.

## Source Map

- `src/domain/sim/config.ts`: simulation tuning boundary.
- `src/domain/recruiting/config.ts`: recruiting and AI rules.
- `src/domain/recruiting/generation.ts`: national talent, development, scouting, and rating curves.
- `src/domain/rosterConfig.ts`: roster shape.
- `src/domain/rosterRatings.ts`: deterministic team-rating formula.
- `src/types/league.ts`: next-season setting contract and defaults.
- `src/domain/league/commands/nextSeasonConfiguration.ts`: stage-gated settings
  command.
- `src/domain/league/historicalData.ts`: historical source resolution.
- `src/db/baseData.ts`: static-data cache epoch.
- `src/db/db.ts`: persisted-schema epoch.
- `package.json`: evaluation, tuning, generation, and verification commands.
