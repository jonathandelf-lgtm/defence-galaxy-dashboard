// ============================================================
// SPATIAL LAYOUT — Static, Pre-assigned 3D positions
// CRITICAL: Positions are computed ONCE at startup and NEVER change.
// This is a star map — nodes have FIXED coordinates in space.
// No physics, no force layout, no animation of positions.
// ============================================================

import { galaxyGraph } from './assembler'

export interface Vec3 { x: number; y: number; z: number }

// ── Strategic Objective sector centres ──────────────────────
// PHASE 3 SYMMETRY: Hexagonal distribution (Radius 2500)
// Adjusted based on feedback: Pins Objectives closer together to reduce travel time.
const SO_CENTRES: Record<string, Vec3> = {
  'SO-001': { x: 2500, y: 0, z: 0 },
  'SO-002': { x: 1250, y: 0, z: 2165 },
  'SO-003': { x: -1250, y: 0, z: 2165 },
  'SO-004': { x: -2500, y: 0, z: 0 },
  'SO-005': { x: -1250, y: 0, z: -2165 },
  'SO-006': { x: 1250, y: 0, z: -2165 },
}

/**
 * Distribute N sub-regions evenly around a centre point at given radius.
 * Uses deterministic angular distribution.
 */
function distributeAroundCentre(
  centre: Vec3,
  count: number,
  radius: number
): Vec3[] {
  const positions: Vec3[] = []
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * 2 * Math.PI
    positions.push({
      x: centre.x + radius * Math.cos(theta),
      y: centre.y, // Maintain horizontal plane
      z: centre.z + radius * Math.sin(theta),
    })
  }
  return positions
}

/**
 * Distribute N sub-regions evenly on a 2D circular orbit around a centre point.
 * Projects are placed on the XZ plane (horizontal).
 */
function distributeOrbital(centre: Vec3, count: number, radius: number): Vec3[] {
  const positions: Vec3[] = []
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * 2 * Math.PI
    positions.push({
      x: centre.x + radius * Math.cos(theta),
      y: centre.y, // Maintain same horizontal plane as centre
      z: centre.z + radius * Math.sin(theta),
    })
  }
  return positions
}

/**
 * Fibonacci sphere distribution for N points in a sphere of given radius.
 * Gives perfectly even distribution with no gaps or crowding.
 */
function fibonacciSphere(centre: Vec3, count: number, radius: number): Vec3[] {
  const positions: Vec3[] = []
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / Math.max(count - 1, 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = goldenAngle * i
    positions.push({
      x: centre.x + radius * r * Math.cos(theta),
      y: centre.y + radius * y,
      z: centre.z + radius * r * Math.sin(theta),
    })
  }
  return positions
}

// Cache — computed once
let _layout: Record<string, Vec3> | null = null

export function getSpatialLayout(): Record<string, Vec3> {
  if (_layout) return _layout;
  console.log('--- EXECUTING PHASE 3 LAYOUT (1000+ RADIUS) ---')

  const layout: Record<string, Vec3> = {}
  const { nodes, programmes, strategicObjectives } = galaxyGraph

  // 1. Place Strategic Objective nodes at their fixed centres
  for (const so of strategicObjectives) {
    layout[so.id] = SO_CENTRES[so.id] ?? { x: 0, y: 0, z: 0 }
  }

  // 2. Group programmes by SO and distribute sub-region centres
  const programmesBySO = new Map<string, typeof programmes>()
  for (const pgm of programmes) {
    const arr = programmesBySO.get(pgm.strategicObjectiveId) ?? []
    arr.push(pgm)
    programmesBySO.set(pgm.strategicObjectiveId, arr)
  }

  const programmeCentres: Record<string, Vec3> = {}

  for (const so of strategicObjectives) {
    const soCentre = SO_CENTRES[so.id] ?? { x: 0, y: 0, z: 0 }
    const pgms = programmesBySO.get(so.id) ?? []
    // BALANCED RADIUS: Spread programmes at 800 units based on user feedback
    const centres = distributeAroundCentre(soCentre, pgms.length, 800)
    pgms.forEach((pgm, i) => {
      const pos = centres[i] ?? soCentre
      layout[pgm.id] = pos
      programmeCentres[pgm.id] = pos
    })
  }

  // 3. Group projects by programme and distribute using Fibonacci sphere
  const projectsByProgramme = new Map<string, typeof nodes>()
  for (const node of nodes) {
    const pid = node.project.programmeId
    const arr = projectsByProgramme.get(pid) ?? []
    arr.push(node)
    projectsByProgramme.set(pid, arr)
  }

  for (const [pgmId, pgmNodes] of projectsByProgramme) {
    const centre = programmeCentres[pgmId] ?? { x: 0, y: 0, z: 0 }
    // MULTI-ORBIT LOGIC: Each project gets its own unique radius for concentric orbits
    pgmNodes.forEach((node, i) => {
      const radius = 80 + i * 30 // Unique radius per project
      const theta = (i / pgmNodes.length) * 2 * Math.PI
      layout[node.project.id] = {
        x: centre.x + radius * Math.cos(theta),
        y: centre.y,
        z: centre.z + radius * Math.sin(theta),
      }
    })
  }

  _layout = layout
  return layout
}

/**
 * Get position for a single node ID.
 */
export function getPosition(id: string): Vec3 {
  return getSpatialLayout()[id] ?? { x: 0, y: 0, z: 0 }
}
