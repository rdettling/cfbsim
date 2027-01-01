# UI Sim Integration

## Purpose

Explains how the UI coordinates with simulation domain functions for live game selection, interactive stepping, finalization, and data refresh synchronization.

## Ownership

UI sim integration has three layers:

1. **Selection layer**: choose game candidates for current week.
2. **Session layer**: translate coaching controls and buffer live simulation artifacts.
3. **Commit layer**: persist completed results and refresh dependent views.

This allows one game to run interactively while the broader league state remains consistent with the same persistence model used by batch simulation.

## Session Flow

1. **Game selection**
- `GameSelectionModal` calls `getGamesToLiveSim()`.
- Domain prioritizes user-team game first, then sorts others by watchability.
- The dashboard and eligible game previews can open the same live session
  directly. The dashboard opens the picker on a bye if other games are
  available.
- The picker and direct actions use the same eligibility rule: an unplayed
  game in the current week of the active season. Both entry points pass
  only the game ID. Prepared domain data determines whether coaching decisions
  are available.

2. **Session start**
- `useGameSim.start()` calls `prepareInteractiveLiveGame(gameId)`.
- If game already complete, the hook loads its nested detail and marks the session complete.
- Otherwise, the hook passes the prepared runtime context to
  `createGameSimSession(...)`, which starts the shared domain simulation and
  prepares the live artifact buffer.

3. **Interactive stepping**
- Session state moves through `preparing`, `ready`, `advancing`, `finalizing`,
  and terminal `complete` or `error` phases.
- `useGameSim.advance('play' | 'drive' | 'game')` serializes UI actions. Play
  and drive scopes call `advanceGameSimSession(...)`; game scope is a guarded
  hook loop over drive advancement so completed drives publish incrementally.
- The session controller translates user-selected typed offensive, defensive,
  special-teams, or try decisions into instructions for the shared play or
  drive entry point.
- Each step submits one exact call/tempo/timeout instruction and maps the
  resulting `PlayRecord`, including its exact call and participant role IDs,
  into UI play objects and drive cards. Rendered labels, text, timeout events,
  and final box scores consume the same artifact.

4. **Drive transitions and overtime management**
- A touchdown updates the score strip by six, enters a try prompt in the same
  drive, and updates the strip again after a successful conversion.
