// ============================================================
// NODE DETAIL PANEL — Right-side info panel
// Slides in from right when a node is selected.
// Shows: Business Case, Performance, Ensemble Forecast,
// Top Risks, Milestones, Assurance (Reconciler).
// ============================================================

import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer
} from 'recharts'
import { galaxyGraph } from '../data/assembler'
import { ensembleForecast } from '../engine/ensemble'
import { useGalaxyState } from '../hooks/useGalaxyState'
import type { BreachStatus, ReviewNoteStatus, RAGStatus } from '../data/types'

const AI_PANEL_WIDTH    = 420  // must match AIQueryPanel's PANEL_WIDTH
const PANEL_WIDTH_WITH_AI = AI_PANEL_WIDTH  // x-offset when AI panel is open

const PANEL_WIDTH = 380

// Colour helpers
function ragColour(rag: RAGStatus | string): string {
  if (rag === 'GREEN') return '#00ff88'
  if (rag === 'RED') return '#ff3355'
  return '#ffaa00'
}

function headroomColour(pct: number): string {
  if (pct < 0) return '#ff3355'
  if (pct < 5) return '#ffaa00'
  if (pct > 15) return '#00ff88'
  return '#ffaa00'
}

function breachColour(status: BreachStatus): string {
  const map: Record<BreachStatus, string> = {
    COMFORTABLE:       '#00ff88',
    WATCH:             '#0088ff',
    WARNING:           '#ffaa00',
    BREACHED:          '#ff8800',
    BREACHED_MATERIAL: '#ff3355',
  }
  return map[status] ?? '#aaa'
}

function cpiColour(cpi: number): string {
  if (cpi >= 0.95) return '#00ff88'
  if (cpi >= 0.85) return '#ffaa00'
  return '#ff3355'
}

// Badge component
function Badge({ label, colour }: { label: string; colour: string }) {
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
      border: `1px solid ${colour}`,
      color: colour,
      letterSpacing: '0.05em',
    }}>
      {label}
    </span>
  )
}

// Section header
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

// Row display
function DataRow({ label, value, valueColour }: { label: string; value: React.ReactNode; valueColour?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12 }}>
      <span style={{ color: 'rgba(255,255,255,0.5)' }}>{label}</span>
      <span style={{ color: valueColour ?? '#e0e8f0', fontWeight: 600 }}>{value}</span>
    </div>
  )
}

