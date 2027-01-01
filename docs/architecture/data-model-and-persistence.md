# Data Model and Persistence

This document owns the persisted schema, integrity boundary, record retention,
and transaction ownership. IndexedDB is the runtime source of truth.

## IndexedDB Schema

`DB_VERSION` in `src/db/db.ts` defines the single current destructive schema
epoch for every authoritative persisted shape.

| Store | Key | Value |
| --- | --- | --- |
| `baseData` | string | cached source dataset |
| `league` | `current` | required `LeagueState` |
| `recruiting` | `current` | optional versioned `RecruitingState` |
| `players` | player ID | current-roster `PlayerRecord`, including the completed season the player used their redshirt or null |
| `games` | game ID | `GameRecord` |
| `gameDetails` | game ID | `GameDetailRecord` with team box scores, player game lines, and retained drives |
| `newsItems` | deterministic news ID | durable `NewsItem` |
| `playerSeasons` | `[year, playerId]` | `PlayerSeasonStats` |
| `historicalPlayers` | player ID | immutable departed-player identity |
| `playerOrigins` | player ID | immutable recruiting, walk-on, initial-roster, or program-entry provenance |
| `seasonMemories` | year | `SeasonMemory` |

`LeagueState.lineupOrder` stores the user’s full player ID order for each
manually reordered position. Default positions use the starter assignments and
ratings. Lineup edits save the order with the corresponding starter flags
atomically. The completed season's order is retired when the offseason begins.

The IndexedDB version is a destructive schema epoch. Opening an older version
deletes every existing object store and recreates exactly the current schema.
There are no migrations, compatibility paths, or record-level repairs.

Each non-independent `Conference` stores a nullable championship game ID and a
nullable `finalStandings` snapshot. They become non-null together when Week 14
rankings and every regular-season game are complete. The snapshot records the
season year and exactly one ordered entry for every current conference team,
including its frozen poll rank and the sporting criterion that ultimately
separated it from a tie when applicable. Championship and snapshot fields are
cleared together during annual reset and realignment. Exact league validation
rejects stale years, missing, duplicate, foreign, or malformed entries rather
than repairing them.

`LeagueState.resumeSnapshot` freezes the post-conference-championship Resume
Comparison and playoff-selection context. Each team row persists its Poll
Score rank, Résumé Score rank, Performance Index rank, record context, notable
results, and selection status. It does not retain the raw weekly Poll Score or
the replaced Wins Over Expectation and strength-of-schedule ranks.

`LeagueState.rosterProgression` freezes the user's before-and-after player
rows and senior departures when progression and recruiting initialization
commit together. It is required from Recruiting through Roster Cuts and
cleared when the new preseason begins. Its year matches the new season.

`GameRecord` is an exact current-schema object. Every game repository read and
every write owner validates its complete shape before returning or committing
it. Upcoming records persist an initial regulation clock and null outcome
fields; completed records persist a finished regulation clock, aligned winner
and result fields, non-tied scores, and a finite watchability value. Collection
validation also enforces unique IDs, current team references, and the league's
next-game counter.

`GameDetailRecord` is the exact nested simulation boundary. Every completed
game has one record with numeric team box scores and player-game rows.
Simulation writes that record with a nonempty drive list. An empty drive list
represents pruned play-by-play. `src/db/gameDetailValidation.ts` validates the
same record schema on reads and validates links to games and player identities
before simulation writes and at startup.

Punt plays carry a positive gross `puntYards`. Other plays carry `null`.
Player game, season, and award-window records share the same additive stat
fields. Season totals roll up before ordinary AI play-by-play is pruned.

`newsItems` stores an explicit `GameNewsItem | RankingNewsItem |
PreviewNewsItem` union. The
`gameId` index is intentionally sparse for rankings releases; the `year` and
`[year, week]` indexes serve both story types. Ranking IDs use
`rankings:<year>:<week>`, allowing at most one poll or playoff-field release in
a week.

Season initialization atomically persists three Week 0 preview items with the
completed schedule: the preseason poll, national outlook, and highest-rated
opening-week matchup. Later seasons may ground the outlook in the prior
season's persisted national-championship result.

## Static Data Cache

