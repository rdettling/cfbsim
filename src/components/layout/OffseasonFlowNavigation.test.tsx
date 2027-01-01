import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { OffseasonFlowNavigation } from './OffseasonFlowNavigation';
import { buildLeagueCalendarModel, buildOffseasonFlowModel } from './leagueCalendar';
import { PreseasonNavigation } from './PreseasonNavigation';
import { buildTestLeague } from '../../test/fixtures';
import type { PreseasonStage } from '../../types/domain';

describe('OffseasonFlowNavigation', () => {
  it('offers to continue to progression from setup and respects the advance guard', () => {
    const markup = renderToStaticMarkup(
      <OffseasonFlowNavigation
        calendar={{
          kind: 'offseason', year: 2023, currentStage: 'realignment',
          steps: buildOffseasonFlowModel('realignment'),
        }}
        advancing={false}
        disabled
        onSelectStage={vi.fn()}
        onEnterPreseason={vi.fn()}
      />,
    );

    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>Continue to Progression<\/button>/);
    expect(markup).not.toContain('Begin 2024 Preseason');
  });

  it('renders the full offseason sequence and distinguishes completed, current, and upcoming stages', () => {
    const markup = renderToStaticMarkup(
      <OffseasonFlowNavigation
        calendar={{
          kind: 'offseason', year: 2026, currentStage: 'recruiting',
          steps: buildOffseasonFlowModel('recruiting'),
        }}
        advancing={false}
        disabled={false}
        onSelectStage={vi.fn()}
        onEnterPreseason={vi.fn()}
      />,
    );

    expect(markup).toContain('2026 Offseason');
    expect(markup).toContain('aria-label="Offseason stages"');
    expect(markup).toContain('aria-label="Review Summary"');
    expect(markup).toContain('aria-label="Review Setup"');
    expect(markup).toContain('aria-label="Review Progression"');
    expect(markup).toContain('aria-current="step" aria-label="Recruiting"');
    expect(markup).toContain('aria-label="Sim to Signing Day"');
    expect(markup).toContain('aria-label="Sim to Roster Cuts"');
    expect(markup).toContain('Begin 2027 Preseason');
    expect(markup).not.toContain('View stages');
  });

  it('allows reviewing Signing Day from Roster Cuts and keeps completed Recruiting closed', () => {
    const markup = renderToStaticMarkup(
      <OffseasonFlowNavigation
        calendar={{ kind: 'offseason', year: 2026, currentStage: 'roster_cuts', steps: buildOffseasonFlowModel('roster_cuts') }}
        advancing={false}
        disabled={false}
        onSelectStage={vi.fn()}
        onEnterPreseason={vi.fn()}
      />,
    );

    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Recruiting, complete"/);
    expect(markup).toMatch(/<button[^>]*tabindex="0"[^>]*aria-label="Review Signing Day"/);
    expect(markup).toContain('aria-current="step" aria-label="Roster Cuts"');
  });
});

describe('PreseasonNavigation', () => {
  const render = (stage: PreseasonStage, disabled = false) => {
    const league = buildTestLeague(stage);
    const calendar = buildLeagueCalendarModel({
      team: league.teams[0],
      info: league.info,
      conferences: league.conferences,
      playoffTeams: league.seasonSettings.playoff.teams,
    });
    if (calendar.kind !== 'preseason') throw new Error('Expected a preseason calendar.');
    return renderToStaticMarkup(
      <PreseasonNavigation calendar={calendar} disabled={disabled} onSelectStep={vi.fn()} onStartSeason={vi.fn()} />,
    );
  };

  it('shows the full preseason flow and enables Start Season on both steps', () => {
    const lineup = render('set_starters');
    expect(lineup).toContain('aria-label="Preseason stages"');
    expect(lineup).toContain('aria-current="step" aria-label="Set Starters"');
    expect(lineup).toContain('aria-label="Non-Conference Scheduling"');
    expect(lineup).not.toMatch(/<button[^>]*disabled=""[^>]*>Start Season<\/button>/);
    expect(render('set_starters', true)).toMatch(/<button[^>]*disabled=""[^>]*>Start Season<\/button>/);

    const scheduling = render('non_conference');
    expect(scheduling).toContain('aria-current="step" aria-label="Non-Conference Scheduling"');
    const completedButton = scheduling.match(/<button[^>]*aria-label="Set Starters, complete"[^>]*>/)?.[0];
    expect(completedButton).toBeDefined();
    expect(completedButton).not.toContain('disabled=');
    expect(scheduling).not.toMatch(/<button[^>]*disabled=""[^>]*>Start Season<\/button>/);
  });
});
