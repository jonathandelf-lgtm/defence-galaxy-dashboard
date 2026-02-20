// ============================================================
// PROGRAMME HALOS — Translucent grouping spheres
// One large sphere per programme, centred at the programme's
// fixed position, radius = furthest member project + 30 units.
// Opacity 0.04, colour matches programme RAG. Non-interactive.
// ============================================================

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { useGalaxyState } from '../hooks/useGalaxyState'

const RAG_COLOURS: Record<string, string> = {
  GREEN: '#00ff88',
  AMBER: '#ffaa00',
  RED: '#ff3355',
}

interface ProgrammeHalosProps {
  onProgrammeHover: (id: string | null) => void
  onProgrammeClick: (id: string) => void
  onProgrammeDoubleClick: (id: string, pos: { x: number; y: number; z: number }) => void
}

export default function ProgrammeHalos({ onProgrammeHover, onProgrammeClick, onProgrammeDoubleClick }: ProgrammeHalosProps) {
  const layout = useMemo(() => getSpatialLayout(), [])
  const { programmes, nodes } = galaxyGraph
  const { activeFilters } = useGalaxyState()
  const { realSpaceMode } = activeFilters

  const halos = useMemo(() => {
    // ... (rest of halos memo)
    return programmes.map(pgm => {
      const centre = layout[pgm.id]
      if (!centre) return null

      // Find all projects in this programme and compute max distance to centre
      const memberNodes = nodes.filter(n => n.project.programmeId === pgm.id)
      let maxDist = 60  // minimum radius — larger to account for bigger nodes

      for (const node of memberNodes) {
        const pos = layout[node.project.id]
        if (!pos) continue
        const dx = pos.x - centre.x
        const dy = pos.y - centre.y
        const dz = pos.z - centre.z
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (dist + 40 > maxDist) maxDist = dist + 40
      }

      return {
        id: pgm.id,
        position: centre,
        radius: maxDist,
        colour: RAG_COLOURS[pgm.ragStatus] ?? '#ffffff',
      }
    }).filter(Boolean) as Array<{
      id: string
      position: { x: number; y: number; z: number }
      radius: number
      colour: string
    }>
  }, [programmes, nodes, layout])

  return (
    <>
      {halos.map(halo => (
        <group key={halo.id} position={[halo.position.x, halo.position.y, halo.position.z]}>
          {/* The Outer Halo (Grouping volume) */}
          <mesh>
            <sphereGeometry args={[halo.radius, 16, 16]} />
            <meshBasicMaterial
              color={halo.colour}
              transparent
              opacity={0.04}
              side={THREE.BackSide}
              depthWrite={false}
            />
          </mesh>

          {/* The Central "Sun" (Programme core) */}
          <SunCore
            halo={halo}
            realSpaceMode={realSpaceMode}
            onHover={onProgrammeHover}
            onClick={onProgrammeClick}
            onDoubleClick={onProgrammeDoubleClick}
          />
        </group>
      ))}
    </>
  )
}

function SunCore({ halo, realSpaceMode, onHover, onClick, onDoubleClick }: {
  halo: any,
  realSpaceMode: boolean,
  onHover: (id: string | null) => void,
  onClick: (id: string) => void,
  onDoubleClick: (id: string, pos: { x: number; y: number; z: number }) => void
}) {
  const sunRef = useRef<THREE.Mesh>(null)
  const coronaRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    if (!sunRef.current || !coronaRef.current) return
    const t = clock.getElapsedTime()

    if (realSpaceMode) {
      // Star pulse — scale relative to base geometry (r=14), target r=16 → scale 16/14
      const pulse = (16 / 14) * (1.0 + 0.1 * Math.sin(t * 2))
      sunRef.current.scale.setScalar(pulse)

      // Corona rotation and flare
      coronaRef.current.rotation.y = t * 0.5
      coronaRef.current.rotation.z = t * 0.3
      coronaRef.current.scale.setScalar(1.3 + 0.2 * Math.sin(t * 3.5))
    } else {
      sunRef.current.scale.setScalar(1.0)  // r=14, no pulse
      coronaRef.current.scale.setScalar(1.3)
      coronaRef.current.rotation.set(0, 0, 0)
    }
  })

  return (
    <>
      {/* Sun core — fixed geometry at radius 14, scale to 16 in Real Space via useFrame */}
      <mesh
        ref={sunRef}
        onPointerEnter={(e) => { e.stopPropagation(); onHover(halo.id) }}
        onPointerLeave={(e) => { e.stopPropagation(); onHover(null) }}
        onClick={(e) => { e.stopPropagation(); onClick(halo.id) }}
        onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(halo.id, halo.position) }}
      >
        <sphereGeometry args={[14, 32, 32]} />
        <meshBasicMaterial
          color={halo.colour}
        />
      </mesh>

      {/* Primary light source for the mini star system — always present, intensity driven by useFrame */}
      <pointLight
        position={[0, 0, 0]}
        color={halo.colour}
        intensity={realSpaceMode ? 4.5 : 0.0}
        distance={1200}
        decay={1.8}
      />

      {/* Decorative glow/corona — fixed geometry, opacity driven by realSpaceMode */}
      <mesh ref={coronaRef} scale={1.3}>
        <sphereGeometry args={[18, 32, 32]} />
        <meshBasicMaterial
          color={halo.colour}
          transparent
          opacity={realSpaceMode ? 0.25 : 0.10}
          depthWrite={false}
        />
      </mesh>
    </>
  )
}
