# Frontend Principles and Patterns

## Purpose

This document is the living frontend standard for CFB Sim. Use it when adding
or changing a page so the application remains visually consistent and the code
remains lean, explicit, and easy for an LLM or human contributor to navigate.

## Core Principles

### Clean, Simple, and Utilitarian

- Prioritize information hierarchy, scanability, and predictable interaction.
- Keep surfaces neutral and reserve emphasis for information or actions that
  need it.
- Prefer compact, structured layouts over decorative cards and empty space.
- Use borders and surface contrast instead of ornamental shadows.
- Give each page one clear title and one focused action or filter area when
  needed.
- Show the information required to make a decision without adding decorative
  explanation.

### Lean and LLM-Friendly

- Keep data flow direct: route page -> loader or command -> local presentation.
- Prefer small components with one clear responsibility and explicit props.
- Keep route-specific components beside their page.
- Promote code to a shared component or helper only after repeated use proves
  a stable contract.
- Use direct imports; do not add barrel files.
- Prefer descriptive names such as `ScheduleResultBadge` over generic names
  such as `StyledBadge`.
- Avoid `any`, hidden side effects, speculative abstractions, and framework
  layers that obscure where behavior lives.
- Treat roughly 250 lines as a soft file-size signal. Split only at a real
  responsibility boundary.

### Preserve Domain Behavior

- IndexedDB is authoritative.
- Frontend work must preserve calculations, supported years, playoff behavior,
  stage routes, lifecycle transitions, and persistence semantics unless a
  feature explicitly changes them.
- Pages and application containers may shape loader results into display
  records and invoke their owning commands. Shared presentation components
  must not read IndexedDB or invoke domain commands.
- Keep simulation tuning and calculation audits separate from presentation
  work unless they are part of the feature.

## Current Stack

The frontend uses React, React Router with `BrowserRouter`, MUI with Emotion,
Vite, and TypeScript. `package.json`, `package-lock.json`, and `.nvmrc` own the
exact dependency and Node versions. Dependency maintenance is documented in
`docs/operations/validation-and-test-strategy.md`.

## Ownership and Data Flow

- Route pages own loading and page-level command execution. Application
  containers such as `AppNavigation` own cross-route navigation commands.
- Loaders under `src/domain/league/loaders/` return typed, presentation-ready
  contracts.
- Commands under `src/domain/league/commands/` own user-triggered league
  calculations and persistence changes.
- Shared layout and UI components receive data and callbacks through props.
- Page-specific display types stay beside the page. Shared domain records live
  under `src/types/`.
- Loading, error, empty, disabled, progress, and success states are explicit.
- Retriable failures retain the user’s attempted input when practical.
- Stale async requests must not replace newer page state.

## Visual Foundation

| Role | Value |
|---|---|
| Primary accent | `#285f7f` |
| Application background | `#f4f6f8` |
| Paper | `#ffffff` |
| Primary text | `#17212b` |
| Secondary text and palette | `#5c6975` |
| Divider | `#d8dee4` |
| Success | `#2f6f4e` |
| Error | `#a33a3a` |
| Warning | `#8a5a18` |
| Base radius | `8px` |

- Use IBM Plex Sans throughout the application.
- Reserve team colors for identity accents such as borders, logos, badges, or
  selection indicators. Do not use them as large page surfaces.
- Put repeated colors, typography, radii, component states, and density rules
  in the theme or a proven shared component.
- Use MUI `sx` for one-off layout. Do not introduce unexplained raw colors in
  page components.

## Layout and Responsive Behavior

- At `lg` and above, public and league-management pages fit within the
  viewport. The document must not scroll vertically.
- Long desktop content scrolls inside the table, panel, column, or tab region
  that owns it.
- Below `lg`, adapt the information hierarchy instead of shrinking the desktop
  layout.
- Use compact structured rows when a desktop table would overflow.
- Use tabs or local steps when only one dense context can remain usable on a
  narrow screen.
- Avoid unintended horizontal overflow at every breakpoint.
- Keep controls associated with scrolling content visible when the workflow
  depends on them.

Inspect affected routes at approximately:

- 1440×900
- 1280×720
- 768×1024
- 390×844

## Established UI Patterns

### Public Entry Workspace

`AppHeaderIdentity` places the app or program identity on the left.
`AppUtilityLinks` groups the Home icon and Info menu on the right on public
and dynasty screens. Info contains What’s New, How to Play, About, and
Feedback. What’s New uses a dated release index and a separate notes panel on
desktop, with a release selector on smaller screens.
The top row is 48px. Desktop dynasty screens
add calendar controls to the top row and a 36px league navigation row below.
On mobile, the second row holds the calendar controls and the drawer holds
league navigation and Live Sim. Preseason and Offseason show every stage
inline, with a highlighted current stage and a check for completed stages.
The mobile offseason rail wraps into two rows.

