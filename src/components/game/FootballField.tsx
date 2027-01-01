import { alpha, Box } from '@mui/material';
import { getVersionedStaticAssetUrl } from '../../constants/staticAssets';
import type { LiveScoringPlay, Play } from '../../types/game';
import FootballFieldEndZone, { type FieldTeam } from './FootballFieldEndZone';
import FootballFieldScore from './FootballFieldScore';
import FootballFieldSpot from './FootballFieldSpot';

type FootballFieldProps = {
  currentYardLine: number;
  homeTeam: FieldTeam;
  awayTeam: FieldTeam;
  neutralSite: boolean;
  isOffenseLeftToRight: boolean;
  down: number;
  yardsToGo: number;
  kickoffPending?: boolean;
  tryPending?: boolean;
  previousPlay: Pick<Play, 'id' | 'startingFP' | 'yardsGained'> | null;
  scoringPlay: LiveScoringPlay | null;
};

const END_ZONE_YARDS = 10;
const TOTAL_FIELD_YARDS = 120;
export const FOOTBALL_FIELD_ASPECT_RATIO = '120 / 53';
export const FOOTBALL_FIELD_MAX_WIDTH = 815;
const END_ZONE_WIDTH = `${END_ZONE_YARDS / TOTAL_FIELD_YARDS * 100}%`;
const YARD_NUMBERS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const DOWNS = ['1st', '2nd', '3rd', '4th'];
const TURF = '#20573a';
const PAINT = '#f4fff2';
const LINE_TO_GAIN = '#ffdd60';

const FootballField = ({
  currentYardLine,
  homeTeam,
  awayTeam,
  neutralSite,
  isOffenseLeftToRight,
  down,
  yardsToGo,
  kickoffPending = false,
  tryPending = false,
  previousPlay,
  scoringPlay,
}: FootballFieldProps) => {
  const yardToPercent = (yard: number) => {
    const displayYard = isOffenseLeftToRight ? yard : 100 - yard;
    return (END_ZONE_YARDS + displayYard) / TOTAL_FIELD_YARDS * 100;
  };
  const firstDownYardLine = Math.min(100, currentYardLine + yardsToGo);
  const firstDownPosition = `${yardToPercent(firstDownYardLine)}%`;
  const ballPosition = yardToPercent(currentYardLine);
  const leftEndZoneTeam = neutralSite ? awayTeam : homeTeam;
  const rightEndZoneLabel = neutralSite ? homeTeam.name : homeTeam.mascot || homeTeam.name;
  const downAndDistance = tryPending ? 'Try' : `${DOWNS[down - 1]} & ${yardsToGo}`;
  const situationLabel = kickoffPending ? 'Kickoff' : downAndDistance.replace(' & ', ' and ');
  const playLabel = previousPlay
    ? ` Previous play: ${Math.abs(previousPlay.yardsGained)}-yard ${previousPlay.yardsGained > 0 ? 'gain' : 'loss'}.`
    : '';

  return (
    <Box
      role="img"
      aria-label={`Football field showing the ball at yard line ${currentYardLine}. ${situationLabel}.${playLabel}`}
      sx={{
        position: 'relative',
        width: { xs: '100%', lg: `min(100%, calc(100cqh * ${FOOTBALL_FIELD_ASPECT_RATIO}))` },
        maxWidth: FOOTBALL_FIELD_MAX_WIDTH,
        mx: 'auto',
        alignSelf: 'center',
        aspectRatio: FOOTBALL_FIELD_ASPECT_RATIO,
        containerType: 'inline-size',
        overflow: 'hidden',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: TURF,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          insetBlock: 0,
          insetInline: END_ZONE_WIDTH,
          backgroundImage: [
            `radial-gradient(ellipse at center, transparent 24%, ${alpha('#0b281d', 0.36)})`,
            `repeating-linear-gradient(90deg, ${alpha(PAINT, 0.065)} 0 5%, transparent 5% 10%)`,
            `repeating-linear-gradient(90deg, transparent 0 calc(5% - 1px), ${alpha(PAINT, 0.25)} calc(5% - 1px) 5%)`,
          ].join(', '),
        }}
      >
        {!neutralSite && (
          <Box
            component="img"
            src={getVersionedStaticAssetUrl(`/logos/teams/${homeTeam.name}.webp`)}
            alt=""
            sx={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 'clamp(44px, 14cqw, 106px)',
              aspectRatio: '1',
              transform: 'translate(-50%, -50%)',
              objectFit: 'contain',
              opacity: 0.27,
            }}
          />
        )}
        {YARD_NUMBERS.map(yard => (
          <Box
            key={yard}
            sx={{
              position: 'absolute',
              insetBlock: '15%',
              left: `${yard}%`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transform: 'translateX(-50%)',
              color: PAINT,
              fontSize: 'clamp(11px, 3cqw, 18px)',
              fontWeight: 750,
              lineHeight: 1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span>{Math.min(yard, 100 - yard)}</span>
            <span>{Math.min(yard, 100 - yard)}</span>
          </Box>
        ))}
      </Box>
      <FootballFieldEndZone team={leftEndZoneTeam} label={leftEndZoneTeam.name} side="left" width={END_ZONE_WIDTH} />
      <FootballFieldEndZone team={homeTeam} label={rightEndZoneLabel} side="right" width={END_ZONE_WIDTH} />

      {!kickoffPending && (
        <Box sx={{
          position: 'absolute',
          insetBlock: 0,
          left: firstDownPosition,
          width: '2px',
          transform: 'translateX(-50%)',
          bgcolor: LINE_TO_GAIN,
        }} />
      )}

      <FootballFieldSpot
        key={previousPlay?.id ?? 'spot'}
        ballPosition={ballPosition}
        label={kickoffPending ? 'Kickoff' : downAndDistance}
        labelSide={kickoffPending ? 'center' : isOffenseLeftToRight ? 'left' : 'right'}
        trail={previousPlay && {
          start: yardToPercent(previousPlay.startingFP),
          yards: previousPlay.yardsGained,
        }}
      />
      {scoringPlay && <FootballFieldScore key={scoringPlay.id} score={scoringPlay} />}
    </Box>
  );
};

export default FootballField;
