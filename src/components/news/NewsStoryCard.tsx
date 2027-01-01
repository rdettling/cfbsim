import { Box, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { NewsItem } from '../../types/news';
import { storyRoute } from '../../domain/news/presentation';

export const NewsStoryCard = ({
  story,
  lead = false,
}: {
  story: NewsItem;
  lead?: boolean;
}) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography
      component={RouterLink}
      to={storyRoute(story)}
      variant={lead ? 'h5' : 'body1'}
      sx={{
        color: 'text.primary',
        display: 'block',
        fontWeight: lead ? 750 : 700,
        lineHeight: lead ? 1.15 : 1.25,
        textDecoration: 'none',
        '&:hover': { color: 'primary.main', textDecoration: 'underline' },
      }}
    >
      {story.headline}
    </Typography>
    <Typography
      variant={lead ? 'body2' : 'caption'}
      sx={{ color: 'text.secondary', display: 'block', mt: 0.5, lineHeight: 1.4 }}
    >
      {story.deck}
    </Typography>
  </Box>
);