Public JSON assets are exact-schema validated before being returned from either
the network or `baseData` cache. `STATIC_DATA_VERSION` is their cache epoch and
is independent of the IndexedDB schema version. Application startup removes
cached public assets when that value changes, except for `history`, which
becomes mutable save state after a season completes. Starting a new league
clears all base data, including history, before loading a fresh historical
baseline.

Historical games remain separate from simulated `GameRecord`s because they
have no simulation detail or clickable game identity. See [Static Data
System](static-data.md) for public-data ownership, exact contracts, generated
projections, ingestion, cache keys, and maintenance workflows.

Completed simulated seasons atomically write one exact-schema `SeasonMemory`
and their `PlayerSeasonStats` when the national championship resolves and the
league enters Season Summary. Each memory owns the season year, final team
snapshots, lean award-winner references with award-window statistical totals,
and a strict postseason
archive. The postseason archive contains the configured 2-, 4-, 12-, or 24-team
format, seeded team IDs, every explicit bracket game slot, each
non-independent conference champion and title-game ID, and every
non-playoff bowl with its NY6/other classification. It does not store the old
generic event list or a separate playoff-team alias.

Scores, team names, player identities, and season stat lines remain normalized
in authoritative game, team, historical-player, and `playerSeasons` records.
League History joins those records at load time. Leaving Summary clears the
drive list for ordinary AI games and retains the user's drives, conference
championship drives, and playoff drives. Team and player box scores remain for
every completed game. Missing, incomplete, or structurally inconsistent playoff
games and dangling archive references are integrity failures.

Every completed game atomically publishes one `game:<gameId>` news item with
stable rendered copy, editorial classification, and newsworthiness. Published
stories remain available in the dynasty news archive. Startup integrity
requires exactly one story per completed game and none for unplayed games.

Every persisted game-detail play contains one exact `PlayParticipants` object.
Its nullable role IDs distinguish non-applicable roles from required linked
starters. Game-detail integrity joins those IDs to the matching current player
or annual player identity and rejects dangling, wrong-team, or ineligible-role
references; there is no anonymous-play fallback.

Every play also contains one exact `PlayCall`: a scrimmage matchup containing
the offensive concept and defensive intent, a punt/field-goal special-teams
call, a contextual spike/kneel clock-management call, an extra-point try, or a
two-point concept/intent matchup. Game-detail integrity
rejects missing or extra fields, unknown concepts or intents, calls that
    disagree with the coarse play type, clock management in overtime, defensive
    intent on special teams, and punts outside fourth down. Field goals are valid
    on any scrimmage down.
`yardsLeft` always records the pre-snap distance; post-play distance remains
transient drive state.

Every play contains one exact `PlayTiming` union. Regulation timing stores
start/end clock snapshots, elapsed game-clock seconds, out-of-bounds status,
tempo, an optional charged-timeout side, and an optional two-minute or
period-boundary event. Overtime timing stores only the explicit untimed
overtime period. Untimed try timing stores either the regulation dead-ball
quarter/time or the explicit overtime period. Game-detail validation rejects
the removed flat timing fields,
malformed regulation/overtime combinations, more than three timeouts per team
per half, timeouts after natural stops, and incoherent spike/kneel artifacts.
Runtime timeout counts are not duplicated in game detail; historical use and
remaining counts are reconstructed from play timing.

A touchdown play and its try are separate persisted plays in one drive.
Game-detail integrity requires an immediate final try unless the terminal score
legally makes it unnecessary, rejects extra points in the second and later
overtimes, and requires third-and-later overtime drives to contain exactly one
two-point attempt. Extra points credit existing kicker fields; two-point
participants remain visible but are excluded from ordinary player and team
statistics.

Every current or historical player has exactly one `playerOrigins` record.
Recruit origins retain durable public recruiting facts; walk-ons, initial
roster members, and players created when a program enters the league use
explicit variants instead of inferred recruiting history. Origins are written
atomically with player creation, survive when an identity is archived, and are
deleted when an unused player is permanently discarded.

Balance evaluation has no store. Its repeated-season state and reports remain
in memory and are emitted to stdout only.

## League State

`LeagueState` requires:

- current stage, week, year, start year, user team, and season horizon;
- teams, conferences, pending rivalries, and rivalry host seeds;
- schedule and simulation initialization flags;
- active `seasonSettings` and the editable `nextSeason` draft;
- playoff state;
- game and player ID counters.

