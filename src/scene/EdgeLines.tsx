// ============================================================
// EDGE LINES — Relationship pathways between nodes
// Only draws edges between nodes that are currently visible
// (pass all active filters) so hidden nodes leave no clutter.
//
// EDGE TYPES:
//   supplier          – star topology: all projects sharing a supplier
//                       connect to the first-listed project in that group
//   programme         – star topology: all projects in the same programme
//                       connect to the first-listed project in that group
//                       (NOT to the invisible programme centroid anchor)
//   risk_high         – star topology per shared High/Critical risk category
//   business_case     – BREACHED project → all programme siblings
// ============================================================

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { useGalaxyState } from '../hooks/useGalaxyState'
import { nodePassesFilters } from './SceneUtils'

// ── Edge types ────────────────────────────────────────────────
export type EdgeType =
  | 'supplier'       // Projects sharing the same supplier (silver)
  | 'programme'      // Projects within the same programme (steel blue)
  | 'risk_high'      // Projects sharing a HIGH/Critical risk category (orange)
  | 'business_case'  // BREACHED projects → programme siblings (red)

export const EDGE_TYPE_LABELS: Record<EdgeType, string> = {
  supplier: 'Supplier links',
  programme: 'Programme membership',
  risk_high: 'High-risk contagion',
  business_case: 'Breach escalation',
}

const EDGE_COLOURS: Record<EdgeType, THREE.Color> = {
  supplier: new THREE.Color('#c0c8d8'),
  programme: new THREE.Color('#4488cc'),
  risk_high: new THREE.Color('#ff6600'),
  business_case: new THREE.Color('#ff3355'),
}

const EDGE_OPACITY: Record<EdgeType, number> = {
  supplier: 0.35,
  programme: 0.30,
  risk_high: 0.50,
  business_case: 0.55,
}

interface Edge {
  from: THREE.Vector3
  to: THREE.Vector3
  type: EdgeType
  nodeA: string   // project ID — both ends checked for visibility
  nodeB: string
}

// Build ALL possible edges once from data (positions never change)
function buildAllEdges(layout: ReturnType<typeof getSpatialLayout>): Edge[] {
  const edges: Edge[] = []
  const { nodes } = galaxyGraph

  const getVec = (id: string): THREE.Vector3 | null => {
    const p = layout[id]
    return p ? new THREE.Vector3(p.x, p.y, p.z) : null
  }

  // ── Supplier links ────────────────────────────────────────
  // All projects sharing a supplier form a star from first to each sibling.
  const supplierGroups = new Map<string, string[]>()
  for (const node of nodes) {
    const sid = node.project.supplierId
    if (!sid) continue
    const arr = supplierGroups.get(sid) ?? []
    arr.push(node.project.id)
    supplierGroups.set(sid, arr)
  }
  for (const [, ids] of supplierGroups) {
    if (ids.length < 2) continue
    const anchorVec = getVec(ids[0])
    if (!anchorVec) continue
    for (let i = 1; i < ids.length; i++) {
      const v = getVec(ids[i])
      if (v) edges.push({ from: anchorVec, to: v, type: 'supplier', nodeA: ids[0], nodeB: ids[i] })
    }
  }

  // ── Programme membership ──────────────────────────────────
  // All projects in the same programme form a star — project to project.
  // The layout centroid node (PGM-xxx) is an invisible anchor;
  // we deliberately draw project↔project so lines are always visible.
  const programmeGroups = new Map<string, string[]>()
  for (const node of nodes) {
    const pid = node.project.programmeId
    const arr = programmeGroups.get(pid) ?? []
    arr.push(node.project.id)
    programmeGroups.set(pid, arr)
  }
  for (const [pid, ids] of programmeGroups) {
    if (ids.length < 1) continue
    const anchorVec = getVec(pid) // Correct Parent: The Programme itself
    if (!anchorVec) continue
    for (let i = 0; i < ids.length; i++) {
      const v = getVec(ids[i])
      if (v) edges.push({ from: anchorVec, to: v, type: 'programme', nodeA: pid, nodeB: ids[i] })
    }
  }

  // ── High-risk contagion ───────────────────────────────────
  // Projects sharing a HIGH/Critical risk category form a star per category.
  const riskGroups = new Map<string, string[]>()
  for (const node of nodes) {
    for (const risk of node.risks) {
      if (risk.ragRating !== 'High' && risk.ragRating !== 'Critical') continue
      const arr = riskGroups.get(risk.category) ?? []
      arr.push(node.project.id)
      riskGroups.set(risk.category, arr)
    }
  }
  for (const [, ids] of riskGroups) {
    if (ids.length < 2) continue
    const uniqueIds = [...new Set(ids)]
    const anchorVec = getVec(uniqueIds[0])
    if (!anchorVec) continue
    for (let i = 1; i < uniqueIds.length; i++) {
      const v = getVec(uniqueIds[i])
      if (v) edges.push({ from: anchorVec, to: v, type: 'risk_high', nodeA: uniqueIds[0], nodeB: uniqueIds[i] })
    }
  }

  // ── Breach escalation ─────────────────────────────────────
  // A BREACHED/BREACHED_MATERIAL project connects to all other projects
  // in the same programme — showing which stable projects share
  // a programme with a breached one.
  for (const node of nodes) {
    const bc = node.businessCase
    if (!bc) continue
    if (bc.breachStatus !== 'BREACHED' && bc.breachStatus !== 'BREACHED_MATERIAL') continue
    const breachedVec = getVec(node.project.id)
    if (!breachedVec) continue
    const siblings = nodes.filter(n =>
      n.project.programmeId === node.project.programmeId &&
      n.project.id !== node.project.id
    )
    for (const sib of siblings) {
      const v = getVec(sib.project.id)
      if (v) edges.push({
        from: breachedVec, to: v,
        type: 'business_case',
        nodeA: node.project.id, nodeB: sib.project.id,
      })
    }
  }

  return edges
}