export default function NodeDetailPanel() {
  const { selectedNodeId, setSelectedNodeId, ensembleWeights, aiPanelOpen, setAiPanelOpen } = useGalaxyState()

  const node = useMemo(() =>
    galaxyGraph.nodes.find(n => n.project.id === selectedNodeId) ?? null,
    [selectedNodeId]
  )

  const programme = useMemo(() =>
    node ? galaxyGraph.programmes.find(p => p.id === node.project.programmeId) : null,
    [node]
  )

  const so = useMemo(() =>
    node ? galaxyGraph.strategicObjectives.find(s => s.id === node.project.strategicObjectiveId) : null,
    [node]
  )

  // Ensemble forecast data for chart
  const forecast = useMemo(() => {
    if (!node) return null
    return ensembleForecast(node.project.id, 12, ensembleWeights)
  }, [node, ensembleWeights])

  const forecastChartData = useMemo(() => {
    if (!forecast || !node?.forecast) return []
    const labels = galaxyGraph.forecastsMeta.forecastLabels
    return forecast.p50.map((v, i) => ({
      month: labels[i]?.slice(2) ?? `+${i + 1}`,
      p50: Math.round(v * 100) / 100,
      p80: Math.round((forecast.p80[i]) * 100) / 100,
      p90: Math.round((forecast.p90[i]) * 100) / 100,
    }))
  }, [forecast, node])

  // Top 3 risks by preScore
  const topRisks = useMemo(() =>
    node ? [...node.risks].sort((a, b) => b.preScore - a.preScore).slice(0, 3) : [],
    [node]
  )

  // Next 3 upcoming milestones by forecastDate
  const upcomingMilestones = useMemo(() => {
    if (!node) return []
    return [...node.milestones]
      .filter(m => m.status !== 'Missed')
      .sort((a, b) => a.forecastDate.localeCompare(b.forecastDate))
      .slice(0, 3)
  }, [node])

  const bc = node?.businessCase
  const rec = node?.reconciler
  const fin = node?.financial

  // Check for watermelon (reported ≠ calculated)
  const watermelonFlags = rec?.flags?.filter(f => f.type === 'UNDERREPORTING') ?? []
  const hasWatermelon = watermelonFlags.length > 0

  if (!node) return null

  return (
    <motion.div
      initial={{ x: PANEL_WIDTH, opacity: 0 }}
      animate={{ x: aiPanelOpen ? PANEL_WIDTH_WITH_AI : 0, opacity: 1 }}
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
        zIndex: 200,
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

        {/* ── SECTION 1 — Header ───────────────────────────── */}
        <div style={{ paddingRight: 30 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: ragColour(node.project.ragOverall), marginBottom: 4, lineHeight: 1.3 }}>
            {node.project.fullName}
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginBottom: 8 }}>
            {programme?.title ?? node.project.programmeId} · {so?.title ?? node.project.strategicObjectiveId}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <Badge label={node.project.cadmidPhase} colour="#0088ff" />
            <Badge label={node.project.contractType} colour="rgba(255,255,255,0.3)" />
            <Badge label={node.project.ragOverall} colour={ragColour(node.project.ragOverall)} />
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', lineHeight: 1.7 }}>
            <div>SRO: <span style={{ color: '#ccc' }}>{node.project.sro}</span></div>
            <div>PM: <span style={{ color: '#ccc' }}>{node.project.projectManager}</span></div>
          </div>
        </div>

        {/* ── SECTION 2 — Business Case ────────────────────── */}
        {bc && (
          <>
            <SectionHeader title="BUSINESS CASE" />
            <DataRow label="Approved Ceiling" value={`£${bc.approvedCostCeilingM.toFixed(1)}M`} />
            <DataRow label="Current EAC" value={`£${bc.currentEacM.toFixed(1)}M`} />
            <DataRow
              label="Headroom"
              value={`£${bc.headroomM.toFixed(1)}M (${bc.headroomPct.toFixed(1)}%)`}
              valueColour={headroomColour(bc.headroomPct)}
            />

            <div style={{ marginTop: 8, marginBottom: 8 }}>
              <Badge label={bc.breachStatus.replace('_', ' ')} colour={breachColour(bc.breachStatus)} />
            </div>

            {/* Review Note — IN_PREPARATION or SUBMITTED */}
            {(bc.reviewNoteStatus === 'IN_PREPARATION' || bc.reviewNoteStatus === 'SUBMITTED') && (
              <div style={{
                border: `1px solid ${bc.reviewNoteStatus === 'SUBMITTED' ? '#ff8800' : '#ffaa00'}`,
                borderRadius: 6,
                padding: '10px 12px',
                marginTop: 8,
                background: 'rgba(255,136,0,0.06)',
              }}>
                <div style={{ fontWeight: 700, color: '#ffaa00', fontSize: 12, marginBottom: 4 }}>
                  ⚠ REVIEW NOTE — {bc.reviewNoteStatus.replace('_', ' ')}
                </div>
                {bc.reviewNoteValueM !== null && (
                  <DataRow label="Value" value={`£${bc.reviewNoteValueM.toFixed(1)}M`} />
                )}
                {bc.reviewNoteReason && (
                  <div style={{ color: '#bbb', fontSize: 11, marginBottom: 4 }}>
                    <span style={{ color: 'rgba(255,255,255,0.4)' }}>Reason: </span>{bc.reviewNoteReason}
                  </div>
                )}
                {bc.reviewNoteTargetApprovalDate && (
                  <DataRow label="Target approval" value={bc.reviewNoteTargetApprovalDate} />
                )}
              </div>
            )}

            {/* Review Note — APPROVED */}
            {bc.reviewNoteStatus === 'APPROVED' && bc.reviewNoteValueM !== null && (
              <div style={{
                border: '1px solid #00ff88',
                borderRadius: 6,
                padding: '8px 12px',
                marginTop: 8,
                background: 'rgba(0,255,136,0.05)',
                color: '#00ff88',
                fontSize: 11,
              }}>
                ✓ Review Note Approved — ceiling uplift of £{bc.reviewNoteValueM.toFixed(1)}M granted
              </div>
            )}
          </>
        )}

        {/* ── SECTION 3 — Performance ──────────────────────── */}
        <SectionHeader title="PERFORMANCE" />
        <DataRow
          label="CPI"
          value={node.project.cpi.toFixed(3)}
          valueColour={cpiColour(node.project.cpi)}
        />
        <DataRow
          label="SPI"
          value={node.project.spi.toFixed(3)}
          valueColour={cpiColour(node.project.spi)}
        />
        <DataRow
          label="Slippage"
          value={`${node.project.slippageDays} days`}
          valueColour={node.project.slippageDays > 90 ? '#ff3355' : node.project.slippageDays > 30 ? '#ffaa00' : '#00ff88'}
        />
        {fin && (
          <DataRow
            label="VAC"
            value={`£${fin.varianceAtCompletion.toFixed(1)}M`}
            valueColour={fin.varianceAtCompletion < 0 ? '#ff3355' : '#00ff88'}
          />
        )}

        {/* ── SECTION 4 — Ensemble Forecast Chart ──────────── */}
        {forecastChartData.length > 0 && (
          <>
            <SectionHeader title="12-MONTH FORECAST (CPI)" />
            <div style={{ height: 150, marginBottom: 8 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecastChartData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="month" tick={{ fill: '#555', fontSize: 9 }} />
                  <YAxis domain={[0.7, 1.1]} tick={{ fill: '#555', fontSize: 9 }} tickCount={5} />
                  <Tooltip
                    contentStyle={{ background: '#05080f', border: '1px solid #333', fontSize: 11 }}
                    labelStyle={{ color: '#aaa' }}
                  />
                  <ReferenceLine y={0.85} stroke="#ff3355" strokeDasharray="4 2" strokeOpacity={0.7} />
                  <ReferenceLine y={0.95} stroke="#ffaa00" strokeDasharray="4 2" strokeOpacity={0.5} />
                  <Area type="monotone" dataKey="p90" stroke="none" fill="#ff3355" fillOpacity={0.15} />
                  <Area type="monotone" dataKey="p80" stroke="none" fill="#ffaa00" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="p50" stroke="#ffffff" fill="none" strokeWidth={1.5} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ── SECTION 5 — Top Risks ────────────────────────── */}
        {topRisks.length > 0 && (
          <>
            <SectionHeader title="TOP RISKS" />
            {topRisks.map(risk => (
              <div key={risk.id} style={{
                marginBottom: 8,
                padding: '8px 10px',
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 4,
                borderLeft: `3px solid ${risk.ragRating === 'High' ? '#ff3355' : risk.ragRating === 'Medium' ? '#ffaa00' : '#00ff88'}`,
              }}>
                <div style={{ fontSize: 11, color: '#ccc', marginBottom: 4, lineHeight: 1.3 }}>
                  {risk.title}
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>
                  <span>Score: <span style={{ color: '#ffaa00' }}>{risk.preScore}</span></span>
                  <span>
                    {risk.trend === 'INCREASING' ? '↑' : risk.trend === 'DECREASING' ? '↓' : '→'} {risk.trend}
                  </span>
                  <Badge label={risk.ragRating} colour={risk.ragRating === 'High' ? '#ff3355' : '#ffaa00'} />
                </div>
              </div>
            ))}
          </>
        )}

        {/* ── SECTION 6 — Milestones ───────────────────────── */}
        {upcomingMilestones.length > 0 && (
          <>
            <SectionHeader title="UPCOMING MILESTONES" />
            {upcomingMilestones.map(ms => (
              <div key={ms.id} style={{
                marginBottom: 8,
                padding: '8px 10px',
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 4,
              }}>
                <div style={{ fontSize: 11, color: '#ccc', marginBottom: 4 }}>{ms.title}</div>
                <div style={{ display: 'flex', gap: 12, fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>
                  <span>Baseline: {ms.baselineDate}</span>
                  <span>Forecast: {ms.forecastDate}</span>
                  {ms.slippageDays !== 0 && (
                    <span style={{ color: ms.slippageDays > 30 ? '#ff3355' : ms.slippageDays > 0 ? '#ffaa00' : '#00ff88' }}>
                      {ms.slippageDays > 0 ? '+' : ''}{ms.slippageDays}d
                    </span>
                  )}
                </div>
              </div>
            ))}
          </>
        )}

        {/* ── SECTION 7 — Assurance / Reconciler ──────────── */}
        {rec && (
          <>
            <SectionHeader title="ASSURANCE" />
            <DataRow
              label="Credibility Score"
              value={`${rec.credibilityScore}/100`}
              valueColour={rec.credibilityScore >= 70 ? '#00ff88' : rec.credibilityScore >= 50 ? '#ffaa00' : '#ff3355'}
            />

            {hasWatermelon && (
              <div style={{
                border: '1px solid #ff3355',
                borderRadius: 6,
                padding: '10px 12px',
                marginTop: 8,
                background: 'rgba(255,51,85,0.06)',
              }}>
                <div style={{ fontWeight: 700, color: '#ff3355', fontSize: 12, marginBottom: 6 }}>
                  ⚠ WATERMELON WARNING
                </div>
                {watermelonFlags.map((flag, i) => (
                  <div key={i} style={{ fontSize: 11, color: '#ff9999', marginBottom: 4 }}>
                    {flag.indicator}: reported{' '}
                    <span style={{ color: ragColour(flag.reported as RAGStatus) }}>{flag.reported}</span>
                    {' — '}calculated{' '}
                    <span style={{ color: ragColour(flag.calculated as RAGStatus) }}>{flag.calculated}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── SECTION 8 — AI Narrative (Why?) ─────────────── */}
        <SectionHeader title="AI ANALYSIS" />
        <button
          onClick={() => setAiPanelOpen(!aiPanelOpen)}
          style={{
            width: '100%',
            padding: '10px 14px',
            background: aiPanelOpen
              ? 'rgba(0,136,255,0.18)'
              : 'rgba(0,136,255,0.08)',
            border: `1px solid ${aiPanelOpen ? 'rgba(0,136,255,0.5)' : 'rgba(0,136,255,0.25)'}`,
            borderRadius: 6,
            color: aiPanelOpen ? '#66aaff' : '#0088ff',
            fontSize: 12,
            fontWeight: 700,
            fontFamily: 'monospace',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            letterSpacing: '0.05em',
            transition: 'background 0.2s, border 0.2s',
          }}
          onMouseEnter={e => {
            if (!aiPanelOpen) e.currentTarget.style.background = 'rgba(0,136,255,0.14)'
          }}
          onMouseLeave={e => {
            if (!aiPanelOpen) e.currentTarget.style.background = 'rgba(0,136,255,0.08)'
          }}
        >
          <span style={{ fontSize: 16 }}>⬡</span>
          {aiPanelOpen ? 'CLOSE AI ANALYST' : 'WHY IS THIS PROJECT AT RISK?'}
        </button>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 6, textAlign: 'center', lineHeight: 1.5 }}>
          AI analyst generates plain-English explanations<br />grounded in project data
        </div>

        {/* Bottom spacer */}
        <div style={{ height: 24 }} />
      </motion.div>
  )
}
