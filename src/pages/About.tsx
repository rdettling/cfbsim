import { Button, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useMatch } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import GuideScreenshot from './how-to-play/GuideScreenshot';

const About = () => {
  const inDynasty = useMatch(ROUTES.DYNASTY_ABOUT);

  return (
    <Paper component="article" aria-label="About CFB Sim" variant="outlined" tabIndex={0}
      sx={{ flex: { lg: 1 }, minHeight: 0, overflowY: { lg: 'auto' }, p: { xs: 2, sm: 3 } }}>
      <Stack spacing={3} sx={{ maxWidth: 1080 }}>
        <Stack spacing={1.25} sx={{ maxWidth: '74ch' }}>
          <Typography component="h2" variant="h5">Build a college football dynasty</Typography>
          <Typography>
            CFB Sim is a free, browser-based college football management game. Take over an active program
            from a starting season between 2000 and 2026. Set your lineup, build a schedule, compete for
            championships, and recruit the players who will carry your team into the next season.
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="contained" component={RouterLink}
              to={inDynasty ? ROUTES.DYNASTY_HOW_TO_PLAY : ROUTES.HOW_TO_PLAY}>How to Play</Button>
            {!inDynasty && <Button component={RouterLink} to={ROUTES.HOME}>Go to Home</Button>}
          </Stack>
        </Stack>

        <GuideScreenshot file="dashboard"
          alt="Alabama’s 2026 dashboard with the Texas A&M matchup, conference standings, national rankings, and league news"
          caption="The dynasty dashboard brings together your next game, recent results, and the rest of the league." />

        <Stack spacing={2.5} sx={{ maxWidth: '74ch' }}>
          <section>
            <Typography component="h2" variant="h6">A historical starting point</Typography>
            <Typography>
              Your starting year supplies the programs, conference memberships, and default postseason format.
              You can use those rules or create your own conference alignment and playoff. From kickoff onward,
              games, player careers, recruiting classes, and champions develop inside your save.
              Historical game results used by the project come from{' '}
              <a href="https://collegefootballdata.com/">CollegeFootballData.com</a>.
            </Typography>
          </section>
          <section>
            <Typography component="h2" variant="h6">Choose how closely to manage</Typography>
            <Typography>
              Advance through the schedule a week at a time or jump to a later week. Open Live Sim to watch a
              matchup or call plays for your team. In the offseason, you can manage recruiting and cuts yourself
              or use the calendar to let the CPU handle intermediate stages.
            </Typography>
          </section>
          <section>
            <Typography component="h2" variant="h6">What carries forward</Typography>
            <Typography>
              Returning players develop, departures create openings, and signed recruits join the roster. Your
              program’s prestige changes with its recent results. Completed seasons, team history, player career
              totals, awards, and championships stay available as you build your dynasty.
            </Typography>
          </section>
          <section>
            <Typography component="h2" variant="h6">Where your dynasty is saved</Typography>
            <Typography>
              CFB Sim saves one dynasty in the browser where you play. Use Continue dynasty on Home to return to
              your current stage. The save stays in that browser profile on that device. Clearing this site’s
              browser data removes the save, and confirming Replace dynasty starts over with a new one.
            </Typography>
          </section>
          <section>
            <Typography component="h2" variant="h6">Send feedback</Typography>
            <Typography>
              For a bug report, include the season, week or offseason stage, the screen you were on, and the
              steps that led to the issue.
            </Typography>
            <Button component={RouterLink} to={inDynasty ? ROUTES.DYNASTY_FEEDBACK : ROUTES.FEEDBACK}
              sx={{ mt: 0.5 }}>Open Feedback</Button>
          </section>
        </Stack>
      </Stack>
    </Paper>
  );
};

export default About;