Home opens with an introduction, a first-season outline, and a primary Create
action when there is no save. Returning players see their program, schedule or
offseason progress, and Continue in the wider desktop panel. A separate
Start New panel carries the save-replacement warning. The Info pages share
the public and dynasty layouts. In a dynasty they keep the league navigation.
A dynasty Info URL opened without a save
redirects to its public counterpart. The guide's grouped topic index and
article have independent desktop scroll regions. On narrower screens a topic
selector replaces the index and the article follows normal page scrolling.
The topic is addressable by query parameter. How to Play uses captioned
desktop screenshots from one example dynasty. About explains the simulation
and local saves and links to the guide. Feedback fills the available
content width and keeps the send action visible when the fields scroll.
Narrow public pages scroll naturally. League creation uses an internally
scrolling program list and a summary drawer on narrower screens.

Creation has two sections, Program and League Rules. Selecting a
program keeps the user in Program until Continue or the League Rules tab is
chosen. Changing the season after picking a program requires confirming that
the draft will reset. League Rules has separate views for membership,
conference-game targets, and postseason. The membership panel keeps its
filters visible, and conference-game menus use the plan resolver's legal targets.
The read-only summary shows the effective conference and game count for the
selected program, any custom changes, and the playoff format. The persistent
action bar shows the first blocker and links to its rules tab when needed.
The final action is labeled Replace dynasty when a save exists.
Canceling setup preserves the saved dynasty. Successful creation enters Set
Starters through the league command.

### Shared Patterns

| Need | Preferred Pattern |
|---|---|
| Application navigation | Sticky two-tier league-calendar shell at `lg`; compact calendar context and drawers below `lg` |
| Full-width comparable data | Shared neutral `DataTable` with a sticky header and intentional scroll owner |
| Narrow comparable data | Page-specific compact rows that preserve the important desktop fields |
| Team identity and switching | Shared compact `TeamHeader` |
| Matchup identity | Shared responsive team, ranking, venue, score, and status presentation |
| Dense desktop detail | Stable identity or summary region plus internally scrolling detail panels |
| Dense narrow detail | Tabs that expose one complete context at a time |
| Route selection | Route-driven conference, week, team, and season state when addressability matters |
| Mobile metric browsing | Metric selector with one focused leaderboard or expanded row |
| Mobile roster browsing | Position-grouped sections |
| Onboarding | Side-by-side desktop workspace; explicit local steps below `lg` |
| Offseason actions | Persistent stage flow, guarded forward simulation, and authoritative route recovery |
| Season actions | Compact week rail and a simple Advance menu with explicit future-week destinations |
| Interactive recruiting | Board-first workspace with targets and commitments. The Prospect Market shows details alongside the list on desktop and inside the same dialog on narrow screens. |
| Interactive roster cuts | Full active-roster selection with protected, recommended, selected, and blocked states |

Next Season Setup pairs the effective conference and playoff outcomes with
their controls. The user's program appears before the league membership list,
which scrolls inside the conference panel on desktop. The calendar action
continues to Roster Progression and locks the saved rules for the next season.

Use tables when cross-row and cross-column comparison is primary and sufficient
width exists. Use compact rows for narrow layouts and constrained dashboard
panels. Use cards only for genuinely self-contained objects.

## Accessibility and Interaction

- Tabs, steps, buttons, menus, links, dialogs, and expandable controls must be
  keyboard operable.
- Label controls by purpose rather than relying on surrounding text.
- Move focus intentionally after step changes and recoverable errors.
- Use live announcements for meaningful loading progress and action failures.
- Preserve focus return when dialogs and menus close.
- Do not use disabled styling as the only explanation for an unavailable
  action.
- Use client-side routing for application navigation.

## Suggested File Shape

Keep the structure proportional to the page:

```text
src/pages/
├── RoutePage.tsx
└── route-page/
    ├── RouteDesktopView.tsx
    ├── RouteMobileView.tsx
    ├── config.ts
    └── types.ts
```

Not every page needs separate desktop and mobile views, configuration, or local
types. Add only files that give a responsibility an obvious home. Do not add a
generic form, wizard, state-management, or component framework for a single
workflow.

## Completion Checklist

- The route page has clear loading, failure, empty, and populated states.
- Data and command boundaries are typed and preserve domain behavior.
- Desktop content has one intentional scroll owner.
- Tablet and mobile layouts preserve important information without horizontal
  overflow.
- Keyboard behavior, focus movement, labels, and announcements are correct.
- Repeated visual decisions use the theme or an established shared component.
- Page-specific logic remains local and shared abstractions have demonstrated
  reuse.
- Relevant lifecycle, persistence, and reload behavior has been exercised.
- Run the checks selected by
  `docs/operations/validation-and-test-strategy.md` for the affected behavior.

## Related References

- `docs/architecture/system-overview.md`
- `docs/architecture/data-model-and-persistence.md`
- `docs/architecture/season-state-machine.md`
- `docs/interfaces/loaders-and-page-contracts.md`
- `docs/interfaces/ui-sim-integration.md`
- `docs/operations/validation-and-test-strategy.md`
