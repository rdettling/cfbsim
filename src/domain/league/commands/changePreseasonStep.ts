import { getStageDefinition, getStageRoute, isPreseasonStage } from '../../../constants/stages';
import { getDb } from '../../../db/db';
import { assertCurrentLeagueState } from '../../../db/leagueStateValidation';
import type { PreseasonStage } from '../../../types/domain';

export const changePreseasonStep = async (expectedStage: PreseasonStage, expectedYear: number) => {
  const db = await getDb();
  const tx = db.transaction('league', 'readwrite');
  const store = tx.objectStore('league');
  const record = await store.get('current');
  assertCurrentLeagueState(record?.value);
  const league = record.value;
  if (
    !isPreseasonStage(league.info.stage) || league.info.stage !== expectedStage ||
    league.info.currentYear !== expectedYear ||
    league.scheduleBuilt || league.simInitialized
  ) {
    throw new Error('The preseason changed. Return to the current stage and try again.');
  }

  const stage = expectedStage === 'set_starters' ? getStageDefinition(expectedStage).next : 'set_starters';
  league.info.stage = stage;
  await store.put({ key: 'current', value: league });
  await tx.done;
  return { stage, route: getStageRoute(stage) };
};
