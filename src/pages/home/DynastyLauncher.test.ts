import { describe, expect, it } from 'vitest';
import { formatHomeRank, getHomeStatusLabel } from './DynastyLauncher';

describe('Home dynasty status', () => {
  it('shows the current week during the season', () => {
    expect(getHomeStatusLabel(2026, 'season', 2)).toBe(
      '2026 Season · Week 2',
    );
  });

  it('shows the saved phase and completed season year on the launcher', () => {
    expect(getHomeStatusLabel(2026, 'summary', 19)).toBe('2026 Offseason · Season Summary');
    expect(getHomeStatusLabel(2027, 'roster_cuts', 1)).toBe('2026 Offseason · Roster Cuts');
    expect(getHomeStatusLabel(2027, 'set_starters', 1)).toBe('2027 Preseason · Set Starters');
    expect(getHomeStatusLabel(2027, 'non_conference', 1)).toBe('2027 Preseason · Non-Conference Scheduling');
  });

  it('formats ranked and unranked programs', () => {
    expect(formatHomeRank(7)).toBe('#7');
    expect(formatHomeRank(0)).toBe('Unranked');
  });
});
