// ============================================================
// AI QUERY PANEL — Phase 8
// Chat-style panel with:
// - Pre-built one-click question buttons
// - Streaming AI narrative response (or rich data fallback)
// - Multi-turn follow-up question support
// - Lessons-learned surfacing
// - Dark space aesthetic matching the rest of the app
// ============================================================

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { galaxyGraph } from '../data/assembler'
import {
  streamNarrative,
  streamFollowUp,
  PREBUILT_QUESTIONS,
  type ChatMessage,
  type NarrativeStreamChunk,
} from '../ai/narrativeEngine'
import { useGalaxyState } from '../hooks/useGalaxyState'

// ────────────────────────────────────────────────────────────
// CONSTANTS
// ────────────────────────────────────────────────────────────

const PANEL_WIDTH = 420

// Lessons relevant to the current node — simple keyword match
// against project category, CADMID phase, and top risk categories
const SAMPLE_LESSONS = [
  {
    id: 'LL-001',
    title: 'Integration testing duration consistently underestimated in Cat A programmes',
    category: 'SCHEDULE',
    source: 'AJAX Armoured Vehicle',
    confidence: 'HIGH',
    recommendation: 'Add 60-day integration test buffer for all Cat A programmes with TRL gaps >2 between prime subsystems.',
  },
  {
    id: 'LL-002',
    title: 'Supplier single-source dependency amplifies programme risk during contract renegotiation',
    category: 'SUPPLIER',
    source: 'Type 45 Destroyer',
    confidence: 'HIGH',
    recommendation: 'Ensure contractual break clauses and alternative sourcing strategies are in place for sole-source suppliers with financial health scores below 65.',
  },
  {
    id: 'LL-003',
    title: 'Scope creep in Demonstration phase leads to TRL gap and cost overrun in Manufacture',
    category: 'SCOPE',
    source: 'Scout SV',
    confidence: 'MEDIUM',
    recommendation: 'Enforce a formal change control board review for all scope changes during the Demonstration phase. Require TRL gate evidence before proceeding to Manufacture.',
  },
  {
    id: 'LL-004',
    title: 'Business case headroom erodes fastest in programmes with fixed-price contracts subject to material cost inflation',
    category: 'COST',
    source: 'Astute Class Submarine',
    confidence: 'HIGH',
    recommendation: 'For FFP/CPIF contracts exceeding 5 years, build a minimum 10% cost risk reserve above the approved ceiling to accommodate material and labour inflation.',
  },
  {
    id: 'LL-005',
    title: 'Gateway reviews frequently delayed when project credibility score falls below 60',
    category: 'GOVERNANCE',
    source: 'Watchkeeper WK450',
    confidence: 'MEDIUM',
    recommendation: 'Prioritise independent assurance deployment (Product 275/255) for any project where the reconciler credibility score drops below 65. Low credibility triggers extended gate preparation timelines.',
  },
]

// ────────────────────────────────────────────────────────────
// MARKDOWN RENDERER (minimal — bold, bullets, horizontal rules)
// ────────────────────────────────────────────────────────────

function renderMarkdown(text: string): React.ReactNode[] {
  return text.split('\n').map((line, i) => {
    // Horizontal rule
    if (line.trim() === '---') {
      return <hr key={i} style={{ borderColor: 'rgba(255,255,255,0.08)', margin: '12px 0' }} />
    }

    // Process bold text within a line
    const parts = line.split(/(\*\*[^*]+\*\*)/g)
    const rendered = parts.map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j} style={{ color: '#e0e8f0', fontWeight: 700 }}>{part.slice(2, -2)}</strong>
      }
      return <span key={j}>{part}</span>
    })

    // Bullet points
    if (line.startsWith('- ') || line.startsWith('• ')) {
      return (
        <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 3 }}>
          <span style={{ color: '#0088ff', flexShrink: 0 }}>▸</span>
          <span>{rendered.map((p, j) => React.cloneElement(p as React.ReactElement, { key: j }))}</span>
        </div>
      )
    }

    // Empty line → spacer
    if (line.trim() === '') {
      return <div key={i} style={{ height: 8 }} />
    }

    // Regular line
    return <div key={i} style={{ marginBottom: 2 }}>{rendered}</div>
  })
}

