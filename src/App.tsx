import React from 'react'
import { AnimatePresence } from 'framer-motion'
import './engine/ensemble'  // trigger validation console output on startup
import GalaxyScene from './scene/GalaxyScene'
import TimelineSlider from './panels/TimelineSlider'
import NodeDetailPanel from './panels/NodeDetailPanel'
import SupplierDetailPanel from './panels/SupplierDetailPanel'
import ProgrammeDetailPanel from './panels/ProgrammeDetailPanel'
import FilterHUD from './panels/FilterHUD'
import AIQueryPanel from './panels/AIQueryPanel'
import { galaxyGraph } from './data/assembler'
import { useGalaxyState } from './hooks/useGalaxyState'

export default function App() {
  const { selectedNodeId, aiPanelOpen, setAiPanelOpen } = useGalaxyState()

  // Determine what is selected: project node, supplier, or programme
  const isSupplierSelected = selectedNodeId
    ? galaxyGraph.suppliers.some(s => s.id === selectedNodeId)
    : false
  const isProgrammeSelected = selectedNodeId && !isSupplierSelected
    ? galaxyGraph.programmes.some(p => p.id === selectedNodeId)
    : false
  const isProjectSelected = selectedNodeId && !isSupplierSelected && !isProgrammeSelected

  // Close AI panel when project/programme deselected
  React.useEffect(() => {
    if (!isProjectSelected) {
      setAiPanelOpen(false)
    }
  }, [isProjectSelected, setAiPanelOpen])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: '#05080f' }}>
      {/* Main 3D scene — fills the entire viewport */}
      <GalaxyScene />

      {/* UI Overlay Layer — Separated from 3D context to prevent z-fighting */}
      <div id="ui-layer" style={{
        position: 'absolute', inset: 0, zIndex: 10000, pointerEvents: 'none'
      }}>
        <div style={{ pointerEvents: 'auto' }}>
          {/* Filter HUD — top left */}
          <FilterHUD />
        </div>

        <div style={{ pointerEvents: 'auto' }}>
          {/* Detail panels — slide in from right */}
          {/* mode="sync" so panels cross-fade instantly when switching between nodes */}
          <AnimatePresence mode="sync">
            {isProjectSelected && <NodeDetailPanel key={selectedNodeId ?? 'node'} />}
            {isSupplierSelected && <SupplierDetailPanel key={selectedNodeId ?? 'supplier'} />}
            {isProgrammeSelected && <ProgrammeDetailPanel key={selectedNodeId ?? 'programme'} />}
          </AnimatePresence>

          {/* AI Query Panel — overlays NodeDetailPanel when open */}
          <AnimatePresence>
            {isProjectSelected && aiPanelOpen && (
              <AIQueryPanel onClose={() => setAiPanelOpen(false)} />
            )}
          </AnimatePresence>
        </div>

        <div style={{ pointerEvents: 'auto' }}>
          {/* Timeline slider — fixed bottom */}
          <TimelineSlider />
        </div>
      </div>
    </div>
  )
}
