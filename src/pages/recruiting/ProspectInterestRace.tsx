import { useState } from 'react';
import {
  Box, Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import { TeamLogo } from '../../components/team/TeamLogo';
import { calculateInterestGain } from '../../domain/recruiting/rules';
import type { RecruitingPageData } from '../../types/pages';

type Prospect = Pick<RecruitingPageData['prospects'][number],
  'id' | 'standings' | 'projectedRivalOffers' | 'userBid' | 'commitment'>;

const forecastFill = (theme: Theme) => {
  const accent = theme.palette.primary.main;
  return `repeating-linear-gradient(135deg, ${alpha(accent, 0.25)} 0 3px, ${alpha(accent, 0.6)} 3px 5px)`;
};

export const ProspectInterestRace = ({
  prospect, userTeamId, userTeamName, allocations, showForecast,
}: {
  prospect: Prospect;
  userTeamId: number;
  userTeamName: string;
  allocations: Record<number, number>;
  showForecast: boolean;
}) => {
  const [expanded, setExpanded] = useState(false);
  const standings = new Map(prospect.standings.map(row => [row.teamId, row]));
  const forecast = new Map(showForecast ? prospect.projectedRivalOffers.map(row => [row.teamId, row]) : []);
  const own = standings.get(userTeamId);
  const hasDraft = Object.values(allocations).some(points => points > 0);
  const userPoints = showForecast
    ? (hasDraft ? Math.max(0, allocations[prospect.id] ?? 0) : prospect.userBid.aiPoints)
    : 0;
  const rivals = [...new Set([...standings.keys(), ...forecast.keys()])]
    .filter(teamId => teamId !== userTeamId)
    .map(teamId => {
      const standing = standings.get(teamId);
      const offer = forecast.get(teamId);
      const current = standing?.totalInterest ?? offer?.currentInterest ?? 0;
      return {
        teamId,
        name: standing?.teamName ?? offer!.teamName,
        current,
        projected: offer?.projectedInterest ?? current,
        spent: standing?.lifetimePoints ?? 0,
        bid: offer?.points ?? 0,
        contending: Boolean(offer || standing?.offerActive || prospect.commitment?.teamId === teamId),
      };
    });
  const rows = [{
    teamId: userTeamId,
    name: userTeamName,
    current: prospect.userBid.currentInterest,
    projected: prospect.userBid.currentInterest + calculateInterestGain(userPoints, prospect.userBid.fit),
    spent: own?.lifetimePoints ?? 0,
    bid: userPoints,
    contending: true,
  }, ...rivals].sort((left, right) => Number(right.contending) - Number(left.contending) ||
    right.projected - left.projected || left.name.localeCompare(right.name));
  const contenders = rows.filter((row, index) => row.teamId === userTeamId || (row.contending && index < 10));
  const hiddenCount = rows.length - contenders.length;
  const visible = expanded ? rows : contenders;
  const maximum = Math.max(1, ...rows.map(row => row.projected));

  return (
    <Box component="section" aria-label="Recruiting interest and bids">
      <Stack direction="row" useFlexGap spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mb: 0.5 }}>
        <Typography component="h4" variant="subtitle2">Recruiting race</Typography>
        {showForecast && (
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <Box aria-hidden sx={{ width: 12, height: 6, borderRadius: 0.5, bgcolor: 'primary.main' }} />
              <Typography variant="caption" color="text.secondary">Current</Typography>
            </Stack>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <Box aria-hidden sx={{ width: 12, height: 6, borderRadius: 0.5, backgroundImage: forecastFill }} />
              <Typography variant="caption" color="text.secondary">Forecast gain</Typography>
            </Stack>
          </Stack>
        )}
      </Stack>
      <Table size="small" aria-label="Team interest and recruiting points" sx={{
        tableLayout: 'fixed',
        '& th, & td': { py: 0.45, px: 0.5, whiteSpace: 'nowrap' },
        '& thead th': { typography: 'caption', fontWeight: 600, color: 'text.secondary' },
      }}>
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ width: { xs: '37%', sm: '33%' } }}>Team</TableCell>
            <TableCell scope="col">Interest</TableCell>
            <TableCell scope="col" align="right" title={showForecast ? 'Current and projected interest' : 'Current interest'}
              sx={{ width: showForecast ? 91 : 52 }}>
              {showForecast ? 'Now → Est.' : 'Now'}
            </TableCell>
            <TableCell scope="col" align="right" title={showForecast ? 'Lifetime points and this week’s bid' : 'Lifetime points'}
              sx={{ width: showForecast ? 67 : 48 }}>
              {showForecast ? 'Pts + bid' : 'Pts'}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {visible.map(row => (
            <TableRow key={row.teamId} selected={row.teamId === userTeamId}>
              <TableCell component="th" scope="row">
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <Box aria-hidden sx={{ display: 'grid', placeItems: 'center', width: 20, flexShrink: 0,
                    '& img': { maxWidth: '100%', objectFit: 'contain' } }}>
                    <TeamLogo name={row.name} size={16} />
                  </Box>
                  <Typography variant="body2" noWrap title={row.name} sx={{ fontWeight: row.teamId === userTeamId ? 700 : 500 }}>
                    {row.name}
                  </Typography>
                </Stack>
              </TableCell>
              <TableCell>
                <Box aria-hidden sx={{ height: 7, display: 'flex', bgcolor: 'action.hover', borderRadius: 1, overflow: 'hidden' }}>
                  <Box sx={{ width: `${row.current / maximum * 100}%`, bgcolor: 'primary.main' }} />
                  {row.bid > 0 && (
                    <Box sx={{ width: `${(row.projected - row.current) / maximum * 100}%`, backgroundImage: forecastFill }} />
                  )}
                </Box>
              </TableCell>
              <TableCell align="right" sx={{ typography: 'caption', fontVariantNumeric: 'tabular-nums' }}>
                {row.current.toFixed(1)}
                {row.bid > 0 && <Box component="span" sx={{ color: 'primary.main', fontWeight: 700 }}> → {row.projected.toFixed(1)}</Box>}
              </TableCell>
              <TableCell align="right" sx={{ typography: 'caption', fontVariantNumeric: 'tabular-nums' }}>
                {row.spent}
                {row.bid > 0 && <Box component="span" sx={{ color: 'primary.main', fontWeight: 700 }}> +{row.bid}</Box>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Stack direction="row" useFlexGap spacing={0.75} sx={{ justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center', mt: 0.5 }}>
        {userPoints > 0 && (
          <Typography variant="caption" color="text.secondary">
            {hasDraft ? 'Your estimate uses your assigned points.' : 'Your estimate uses the AI-only bid.'}
          </Typography>
        )}
        {hiddenCount > 0 && (
          <Button size="small" aria-expanded={expanded} onClick={() => setExpanded(value => !value)} sx={{ ml: 'auto' }}>
            {expanded ? 'Show fewer teams' : `Show ${hiddenCount} more ${hiddenCount === 1 ? 'team' : 'teams'}`}
          </Button>
        )}
      </Stack>
    </Box>
  );
};
