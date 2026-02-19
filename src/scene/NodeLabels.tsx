// ============================================================
// NODE LABELS — Floating text overlays for nodes
// Uses @react-three/drei Html for CSS-in-3D labels.
// Three label levels: SO, Programme, Project.
// Visibility gated by the showLabels filter state.
// ============================================================

import { Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import { galaxyGraph } from '../data/assembler'
import { getSpatialLayout } from '../data/spatialLayout'

export type LabelLevel = 'none' | 'so' | 'programme' | 'project'

interface NodeLabelsProps {
  level: LabelLevel
}

const RAG_COLOURS: Record<string, string> = {
  GREEN: '#00ff88',
  AMBER: '#ffaa00',
  RED:   '#ff3355',
}

export default function NodeLabels({ level }: NodeLabelsProps) {
  const layout = useMemo(() => getSpatialLayout(), [])
  const { camera } = useThree()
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
              style={{ pointerEvents: 'none' }}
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
              style={{ pointerEvents: 'none' }}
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

      {/* Project labels */}
      {level === 'project' &&
        nodes.map(node => {
          const pos = layout[node.project.id]
          if (!pos) return null
          const rag = node.project.ragOverall
          return (
            <Html
              key={`label-prj-${node.project.id}`}
              position={[pos.x, pos.y + 12, pos.z]}
              center
              occlude={false}
              style={{ pointerEvents: 'none' }}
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
          )
        })
      }
    </>
  )
}
