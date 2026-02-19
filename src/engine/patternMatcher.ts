// ============================================================
// PATTERN MATCHER — Forecast A (Pattern Archetype Blend)
// Weights each archetype trajectory by its similarity score
// and returns a blended P50/P80/P90 for CPI.
// ============================================================

import type { PatternScores, ArchetypeName } from '../data/types'
import { getArchetypeTrajectory } from './archetypes'
import type { TrajectoryResult } from './archetypes'

/**
 * Blend archetype trajectories using their similarity scores as weights.
 * Scores are normalised so they sum to 1.0.
 */
export function blendArchetypes(
  patternScores: PatternScores,
  months: number
): TrajectoryResult {
  const archetypes = Object.keys(patternScores) as ArchetypeName[]

  // Normalise scores to weights (all scores are positive similarities)
  const totalScore = archetypes.reduce((sum, name) => sum + patternScores[name], 0)
  const weights: Record<ArchetypeName, number> = {} as Record<ArchetypeName, number>
  for (const name of archetypes) {
    weights[name] = totalScore > 0 ? patternScores[name] / totalScore : 1 / archetypes.length
  }

  // Initialise blended arrays
  const p50 = new Array<number>(months).fill(0)
  const p80 = new Array<number>(months).fill(0)
  const p90 = new Array<number>(months).fill(0)

  for (const name of archetypes) {
    const traj = getArchetypeTrajectory(name, months)
    const w = weights[name]
    for (let i = 0; i < months; i++) {
      p50[i] += w * traj.p50[i]
      p80[i] += w * traj.p80[i]
      p90[i] += w * traj.p90[i]
    }
  }

  return { p50, p80, p90 }
}
