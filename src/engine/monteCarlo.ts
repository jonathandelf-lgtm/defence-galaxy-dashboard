// ============================================================
// MONTE CARLO FORECAST — Forecast B
// Fits a log-normal distribution to the P50/P80/P90 snapshot
// values and projects forward with uncertainty growing linearly.
// ============================================================

import type { MonteCarloData } from '../data/types'
import type { TrajectoryResult } from './archetypes'

/**
 * Solve for log-normal parameters μ and σ from two quantiles.
 * For a log-normal X: ln(X) ~ N(μ, σ²)
 *   P50 → 50th percentile → z=0:    μ = ln(p50)
 *   P80 → 80th percentile → z≈0.842: σ = (ln(p80) - μ) / 0.842
 */
function fitLogNormal(p50: number, p80: number): { mu: number; sigma: number } {
  const safeP50 = Math.max(p50, 0.01)
  const safeP80 = Math.max(p80, 0.01)
  const mu = Math.log(safeP50)
  const sigma = Math.max(0.001, (Math.log(safeP80) - mu) / 0.842)
  return { mu, sigma }
}

/**
 * Log-normal quantile function: quantile at probability p given μ, σ.
 * Uses the approximation for the normal inverse CDF (Beasley-Springer-Moro).
 */
function logNormalQuantile(mu: number, sigma: number, p: number): number {
  return Math.exp(mu + sigma * normalInvCdf(p))
}

/**
 * Rational approximation of the normal inverse CDF (Beasley-Springer-Moro).
 */
function normalInvCdf(p: number): number {
  if (p <= 0) return -6
  if (p >= 1) return 6
  const a = [2.50662823884, -18.61500062529, 41.39119773534, -25.44106049637]
  const b = [-8.47351093090, 23.08336743743, -21.06224101826, 3.13082909833]
  const c = [0.3374754822726147, 0.9761690190917186, 0.1607979714918209, 0.0276438810333863,
             0.0038405729373609, 0.0003951896511349, 0.0000321767881768, 0.0000002888167364, 0.0000003960315187]
  const y = p - 0.5
  let r: number
  if (Math.abs(y) < 0.42) {
    r = y * y
    return y * (((a[3] * r + a[2]) * r + a[1]) * r + a[0]) /
           ((((b[3] * r + b[2]) * r + b[1]) * r + b[0]) * r + 1)
  }
  r = p < 0.5 ? p : 1 - p
  r = Math.log(-Math.log(r))
  let x = c[0] + r * (c[1] + r * (c[2] + r * (c[3] + r * (c[4] + r * (c[5] + r * (c[6] + r * (c[7] + r * c[8])))))))
  return p < 0.5 ? -x : x
}

/**
 * Project Monte Carlo forward for `months` time steps.
 * Uncertainty (sigma) grows linearly with time horizon.
 */
export function monteCarloForecast(
  mcData: MonteCarloData,
  months: number
): TrajectoryResult {
  const { mu, sigma } = fitLogNormal(mcData.cpi.p50, mcData.cpi.p80)

  const p50: number[] = []
  const p80: number[] = []
  const p90: number[] = []

  for (let i = 0; i < months; i++) {
    // Uncertainty grows with time: sigma expands linearly
    const timeGrowth = 1 + (i / months) * 0.4
    const sigmaT = sigma * timeGrowth

    p50.push(Math.max(0.5, logNormalQuantile(mu, sigmaT, 0.50)))
    p80.push(Math.max(0.5, logNormalQuantile(mu, sigmaT, 0.80)))
    p90.push(Math.max(0.5, logNormalQuantile(mu, sigmaT, 0.90)))
  }

  return { p50, p80, p90 }
}