// ── Component ─────────────────────────────────────────────────
interface EdgeLinesProps {
  visibleTypes: Set<EdgeType>
}

export default function EdgeLines({ visibleTypes }: EdgeLinesProps) {
  const lineRefs = useRef<Record<string, THREE.LineSegments>>({})
  const layout = useMemo(() => getSpatialLayout(), [])
  const allEdges = useMemo(() => buildAllEdges(layout), [layout])

  const { activeFilters } = useGalaxyState()
  const {
    ragFilter, breachFilter, reviewNoteActive,
    soFilter, phaseFilter, programmeFilter, hrLevelFilter,
    realSpaceMode,
  } = activeFilters

  // Set of currently visible project IDs
  const visibleIds = useMemo(() => {
    const ids = new Set<string>()
    for (const node of galaxyGraph.nodes) {
      if (nodePassesFilters(node, {
        ragFilter, breachFilter, reviewNoteActive,
        soFilter, phaseFilter, programmeFilter, hrLevelFilter,
      })) {
        ids.add(node.project.id)
      }
    }
    // programmes are always visible for the sake of connections
    for (const pgm of galaxyGraph.programmes) ids.add(pgm.id)
    return ids
  }, [ragFilter, breachFilter, reviewNoteActive,
    soFilter, phaseFilter, programmeFilter, hrLevelFilter])

  const edgeTypes: EdgeType[] = ['supplier', 'programme', 'risk_high', 'business_case']

  // Update positions in useFrame if realSpaceMode is active
  useFrame(({ clock }) => {
    if (!realSpaceMode) return
    const t = clock.getElapsedTime()

    edgeTypes.forEach(type => {
      const mesh = lineRefs.current[type]
      if (!mesh || !visibleTypes.has(type)) return

      const positions = mesh.geometry.attributes.position.array as Float32Array
      let idx = 0

      for (const e of allEdges) {
        if (e.type !== type) continue
        if (!visibleIds.has(e.nodeA) || !visibleIds.has(e.nodeB)) continue

        // endpoint calculation matches NodeMesh.tsx logic
        const getMovingPos = (id: string, staticPos: THREE.Vector3) => {
          const node = galaxyGraph.nodes.find(n => n.project.id === id)
          if (!node) return staticPos // might be a programme or supplier
          const pgmPos = layout[node.project.programmeId]
          if (!pgmPos) return staticPos

          const dx = staticPos.x - pgmPos.x
          const dz = staticPos.z - pgmPos.z
          const radiusOrig = Math.sqrt(dx * dx + dz * dz)
          const angleOrig = Math.atan2(dz, dx)
          const orbitSpeed = 0.02 + (radiusOrig * 0.0001)
          const currentAngle = angleOrig + t * orbitSpeed

          return new THREE.Vector3(
            pgmPos.x + radiusOrig * Math.cos(currentAngle),
            staticPos.y,
            pgmPos.z + radiusOrig * Math.sin(currentAngle)
          )
        }

        const vFrom = getMovingPos(e.nodeA, e.from)
        const vTo = getMovingPos(e.nodeB, e.to)

        positions[idx++] = vFrom.x; positions[idx++] = vFrom.y; positions[idx++] = vFrom.z
        positions[idx++] = vTo.x; positions[idx++] = vTo.y; positions[idx++] = vTo.z
      }
      mesh.geometry.attributes.position.needsUpdate = true
    })
  })

  // Static geometries as base
  const lineGroups = useMemo(() => {
    return edgeTypes.map(type => {
      const positions: number[] = []
      for (const e of allEdges) {
        if (e.type !== type) continue
        if (!visibleIds.has(e.nodeA) || !visibleIds.has(e.nodeB)) continue
        positions.push(e.from.x, e.from.y, e.from.z)
        positions.push(e.to.x, e.to.y, e.to.z)
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      return {
        type,
        geo,
        mat: new THREE.LineBasicMaterial({
          color: EDGE_COLOURS[type],
          transparent: true,
          opacity: EDGE_OPACITY[type],
          depthWrite: false,
          linewidth: 1,
        }),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allEdges, visibleIds])

  return (
    <>
      {lineGroups.map(({ type, geo, mat }) =>
        visibleTypes.has(type) ? (
          <lineSegments
            key={type}
            ref={el => { if (el) lineRefs.current[type] = el }}
            geometry={geo}
            material={mat}
            frustumCulled={false}
          />
        ) : null
      )}
    </>
  )
}
