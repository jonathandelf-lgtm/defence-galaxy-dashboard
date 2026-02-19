// ============================================================
// GALAXY STATE — Zustand global store
// ============================================================

import { create } from 'zustand'
import type { EdgeType } from '../scene/EdgeLines'
import type { LabelLevel } from '../scene/NodeLabels'

export type GaugeArc = 'cpi' | 'spi' | 'risk'

export interface ActiveFilters {
  ragFilter:        'all' | 'amber_plus' | 'red_only'
  breachFilter:     'all' | 'warning_plus'
  reviewNoteActive: boolean
  soFilter:         string[]   // empty = all SOs visible
  phaseFilter:      string[]   // empty = all phases visible
  programmeFilter:  string[]   // empty = all programmes visible
  hrLevelFilter:    string[]   // empty = all HR levels visible; else show only nodes with staff at these levels
  supplierFilter:   string[]   // empty = all suppliers visible; else show only listed supplier IDs
  visibleEdgeTypes: Set<EdgeType>
  labelLevel:       LabelLevel
  gaugeArcs:        Set<GaugeArc>  // which radial arcs are shown
  showSuppliers:    boolean        // show/hide supplier octahedra + their edges
}

export interface EnsembleWeights {
  pattern:    number
  monteCarlo: number
  trend:      number
}

export interface GalaxyState {
  selectedNodeId:  string | null
  hoveredNodeId:   string | null
  currentMonth:    string            // 'YYYY-MM'
  viewMode:        'past' | 'present' | 'future'
  percentile:      50 | 80 | 90
  ensembleWeights: EnsembleWeights
  activeFilters:   ActiveFilters
  isPlaying:       boolean
  aiPanelOpen:     boolean           // Phase 8: AI Query Panel visibility

  // Actions
  setSelectedNodeId:  (id: string | null) => void
  setHoveredNodeId:   (id: string | null) => void
  setCurrentMonth:    (month: string) => void
  setViewMode:        (mode: 'past' | 'present' | 'future') => void
  setPercentile:      (p: 50 | 80 | 90) => void
  setEnsembleWeights: (w: EnsembleWeights) => void
  setActiveFilters:   (f: Partial<ActiveFilters>) => void
  setIsPlaying:       (v: boolean) => void
  toggleEdgeType:     (type: EdgeType) => void
  setLabelLevel:      (level: LabelLevel) => void
  toggleGaugeArc:     (arc: GaugeArc) => void
  setAiPanelOpen:     (open: boolean) => void  // Phase 8
}

const today = new Date()
const todayMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`

export const useGalaxyState = create<GalaxyState>((set) => ({
  selectedNodeId:  null,
  hoveredNodeId:   null,
  currentMonth:    todayMonth,
  viewMode:        'present',
  percentile:      50,
  ensembleWeights: { pattern: 0.40, monteCarlo: 0.35, trend: 0.25 },
  activeFilters: {
    ragFilter:        'all',
    breachFilter:     'all',
    reviewNoteActive: false,
    soFilter:         [],
    phaseFilter:      [],
    programmeFilter:  [],
    hrLevelFilter:    [],
    supplierFilter:   [],
    visibleEdgeTypes: new Set<EdgeType>(),   // all off by default — user opts in
    labelLevel:       'so',
    gaugeArcs:        new Set<GaugeArc>(['cpi', 'spi', 'risk']),
    showSuppliers:    true,
  },
  isPlaying: false,
  aiPanelOpen: false,

  setSelectedNodeId:  (id)    => set({ selectedNodeId: id }),
  setHoveredNodeId:   (id)    => set({ hoveredNodeId: id }),
  setCurrentMonth:    (month) => set({ currentMonth: month }),
  setViewMode:        (mode)  => set({ viewMode: mode }),
  setPercentile:      (p)     => set({ percentile: p }),
  setEnsembleWeights: (w)     => set({ ensembleWeights: w }),
  setActiveFilters:   (f)     => set(s => ({ activeFilters: { ...s.activeFilters, ...f } })),
  setIsPlaying:       (v)     => set({ isPlaying: v }),

  toggleEdgeType: (type) => set(s => {
    const next = new Set(s.activeFilters.visibleEdgeTypes)
    next.has(type) ? next.delete(type) : next.add(type)
    return { activeFilters: { ...s.activeFilters, visibleEdgeTypes: next } }
  }),

  setLabelLevel: (level) => set(s => ({
    activeFilters: { ...s.activeFilters, labelLevel: level }
  })),

  toggleGaugeArc: (arc) => set(s => {
    const next = new Set(s.activeFilters.gaugeArcs)
    next.has(arc) ? next.delete(arc) : next.add(arc)
    return { activeFilters: { ...s.activeFilters, gaugeArcs: next } }
  }),

  setAiPanelOpen: (open) => set({ aiPanelOpen: open }),
}))
