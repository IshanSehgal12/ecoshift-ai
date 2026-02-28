/* ═══════════════════════════════════════════════════════════════════════
   Analytics Page — Carbon-Aware AI Usage Analytics
   Shows simulated historical data across Monthly/Quarterly/Yearly views.
   ═══════════════════════════════════════════════════════════════════════ */

import { useState, useMemo } from 'react'
import {
    AreaChart, Area,
    BarChart, Bar,
    PieChart, Pie, Cell,
    ResponsiveContainer,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts'
import './Analytics.css'


/* ─────────────────────────────────────────────
   Simulated data generators
   In production these would come from your DB.
   ───────────────────────────────────────────── */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4']
const YEARS = ['2022', '2023', '2024', '2025', '2026']

function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min
}

function generateMonthlyData() {
    return MONTHS.map((month) => ({
        period: month,
        carbonIntensity: rand(400, 900),
        energySaved: +(rand(50, 300) * 0.1).toFixed(1),
        costSaved: +(rand(20, 150) * 0.01).toFixed(2),
        localQueries: rand(40, 200),
        cloudQueries: rand(10, 80),
        co2Avoided: +(rand(30, 200) * 0.1).toFixed(1),
    }))
}

function generateQuarterlyData() {
    return QUARTERS.map((q) => ({
        period: q,
        carbonIntensity: rand(450, 850),
        energySaved: +(rand(200, 800) * 0.1).toFixed(1),
        costSaved: +(rand(100, 500) * 0.01).toFixed(2),
        localQueries: rand(150, 600),
        cloudQueries: rand(40, 200),
        co2Avoided: +(rand(100, 600) * 0.1).toFixed(1),
    }))
}

function generateYearlyData() {
    return YEARS.map((year) => ({
        period: year,
        carbonIntensity: rand(500, 800),
        energySaved: +(rand(600, 3000) * 0.1).toFixed(1),
        costSaved: +(rand(400, 2000) * 0.01).toFixed(2),
        localQueries: rand(500, 2500),
        cloudQueries: rand(150, 800),
        co2Avoided: +(rand(400, 2000) * 0.1).toFixed(1),
    }))
}


/* ─────────────────────────────────────────────
   Constants
   ───────────────────────────────────────────── */
const CHART_COLORS = {
    green: '#00d4aa',
    purple: '#7c3aed',
    blue: '#38bdf8',
    yellow: '#f5a623',
    red: '#ef4444',
    grid: 'rgba(255,255,255,0.06)',
    text: '#8b949e',
}

const PIE_COLORS = [CHART_COLORS.green, CHART_COLORS.blue]

const PERIODS = ['Monthly', 'Quarterly', 'Yearly']


/* ─────────────────────────────────────────────
   Custom Tooltip
   ───────────────────────────────────────────── */
function CustomTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null
    return (
        <div className="analytics__tooltip">
            <p className="analytics__tooltip-label">{label}</p>
            {payload.map((entry, i) => (
                <p key={i} style={{ color: entry.color }} className="analytics__tooltip-value">
                    {entry.name}: <strong>{entry.value}</strong>
                </p>
            ))}
        </div>
    )
}


/* ─────────────────────────────────────────────
   Summary Stat Card
   ───────────────────────────────────────────── */
function StatCard({ icon, label, value, unit, color }) {
    return (
        <div className="analytics__stat-card">
            <span className="analytics__stat-icon">{icon}</span>
            <div>
                <div className="analytics__stat-value" style={{ color }}>{value} <span className="analytics__stat-unit">{unit}</span></div>
                <div className="analytics__stat-label">{label}</div>
            </div>
        </div>
    )
}


/* ─────────────────────────────────────────────
   Main Analytics Component
   ───────────────────────────────────────────── */