- `gameSimSession` buffers drive and play artifacts and reports advancement to
  the hook. Possession changes and the final result come from the shared
  [simulation lifecycle](../systems/simulation-engine.md#execution).

5. **Final commit**
- After the session reports completion, the hook calls
  `finalizeGameSimulation(...)` exactly once.
- Domain atomically writes the compact game, nested detail, and league state,
  then returns the final game and drives for UI.
- Hook enters the complete phase only after final persistence succeeds and then
  updates rendered game state with persisted final outputs.

6. **Cross-page sync**
- Closing a successfully completed live simulation dispatches the
  `pageDataRefresh` event.
- The league-calendar navigation owns season advancement, serializes it with
  live-simulation entry, and dispatches `pageDataRefresh` after each attempt.
  Finishing the season refreshes the current page and makes Summary available
  in the offseason calendar.
- Pages using `useDomainData` subscribe and refetch on this event.

```mermaid
sequenceDiagram
  participant Modal as GameSelectionModal
  participant Domain as sim/orchestrator
  participant Hook as useGameSim
  participant Session as gameSimSession
  participant Engine as sim/gameSimulation
  participant DB as IndexedDB

  Modal->>Domain: getGamesToLiveSim()
  Domain-->>Modal: game list (user game prioritized)
  Hook->>Domain: prepareInteractiveLiveGame(gameId)
  Domain-->>Hook: ready context or completed data
  Hook->>Session: createGameSimSession(...)
  Session->>Engine: startGameSimulation(...)
  loop per UI advancement
    Hook->>Session: advanceGameSimSession(...)
    Session->>Engine: stepGameSimulation(...) or advanceSimulationDrive(...)
    Engine-->>Session: play or drive artifacts
    Session-->>Hook: new plays + affected drive + completion flags
  end
  Hook->>Domain: finalizeGameSimulation(...)
  Domain->>DB: commitSimulationBatch(league + game + nested detail)
  Domain-->>Hook: finalized game + drive response
```

## Session Rules

- **Decision gating**:
  - Offensive prompts render when the user team has possession. Defensive
    prompts render before every opponent scrimmage snap without revealing the
    opponent concept; automatic punts, field goals, spikes, and kneels skip the
    prompt.
  - Run concepts (Inside, Outside, Option) and pass concepts (Quick,
    Intermediate, Deep, Screen, Play Action) are one-tap grouped actions;
    Field Goal appears on every regulation scrimmage down; Punt appears only on
    fourth down.
  - Defensive actions are Base, Loaded Box, Coverage, and Pressure. The full
    matchup is revealed in drive history after resolution.
  - After a user-team touchdown, Kick and the existing run/pass concept groups
    select the try. Kick is hidden when two points are mandatory. When the CPU
    chooses two points against the user, the user receives a blind defensive
    intent prompt; CPU extra points need no prompt.
  - Offensive tempo is Auto, Normal, Hurry, or Chew and persists for the current
    possession. A side-aware timeout toggle arms one conditional post-play use
    and clears after the next snap whether or not it is charged.
  - Spike and Kneel appear only in their valid late-half contexts. Any
    deterministic CPU clock-management or special-teams action suppresses the
    blind defensive-intent prompt while leaving the user's timeout control
    available.
- **Serialized advancement**:
  - Play, drive, and game advancement share one guarded action boundary so
    overlapping clicks cannot mutate the same session.
- **Shared core primitives**:
  - Interactive mode uses same underlying engine logic and artifacts as batch mode, reducing divergence.
- **Derived UI state**:
  - The view model projects the field situation, possession side, clock, and
    coaching eligibility from the session. The current situation is a
    display record. Drive history uses the session's drive number to identify
    the active drive. A drive that opens with a kickoff appears as pending
    until the kick is simulated, when the kickoff becomes its first play.
  - The score strip derives remaining timeouts from runtime state. Drive history
    reads regulation labels, overtime periods, durations, tempo, charged-timeout
    separators, clock-event separators, conversion results, and exact overtime
    periods directly from persisted artifacts.
    The scoreboard keeps each team's score and timeouts together and shows
    a football icon under the score of the team in possession.
    Narrow scoreboards put the game clock and close action above the matchup.
  - Win probability starts at the stored pregame estimate. Each following
    stored snap describes the game after the preceding play and any resulting
    possession or period transition. The current runtime state supplies the
    latest point while the live game is waiting for another snap. The final
    point uses the winner and completed games rebuild the chart from their
    saved play detail. Play, drive, and game shortcuts supply the same points.
    Live Sim labels the latest point with the chart team's win percentage.
    Hovering, touching, or using the chart's keyboard controls reveals the
    resolved play, down and distance, game clock, and post-play score and
    win probability for both teams. Nearby plays are spaced horizontally for
    individual selection, including plays that share a game clock time.
  - Game results pair the recap with the same timeline and chart in Overview
    when the saved game includes play-by-play. Stats and Box Score have their
    own tabs when available. Desktop keeps drives beside the tabbed detail
    and gives previous matchups the remaining height below pregame odds.
    Narrow layouts put drives in a tab when available and group pregame odds
    and previous matchups in Matchup.
  - Desktop places the scoreboard above the field and coaching controls.
    Win probability starts beside the scoreboard, with drives below it.
    Drives and overflowing coaching controls
    have local scroll regions. Narrow windows keep the field and
    coaching controls above a details panel with Win Probability and Drives tabs.
    The coaching panel starts with a shared toolbar for simulation shortcuts
    and timeouts. The play-call area has the same height on offense and defense
    and uses one or two rows based on available panel width. Offensive tempo
    and eligible clock actions share the play-call header.
- **Persistence timing**:
  - The framework-free session buffers interactive artifacts in memory. The
    hook commits them on game completion, not after every play.

## Invariants

- `gameId` must resolve to a persisted `GameRecord`.
- Interactive context must keep offense/defense and possession fields synchronized with `SimGame` score/clock state.
- Finalization must execute once per completed game session to avoid duplicate writes.
- UI presentation depends on mapped play/drive records staying in deterministic order.
- UI play projections must preserve the persisted call, participant, and timing
  objects exactly; the UI does not reselect concepts or intent, infer player identities,
  or infer overtime from a regulation timestamp.

## Failure Handling

- If preparation fails (missing game/league), session start aborts.
- Completed games are returned in read-only replay mode without rerunning simulation.
- Auto-drive and auto-end loops include guards to prevent runaway loops in pathological states.
- Unfinished sessions remain in memory and require confirmation before discard.
- The game, detail, news, and league batch is atomic. If later postseason or
  final league follow-up fails after that batch commits, the persisted batch is
  authoritative and the UI requires reload before retry; normal successful and
  cancelled closes do not reload.

## Source Map

- `src/components/sim/GameSelectionModal.tsx`
  - live game discovery and selection UX
- `src/components/sim/useGameSim.ts`
  - React state, serialized `advance('play' | 'drive' | 'game')`, incremental
    UI publication, preparation, and final persistence
- `src/components/sim/gameSimViewModel.ts`
  - field situation, clock, and coaching availability for the live UI
- `src/components/sim/GameSimModal.tsx`
  - dialog lifecycle and presentation wiring for the scoreboard, field, and controls
- `src/components/sim/gameSimSession.ts`
  - coaching instructions, play/drive advancement, and artifact buffering
- `src/domain/sim/orchestrator.ts`
  - `getGamesToLiveSim`, `prepareInteractiveLiveGame`, `finalizeGameSimulation`
- `src/domain/sim/gameSimulation.ts`
  - `startGameSimulation`, `stepGameSimulation`, `advanceSimulationDrive`
- `src/domain/sim/engine.ts`
  - `buildGameData`
- `src/domain/sim/ui.ts`
  - UI mapping helpers (`mapPlayRecord`, `buildDriveUi`, decision/header helpers)
- `src/domain/hooks.ts`
  - shared refresh listener via `pageDataRefresh`
- `src/components/layout/AppNavigation.tsx`
  - owns the shared season/offseason action lock and cross-page refresh
- `src/components/layout/SeasonProgressNavigation.tsx`
  - presents desktop week destinations without owning simulation
- `src/components/layout/SeasonProgressMobile.tsx`
  - presents the compact week context and focus-managed destination drawer
