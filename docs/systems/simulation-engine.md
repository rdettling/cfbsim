# Simulation Engine

## Purpose

Explains how a single game is simulated in CFB Sim, from possession initialization through finalization and persistence handoff. This covers both batch simulation (`advanceWeeks`) and interactive/live simulation (`useGameSim`).

## Simulation Model

The engine models football as a sequence of drives and plays. A drive records
its opening offense and defense, starting field position, and result. A try
after a defensive touchdown uses the scoring team as the offense. The drive's
offensive point total belongs to the team that began the drive.

A play combines:

- Situation: down, yards-to-go, field position, score margin, quarter/clock.
- Choice: an exact offensive-concept/defensive-intent matchup, fourth-down
  special-teams call, contextual spike/kneel call, or untimed conversion call.
- Outcome: yards/result event (completion, sack, fumble, touchdown, etc.).
- Participants: exact starter IDs for every applicable offensive, defensive,
  and specialist role.
- Time effect: exact regulation start/end snapshots, elapsed seconds,
  out-of-bounds state, tempo, charged timeout, and clock events; overtime is
  explicitly untimed.

The game result is produced by accumulating drive outcomes into `scoreA/scoreB`,
updating winner/result metadata, and then persisting one nested
`GameDetailRecord`. Only completed play and drive result unions cross that
boundary; transient empty results used while resolving a play or drive are
rejected by persistence.

## Execution

1. **Game initialization**
- `hydrateGame` converts a persisted `GameRecord` into an in-memory `SimGame`.
- `startGameSimulation` resets the score, clock, timeouts, and result, then
  starts the opening possession. The current `SimContext` binds the game,
  starters, offense, defense, and overtime possession. The possession
  determines whether the drive uses regulation timing. Score margin is
  derived from the live score.

2. **Play and drive resolution**
- `stepGameSimulation` advances one play. Drive resolution dispatches to
  scrimmage, kicking, clock management, or an untimed try. It resolves the
  call, timing, scoring, participants, and play text.
- In field-goal range, the CPU weighs yards to go, the chance of making the
  kick, and the deficit relative to time remaining. The decision uses a draw
  keyed to the snap so the live preview and resolver agree. The late-game
  points-needed override still applies. Outside range, field position and
  distance determine whether the CPU punts or goes for it.
- Ordinary third-down outcomes can scale positive gains independently of
  fourth downs and two-point tries.
- A touchdown awards six points and opens a try in the same drive. Terminal
  touchdowns may skip a try when one or two points cannot tie or decide the game.
- `advanceSimulationDrive` repeats the same step until the drive and any try
  are complete. The callers supply automatic or user-selected instructions.

3. **Game-level transitions**
- `gameSimulation.ts` owns possession changes, the halftime kickoff,
  regulation completion, overtime, and the final result. After halftime the
  opening receiving team switches and the next drive starts from a kickoff,
  including when the half ended on a punt or turnover.
- Overtime starts after tied regulation. The first two rounds use paired full
  possessions. Later rounds use paired two-point attempts.

4. **Batch and live integration**
- `advanceWeeks` runs `simGame` for each unplayed game in the target weeks.
  It builds game details and stories, updates records and rankings, and commits
  the simulation batch.
- The live session adapts coaching controls into play instructions and buffers
  the shared simulation's drive and play records. The hook publishes completed
  drives incrementally. `finalizeGameSimulation` atomically writes the final
  game, its detail and story, and league state.

```mermaid
flowchart TD
  A["Batch or live starts game"] --> B["startGameSimulation()"]
  B --> C["stepGameSimulation() or advanceSimulationDrive()"]
  C --> D["Resolve play and any try"]
  D --> E{"Drive complete?"}
  E -- no --> C
  E -- yes --> F{"Advance possession or finalize result"}
  F -- next possession --> C
  F -- final result --> G["Return artifacts to the batch or live caller"]
```

## Game Rules

