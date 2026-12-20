import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { Box, Typography } from '@mui/material';
import type { ConferenceChange } from '../../types/domain';
import { ConferenceLogo } from './TeamLogo';

const ConferenceMark = ({ name }: { name: string }) => (
  <Box title={name} sx={{ display: 'grid', placeItems: 'center' }}>
    {name === 'FCS' || name === 'Independent' ? (
      <Typography component="span" variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.6875rem', sm: '0.75rem' } }}>
        {name}
      </Typography>
    ) : (
      <ConferenceLogo name={name} size={22} />
    )}
  </Box>
);

export const ConferenceMove = ({
  fromConference,
  toConference,
}: Pick<ConferenceChange, 'fromConference' | 'toConference'>) => (
  <Box
    role="img"
    aria-label={`${fromConference} to ${toConference}`}
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '60px 16px 60px', sm: '72px 16px 72px' },
      columnGap: 0.75,
      alignItems: 'center',
      flexShrink: 0,
    }}
  >
    <ConferenceMark name={fromConference} />
    <ArrowForwardIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
    <ConferenceMark name={toConference} />
  </Box>
);
