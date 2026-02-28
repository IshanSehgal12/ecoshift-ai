import { useState, useRef, useEffect, useCallback } from 'react'
import Analytics from './Analytics'
import './App.css'

const DEFAULT_ZONE = 'IN-NO'
const REFRESH_INTERVAL_MS = 5 * 60_000 // auto-refresh every 5 min

/* Curated list of popular electricity zones */
const ZONE_OPTIONS = [
    { code: 'IN-NO', label: 'Northern India' },
    { code: 'IN-SO', label: 'Southern India' },
    { code: 'IN-WE', label: 'Western India' },
    { code: 'IN-EA', label: 'Eastern India' },
    { code: 'US-CAL-CISO', label: 'California, US' },
    { code: 'US-NY-NYIS', label: 'New York, US' },
    { code: 'US-TEX-ERCO', label: 'Texas, US' },
    { code: 'US-MIDA-PJM', label: 'Mid-Atlantic, US' },
    { code: 'GB', label: 'United Kingdom' },
    { code: 'DE', label: 'Germany' },
    { code: 'FR', label: 'France' },
    { code: 'JP-TK', label: 'Tokyo, Japan' },
    { code: 'AU-NSW', label: 'New South Wales, AU' },
    { code: 'CA-ON', label: 'Ontario, Canada' },
    { code: 'BR-CS', label: 'Brazil South' },
    { code: 'SG', label: 'Singapore' },
]

// Simulated energy cost per cloud inference query (Wh)
// Based on avg cloud GPU inference ≈ 0.003 kWh = 3 Wh per request
const CLOUD_ENERGY_PER_QUERY_WH = 3.0
// Average grid emission factor for cloud data-centers (gCO₂/Wh)
const CLOUD_CO2_PER_WH = 0.5
// Average cost per cloud inference query (USD)
const CLOUD_COST_PER_QUERY = 0.004

const LS_KEY = 'gridsense_sessions'

/* ─────────────────────────────────────────────
   localStorage helpers
   ───────────────────────────────────────────── */
function loadSessions() {
    try {
        const raw = localStorage.getItem(LS_KEY)
        return raw ? JSON.parse(raw) : []
    } catch { return [] }
}

function saveSessions(sessions) {
    localStorage.setItem(LS_KEY, JSON.stringify(sessions))
}


/* ─────────────────────────────────────────────
   Helper: relative time label
   ───────────────────────────────────────────── */
function timeAgo(ts) {
    const diff = Date.now() - ts
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    return `${days}d ago`
}


/* ─────────────────────────────────────────────
   Helper: format an ISO datetime nicely
   ───────────────────────────────────────────── */
function formatTimestamp(iso) {
    if (!iso) return '—'
    const d = new Date(iso)
    return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
    }) + ', ' + d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Kolkata',
    })
}


/* ─────────────────────────────────────────────
   Chat History Sidebar
   ───────────────────────────────────────────── */
