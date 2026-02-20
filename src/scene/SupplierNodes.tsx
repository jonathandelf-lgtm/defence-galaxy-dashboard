// ============================================================
// SUPPLIER NODES — Octahedra representing prime/sub contractors
// Per CLAUDE.md: Suppliers sit outside the project clusters.
// Shape: OctahedronGeometry (distinct from sphere project nodes)
// Size:  scaled by number of linked projects
// Colour: dim RAG base — same dimming philosophy as sphere nodes
//
// Positions: centroid of linked projects, pushed outward 80 units.
// Guard against zero-vector normalise (NaN → black screen bug).
//
// Interactable: hover shows tooltip; click opens SupplierDetailPanel.
// Visibility: controlled by activeFilters.showSuppliers toggle.
// ============================================================

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { useGalaxyState } from '../hooks/useGalaxyState'
import { nodePassesFilters } from './SceneUtils'
import type { Supplier } from '../data/types'

// Shared geometry
const OCT_GEO = new THREE.OctahedronGeometry(1, 0)

// Dim RAG palette (matches sphere dimming philosophy)
const RAG_DIM: Record<string, string> = {
  GREEN: '#005533',
  AMBER: '#554400',
  RED: '#550022',
}
// Bright on hover/select
const RAG_BRIGHT: Record<string, string> = {
  GREEN: '#00ff88',
  AMBER: '#ffcc00',
  RED: '#ff3366',
}

// ── Build supplier positions ──────────────────────────────────
// Guard: if centroid is (0,0,0) or layout missing, skip that supplier.
function buildSupplierLayout(
  layout: ReturnType<typeof getSpatialLayout>
): Record<string, THREE.Vector3> {
  const result: Record<string, THREE.Vector3> = {}

  const bySupplier = new Map<string, THREE.Vector3[]>()
  for (const node of galaxyGraph.nodes) {
    const sid = node.project.supplierId
    if (!sid) continue
    const p = layout[node.project.id]
    if (!p) continue
    const arr = bySupplier.get(sid) ?? []
    arr.push(new THREE.Vector3(p.x, p.y, p.z))
    bySupplier.set(sid, arr)
  }

  for (const sup of galaxyGraph.suppliers) {
    const pts = bySupplier.get(sup.id)
    if (!pts || pts.length === 0) continue

    const centroid = pts
      .reduce((acc, v) => acc.add(v), new THREE.Vector3())
      .divideScalar(pts.length)

    // Guard: skip if centroid is zero (would NaN on normalize)
    if (centroid.lengthSq() < 0.001) continue

    // Push 80 units outward from scene origin so supplier sits
    // outside the project cluster, never on top of it.
    const outward = centroid.clone().normalize().multiplyScalar(80)
    result[sup.id] = centroid.clone().add(outward)
  }

  return result
}

// ── Per-supplier octahedron ───────────────────────────────────
interface SupplierNodeProps {
  sup: Supplier
  pos: THREE.Vector3
  radius: number
  onHover: (id: string | null) => void
  onClick: (id: string) => void
  onDoubleClick: (id: string, pos: THREE.Vector3) => void
}

function SupplierNode({ sup, pos, radius, onHover, onClick, onDoubleClick }: SupplierNodeProps) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    if (!matRef.current || !meshRef.current) return
    const { hoveredNodeId, selectedNodeId } = useGalaxyState.getState()
    const t = clock.getElapsedTime()
    const isHovered = hoveredNodeId === sup.id
    const isSelected = selectedNodeId === sup.id

    // Slow continuous Y-rotation
    meshRef.current.rotation.y = t * 0.35
    meshRef.current.scale.setScalar(radius * (isHovered || isSelected ? 1.55 : 1.0))

    // Bright on hover/select, dim otherwise
    const col = (isHovered || isSelected)
      ? (RAG_BRIGHT[sup.ragOverall] ?? RAG_BRIGHT.AMBER)
      : (RAG_DIM[sup.ragOverall] ?? RAG_DIM.AMBER)
    matRef.current.color.set(col)
  })

  return (
    <mesh
      ref={meshRef}
      geometry={OCT_GEO}
      position={pos.toArray()}
      onPointerEnter={(e) => { e.stopPropagation(); onHover(sup.id) }}
      onPointerLeave={(e) => { e.stopPropagation(); onHover(null) }}
      onClick={(e) => { e.stopPropagation(); onClick(sup.id) }}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(sup.id, pos) }}
    >
      <meshBasicMaterial ref={matRef} color={RAG_DIM[sup.ragOverall] ?? RAG_DIM.AMBER} />
    </mesh>
  )
}

