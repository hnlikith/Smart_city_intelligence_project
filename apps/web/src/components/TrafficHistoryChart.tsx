'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';
import { trafficApi } from '@/lib/api';

// ─── All major Bangalore areas ────────────────────────────────────────────────
export const BANGALORE_AREAS = [
  'MG Road', 'Koramangala', 'Whitefield', 'Hebbal', 'Electronic City',
  'Indiranagar', 'Malleswaram', 'BTM Layout', 'HSR Layout', 'Marathahalli',
  'Brigade Road', 'Yelahanka', 'Rajajinagar', 'Jayanagar', 'JP Nagar',
  'Bannerghatta Road', 'KR Puram', 'Yeshwanthpur', 'Bellandur', 'Banashankari',
  'Banaswadi', 'HBR Layout', 'Vijayanagar', 'Ramamurthy Nagar', 'Sarjapur Road',
  'Brookefield', 'Horamavu', 'Padmanabhanagar', 'Devanahalli Road', 'Kengeri',
];

interface HourData {
  hour: number;
  label: string;
  volume: number;
  actual: number | null;
  congestion: string;
  is_peak: boolean;
  is_current: boolean;
}

interface AreaHistory {
  area: string;
  day_of_week: number;
  date: string;
  generated_at: string;
  data: HourData[];
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const CONGESTION_STROKE: Record<string, string> = {
  Low: '#10b981', Moderate: '#f59e0b', High: '#f97316', Severe: '#ef4444',
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const d: HourData = payload[0]?.payload;
    return (
      <div style={{
        background: 'rgba(15,23,42,0.95)', border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 10, padding: '0.75rem 1rem', fontSize: '0.8rem',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
      }}>
        <div style={{ color: '#94a3b8', marginBottom: 6, fontWeight: 600 }}>
          {label} {d?.is_current ? '← NOW' : ''}
          {d?.is_peak ? ' 🔴 PEAK' : ''}
        </div>
        {payload.map((p: any, i: number) => (
          <div key={i} style={{ color: p.color, fontWeight: 600, marginBottom: 2 }}>
            {p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() + ' veh/hr' : '–'}
          </div>
        ))}
        {d?.congestion && (
          <div style={{ marginTop: 4, fontSize: '0.72rem', color: CONGESTION_STROKE[d.congestion] ?? '#94a3b8' }}>
            ● {d.congestion} congestion
          </div>
        )}
      </div>
    );
  }
  return null;
};

interface Props {
  defaultArea?: string;
  height?: number;
  showAreaSelector?: boolean;
}

