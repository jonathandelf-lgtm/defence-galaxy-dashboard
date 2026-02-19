// ============================================================
// TIMELINE SLIDER — Temporal navigation control
// Range: 24 months before today → 24 months after today
// Centre = today = 'present', Left = 'past', Right = 'future'
// ============================================================

import React, { useRef, useEffect, useCallback } from 'react'
import { useGalaxyState } from '../hooks/useGalaxyState'

// Generate array of month strings around today
function generateMonthRange(): string[] {
  const months: string[] = []
  const now = new Date()
  for (let i = -24; i <= 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return months
}

function getViewMode(idx: number, total: number): 'past' | 'present' | 'future' {
  const centre = Math.floor(total / 2)
  if (idx < centre) return 'past'
  if (idx > centre) return 'future'
  return 'present'
}

const MONTHS = generateMonthRange()
const CENTRE = 24  // index of "today"

export default function TimelineSlider() {
  const { currentMonth, viewMode, percentile, isPlaying, setCurrentMonth, setViewMode, setPercentile, setIsPlaying } = useGalaxyState()
  const playIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const currentIdx = MONTHS.indexOf(currentMonth)
  const idx = currentIdx === -1 ? CENTRE : currentIdx

  const handleChange = useCallback((newIdx: number) => {
    const clamped = Math.max(0, Math.min(MONTHS.length - 1, newIdx))
    setCurrentMonth(MONTHS[clamped])
    setViewMode(getViewMode(clamped, MONTHS.length))
  }, [setCurrentMonth, setViewMode])

  // Play/pause logic
  useEffect(() => {
    if (isPlaying) {
      playIntervalRef.current = setInterval(() => {
        const current = MONTHS.indexOf(useGalaxyState.getState().currentMonth)
        const next = current + 1
        if (next >= MONTHS.length) {
          setIsPlaying(false)
        } else {
          handleChange(next)
        }
      }, 1000)
    } else {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current)
    }
    return () => { if (playIntervalRef.current) clearInterval(playIntervalRef.current) }
  }, [isPlaying, handleChange, setIsPlaying])

  const modeLabel = viewMode === 'past' ? 'ACTUAL' : viewMode === 'future' ? `P${percentile} FORECAST` : 'PRESENT'
  const modeColour = viewMode === 'future' ? '#ffaa00' : viewMode === 'past' ? '#0088ff' : '#00ff88'

  return (
    <div style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      height: 72,
      background: 'rgba(5,8,15,0.85)',
      borderTop: '1px solid rgba(255,255,255,0.1)',
      display: 'flex',
      alignItems: 'center',
      padding: '0 24px',
      gap: 16,
      zIndex: 100,
      backdropFilter: 'blur(8px)',
    }}>
      {/* Play/Pause button */}
      <button
        onClick={() => setIsPlaying(!isPlaying)}
        style={{
          background: 'none',
          border: '1px solid rgba(255,255,255,0.2)',
          color: isPlaying ? '#ffaa00' : '#00ff88',
          fontSize: 18,
          width: 36,
          height: 36,
          borderRadius: 4,
          cursor: 'pointer',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isPlaying ? '⏸' : '▶'}
      </button>

      {/* Month label */}
      <div style={{ flexShrink: 0, textAlign: 'right', minWidth: 120 }}>
        <div style={{ color: modeColour, fontSize: 13, fontWeight: 700 }}>
          {currentMonth}
        </div>
        <div style={{ color: modeColour, fontSize: 10, opacity: 0.8 }}>
          {modeLabel}
        </div>
      </div>

      {/* Slider track */}
      <div style={{ flex: 1, position: 'relative', padding: '0 8px' }}>
        {/* Centre marker (today) */}
        <div style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: 2,
          height: 20,
          background: '#00ff88',
          opacity: 0.5,
          pointerEvents: 'none',
          zIndex: 1,
        }} />
        <input
          type="range"
          min={0}
          max={MONTHS.length - 1}
          value={idx}
          onChange={e => handleChange(Number(e.target.value))}
          style={{
            width: '100%',
            appearance: 'none',
            WebkitAppearance: 'none',
            height: 4,
            borderRadius: 2,
            background: `linear-gradient(to right, #0088ff ${(idx / (MONTHS.length - 1)) * 100}%, #333 ${(idx / (MONTHS.length - 1)) * 100}%)`,
            cursor: 'pointer',
            outline: 'none',
          }}
        />
      </div>

      {/* Percentile toggles (future mode only) */}
      {viewMode === 'future' && (
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          {([50, 80, 90] as const).map(p => (
            <button
              key={p}
              onClick={() => setPercentile(p)}
              style={{
                background: percentile === p ? '#ffaa00' : 'rgba(255,170,0,0.1)',
                border: '1px solid #ffaa00',
                color: percentile === p ? '#05080f' : '#ffaa00',
                fontSize: 11,
                fontWeight: 700,
                padding: '4px 8px',
                borderRadius: 4,
                cursor: 'pointer',
              }}
            >
              P{p}
            </button>
          ))}
        </div>
      )}

      {/* Past/Future labels */}
      <div style={{ color: '#0088ff', fontSize: 10, opacity: 0.6, flexShrink: 0 }}>◀ PAST</div>
      <div style={{ color: '#ffaa00', fontSize: 10, opacity: 0.6, flexShrink: 0 }}>FUTURE ▶</div>
    </div>
  )
}