Each persisted team stores only its current integer prestige and its floor and
ceiling, all within tiers 1 through 7. Pending prestige, change, and performance
metrics are derived Season Summary fields rather than saved team state. See
[Program Prestige](../systems/program-prestige.md) for their calculation and
transition lifecycle.

`seasonSettings` holds the conference policy and playoff rules for the
persisted season. The season horizon, playoff slots, and conference
championship records are validated against its playoff format.
`nextSeason` holds the conference policy, historical or custom postseason
policy, and draft playoff rules. The realignment command resolves that draft
into the following season's active settings.

## Integrity Boundary

`loadLeague()` validates `league/current` before returning it. Every command
also validates its final mutated `LeagueState` immediately before writing it;
an invalid value aborts the owning transaction.
`loadLeaguePlayersSnapshot()` reads league and players in one readonly
transaction and then verifies:

- the league matches the required current schema;
- the player collection is nonempty;
- every player has the required current fields;
- every player belongs to a persisted team;
- every persisted team is represented in the roster.

Failures throw `LeagueDataIntegrityError` with
`INVALID_LEAGUE_STATE` or `INVALID_ROSTER_STATE`. Repository reads themselves
never write or repair data.

`loadRecruitingLifecycleSnapshot()` reads league, recruiting, and players in one
readonly transaction for Signing Day and Roster Cuts.
`assertCurrentRecruitingState()` validates the singleton's exact current
top-level and nested shape on every repository read and before every repository
write. Missing fields, extra aliases, malformed nested records, and duplicate
persisted IDs throw `RecruitingDataIntegrityError`; no normalization is
attempted.

Before React renders, `initializeDatabase()` also validates historical
identities, annual player aggregates, nested game detail, memory references,
and the selected-detail retention policy. Orphaned or malformed authoritative
records delete the entire database and recreate an empty current schema.

## Write Ownership

- `startNewLeague()` prepares a complete league, roster, and initial games,
  then `commitNewLeague()` replaces all authoritative save stores atomically.
- Each completed-game simulation batch atomically writes its compact games,
  nested details, game/ranking news, and league state. Postseason scheduling
  runs afterward through its own explicit game-and-league transactions; live
  finalization therefore keeps the session open until all phases finish.
- `commitSeasonCompletion()` writes season memory and player-season totals
  together with entry into Season Summary.
- `commitSummaryAdvancement()` appends team history, applies prestige, clears
  the lineup order, prunes play-by-play, and enters realignment in one transaction.
- `commitRealignment()` checks the season year and next-season draft before
  writing the next year's league state, incoming programs' rosters, and their
  player origins in one transaction.
- Recruiting commands declare their transaction stores locally and write the
  singleton through `recruitingRepo`.
- Roster-finalization commands declare their stores locally, validate the
  finalized recruiting cursor, and own walk-ons, cut selections, and preseason
  reset.

All command guards are checked against records read inside the same transaction
that performs the writes.

## Recruiting Retention

Signing-day finalization atomically writes freshmen, the finalized recruiting
aggregate, the player counter, and `recruiting_summary`. The aggregate remains
through `roster_cuts`.

The summary-to-cuts transaction adds required walk-ons, advances the player
counter, increments the recruiting version, and changes stage exactly once.
Selection commands update only `pendingUserCutIds` and the version. Final
roster completion writes cuts, starters, ratings, games, and league state and
deletes recruiting state in one transaction.

## Source Map

- `src/types/league.ts`
- `src/types/recruiting.ts`
- `src/types/roster.ts`
- `src/types/db.ts`
- `src/db/db.ts`
- `src/db/baseData.ts`
- `src/db/databaseLifecycle.ts`
- `src/db/leagueRepo.ts`
- `src/db/leagueStateValidation.ts`
- `src/db/gameRecordValidation.ts`
- `src/db/gameDetailValidation.ts`
- `src/db/recruitingRepo.ts`
- `src/db/newLeagueRepo.ts`
- `src/db/offseasonRepo.ts`
- `src/db/seasonMemoryRepo.ts`
- `src/domain/league/commands/rosterFinalization.ts`
