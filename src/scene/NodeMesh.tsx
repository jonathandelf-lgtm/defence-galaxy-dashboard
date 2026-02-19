// ============================================================
// NODE MESH — Individual meshes for all 100 project nodes.
// No instancing — 100 nodes is trivially cheap and avoids all
// InstancedMesh instanceColor buffer complexity.
// Each node is a <mesh> with a meshBasicMaterial whose `color`
// prop is driven directly by React state.
// ============================================================

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { useGalaxyState } from '../hooks/useGalaxyState'
import { ensembleForecast, cpiToRag } from '../engine/ensemble'
import { nodePassesFilters } from './RadialGauge'

// ── Shared geometry (all nodes share the same sphere geo) ────
const SPHERE_GEO = new THREE.SphereGeometry(1, 24, 16)

// ── RAG colours ───────────────────────────────────────────────
// Spheres are intentionally dim — the radial gauge rings carry the
// bright colour signal.  These are ~18–22% brightness so the sphere
// reads as a tinted orb rather than a saturated light source.
export const RAG_COLOURS = {
  GREEN: '#004422',   // dim forest green
  AMBER: '#443300',   // dim dark amber
  RED:   '#440011',   // dim deep red
}
const DIM_COLOUR = '#080c10'

// Budget → radius 3–14 world units
export function budgetToRadius(budget: number): number {
  const clamped = Math.max(10, Math.min(2000, budget))
  const t = Math.log(clamped / 10) / Math.log(2000 / 10)
  return 3 + t * 11
}

function ragColourHex(rag: string): string {
  return RAG_COLOURS[rag as keyof typeof RAG_COLOURS] ?? RAG_COLOURS.AMBER
}

function pulseFreq(rag: string): number {
  if (rag === 'RED')   return 6.28
  if (rag === 'AMBER') return 1.88
  return 0.63
}

// ── Per-node reactive mesh ────────────────────────────────────
interface NodeSphereProps {
  node:       (typeof galaxyGraph.nodes)[0]
  pos:        { x: number; y: number; z: number }
  radius:     number
  onHover:    (id: string | null) => void
  onClick:    (id: string) => void
}

function NodeSphere({ node, pos, radius, onHover, onClick }: NodeSphereProps) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  const meshRef = useRef<THREE.Mesh>(null)

  const rag  = node.project.ragOverall
  const freq = pulseFreq(rag)

  useFrame(({ clock }) => {
    if (!matRef.current || !meshRef.current) return
    const {
      selectedNodeId, hoveredNodeId,
      viewMode, currentMonth,
      activeFilters,
    } = useGalaxyState.getState()

    const {
      ragFilter, breachFilter, reviewNoteActive,
      soFilter, phaseFilter, programmeFilter, hrLevelFilter,
    } = activeFilters

    const visible = nodePassesFilters(node, {
      ragFilter, breachFilter, reviewNoteActive,
      soFilter, phaseFilter, programmeFilter, hrLevelFilter,
    })

    // Scale
    const t = clock.getElapsedTime()
    const isSelected = selectedNodeId === node.project.id
    const isHovered  = hoveredNodeId  === node.project.id
    const pulse = 1.0 + 0.05 * Math.sin(t * freq)
    const scale = visible
      ? radius * (isSelected || isHovered ? 1.6 : 1.0) * pulse
      : 0.0001
    meshRef.current.scale.setScalar(scale)

    // Colour
    if (!visible) {
      matRef.current.color.set(DIM_COLOUR)
      return
    }

    if (viewMode === 'past') {
      const snap = node.snapshots.find(s => s.month === currentMonth)
      if (snap) {
        matRef.current.color.set(ragColourHex(snap.ragOverall))
        return
      }
    }

    if (viewMode === 'future') {
      const [yr, mo] = currentMonth.split('-').map(Number)
      // t0 = 2025-03 per ensemble config
      const monthsAhead = Math.max(1, (yr - 2025) * 12 + (mo - 3))
      const forecast = ensembleForecast(node.project.id, Math.min(monthsAhead, 12))
      if (forecast) {
        const idx = Math.min(monthsAhead - 1, forecast.p50.length - 1)
        const { percentile } = useGalaxyState.getState()
        const series = percentile === 80 ? forecast.p80
                     : percentile === 90 ? forecast.p90
                     : forecast.p50
        const forecastCpi = series[idx]
        const forecastRag = cpiToRag(forecastCpi)
        matRef.current.color.set(ragColourHex(forecastRag))
        return
      }
    }

    matRef.current.color.set(ragColourHex(rag))
  })

  return (
    <mesh
      ref={meshRef}
      geometry={SPHERE_GEO}
      position={[pos.x, pos.y, pos.z]}
      onPointerEnter={(e) => { e.stopPropagation(); onHover(node.project.id) }}
      onPointerLeave={(e) => { e.stopPropagation(); onHover(null) }}
      onClick={(e)         => { e.stopPropagation(); onClick(node.project.id) }}
    >
      <meshBasicMaterial
        ref={matRef}
        color={ragColourHex(rag)}
      />
    </mesh>
  )
}

// ── Main export ───────────────────────────────────────────────
interface NodeMeshProps {
  onNodeClick: (nodeId: string) => void
  onNodeHover: (nodeId: string | null) => void
}

export default function NodeMesh({ onNodeClick, onNodeHover }: NodeMeshProps) {
  const layout = useMemo(() => getSpatialLayout(), [])
  const nodes  = galaxyGraph.nodes

  return (
    <>
      {nodes.map(node => {
        const pos    = layout[node.project.id]
        if (!pos) return null
        const radius = budgetToRadius(node.project.budget)
        return (
          <NodeSphere
            key={node.project.id}
            node={node}
            pos={pos}
            radius={radius}
            onHover={onNodeHover}
            onClick={onNodeClick}
          />
        )
      })}
    </>
  )
}
