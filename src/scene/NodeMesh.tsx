// ============================================================
// NODE MESH — Individual meshes for all 100 project nodes.
// No instancing — 100 nodes is trivially cheap and avoids all
// InstancedMesh instanceColor buffer complexity.
// Each node: meshStandardMaterial with emissive glow + atmosphere mesh.
// Real Space mode: nodes orbit their programme centre.
// ============================================================

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { useGalaxyState } from '../hooks/useGalaxyState'
import { ensembleForecast, cpiToRag } from '../engine/ensemble'
import {
  budgetToRadius,
  ragColourHex,
  nodePassesFilters,
  getOrbitalPos,
} from './SceneUtils'

// ── Shared geometry (all nodes share the same sphere geo) ────
const SPHERE_GEO = new THREE.SphereGeometry(1, 24, 16)
const ATMOS_GEO = new THREE.SphereGeometry(1, 16, 12)

function pulseFreq(rag: string): number {
  if (rag === 'RED') return 6.28
  if (rag === 'AMBER') return 1.88
  return 0.63
}

// ── Per-node reactive mesh ────────────────────────────────────
interface NodeSphereProps {
  node: (typeof galaxyGraph.nodes)[0]
  pos: { x: number; y: number; z: number }
  radius: number
  onHover: (id: string | null) => void
  onClick: (id: string) => void
  onDoubleClick: (id: string, pos: { x: number; y: number; z: number }) => void
}

// Per-instance scratch colour (avoids allocating new THREE.Color every frame)
const _col = new THREE.Color()

function NodeSphere({ node, pos, radius, onHover, onClick, onDoubleClick }: NodeSphereProps) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null)
  const atmoMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const meshRef = useRef<THREE.Mesh>(null)
  const atmosRef = useRef<THREE.Mesh>(null)

  const rag = node.project.ragOverall
  const freq = pulseFreq(rag)

  // Cached layout for orbital lookups inside useFrame (avoids closure over stale value)
  const layoutRef = useRef(getSpatialLayout())

  useFrame(({ clock }) => {
    if (!matRef.current || !meshRef.current || !atmosRef.current) return

    const {
      selectedNodeId, hoveredNodeId,
      viewMode, currentMonth, percentile,
      activeFilters,
    } = useGalaxyState.getState()

    const { realSpaceMode } = activeFilters
    const t = clock.getElapsedTime()

    // ── Position ──────────────────────────────────────────────
    if (realSpaceMode) {
      const pgmPos = layoutRef.current[node.project.programmeId]
      const orb = getOrbitalPos(pos, pgmPos, t)
      meshRef.current.position.set(orb.x, orb.y, orb.z)
    } else {
      meshRef.current.position.set(pos.x, pos.y, pos.z)
    }
    atmosRef.current.position.copy(meshRef.current.position)

    // ── Scale ─────────────────────────────────────────────────
    const isSelected = selectedNodeId === node.project.id
    const isHovered = hoveredNodeId === node.project.id
    const pulse = 1.0 + 0.05 * Math.sin(t * freq)
    const passes = nodePassesFilters(node, activeFilters)
    const scale = passes
      ? radius * (isSelected || isHovered ? 1.6 : 1.0) * pulse
      : 0.0001

    meshRef.current.scale.setScalar(scale)
    atmosRef.current.scale.setScalar(scale * 1.12)
    atmosRef.current.visible = passes && scale > 0.1

    if (scale < 0.01) return

    // ── Colour ────────────────────────────────────────────────
    // Use bright colours — dim palette is intended for static RAG map overlays,
    // not the 3D emissive spheres.
    let targetCol = ragColourHex(rag, true)

    if (viewMode === 'past') {
      const snap = node.snapshots.find(s => s.month === currentMonth)
      if (snap) targetCol = ragColourHex(snap.ragOverall, true)
    } else if (viewMode === 'future') {
      const [yr, mo] = currentMonth.split('-').map(Number)
      const monthsAhead = Math.max(1, (yr - 2025) * 12 + (mo - 3))
      const forecast = ensembleForecast(node.project.id, Math.min(monthsAhead, 12))
      if (forecast) {
        const series = percentile === 80 ? forecast.p80 : percentile === 90 ? forecast.p90 : forecast.p50
        const idx = Math.min(series.length - 1, Math.max(0, monthsAhead - 1))
        targetCol = ragColourHex(cpiToRag(series[idx]), true)
      }
    }

    _col.set(targetCol)
    matRef.current.color.copy(_col)
    matRef.current.emissive.copy(_col).multiplyScalar(0.6)
    matRef.current.roughness = 0.8
    matRef.current.metalness = 0.0

    if (atmoMatRef.current) {
      atmoMatRef.current.color.copy(_col)
    }
  })

  return (
    <>
      <mesh
        ref={meshRef}
        geometry={SPHERE_GEO}
        position={[pos.x, pos.y, pos.z]}
        onPointerEnter={(e) => { e.stopPropagation(); onHover(node.project.id) }}
        onPointerLeave={(e) => { e.stopPropagation(); onHover(null) }}
        onClick={(e) => { e.stopPropagation(); onClick(node.project.id) }}
        onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(node.project.id, pos) }}
      >
        <meshStandardMaterial
          ref={matRef}
          color={ragColourHex(rag, true)}
          emissive={ragColourHex(rag, true)}
          emissiveIntensity={0.6}
          roughness={0.8}
          metalness={0.0}
          toneMapped={false}
        />
      </mesh>

      {/* Atmosphere Glow — sits behind the sphere (BackSide) */}
      <mesh ref={atmosRef} geometry={ATMOS_GEO} position={[pos.x, pos.y, pos.z]}>
        <meshBasicMaterial
          ref={atmoMatRef}
          color={ragColourHex(rag, true)}
          transparent
          opacity={0.10}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

// ── Main export ───────────────────────────────────────────────
interface NodeMeshProps {
  onNodeClick: (nodeId: string) => void
  onNodeHover: (nodeId: string | null) => void
  onNodeDoubleClick: (nodeId: string, pos: { x: number; y: number; z: number }) => void
}

export default function NodeMesh({ onNodeClick, onNodeHover, onNodeDoubleClick }: NodeMeshProps) {
  const layout = useMemo(() => getSpatialLayout(), [])
  const nodes = galaxyGraph.nodes

  return (
    <>
      {nodes.map(node => {
        const pos = layout[node.project.id]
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
            onDoubleClick={onNodeDoubleClick}
          />
        )
      })}
    </>
  )
}
