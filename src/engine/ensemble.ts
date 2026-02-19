// ============================================================
// ENSEMBLE FORECAST COMBINER
// Combines three forecasting methods at configurable weights.
// Default weights: Pattern 0.40 / MonteCarlo 0.35 / Trend 0.25
// ============================================================

import { galaxyGraph } from '../data/assembler'
import { blendArchetypes } from './patternMatcher'
import { monteCarloForecast } from './monteCarlo'
import { trendForecast } from './trendExtrapolator'
import type { TrajectoryResult } from './archetypes'

export interface EnsembleWeights {
  pattern: number
  monteCarlo: number
  trend: number
}

export const DEFAULT_WEIGHTS: EnsembleWeights = {
  pattern: 0.40,
  monteCarlo: 0.35,
  trend: 0.25,
}

export interface EnsembleForecast {
  projectId: string
  months: number
  p50: number[]
  p80: number[]
  p90: number[]
  probOfRed: number[]   // probability CPI < 0.85 at each month
}

// CPI thresholds
const RED_THRESHOLD = 0.85
const AMBER_THRESHOLD = 0.95

/**
 * Weighted blend of three trajectory results into one ensemble.
 */
function weightedBlend(
  a: TrajectoryResult,
  b: TrajectoryResult,
  c: TrajectoryResult,
  weights: EnsembleWeights,
  months: number
): { p50: number[]; p80: number[]; p90: number[] } {
  const { pattern: wA, monteCarlo: wB, trend: wC } = weights
  // Normalise in case weights don't sum to 1
  const total = wA + wB + wC
  const nA = wA / total
  const nB = wB / total
  const nC = wC / total

  const p50: number[] = []
  const p80: number[] = []
  const p90: number[] = []

  for (let i = 0; i < months; i++) {
    const base50 = nA * a.p50[i] + nB * b.p50[i] + nC * c.p50[i]
    const base80 = nA * a.p80[i] + nB * b.p80[i] + nC * c.p80[i]
    const base90 = nA * a.p90[i] + nB * b.p90[i] + nC * c.p90[i]

    // σ_divergence grows with time to reflect increasing uncertainty
    const sigmaDivergence = 0.005 * (i + 1)

    p50.push(base50)
    p80.push(base80 - sigmaDivergence)
    p90.push(base90 - 1.5 * sigmaDivergence)
  }

  return { p50, p80, p90 }
}

/**
 * Estimate probability that CPI < threshold at a given band.
 * Uses the gap between p50 and p80/p90 to estimate the distribution tail.
 */
function estimateProbOfRed(p50: number, p80: number, p90: number): number {
  // If p50 is already below threshold, high probability
  if (p50 <= RED_THRESHOLD) return 0.85
  if (p80 <= RED_THRESHOLD) return 0.45
  if (p90 <= RED_THRESHOLD) return 0.15

  // Distance from threshold as fraction of spread
  const spread = Math.max(0.001, p50 - p90)
  const gap = p50 - RED_THRESHOLD
  const prob = Math.max(0, Math.min(1, 1 - gap / (spread * 3)))
  return prob
}

/**
 * Compute ensemble forecast for a single project.
 */
export function ensembleForecast(
  projectId: string,
  months: number,
  weights: EnsembleWeights = DEFAULT_WEIGHTS
): EnsembleForecast | null {
  const node = galaxyGraph.nodes.find(n => n.project.id === projectId)
  if (!node || !node.forecast) return null

  const { forecast, financial } = node
  const { patternMatch, monteCarlo, cpiLinSlope, cpiLinR2, currentCpi } = forecast

  // Forecast A — Pattern blend
  const forecastA = blendArchetypes(patternMatch.scores, months)

  // Forecast B — Monte Carlo
  const forecastB = monteCarloForecast(monteCarlo, months)

  // Forecast C — Trend extrapolation
  const actuals = (financial?.monthlyActualProfile ?? []).filter(v => v > 0)
  // Convert cost actuals to approximate CPI ratios using budget profile
  const budget = financial?.monthlyBudgetProfile ?? []
  const cpiActuals = actuals.map((ac, i) => {
    const bud = budget[i] ?? ac
    return bud > 0 ? (bud / ac) : currentCpi  // earned/actual ≈ planned/actual for flat schedule
  })
  const forecastC = trendForecast(cpiLinSlope, cpiLinR2, cpiActuals, currentCpi, months)

  const { p50, p80, p90 } = weightedBlend(forecastA, forecastB, forecastC, weights, months)

  const probOfRed = p50.map((v, i) => estimateProbOfRed(v, p80[i], p90[i]))

  return { projectId, months, p50, p80, p90, probOfRed }
}

