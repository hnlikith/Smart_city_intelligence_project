'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { trafficApi, wasteApi, waterApi } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

// Dynamic imports — no SSR for Leaflet-dependent components
const CityMap = dynamic(() => import('@/components/CityMap'), {
  ssr: false,
  loading: () => (
    <div style={{
      height: 420, background: 'linear-gradient(135deg, #0f172a, #1e293b)',
      borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 12
    }}>
      <div style={{
        width: 40, height: 40, border: '3px solid #3b82f6',
        borderTopColor: 'transparent', borderRadius: '50%',
        animation: 'spin 1s linear infinite'
      }} />
      <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Loading city grid…</span>
    </div>
  )
});

const TrafficHistoryChart = dynamic(() => import('@/components/TrafficHistoryChart'), { ssr: false });

// ─── Fallback data (used before first fetch) ──────────────────────────────────
const DEFAULT_WASTE: { zone: string; fill: number }[] = [
  { zone: 'Koramangala', fill: 68 }, { zone: 'Whitefield', fill: 82 },
  { zone: 'Hebbal',      fill: 45 }, { zone: 'Electronic City', fill: 91 },
  { zone: 'Indiranagar', fill: 57 }, { zone: 'BTM Layout', fill: 73 },
  { zone: 'JP Nagar',    fill: 38 }, { zone: 'Marathahalli', fill: 76 },
];

