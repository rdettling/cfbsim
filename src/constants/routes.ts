export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  DYNASTY_ABOUT: '/dynasty/help',
  WHATS_NEW: '/whats-new',
  DYNASTY_WHATS_NEW: '/dynasty/whats-new',
  FEEDBACK: '/feedback',
  DYNASTY_FEEDBACK: '/dynasty/feedback',
  NEW_LEAGUE: '/new',
  NONCON: '/noncon',
  SET_STARTERS: '/preseason/lineup',
  DASHBOARD: '/dashboard',
  NEWS: '/news',
  NEWS_YEAR: '/news/:year',
  BIGGEST_UPSETS: '/league/upsets',
  LEAGUE_HISTORY: '/league/history',
  LEAGUE_HISTORY_YEAR: '/league/history/:year',
  LEAGUE_RECORDS: '/league/records',
  RANKINGS: '/rankings',
  TEAM_SCHEDULE: '/:teamName/schedule',
  TEAM_ROSTER: '/:teamName/roster',
  TEAM_STATS: '/:teamName/stats/:year?',
  TEAM_HISTORY: '/:teamName/history',
  PLAYOFF: '/playoff',
  PLAYOFF_RESUMES: '/playoff/resumes',
  BOWL_GAMES: '/playoff/bowls',
  STANDINGS: '/standings/:conference_name',
  PLAYER: '/players/:playerId',
  WEEK_SCHEDULE: '/schedule/:week',
  GAME: '/game/:id',
  TEAM_RANKINGS: '/stats/teams/:year?',
  ADVANCED_STATS: '/stats/advanced',
  PLAYER_LEADERS: '/stats/players/:year?',
  RATINGS_STATS: '/stats/ratings',
  SEASON_SUMMARY: '/summary',
  ROSTER_PROGRESSION: '/roster_progression',
  RECRUITING: '/recruiting',
  RECRUITING_SUMMARY: '/recruiting_summary',
  ROSTER_CUTS: '/roster_cuts',
  REALIGNMENT: '/realignment',
  AWARDS: '/awards',
} as const;

export const INFO_PAGES = [
  { id: 'whatsNew', label: 'What’s New', publicPath: ROUTES.WHATS_NEW, dynastyPath: ROUTES.DYNASTY_WHATS_NEW },
  { id: 'about', label: 'About and how to play', publicPath: ROUTES.ABOUT, dynastyPath: ROUTES.DYNASTY_ABOUT },
  { id: 'feedback', label: 'Feedback', publicPath: ROUTES.FEEDBACK, dynastyPath: ROUTES.DYNASTY_FEEDBACK },
] as const;

export const getLeagueHistoryPath = (year: number) => `/league/history/${year}`;

export const getTeamStatsPath = (teamName: string, year?: number) =>
  `/${teamName}/stats${year === undefined ? '' : `/${year}`}`;
