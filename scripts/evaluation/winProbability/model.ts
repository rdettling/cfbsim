import { predict } from '../../../src/domain/sim/winProbability';

export interface Sample {
  features: number[];
  winnerA: number;
}

// Newton's method with L2 regularization. The ridge makes the Hessian
// positive definite even when a small sample has a constant feature.
export const fitLogistic = (samples: Sample[], featureCount: number) => {
  if (new Set(samples.map(sample => sample.winnerA)).size !== 2) {
    throw new Error('Each fitted model requires examples from both winning sides.');
  }
  const penalty = 0.001 * samples.length;
  const coefficients = Array<number>(featureCount).fill(0);

  const objective = (weights: number[]) => {
    let loss = weights.reduce((sum, weight) => sum + penalty * weight ** 2 / 2, 0);
    for (const { features, winnerA } of samples) {
      const margin = weights.reduce((sum, weight, index) => sum + weight * features[index], 0);
      const error = winnerA === 1 ? -margin : margin;
      loss += Math.max(0, error) + Math.log1p(Math.exp(-Math.abs(error)));
    }
    return loss;
  };

  for (let iteration = 0; iteration < 30; iteration++) {
    const gradient = coefficients.map(weight => penalty * weight);
    const hessian = coefficients.map((_, row) => Array.from(
      { length: featureCount }, (_, column) => row === column ? penalty : 0,
    ));
    for (const { features, winnerA } of samples) {
      const probability = predict(coefficients, features);
      const curvature = probability * (1 - probability);
      for (let row = 0; row < featureCount; row++) {
        gradient[row] += (probability - winnerA) * features[row];
        for (let column = 0; column < featureCount; column++) {
          hessian[row][column] += curvature * features[row] * features[column];
        }
      }
    }
    if (Math.max(...gradient.map(Math.abs)) / samples.length < 1e-7) return coefficients;

    // Eliminate the Hessian to solve for the Newton step.
    for (let pivot = 0; pivot < featureCount; pivot++) {
      for (let row = pivot + 1; row < featureCount; row++) {
        const factor = hessian[row][pivot] / hessian[pivot][pivot];
        for (let column = pivot; column < featureCount; column++) {
          hessian[row][column] -= factor * hessian[pivot][column];
        }
        gradient[row] -= factor * gradient[pivot];
      }
    }
    const step = Array<number>(featureCount).fill(0);
    for (let row = featureCount - 1; row >= 0; row--) {
      const residual = step.reduce((value, delta, column) => value - hessian[row][column] * delta, gradient[row]);
      step[row] = residual / hessian[row][row];
    }
    const previousLoss = objective(coefficients);
    let improved = false;
    for (let scale = 1; scale >= 1 / 1024; scale /= 2) {
      const candidate = coefficients.map((weight, index) => weight - scale * step[index]);
      if (objective(candidate) < previousLoss) {
        coefficients.splice(0, featureCount, ...candidate);
        improved = true;
        break;
      }
    }
    if (!improved) break;
  }
  throw new Error('Logistic regression failed to converge.');
};
