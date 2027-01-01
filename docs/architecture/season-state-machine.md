# Season State Machine

This document owns the legal annual stage graph and the command responsible
for each transition. System documents define the work performed inside those
commands.

## Stage Graph

| Phase | Stages |
| --- | --- |
| Preseason | `set_starters → non_conference` |
| Season | `season` |
| Offseason | `summary → realignment → progression → recruiting → recruiting_summary → roster_cuts` |

A new dynasty starts at Set Starters. Roster Cuts opens Set Starters for the
next season. Preseason and Season display the year being prepared or played.
Offseason displays the year that just ended. Realignment increments the
persisted year when it applies the next season’s configuration, so subsequent
offseason commands operate on that next year while the calendar still labels
the offseason by the completed year.

`src/constants/stages.ts` is the exhaustive stage catalog and owns each stage's
route metadata.

## Transition Ownership

| Source | Destination | Owner |
| --- | --- | --- |
| `set_starters` | `non_conference` | `changePreseasonStep` |
| `non_conference` | `set_starters` | `changePreseasonStep` |
| `set_starters` or `non_conference` | `season` | `initializeSeason` |
| `season` | `summary` | guarded completion after the national championship and every current-year game resolve; final rankings, memory, and player-season totals commit atomically |
| `summary` | `realignment` | `advanceOffseasonStage` |
| `realignment` | `progression` | `advanceOffseasonStage` |
| `progression` | `recruiting` | `initializeRecruiting` |
| `recruiting` | `recruiting_summary` | recruiting round and finalization commands |
| `recruiting_summary` | `roster_cuts` | `initializeRosterFinalization` through `advanceOffseasonStage` |
| `roster_cuts` | `set_starters` | `finalizeRoster` |

`OffseasonAdvanceStage` excludes `recruiting` and `roster_cuts`, which have
their own commands. `advanceOffseasonToStage` can advance through those commands
to a later offseason stage or stop at Set Starters. Each transition remains
an atomic commit, so a failed request resumes from the last committed stage.

During the offseason, selecting a completed Summary, Setup, Progression, or
Signing Day opens a read-only review. The calendar marks the persisted stage
as current. Recruiting closes when Signing Day is finalized.

Preseason navigation saves its current step and permits revisiting the other
step while retaining lineup and schedule edits. The Start Season action is
available from either step. It keeps saved choices, uses the default starters
at unedited positions, and fills open games automatically. The season calendar
uses `advanceWeeks` once the season is active.

## Transition Rules

- Every command validates the persisted source stage.
- Season completion returns without mutation while any current-year game is
  unfinished, and its atomic commit revalidates that invariant.
- Preseason step changes validate the persisted year and source stage. Starter
  edits are guarded by Set Starters, and schedule edits are guarded by
  Non-Conference Scheduling. `initializeSeason` atomically locks the lineup
  and persists season simulation data.
- Realignment edits write the next-season draft. Advancement guards the exact
  draft used for planning and commits the resolved active settings, new year,
  and cleared postseason state together.
- Progression and recruiting initialization are one transaction: player
  progression (including redshirts), recruiting generation, and the stage update commit together.
- Signing Day to Roster Cuts requires a finalized same-year round-six
  aggregate, creates walk-ons inside the transaction, increments its version,
  and retains it.
- User cut selections use stage, year, round, status, and version guards.
- Roster Cuts to Set Starters validates exact user selections, resolves non-user
  cuts, and resets the season atomically. Success deletes recruiting state;
  failure retains every prior record.
- Stage loaders may return an empty off-stage projection, but never advance or
  repair the lifecycle.

## Read Behavior

Lifecycle loaders are projections:

- Roster Progression reads league and players in one readonly snapshot.
- Recruiting reads league, recruiting, and players in one readonly snapshot.
- Signing Day and Roster Cuts read league, recruiting, and players in
  one readonly snapshot.
- Repeated, off-stage, and stale-route reads leave IndexedDB unchanged.

Malformed league or roster data throws `LeagueDataIntegrityError`.

## Source Map

- `src/constants/stages.ts`
- `src/constants/routes.ts`
- `src/domain/league/commands/stages.ts`
- `src/domain/league/commands/offseasonFlow.ts`
- `src/domain/league/commands/changePreseasonStep.ts`
- `src/domain/league/commands/season.ts`
- `src/domain/league/commands/recruiting.ts`
- `src/domain/league/commands/rosterFinalization.ts`
- `src/db/offseasonRepo.ts`
- `src/domain/league/loaders/loadRosterProgression.ts`
- `src/domain/league/loaders/loadRecruitingSummary.ts`
- `src/domain/league/loaders/loadRosterCuts.ts`
