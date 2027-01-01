# Loaders and Page Contracts

## Contract

Page loaders are read-only application queries. They:

1. read current authoritative records;
2. validate required league and roster state at the repository boundary;
3. build a page-specific projection;
4. return typed data without persisting defaults, repairs, or projections.

Commands under `src/domain/league/commands/` are the only user-triggered
league mutation entry points.

## League Readers

- `loadLeagueOptional()` returns `null` only when `league/current` is absent.
  Home and the dynasty guide use this to represent the no-save state.
- `loadLeagueOrThrow()` requires a current valid league.
- `loadLeaguePlayersSnapshot()` reads and validates league plus players in one
  readonly transaction.
- `loadRecruitingLifecycleSnapshot()` reads and validates league, recruiting,
  and players in one readonly transaction.

Invalid records throw `LeagueDataIntegrityError`; they are never treated as an
absent save by a loader. The application startup boundary runs before page
loaders and discards an invalid authoritative save as a whole.

## Lifecycle Loaders

| Loader | On-stage projection | Off-stage projection | Snapshot |
| --- | --- | --- | --- |
| `loadSeasonSummary` | championship, persisted award winners, legacy, prestige summary | same completed-season recap for the rest of the offseason | league + finalized season memory + games + award identities |
| `loadRealignment` | saved configuration, prior playoff field size from the completed season calendar, and historical options for next season | applied alignment and playoff rules for the rest of the offseason | league |
| `loadPreseasonLineup` | Set Starters depth chart with persisted position order, starter counts, and redshirt history | empty lineup | league + players |
| `loadRosterProgression` | returning/departing player preview | applied progression report through Roster Cuts | league + players |
| `loadRecruiting` | public prospect market, board, standings, capacity, budget, rules, cursor | empty recruiting workspace | league + recruiting + players |
| `loadRecruitingSummary` | finalized public class rankings | finalized public class rankings during Roster Cuts | league + recruiting + players |
| `loadRosterCuts` | full active roster, protected/selectable states, persisted selections, recommendations, constraints, cursor | empty cuts | league + recruiting + players |
| `loadNonCon` | Non-Conference Scheduling editor | empty schedule outside scheduling | league + games + rivalries |

The review loaders return an empty projection outside their active and review
stages. Interactive Recruiting requires an active or signing-day-ready
same-year aggregate. Signing Day and Roster Cuts require a finalized same-year
aggregate when their results are available.

## Game Page

`loadGame` returns a preview for an unplayed game and a result for a completed
game. Previews derive team statistics from earlier completed games in that
season. Results show the saved team stats and player box score for every
completed simulated game. The Drives view and play-based overview appear
when the game's play-by-play is available.
When play-by-play is available, Biggest Plays in Overview ranks up to five
plays by the absolute win-probability change in the chart and credits the
team whose chance increased. Hovering over a play or focusing it with the
keyboard highlights its point on the chart and opens the chart tooltip.
A routine final kneel is excluded because the last chart point reflects the
settled result. Both views include previous meetings between the two programs.

## Superlatives

`loadSuperlatives` caps each ranking at 5% of all completed current-year
games, rounded down. It ranks eligible games before applying the cap. Biggest
Upsets ranks wins by pregame underdogs, lowest win probability first.
Craziest Games uses the same play-derived win probabilities as Game Results.
Biggest Comebacks uses the same saved play scores as League News. The offseason
prunes play-by-play, so the loader gates both play-based rankings outside
the season and Season Summary.

Craziest Games ranks positive swing scores. The score sums squared probability
changes of at least five percentage points. The final change contributes when
the last play takes the winning lead. Biggest Comebacks ranks wins by the largest
point deficit erased and reports the score and clock the last time the winner
faced that deficit. Later points in the game break equal deficits, with overtime
after regulation.

## Roster-Dependent Readers

Readers that project player data use `loadLeaguePlayersSnapshot()` and consume
the returned player array. Readers that do not use roster data do not perform a
roster read merely as a side effect.

Player profiles, team player statistics, and player leaders derive rates from
game or season totals. Sack rate uses pass attempts plus sacks taken, catch
rate uses targets, and gross punt average uses punts. Team player statistics
and league leaders include passing, rushing, receiving, defense, kicking, and
punting. A season selector uses archived player totals for completed seasons.
Current-season Team Stats reads game records and game details for the current
year and uses those details for both team aggregates and player totals.
Player profiles show the saved player game lines for the selected year, including
games whose play-by-play was pruned during rollover.

## Invariants

- Repeated loads return stable projections for unchanged IndexedDB state.
- Loaders never clear, create, or rewrite players.
- The recruiting projection exposes stars, national rank, preferences, fit,
  offers, points, and interest standings. Rating ranges, true/future ratings,
  seeds, and AI decision data remain private.
- Signing Day projects finalized prospects in public national-rank
  order. It exposes stars and the absolute class score, but not exact freshman
  ratings or links into rating-bearing player pages.
- Roster-cut recommendations are rebuilt on every read from standard player
  records, persisted selections, and the recruiting seed; loaders never
  persist them.
- Stale routes do not mutate the authoritative stage.
- Dashboard and Team Schedule reads do not initialize the season;
  `initializeSeason()` owns that write.
- Navigation envelope construction is in-memory only.
- `LeagueNavigationData` is the single navigation contract. Loaders include its
  `info`, `team`, `conferences`, and `playoffTeams` fields directly in page
  results; pages pass those results to the application shell without rebuilding
  the envelope or duplicating the current stage outside `info.stage`.
- Postseason loaders return route-specific camelCase contracts: the bracket
  projection, canonical resume teams, or one resolved bowl-game slate. They do
  not expose parallel projected/actual collections or compatibility-shaped
  page objects.

## Source Map

- `src/domain/league/leagueStore.ts`
- `src/domain/league/commands/`
- `src/db/leagueRepo.ts`
- `src/db/recruitingRepo.ts`
- `src/domain/league/loaders/navigationEnvelope.ts`
- `src/domain/league/loaders/`
- `src/types/navigation.ts`
- `src/types/pages.ts`