/**
 * Probability that CPI < 0.85 (RED threshold) at `monthsAhead` months.
 * Returns a value 0–1.
 */
export function probabilityOfRed(
  projectId: string,
  monthsAhead: number,
  weights: EnsembleWeights = DEFAULT_WEIGHTS
): number {
  const result = ensembleForecast(projectId, monthsAhead, weights)
  if (!result) return 0
  const lastIdx = result.months - 1
  return result.probOfRed[lastIdx] ?? 0
}

/**
 * RAG classification from CPI value.
 */
export function cpiToRag(cpi: number): 'GREEN' | 'AMBER' | 'RED' {
  if (cpi >= AMBER_THRESHOLD) return 'GREEN'
  if (cpi >= RED_THRESHOLD) return 'AMBER'
  return 'RED'
}

/**
 * Portfolio-level aggregate forecast.
 * Returns per-month distribution of expected GREEN/AMBER/RED counts.
 */
export interface PortfolioEnsembleMonth {
  month: number
  greenCount: number
  amberCount: number
  redCount: number
  totalEacP50: number
  totalEacP80: number
  totalEacP90: number
}

export function portfolioForecast(
  months: number,
  weights: EnsembleWeights = DEFAULT_WEIGHTS
): PortfolioEnsembleMonth[] {
  // Pre-compute per-project forecasts
  const projectForecasts = galaxyGraph.nodes
    .filter(n => n.forecast)
    .map(n => ensembleForecast(n.project.id, months, weights))
    .filter(Boolean) as EnsembleForecast[]

  const result: PortfolioEnsembleMonth[] = []

  for (let m = 0; m < months; m++) {
    let green = 0, amber = 0, red = 0
    let eacP50 = 0, eacP80 = 0, eacP90 = 0

    for (const pf of projectForecasts) {
      const node = galaxyGraph.nodes.find(n => n.project.id === pf.projectId)
      const bac = node?.project.budget ?? 100
      const rag50 = cpiToRag(pf.p50[m])
      if (rag50 === 'GREEN') green++
      else if (rag50 === 'AMBER') amber++
      else red++

      eacP50 += bac / Math.max(0.5, pf.p50[m])
      eacP80 += bac / Math.max(0.5, pf.p80[m])
      eacP90 += bac / Math.max(0.5, pf.p90[m])
    }

    result.push({
      month: m + 1,
      greenCount: green,
      amberCount: amber,
      redCount: red,
      totalEacP50: Math.round(eacP50),
      totalEacP80: Math.round(eacP80),
      totalEacP90: Math.round(eacP90),
    })
  }

  return result
}

// ── Validation: PRJ-T01 test ─────────────────────────────────
// Run at module load to validate ensemble for TEMPEST-SIS
if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) {
  const prob = probabilityOfRed('PRJ-T01', 6)
  const inRange = prob >= 0.05 && prob <= 0.25
  console.log(
    `[Ensemble validation] PRJ-T01 P(RED) at +6 months: ${prob.toFixed(3)} — ` +
    (inRange ? '✅ IN RANGE [0.05, 0.25]' : `⚠️ OUT OF RANGE (expected 0.05–0.25)`)
  )
}
