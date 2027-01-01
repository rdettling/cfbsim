import {
  getHistoryData,
  getPrestigeConfig,
} from '../../../db/baseData';
import { commitRealignment, commitSummaryAdvancement } from '../../../db/offseasonRepo';
import {
  OffseasonStageMismatchError,
  type OffseasonAdvanceStage,
  type LeagueState,
  type OffseasonAdvanceResult,
} from '../../../types/league';
import { applyRealignmentAndPlayoff } from '../offseason';
import { resolveHistoricalData } from '../historicalData';
import { loadLeagueOrThrow } from '../leagueStore';
import { updateHistoryForSeason } from '../history';
import { applyPrestigeChanges, calculatePrestigeChanges } from '../prestige';
import { getStageDefinition } from '../../../constants/stages';
import { initializeRecruiting } from './recruiting';
import { initializeRosterFinalization } from './rosterFinalization';
import { getGamesByYear } from '../../../db/simRepo';
import { getSeasonMemory } from '../../../db/seasonMemoryRepo';
import { selectRetainedGameIds } from '../gameDetails';
import { SeasonMemoryDataIntegrityError } from '../../../types/memory';
import { prepareProgramEntryRosters } from '../../rosterBootstrap';
import { buildProgramEntryOrigins } from '../../playerOrigins';

export const isOffseasonAdvanceStage = (
  stage: LeagueState['info']['stage'],
): stage is OffseasonAdvanceStage =>
  stage === 'summary' ||
  stage === 'realignment' ||
  stage === 'progression' ||
  stage === 'recruiting_summary';

export const advanceOffseasonStage = async (
  expectedStage: OffseasonAdvanceStage,
): Promise<OffseasonAdvanceResult> => {
  const league = await loadLeagueOrThrow();
  if (league.info.stage !== expectedStage) {
    throw new OffseasonStageMismatchError(expectedStage, league.info.stage);
  }
  const destination = getStageDefinition(getStageDefinition(expectedStage).next);
  const expectedYear = league.info.currentYear;

  switch (expectedStage) {
    case 'summary': {
      const [
        historyData,
        prestigeConfig,
        games,
        memory,
      ] = await Promise.all([
        getHistoryData(),
        getPrestigeConfig(),
        getGamesByYear(expectedYear),
        getSeasonMemory(expectedYear),
      ]);
      if (!memory) {
        throw new SeasonMemoryDataIntegrityError(
          `Season ${expectedYear} is missing its finalized memory.`,
        );
      }
      const prestigeChanges = calculatePrestigeChanges(
        league,
        historyData,
        prestigeConfig,
      );
      const history = updateHistoryForSeason(league, historyData);
      const userTeam = league.teams.find(team => team.name === league.info.team);
      if (!userTeam) throw new Error('The user program is missing.');
      const retainedGameIds = selectRetainedGameIds(
        userTeam.id,
        games,
        memory,
      );
      applyPrestigeChanges(league, prestigeChanges);
      league.lineupOrder = {};
      league.info.stage = destination.id;
      await commitSummaryAdvancement({
        expectedYear,
        league,
        history,
        retainedGameIds,
      });
      return {
        previousStage: expectedStage,
        currentStage: destination.id,
        route: destination.path,
      };
    }
    case 'realignment': {
      const expectedNextSeason = structuredClone(league.nextSeason);
      const historicalData = await resolveHistoricalData(
        expectedYear + 1,
        league.info.startYear,
      );
      const addedTeams = await applyRealignmentAndPlayoff(
        league,
        historicalData,
      );
      const players = addedTeams.length
        ? await prepareProgramEntryRosters(league, addedTeams)
        : [];
      const playerOrigins = buildProgramEntryOrigins(players, league.info.currentYear);
      league.info.stage = destination.id;
      await commitRealignment({
        expectedYear,
        expectedNextSeason,
        league,
        players,
        playerOrigins,
      });
      return {
        previousStage: expectedStage,
        currentStage: destination.id,
        route: destination.path,
      };
    }
    case 'progression': {
      const result = await initializeRecruiting({
        expectedStage,
        expectedYear,
      });
      return {
        previousStage: expectedStage,
        currentStage: result.stage,
        route: result.route,
      };
    }
    case 'recruiting_summary': {
      return initializeRosterFinalization({
        expectedStage,
        expectedYear,
      });
    }
  }
};