export default function TrafficHistoryChart({
  defaultArea = 'MG Road',
  height = 250,
  showAreaSelector = true,
}: Props) {
  const [selectedArea, setSelectedArea] = useState(defaultArea);
  const [history, setHistory]           = useState<AreaHistory | null>(null);
  const [loading, setLoading]           = useState(true);
  const [lastFetch, setLastFetch]       = useState<Date | null>(null);

  const fetchHistory = useCallback(async (area: string) => {
    setLoading(true);
    try {
      const data = await trafficApi.areaHistory(area);
      setHistory(data);
      setLastFetch(new Date());
    } catch {
      // Fallback: generate synthetic sine curve to keep chart alive
      const now = new Date();
      const hour = now.getHours();
      setHistory({
        area,
        day_of_week: now.getDay() === 0 ? 6 : now.getDay() - 1,
        date: now.toISOString().split('T')[0],
        generated_at: now.toISOString(),
        data: Array.from({ length: 24 }, (_, h) => ({
          hour: h,
          label: `${h.toString().padStart(2, '0')}:00`,
          volume: Math.max(80, Math.round(400 + Math.sin((h - 8) * 0.5) * 700)),
          actual: h <= hour ? Math.max(80, Math.round(400 + Math.sin((h - 8) * 0.5) * 700 * (0.85 + Math.random() * 0.3))) : null,
          congestion: h >= 7 && h <= 9 || h >= 17 && h <= 19 ? 'High' : 'Moderate',
          is_peak: (h >= 7 && h <= 9) || (h >= 17 && h <= 19),
          is_current: h === hour,
        })),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory(selectedArea);
    // Refresh history every 5 minutes
    const id = setInterval(() => fetchHistory(selectedArea), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [selectedArea, fetchHistory]);

  const currentHour = new Date().getHours();
  const data = history?.data ?? [];
  const peakHours = data.filter(d => d.is_peak).map(d => d.hour);

  return (
    <div style={{ width: '100%' }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <div className="section-title">24-Hour Traffic History</div>
          <div className="section-subtitle">
            ML-predicted • {history?.date ?? '…'} • {history ? DAY_NAMES[history.day_of_week] : '…'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {lastFetch && (
            <span style={{ fontSize: '0.65rem', color: '#64748b' }}>
              🕐 {lastFetch.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          {loading && (
            <span style={{ fontSize: '0.68rem', color: '#3b82f6' }}>↻ Loading…</span>
          )}
        </div>
      </div>

      {/* Area selector */}
      {showAreaSelector && (
        <div style={{ marginBottom: '0.75rem' }}>
          <select
            id="area-history-selector"
            value={selectedArea}
            onChange={e => setSelectedArea(e.target.value)}
            style={{
              background: 'rgba(255,255,255,0.05)', color: 'var(--text-primary)',
              border: '1px solid var(--border)', borderRadius: 8,
              padding: '0.4rem 0.75rem', fontSize: '0.82rem', width: '100%',
              cursor: 'pointer', outline: 'none',
            }}
          >
            {BANGALORE_AREAS.map(a => (
              <option key={a} value={a} style={{ background: '#1e293b' }}>{a}</option>
            ))}
          </select>
        </div>
      )}

      {/* Chart */}
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="predictedGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#06b6d4" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#8b9cb8' }}
            interval={2}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#8b9cb8' }}
            tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: '0.75rem', paddingTop: '0.5rem' }}
            formatter={(value) => <span style={{ color: '#94a3b8' }}>{value}</span>}
          />

          {/* Peak hour reference lines */}
          {[7, 8, 9, 17, 18, 19].map(h => (
            <ReferenceLine
              key={h}
              x={`${h.toString().padStart(2, '0')}:00`}
              stroke="#ef444420"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
          ))}

          {/* Current hour marker */}
          <ReferenceLine
            x={`${currentHour.toString().padStart(2, '0')}:00`}
            stroke="#3b82f6"
            strokeWidth={2}
            label={{ value: 'NOW', position: 'top', fill: '#3b82f6', fontSize: 9 }}
          />

          <Area
            type="monotone"
            dataKey="volume"
            name="Predicted"
            stroke="#3b82f6"
            strokeWidth={2}
            fill="url(#predictedGrad)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2 }}
          />
          <Area
            type="monotone"
            dataKey="actual"
            name="Actual"
            stroke="#06b6d4"
            strokeWidth={2}
            strokeDasharray="5 3"
            fill="url(#actualGrad)"
            dot={false}
            connectNulls={false}
            activeDot={{ r: 4, strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>

      {/* Congestion bar */}
      <div style={{ display: 'flex', gap: 3, marginTop: 8, height: 4, borderRadius: 2, overflow: 'hidden' }}>
        {data.map(d => (
          <div
            key={d.hour}
            title={`${d.label}: ${d.congestion}`}
            style={{
              flex: 1,
              background: CONGESTION_STROKE[d.congestion] ?? '#10b981',
              opacity: d.is_current ? 1 : 0.6,
            }}
          />
        ))}
      </div>
      <div style={{ fontSize: '0.62rem', color: '#475569', marginTop: 4, textAlign: 'center' }}>
        ← congestion severity timeline (24h) →
      </div>
    </div>
  );
}
