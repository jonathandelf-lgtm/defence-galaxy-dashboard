// ============================================================
// PROGRAMME HALOS — Translucent grouping spheres
// One large sphere per programme, centred at the programme's
// fixed position, radius = furthest member project + 30 units.
// Opacity 0.04, colour matches programme RAG. Non-interactive.
// ============================================================

import { useMemo } from 'react'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'

const RAG_COLOURS: Record<string, string> = {
  GREEN: '#00ff88',
  AMBER: '#ffaa00',
  RED:   '#ff3355',
}

export default function ProgrammeHalos() {
  const layout = useMemo(() => getSpatialLayout(), [])
  const { programmes, nodes } = galaxyGraph

  const halos = useMemo(() => {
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
        <mesh
          key={halo.id}
          position={[halo.position.x, halo.position.y, halo.position.z]}
        >
          <sphereGeometry args={[halo.radius, 16, 16]} />
          <meshBasicMaterial
            color={halo.colour}
            transparent
            opacity={0.04}
            side={THREE.BackSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </>
  )
}
