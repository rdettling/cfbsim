import {
  Box,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { ConferenceLogo, TeamLogo } from '../../components/team/TeamLogo';
import { StarRating } from '../../components/ui/StarRating';
import type { RecruitingTeamResult } from '../../types/recruiting';

interface RecruitingClassPanelProps {
  team: RecruitingTeamResult | null;
  headingId?: string;
}

export const RecruitingClassPanel = ({
  team,
  headingId = 'recruiting-class-title',
}: RecruitingClassPanelProps) => (
  <Paper
    component="section"
    aria-labelledby={headingId}
    variant="outlined"
    sx={{
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      height: '100%',
      overflow: 'hidden',
    }}
  >
    {team ? (
      <>
        <Stack
          component="header"
          direction="row"
          spacing={1}
          useFlexGap
          sx={{
            alignItems: 'center',
            px: 1.5,
            py: 0.75,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box aria-hidden sx={{
            width: 32, flexShrink: 0, display: 'grid', placeItems: 'center',
            '& img': { maxWidth: '100%', objectFit: 'contain' },
          }}>
            <TeamLogo name={team.teamName} size={28} />
          </Box>
          <Box sx={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'baseline',
            columnGap: 1.5, rowGap: 0.25, flex: 1, minWidth: 0,
          }}>
            <Typography id={headingId} component="h2" variant="subtitle1"
              sx={{ fontWeight: 700, lineHeight: 1.25, maxWidth: '100%', overflowWrap: 'anywhere' }}>
              {team.teamName} Class
            </Typography>
            <Stack
              direction="row"
              spacing={0.5}
              sx={{
                alignItems: 'center',
                alignSelf: 'center',
                color: 'text.secondary',
              }}
            >
              {team.conference !== 'Independent' && (
                <Box aria-hidden sx={{ display: 'flex' }}>
                  <ConferenceLogo name={team.conference} size={14} />
                </Box>
              )}
              <Typography variant="caption" sx={{ lineHeight: 1.25 }}>
                {team.conference} · Prestige {team.prestige}
              </Typography>
            </Stack>
          </Box>
          <Chip label={`#${team.rank}`} aria-label={`Class rank ${team.rank}`} size="small" variant="outlined"
            sx={{ height: 22, flexShrink: 0, fontWeight: 600, bgcolor: 'background.default', borderColor: 'divider' }} />
        </Stack>

        <TableContainer
          sx={{
            display: { xs: 'none', sm: 'block' },
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
          }}
        >
          <Table stickyHeader size="small" aria-label={`${team.teamName} recruiting class`}>
            <TableHead>
              <TableRow>
                <TableCell>Natl.</TableCell>
                <TableCell>Player</TableCell>
                <TableCell>Pos</TableCell>
                <TableCell align="right">Stars</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {team.recruits.map((player) => (
                <TableRow key={player.prospectId} hover>
                  <TableCell>#{player.rank}</TableCell>
                  <TableCell>
                    <Typography sx={{ fontWeight: 700 }}>
                      {player.first} {player.last}
                    </Typography>
                  </TableCell>
                  <TableCell>{player.position.toUpperCase()}</TableCell>
                  <TableCell align="right"><StarRating value={player.stars} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Stack
          sx={{
            display: { xs: 'flex', sm: 'none' },
            minHeight: 0,
            overflowY: 'auto',
          }}
        >
          {team.recruits.map((player, index) => (
            <Stack
              component="article"
            key={player.prospectId}
              direction="row"
              spacing={1}
              sx={{
                alignItems: 'center',
                px: 1.5,
                py: 1.1,

                borderBottom: index === team.recruits.length - 1 ? 0 : '1px solid',

                borderColor: 'divider',
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  width: 34,
                  flexShrink: 0,
                }}
              >
                #{player.rank}
              </Typography>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>
                  {player.first} {player.last}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: 'text.secondary',
                    display: 'block',
                  }}
                >
                  {player.position.toUpperCase()}
                </Typography>
              </Box>
              <StarRating value={player.stars} />
            </Stack>
          ))}
        </Stack>
      </>
    ) : (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography id={headingId} variant="h6">
          No recruiting class selected
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: 'text.secondary',
          }}
        >
          Select a ranked team to inspect its recruits.
        </Typography>
      </Box>
    )}
  </Paper>
);
