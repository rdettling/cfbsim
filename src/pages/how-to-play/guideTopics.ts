import type { GuideImage } from './GuideScreenshot';

interface GuideTopic {
  id: string;
  label: string;
  summary: string;
  sections: {
    title: string;
    text: string;
    image?: GuideImage;
  }[];
}

export const GUIDE_GROUPS: { label: string; topics: GuideTopic[] }[] = [
  {
    label: 'Getting started',
    topics: [
      {
        id: 'first-season',
        label: 'First season at a glance',
        summary: 'Follow Alabama from the 2026 setup screen into the 2027 preseason. The same steps work with any program. Select any screenshot to open it at full size.',
        sections: [
          {
            title: 'Create your dynasty',
            text: 'From Home, choose Create a dynasty. Select a starting season and a program, then continue to League Rules. For your first run, you can keep the default rules and create the dynasty immediately.',
          },
          {
            title: 'Get to Week 1',
            text: 'The new dynasty opens in Set Starters. Use the default depth chart and let the scheduler fill open dates, or make your own choices before selecting Start Season.',
          },
          {
            title: 'Play a week and check the results',
            text: 'On Dashboard, find your matchup under This Week. Choose Play Live to coach it, or use Advance in the calendar to play the whole slate. After the games, check Standings for your conference race and Rankings for the national picture.',
            image: {
              file: 'dashboard',
              alt: 'Alabama’s Week 2 dashboard with the Texas A&M matchup, Play Live and Preview, and the Advance control in the calendar',
              caption: 'Alabama opens at Texas A&M after a Week 1 bye. Play Live opens the matchup, while Advance simulates the league slate.',
            },
          },
          {
            title: 'Turn the page to year two',
            text: 'Advance through the postseason to reach Season Summary. Review the next season’s rules and returning players, recruit a class, then finalize your 80-player roster. Use the offseason calendar to jump ahead and let the CPU handle intervening stages.',
          },
        ],
      },
      {
        id: 'setup',
        label: 'Dynasty setup',
        summary: 'Choose your starting year and program, then check the rules before committing to a save.',
        sections: [
          {
            title: 'Pick a season and program',
            text: 'Use Starting season first. The choice determines which teams are available and which alignment and playoff format are loaded by default. Search by school or mascot, select a row, and check Dynasty summary. Prestige describes a program’s reputation on a 1–7 scale.',
            image: {
              file: 'program',
              alt: 'The Program tab with 2026 selected, Alabama highlighted, and the Dynasty summary beside the team list',
              caption: 'This guide uses Alabama in 2026 with the default SEC schedule and 12-team playoff.',
            },
          },
          {
            title: 'Review the league rules',
            text: 'Select Continue to league rules. Alignment controls where schools play. Conference Games shows the number of league games and lets you adjust targets in a custom alignment. Postseason controls the playoff format and any available automatic-bid and seeding options. Use the summary to confirm the effect on your program.',
            image: {
              file: 'league-rules',
              alt: 'The Postseason settings with the historical 12-team format and Alabama’s dynasty summary',
              caption: 'The summary shows the field size, conference champion bids, and seeding before you commit.',
            },
          },
          {
            title: 'Create or replace the save',
            text: 'Select Create dynasty to open Set Starters. If you already have a save, Cancel or return Home to keep it. Confirming Replace dynasty replaces your existing save in this browser.',
          },
        ],
      },
      {
        id: 'preseason',
        label: 'Lineup and scheduling',
        summary: 'Set the depth chart, review rivalry dates, and start the season with as much manual scheduling as you want.',
        sections: [
          {
            title: 'Set your starters',
            text: 'Choose a position tab and use the up and down controls to order your players. The number next to a player is their depth-chart spot. OVR is their overall rating. The locked starters determine team strength, and eligible players outside the starting lineup receive their one automatic redshirt during offseason progression.',
            image: {
              file: 'set-starters',
              alt: 'Alabama’s quarterback depth chart showing player classes, overall ratings, and reorder controls',
              caption: 'Select a position across the top, then use the arrows beside the players to change their order.',
            },
          },
          {
            title: 'Fill an open date',
            text: 'Open Non-Conference Scheduling from the preseason calendar. Select Choose on an open week and review opponents and available sites. Programs can be unavailable if they already have a game that week, share your conference, or have used their non-conference slots. Review pending matchups in the Rivalries tab.',
            image: {
              file: 'schedule',
              alt: 'Alabama’s 14-week preseason schedule with open weeks, fixed games, and pending rivalries',
              caption: 'Use Choose on an open date. The schedule also shows games that already have a week and site.',
            },
          },
          {
            title: 'Start Season',
            text: 'Select Start Season from either preseason step. The sim keeps your saved choices and fills the rest of the schedule. You can start with zero manual games. The regular-season calendar spans 14 weeks, so an open week can be a bye.',
          },
        ],
      },
    ],
  },
  {
    label: 'In season',
    topics: [
      {
        id: 'gameday',
        label: 'Game day and Live Sim',
        summary: 'Coach a matchup yourself, watch a game unfold, or advance the entire league.',
        sections: [
          {
            title: 'Choose what to simulate',
            text: 'Dashboard shows your current matchup under This Week. Use Preview to check the opponent, Play Live to jump into the game, or Live Sim in the header to pick a matchup from the current slate. Use Advance or a future week in the calendar to simulate all unfinished games along the way. A result you finished in Live Sim is already recorded and carries into the week advance.',
          },
          {
            title: 'Call a play or hand over control',
            text: 'When your program is playing, select an offensive concept or defensive intent when the controls are available. Read possession, down, distance, field position, and the game clock before choosing. Use a short concept when you need a few yards or Coverage to defend deeper throws. Sim Play advances one play, Sim Drive runs the current possession, and Sim to End hands over the rest of the game.',
            image: {
              file: 'live-sim',
              alt: 'Alabama on offense in Live Sim with scoreboard, field position, play calls, and the previous drive',
              caption: 'A five-yard run brings up second and five for Alabama. The controls below the field offer play calls and simulation shortcuts.',
            },
          },
          {
            title: 'Review the final result',
            text: 'After the game, close Live Sim and open Summary from Dashboard, or select the score from a schedule. Expand drives to find turnovers, scoring plays, and changes in possession. Use the Stats tab to compare the teams and Box Score for individual production.',
            image: {
              file: 'game-result',
              alt: 'Alabama’s 31–7 Citrus Bowl win over Texas A&M with the drive list and player box score',
              caption: 'Use the drive list to reconstruct a game and the Box Score tab to see who produced the yards and touchdowns.',
            },
          },
        ],
      },
      {
        id: 'rankings',
        label: 'Rankings and postseason',
        summary: 'Follow two races at once. Standings track conference position, and Rankings track the national poll.',
        sections: [
          {
            title: 'Read the national poll',
            text: 'Team Rating carries the preseason poll. As teams play, the national ranking shifts toward their résumé and Performance Index. Résumé Score evaluates results against the schedule. Performance Index measures play efficiency adjusted for opponents. After eight games the initial rating drops out of the poll score. Playoff selection and championship placement can affect the final order.',
            image: {
              file: 'rankings',
              alt: 'The national Rankings table late in Alabama’s 2026 season',
              caption: 'Use Rankings to follow national movement as game results replace the preseason rating.',
            },
          },
          {
            title: 'Follow the conference race and bracket',
            text: 'Use Standings to compare conference records. In formats with conference title games, the top two teams in each conference meet for the title. The 24-team CFP instead awards conference titles from the standings. Under Postseason, use Playoff Bracket to see qualification and matchups, Bowl Games for other postseason pairings, and Resume Comparison to compare teams near the cutoff.',
            image: {
              file: 'playoff',
              alt: 'The 2026 12-team playoff bracket showing the first-round matchups and the four bye seeds',
              caption: 'The 2026 bracket shows how automatic bids, seeding, and first-round byes apply to this dynasty.',
            },
          },
          {
            title: 'Finish the season',
            text: 'Use Advance to play the next postseason week or select End of Season to finish the remaining games. Season Summary collects your final record and rank, signature games, postseason champions, awards, and the prestige tier that carries into the offseason.',
            image: {
              file: 'season-summary',
              alt: 'The 2026 Season Summary with Alabama’s final record, Citrus Bowl win, and prestige',
              caption: 'Alabama finishes 10–3 and No. 9, wins the Citrus Bowl, and carries Tier 7 prestige forward.',
            },
          },
        ],
      },
    ],
  },
  {
    label: 'Offseason',
    topics: [
      {
        id: 'offseason',
        label: 'Next-season rules and development',
        summary: 'Use the offseason calendar to prepare for the next season. Its year label refers to the season you just completed.',
        sections: [
          {
            title: 'Review next season’s rules',
            text: 'From Season Summary, select Setup in the offseason calendar. Check where your program will play, the conference-game settings, and the playoff format. The historical defaults can change from one season to the next. Select Continue to Progression to apply the displayed rules for the next season.',
            image: {
              file: 'next-season',
              alt: 'Alabama staying in the SEC in Next Season Setup while the default playoff grows from 12 to 24 teams',
              caption: 'The historical settings keep Alabama in the SEC and switch the 2027 season to a 24-team playoff.',
            },
          },
          {
            title: 'Find the holes in your roster',
            text: 'In Roster Progression, filter by position and compare the returning players with the graduating class. Use each player’s projected class and rating to identify positions where you will lose a starter or lack depth. These changes apply as you enter Recruiting, so this is a good time to decide which positions to target.',
            image: {
              file: 'progression',
              alt: 'Roster Progression with Alabama’s returning players and graduates, including projected class and rating changes',
              caption: 'Alabama can compare its projected returners and seven graduates before building a recruiting board.',
            },
          },
        ],
      },
      {
        id: 'recruiting',
        label: 'Recruiting and Signing Day',
        summary: 'Build a board, spend six rounds of points, and see who joins your roster.',
        sections: [
          {
            title: 'Build a board around your needs',
            text: 'Start with the position counts above My Board. A count like LB 8/9 means eight linebackers for nine roster spots at that position. Select Add Recruits, filter by position and stars, and use Add to put prospects on your board. You can track up to 25 at once. Start with a few players at positions you expect to need.',
          },
          {
            title: 'Set points and advance the round',
            text: 'Enter Points beside each priority target or use Max to spend up to the available limit. The weekly cap is 30 per recruit. Your entries set manual minimums for the round and the AI can use the available balance within roster and spending limits. Select Advance Week to resolve the round, then review the updated board and set new points.',
            image: {
              file: 'recruiting-board',
              alt: 'Alabama’s recruiting board with three prospects, 50 assigned points, and 70 points available for the AI',
              caption: 'Alabama puts 30 points on one prospect and 20 on another, leaving 70 points available for the AI.',
            },
          },
          {
            title: 'Decide whether to stay in the race',
            text: 'Open a prospect to compare Fit, preferences, and the Interest standings. Fit measures how well your program matches their priorities. Interest and points show where the pursuit stands. A meaningful pursuit requires 20 lifetime points. An early commitment requires an eligible leader with at least 55 interest and a 10-point lead. If another school is far ahead, consider putting your next round’s points toward a different target.',
            image: {
              file: 'prospect',
              alt: 'Atticus Bauer’s prospect details with his preferences and the interest standings for competing programs',
              caption: 'Open a prospect to compare his priorities with the interest and points each program has accumulated.',
            },
          },
          {
            title: 'Read the signed class',
            text: 'Play all six rounds or choose Results in the offseason calendar to delegate the rest. Recruiting Summary shows the signed class, class rank, stars, and national prospect rankings. The players have joined their rosters. Open Roster Cuts to see exact ratings and decide how the class changes your depth chart.',
            image: {
              file: 'recruiting-results',
              alt: 'Alabama’s Recruiting Summary with class rank, number of signees, average stars, and team rankings',
              caption: 'Alabama signs nine players. Team Rankings compares signed classes and Player Rankings shows the national prospect results.',
            },
          },
        ],
      },
      {
        id: 'roster',
        label: 'Roster cuts and year two',
        summary: 'Review your new players, make room where needed, and return to Set Starters.',
        sections: [
          {
            title: 'Use the position limits to guide your cuts',
            text: 'Walk-ons fill shortages as Roster Cuts opens. Check Required Cuts, then select a position under Position Limits to filter the roster. Compare ratings and remaining eligibility among the returning players you can cut. New signees and walk-ons are protected. Remaining recommendations are applied when you advance to finalize the 80-player roster.',
            image: {
              file: 'roster-cuts',
              alt: 'Alabama’s Roster Cuts screen with the active roster, required cuts, and position limits',
              caption: 'Alabama needs one cut at quarterback and one on the offensive line. Selecting OL shows that position’s players and cut options.',
            },
          },
          {
            title: 'Begin preseason',
            text: 'Select Begin Preseason for the upcoming year. You return to Set Starters with your finalized roster. Compare your incoming players with the returners, set your new lineup, and revisit Non-Conference Scheduling before you start the next season.',
          },
        ],
      },
      {
        id: 'prestige',
        label: 'Program prestige',
        summary: 'Use prestige to understand how your program’s track record affects its next recruiting class.',
        sections: [
          {
            title: 'Read prestige alongside team rating',
            text: 'Prestige is a reputation tier from 1 to 7. Team rating reflects the current starters. A program can field a stronger lineup before its reputation rises, or keep its reputation after a down year.',
          },
          {
            title: 'Check the end-of-season change',
            text: 'Open Prestige Movement in Season Summary to see the previous and next tier. The game compares programs using their last three national finishes. The newest result replaces the oldest, and program-specific bounds and league-wide tier placement also affect movement.',
          },
          {
            title: 'Use your recruiting budget where it matters',
            text: 'Prestige influences weekly recruiting points and how attractive your program is to recruits, especially top prospects. Check each recruit’s preferences and interest standings before investing. Playing time, proximity, and recent success can make a lower-prestige program competitive for the right player.',
          },
        ],
      },
    ],
  },
];

export const GUIDE_TOPICS = GUIDE_GROUPS.flatMap(group => group.topics);

export const getGuideTopic = (id: string | null) =>
  GUIDE_TOPICS.find(topic => topic.id === id) ?? GUIDE_TOPICS[0];

export const getGuideTopicSearch = (id: string) =>
  id === GUIDE_TOPICS[0].id ? '' : `?topic=${encodeURIComponent(id)}`;
