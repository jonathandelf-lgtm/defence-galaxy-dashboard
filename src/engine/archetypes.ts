// ============================================================
// ARCHETYPE TRAJECTORY LIBRARY
// 9 canonical CPI trajectory profiles for the ensemble engine.
// Each archetype exports getTrajectory(months) → {p50, p80, p90}
// ============================================================

import type { ArchetypeName } from '../data/types'

export interface TrajectoryResult {
  p50: number[]
  p80: number[]
  p90: number[]
}

// Clamp helper
const clamp = (v: number, lo = 0.5, hi = 1.15) => Math.max(lo, Math.min(hi, v))

// ── 1. STEADY_GREEN ─────────────────────────────────────────
// Flat ~1.00, ±0.02 variance. Healthy, stable project.
function steadyGreen(months: number): TrajectoryResult {
  const p50 = Array.from({ length: months }, () => 1.0)
  const p80 = Array.from({ length: months }, (_, i) => clamp(1.0 - 0.005 * (i + 1) * 0.2))
  const p90 = Array.from({ length: months }, (_, i) => clamp(1.0 - 0.01 * (i + 1) * 0.2))
  return { p50, p80, p90 }
}

// ── 2. GRADUAL_DECLINE ──────────────────────────────────────
// Slope –0.005/month, variance widening with time.
function gradualDecline(months: number): TrajectoryResult {
  const baseSlope = -0.005
  const p50 = Array.from({ length: months }, (_, i) => clamp(1.0 + baseSlope * (i + 1)))
  const p80 = Array.from({ length: months }, (_, i) => clamp(1.0 + (baseSlope - 0.003) * (i + 1)))
  const p90 = Array.from({ length: months }, (_, i) => clamp(1.0 + (baseSlope - 0.007) * (i + 1)))
  return { p50, p80, p90 }
}

// ── 3. SUDDEN_SHOCK ─────────────────────────────────────────
// Step-down at month 3, then flat. Variance ±0.04 after shock.
function suddenShock(months: number): TrajectoryResult {
  const shockAt = 3
  const shockSize = 0.08
  const p50 = Array.from({ length: months }, (_, i) =>
    clamp(i < shockAt ? 1.0 : 1.0 - shockSize)
  )
  const p80 = Array.from({ length: months }, (_, i) =>
    clamp(i < shockAt ? 1.0 - 0.01 : 1.0 - shockSize - 0.04)
  )
  const p90 = Array.from({ length: months }, (_, i) =>
    clamp(i < shockAt ? 1.0 - 0.02 : 1.0 - shockSize - 0.08)
  )
  return { p50, p80, p90 }
}

// ── 4. RECOVERY ─────────────────────────────────────────────
// Slope +0.004/month, variance narrowing. Project improving.
function recovery(months: number): TrajectoryResult {
  const baseSlope = 0.004
  const p50 = Array.from({ length: months }, (_, i) => clamp(0.88 + baseSlope * (i + 1)))
  // variance narrows: start at ±0.04, shrink by 0.002/month
  const p80 = Array.from({ length: months }, (_, i) =>
    clamp(0.88 + baseSlope * (i + 1) - Math.max(0.01, 0.04 - 0.002 * i))
  )
  const p90 = Array.from({ length: months }, (_, i) =>
    clamp(0.88 + baseSlope * (i + 1) - Math.max(0.02, 0.07 - 0.003 * i))
  )
  return { p50, p80, p90 }
}

// ── 5. VOLATILITY ───────────────────────────────────────────
// Random walk around current value, wide variance ±0.08.
function volatility(months: number): TrajectoryResult {
  // Deterministic "pseudo-random" walk using sine for reproducibility
  const p50 = Array.from({ length: months }, (_, i) =>
    clamp(0.95 + 0.05 * Math.sin(i * 1.3))
  )
  const p80 = Array.from({ length: months }, (_, i) =>
    clamp(0.95 + 0.05 * Math.sin(i * 1.3) - 0.05 - 0.005 * i)
  )
  const p90 = Array.from({ length: months }, (_, i) =>
    clamp(0.95 + 0.05 * Math.sin(i * 1.3) - 0.09 - 0.007 * i)
  )
  return { p50, p80, p90 }
}