function ChatHistorySidebar({
    sessions,
    activeSessionId,
    collapsed,
    onToggle,
    onNewChat,
    onSelectSession,
    onDeleteSession,
    activeTab,
    onTabChange,
    apiOk,
}) {
    return (
        <>
            {/* Toggle button — always visible */}
            <button
                className="sidebar-toggle"
                onClick={onToggle}
                aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
            >
                {collapsed ? '☰' : '✕'}
            </button>

            <aside className={`chat-sidebar ${collapsed ? 'chat-sidebar--collapsed' : ''}`}>
                {/* Logo */}
                <div className="chat-sidebar__header">
                    <div className="sidebar__logo">
                        <div className="sidebar__logo-icon">
                            <svg viewBox="0 0 32 32" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                {/* Microchip body */}
                                <rect x="8" y="8" width="16" height="16" rx="2" stroke="#fff" strokeWidth="1.8" fill="none" />
                                <rect x="12" y="12" width="8" height="8" rx="1" fill="#00e68a" opacity="0.7" />
                                {/* Chip pins */}
                                <line x1="11" y1="8" x2="11" y2="4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="16" y1="8" x2="16" y2="4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="21" y1="8" x2="21" y2="4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="11" y1="24" x2="11" y2="28" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="16" y1="24" x2="16" y2="28" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="21" y1="24" x2="21" y2="28" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="8" y1="11" x2="4" y2="11" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="8" y1="16" x2="4" y2="16" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="8" y1="21" x2="4" y2="21" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="24" y1="11" x2="28" y2="11" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="24" y1="16" x2="28" y2="16" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                <line x1="24" y1="21" x2="28" y2="21" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                                {/* Leaf overlay */}
                                <path d="M20 18 C20 14, 24 12, 28 12 C28 16, 24 20, 20 20Z" fill="#00e68a" opacity="0.9" />
                                <line x1="20" y1="20" x2="25" y2="13" stroke="#0a0e14" strokeWidth="0.8" opacity="0.6" />
                            </svg>
                        </div>
                        <span className="sidebar__logo-text">EcoShift AI</span>
                    </div>
                </div>

                {/* New Chat */}
                <button className="chat-sidebar__new-btn" onClick={onNewChat}>
                    <span>＋</span> New Chat
                </button>

                {/* Session list */}
                <div className="chat-sidebar__list">
                    <div className="chat-sidebar__list-label">Chat History</div>
                    {sessions.length === 0 && (
                        <div className="chat-sidebar__empty">No conversations yet</div>
                    )}
                    {sessions.map((s) => (
                        <div
                            key={s.id}
                            className={`chat-sidebar__item ${s.id === activeSessionId ? 'chat-sidebar__item--active' : ''}`}
                            onClick={() => onSelectSession(s.id)}
                        >
                            <div className="chat-sidebar__item-content">
                                <span className="chat-sidebar__item-icon">💬</span>
                                <div className="chat-sidebar__item-text">
                                    <span className="chat-sidebar__item-title">
                                        {s.title || 'New conversation'}
                                    </span>
                                    <span className="chat-sidebar__item-time">
                                        {timeAgo(s.updatedAt || s.id)}
                                    </span>
                                </div>
                            </div>
                            <button
                                className="chat-sidebar__item-delete"
                                onClick={(e) => { e.stopPropagation(); onDeleteSession(s.id) }}
                                aria-label="Delete session"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>

                {/* Nav footer */}
                <div className="chat-sidebar__footer">
                    <div className="chat-sidebar__nav">
                        <button
                            className={`chat-sidebar__nav-btn ${activeTab === 'dashboard' ? 'chat-sidebar__nav-btn--active' : ''}`}
                            onClick={() => onTabChange('dashboard')}
                            title="Dashboard"
                        >
                            <span>💬</span>
                            <span className="chat-sidebar__nav-label">Chat</span>
                        </button>
                        <button
                            className={`chat-sidebar__nav-btn ${activeTab === 'analytics' ? 'chat-sidebar__nav-btn--active' : ''}`}
                            onClick={() => onTabChange('analytics')}
                            title="Analytics"
                        >
                            <span>📈</span>
                            <span className="chat-sidebar__nav-label">Analytics</span>
                        </button>
                        <button
                            className="chat-sidebar__nav-btn"
                            title="Settings"
                        >
                            <span>⚙️</span>
                            <span className="chat-sidebar__nav-label">Settings</span>
                        </button>
                    </div>
                    <div className="chat-sidebar__status">
                        <span
                            className="sidebar__status-dot"
                            style={apiOk ? {} : { background: '#ef4444', boxShadow: '0 0 8px rgba(239,68,68,0.6)' }}
                        ></span>
                        <span>{apiOk ? 'API Connected' : 'Disconnected'}</span>
                    </div>
                </div>
            </aside>
        </>
    )
}


/* ─────────────────────────────────────────────
   Chat Box Component
   Carbon-aware chat — routes through /api/smart_chat
   which picks Ollama or Gemini based on intensity.
   ───────────────────────────────────────────── */
function ChatBox({ carbonIntensity, onResponse, messages, onMessagesChange }) {
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const messagesEndRef = useRef(null)
    const hasUserMessages = messages.some((m) => m.role === 'user')

    const suggestions = [
        'Get me the latest tech news',
        'Help me write a Python script',
        'Explain quantum computing simply',
        'Plan a weekend trip to Manali',
    ]

    // Auto-scroll to bottom on new messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    const sendMessage = async () => {
        const text = input.trim()
        if (!text || isLoading) return

        const userMsg = { id: Date.now(), role: 'user', text, usedModel: null }
        const updated = [...messages, userMsg]
        onMessagesChange(updated)
        setInput('')
        setIsLoading(true)

        try {
            const res = await fetch('/api/smart_chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_prompt: text,
                    carbon_intensity: carbonIntensity ?? 0,
                }),
            })
            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.detail || `HTTP ${res.status}`)
            }

            // Notify parent about the model used
            onResponse?.(data.used_model)

            const botMsg = {
                id: Date.now() + 1,
                role: 'bot',
                text: data.answer,
                usedModel: data.used_model,
            }
            onMessagesChange([...updated, botMsg])
        } catch (err) {
            const errMsg = {
                id: Date.now() + 1,
                role: 'bot',
                text: `⚠️ ${err.message || 'Could not reach the server. Make sure the backend is running on port 8000.'}`,
                usedModel: null,
            }
            onMessagesChange([...updated, errMsg])
        } finally {
            setIsLoading(false)
        }
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            sendMessage()
        }
    }

    const getBotSenderName = (usedModel) => {
        if (usedModel === 'Local-Ollama') return 'EcoShift · Edge Ollama'
        if (usedModel) return 'EcoShift · Cloud Gemini'
        return 'EcoShift AI'
    }

    return (
        <div className="chat-main">
            {!hasUserMessages && !isLoading ? (
                <div className="chat-welcome">
                    <div className="chat-welcome__icon">
                        <svg viewBox="0 0 32 32" width="32" height="32" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect x="8" y="8" width="16" height="16" rx="2" stroke="#fff" strokeWidth="1.5" fill="none" />
                            <rect x="12" y="12" width="8" height="8" rx="1" fill="#00e68a" opacity="0.7" />
                            <line x1="11" y1="8" x2="11" y2="4" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="16" y1="8" x2="16" y2="4" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="21" y1="8" x2="21" y2="4" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="11" y1="24" x2="11" y2="28" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="16" y1="24" x2="16" y2="28" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="21" y1="24" x2="21" y2="28" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="8" y1="11" x2="4" y2="11" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="8" y1="16" x2="4" y2="16" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="8" y1="21" x2="4" y2="21" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="24" y1="11" x2="28" y2="11" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="24" y1="16" x2="28" y2="16" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <line x1="24" y1="21" x2="28" y2="21" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
                            <path d="M20 18 C20 14, 24 12, 28 12 C28 16, 24 20, 20 20Z" fill="#00e68a" opacity="0.9" />
                            <line x1="20" y1="20" x2="25" y2="13" stroke="#0a0e14" strokeWidth="0.8" opacity="0.6" />
                        </svg>
                    </div>
                    <h2 className="chat-welcome__title">EcoShift AI</h2>
                    <p className="chat-welcome__subtitle">
                        Your carbon-aware AI assistant. Ask me anything.
                    </p>
                    <div className="chat-welcome__suggestions">
                        {suggestions.map((s, i) => (
                            <button
                                key={i}
                                className="chat-welcome__chip"
                                onClick={() => { setInput(s); }}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="chat__messages">
                    {messages.map((msg) => (
                        <div key={msg.id} className={`chat__bubble chat__bubble--${msg.role}`}>
                            <div className="chat__bubble-sender">
                                {msg.role === 'bot' ? getBotSenderName(msg.usedModel) : 'You'}
                                {msg.usedModel && (
                                    <span className={`chat__model-badge chat__model-badge--${msg.usedModel === 'Local-Ollama' ? 'local' : 'cloud'}`}>
                                        {msg.usedModel === 'Local-Ollama' ? '⚙ Edge' : '☁ Cloud'}
                                    </span>
                                )}
                            </div>
                            {msg.text}
                        </div>
                    ))}
                    {isLoading && (
                        <div className="chat__bubble chat__bubble--bot chat__typing">
                            <div className="chat__bubble-sender">EcoShift AI</div>
                            <span className="chat__dots">
                                <span></span><span></span><span></span>
                            </span>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>
            )}

            <div className="chat__input-row">
                <input
                    id="chat-input"
                    className="chat__input"
                    type="text"
                    placeholder="Ask about carbon intensity, energy savings, or anything…"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isLoading}
                />
                <button
                    id="chat-send"
                    className="chat__send-btn"
                    aria-label="Send message"
                    onClick={sendMessage}
                    disabled={isLoading}
                >
                    ➤
                </button>
            </div>
        </div>
    )
}


/* ─────────────────────────────────────────────
   Main App
   ───────────────────────────────────────────── */

function App() {
    const [activeTab, setActiveTab] = useState('dashboard')
    const [carbon, setCarbon] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [apiOk, setApiOk] = useState(false)
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const [selectedZone, setSelectedZone] = useState(() => {
        return localStorage.getItem('ecoshift_zone') || DEFAULT_ZONE
    })

    // ── Session management ──
    const [sessions, setSessions] = useState(() => loadSessions())
    const [activeSessionId, setActiveSessionId] = useState(() => {
        const loaded = loadSessions()
        return loaded.length > 0 ? loaded[0].id : null
    })

    // Get active session messages
    const activeSession = sessions.find((s) => s.id === activeSessionId)
    const activeMessages = activeSession?.messages || []

    // Persist sessions whenever they change
    useEffect(() => {
        saveSessions(sessions)
    }, [sessions])

    const createNewSession = useCallback(() => {
        const newId = Date.now()
        const newSession = {
            id: newId,
            title: 'New conversation',
            messages: [],
            updatedAt: newId,
        }
        setSessions((prev) => [newSession, ...prev])
        setActiveSessionId(newId)
        setActiveTab('dashboard')
    }, [])

    const selectSession = useCallback((id) => {
        setActiveSessionId(id)
        setActiveTab('dashboard')
    }, [])

    const deleteSession = useCallback((id) => {
        setSessions((prev) => {
            const updated = prev.filter((s) => s.id !== id)
            if (id === activeSessionId) {
                setActiveSessionId(updated.length > 0 ? updated[0].id : null)
            }
            return updated
        })
    }, [activeSessionId])

    const handleMessagesChange = useCallback((newMessages) => {
        setSessions((prev) => {
            // If no session exists yet, create one
            if (!prev.find((s) => s.id === activeSessionId)) {
                const newId = activeSessionId || Date.now()
                const firstUserMsg = newMessages.find((m) => m.role === 'user')
                const title = firstUserMsg
                    ? firstUserMsg.text.slice(0, 40) + (firstUserMsg.text.length > 40 ? '…' : '')
                    : 'New conversation'
                const newSession = {
                    id: newId,
                    title,
                    messages: newMessages,
                    updatedAt: Date.now(),
                }
                setActiveSessionId(newId)
                return [newSession, ...prev]
            }

            return prev.map((s) => {
                if (s.id !== activeSessionId) return s
                const firstUserMsg = newMessages.find((m) => m.role === 'user')
                const title = firstUserMsg
                    ? firstUserMsg.text.slice(0, 40) + (firstUserMsg.text.length > 40 ? '…' : '')
                    : s.title
                return { ...s, messages: newMessages, title, updatedAt: Date.now() }
            })
        })
    }, [activeSessionId])

    // ── Carbon data fetching ──
    const fetchCarbon = useCallback(async () => {
        try {
            setLoading(true)
            const res = await fetch(`/api/carbon-intensity?zone=${selectedZone}`)
            if (!res.ok) throw new Error(`HTTP ${res.status}`)
            const data = await res.json()
            setCarbon(data)
            setError(null)
            setApiOk(true)
        } catch (err) {
            setError(err.message)
            setApiOk(false)
        } finally {
            setLoading(false)
        }
    }, [selectedZone])

    useEffect(() => {
        fetchCarbon()
        const id = setInterval(fetchCarbon, REFRESH_INTERVAL_MS)
        return () => clearInterval(id)
    }, [fetchCarbon])

    const handleZoneChange = (e) => {
        const zone = e.target.value
        setSelectedZone(zone)
        localStorage.setItem('ecoshift_zone', zone)
    }

    // Derive a label for the intensity level
    const getIntensityLabel = (val) => {
        if (val == null) return '—'
        if (val < 200) return '🟢 Low'
        if (val < 500) return '🟡 Moderate'
        if (val < 750) return '🟠 High'
        return '🔴 Very High'
    }

    const getIntensityColor = (val) => {
        if (val == null) return '#8b949e'
        if (val < 200) return '#00d4aa'
        if (val < 500) return '#f5a623'
        if (val < 750) return '#ff8c42'
        return '#ef4444'
    }

    // ── Energy tracking ──
    const [energySaved, setEnergySaved] = useState(0)
    const [costSaved, setCostSaved] = useState(0)
    const [localQueries, setLocalQueries] = useState(0)
    const [cloudQueries, setCloudQueries] = useState(0)

    const handleChatResponse = (usedModel) => {
        if (usedModel === 'Local-Ollama') {
            setEnergySaved((prev) => prev + CLOUD_ENERGY_PER_QUERY_WH)
            setCostSaved((prev) => prev + CLOUD_COST_PER_QUERY)
            setLocalQueries((prev) => prev + 1)
        } else {
            setCloudQueries((prev) => prev + 1)
        }
    }

    const co2Avoided = (energySaved * CLOUD_CO2_PER_WH).toFixed(1)
    const intensityValue = carbon?.carbonIntensity
    const intensityColor = getIntensityColor(intensityValue)

    // Auto-create first session if none exist
    useEffect(() => {
        if (sessions.length === 0 && activeSessionId === null) {
            createNewSession()
        }
    }, [sessions.length, activeSessionId, createNewSession])

    return (
        <div className={`app ${sidebarCollapsed ? 'app--sidebar-collapsed' : ''}`}>
            {/* ── Chat History Sidebar ── */}
            <ChatHistorySidebar
                sessions={sessions}
                activeSessionId={activeSessionId}
                collapsed={sidebarCollapsed}
                onToggle={() => setSidebarCollapsed((c) => !c)}
                onNewChat={createNewSession}
                onSelectSession={selectSession}
                onDeleteSession={deleteSession}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                apiOk={apiOk}
            />

            {/* ── Main ── */}
            <main className="main">
                {/* Header Ribbon */}
                <header className="header-ribbon">
                    <div className="header-ribbon__left">
                        <h1 className="header-ribbon__title">
                            {activeTab === 'dashboard' ? 'Smart Chat' : 'Analytics'}
                        </h1>
                        <span className="header-ribbon__badge">
                            <span className="header-ribbon__badge-dot"></span>
                            Live
                        </span>
                        <select
                            className="zone-select"
                            value={selectedZone}
                            onChange={handleZoneChange}
                            title="Select electricity grid zone"
                        >
                            {ZONE_OPTIONS.map((z) => (
                                <option key={z.code} value={z.code}>
                                    {z.code} — {z.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="header-ribbon__metrics">
                        {/* Carbon Intensity chip */}
                        <div className="ribbon-chip ribbon-chip--carbon">
                            <span
                                className="ribbon-chip__dot"
                                style={{ background: intensityColor }}
                            ></span>
                            <span className="ribbon-chip__value" style={{ color: intensityColor }}>
                                {loading ? '…' : error ? 'ERR' : intensityValue ?? '—'}
                            </span>
                            <span className="ribbon-chip__label">gCO₂/kWh</span>
                        </div>
                        <div className="ribbon-chip">
                            <span className="ribbon-chip__icon">⚡</span>
                            <span className="ribbon-chip__value">{energySaved.toFixed(1)}</span>
                            <span className="ribbon-chip__label">Wh saved</span>
                        </div>
                        <div className="ribbon-chip">
                            <span className="ribbon-chip__icon">🌱</span>
                            <span className="ribbon-chip__value">{co2Avoided}</span>
                            <span className="ribbon-chip__label">g CO₂</span>
                        </div>
                        <div className="ribbon-chip">
                            <span className="ribbon-chip__icon">💰</span>
                            <span className="ribbon-chip__value">${costSaved.toFixed(3)}</span>
                            <span className="ribbon-chip__label">saved</span>
                        </div>
                        <div className="ribbon-chip">
                            <span className="ribbon-chip__icon">🏠</span>
                            <span className="ribbon-chip__value">{localQueries}</span>
                            <span className="ribbon-chip__label">local</span>
                        </div>
                        <div className="ribbon-chip">
                            <span className="ribbon-chip__icon">☁️</span>
                            <span className="ribbon-chip__value">{cloudQueries}</span>
                            <span className="ribbon-chip__label">cloud</span>
                        </div>
                    </div>
                </header>

                {/* Conditional content */}
                {activeTab === 'dashboard' ? (
                    <section className="chat-section">
                        {/* Shift Badge — AMD SmartShift inspired */}
                        <div className={`shift-badge ${carbon?.carbonIntensity != null
                            ? carbon.carbonIntensity > 400
                                ? 'shift-badge--edge'
                                : 'shift-badge--cloud'
                            : 'shift-badge--idle'
                            }`}>
                            <div className="shift-badge__toggle">
                                <div className="shift-badge__knob"></div>
                            </div>
                            <div className="shift-badge__info">
                                <span className="shift-badge__label">
                                    {carbon?.carbonIntensity != null
                                        ? carbon.carbonIntensity > 400
                                            ? 'Edge Compute Active'
                                            : 'Cloud Compute Active'
                                        : 'SmartShift Standby'
                                    }
                                </span>
                                <span className="shift-badge__sub">
                                    {carbon?.carbonIntensity != null
                                        ? carbon.carbonIntensity > 400
                                            ? 'Ollama on AMD hardware • Low carbon mode'
                                            : 'Gemini via cloud • Grid is clean'
                                        : 'Waiting for grid signal…'
                                    }
                                </span>
                            </div>
                        </div>

                        <ChatBox
                            carbonIntensity={carbon?.carbonIntensity}
                            onResponse={handleChatResponse}
                            messages={activeMessages}
                            onMessagesChange={handleMessagesChange}
                        />
                    </section>
                ) : (
                    <Analytics
                        liveStats={{
                            energySaved,
                            costSaved,
                            co2Avoided: parseFloat(co2Avoided),
                            localQueries,
                            cloudQueries,
                        }}
                    />
                )}
            </main>
        </div>
    )
}

export default App