// ── Supplier→Project edge lines ───────────────────────────────
interface SupplierEdgesProps {
  supplierLayout: Record<string, THREE.Vector3>
  visibleProjectIds: Set<string>
  supplierFilter: string[]
}

function SupplierEdges({ supplierLayout, visibleProjectIds, supplierFilter }: SupplierEdgesProps) {
  const layout = useMemo(() => getSpatialLayout(), [])

  const { lineGroups, mat } = useMemo(() => {
    const groups: Array<{ supId: string; geo: THREE.BufferGeometry }> = []

    for (const sup of galaxyGraph.suppliers) {
      const supPos = supplierLayout[sup.id]
      if (!supPos) continue
      // Skip edges for filtered-out suppliers
      if (supplierFilter.length > 0 && !supplierFilter.includes(sup.id)) continue

      const positions: number[] = []
      for (const node of galaxyGraph.nodes) {
        if (node.project.supplierId !== sup.id) continue
        if (!visibleProjectIds.has(node.project.id)) continue
        const p = layout[node.project.id]
        if (!p) continue
        positions.push(supPos.x, supPos.y, supPos.z)
        positions.push(p.x, p.y, p.z)
      }
      if (positions.length === 0) continue

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      groups.push({ supId: sup.id, geo })
    }

    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#8899bb'),
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })

    return { lineGroups: groups, mat: lineMat }
  }, [supplierLayout, visibleProjectIds, supplierFilter, layout])

  return (
    <>
      {lineGroups.map(({ supId, geo }) => (
        <lineSegments key={supId} geometry={geo} material={mat} frustumCulled={false} />
      ))}
    </>
  )
}

// ── Main export ───────────────────────────────────────────────
interface SupplierNodesProps {
  onSupplierHover: (id: string | null) => void
  onSupplierClick: (id: string) => void
  onSupplierDoubleClick: (id: string, pos: THREE.Vector3) => void
}

export default function SupplierNodes({ onSupplierHover, onSupplierClick, onSupplierDoubleClick }: SupplierNodesProps) {
  const layout = useMemo(() => getSpatialLayout(), [])

  // Build supplier positions once
  const supplierLayout = useMemo(() => buildSupplierLayout(layout), [layout])

  const { activeFilters } = useGalaxyState()
  const {
    showSuppliers, supplierFilter,
    ragFilter, breachFilter, reviewNoteActive,
    soFilter, phaseFilter, programmeFilter, hrLevelFilter,
  } = activeFilters

  // Visible project IDs for edge culling — always computed (no conditional hook)
  const visibleProjectIds = useMemo(() => {
    const ids = new Set<string>()
    for (const node of galaxyGraph.nodes) {
      if (nodePassesFilters(node, {
        ragFilter, breachFilter, reviewNoteActive,
        soFilter, phaseFilter, programmeFilter, hrLevelFilter,
      })) {
        ids.add(node.project.id)
      }
    }
    return ids
  }, [ragFilter, breachFilter, reviewNoteActive,
    soFilter, phaseFilter, programmeFilter, hrLevelFilter])

  // Early return AFTER all hooks
  if (!showSuppliers) return null

  return (
    <>
      {galaxyGraph.suppliers.map(sup => {
        const pos = supplierLayout[sup.id]
        if (!pos) return null   // skip suppliers with no linked projects in layout

        // Supplier filter: empty = all visible; else only listed IDs
        if (supplierFilter.length > 0 && !supplierFilter.includes(sup.id)) return null

        // Size: log-scale by linked project count (5–14 world units)
        const linkedCount = galaxyGraph.nodes.filter(n => n.project.supplierId === sup.id).length
        const radius = 5 + Math.log(Math.max(1, linkedCount)) * 3

        return (
          <SupplierNode
            key={sup.id}
            sup={sup}
            pos={pos}
            radius={radius}
            onHover={onSupplierHover}
            onClick={onSupplierClick}
            onDoubleClick={onSupplierDoubleClick}
          />
        )
      })}

      <SupplierEdges
        supplierLayout={supplierLayout}
        visibleProjectIds={visibleProjectIds}
        supplierFilter={supplierFilter}
      />
    </>
  )
}
