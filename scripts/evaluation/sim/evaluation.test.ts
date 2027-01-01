import { describe, expect, it } from 'vitest';
import {
  evaluateSimulation,
  measureEqualTeamSimulation,
  SIM_EVALUATION_BASELINE_CHECKSUM,
} from './evaluation';
import {
  buildCalibrationSummary,
  createEqualTeamTotals,
  summarizeDistribution,
  summarizeEqualTeamDistributions,
  summarizeEqualTeams,
} from './evaluationMetrics';

describe('simulation evaluation', () => {
  it('is reproducible and restores Math.random', () => {
    const original = Math.random;
    const first = evaluateSimulation({ seed: 1234, gamesPerDiff: 10 });
    const second = evaluateSimulation({ seed: 1234, gamesPerDiff: 10 });
    const different = evaluateSimulation({ seed: 1235, gamesPerDiff: 10 });
    expect(Math.random).toBe(original);
    expect(second).toEqual(first);
    expect(different.checksum).not.toBe(first.checksum);
    expect(first.violations).toEqual(second.violations);
    expect(first.ratingResults).toHaveLength(4);
    expect(first.ratingResults.every(result => (
      Number.isFinite(result.marginStandardDeviation)
      && Number.isFinite(result.medianMargin)
      && Number.isFinite(result.p90Margin)
    ))).toBe(true);
  });

  it('summarizes empty and populated game distributions', () => {
    expect(summarizeDistribution([])).toEqual({
      mean: 0,
      standardDeviation: 0,
      p10: 0,
      p25: 0,
      p50: 0,
      p75: 0,
      p90: 0,
      p95: 0,
    });
    expect(summarizeDistribution([0, 10, 20, 30])).toMatchObject({
      mean: 15,
      p25: 7.5,
      p50: 15,
      p75: 22.5,
    });
  });

  it('reports production and score misses as sorted diagnostics', () => {
    const totals = createEqualTeamTotals();
    const metrics = summarizeEqualTeams(totals);
    const distributions = summarizeEqualTeamDistributions(totals);
    distributions.combinedPoints.mean = 100;

    const { calibration, gaps } = buildCalibrationSummary(metrics, distributions);

    expect(calibration.production.yardsPerPlay.status).toBe('low');
    expect(calibration.scoreDistribution.combinedPointsMean.status).toBe('high');
    expect(gaps).toEqual(expect.arrayContaining([
      'production.yardsPerPlay:low',
      'scoreDistribution.combinedPointsMean:high',
    ]));
    expect(gaps).toEqual([...gaps].sort());
  });

  it('names missing production metrics and non-finite score metrics', () => {
    const totals = createEqualTeamTotals();
    const metrics = summarizeEqualTeams(totals);
    const distributions = summarizeEqualTeamDistributions(totals);
    const missing = { ...metrics };
    Reflect.deleteProperty(missing, 'yardsPerPlay');

    expect(() => buildCalibrationSummary(missing, distributions))
      .toThrow('Simulation metric production.yardsPerPlay must be finite. Received undefined.');

    distributions.combinedPoints.mean = Number.NaN;
    expect(() => buildCalibrationSummary(metrics, distributions))
      .toThrow('Simulation metric scoreDistribution.combinedPointsMean must be finite. Received NaN.');
  });

  it('reuses the authoritative loop for equal-team candidate measurement', () => {
    const full = evaluateSimulation({ seed: 19, gamesPerDiff: 10 });
    const equal = measureEqualTeamSimulation({ seed: 19, gamesPerDiff: 10 });

    expect(equal.configuration.ratingDifferences).toEqual([0]);
    expect(equal.ratingResults).toEqual([full.ratingResults[0]]);
    expect(equal.equalTeamMetrics).toEqual(full.equalTeamMetrics);
    expect(equal.calibration).toEqual(full.calibration);
    expect(equal.baselineApplied).toBe(false);
    expect(equal.violations).toEqual([]);
  });

  it('measures custom signed rating gaps without applying the default baseline', () => {
    const options = {
      seed: 23,
      gamesPerDiff: 20,
      ratingDifferences: [-35, 0, 35],
    };
    const first = evaluateSimulation(options);
    const replay = evaluateSimulation(options);

    expect(replay).toEqual(first);
    expect(first.baselineApplied).toBe(false);
    expect(first.violations).toEqual([]);
    expect(first.ratingResults.map(result => [
      result.ratingDifference,
      result.teamARating,
      result.teamBRating,
    ])).toEqual([
      [-35, 40, 75],
      [0, 75, 75],
      [35, 99, 64],
    ]);
    expect(first.ratingResults.every(result => (
      Number.isFinite(result.teamAProduction.yardsPerPlay)
      && Number.isFinite(result.teamBProduction.pointsPerDrive)
      && result.teamAProduction.completionRate >= 0
      && result.teamAProduction.completionRate <= 1
    ))).toBe(true);
  });

  it('characterizes the accepted modern-FBS baseline', () => {
    const result = evaluateSimulation({ seed: 20260809, gamesPerDiff: 1000 });

    expect(result.checksum).toBe(SIM_EVALUATION_BASELINE_CHECKSUM);
    expect(result.violations).toEqual([]);
    expect(result.equalTeamMetrics.scrimmagePlaysPerGame).toBeGreaterThan(0);
    expect(result.equalTeamMetrics.completionRate).toBeGreaterThan(0);
    expect(result.equalTeamMetrics.redZoneTripsPerGame).toBeGreaterThan(0);
    const rushing = result.equalTeamMetrics.openFieldRushing;
    const longRushRate = rushing.gainsAtLeast40 / rushing.attempts;
    expect(longRushRate).toBeGreaterThan(0.008);
    expect(longRushRate).toBeLessThan(0.016);
    const goalToGoFromThree = result.equalTeamMetrics.goalToGo.find(row => row.yardsToGoal === 3)!;
    expect(goalToGoFromThree.run.attempts).toBeGreaterThan(100);
    expect(goalToGoFromThree.pass.attempts).toBeGreaterThan(100);
    expect(goalToGoFromThree.run.touchdowns / goalToGoFromThree.run.attempts).toBeLessThan(0.5);
    const shortYardage = result.equalTeamMetrics.openFieldShortYardage;
    const thirdAndOne = shortYardage.find(row => row.down === 3 && row.yardsLeft === 1)!;
    const thirdAndThree = shortYardage.find(row => row.down === 3 && row.yardsLeft === 3)!;
    expect(thirdAndOne.run.attempts / (thirdAndOne.run.attempts + thirdAndOne.pass.attempts)).toBeGreaterThan(0.8);
    expect(thirdAndThree.run.attempts / (thirdAndThree.run.attempts + thirdAndThree.pass.attempts)).toBeLessThan(0.6);
    expect(thirdAndOne.run.conversions / thirdAndOne.run.attempts).toBeGreaterThan(0.72);
    expect(thirdAndOne.run.conversions / thirdAndOne.run.attempts).toBeLessThan(0.84);
    expect(thirdAndThree.run.conversions / thirdAndThree.run.attempts).toBeGreaterThan(0.49);
    expect(thirdAndThree.run.conversions / thirdAndThree.run.attempts).toBeLessThan(0.65);
    expect(result.equalTeamMetrics.threeAndOutsPerGame).toBeGreaterThan(0);
    expect(result.equalTeamMetrics.threeAndOutRate).toBeGreaterThan(0);
    expect(Object.values(result.equalTeamMetrics.driveEndings).reduce(
      (sum, ending) => sum + ending.share,
      0,
    )).toBeCloseTo(1);
    expect(result.equalTeamMetrics.fieldPosition).toEqual({
      minimum: 1,
      maximum: 99,
      invalidCount: 0,
    });
    expect(result.equalTeamMetrics.overtimeGameRate).toBeGreaterThan(0);
    expect(result.clockMetrics.twoMinuteTimeoutsPerGame).toBe(2);
    expect(result.clockMetrics.periodEventsPerGame).toEqual({
      endOfQuarter: 2,
      halftime: 1,
      endOfRegulation: 1,
    });
    expect(result.clockMetrics.regulationTimeOfPossessionSecondsPerGame).toBe(3600);
    expect(result.clockMetrics.runningAfterShare + result.clockMetrics.stoppedAfterShare).toBe(1);
    expect(result.conceptMetrics.quick_pass.completionRate).toBeGreaterThan(
      result.conceptMetrics.intermediate_pass.completionRate,
    );
    expect(result.conceptMetrics.intermediate_pass.completionRate).toBeGreaterThan(
      result.conceptMetrics.deep_pass.completionRate,
    );
    expect(result.conceptMetrics.deep_pass.explosiveRate).toBeGreaterThan(
      result.conceptMetrics.quick_pass.explosiveRate,
    );
    expect(result.conceptMetrics.outside_run.negativePlayRate).toBeGreaterThan(
      result.conceptMetrics.inside_run.negativePlayRate,
    );
    expect(result.defensiveMatchupMetrics.loaded_box.inside_run.yardsPerPlay).toBeLessThan(
      result.defensiveMatchupMetrics.base.inside_run.yardsPerPlay,
    );
    expect(result.defensiveMatchupMetrics.coverage.deep_pass.explosiveRate).toBeLessThan(
      result.defensiveMatchupMetrics.loaded_box.deep_pass.explosiveRate,
    );
    expect(result.defensiveMetrics.pressure.sackRate).toBeGreaterThan(
      result.defensiveMetrics.base.sackRate,
    );
    expect(result.tryMetrics.extraPoints.makeRate).toBeGreaterThanOrEqual(0.93);
    expect(result.tryMetrics.extraPoints.makeRate).toBeLessThanOrEqual(0.99);
    expect(result.tryMetrics.twoPoints.conversionRate).toBeGreaterThanOrEqual(0.35);
    expect(result.tryMetrics.twoPoints.conversionRate).toBeLessThanOrEqual(0.55);
    expect(result.tryMetrics.touchdownDrives.sixPoints).toBeGreaterThan(0);
    expect(result.tryMetrics.touchdownDrives.sevenPoints).toBeGreaterThan(0);
    expect(result.tryMetrics.touchdownDrives.eightPoints).toBeGreaterThan(0);
    expect(result.tryMetrics.automaticDecisionReasons.mandatorySecondOvertimeTwoPoint)
      .toBeGreaterThan(0);
    expect(result.tryMetrics.automaticDecisionReasons.shootoutTwoPoint).toBeGreaterThan(0);
  }, 15_000);
});