export default function Analytics({ liveStats }) {
    const [period, setPeriod] = useState('Monthly')

    // Generate data once per period selection (simulated)
    const data = useMemo(() => {
        if (period === 'Monthly') return generateMonthlyData()
        if (period === 'Quarterly') return generateQuarterlyData()
        return generateYearlyData()
    }, [period])

    // Aggregate totals for summary cards
    const totals = useMemo(() => {
        const t = data.reduce(
            (acc, d) => ({
                energySaved: acc.energySaved + d.energySaved,
                costSaved: acc.costSaved + d.costSaved,
                localQueries: acc.localQueries + d.localQueries,
                cloudQueries: acc.cloudQueries + d.cloudQueries,
                co2Avoided: acc.co2Avoided + d.co2Avoided,
                avgCarbon: acc.avgCarbon + d.carbonIntensity,
            }),
            { energySaved: 0, costSaved: 0, localQueries: 0, cloudQueries: 0, co2Avoided: 0, avgCarbon: 0 }
        )
        t.avgCarbon = Math.round(t.avgCarbon / data.length)
        t.energySaved = +t.energySaved.toFixed(1)
        t.costSaved = +t.costSaved.toFixed(2)
        t.co2Avoided = +t.co2Avoided.toFixed(1)
        t.totalQueries = t.localQueries + t.cloudQueries
        t.localPct = t.totalQueries ? Math.round((t.localQueries / t.totalQueries) * 100) : 0
        return t
    }, [data])

    // Pie chart data for query distribution
    const pieData = [
        { name: 'Local (Ollama)', value: totals.localQueries },
        { name: 'Cloud (Gemini)', value: totals.cloudQueries },
    ]

    return (
        <div className="analytics">
            {/* Period Selector */}
            <div className="analytics__period-bar">
                <h2 className="analytics__section-title">Usage Analytics</h2>
                <div className="analytics__period-tabs">
                    {PERIODS.map((p) => (
                        <button
                            key={p}
                            className={`analytics__period-tab ${period === p ? 'analytics__period-tab--active' : ''}`}
                            onClick={() => setPeriod(p)}
                        >
                            {p}
                        </button>
                    ))}
                </div>
            </div>

            {/* Summary Stats */}
            <div className="analytics__stats-grid">
                <StatCard
                    icon="🌿"
                    label="Avg Carbon Intensity"
                    value={totals.avgCarbon}
                    unit="gCO₂/kWh"
                    color={totals.avgCarbon > 600 ? CHART_COLORS.red : totals.avgCarbon > 400 ? CHART_COLORS.yellow : CHART_COLORS.green}
                />
                <StatCard icon="⚡" label="Total Energy Saved" value={totals.energySaved} unit="Wh" color={CHART_COLORS.green} />
                <StatCard icon="💰" label="Total Cost Saved" value={`$${totals.costSaved}`} unit="" color={CHART_COLORS.yellow} />
                <StatCard icon="🌱" label="CO₂ Avoided" value={totals.co2Avoided} unit="g" color={CHART_COLORS.green} />
                <StatCard icon="🏠" label="Local Queries" value={totals.localQueries} unit="" color={CHART_COLORS.green} />
                <StatCard icon="☁️" label="Cloud Queries" value={totals.cloudQueries} unit="" color={CHART_COLORS.blue} />
            </div>

            {/* Charts Grid */}
            <div className="analytics__charts-grid">

                {/* ── Carbon Intensity Over Time ── */}
                <div className="analytics__chart-card analytics__chart-card--wide">
                    <h3 className="analytics__chart-title">
                        Carbon Intensity Over Time
                        <span className="analytics__chart-unit">gCO₂eq/kWh</span>
                    </h3>
                    <ResponsiveContainer width="100%" height={260}>
                        <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                            <defs>
                                <linearGradient id="carbonGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={CHART_COLORS.red} stopOpacity={0.3} />
                                    <stop offset="95%" stopColor={CHART_COLORS.red} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                            <XAxis dataKey="period" stroke={CHART_COLORS.text} fontSize={11} />
                            <YAxis stroke={CHART_COLORS.text} fontSize={11} />
                            <Tooltip content={<CustomTooltip />} />
                            <Area
                                type="monotone"
                                dataKey="carbonIntensity"
                                name="Carbon Intensity"
                                stroke={CHART_COLORS.red}
                                fill="url(#carbonGrad)"
                                strokeWidth={2}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                {/* ── Energy Saved ── */}
                <div className="analytics__chart-card">
                    <h3 className="analytics__chart-title">
                        Energy Saved
                        <span className="analytics__chart-unit">Wh</span>
                    </h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                            <XAxis dataKey="period" stroke={CHART_COLORS.text} fontSize={11} />
                            <YAxis stroke={CHART_COLORS.text} fontSize={11} />
                            <Tooltip content={<CustomTooltip />} />
                            <Bar
                                dataKey="energySaved"
                                name="Energy Saved"
                                fill={CHART_COLORS.green}
                                radius={[4, 4, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* ── Cost Saved ── */}
                <div className="analytics__chart-card">
                    <h3 className="analytics__chart-title">
                        Cost Saved
                        <span className="analytics__chart-unit">USD</span>
                    </h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                            <XAxis dataKey="period" stroke={CHART_COLORS.text} fontSize={11} />
                            <YAxis stroke={CHART_COLORS.text} fontSize={11} />
                            <Tooltip content={<CustomTooltip />} />
                            <Bar
                                dataKey="costSaved"
                                name="Cost Saved"
                                fill={CHART_COLORS.yellow}
                                radius={[4, 4, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* ── CO₂ Avoided ── */}
                <div className="analytics__chart-card">
                    <h3 className="analytics__chart-title">
                        CO₂ Emissions Avoided
                        <span className="analytics__chart-unit">grams</span>
                    </h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                            <defs>
                                <linearGradient id="co2Grad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={CHART_COLORS.green} stopOpacity={0.3} />
                                    <stop offset="95%" stopColor={CHART_COLORS.green} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                            <XAxis dataKey="period" stroke={CHART_COLORS.text} fontSize={11} />
                            <YAxis stroke={CHART_COLORS.text} fontSize={11} />
                            <Tooltip content={<CustomTooltip />} />
                            <Area
                                type="monotone"
                                dataKey="co2Avoided"
                                name="CO₂ Avoided"
                                stroke={CHART_COLORS.green}
                                fill="url(#co2Grad)"
                                strokeWidth={2}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                {/* ── Query Distribution (Pie) ── */}
                <div className="analytics__chart-card">
                    <h3 className="analytics__chart-title">Query Distribution</h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                            <Pie
                                data={pieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={80}
                                paddingAngle={4}
                                dataKey="value"
                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                labelLine={false}
                            >
                                {pieData.map((_, i) => (
                                    <Cell key={i} fill={PIE_COLORS[i]} />
                                ))}
                            </Pie>
                            <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="analytics__pie-legend">
                        <span><span className="analytics__pie-dot" style={{ background: CHART_COLORS.green }}></span> Local ({totals.localPct}%)</span>
                        <span><span className="analytics__pie-dot" style={{ background: CHART_COLORS.blue }}></span> Cloud ({100 - totals.localPct}%)</span>
                    </div>
                </div>

                {/* ── Local vs Cloud Queries ── */}
                <div className="analytics__chart-card analytics__chart-card--wide">
                    <h3 className="analytics__chart-title">Local vs Cloud Queries</h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                            <XAxis dataKey="period" stroke={CHART_COLORS.text} fontSize={11} />
                            <YAxis stroke={CHART_COLORS.text} fontSize={11} />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend
                                wrapperStyle={{ fontSize: 11, color: CHART_COLORS.text }}
                            />
                            <Bar dataKey="localQueries" name="Local (Ollama)" fill={CHART_COLORS.green} radius={[4, 4, 0, 0]} />
                            <Bar dataKey="cloudQueries" name="Cloud (Gemini)" fill={CHART_COLORS.blue} radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    )
}
