import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppErrorBoundary from './components/layout/AppErrorBoundary';
import FullPageLoading from './components/layout/FullPageLoading';
import { INFO_PAGES, ROUTES } from './constants/routes';

const Home = lazy(() => import('./pages/Home'));
const InfoPageLayout = lazy(() => import('./components/layout/InfoPageLayout'));
const infoWorkspaces = {
  about: lazy(() => import('./pages/About')),
  howToPlay: lazy(() => import('./pages/how-to-play/GuideWorkspace')),
  whatsNew: lazy(() => import('./pages/WhatsNew')),
  feedback: lazy(() => import('./pages/Feedback')),
};
const NewLeague = lazy(() => import('./pages/NewLeague'));
const NonCon = lazy(() => import('./pages/Noncon'));
const SetStarters = lazy(() => import('./pages/SetStarters'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const News = lazy(() => import('./pages/News'));
const Superlatives = lazy(() => import('./pages/Superlatives'));
const LeagueHistory = lazy(() => import('./pages/LeagueHistory'));
const LeagueRecords = lazy(() => import('./pages/LeagueRecords'));
const TeamSchedule = lazy(() => import('./pages/TeamSchedule'));
const RatingsStats = lazy(() => import('./pages/RatingsStats'));
const Rankings = lazy(() => import('./pages/Rankings'));
const Standings = lazy(() => import('./pages/Standings'));
const WeekSchedule = lazy(() => import('./pages/WeekSchedule'));
const Roster = lazy(() => import('./pages/Roster'));
const TeamHistory = lazy(() => import('./pages/TeamHistory'));
const Awards = lazy(() => import('./pages/Awards'));
const SeasonSummary = lazy(() => import('./pages/SeasonSummary'));
const GamePage = lazy(() => import('./pages/game/GamePage'));
const TeamRankings = lazy(() => import('./pages/TeamRankings'));
const PlayerLeaders = lazy(() => import('./pages/PlayerLeaders'));
const TeamStats = lazy(() => import('./pages/TeamStats'));
const Player = lazy(() => import('./pages/Player'));
const Realignment = lazy(() => import('./pages/Realignment'));
const RosterProgression = lazy(() => import('./pages/RosterProgression'));
const Recruiting = lazy(() => import('./pages/Recruiting'));
const RecruitingSummary = lazy(() => import('./pages/RecruitingSummary'));
const RosterCuts = lazy(() => import('./pages/RosterCuts'));
const Playoff = lazy(() => import('./pages/Playoff'));
const ResumeComparison = lazy(() => import('./pages/ResumeComparison'));
const BowlGames = lazy(() => import('./pages/BowlGames'));
const AdvancedStats = lazy(() => import('./pages/AdvancedStats'));

const App = () => {
  return (
    <BrowserRouter>
      <AppErrorBoundary>
        <Suspense fallback={<FullPageLoading message="Loading page…" />}>
          <Routes>
            <Route path={ROUTES.HOME} element={<Home />} />
            {INFO_PAGES.flatMap(({ id, label, publicPath, dynastyPath }) => {
              const Workspace = infoWorkspaces[id];
              return [
                <Route key={publicPath} path={publicPath}
                  element={<InfoPageLayout title={label}><Workspace /></InfoPageLayout>} />,
                <Route key={dynastyPath} path={dynastyPath}
                  element={<InfoPageLayout title={label} dynastyFallbackPath={publicPath}><Workspace /></InfoPageLayout>} />,
              ];
            })}
            <Route path={ROUTES.NEW_LEAGUE} element={<NewLeague />} />
            <Route path={ROUTES.NONCON} element={<NonCon />} />
            <Route path={ROUTES.SET_STARTERS} element={<SetStarters />} />
            <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
            <Route path={ROUTES.NEWS} element={<News />} />
            <Route path={ROUTES.NEWS_YEAR} element={<News />} />
            <Route path={ROUTES.SUPERLATIVES} element={<Superlatives />} />
            <Route path={ROUTES.LEAGUE_HISTORY} element={<LeagueHistory />} />
            <Route path={ROUTES.LEAGUE_HISTORY_YEAR} element={<LeagueHistory />} />
            <Route path={ROUTES.LEAGUE_RECORDS} element={<LeagueRecords />} />
            <Route path={ROUTES.TEAM_SCHEDULE} element={<TeamSchedule />} />
            <Route path="/:teamName/schedule/:year" element={<TeamSchedule />} />
            <Route path={ROUTES.TEAM_ROSTER} element={<Roster />} />
            <Route path={ROUTES.TEAM_STATS} element={<TeamStats />} />
            <Route path={ROUTES.TEAM_HISTORY} element={<TeamHistory />} />
            <Route path={ROUTES.RATINGS_STATS} element={<RatingsStats />} />
            <Route path={ROUTES.RANKINGS} element={<Rankings />} />
            <Route path={ROUTES.STANDINGS} element={<Standings />} />
            <Route path={ROUTES.WEEK_SCHEDULE} element={<WeekSchedule />} />
            <Route path={ROUTES.AWARDS} element={<Awards />} />
            <Route path={ROUTES.SEASON_SUMMARY} element={<SeasonSummary />} />
            <Route path={ROUTES.REALIGNMENT} element={<Realignment />} />
            <Route
              path={ROUTES.ROSTER_PROGRESSION}
              element={<RosterProgression />}
            />
            <Route path={ROUTES.RECRUITING} element={<Recruiting />} />
            <Route
              path={ROUTES.RECRUITING_SUMMARY}
              element={<RecruitingSummary />}
            />
            <Route path={ROUTES.ROSTER_CUTS} element={<RosterCuts />} />
            <Route path={ROUTES.PLAYOFF} element={<Playoff />} />
            <Route path={ROUTES.PLAYOFF_RESUMES} element={<ResumeComparison />} />
            <Route path={ROUTES.BOWL_GAMES} element={<BowlGames />} />
            <Route path={ROUTES.GAME} element={<GamePage />} />
            <Route path={ROUTES.PLAYER} element={<Player />} />
            <Route path={ROUTES.TEAM_RANKINGS} element={<TeamRankings />} />
            <Route path={ROUTES.ADVANCED_STATS} element={<AdvancedStats />} />
            <Route
              path={ROUTES.PLAYER_LEADERS}
              element={<PlayerLeaders />}
            />
          </Routes>
        </Suspense>
      </AppErrorBoundary>
    </BrowserRouter>
  );
};

export default App;