// ────────────────────────────────────────────────────────────
// SUB-COMPONENTS
// ────────────────────────────────────────────────────────────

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
      marginTop: 16,
    }}>
      {title}
    </div>
  )
}

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '8px 0' }}>
      {[0, 1, 2].map(i => (
        <motion.div
          key={i}
          style={{ width: 6, height: 6, borderRadius: '50%', background: '#0088ff' }}
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginLeft: 4 }}>
        Analysing…
      </span>
    </div>
  )
}

interface LessonCardProps {
  lesson: typeof SAMPLE_LESSONS[0]
}
function LessonCard({ lesson }: LessonCardProps) {
  const [expanded, setExpanded] = useState(false)
  const categoryColour = lesson.category === 'SCHEDULE' ? '#ffaa00'
    : lesson.category === 'COST' ? '#ff8800'
    : lesson.category === 'SUPPLIER' ? '#ff3355'
    : lesson.category === 'GOVERNANCE' ? '#aa44ff'
    : '#0088ff'

  return (
    <div
      onClick={() => setExpanded(e => !e)}
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderLeft: `3px solid ${categoryColour}`,
        borderRadius: 4,
        padding: '8px 10px',
        marginBottom: 6,
        cursor: 'pointer',
      }}
    >
      <div style={{ fontSize: 11, color: '#ccc', lineHeight: 1.3, marginBottom: 4 }}>
        {lesson.title}
      </div>
      <div style={{ display: 'flex', gap: 8, fontSize: 10, color: 'rgba(255,255,255,0.35)' }}>
        <span style={{ color: categoryColour }}>{lesson.category}</span>
        <span>Source: {lesson.source}</span>
        <span style={{ color: lesson.confidence === 'HIGH' ? '#00ff88' : '#ffaa00' }}>
          {lesson.confidence}
        </span>
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ fontSize: 11, color: '#aaa', marginTop: 8, lineHeight: 1.5, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 8 }}>
              <span style={{ color: 'rgba(255,255,255,0.4)' }}>Recommendation: </span>
              {lesson.recommendation}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ────────────────────────────────────────────────────────────

interface AIQueryPanelProps {
  onClose: () => void
}

