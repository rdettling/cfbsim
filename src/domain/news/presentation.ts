import { ROUTES } from '../../constants/routes';
import type { NewsItem } from '../../types/news';

export const storyRoute = (story: NewsItem): string => {
  switch (story.type) {
    case 'game':
      return `/game/${story.gameId}`;
    case 'rankings':
      return story.primaryAngle === 'playoff_field' ? ROUTES.PLAYOFF : ROUTES.RANKINGS;
    case 'preview':
      switch (story.primaryAngle) {
        case 'preseason_poll':
          return ROUTES.RANKINGS;
        case 'national_outlook':
          return ROUTES.PLAYOFF;
        case 'marquee_opener':
          if (story.featuredGameId === null) {
            throw new Error('A marquee opener requires a game.');
          }
          return `/game/${story.featuredGameId}`;
      }
  }
};