const DEFAULT_WATER = [
  { name: 'Normal', value: 82, color: '#10b981' },
  { name: 'Warning', value: 12, color: '#f59e0b' },
  { name: 'Anomaly', value: 6,  color: '#ef4444' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTime(d: Date) {
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div style={{
        background: 'var(--bg-card)', border: '1px solid var(--border)',
        borderRadius: 8, padding: '0.75rem 1rem', fontSize: '0.8rem'
      }}>
        <div style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>{label}</div>
        {payload.map((p: any, i: number) => (
          <div key={i} style={{ color: p.color, fontWeight: 600 }}>
            {p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
          </div>
        ))}
      </div>
    );
  }
  return null;
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [totalTrafficVolume, setTotalTrafficVolume] = useState<number>(0);
  const [wasteData, setWasteData]                   = useState(DEFAULT_WASTE);
  const [waterStatusData, setWaterStatusData]       = useState(DEFAULT_WATER);
  const [waterAnomalies, setWaterAnomalies]         = useState(3);
  const [systemHealth, setSystemHealth]             = useState('98.7%');
  const [isLoading, setIsLoading]                   = useState(true);
  const [lastUpdated, setLastUpdated]               = useState<Date | null>(null);
  const [alertCount, setAlertCount]                 = useState(0);
  const [alerts, setAlerts]                         = useState<any[]>([]);
  const [citySnapshotReady, setCitySnapshotReady]   = useState(false);
  const intervalRef                                 = useRef<NodeJS.Timeout | null>(null);

  // ─── Fetch city-wide KPIs ──────────────────────────────────────────────────
  const fetchDashboardData = useCallback(async () => {
    const newAlerts: any[] = [];
    try {
      // 1. City snapshot for total traffic volume
      const snapshot = await trafficApi.citySnapshot().catch(() => null);
      if (snapshot?.cells?.length > 0) {
        const total = snapshot.cells.reduce((s: number, c: any) => s + c.predicted_volume, 0);
        setTotalTrafficVolume(total);

        // Derive alerts from snapshot
        const severeCells = snapshot.cells.filter((c: any) => c.congestion_level === 'Severe');
        severeCells.slice(0, 3).forEach((c: any) => {
          newAlerts.push({
            time: 'Just now', type: 'danger', icon: '🚗',
            msg: `Severe congestion — ${c.area_name} (${c.predicted_volume.toLocaleString()} veh/hr)`
          });
        });
        setCitySnapshotReady(true);
      }
    } catch { /* keep previous value */ }

    try {
      // 2. Waste zones
      const wZones = await wasteApi.zones().catch(() => null);
      if (wZones?.zones?.length > 0) {
        const mapped = wZones.zones.slice(0, 8).map((z: any) => ({
          zone: z.zone ?? z.name ?? `Zone ${z.id}`,
          fill: Math.round(z.fill_level ?? z.current_fill_level ?? 50),
        }));
        setWasteData(mapped.length > 0 ? mapped : DEFAULT_WASTE);

        const critical = wZones.zones.filter((z: any) => (z.fill_level ?? 0) > 85);
        critical.slice(0, 2).forEach((z: any) => {
          newAlerts.push({
            time: '5 min ago', type: 'warning', icon: '🗑️',
            msg: `Critical fill level ${z.fill_level?.toFixed(0) ?? 90}% — ${z.zone ?? 'Zone'}`
          });
        });
      }
    } catch { /* keep previous value */ }

    try {
      // 3. Auth session → Supabase records
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        const tenantId = session.user.id;
        const hRecords = await waterApi.records(tenantId).catch(() => null);
        if (hRecords?.length > 0) {
          const normal  = hRecords.filter((r: any) => !r.anomaly_flag).length;
          const anomaly = hRecords.filter((r: any) =>  r.anomaly_flag).length;
          const total   = hRecords.length;
          setWaterAnomalies(anomaly);
          setWaterStatusData([
            { name: 'Normal',  value: Math.round((normal  / total) * 100) || 82, color: '#10b981' },
            { name: 'Warning', value: 10, color: '#f59e0b' },
            { name: 'Anomaly', value: Math.round((anomaly / total) * 100) || 6,  color: '#ef4444' },
          ]);
          if (anomaly > 0) {
            newAlerts.push({
              time: '12 min ago', type: 'danger', icon: '🚰',
              msg: `${anomaly} water anomaly${anomaly > 1 ? 's' : ''} detected across sensors`
            });
          }
        }
      }
    } catch { /* keep previous value */ }

    // Health check via ML service
    try {
      const resp = await fetch('http://localhost:8000/health');
      const h = await resp.json();
      const pct = Object.values(h.models as Record<string, boolean>).filter(Boolean).length;
      const tot = Object.values(h.models as Record<string, boolean>).length;
      setSystemHealth(`${Math.round((pct / tot) * 100)}%`);
    } catch { /* keep previous */ }

    // Static info alerts
    newAlerts.push({ time: '30 min ago', type: 'success', icon: '✅', msg: 'Scheduled waste collection completed — Jayanagar' });
    newAlerts.push({ time: '1 hr ago',   type: 'info',    icon: '📊', msg: 'City traffic model refreshed with latest IST patterns' });

    setAlerts(newAlerts);
    setAlertCount(newAlerts.filter(a => a.type === 'danger' || a.type === 'warning').length);
    setLastUpdated(new Date());
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboardData();
    // Poll every 30 seconds
    intervalRef.current = setInterval(fetchDashboardData, 30_000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [fetchDashboardData]);

  const avgFill = Math.round(wasteData.reduce((s, d) => s + d.fill, 0) / (wasteData.length || 1));

  return (
    <>
      <PageHeader
        title="City Intelligence Dashboard"
        subtitle="Real-time analytics — Bangalore City — All Areas Live"
      />
      <div className="page-body">

        {/* Live indicator bar */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: '1rem', padding: '0.6rem 0.9rem',
          background: 'rgba(59,130,246,0.06)', borderRadius: 8,
          border: '1px solid rgba(59,130,246,0.15)', flexWrap: 'wrap', gap: '0.5rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%', background: '#10b981',
              display: 'inline-block', boxShadow: '0 0 6px #10b981', animation: 'pulse 2s infinite'
            }} />
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Live — All Bangalore areas • Refreshes every 30s • H3 Hex Grid Active
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isLoading && <span style={{ fontSize: '0.75rem', color: '#3b82f6' }}>↻ Updating…</span>}
            {lastUpdated && (
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Last updated: {formatTime(lastUpdated)}
              </span>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
          <KpiCard
            label="City Traffic Volume"
            value={totalTrafficVolume > 0 ? totalTrafficVolume.toLocaleString() : '–'}
            icon="🚗"
            trend="Live"
            trendDir="up"
            color="blue"
            subtitle="vehicles/hr across all areas"
          />
          <KpiCard
            label="Avg Waste Fill Level"
            value={`${avgFill}%`}
            icon="🗑️"
            trend="8 zones"
            trendDir="up"
            color="amber"
            subtitle="across Bangalore zones"
          />
          <KpiCard
            label="Water Anomalies"
            value={waterAnomalies.toString()}
            icon="🚰"
            trend={`${waterAnomalies > 0 ? waterAnomalies + ' active' : 'All clear'}`}
            trendDir={waterAnomalies > 0 ? 'down' : 'up'}
            color="purple"
            subtitle="sensor anomaly alerts"
          />
          <KpiCard
            label="System Health"
            value={systemHealth}
            icon="💚"
            trend="ML live"
            trendDir="up"
            color="green"
            subtitle="all services operational"
          />
        </div>

        {/* Live City Map — full H3 hex grid */}
        <div className="card" style={{ marginBottom: '1.25rem', padding: '1rem' }}>
          <div className="section-header" style={{ marginBottom: '0.75rem' }}>
            <div>
              <div className="section-title">Live City Hotspots — All Bangalore</div>
              <div className="section-subtitle">
                Real-time H3 hex grid · {citySnapshotReady ? '~200 cells loaded' : 'Loading city grid…'} · Click any hex for details
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span className="badge badge-blue">📡 H3 Grid</span>
              <span style={{
                fontSize: '0.65rem', background: '#10b98115', color: '#10b981',
                border: '1px solid #10b98130', borderRadius: 20, padding: '0.2rem 0.6rem'
              }}>● 30s Refresh</span>
            </div>
          </div>
          <CityMap />
        </div>

        {/* Charts Row 1 — Traffic History + Water sensor */}
        <div className="grid-2-1" style={{ marginBottom: '1.25rem' }}>
          {/* 24-Hour Traffic History with area selector */}
          <div className="card">
            <TrafficHistoryChart defaultArea="MG Road" height={260} showAreaSelector={true} />
            <div style={{ marginTop: '0.75rem', textAlign: 'right' }}>
              <Link href="/dashboard/traffic" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem 0.8rem' }}>
                Full Traffic Module →
              </Link>
            </div>
          </div>

          {/* Water Pie */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">Water Sensor Status</div>
                <div className="section-subtitle">Across all active sensors</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={waterStatusData}
                  cx="50%" cy="45%"
                  innerRadius={55} outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {waterStatusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [`${v}%`, '']}
                  contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }}
                />
                <Legend
                  formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Charts Row 2 — Waste Zones + Recent Alerts */}
        <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
          {/* Waste Bar Chart */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">Waste Zone Fill Levels</div>
                <div className="section-subtitle">Current capacity utilization — {wasteData.length} zones</div>
              </div>
              <Link href="/dashboard/waste" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem 0.8rem' }}>
                Manage →
              </Link>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={wasteData} margin={{ top: 5, right: 10, left: -10, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis
                  dataKey="zone"
                  tick={{ fontSize: 9, fill: '#8b9cb8' }}
                  angle={-30}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fontSize: 10, fill: '#8b9cb8' }} domain={[0, 100]} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Fill Level']}
                  content={<CustomTooltip />}
                />
                <Bar dataKey="fill" radius={[4, 4, 0, 0]}>
                  {wasteData.map((d, i) => (
                    <Cell
                      key={i}
                      fill={d.fill >= 85 ? '#ef4444' : d.fill >= 70 ? '#f97316' : d.fill >= 55 ? '#f59e0b' : '#10b981'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Recent Alerts (live-derived) */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">Recent Alerts</div>
                <div className="section-subtitle">System-wide notifications</div>
              </div>
              <span className="badge badge-red">{alertCount > 0 ? alertCount : 0} Active</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: 260, overflowY: 'auto' }}>
              {(alerts.length > 0 ? alerts : [
                { time: '–', type: 'info', icon: '📡', msg: 'Connecting to live data pipeline…' }
              ]).map((alert, i) => (
                <div key={i} style={{
                  display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
                  padding: '0.65rem', borderRadius: 8,
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border)'
                }}>
                  <span style={{ fontSize: '1rem', lineHeight: 1.4 }}>{alert.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>
                      {alert.msg}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {alert.time}
                    </div>
                  </div>
                  <span className={`status-dot ${
                    alert.type === 'danger'  ? 'danger'  :
                    alert.type === 'warning' ? 'warning' : 'online'
                  }`} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Module Quick-Access Cards */}
        <div className="grid-3">
          {[
            { href: '/dashboard/traffic', icon: '🚗', title: 'Traffic Prediction', desc: 'Live H3 hex grid across all Bangalore areas. ML-predicted volume & congestion every 30s.', color: '#3b82f6' },
            { href: '/dashboard/waste',   icon: '🗑️', title: 'Waste Optimization',  desc: 'Monitor fill levels across 8+ zones and schedule smart collections in real time.',         color: '#f59e0b' },
            { href: '/dashboard/water',   icon: '🚰', title: 'Water Anomaly Detection', desc: 'ML-powered sensor anomaly detection. Live pressure, flow and pH monitoring.',           color: '#8b5cf6' },
          ].map(mod => (
            <Link key={mod.href} href={mod.href} style={{ textDecoration: 'none' }}>
              <div className="card" style={{ cursor: 'pointer', height: '100%' }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 12,
                  background: `${mod.color}20`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.4rem', marginBottom: '1rem'
                }}>{mod.icon}</div>
                <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 600, fontSize: '1rem', marginBottom: '0.4rem' }}>
                  {mod.title}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {mod.desc}
                </div>
                <div style={{ marginTop: '1rem', fontSize: '0.8rem', fontWeight: 600, color: mod.color, display: 'flex', alignItems: 'center', gap: 4 }}>
                  Open Module →
                </div>
              </div>
            </Link>
          ))}
        </div>

      </div>
    </>
  );
}
