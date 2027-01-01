import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import GameSimWorkspace from './GameSimWorkspace';

const baseProps = {
  isDesktop: false,
  scoreboard: null,
  onDetailChange: vi.fn(),
  field: <div>Field graphic</div>,
  probability: <div>Win probability graphic</div>,
  drives: <div>Drive history</div>,
  coachPanel: <div>Coach panel</div>,
  situationLabel: '1st & 10 at ALP 25',
  driveNumber: 1,
  lastPlayText: '',
  scoreAnnouncement: '',
};

describe('GameSimWorkspace', () => {
  it('shows the field and coaching controls before the mobile details tabs', () => {
    const markup = renderToStaticMarkup(
      <GameSimWorkspace {...baseProps} activeDetail="probability" />,
    );

    expect(markup).toContain('role="tablist"');
    expect(markup).toContain(
      'id="live-sim-probability-panel" role="tabpanel" aria-labelledby="live-sim-probability-tab"',
    );
    expect(markup).toContain(
      'id="live-sim-drives-panel" role="tabpanel" aria-labelledby="live-sim-drives-tab" hidden=""',
    );
    expect(markup).toContain('Field graphic');
    expect(markup).toContain('aria-label="Current game status"');
    expect(markup).toContain('1st &amp; 10 at ALP 25');
    expect(markup).toContain('Previous play:');
    expect(markup).toContain('No plays yet');
    expect(markup).toContain('Drive 1');
    expect(markup).toContain('Coach panel');
    expect(markup).not.toContain('live-sim-field-tab');
    expect(markup.indexOf('Coach panel')).toBeLessThan(markup.indexOf('Win probability graphic'));
    expect(markup.indexOf('Win probability graphic')).toBeLessThan(markup.indexOf('id="live-sim-drives-panel"'));
  });

  it('shows the current situation and previous play in the compact field status box', () => {
    const markup = renderToStaticMarkup(
      <GameSimWorkspace
        {...baseProps}
        activeDetail="probability"
        situationLabel="3rd & 4 at BET 36"
        driveNumber={3}
        lastPlayText="Seven-yard completion"
        scoreAnnouncement="Alpha. Touchdown. +6."
      />,
    );

    expect(markup).toContain('3rd &amp; 4 at BET 36');
    expect(markup).toContain('Previous play:');
    expect(markup).toContain('Seven-yard completion');
    expect(markup).toContain('Alpha. Touchdown. +6.');
    expect(markup).toContain('Drive 3');
  });

  it('switches the mobile details to Drives and keeps the field and coaching controls visible', () => {
    const markup = renderToStaticMarkup(
      <GameSimWorkspace {...baseProps} activeDetail="drives" lastPlayText="Four-yard run" />,
    );

    expect(markup).toContain(
      'id="live-sim-probability-panel" role="tabpanel" aria-labelledby="live-sim-probability-tab" hidden=""',
    );
    expect(markup).toContain(
      'id="live-sim-drives-panel" role="tabpanel" aria-labelledby="live-sim-drives-tab"',
    );
    expect(markup).toContain('aria-label="Drive history" tabindex="0"');
    expect(markup).toContain('Drive history');
    expect(markup).toContain('aria-label="Coaching controls"');
    expect(markup).toContain('id="live-sim-field-panel" role="region" aria-label="Field"');
    expect(markup).toContain('display:none');
  });

  it('keeps the score above the field alongside the desktop details', () => {
    const markup = renderToStaticMarkup(
      <GameSimWorkspace {...baseProps} isDesktop scoreboard={<header>Scoreboard</header>} activeDetail="probability" />,
    );

    expect(markup).not.toContain('role="tablist"');
    expect(markup).toContain('id="live-sim-field-panel" role="region" aria-label="Field"');
    expect(markup).toContain('id="live-sim-probability-panel" role="region" aria-label="Win probability"');
    expect(markup).toContain('id="live-sim-drives-panel" role="region" aria-label="Drives"');
    expect(markup).toContain('Field graphic');
    expect(markup).toContain('Drive history');
    expect(markup).toContain('Coach panel');
    expect(markup).toContain('<header>Scoreboard</header>');
    expect(markup.indexOf('<header>Scoreboard</header>')).toBeLessThan(markup.indexOf('Field graphic'));
    expect(markup).toContain('<h2');
    expect(markup).not.toContain('>Drives</h2>');
    expect(markup).not.toContain('hidden=""');
  });

  it('keeps the empty drive state inside the labeled desktop rail', () => {
    const markup = renderToStaticMarkup(
      <GameSimWorkspace
        {...baseProps}
        isDesktop
        activeDetail="probability"
        drives={<div>No drives yet</div>}
      />,
    );

    expect(markup).toContain('role="region" aria-label="Drives"');
    expect(markup).toContain('No drives yet');
  });
});
