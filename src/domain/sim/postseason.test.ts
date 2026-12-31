import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadLeague } from '../../db/leagueRepo';
import { getDb } from '../../db/db';
import { assertSeasonMemoryReferences } from '../../db/seasonMemoryRepo';
import { buildCompletedSeasonArtifacts } from '../league/memory';
import { buildGameDetail } from '../league/gameDetails';
import { getAllGames } from '../../db/simRepo';
import { BOWL_WEEK, CONFERENCE_CHAMPIONSHIP_WEEK, getLastWeekByPlayoffTeams } from '../league/postseason';
import { buildBowlMatchups } from '../league/utils/bowlSelection';
import { buildTestLeague, buildTestTeam } from '../../test/fixtures';
import type { GameRecord } from '../../types/db';
import type { PlayoffTeamCount } from '../../types/domain';
import { REGULAR_SEASON_WEEKS } from '../schedule/constants';
import { handleSpecialWeeks } from './postseason';

const oddsContext = {
  oddsMap: {},
  maxDiff: 100,
};

const resetGames = async () => {
  const db = await getDb();
  await db.clear('games');
};

const regularSeasonGame = (
  id: number,
  teamAId: number,
  teamBId: number,
  winnerId: number | null,
): GameRecord => ({
  id,
  teamAId,
  teamBId,
  homeTeamId: teamAId,
  awayTeamId: teamBId,
  neutralSite: false,
  venue: null,
  winnerId,
  baseLabel: `Team ${teamAId} vs Team ${teamBId}`,
  name: null,
  gameType: 'regular_season',
  rivalryKey: null,
  spreadA: '-3',
  spreadB: '+3',
  moneylineA: '-150',
  moneylineB: '+130',
  winProbA: 0.6,
  winProbB: 0.4,
  weekPlayed: REGULAR_SEASON_WEEKS,
  year: 2025,
  rankATOG: teamAId,
  rankBTOG: teamBId,
  resultA: winnerId === null ? null : winnerId === teamAId ? 'W' : 'L',
  resultB: winnerId === null ? null : winnerId === teamBId ? 'W' : 'L',
  overtime: 0,
  quarter: winnerId === null ? 1 : 4,
  clockSecondsLeft: winnerId === null ? 900 : 0,
  scoreA: winnerId === null ? null : winnerId === teamAId ? 28 : 17,
  scoreB: winnerId === null ? null : winnerId === teamBId ? 28 : 17,
  watchability: winnerId === null ? 50 : 75,
});

