import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FootballField from './FootballField';
import { calculateEndZoneWordmarkFontSize } from './FootballFieldEndZone';

const baseProps = {
  currentYardLine: 38,
  homeTeam: { name: 'Home' },
  awayTeam: { name: 'Away' },
  neutralSite: false,
  isOffenseLeftToRight: true,
  down: 2,
  yardsToGo: 6,
  previousPlay: null,
  scoringPlay: null,
};

describe('FootballField', () => {
  it('moves the ball from the previous spot and labels a gain', () => {
    const markup = renderToStaticMarkup(
      <FootballField {...baseProps} previousPlay={{ id: 1, startingFP: 34, yardsGained: 4 }} />,
    );

    expect(markup).toContain('Previous play: 4-yard gain.');
    expect(markup).toContain('>+4 YDS</span>');
    expect(markup).toContain('--previous-spot:36.666666666666664%');
    expect(markup).toContain('left:40%');
    expect(markup).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(markup).toContain('260ms');
  });

  it('labels lost yardage with a minus sign', () => {
    const markup = renderToStaticMarkup(
      <FootballField {...baseProps} previousPlay={{ id: 1, startingFP: 41, yardsGained: -3 }} />,
    );

    expect(markup).toContain('Previous play: 3-yard loss.');
    expect(markup).toContain('>-3 YDS</span>');
  });

  it('points a gain toward the opposite end zone when the offense is reversed', () => {
    const markup = renderToStaticMarkup(
      <FootballField
        {...baseProps}
        isOffenseLeftToRight={false}
        previousPlay={{ id: 1, startingFP: 34, yardsGained: 4 }}
      />,
    );

    expect(markup).toContain('--previous-spot:63.33333333333333%');
    expect(markup).toContain('left:60%');
    expect(markup).toContain('transform:translate(min(6px, calc(40cqw - 100% - 3px)), -50%)');
  });

  it('does not show a previous-play range before a play or after no gain', () => {
    const markup = renderToStaticMarkup(<FootballField {...baseProps} />);

    expect(markup).not.toContain(' YDS');
    expect(markup).not.toContain('260ms');
  });

  it('shows down and distance behind the ball when the offense moves right', () => {
    const markup = renderToStaticMarkup(<FootballField {...baseProps} />);

    expect(markup).toContain('ball at yard line 38. 2nd and 6.');
    expect(markup).toContain('left:45%');
    expect(markup).toContain('transform:translate(max(calc(-100% - 6px), calc(3px - 40cqw)), -50%)');
    expect(markup).toContain('>2nd &amp; 6</span>');
  });

  it('labels a conversion attempt as a try', () => {
    const markup = renderToStaticMarkup(
      <FootballField {...baseProps} currentYardLine={97} down={1} yardsToGo={3} tryPending />,
    );

    expect(markup).toContain('>Try</span>');
    expect(markup).not.toContain('>1st &amp; 3</span>');
  });

  it('shows the scoring team and points over the field and gates the movement on motion preference', () => {
    const markup = renderToStaticMarkup(
      <FootballField
        {...baseProps}
        scoringPlay={{ id: 7, teamName: 'Away', label: 'Touchdown', points: 6, endZone: 'left' }}
      />,
    );

    expect(markup).toContain('>Away</span>');
    expect(markup).toContain('>Touchdown</strong>');
    expect(markup).toContain('>+6</span>');
    expect(markup).toContain('linear-gradient(to right,');
    expect(markup).toContain('1.4s step-end forwards');
    expect(markup).toContain('@media (prefers-reduced-motion: no-preference)');
  });

  it('shows the kickoff spot while a kick is pending', () => {
    const markup = renderToStaticMarkup(
      <FootballField {...baseProps} currentYardLine={65} kickoffPending />,
    );

    expect(markup).toContain('showing the ball at yard line 65');
    expect(markup).toContain('>Kickoff</span>');
    expect(markup).not.toContain('>2nd &amp; 6</span>');
  });

  it('keeps full team names available for dynamic fitting', () => {
    const markup = renderToStaticMarkup(
      <FootballField
        {...baseProps}
        homeTeam={{ name: 'Kennesaw State' }}
      />,
    );

    expect(markup).toContain('>Kennesaw State</span>');
    expect(markup).not.toContain('text-overflow:ellipsis');
    expect(markup).toContain('font-size:16px');
  });

  it('renders painted block wordmarks for the school and mascot', () => {
    const markup = renderToStaticMarkup(
      <FootballField
        {...baseProps}
        homeTeam={{
          name: 'Oregon',
          mascot: 'Ducks',
          colorPrimary: '#154733',
          colorSecondary: '#fee123',
        }}
      />,
    );

    expect(markup).toContain('>Oregon</span>');
    expect(markup).toContain('>Ducks</span>');
    expect(markup).toContain('font-weight:900');
    expect(markup).toContain('line-height:1');
    expect(markup).toContain('letter-spacing:0.055em');
    expect(markup).toContain('text-transform:uppercase');
    expect(markup).toContain('-webkit-text-stroke:0.75px');
    expect(markup).toContain('paint-order:stroke fill');
    expect(markup).toContain('text-shadow:');
    expect(markup).toContain('position:absolute');
    expect(markup).toContain('top:50%');
    expect(markup).toContain('left:50%');
    expect(markup).toContain('transform:translate(-50%, -50%) rotate(-90deg)');
    expect(markup).toContain('transform:translate(-50%, -50%) rotate(90deg)');
  });

  it('uses one program wordmark per end zone at neutral sites', () => {
    const markup = renderToStaticMarkup(
      <FootballField
        {...baseProps}
        neutralSite
        homeTeam={{ name: 'Home Program', mascot: 'Home Mascot' }}
        awayTeam={{ name: 'Away Program', mascot: 'Away Mascot' }}
      />,
    );

    expect(markup).toContain('>Away Program</span>');
    expect(markup).toContain('>Home Program</span>');
    expect(markup).not.toContain('Home Mascot');
    expect(markup).not.toContain('Away Mascot');
  });

  it('preserves the field ratio while centering and width-capping wide fields', () => {
    const markup = renderToStaticMarkup(<FootballField {...baseProps} />);

    expect(markup).toContain('width:100%');
    expect(markup).toContain('max-width:815px');
    expect(markup).toContain('margin-left:auto');
    expect(markup).toContain('margin-right:auto');
    expect(markup).toContain('align-self:center');
    expect(markup).toContain('aspect-ratio:120/53');
    expect(markup).not.toContain('min-height:150px');
    expect(markup).not.toContain('max-height:310px');
    expect(markup).not.toContain('max-height:360px');
  });
});