export default function AIQueryPanel({ onClose }: AIQueryPanelProps) {
  const { selectedNodeId } = useGalaxyState()

  const node = useMemo(() =>
    galaxyGraph.nodes.find(n => n.project.id === selectedNodeId) ?? null,
    [selectedNodeId]
  )

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [streamingText, setStreamingText] = useState<string>('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'chat' | 'lessons'>('chat')

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom when messages update
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streamingText])

  // Handle streaming chunks
  const handleChunk = useCallback((chunk: NarrativeStreamChunk) => {
    if (chunk.type === 'delta' && chunk.text) {
      setStreamingText(prev => prev + chunk.text)
    } else if (chunk.type === 'done') {
      setStreamingText(prev => {
        // Commit streaming text to messages
        if (prev) {
          setMessages(m => [...m, { role: 'assistant', content: prev }])
        }
        return ''
      })
      setIsStreaming(false)
    } else if (chunk.type === 'error') {
      setError(chunk.error ?? 'Unknown error')
      setIsStreaming(false)
      setStreamingText('')
    }
  }, [])

  // Send a question (pre-built or typed)
  const sendQuestion = useCallback(async (question: string) => {
    if (!node || isStreaming || !question.trim()) return
    setError(null)

    const userMsg: ChatMessage = { role: 'user', content: question }
    setMessages(prev => [...prev, userMsg])
    setInputValue('')
    setIsStreaming(true)
    setStreamingText('')

    if (messages.length === 0) {
      // First question: full narrative with context
      await streamNarrative(node, question, handleChunk)
    } else {
      // Follow-up: send conversation history
      await streamFollowUp(node, messages, question, handleChunk)
    }
  }, [node, isStreaming, messages, handleChunk])

  // Handle pre-built question click
  const handlePrebuiltClick = useCallback((prompt: string) => {
    sendQuestion(prompt)
  }, [sendQuestion])

  // Handle textarea submit (Enter without shift)
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendQuestion(inputValue)
    }
  }, [inputValue, sendQuestion])

  // Clear conversation
  const handleClear = useCallback(() => {
    setMessages([])
    setStreamingText('')
    setError(null)
    setIsStreaming(false)
  }, [])

  const hasContent = messages.length > 0 || isStreaming

  if (!node) return null

  const isApiConfigured = !!import.meta.env.VITE_ANTHROPIC_API_KEY

  return (
    <motion.div
      initial={{ x: PANEL_WIDTH, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: PANEL_WIDTH, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 28 }}
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 72,
        width: PANEL_WIDTH,
        background: 'rgba(5,8,15,0.96)',
        borderLeft: '1px solid rgba(0,136,255,0.25)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 300,
        fontFamily: 'monospace',
        fontSize: 12,
        color: '#e0e8f0',
        boxShadow: '-4px 0 24px rgba(0,136,255,0.08)',
      }}
    >
      {/* ── HEADER ────────────────────────────────────────── */}
      <div style={{
        padding: '14px 16px 12px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0088ff', marginBottom: 2 }}>
              ⬡ AI ANALYST
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', lineHeight: 1.3 }}>
              {node.project.shortName} · {node.project.cadmidPhase}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {hasContent && (
              <button
                onClick={handleClear}
                style={{
                  background: 'none',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: 'rgba(255,255,255,0.4)',
                  fontSize: 10,
                  padding: '3px 8px',
                  borderRadius: 3,
                  cursor: 'pointer',
                  letterSpacing: '0.06em',
                }}
              >
                CLEAR
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.4)',
                fontSize: 18,
                cursor: 'pointer',
                padding: 4,
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* API key status indicator */}
        <div style={{
          marginTop: 10,
          padding: '5px 8px',
          borderRadius: 4,
          background: isApiConfigured ? 'rgba(0,255,136,0.06)' : 'rgba(255,170,0,0.06)',
          border: `1px solid ${isApiConfigured ? 'rgba(0,255,136,0.2)' : 'rgba(255,170,0,0.2)'}`,
          fontSize: 10,
          color: isApiConfigured ? '#00ff88' : '#ffaa00',
          letterSpacing: '0.05em',
        }}>
          {isApiConfigured
            ? '● API CONNECTED — claude-sonnet-4-5-20250929'
            : '⚠ OFFLINE MODE — Set VITE_ANTHROPIC_API_KEY for live AI analysis'}
        </div>

        {/* Tab switcher */}
        <div style={{ display: 'flex', gap: 1, marginTop: 10 }}>
          {(['chat', 'lessons'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                flex: 1,
                padding: '5px 0',
                background: activeTab === tab ? 'rgba(0,136,255,0.12)' : 'none',
                border: `1px solid ${activeTab === tab ? 'rgba(0,136,255,0.3)' : 'rgba(255,255,255,0.08)'}`,
                borderRadius: 3,
                color: activeTab === tab ? '#0088ff' : 'rgba(255,255,255,0.35)',
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.1em',
                cursor: 'pointer',
                textTransform: 'uppercase',
                fontFamily: 'monospace',
              }}
            >
              {tab === 'chat' ? '⬡ AI CHAT' : '◆ LESSONS LEARNED'}
            </button>
          ))}
        </div>
      </div>

      {/* ── CHAT TAB ──────────────────────────────────────── */}
      {activeTab === 'chat' && (
        <>
          {/* Pre-built questions — only show if no conversation started */}
          {!hasContent && (
            <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.1em', marginBottom: 8 }}>
                QUICK ANALYSIS
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {PREBUILT_QUESTIONS.map(q => (
                  <button
                    key={q.id}
                    onClick={() => handlePrebuiltClick(q.prompt)}
                    style={{
                      background: 'rgba(0,136,255,0.06)',
                      border: '1px solid rgba(0,136,255,0.2)',
                      borderRadius: 4,
                      padding: '7px 10px',
                      color: '#88bbff',
                      fontSize: 11,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'monospace',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,136,255,0.12)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'rgba(0,136,255,0.06)')}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message scroll area */}
          <div
            ref={scrollRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '12px 14px',
            }}
          >
            {!hasContent && (
              <div style={{ color: 'rgba(255,255,255,0.2)', fontSize: 11, textAlign: 'center', marginTop: 20, lineHeight: 1.7 }}>
                Select a quick analysis above<br />or type your own question below.
              </div>
            )}

            {/* Rendered messages */}
            {messages.map((msg, i) => (
              <div key={i} style={{ marginBottom: 14 }}>
                {msg.role === 'user' ? (
                  <div style={{
                    background: 'rgba(0,136,255,0.08)',
                    border: '1px solid rgba(0,136,255,0.15)',
                    borderRadius: '8px 8px 2px 8px',
                    padding: '8px 12px',
                    color: '#aaccff',
                    fontSize: 11,
                    lineHeight: 1.5,
                    marginLeft: 20,
                  }}>
                    {msg.content}
                  </div>
                ) : (
                  <div style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: '2px 8px 8px 8px',
                    padding: '10px 12px',
                    fontSize: 11,
                    lineHeight: 1.6,
                    color: '#ccd9ee',
                    marginRight: 20,
                  }}>
                    {renderMarkdown(msg.content)}
                  </div>
                )}
              </div>
            ))}

            {/* Streaming assistant message */}
            {isStreaming && (
              <div style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(0,136,255,0.12)',
                borderRadius: '2px 8px 8px 8px',
                padding: '10px 12px',
                fontSize: 11,
                lineHeight: 1.6,
                color: '#ccd9ee',
                marginRight: 20,
              }}>
                {streamingText
                  ? renderMarkdown(streamingText)
                  : <TypingIndicator />
                }
                {streamingText && (
                  <motion.span
                    animate={{ opacity: [1, 0, 1] }}
                    transition={{ duration: 0.8, repeat: Infinity }}
                    style={{ display: 'inline-block', width: 8, height: 12, background: '#0088ff', marginLeft: 2, verticalAlign: 'text-bottom' }}
                  />
                )}
              </div>
            )}

            {/* Error state */}
            {error && (
              <div style={{
                background: 'rgba(255,51,85,0.08)',
                border: '1px solid rgba(255,51,85,0.25)',
                borderRadius: 6,
                padding: '10px 12px',
                color: '#ff9999',
                fontSize: 11,
                marginTop: 8,
              }}>
                ⚠ {error}
              </div>
            )}
          </div>

          {/* Input area */}
          <div style={{
            padding: '10px 12px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a follow-up question… (Enter to send, Shift+Enter for new line)"
                disabled={isStreaming}
                rows={2}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 6,
                  padding: '8px 10px',
                  color: '#e0e8f0',
                  fontSize: 11,
                  fontFamily: 'monospace',
                  resize: 'none',
                  outline: 'none',
                  lineHeight: 1.5,
                  opacity: isStreaming ? 0.5 : 1,
                }}
              />
              <button
                onClick={() => sendQuestion(inputValue)}
                disabled={isStreaming || !inputValue.trim()}
                style={{
                  background: isStreaming || !inputValue.trim() ? 'rgba(0,136,255,0.1)' : 'rgba(0,136,255,0.2)',
                  border: `1px solid ${isStreaming || !inputValue.trim() ? 'rgba(0,136,255,0.15)' : 'rgba(0,136,255,0.4)'}`,
                  borderRadius: 6,
                  padding: '8px 12px',
                  color: isStreaming || !inputValue.trim() ? 'rgba(0,136,255,0.4)' : '#0088ff',
                  fontSize: 16,
                  cursor: isStreaming || !inputValue.trim() ? 'default' : 'pointer',
                  fontFamily: 'monospace',
                  lineHeight: 1,
                  alignSelf: 'stretch',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                ▶
              </button>
            </div>
            <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', marginTop: 5, textAlign: 'right' }}>
              Powered by Anthropic claude-sonnet-4-5
            </div>
          </div>
        </>
      )}

      {/* ── LESSONS LEARNED TAB ───────────────────────────── */}
      {activeTab === 'lessons' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', lineHeight: 1.5, marginBottom: 12 }}>
            Cross-programme lessons from IPA Gateway Reviews and programme post-mortems relevant to this project type.
          </div>
          <SectionHeader title="APPLICABLE LESSONS" />
          {SAMPLE_LESSONS.map(lesson => (
            <LessonCard key={lesson.id} lesson={lesson} />
          ))}
          <div style={{ height: 16 }} />
          <div style={{
            fontSize: 10,
            color: 'rgba(255,255,255,0.2)',
            textAlign: 'center',
            lineHeight: 1.7,
            borderTop: '1px solid rgba(255,255,255,0.06)',
            paddingTop: 12,
          }}>
            Full lessons database available in Phase 9<br />
            (lessons-learned.json — 60–80 records)
          </div>
        </div>
      )}
    </motion.div>
  )
}