const buildPostseasonLeague = (playoffTeams: PlayoffTeamCount) => {
  const teams = Array.from({ length: 42 }, (_, index) =>
    buildTestTeam({
      id: index + 1,
      name: `Team ${index + 1}`,
      abbreviation: `T${index + 1}`,
      conference: 'Independent',
      confName: 'Independent',
      ranking: index + 1,
      rating: 100 - index,
    })
  );

  return buildTestLeague('season', {
    info: {
      currentWeek: CONFERENCE_CHAMPIONSHIP_WEEK,
      lastRankingsWeek: CONFERENCE_CHAMPIONSHIP_WEEK - 1,
      currentYear: 2025,
      startYear: 2025,
      stage: 'season',
      team: teams[0].name,
      lastWeek: getLastWeekByPlayoffTeams(playoffTeams),
    },
    teams,
    conferences: [{
      id: 1,
      confName: 'Independent',
      confFullName: 'Independent',
      confGames: 0,
      info: '',
      championship: null,
      finalStandings: null,
      teams,
    }],
    seasonSettings: {
      conferencePolicy: 'historical',
      playoff: { teams: playoffTeams, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
    },
    playoff: { seeds: [] },
    resumeSnapshot: null,
    idCounters: {
      game: 1,
      player: 1,
    },
  });
};

describe('postseason scheduling', () => {
  beforeEach(resetGames);

  it('waits for every final regular-season game before setting conference championships', async () => {
    const league = buildPostseasonLeague(2);
    const conferenceTeams = league.teams.slice(0, 2);
    conferenceTeams.forEach(team => {
      team.conference = 'Test Conference';
      team.confName = 'Test Conference';
    });
    league.info.currentWeek = REGULAR_SEASON_WEEKS;
    league.info.lastRankingsWeek = REGULAR_SEASON_WEEKS - 1;
    league.conferences = [{
      id: 1,
      confName: 'Test Conference',
      confFullName: 'Test Conference',
      confGames: 8,
      info: '',
      championship: null,
      finalStandings: null,
      teams: conferenceTeams,
    }];
    league.seasonSettings.playoff = { teams: 2, selection: { type: 'at-large' }, seeding: { type: 'straight' } };
    league.idCounters.game = 3;

    const db = await getDb();
    await db.put('games', regularSeasonGame(1, 5, 6, 5));
    await db.put('games', regularSeasonGame(2, 7, 8, null));

    await handleSpecialWeeks(league, oddsContext);

    expect(league.conferences[0].championship).toBeNull();
    expect((await getAllGames()).filter(
      game => game.gameType === 'conference_championship',
    )).toHaveLength(0);

    await db.put('games', regularSeasonGame(2, 7, 8, 7));
    await handleSpecialWeeks(league, oddsContext);
    expect(league.conferences[0].championship).toBeNull();

    league.info.lastRankingsWeek = REGULAR_SEASON_WEEKS;
    await handleSpecialWeeks(league, oddsContext);

    expect(league.conferences[0].championship).toBe(3);
    expect(league.conferences[0].finalStandings?.entries).toHaveLength(2);
    expect((await getAllGames()).filter(
      game => game.gameType === 'conference_championship',
    )).toHaveLength(1);

    await handleSpecialWeeks(league, oddsContext);
    expect((await getAllGames()).filter(
      game => game.gameType === 'conference_championship',
    )).toHaveLength(1);
  });

  it('rejects a singleton conference before allocating championship state', async () => {
    const league = buildPostseasonLeague(2);
    const onlyTeam = league.teams[0];
    onlyTeam.conference = 'Test Conference';
    onlyTeam.confName = 'Test Conference';
    league.info.currentWeek = REGULAR_SEASON_WEEKS;
    league.info.lastRankingsWeek = REGULAR_SEASON_WEEKS;
    league.conferences = [{
      id: 1,
      confName: 'Test Conference',
      confFullName: 'Test Conference',
      confGames: 0,
      info: '',
      championship: null,
      finalStandings: null,
      teams: [onlyTeam],
    }];
    const nextGameId = league.idCounters.game;

    await expect(handleSpecialWeeks(league, oddsContext))
      .rejects.toThrow('requires at least two teams');
    expect(league.idCounters.game).toBe(nextGameId);
    expect(league.conferences[0]).toMatchObject({
      championship: null,
      finalStandings: null,
    });
    expect(await getAllGames()).toEqual([]);
  });

  it.each([2, 4, 12] as const)(
    'freezes the %i-team resume snapshot before later postseason mutations',
    async playoffTeams => {
      const league = buildPostseasonLeague(playoffTeams);

      await handleSpecialWeeks(league, oddsContext);

      expect(league.resumeSnapshot).not.toBeNull();
      expect(league.resumeSnapshot).toMatchObject({
        year: 2025,
        frozenAfterWeek: CONFERENCE_CHAMPIONSHIP_WEEK,
        playoff: { teams: playoffTeams },
      });
      expect(league.resumeSnapshot!.teams).toHaveLength(league.teams.length);
      expect(league.resumeSnapshot!.teams.filter(team => team.seed)).toHaveLength(playoffTeams);
      const frozen = structuredClone(league.resumeSnapshot);

      league.teams[0].ranking = league.teams.length;
      league.teams[0].poll_score = 0;
      league.teams[0].totalLosses += 1;
      league.info.currentWeek += 1;
      await handleSpecialWeeks(league, oddsContext);

      expect(league.resumeSnapshot).toEqual(frozen);
    },
  );

  it.each([
    { playoffTeams: 4 as const, championshipWeek: 17 },
    { playoffTeams: 12 as const, championshipWeek: 19 },
  ])(
    'schedules $playoffTeams-team format bowls once in the fixed bowl week',
    async ({ playoffTeams, championshipWeek }) => {
      const league = buildPostseasonLeague(playoffTeams);

      await handleSpecialWeeks(league, oddsContext);
      await handleSpecialWeeks(league, oddsContext);

      const scheduledBowls = (await getAllGames()).filter(game =>
        game.gameType === 'bowl'
      );
      expect(scheduledBowls.length).toBeGreaterThan(0);
      expect(new Set(scheduledBowls.map(game => game.weekPlayed))).toEqual(
        new Set([BOWL_WEEK])
      );

      league.info.currentWeek = championshipWeek;
      await handleSpecialWeeks(league, oddsContext);

      const gamesAfterChampionship = await getAllGames();
      expect(
        gamesAfterChampionship.filter(game => game.gameType === 'bowl')
      ).toHaveLength(scheduledBowls.length);
      expect(
        gamesAfterChampionship.filter(
          game =>
            game.weekPlayed === championshipWeek &&
            game.gameType === 'bowl'
        )
      ).toHaveLength(0);
    }
  );

  it.each([2, 4, 12] as const)(
    'schedules the shared bowl policy for the %i-team format',
    async playoffTeams => {
      const league = buildPostseasonLeague(playoffTeams);

      await handleSpecialWeeks(league, oddsContext);

      const expected = buildBowlMatchups({
        teams: league.teams,
        playoffTeamIds: new Set(league.playoff.seeds),
        year: league.info.currentYear,
        playoffTeams,
        requireEligibility: true,
      })
        .map(matchup => ({
          name: matchup.name,
          teamAId: matchup.teamA.id,
          teamBId: matchup.teamB.id,
        }))
        .sort((left, right) => left.name.localeCompare(right.name));
      const scheduled = (await getAllGames())
        .filter(game => game.gameType === 'bowl')
        .map(game => ({
          name: game.name,
          teamAId: game.teamAId,
          teamBId: game.teamBId,
        }))
        .sort((left, right) => (left.name ?? '').localeCompare(right.name ?? ''));

      expect(scheduled).toEqual(expected);
    },
  );

  it('hosts 12-team first-round games at the higher seeds', async () => {
    const league = buildPostseasonLeague(12);

    await handleSpecialWeeks(league, oddsContext);

    const games = (await getAllGames())
      .filter(game => game.gameType === 'playoff_first_round')
      .map(game => ({
        teamAId: game.teamAId,
        teamBId: game.teamBId,
        homeTeamId: game.homeTeamId,
        awayTeamId: game.awayTeamId,
        neutralSite: game.neutralSite,
      }));

    expect(games).toEqual([
      { teamAId: 8, teamBId: 9, homeTeamId: 8, awayTeamId: 9, neutralSite: false },
      { teamAId: 5, teamBId: 12, homeTeamId: 5, awayTeamId: 12, neutralSite: false },
      { teamAId: 7, teamBId: 10, homeTeamId: 7, awayTeamId: 10, neutralSite: false },
      { teamAId: 6, teamBId: 11, homeTeamId: 6, awayTeamId: 11, neutralSite: false },
    ]);
  });

  it.each([
    { selection: { type: 'at-large' }, seeding: { type: 'straight' }, seedOne: 1 },
    { selection: { type: 'conference-champions', autobids: 1 }, seeding: { type: 'champions-first', count: 1 }, seedOne: 30 },
  ] as const)('runs a custom 24-team field with $selection.type', async ({ selection, seeding, seedOne }) => {
    const league = buildPostseasonLeague(24);
    league.info.currentWeek = REGULAR_SEASON_WEEKS;
    league.seasonSettings.playoff = { teams: 24, selection, seeding };
    const teams = league.teams.slice(28, 30);
    for (const team of teams) {
      team.conference = 'Custom League';
      team.confName = 'Custom League';
    }
    league.conferences[0].teams = league.teams.filter(team => team.conference === 'Independent');
    league.conferences.push({
      id: 2, confName: 'Custom League', confFullName: 'Custom League',
      confGames: 1, info: '', championship: null, finalStandings: null, teams,
    });
    const db = await getDb();
    await db.put('games', regularSeasonGame(league.idCounters.game++, 29, 30, 30));

    await handleSpecialWeeks(league, oddsContext);

    const persisted = await loadLeague();
    expect(persisted?.resumeSnapshot?.playoff).toEqual(league.seasonSettings.playoff);
    expect(persisted?.playoff.seeds).toHaveLength(24);
    expect(persisted?.playoff.seeds[0]).toBe(seedOne);
    expect(persisted?.conferences[1]).toMatchObject({
      championship: null,
      finalStandings: { entries: [{ teamId: 30 }, { teamId: 29 }] },
    });
    expect((await getAllGames()).filter(game => game.gameType === 'playoff_first_round')).toHaveLength(8);
  });

  it('selects and advances the official 24-team field through all five rounds', async () => {
    let league = buildPostseasonLeague(24);
    league.info.currentYear = 2027;
    league.info.currentWeek = REGULAR_SEASON_WEEKS;
    league.seasonSettings.playoff = { teams: 24, selection: { type: 'official-cfp' }, seeding: { type: 'straight' } };
    const assignments = [
      ['ACC', 29, 30], ['Big Ten', 31, 32], ['Big 12', 33, 34], ['SEC', 35, 36],
      ['American', 23, 24],
    ] as const;
    const db = await getDb();
    for (const [name, leader, runnerUp] of assignments) {
      const teams = [league.teams[leader - 1], league.teams[runnerUp - 1]];
      teams.forEach(team => {
        team.conference = name;
        team.confName = name;
      });
      await db.put('games', {
        ...regularSeasonGame(league.idCounters.game++, leader, runnerUp, runnerUp),
        year: 2027,
      });
      league.conferences.push({
        id: league.conferences.length + 1, confName: name, confFullName: name,
        confGames: 8, info: '', championship: null, finalStandings: null, teams,
      });
    }
    league.conferences[0].teams = league.teams.filter(team => team.conference === 'Independent');
    const army = league.teams[39];
    const navy = league.teams[40];
    army.name = 'Army';
    navy.name = 'Navy';
    const rivalry = {
      ...regularSeasonGame(league.idCounters.game++, army.id, navy.id, null),
      year: 2027, name: 'Army-Navy', rivalryKey: 'Army::Navy',
      neutralSite: true, homeTeamId: null, awayTeamId: null,
    };
    await db.put('games', rivalry);
    await handleSpecialWeeks(league, oddsContext);
    expect(league.playoff.seeds).toEqual([]);

    await db.put('games', {
      ...rivalry, winnerId: army.id, scoreA: 21, scoreB: 17,
      resultA: 'W', resultB: 'L', quarter: 4, clockSecondsLeft: 0,
    });
    await handleSpecialWeeks(league, oddsContext);
    await handleSpecialWeeks(league, oddsContext);

    expect(league.playoff.seeds).toEqual([
      ...Array.from({ length: 19 }, (_, index) => index + 1), 23, 30, 32, 34, 36,
    ]);
    expect(league.resumeSnapshot?.teams.filter(team => team.hasBye)).toHaveLength(8);
    expect(league.teams.find(team => team.id === 30)?.ranking).toBe(30);
    expect(league.resumeSnapshot?.teams.find(team => team.teamId === 23))
      .toMatchObject({ isAutobid: true, isChampion: false });
    expect(league.conferences.every(conference => conference.championship === null)).toBe(true);

    const games = await getAllGames();
    expect(games.filter(game => game.rivalryKey === 'Army::Navy')).toEqual([
      expect.objectContaining({ weekPlayed: 14, gameType: 'regular_season', winnerId: army.id }),
    ]);
    expect(league.info.lastWeek).toBe(19);
    expect(games.filter(game => game.gameType === 'bowl').every(game => game.weekPlayed === BOWL_WEEK)).toBe(true);
    for (const round of [
      { week: 15, gameType: 'playoff_first_round', count: 8 },
      { week: 16, gameType: 'playoff_second_round', count: 8 },
      { week: 17, gameType: 'playoff_quarterfinal', count: 4 },
      { week: 18, gameType: 'playoff_semifinal', count: 2 },
    ]) {
      league = (await loadLeague())!;
      league.info.currentWeek = round.week;
      const roundGames = (await getAllGames()).filter(game => game.gameType === round.gameType);
      expect(roundGames).toHaveLength(round.count);
      expect(roundGames.every(game => game.weekPlayed === round.week)).toBe(true);
      if (round.gameType === 'playoff_second_round') {
        expect(roundGames.find(game => game.teamAId === 1)).toMatchObject({
          homeTeamId: 1, teamBId: 17, neutralSite: false,
        });
      }
      const weekGames = (await getAllGames()).filter(game =>
        game.weekPlayed <= round.week && game.winnerId === null,
      );
      for (const game of weekGames) {
        await db.put('games', {
          ...game, winnerId: game.teamBId, scoreA: 10, scoreB: 20,
          resultA: 'L', resultB: 'W', quarter: 4, clockSecondsLeft: 0,
        });
      }
      await handleSpecialWeeks(league, oddsContext);
    }
    const championship = (await getAllGames()).find(game => game.gameType === 'national_championship');
    expect(championship).toMatchObject({ weekPlayed: 19, venue: 'Caesars Superdome' });
    const completedGames = (await getAllGames()).map(game => game.winnerId === null ? {
      ...game, winnerId: game.teamBId, scoreA: 10, scoreB: 20,
      resultA: 'L' as const, resultB: 'W' as const, quarter: 4, clockSecondsLeft: 0,
    } : game);
    const details = completedGames.map(game => buildGameDetail(game.id, game.year, [], [], []));
    const { memory } = buildCompletedSeasonArtifacts(league, completedGames, details, []);
    expect(Object.values(memory.postseason.playoff.games)).toHaveLength(23);
    expect(memory.postseason.conferenceChampions).toContainEqual({
      conferenceName: 'American', teamId: 24, championshipGameId: null,
    });
    expect(() => assertSeasonMemoryReferences([memory], league, completedGames, [], [], []))
      .not.toThrow();
  });

  it('applies 12-team committee order without replacing weekly poll scores', async () => {
    const league = buildPostseasonLeague(12);
    league.seasonSettings.playoff = { teams: 12, selection: { type: 'conference-champions', autobids: 1 }, seeding: { type: 'champions-first', count: 1 } };

    const champion = league.teams[19];
    const challenger = league.teams[20];
    champion.conference = 'Test Conference';
    champion.confName = 'Test Conference';
    champion.confWins = 8;
    champion.confLosses = 0;
    challenger.conference = 'Test Conference';
    challenger.confName = 'Test Conference';
    challenger.confWins = 7;
    challenger.confLosses = 1;
    league.conferences = [{
      id: 1,
      confName: 'Test Conference',
      confFullName: 'Test Conference',
      confGames: 8,
      info: '',
      championship: 1,
      finalStandings: {
        year: 2025,
        entries: [
          { teamId: champion.id, pollRank: champion.ranking, resolvedBy: null },
          { teamId: challenger.id, pollRank: challenger.ranking, resolvedBy: null },
        ],
      },
      teams: [champion, challenger],
    }];
    league.idCounters.game = 2;

    league.teams.forEach((team, index) => {
      team.poll_score = 100 - index * 0.5;
    });
    const pollScores = new Map(league.teams.map(team => [team.id, team.poll_score]));
    const db = await getDb();
    await db.put('games', {
      ...regularSeasonGame(1, champion.id, challenger.id, champion.id),
      homeTeamId: null,
      awayTeamId: null,
      neutralSite: true,
      name: 'Test Conference championship',
      gameType: 'conference_championship',
      weekPlayed: CONFERENCE_CHAMPIONSHIP_WEEK,
    });

    await handleSpecialWeeks(league, oddsContext);

    expect(league.playoff.seeds).toEqual([
      champion.id,
      ...league.teams.slice(0, 11).map(team => team.id),
    ]);
    expect(champion).toMatchObject({ ranking: 1, last_rank: 20 });
    expect(league.teams[0]).toMatchObject({ ranking: 2, last_rank: 1 });
    expect(league.teams[10]).toMatchObject({ ranking: 12, last_rank: 11 });
    expect(league.teams[11]).toMatchObject({ ranking: 13, last_rank: 12 });
    expect(league.teams.every(team =>
      team.poll_score === pollScores.get(team.id)
    )).toBe(true);
  });
});