describe('end-zone wordmark sizing', () => {
  it('uses the cross-axis limit for short labels', () => {
    expect(calculateEndZoneWordmarkFontSize({
      endZoneWidth: 60,
      endZoneHeight: 300,
      measuredFontSize: 16,
      measuredTextWidth: 80,
    })).toBe(42);
  });

  it('shrinks long labels to the inline-axis limit', () => {
    expect(calculateEndZoneWordmarkFontSize({
      endZoneWidth: 60,
      endZoneHeight: 300,
      measuredFontSize: 16,
      measuredTextWidth: 200,
    })).toBe(19.7);
  });

  it('scales proportionally when the end zone grows', () => {
    const baseMetrics = {
      endZoneWidth: 60,
      endZoneHeight: 300,
      measuredFontSize: 16,
      measuredTextWidth: 200,
    };

    expect(calculateEndZoneWordmarkFontSize({
      ...baseMetrics,
      endZoneWidth: 120,
      endZoneHeight: 600,
    })).toBe(39.4);
  });

  it('ignores incomplete or invalid measurements', () => {
    expect(calculateEndZoneWordmarkFontSize({
      endZoneWidth: 0,
      endZoneHeight: 300,
      measuredFontSize: 16,
      measuredTextWidth: 80,
    })).toBeNull();
    expect(calculateEndZoneWordmarkFontSize({
      endZoneWidth: 60,
      endZoneHeight: Number.NaN,
      measuredFontSize: 16,
      measuredTextWidth: 80,
    })).toBeNull();
  });
});
