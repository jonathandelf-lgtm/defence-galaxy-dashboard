// ============================================================
// FILTER HUD — Collapsible top-left filter overlay
// Sections: RAG · Business Case · Review Notes · Strategic Obj
//           CADMID Phase · Programme ·
//           Supplier Nodes · Radial Gauge Arcs · Relationship Lines · Node Labels
// ============================================================

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { galaxyGraph } from '../data/assembler'
import { useGalaxyState } from '../hooks/useGalaxyState'
import { EDGE_TYPE_LABELS, type EdgeType } from '../scene/EdgeLines'
import type { LabelLevel } from '../scene/NodeLabels'
import { nodePassesFilters } from '../scene/RadialGauge'
import type { GaugeArc } from '../hooks/useGalaxyState'

const CADMID_PHASES  = ['Concept', 'Assessment', 'Demonstration', 'Manufacture', 'In-Service']
const ALL_EDGE_TYPES = Object.keys(EDGE_TYPE_LABELS) as EdgeType[]

const LABEL_LEVELS: Array<{ value: LabelLevel; label: string }> = [
  { value: 'none',      label: 'None' },
  { value: 'so',        label: 'Objectives' },
  { value: 'programme', label: 'Programmes' },
  { value: 'project',   label: 'Projects' },
]

const GAUGE_ARC_DEFS: Array<{ arc: GaugeArc; label: string; colour: string }> = [
  { arc: 'cpi',  label: 'CPI (Cost)',     colour: '#1a7a45' },
  { arc: 'spi',  label: 'SPI (Schedule)', colour: '#8a5a00' },
  { arc: 'risk', label: 'Risk exposure',  colour: '#8a1a28' },
]

const EDGE_COLOUR: Record<EdgeType, string> = {
  supplier:      '#c0c8d8',
  programme:     '#6688aa',
  risk_high:     '#ff6600',
  business_case: '#ff3355',
}

// ── Small helpers ────────────────────────────────────────────
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 9, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.35)',
      marginBottom: 5, marginTop: 11, fontWeight: 700, textTransform: 'uppercase',
    }}>{children}</div>
  )
}

function ToggleBtn({ active, label, colour, onClick }: {
  active: boolean; label: string; colour: string; onClick: () => void
}) {
  return (
    <button onClick={onClick} style={{
      background:   active ? colour : 'transparent',
      border:       `1px solid ${colour}`,
      color:        active ? '#05080f' : colour,
      fontSize: 10, fontWeight: 700,
      padding: '3px 7px', borderRadius: 4,
      cursor: 'pointer', transition: 'all 0.15s',
      whiteSpace: 'nowrap',
    }}>{label}</button>
  )
}

function CheckRow({ checked, label, colour, onChange }: {
  checked: boolean; label: string; colour?: string; onChange: () => void
}) {
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: 7,
      marginBottom: 4, cursor: 'pointer', fontSize: 10,
    }}>
      <input
        type="checkbox" checked={checked} onChange={onChange}
        style={{ accentColor: colour ?? '#00ff88', width: 11, height: 11 }}
      />
      {colour && (
        <span style={{
          width: 8, height: 8, borderRadius: '50%',
          background: colour, flexShrink: 0, display: 'inline-block',
        }} />
      )}
      <span style={{ color: '#bbb' }}>{label}</span>
    </label>
  )
}

// Scrollable collapsible sub-section for long lists (programmes)
function CollapsibleList({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'rgba(255,255,255,0.5)', fontSize: 9,
          letterSpacing: '0.1em', fontWeight: 700, textTransform: 'uppercase',
          display: 'flex', alignItems: 'center', gap: 5,
          padding: 0, marginTop: 11, marginBottom: 5,
        }}
      >
        <span style={{ opacity: 0.5 }}>{open ? '▾' : '▸'}</span>
        {title}
      </button>
      {open && (
        <div style={{ maxHeight: 130, overflowY: 'auto', paddingRight: 4 }}>
          {children}
        </div>
      )}
    </div>
  )
}

