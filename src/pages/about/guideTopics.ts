interface GuideTopic {
  id: string;
  label: string;
  summary: string;
  sections: readonly {
    title: string;
    text: string;
  }[];
}

interface GuideGroup {
  label: string;
  topics: readonly GuideTopic[];
}

export const GUIDE_GROUPS: readonly GuideGroup[] = [
  {
    label: 'Getting started',
    topics: [
      {
        id: 'first-season',
        label: 'First season',
        summary: 'Take over a program, play your first Saturday, and get to your first recruiting class.',
        sections: [
          {
            title: 'Create a dynasty',
            text: 'From Home, choose Create a dynasty. Pick a starting season and a team. Keep the era’s conference and postseason settings for a quick start, or change them under League Rules.',
          },
          {
            title: 'Start the season',
            text: 'The new dynasty opens in Set Starters. You can adjust your lineup and visit Non-Conference Scheduling to pick opponents. Choose Start Season from either step to keep your choices and let the CPU handle the rest.',
          },
          {
            title: 'Play your first Saturday',
            text: 'Start on Dashboard to see your matchup. Use Advance to play the league’s games and move the calendar forward. If you want to follow one matchup first, open Live Sim and choose a game from the week’s slate.',
          },
          {
            title: 'Follow the race',
            text: 'Check Standings for the conference race and Rankings for the national poll. Postseason shows the playoff and bowl fields as they fill in. At the end of the year, Season Summary records the champions, awards, and your program’s prestige change.',
          },
          {
            title: 'Prepare for year two',
            text: 'Review the next season’s setup and returning players, recruit a class, and finalize the roster before scheduling again. You can step through each stage or use the offseason calendar to delegate the intervening decisions.',
          },
        ],
      },
      {
        id: 'setup',
        label: 'Setup and scheduling',
        summary: 'Choose the era, set the league rules, and decide which non-conference games to book yourself.',
        sections: [
          {
            title: 'Starting season and program',
            text: 'The season you select determines the available teams, the era’s conference memberships, and the default postseason. In the Program step, search for a team by name or mascot and use its conference and prestige to compare starting points.',
          },
          {
            title: 'League rules',
            text: 'Era-accurate alignment uses that season’s conferences and scheduling defaults. Custom alignment lets you move programs and adjust conference scheduling. The Postseason tab sets the number of playoff teams and exposes the applicable automatic-bid and seeding settings.',
          },
          {
            title: 'Open dates and rivalries',
            text: 'In Non-Conference Scheduling, choose an open week to see available opponents. A team may be unavailable if it already has a game that week, belongs to your conference, or has filled its non-conference slots. Review pending rivalries in the Rivalries tab. Accepted rivalries are placed when the season starts.',
          },
          {
            title: 'Start Season',
            text: 'You can begin with zero manual selections. The scheduler fills the open games around fixed dates and conference requirements. Teams normally play 12 regular-season games over 14 weeks, so a week without a matchup is part of the schedule.',
          },
        ],
      },
    ],
  },
  {
    label: 'Game systems',
    topics: [
      {
        id: 'gameday',
        label: 'Game day and Live Sim',
        summary: 'Simulate the full slate, watch a single game, or step in to make calls for your team.',
        sections: [
          {
            title: 'Advance the calendar',
            text: 'Choose Advance to move one week or jump ahead. The game plays the remaining matchups along the way and updates standings, rankings, and news. A game you already finished in Live Sim keeps its recorded result.',
          },
          {
            title: 'Watch or coach',
            text: 'Open Live Sim from the dynasty controls and select a matchup. Sim Play advances one play, Sim Drive runs the current drive, and Sim to End finishes the game. When your team is involved you can choose offensive concepts or defensive intent as the situation allows.',
          },
          {
            title: 'Read the situation',
            text: 'Check down, distance, field position, and the clock before calling a play. Coverage can protect against deeper throws while a loaded box prioritizes the run. A pressure call changes the matchup and can open up space if the offense gets the ball out.',
          },
          {
            title: 'Review a result',
            text: 'Open a completed game and use Drives to see how a lead changed, Team Stats to compare efficiency and turnovers, or Box Score to find the players who made the difference. A team can win with fewer yards by finishing more drives or taking advantage of turnovers.',
          },
        ],
      },
      {
        id: 'rankings',
        label: 'Rankings and postseason',
        summary: 'Understand why teams move in the poll and how the league fills its postseason field.',
        sections: [
          {
            title: 'Read the poll',
            text: 'The preseason poll starts from team ratings. As games are played, results take over. The résumé rewards winning and compares your wins with what an average team would expect against the same schedule. Performance Index measures play efficiency adjusted for opponent strength. By eight games, the preseason rating no longer contributes to the poll score.',
          },
          {
            title: 'Follow the conference race',
            text: 'Standings tracks the conference race separately from the national poll. At the end of the regular season the top two teams in each conference play for its title. Independents have no conference championship game.',
          },
          {
            title: 'See who gets in',
            text: 'The configured 2-, 4-, 12-, or 24-team format determines the playoff path. A custom 12-team field supports editable automatic bids and seeding. The 24-team CFP uses fixed bids and crowns conference champions from the standings. Use Postseason to see the bracket and bowl pairings as each round is set.',
          },
          {
            title: 'Review the completed season',
            text: 'Season Summary brings together the title game, awards, your signature results, and prestige movement. It is a good place to see which parts of the season are worth following up on before starting the offseason.',
          },
        ],
      },
      {
        id: 'recruiting',
        label: 'Recruiting',
        summary: 'Build a board, spend points where they matter, and turn a position need into a signed player.',
        sections: [
          {
            title: 'Start with your roster needs',
            text: 'Use the position counts above My Board to see where the roster is thin. Select Add Recruits to open the market. Filter by position and stars, then open a prospect to compare program fit, preferences, and interest standings. Your board can hold up to 25 prospects.',
          },
          {
            title: 'Spend your weekly budget',
            text: 'Recruiting lasts six rounds. Assign points to the prospects you want to prioritize and use Advance Week to resolve the round. Your assigned points are minimum commitments. The CPU can use the remaining budget to pursue players for your program, subject to weekly and roster limits.',
          },
          {
            title: 'Read a recruiting race',
            text: 'Fit and interest answer different questions. Fit reflects how well your program matches the recruit’s priorities, such as playing time and recent success. Interest shows where the pursuit currently stands. A recruit needs at least 55 interest and a 10-point lead to commit before Signing Day. A close race can stay open even when both teams show strong interest.',
          },
          {
            title: 'Handle Signing Day',
            text: 'Use Results to delegate the remaining rounds and see the signed class. Stars and national rank are scouting information. Exact freshman ratings are revealed at Roster Cuts, so look at the players you actually signed before judging how much the class improved your lineup.',
          },
        ],
      },
      {
        id: 'roster',
        label: 'Roster and development',
        summary: 'Review graduates, understand player growth, and finish with a legal roster.',
        sections: [
          {
            title: 'Review departures and progression',
            text: 'After the season, Roster Progression shows who is leaving and how returning players are expected to develop. Compare the new ratings and class years by position before building a recruiting board.',
          },
          {
            title: 'Judge needs by position',
            text: 'Recruiting rank grades the signed class. Team strength comes from the selected starters, so replacing a graduating quarterback or rebuilding a thin line can matter more to next season than adding depth at a position you already cover.',
          },
          {
            title: 'Finalize the 80-player roster',
            text: 'Walk-ons fill shortages after Signing Day. If you are over 80 players, choose cuts while preserving the required depth at each position. New freshmen are protected. You can make the choices yourself or let the game use its recommendations when you advance.',
          },
        ],
      },
      {
        id: 'prestige',
        label: 'Program prestige',
        summary: 'See how your recent finishes change reputation and what that means for recruiting.',
        sections: [
          {
            title: 'Prestige and team rating',
            text: 'Prestige is your program’s reputation on a 1–7 scale. Team rating reflects the strength of the current starters. A team can improve its lineup before its reputation rises, or keep its reputation through a down year.',
          },
          {
            title: 'Why a tier changes',
            text: 'At the end of a season, the game compares programs using their last three national finishes. The newest finish enters the window and the oldest drops out. League-relative tiers and program bounds determine the next tier, so your movement also depends on how other programs did.',
          },
          {
            title: 'What higher prestige buys',
            text: 'Prestige can improve recruiting fit, particularly for highly rated prospects, and affects the weekly point budget. Playing time, proximity, and where you choose to spend points still matter. Use the Prestige Movement table in Season Summary to see the before-and-after figures for your program.',
          },
        ],
      },
    ],
  },
  {
    label: 'About',
    topics: [
      {
        id: 'about',
        label: 'About CFB Sim',
        summary: 'CFB Sim is a browser-based college football dynasty game. Start in a historical season and see how your version of the sport develops.',
        sections: [
          {
            title: 'What carries forward',
            text: 'Season summaries, team history, and player career totals stay with the dynasty as you advance. The season you choose supplies the initial football landscape. The games, recruiting classes, and future results come from your simulation.',
          },
          {
            title: 'How your save works',
            text: 'Your browser stores one dynasty on this device. Open Home and select Continue dynasty to pick up where you left off. Clearing site data or confirming a new dynasty removes the existing save.',
          },
          {
            title: 'Send feedback',
            text: 'Open Info and choose Feedback to send a bug report or suggestion. For a bug, include the season or stage, the screen you were on, and the steps that led to it.',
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
