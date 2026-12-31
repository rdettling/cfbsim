import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProspectInterestRace } from './ProspectInterestRace';

describe('prospect interest race', () => {
  it('ranks the user alongside all contenders, including forecast-only rivals', () => {
    const markup = renderToStaticMarkup(
      <ProspectInterestRace prospect={{
        id: 7,
        commitment: null,
        userBid: { currentInterest: 38, fit: 80, aiPoints: 15 },
        standings: [
          { teamId: 2, teamName: 'Active School', totalInterest: 64, lifetimePoints: 20,
            offerActive: true, meaningful: true, eligible: true, leader: true },
          { teamId: 4, teamName: 'Idle School', totalInterest: 10, lifetimePoints: 0,
            offerActive: false, meaningful: false, eligible: false, leader: false },
        ],
        projectedRivalOffers: [
          { teamId: 2, teamName: 'Active School', points: 20, currentInterest: 64, projectedInterest: 88 },
          { teamId: 3, teamName: 'New School', points: 24, currentInterest: 36, projectedInterest: 62 },
        ],
      }} userTeamId={1} userTeamName="Boise State" allocations={{ 7: 20 }} showForecast />,
    );

    expect(markup.match(/>Active School</g)).toHaveLength(1);
    expect(markup).toContain('Boise State logo');
    expect(markup).toContain('Active School logo');
    expect(markup).toContain('New School logo');
    expect(markup).toMatch(/>Active School<.*>New School<.*>Boise State</s);
    expect(markup).toContain('New School');
    expect(markup).toContain('36.0');
    expect(markup).toContain('62.0');
    expect(markup).toContain('+24');
    expect(markup).toContain('61.0');
    expect(markup).toContain('Show 1 more team');
    expect(markup).not.toContain('Idle School');
  });
});
