import { galaxyGraph } from '../data/assembler'

// ── RAG Colours ───────────────────────────────────────────────
export const RAG_COLOURS = {
    GREEN: '#004422',   // dim forest green
    AMBER: '#443300',   // dim dark amber
    RED: '#440011',     // dim deep red
}

export const RAG_COLOURS_BRIGHT = {
    GREEN: '#00cc66',
    AMBER: '#ffcc00',
    RED: '#ff3366',
}

export const DIM_COLOUR = '#080c10'

export function ragColourHex(rag: string, bright = false): string {
    const map = bright ? RAG_COLOURS_BRIGHT : RAG_COLOURS
    return (map as any)[rag] ?? map.AMBER
}

// ── Scaling ───────────────────────────────────────────────────
export function budgetToRadius(budget: number): number {
    const clamped = Math.max(10, Math.min(2000, budget))
    const t = Math.log(clamped / 10) / Math.log(2000 / 10)
    return 3 + t * 11
}

// ── Filtering ─────────────────────────────────────────────────
export function nodePassesFilters(
    node: (typeof galaxyGraph.nodes)[0],
    filters: {
        ragFilter: string; breachFilter: string; reviewNoteActive: boolean
        soFilter: string[]; phaseFilter: string[]
        programmeFilter: string[]; hrLevelFilter: string[]
    }
): boolean {
    const { ragFilter, breachFilter, reviewNoteActive,
        soFilter, phaseFilter, programmeFilter, hrLevelFilter } = filters

    if (!node || !node.project) return false

    const rag = node.project.ragOverall
    const bc = node.businessCase
    if (ragFilter === 'red_only' && rag !== 'RED') return false
    if (ragFilter === 'amber_plus' && rag === 'GREEN') return false
    if (breachFilter === 'warning_plus') {
        if (!bc || (bc.breachStatus === 'COMFORTABLE' || bc.breachStatus === 'WATCH')) return false
    }
    if (reviewNoteActive) {
        if (!bc || (bc.reviewNoteStatus !== 'IN_PREPARATION' && bc.reviewNoteStatus !== 'SUBMITTED')) return false
    }
    if (soFilter?.length > 0 && !soFilter.includes(node.project.strategicObjectiveId)) return false
    if (phaseFilter?.length > 0 && !phaseFilter.includes(node.project.cadmidPhase)) return false
    if (programmeFilter?.length > 0 && !programmeFilter.includes(node.project.programmeId)) return false
    if (hrLevelFilter?.length > 0) {
        if (!node.hrPersons || !node.hrPersons.some(p => hrLevelFilter.includes(p.level))) return false
    }
    return true
}

// ── Orbital Math (Shared) ─────────────────────────────────────
export function getOrbitalPos(
    initialPos: { x: number; y: number; z: number },
    programmePos: { x: number; y: number; z: number } | undefined,
    elapsedTime: number
): { x: number; y: number; z: number } {
    if (!programmePos) return initialPos

    const dx = initialPos.x - programmePos.x
    const dz = initialPos.z - programmePos.z
    const radiusOrig = Math.sqrt(dx * dx + dz * dz)
    const angleOrig = Math.atan2(dz, dx)
    const orbitSpeed = 0.02 + (radiusOrig * 0.0001)
    const currentAngle = angleOrig + elapsedTime * orbitSpeed

    return {
        x: programmePos.x + radiusOrig * Math.cos(currentAngle),
        y: initialPos.y,
        z: programmePos.z + radiusOrig * Math.sin(currentAngle)
    }
}
