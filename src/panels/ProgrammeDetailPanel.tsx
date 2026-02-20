import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { galaxyGraph } from '../data/assembler'
import { useGalaxyState } from '../hooks/useGalaxyState'
import type { RAGStatus } from '../data/types'

const PANEL_WIDTH = 380

function ragColour(rag: RAGStatus | string): string {
    if (rag === 'GREEN') return '#00ff88'
    if (rag === 'RED') return '#ff3355'
    return '#ffaa00'
}

function SectionHeader({ title }: { title: string }) {
    return (
        <div style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.12em',
            color: 'rgba(255,255,255,0.4)',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            paddingBottom: 6,
            marginBottom: 10,
            marginTop: 18,
        }}>
            {title}
        </div>
    )
}

function DataRow({ label, value, valueColour }: { label: string; value: React.ReactNode; valueColour?: string }) {
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12 }}>
            <span style={{ color: 'rgba(255,255,255,0.5)' }}>{label}</span>
            <span style={{ color: valueColour ?? '#e0e8f0', fontWeight: 600 }}>{value}</span>
        </div>
    )
}

export default function ProgrammeDetailPanel() {
    const { selectedNodeId, setSelectedNodeId } = useGalaxyState()

    const pgm = useMemo(() =>
        galaxyGraph.programmes.find(p => p.id === selectedNodeId) ?? null,
        [selectedNodeId]
    )

    const so = useMemo(() =>
        pgm ? galaxyGraph.strategicObjectives.find(s => s.id === pgm.strategicObjectiveId) : null,
        [pgm]
    )

    const pgmNodes = useMemo(() =>
        pgm ? galaxyGraph.nodes.filter(n => n.project.programmeId === pgm.id) : [],
        [pgm]
    )

    const totalBudget = useMemo(() =>
        pgmNodes.reduce((acc, curr) => acc + curr.project.budget, 0),
        [pgmNodes]
    )

    if (!pgm) return null

    return (
        <motion.div
            initial={{ x: PANEL_WIDTH, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: PANEL_WIDTH, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            style={{
                position: 'fixed',
                top: 0,
                right: 0,
                bottom: 72,
                width: PANEL_WIDTH,
                background: 'rgba(5,8,15,0.92)',
                borderLeft: '1px solid rgba(255,255,255,0.15)',
                overflowY: 'auto',
                zIndex: 3000,
                padding: '16px 18px',
                color: '#e0e8f0',
                fontFamily: 'monospace',
                fontSize: 12,
            }}
        >
            {/* Close button */}
            <button
                onClick={() => setSelectedNodeId(null)}
                style={{
                    position: 'absolute',
                    top: 12,
                    right: 14,
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255,255,255,0.5)',
                    fontSize: 18,
                    cursor: 'pointer',
                    padding: 4,
                }}
            >
                ✕
            </button>

            {/* Header */}
            <div style={{ paddingRight: 30 }}>
                <div style={{ fontSize: 10, color: 'rgba(0,136,255,0.8)', fontWeight: 700, marginBottom: 4, letterSpacing: '0.1em' }}>
                    PROGRAMME HUB
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: ragColour(pgm.ragStatus), marginBottom: 4, lineHeight: 1.3 }}>
                    {pgm.title}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginBottom: 8 }}>
                    {pgm.id} · {so?.title ?? pgm.strategicObjectiveId}
                </div>
            </div>

            {/* Summary Stats */}
            <SectionHeader title="PROGRAMME SUMMARY" />
            <DataRow label="Total Portfolio Budget" value={`£${totalBudget.toFixed(1)}M`} />
            <DataRow label="Project Count" value={pgmNodes.length} />
            <DataRow
                label="Overall Health"
                value={pgm.ragStatus}
                valueColour={ragColour(pgm.ragStatus)}
            />

            {/* Projects List */}
            <SectionHeader title={`ORBITING PROJECTS (${pgmNodes.length})`} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {pgmNodes.map(node => (
                    <div
                        key={node.project.id}
                        onClick={() => setSelectedNodeId(node.project.id)}
                        style={{
                            padding: '8px 10px',
                            background: 'rgba(255,255,255,0.04)',
                            borderRadius: 4,
                            cursor: 'pointer',
                            borderLeft: `3px solid ${ragColour(node.project.ragOverall)}`,
                            transition: 'background 0.2s',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#e0e8f0' }}>{node.project.shortName}</span>
                            <span style={{ fontSize: 10, color: ragColour(node.project.ragOverall) }}>{node.project.ragOverall}</span>
                        </div>
                        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {node.project.fullName}
                        </div>
                    </div>
                ))}
            </div>

            {/* Bottom spacer */}
            <div style={{ height: 24 }} />
        </motion.div>
    )
}