The timing and overtime references below are scoped against the
[NCAA Football Rules Book](https://ncaaorg.s3.amazonaws.com/championships/sports/football/rules/PRMFB_RulesBook.pdf).
This is a lightweight simulation model, not a complete rules engine; modeled
omissions are stated explicitly.

- **Play-calling weights**: `choosePlayType` adjusts pass probability by down/distance and late-game score/clock context; bounded by tuning min/max.
- **Offensive concepts**: automatic calls choose inside, outside, option,
  quick, intermediate, deep, screen, or play action from situation-aware
  weights. Coach mode submits the same typed calls directly.
- **Defensive intent**: automatic defenses choose Base, Loaded Box, Coverage,
  or Pressure from situation-aware weights. The selection is keyed by play ID,
  does not consume outcome randomness, and forms one persisted matchup with
  the offensive concept. Defensive coach calls use the same path.
- **Automatic offensive strategy**: `chooseAutomaticOffensePlan` coordinates the
  call, tempo, offensive timeout, and transient follow-up intent from the live
  score and clock. In late Q4 field-goal range, when a normal scrimmage snap can
  exhaust regulation and three points can win or force overtime, it either
  kicks immediately or calls one inside setup run, drains an available timeout
  toward three seconds, and kicks next. The pending kick survives a natural
  clock stop or loss beyond ordinary range while the make probability is positive. Closeout-specific timeout and
  follow-up intent apply only while the automatic call remains authoritative;
  a manual call uses ordinary automatic clock management unless its timeout is
  explicitly set to Use or Hold. Field goals are legal on any down; punts
  remain fourth-down-only.
- **Final regulation snap**: when no ordinary scrimmage play can leave time
  on the clock, a team within one score chooses from useful scoring attempts.
  The CPU compares the kicker's actual make probability with sampled touchdown
  chances for inside runs and quick, intermediate, and deep passes. A tying
  field goal gets half the value of a winning score, using even overtime odds
  as an approximation. A tied offense uses the comparison when a field goal
  is possible. The defensive calls and play outcomes are sampled separately
  from the game, so the comparison consumes no gameplay randomness.
- **Kickoffs**: the kicking team's coach can choose Kick Deep or Onside Kick.
  The CPU normally kicks deep. When trailing in the fourth quarter, it
  budgets time for a defensive stop and the scoring drives it still needs,
  accounting for timeouts and the two-minute stoppage. It tries an onside kick
  when the clock is too short for that plan
  and enough time remains to score after a recovery. Deep kicks resolve as
  touchbacks or returns, including return touchdowns. Onside kicks travel at
  least ten yards in the model and end at the recovery spot, where the team
  that recovers starts its offense. The kickoff spot is the kicking team's
  35-yard line or its 20 after a safety. Live kickoffs consume regulation time.
- **Punts**: gross distance depends on the starting punter's rating and field
  position. Punts to the end zone are touchbacks at the receiving 20.
  Returnable punts can gain yards or score a touchdown. The punt and its return
  share a play record and clock timing.
- **Field goals**: the starting kicker's rating shifts accuracy and effective
  distance on the make-probability curve. Very long attempts reach a zero
  chance of scoring. The CPU treats a kick as in range when that same probability
  reaches the threshold in tuning. Live defensive prompts use the same calculation.
- **Outcome sampling**: `simPass` and `simRun` apply the chosen concept profile
  and defensive matchup profile after the offense-vs-defense execution factor.
  Concepts and intent adjust rate and yardage shape while individual player
  ratings on scrimmage plays affect attribution through the participant selector.
  Interceptions and lost fumbles carry a turnover spot separately from credited
  offensive yards. An interception return can score when it reaches the goal
  line. The passer and interceptor keep their ordinary statistics.
- **Goal-line outcomes**: distance to the goal line smoothly reduces average
  rush yardage and positive pass gains. An offense with a rating advantage
  retains more of those gains. The same adjustment applies to ordinary
  scrimmage and two-point tries.
- **Late-down short yardage**: the CPU's pass tendency rises smoothly with
  yards to go, with separate third- and fourth-down curves. Runs that reach
  the last yard before the sticks face more resistance on third and fourth
  down. Gains that break through the front retain their yardage. The effect
  fades as the distance to go grows and as the goal-line adjustment takes over.
- **Rushing fumbles**: a loose ball ends the play at the fumble spot. The
  runner keeps the yards gained or lost before the fumble and is credited
  with a fumble either way. An offensive recovery goes to the runner and
  follows ordinary down and sideline timing rules, including a turnover on
  downs if the fourth-down gain falls short. A defensive recovery ends the
  possession and is recorded as a lost fumble. The defender who forced the
  fumble gets credit on both outcomes. Two-point tries keep their separate rules.
- **Interception field position**: in regulation, a play-keyed sample uses the
  pass concept to locate the catch. In the field of play, the defender may
  return the ball, with the return capped at the opponent's 1. The simulator
  downs end-zone catches for a touchback at the defending 20. The new
  possession uses the resulting spot. Offensive yards and the interception
  probability are independent of the return, and overtime and tries retain
  their existing possession rules.
- **Touchdown tries**:
  - Touchdowns award six immediately. Extra points use the starting kicker and
    a fixed 95.5% tuned probability; kicker rating does not affect the result.
  - Two-point attempts reuse the normal team-rating, concept, defensive-intent,
    outcome, participant, and text paths from the 3-yard line.
  - Try participants are persisted, but two-point attempts do not count toward
    ordinary attempts, yards, touchdowns, first downs, plays, or turnovers.
  - Automatic regulation tries compare projected win chances after zero, one,
    or two points. The projection works backward from the final score through
    alternating possessions with neutral drive scoring rates and allows either
    try after a future touchdown. It interpolates for the current clock and
    favors kicking by a margin that shrinks to zero as regulation runs out.
- **Clock behavior**:
  - Live-ball time and post-play runoff are sampled independently from a
    deterministic play-keyed source that does not consume football randomness.
  - Each game receives one deterministic identity-keyed runoff multiplier from
    `0.65` through `1.35`. Game and team IDs make the seed unique but no team
    quality enters the value. Both teams share it for the entire game,
    producing realistic fast and slow environments without changing either
    team's player-derived strength.
  - Tempo modifies runoff only. Current NCAA first-down and out-of-bounds
    windows determine whether runoff occurs.
  - Q2/Q4 two-minute timeouts and all period boundaries are persisted as exact
    events; elapsed time is clamped at the boundary.
  - Normal, hurry-up, and chew-clock tempo modify runoff only. Automatic tempo
    remains conservative and coach mode may persist one choice for a possession.
  - Each team has three charged timeouts per half. A pre-snap intent charges a
    timeout after the play only when the clock would otherwise run. Ordinary
    and manual timeout requests stop the clock immediately; the automatic
    field-goal closeout may deliberately consume bounded post-play runoff before
    charging its timeout. Halftime resets the runtime count and historical
    counts are derived from play timing.
  - Contextual spikes and kneels use the starting QB, exact keyed timing, normal
    down progression, and the same resolver as ordinary calls.
- **Halftime/game boundaries**:
  - Quarter rollover handled by the regulation timing resolver.
  - Halftime ends the drive and starts the next possession with a kickoff.
- **Overtime**:
  - A defensive return touchdown ends overtime on the play.
  - The CPU goes for it when a fourth-down kick is out of range. In range,
    the opening offense uses the usual kick preference. The answering offense
    kicks on fourth down when three points can win or extend the game and goes
    for it when it needs a touchdown.
  - The first overtime permits an extra point or two-point try after a
    touchdown; the CPU kicks unless two points are required to match.
  - The second overtime retains full possessions but requires two points after
    every touchdown.
  - The third and later overtimes contain exactly two alternating two-point
    attempts per period. Overtime remains untimed and Team A goes first.
  - Timeout management is regulation-only. The simulator does not model the
    NCAA timeout allowances for the first, second, or third-and-later extra
    periods.
  - Interactive path tracks `inOvertime`, possession count, and repeated rounds.

## Invariants

- Drive and play IDs are deterministic game-local values derived from the game,
  drive number, and play number.
- Participant selection is starter-only and uses a deterministic stream keyed
  by play ID and role. It never consumes football-outcome randomness.
- Automatic defensive intent uses a separate play-keyed stream. Manual and
  automatic defensive choices therefore do not shift the outcome random stream.
- Every required participant ID is persisted once and is the sole source for
  play text, game logs, UI projections, and news-derived player performances.
- Player game logs count sacks taken and yards lost separately from pass
  attempts. Spikes count as attempts with no receiver target. Completions,
  incompletions, and interceptions credit the intended receiver with a target.
- Punts persist the gross kick distance separately from scrimmage yards and
  any return. A punt reaching the receiving goal line is a touchback. The
  game log credits the punter with gross yards, punts, and touchbacks.
- Every play persists one exact `PlayCall` and `PlayTiming`; `playType` is the
  corresponding coarse statistical category and `yardsLeft` is always the
  pre-snap distance.
- Try calls and timing are explicit persisted variants. A touchdown and its try
  remain separate score transitions in one drive, and try artifacts are the
  sole source for conversion text, participants, and kicker credit.
- Regulation `SimGame` state owns the current timeout counts. Persisted history
  reconstructs usage from `PlayTiming.chargedTimeoutAfter` instead of storing a
  duplicate final total.
- The active drive alone owns the transient automatic field-goal follow-up
  intent; it is cleared by the kick, a manual override, or drive completion and
  is never persisted as authoritative league state.
- Every persisted `GameRecord` has one exact shape. Upcoming games carry the
  initial regulation clock and null outcome fields; completed games carry a
  finished regulation clock, aligned winner/results, non-tied scores, and a
  finite watchability value. Repository reads and all game write owners reject
  any other shape.
- `GameRecord` and in-memory `SimGame` must remain consistent on score, winner,
  overtime, and clock metadata before persistence.
- Interactive and batch paths use the same single-play resolver and 200-play
  drive safety limit. The seeded parity test compares the final game, drives,
  and plays through the overtime shootout.
- `starters` cache is assumed available for text/player-log generation quality.
- Published story copy is seeded by game ID and may only use facts extracted
  from persisted game, drive, play, player-log, and dynasty context.

## Failure Handling

- Missing league/game in prep paths throws and aborts flow.
- If a game is already complete, interactive setup bypasses simulation and returns stored artifacts.
- Any batch or interactive drive that reaches 200 plays throws instead of
  continuing indefinitely.
- Overtime tie loops rely on winner emergence; UI auto-sim also guards its
  game-level loops.
- Schedule anomalies (same team multiple games/week) are tolerated at orchestration layer with warnings, not hard failures.

## Source Map

- `src/domain/sim/engine.ts`
  - batch entry point `simGame`, hydration, and final response construction
- `src/domain/sim/gameSimulation.ts`
  - shared game initialization, play and drive stepping, possession
    transitions, halftime, overtime, and final results
- `src/domain/sim/drive.ts`
  - drive lifecycle, `stepInteractiveDrive` dispatch, and the shared safety limit
- `src/domain/sim/regulationResolution.ts`, `tryResolution.ts`
  - regulation-play and untimed-try resolution behind the shared drive entry point
- `src/domain/sim/statistics.ts`
  - starter-cache loading and deterministic participant-linked player logs
- `src/domain/sim/participants.ts`, `participantRules.ts`, and `participantValidation.ts`
  - role selection, applicability rules, and team/position/starter validation
- `src/domain/sim/clock.ts`
  - deterministic regulation/overtime timing, tempo, stop windows, two-minute
    timeouts, charged timeouts, and period transitions
- `src/domain/sim/clockManagement.ts`
  - exact live instruction validation, automatic tempo/timeout/action strategy,
    contextual availability, and timeout accounting
- `src/domain/sim/conversions.ts`
  - try strategy, fixed extra-point sampling, two-point result mapping, timing,
    terminal-skip rules, and conversion validation
- `src/domain/sim/regulationTryStrategy.ts`
  - regulation conversion decisions based on score, time, and future possessions
- `src/domain/sim/playcalling.ts`
  - `chooseAutomaticOffensePlan`, `choosePlayType`, `pointsNeeded`
- `src/domain/sim/concepts.ts`
  - call labels, validation, situation-aware selection, and concept maps
- `src/domain/sim/defensiveIntents.ts`
  - defensive labels, validation, situation-aware keyed selection, and matchup lookup
- `src/domain/sim/outcomes.ts`
  - context-aware `simPass` and `simRun` and distance-based goal-line shaping
- `src/domain/sim/fieldGoals.ts`
  - field-goal distance, make probability, automatic range, and attempt resolution
- `src/domain/sim/punts.ts`
  - gross punt distance, returns, and receiving field position
- `src/domain/sim/kickoffs.ts`, `kickoffResolution.ts`, and `returns.ts`
  - kickoff outcomes, clock and possession transitions, and the shared return
    distance distribution
- `src/domain/sim/interceptions.ts`
  - interception catch depth, return yardage, and turnover spot
- `src/domain/sim/plays.ts`
  - participant-linked play text and situation headers
- `src/domain/sim/orchestrator.ts`
  - `advanceWeeks`, `prepareInteractiveLiveGame`, `finalizeGameSimulation`
- `src/components/sim/gameSimSession.ts`
  - coaching instruction adapter and buffering for live drive/play artifacts
- `src/components/sim/useGameSim.ts`
  - React adapter for preparation, `advance('play' | 'drive' | 'game')`,
    incremental publication, controls, and final persistence
- `scripts/evaluation/sim/evaluation.ts`, `evaluationMetrics.ts`,
  `evaluationAudit.ts`, `evaluationGates.ts`, and `calibrationMetrics.ts`
  - deterministic scenario/metric collection, game and relationship gates,
    modern-FBS production comparisons, and the authoritative rating contract
    (`npm run eval:sim`)
- `scripts/evaluation/sim/calibrationBenchmark.ts` and
  `scripts/generate_sim_benchmark.ts`
  - frozen 2023–25 NCAA aggregate, exact metric contract, source parsing, and
    explicit networked benchmark refresh/check
- `scripts/evaluation/sim/tuner.ts` and `scripts/tune_sim.ts`
  - scoped deterministic production candidate search (`npm run tune:sim`)
- `scripts/evaluation/sim/stabilityAudit.ts`, `stabilityStatistics.ts`, and
  `scripts/eval_sim_stability.ts`
  - held-out candidate validation and common-seed sensitivity diagnostics
    (`npm run eval:sim-stability`)
