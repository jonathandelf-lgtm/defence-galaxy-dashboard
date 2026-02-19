import React from 'react'
import { AnimatePresence } from 'framer-motion'
import './engine/ensemble'  // trigger validation console output on startup
import GalaxyScene from './scene/GalaxyScene'
import TimelineSlider from './panels/TimelineSlider'
import NodeDetailPanel from './panels/NodeDetailPanel'
import SupplierDetailPanel from './panels/SupplierDetailPanel'
import FilterHUD from './panels/FilterHUD'
import AIQueryPanel from './panels/AIQueryPanel'
import { galaxyGraph } from './data/assembler'
import { useGalaxyState } from './hooks/useGalaxyState'

export default function App() {
  const { selectedNodeId, aiPanelOpen, setAiPanelOpen } = useGalaxyState()

  // Determine what is selected: project node or supplier
  const isSupplierSelected = selectedNodeId
    ? galaxyGraph.suppliers.some(s => s.id === selectedNodeId)
    : false
  const isProjectSelected = selectedNodeId && !isSupplierSelected

  // Close AI panel when project deselected
  React.useEffect(() => {
    if (!isProjectSelected) {
      setAiPanelOpen(false)
    }
  }, [isProjectSelected, setAiPanelOpen])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: '#05080f' }}>
      {/* Main 3D scene — fills the entire viewport */}
      <GalaxyScene />

      {/* Filter HUD — top left */}
      <FilterHUD />

      {/* Detail panels — slide in from right */}
      <AnimatePresence mode="wait">
        {isProjectSelected  && <NodeDetailPanel key={selectedNodeId ?? 'node'} />}
        {isSupplierSelected && <SupplierDetailPanel key={selectedNodeId ?? 'supplier'} />}
      </AnimatePresence>

      {/* AI Query Panel — overlays NodeDetailPanel when open */}
      <AnimatePresence>
        {isProjectSelected && aiPanelOpen && (
          <AIQueryPanel onClose={() => setAiPanelOpen(false)} />
        )}
      </AnimatePresence>

      {/* Timeline slider — fixed bottom */}
      <TimelineSlider />
    </div>
  )
}