// ── 6. CHRONIC_AMBER ────────────────────────────────────────
// Flat ~0.88, low variance. Trapped in amber — not getting worse.
function chronicAmber(months: number): TrajectoryResult {
  const mean = 0.88
  const p50 = Array.from({ length: months }, () => mean)
  const p80 = Array.from({ length: months }, (_, i) => clamp(mean - 0.015 - 0.001 * i))
  const p90 = Array.from({ length: months }, (_, i) => clamp(mean - 0.025 - 0.002 * i))
  return { p50, p80, p90 }
}

// ── 7. CATASTROPHIC ─────────────────────────────────────────
// Slope –0.015/month, very high variance. Failing project.
function catastrophic(months: number): TrajectoryResult {
  const baseSlope = -0.015
  const p50 = Array.from({ length: months }, (_, i) => clamp(1.0 + baseSlope * (i + 1)))
  const p80 = Array.from({ length: months }, (_, i) => clamp(1.0 + (baseSlope - 0.008) * (i + 1)))
  const p90 = Array.from({ length: months }, (_, i) => clamp(1.0 + (baseSlope - 0.015) * (i + 1)))
  return { p50, p80, p90 }
}

// ── 8. LATE_STAGE_SLIP ──────────────────────────────────────
// CPI stable ~0.92, but SPI declining –0.008/month.
// We model CPI here; SPI divergence handled in ensemble.
function lateStageSlip(months: number): TrajectoryResult {
  const mean = 0.92
  const p50 = Array.from({ length: months }, () => mean)
  // Late-stage pressure starts affecting cost after month 6
  const p80 = Array.from({ length: months }, (_, i) =>
    clamp(mean - (i > 5 ? 0.004 * (i - 5) : 0) - 0.015)
  )
  const p90 = Array.from({ length: months }, (_, i) =>
    clamp(mean - (i > 5 ? 0.008 * (i - 5) : 0) - 0.025)
  )
  return { p50, p80, p90 }
}

// ── 9. EARLY_RECOVERY ───────────────────────────────────────
// Fast improvement months 1–3, then plateau. Intervention working.
function earlyRecovery(months: number): TrajectoryResult {
  const improve = (i: number) => Math.min(0.12, 0.04 * (i + 1))
  const p50 = Array.from({ length: months }, (_, i) =>
    clamp(0.85 + (i < 3 ? improve(i) : improve(2)))
  )
  const p80 = Array.from({ length: months }, (_, i) =>
    clamp(0.85 + (i < 3 ? improve(i) : improve(2)) - 0.03)
  )
  const p90 = Array.from({ length: months }, (_, i) =>
    clamp(0.85 + (i < 3 ? improve(i) : improve(2)) - 0.06)
  )
  return { p50, p80, p90 }
}

// ── Registry ────────────────────────────────────────────────
type TrajectoryFn = (months: number) => TrajectoryResult

const ARCHETYPE_REGISTRY: Record<ArchetypeName, TrajectoryFn> = {
  STEADY_GREEN:    steadyGreen,
  GRADUAL_DECLINE: gradualDecline,
  SUDDEN_SHOCK:    suddenShock,
  RECOVERY:        recovery,
  VOLATILITY:      volatility,
  CHRONIC_AMBER:   chronicAmber,
  CATASTROPHIC:    catastrophic,
  LATE_STAGE_SLIP: lateStageSlip,
  EARLY_RECOVERY:  earlyRecovery,
}

export function getArchetypeTrajectory(name: ArchetypeName, months: number): TrajectoryResult {
  const fn = ARCHETYPE_REGISTRY[name] ?? volatility
  return fn(months)
}

export { ARCHETYPE_REGISTRY }
