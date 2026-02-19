// ============================================================
// SUPPLIER DETAIL PANEL — Right-side panel for supplier nodes
// Slides in from the right when a supplier octahedron is clicked.
// Shows: identity, financial health, performance metrics,
// geopolitical risk, linked projects.
// ============================================================

import { motion } from 'framer-motion'
import { galaxyGraph } from '../data/assembler'
import { useGalaxyState } from '../hooks/useGalaxyState'
import type { RAGStatus } from '../data/types'

const PANEL_WIDTH = 380

function ragColour(rag: RAGStatus | string): string {
  if (rag === 'GREEN') return '#00ff88'
  if (rag === 'RED')   return '#ff3355'
  return '#ffaa00'
}

function riskColour(risk: string): string {
  if (risk === 'LOW')  return '#00ff88'
  if (risk === 'HIGH') return '#ff3355'
  return '#ffaa00'
}

// Styled sub-components
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 9, fontWeight: 700, letterSpacing: '0.12em',
      color: '#556688', textTransform: 'uppercase', marginTop: 18, marginBottom: 6,
      borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: 4,
    }}>
      {children}
    </div>
  )
}

function MetricRow({ label, value, colour, unit = '' }: {
  label: string; value: string | number; colour?: string; unit?: string
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
      <span style={{ color: '#778899', fontSize: 11 }}>{label}</span>
      <span style={{ color: colour ?? '#ccd', fontSize: 12, fontWeight: 600, fontFamily: 'monospace' }}>
        {value}{unit}
      </span>
    </div>
  )
}

function Badge({ label, colour }: { label: string; colour: string }) {
  return (
    <span style={{
      display: 'inline-block', padding: '2px 8px', borderRadius: 4,
      fontSize: 10, fontWeight: 700, background: colour + '28',
      color: colour, border: `1px solid ${colour}55`, marginRight: 4, marginBottom: 4,
    }}>
      {label}
    </span>
  )
}

// Score bar (0–100)
function ScoreBar({ value, colour }: { value: number; colour: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{
        flex: 1, height: 4, background: 'rgba(255,255,255,0.08)',
        borderRadius: 2, overflow: 'hidden',
      }}>
        <div style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          height: '100%', background: colour, borderRadius: 2,
          transition: 'width 0.4s ease',
        }} />
      </div>
      <span style={{ color: colour, fontFamily: 'monospace', fontSize: 11, minWidth: 28 }}>
        {value.toFixed(0)}
      </span>
    </div>
  )
}

