import { Box, Divider, Stack, Typography } from '@mui/material';
import { TeamLogo } from '../../../components/team/TeamLogo';
import type { Team } from '../../../types/domain';
import type { GameResultPageData } from '../../../types/pages';

type ResultSummary = GameResultPageData['resultSummary'];
type TeamSummary = ResultSummary['teamA'];

type GameTeamComparisonProps = {
  awayTeam: Team;
  homeTeam: Team;
  awaySummary: TeamSummary;
  homeSummary: TeamSummary;
};

type ComparisonValue = string | number;

type ComparisonRow = {
  label: string;
  away: ComparisonValue;
  home: ComparisonValue;
};

const formatRate = (value: number) => value.toFixed(1);

const formatFraction = ({ made, attempts }: { made: number; attempts: number }) =>
  `${made}/${attempts}`;

const formatRedZone = ({ tds, trips }: { tds: number; trips: number }) => `${tds}/${trips}`;

const formatPossession = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
};

export const GameTeamComparison = ({
  awayTeam,
  homeTeam,
  awaySummary,
  homeSummary,
}: GameTeamComparisonProps) => {
  const rows: ComparisonRow[] = [
    { label: 'Total Yards', away: awaySummary.totalYards, home: homeSummary.totalYards },
    { label: 'Pass Yards', away: awaySummary.passYards, home: homeSummary.passYards },
    { label: 'Rush Yards', away: awaySummary.rushYards, home: homeSummary.rushYards },
    { label: 'First Downs', away: awaySummary.firstDowns, home: homeSummary.firstDowns },
    { label: 'Turnovers', away: awaySummary.turnovers, home: homeSummary.turnovers },
    {
      label: '3rd Down',
      away: formatFraction(awaySummary.thirdDown),
      home: formatFraction(homeSummary.thirdDown),
    },
    {
      label: '4th Down',
      away: formatFraction(awaySummary.fourthDown),
      home: formatFraction(homeSummary.fourthDown),
    },
    {
      label: 'Red Zone TD/Trips',
      away: formatRedZone(awaySummary.redZone),
      home: formatRedZone(homeSummary.redZone),
    },
    { label: 'Sacks Allowed', away: awaySummary.sacksAllowed, home: homeSummary.sacksAllowed },
    {
      label: 'Explosive Plays (20+)',
      away: awaySummary.explosivePlays,
      home: homeSummary.explosivePlays,
    },
    {
      label: 'Time of Possession',
      away: formatPossession(awaySummary.timeOfPossessionSeconds),
      home: formatPossession(homeSummary.timeOfPossessionSeconds),
    },
    {
      label: 'Yards/Play',
      away: formatRate(awaySummary.yardsPerPlay),
      home: formatRate(homeSummary.yardsPerPlay),
    },
    {
      label: 'Yards/Run',
      away: formatRate(awaySummary.yardsPerRun),
      home: formatRate(homeSummary.yardsPerRun),
    },
    {
      label: 'Yards/Pass',
      away: formatRate(awaySummary.yardsPerPass),
      home: formatRate(homeSummary.yardsPerPass),
    },
  ];

  return (
    <Box aria-label="Team statistics comparison">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
          gap: 1,
          pb: 0.75,
        }}
      >
        <Stack
          direction="row"
          spacing={0.6}
          sx={{
            alignItems: 'center',
            minWidth: 0,
          }}
        >
          <TeamLogo name={awayTeam.name} size={20} />
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            {awayTeam.name}
          </Typography>
        </Stack>
        <Stack
          direction="row"
          spacing={0.6}
          sx={{
            alignItems: 'center',
            justifyContent: 'flex-end',
            minWidth: 0,
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            {homeTeam.name}
          </Typography>
          <TeamLogo name={homeTeam.name} size={20} />
        </Stack>
      </Box>
      <Divider />

      <Box>
        {rows.map((row, index) => (
          <Box key={row.label}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(48px, 1fr) minmax(112px, 1.8fr) minmax(48px, 1fr)',
                alignItems: 'center',
                gap: 0.5,
                py: 0.6,
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {row.away}
              </Typography>
              <Typography variant="body2" sx={{ textAlign: 'center' }}>
                {row.label}
              </Typography>
              <Typography variant="body2" sx={{ textAlign: 'right', fontWeight: 600 }}>
                {row.home}
              </Typography>
            </Box>
            {index < rows.length - 1 && <Divider />}
          </Box>
        ))}
      </Box>
    </Box>
  );
};
