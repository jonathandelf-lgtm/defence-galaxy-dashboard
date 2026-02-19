// ============================================================
// TREND EXTRAPOLATOR — Forecast C
// Extrapolates CPI trend with bootstrap confidence bands.
// High R² (>0.6) → narrow bands; Low R² (<0.3) → wide bands.
// ============================================================

import type { TrajectoryResult } from './archetypes'

/**
 * Bootstrap resample an array with replacement.
 * Returns the mean of the resampled array.
 */
function bootstrapMean(arr: number[], seed: number): number {
  // Simple LCG pseudo-random seeded by seed to keep output deterministic
  let rng = seed | 0
  const next = () => {
    rng = (rng * 1664525 + 1013904223) & 0xffffffff
    return (rng >>> 0) / 0xffffffff
  }
  let sum = 0
  for (let i = 0; i < arr.length; i++) {
    const idx = Math.floor(next() * arr.length)
    sum += arr[idx]
  }
  return arr.length > 0 ? sum / arr.length : 0
}

/**
 * Compute bootstrap percentile band for a residuals array.
 * Returns {lo, hi} at requested confidence.
 */
function bootstrapBand(
  residuals: number[],
  nSamples: number,
  pLo: number,
  pHi: number,
  seed: number
): { lo: number; hi: number } {
  if (residuals.length === 0) return { lo: -0.05, hi: 0.05 }
  const means: number[] = []
  for (let i = 0; i < nSamples; i++) {
    means.push(bootstrapMean(residuals, seed + i))
  }
  means.sort((a, b) => a - b)
  const loIdx = Math.floor(pLo * nSamples)
  const hiIdx = Math.floor(pHi * nSamples)
  return {
    lo: means[loIdx] ?? means[0],
    hi: means[hiIdx] ?? means[means.length - 1],
  }
}

/**
 * Band width multiplier based on R²:
 *   R² > 0.6 → tight (×1.0)
 *   R² 0.3–0.6 → medium (×1.5)
 *   R² < 0.3 → wide (×2.5)
 */
function bandMultiplier(r2: number): number {
  if (r2 > 0.6) return 1.0
  if (r2 > 0.3) return 1.5
  return 2.5
}

/**
 * Extrapolate CPI trend forward with bootstrap confidence bands.
 *
 * @param slope      CPI linear slope per month (from cpiLinSlope)
 * @param r2         R² of the linear fit (from cpiLinR2)
 * @param actuals    Monthly actual CPI values (non-zero entries from monthlyActualProfile)
 * @param currentCpi Starting CPI value
 * @param months     Forecast horizon in months
 */
export function trendForecast(
  slope: number,
  r2: number,
  actuals: number[],
  currentCpi: number,
  months: number
): TrajectoryResult {
  const mult = bandMultiplier(r2)

  // Compute residuals: actual minus trend-predicted value
  const validActuals = actuals.filter(v => v > 0)
  const residuals = validActuals.map((v, i) => v - (currentCpi + slope * i))

  // Bootstrap 95% band on residuals
  const { lo, hi } = bootstrapBand(residuals, 500, 0.10, 0.90, 42)
  const bandHalf80 = Math.max(0.01, Math.abs(hi - lo) / 2) * mult
  const bandHalf90 = bandHalf80 * 1.4

  const p50: number[] = []
  const p80: number[] = []
  const p90: number[] = []

  for (let i = 0; i < months; i++) {
    const trend = currentCpi + slope * (i + 1)
    const uncertainty = 1 + (i / months) * 0.5   // uncertainty grows with horizon
    p50.push(Math.max(0.5, Math.min(1.15, trend)))
    p80.push(Math.max(0.5, Math.min(1.15, trend - bandHalf80 * uncertainty)))
    p90.push(Math.max(0.5, Math.min(1.15, trend - bandHalf90 * uncertainty)))
  }

  return { p50, p80, p90 }
}