export default function FilterHUD() {
  const [expanded, setExpanded] = useState(false)

  const {
    activeFilters, setActiveFilters,
    toggleEdgeType, setLabelLevel, toggleGaugeArc,
  } = useGalaxyState()

  const {
    ragFilter, breachFilter, reviewNoteActive,
    soFilter, phaseFilter, programmeFilter,
    supplierFilter,
    visibleEdgeTypes, labelLevel, gaugeArcs,
  } = activeFilters

  const { strategicObjectives, programmes, nodes, suppliers } = galaxyGraph

  // Live count
  const visibleCount = nodes.filter(node => nodePassesFilters(node, {
    ragFilter, breachFilter, reviewNoteActive,
    soFilter, phaseFilter, programmeFilter, hrLevelFilter: [],
  })).length

  // ── Toggle helpers ────────────────────────────────────────
  const toggleSO = (soId: string) => {
    if (soFilter.length === 0) {
      setActiveFilters({ soFilter: strategicObjectives.filter(s => s.id !== soId).map(s => s.id) })
    } else {
      const next = soFilter.includes(soId)
        ? soFilter.filter(s => s !== soId)
        : [...soFilter, soId]
      setActiveFilters({ soFilter: next.length === strategicObjectives.length ? [] : next })
    }
  }

  const togglePhase = (phase: string) => {
    if (phaseFilter.length === 0) {
      setActiveFilters({ phaseFilter: CADMID_PHASES.filter(p => p !== phase) })
    } else {
      const next = phaseFilter.includes(phase)
        ? phaseFilter.filter(p => p !== phase)
        : [...phaseFilter, phase]
      setActiveFilters({ phaseFilter: next.length === CADMID_PHASES.length ? [] : next })
    }
  }

  const toggleProgramme = (pgmId: string) => {
    if (programmeFilter.length === 0) {
      setActiveFilters({ programmeFilter: programmes.filter(p => p.id !== pgmId).map(p => p.id) })
    } else {
      const next = programmeFilter.includes(pgmId)
        ? programmeFilter.filter(p => p !== pgmId)
        : [...programmeFilter, pgmId]
      setActiveFilters({ programmeFilter: next.length === programmes.length ? [] : next })
    }
  }

  const toggleSupplier = (supId: string) => {
    if (supplierFilter.length === 0) {
      // All currently visible — deselect this one by listing all others
      setActiveFilters({ supplierFilter: suppliers.filter(s => s.id !== supId).map(s => s.id) })
    } else {
      const next = supplierFilter.includes(supId)
        ? supplierFilter.filter(s => s !== supId)
        : [...supplierFilter, supId]
      // If all selected again, collapse back to empty (= all)
      setActiveFilters({ supplierFilter: next.length === suppliers.length ? [] : next })
    }
  }

  return (
    <div style={{ position: 'fixed', top: 16, left: 16, zIndex: 300, fontFamily: 'monospace' }}>
      {/* Toggle button */}
      <button
        onClick={() => setExpanded(e => !e)}
        title="Filters & Layers"
        style={{
          background: 'rgba(5,8,15,0.88)',
          border: '1px solid rgba(255,255,255,0.18)',
          color: '#e0e8f0',
          fontSize: 18, width: 40, height: 40,
          borderRadius: 6, cursor: 'pointer',
          backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >☰</button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, x: -20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0,   scale: 1    }}
            exit={{    opacity: 0, x: -20, scale: 0.95 }}
            transition={{ duration: 0.18 }}
            style={{
              marginTop: 8, width: 270,
              background: 'rgba(5,8,15,0.92)',
              border: '1px solid rgba(255,255,255,0.13)',
              borderRadius: 8, padding: '12px 14px',
              backdropFilter: 'blur(14px)',
              color: '#e0e8f0', fontSize: 11,
              maxHeight: 'calc(100vh - 160px)',
              overflowY: 'auto',
            }}
          >

            {/* ── RAG STATUS ────────────────────────────────── */}
            <SectionTitle>RAG Status</SectionTitle>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <ToggleBtn active={ragFilter==='all'}        label="ALL"       colour="#e0e8f0" onClick={() => setActiveFilters({ ragFilter: 'all' })} />
              <ToggleBtn active={ragFilter==='amber_plus'} label="AMBER+"    colour="#ffaa00" onClick={() => setActiveFilters({ ragFilter: 'amber_plus' })} />
              <ToggleBtn active={ragFilter==='red_only'}   label="RED ONLY"  colour="#ff3355" onClick={() => setActiveFilters({ ragFilter: 'red_only' })} />
            </div>

            {/* ── BUSINESS CASE ─────────────────────────────── */}
            <SectionTitle>Business Case</SectionTitle>
            <ToggleBtn
              active={breachFilter==='warning_plus'}
              label="Breach warnings only"
              colour="#ff8800"
              onClick={() => setActiveFilters({ breachFilter: breachFilter==='warning_plus' ? 'all' : 'warning_plus' })}
            />

            {/* ── REVIEW NOTES ──────────────────────────────── */}
            <SectionTitle>Review Notes</SectionTitle>
            <ToggleBtn
              active={reviewNoteActive}
              label="Active Review Notes only"
              colour="#ffaa00"
              onClick={() => setActiveFilters({ reviewNoteActive: !reviewNoteActive })}
            />

            {/* ── STRATEGIC OBJECTIVE ───────────────────────── */}
            <SectionTitle>Strategic Objective</SectionTitle>
            {strategicObjectives.map(so => (
              <CheckRow
                key={so.id}
                label={so.title}
                checked={soFilter.length === 0 || soFilter.includes(so.id)}
                onChange={() => toggleSO(so.id)}
              />
            ))}

            {/* ── PROGRAMME (collapsible — 15 items) ───────── */}
            <CollapsibleList title="Programme">
              {programmes.map(pgm => (
                <CheckRow
                  key={pgm.id}
                  label={pgm.title}
                  checked={programmeFilter.length === 0 || programmeFilter.includes(pgm.id)}
                  onChange={() => toggleProgramme(pgm.id)}
                />
              ))}
            </CollapsibleList>

            {/* ── CADMID PHASE ──────────────────────────────── */}
            <SectionTitle>CADMID Phase</SectionTitle>
            {CADMID_PHASES.map(phase => (
              <CheckRow
                key={phase}
                label={phase}
                checked={phaseFilter.length === 0 || phaseFilter.includes(phase)}
                onChange={() => togglePhase(phase)}
              />
            ))}

            {/* ── SUPPLIER NODES ────────────────────────────── */}
            <SectionTitle>Supplier Nodes</SectionTitle>
            <div style={{ marginBottom: 6 }}>
              <ToggleBtn
                active={activeFilters.showSuppliers}
                label="Show Supplier nodes"
                colour="#c0c8d8"
                onClick={() => setActiveFilters({
                  showSuppliers: !activeFilters.showSuppliers,
                  // Clearing supplier filter when hiding all, so state is clean on re-enable
                  supplierFilter: !activeFilters.showSuppliers ? [] : supplierFilter,
                })}
              />
            </div>
            {activeFilters.showSuppliers && (
              <CollapsibleList title="Filter by Supplier">
                {suppliers.map(sup => {
                  const supRagColour =
                    sup.ragOverall === 'GREEN' ? '#00ff88' :
                    sup.ragOverall === 'RED'   ? '#ff3355' : '#ffaa00'
                  const typeShort =
                    sup.type === 'Prime Contractor'    ? 'Prime' :
                    sup.type === 'Specialist Contractor' ? 'Specialist' : 'SME'
                  return (
                    <CheckRow
                      key={sup.id}
                      label={`${sup.name} · ${typeShort}`}
                      colour={supRagColour}
                      checked={supplierFilter.length === 0 || supplierFilter.includes(sup.id)}
                      onChange={() => toggleSupplier(sup.id)}
                    />
                  )
                })}
              </CollapsibleList>
            )}

            {/* ── RADIAL GAUGE ARCS ─────────────────────────── */}
            <SectionTitle>Radial Gauge Arcs</SectionTitle>
            {GAUGE_ARC_DEFS.map(({ arc, label, colour }) => (
              <CheckRow
                key={arc}
                label={label}
                colour={colour}
                checked={gaugeArcs.has(arc)}
                onChange={() => toggleGaugeArc(arc)}
              />
            ))}

            {/* ── RELATIONSHIP LINES ────────────────────────── */}
            <SectionTitle>Relationship Lines</SectionTitle>
            {ALL_EDGE_TYPES.map(type => (
              <CheckRow
                key={type}
                label={EDGE_TYPE_LABELS[type]}
                colour={EDGE_COLOUR[type]}
                checked={visibleEdgeTypes.has(type)}
                onChange={() => toggleEdgeType(type)}
              />
            ))}

            {/* ── NODE LABELS ───────────────────────────────── */}
            <SectionTitle>Node Labels</SectionTitle>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {LABEL_LEVELS.map(({ value, label }) => (
                <ToggleBtn
                  key={value}
                  active={labelLevel === value}
                  label={label}
                  colour="#0088ff"
                  onClick={() => setLabelLevel(value)}
                />
              ))}
            </div>

            {/* ── LIVE COUNT ────────────────────────────────── */}
            <div style={{
              borderTop: '1px solid rgba(255,255,255,0.08)',
              marginTop: 12, paddingTop: 10,
              fontSize: 11, color: 'rgba(255,255,255,0.45)',
              textAlign: 'center',
            }}>
              <span style={{ color: '#00ff88', fontWeight: 700 }}>{visibleCount}</span>
              {' '}of {nodes.length} projects visible
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
