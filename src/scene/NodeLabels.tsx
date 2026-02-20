// ============================================================
// NODE LABELS — Floating text overlays for nodes
// Uses @react-three/drei Html for CSS-in-3D labels.
// Three label levels: SO, Programme, Project.
// Visibility gated by the showLabels filter state.
// ============================================================

import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'
import { useGalaxyState } from '../hooks/useGalaxyState'
import { getOrbitalPos } from './SceneUtils'

export type LabelLevel = 'none' | 'so' | 'programme' | 'project'

interface NodeLabelsProps {
  level: LabelLevel
}

const RAG_COLOURS: Record<string, string> = {
  GREEN: '#00ff88',
  AMBER: '#ffaa00',
  RED: '#ff3355',
}

function ProjectLabel({ node, layoutPos }: { node: any, layoutPos: any }) {
  const groupRef = useRef<THREE.Group>(null)
  const layoutRef = useRef(getSpatialLayout())

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    const { realSpaceMode } = useGalaxyState.getState().activeFilters

    if (realSpaceMode) {
      const pgmPos = layoutRef.current[node.project.programmeId]
      const t = clock.getElapsedTime()
      const newPos = getOrbitalPos(layoutPos, pgmPos, t)
      groupRef.current.position.set(newPos.x, newPos.y + 12, newPos.z)
    } else {
      groupRef.current.position.set(layoutPos.x, layoutPos.y + 12, layoutPos.z)
    }
  })

  const rag = node.project.ragOverall

  return (
    <group ref={groupRef} position={[layoutPos.x, layoutPos.y + 12, layoutPos.z]}>
      <Html
        center
        occlude={false}
        style={{ pointerEvents: 'none', zIndex: 8 }}
      >
        <div style={{
          background: 'rgba(5,8,15,0.65)',
          borderRadius: 3,
          padding: '1px 5px',
          color: RAG_COLOURS[rag] ?? '#ccc',
          fontSize: 8,
          fontFamily: 'monospace',
          whiteSpace: 'nowrap',
          opacity: 0.75,
        }}>
          {node.project.shortName}
        </div>
      </Html>
    </group>
  )
}

export default function NodeLabels({ level }: NodeLabelsProps) {
  const layout = useMemo(() => getSpatialLayout(), [])
  const { nodes, programmes, strategicObjectives } = galaxyGraph

  if (level === 'none') return null

  return (
    <>
      {/* Strategic Objective labels — only when 'so' is selected */}
      {level === 'so' &&
        strategicObjectives.map(so => {
          const pos = layout[so.id]
          if (!pos) return null
          return (
            <Html
              key={`label-so-${so.id}`}
              position={[pos.x, pos.y + 30, pos.z]}
              center
              occlude={false}
              style={{ pointerEvents: 'none', zIndex: 12 }}
            >
              <div style={{
                background: 'rgba(5,8,15,0.75)',
                border: `1px solid ${RAG_COLOURS[so.ragStatus] ?? '#aaa'}`,
                borderRadius: 4,
                padding: '3px 8px',
                color: RAG_COLOURS[so.ragStatus] ?? '#aaa',
                fontSize: 11,
                fontWeight: 700,
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
                letterSpacing: '0.06em',
                textShadow: `0 0 8px ${RAG_COLOURS[so.ragStatus] ?? '#aaa'}`,
              }}>
                {so.title}
              </div>
            </Html>
          )
        })
      }

      {/* Programme labels — only when 'programme' is selected */}
      {level === 'programme' &&
        programmes.map(pgm => {
          const pos = layout[pgm.id]
          if (!pos) return null
          return (
            <Html
              key={`label-pgm-${pgm.id}`}
              position={[pos.x, pos.y + 18, pos.z]}
              center
              occlude={false}
              style={{ pointerEvents: 'none', zIndex: 12 }}
            >
              <div style={{
                background: 'rgba(5,8,15,0.70)',
                border: `1px solid ${RAG_COLOURS[pgm.ragStatus] ?? '#888'}`,
                borderRadius: 3,
                padding: '2px 6px',
                color: RAG_COLOURS[pgm.ragStatus] ?? '#aaa',
                fontSize: 9,
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
                opacity: 0.85,
              }}>
                {pgm.title}
              </div>
            </Html>
          )
        })
      }

      {/* Project labels — only when 'project' is selected */}
      {level === 'project' &&
        nodes.map(node => {
          const pos = layout[node.project.id]
          if (!pos) return null
          return (
            <ProjectLabel
              key={`label-prj-${node.project.id}`}
              node={node}
              layoutPos={pos}
            />
          )
        })
      }
    </>
  )
}