export default function SupplierDetailPanel() {
  const { selectedNodeId, setSelectedNodeId } = useGalaxyState()

  // Only render when selection is a supplier
  const sup = selectedNodeId
    ? galaxyGraph.suppliers.find(s => s.id === selectedNodeId)
    : null

  if (!sup) return null

  // Linked project nodes
  const linkedNodes = galaxyGraph.nodes.filter(n => n.project.supplierId === sup.id)
  const ragColMain  = ragColour(sup.ragOverall)

  const perf = sup.performance

  return (
    <motion.div
      key={sup.id}
      initial={{ x: PANEL_WIDTH + 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: PANEL_WIDTH + 20, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 36 }}
      style={{
        position: 'fixed', top: 0, right: 0,
        width: PANEL_WIDTH, height: '100vh',
        background: 'rgba(4,7,14,0.97)',
        borderLeft: `1px solid ${ragColMain}55`,
        overflowY: 'auto', zIndex: 200,
        fontFamily: 'monospace',
        padding: '20px 20px 40px',
        boxSizing: 'border-box',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
        <div>
          <div style={{ color: ragColMain, fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>
            {sup.name}
          </div>
          <div style={{ color: '#556688', fontSize: 10, marginTop: 3 }}>
            {sup.type} · {sup.country}
          </div>
        </div>
        <button
          onClick={() => setSelectedNodeId(null)}
          style={{
            background: 'none', border: '1px solid #334',
            color: '#668', borderRadius: 4, padding: '3px 8px',
            cursor: 'pointer', fontSize: 11,
          }}
        >
          ✕ Close
        </button>
      </div>

      {/* RAG + credit rating badges */}
      <div style={{ marginTop: 10, marginBottom: 4 }}>
        <Badge label={`RAG: ${sup.ragOverall}`} colour={ragColMain} />
        <Badge label={`Credit: ${sup.creditRating}`} colour="#7799cc" />
        <Badge label={`Personnel Risk: ${sup.keyPersonnelRisk}`} colour={riskColour(sup.keyPersonnelRisk)} />
      </div>

      {/* ── Financial Health ── */}
      <SectionTitle>Financial Health</SectionTitle>
      <div style={{ marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ color: '#778899', fontSize: 11 }}>Health Score</span>
          <div style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
            <ScoreBar
              value={sup.financialHealthScore}
              colour={sup.financialHealthScore >= 75 ? '#00ff88' : sup.financialHealthScore >= 50 ? '#ffcc00' : '#ff3366'}
            />
          </div>
        </div>
      </div>
      <MetricRow label="Revenue Growth"   value={`+${sup.revenueGrowth.toFixed(1)}`} unit="%" colour="#88ccaa" />
      <MetricRow label="Operating Margin" value={sup.operatingMargin.toFixed(1)} unit="%" colour="#88ccaa" />
      <MetricRow label="Debt / Equity"    value={sup.debtToEquity.toFixed(2)}
        colour={sup.debtToEquity > 1.5 ? '#ff3366' : sup.debtToEquity > 0.8 ? '#ffcc00' : '#00ff88'}
      />

      {sup.financialAlert && (
        <div style={{
          marginTop: 8, padding: '7px 10px',
          background: '#ffaa0015', border: '1px solid #ffaa0055',
          borderRadius: 5, fontSize: 10, color: '#ffcc88', lineHeight: 1.4,
        }}>
          ⚠ {sup.financialAlert}
        </div>
      )}

      {/* ── Performance ── */}
      <SectionTitle>Performance · {perf.reportingPeriod}</SectionTitle>
      <MetricRow label="Delivery On Time" value={perf.deliveryOnTime.toFixed(1)} unit="%"
        colour={perf.deliveryOnTime >= 85 ? '#00ff88' : perf.deliveryOnTime >= 70 ? '#ffcc00' : '#ff3366'}
      />
      <MetricRow label="Quality Score" value={perf.qualityScore.toFixed(1)} unit="%"
        colour={perf.qualityScore >= 85 ? '#00ff88' : perf.qualityScore >= 70 ? '#ffcc00' : '#ff3366'}
      />
      <MetricRow label="Defect Rate"   value={perf.defectRate.toFixed(1)} unit="%"
        colour={perf.defectRate <= 3 ? '#00ff88' : perf.defectRate <= 7 ? '#ffcc00' : '#ff3366'}
      />
      <MetricRow label="Responsiveness" value={perf.responsiveness.toFixed(1)} unit="%"
        colour={perf.responsiveness >= 88 ? '#00ff88' : perf.responsiveness >= 75 ? '#ffcc00' : '#ff3366'}
      />

      {/* ── Geopolitical Risk ── */}
      {(sup.geopoliticalRiskScore > 0 || (sup.geopoliticalRiskFactors?.length ?? 0) > 0) && (
        <>
          <SectionTitle>Geopolitical Risk</SectionTitle>
          <MetricRow
            label="Risk Score"
            value={`${sup.geopoliticalRiskScore} / 10`}
            colour={sup.geopoliticalRiskScore >= 7 ? '#ff3366' : sup.geopoliticalRiskScore >= 4 ? '#ffcc00' : '#00ff88'}
          />
          {sup.geopoliticalAlert && (
            <div style={{
              marginTop: 6, padding: '7px 10px',
              background: '#ff336620', border: '1px solid #ff336655',
              borderRadius: 5, fontSize: 10, color: '#ffaaaa', lineHeight: 1.5,
            }}>
              ⚠ {sup.geopoliticalAlert}
            </div>
          )}
          {(sup.geopoliticalRiskFactors?.length ?? 0) > 0 && (
            <ul style={{ margin: '8px 0 0 0', padding: '0 0 0 14px', listStyle: 'disc' }}>
              {sup.geopoliticalRiskFactors.map((f, i) => (
                <li key={i} style={{ color: '#aab', fontSize: 10, marginBottom: 3, lineHeight: 1.4 }}>{f}</li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* ── Linked Projects ── */}
      <SectionTitle>Linked Projects ({linkedNodes.length})</SectionTitle>
      {linkedNodes.length === 0 && (
        <div style={{ color: '#446', fontSize: 11 }}>No projects linked in current dataset.</div>
      )}
      {linkedNodes.map(n => {
        const rc = ragColour(n.project.ragOverall)
        const prog = galaxyGraph.programmes.find(p => p.id === n.project.programmeId)
        return (
          <div
            key={n.project.id}
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '5px 8px', marginBottom: 3,
              background: 'rgba(255,255,255,0.03)',
              border: `1px solid ${rc}33`,
              borderRadius: 4, cursor: 'pointer',
            }}
            onClick={() => useGalaxyState.getState().setSelectedNodeId(n.project.id)}
          >
            <div>
              <div style={{ color: rc, fontSize: 11, fontWeight: 600 }}>{n.project.shortName}</div>
              {prog && <div style={{ color: '#556', fontSize: 9 }}>{prog.title}</div>}
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{
                fontSize: 9, padding: '1px 5px', borderRadius: 3,
                background: rc + '22', color: rc, border: `1px solid ${rc}44`,
              }}>
                {n.project.cadmidPhase}
              </span>
              <span style={{ color: '#445', fontSize: 9 }}>£{n.project.budget.toFixed(0)}M</span>
            </div>
          </div>
        )
      })}
    </motion.div>
  )
}
