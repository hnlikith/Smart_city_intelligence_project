'use client';
import { useState, useEffect } from 'react';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import { wasteApi } from '@/lib/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const ZONES = ['Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E'];

export default function WastePage() {
  const [form, setForm] = useState({
    zone: 'Zone A', current_fill_level: 72, collection_frequency_days: 3, population_density: 5000
  });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState<any[]>([]);
  const [zonesLoading, setZonesLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadZones(); }, []);

  const loadZones = async () => {
    setZonesLoading(true);
    try {
      const data = await wasteApi.zones();
      setZones(data.zones || []);
    } catch {
      // Use mock data if ML not running
      setZones([
        { zone: 'Zone A', fill_level: 45.2, priority: 'LOW', last_collection: '1 days ago' },
        { zone: 'Zone B', fill_level: 78.6, priority: 'HIGH', last_collection: '2 days ago' },
        { zone: 'Zone C', fill_level: 23.1, priority: 'LOW', last_collection: '3 days ago' },
        { zone: 'Zone D', fill_level: 91.8, priority: 'CRITICAL', last_collection: '4 days ago' },
        { zone: 'Zone E', fill_level: 61.4, priority: 'MEDIUM', last_collection: '5 days ago' },
      ]);
    } finally {
      setZonesLoading(false);
    }
  };

  const handlePredict = async () => {
    setLoading(true); setError(''); setResult(null);
    try {
      const data = await wasteApi.predict(form);
      setResult(data);
    } catch {
      setError('⚠️ Could not reach API or ML service. Make sure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const priorityBadge = (p: string) => {
    const map: any = { CRITICAL: 'badge-red', HIGH: 'badge-amber', MEDIUM: 'badge-blue', LOW: 'badge-green' };
    return map[p] || 'badge-blue';
  };

  const fillColor = (fill: number) =>
    fill >= 85 ? '#ef4444' : fill >= 65 ? '#f59e0b' : '#10b981';

  const critical = zones.filter(z => z.fill_level >= 85).length;
  const needsCollection = zones.filter(z => z.fill_level >= 65).length;

  return (
    <>
      <PageHeader title="Waste Management" subtitle="Intelligent collection scheduling and fill-level monitoring" />
      <div className="page-body">

        <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
          <KpiCard label="Total Zones" value={zones.length || 5} icon="🗺️" color="blue" subtitle="active collection zones" />
          <KpiCard label="Critical Zones" value={critical} icon="🚨" trendDir="down" color="amber" subtitle="≥ 85% fill level" />
          <KpiCard label="Need Collection" value={needsCollection} icon="🚛" color="purple" subtitle="≥ 65% fill level" />
          <KpiCard label="Avg Fill Level" value={zones.length ? `${Math.round(zones.reduce((s, z) => s + z.fill_level, 0) / zones.length)}%` : '--'} icon="📊" color="green" subtitle="across all zones" />
        </div>

        <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
          {/* Prediction Form */}
          <div className="card">
            <div className="section-header">
              <div className="section-title">Collection Scheduler</div>
            </div>
            <div className="form-group">
              <label className="form-label">Zone</label>
              <select className="form-select" value={form.zone}
                onChange={e => setForm({ ...form, zone: e.target.value })}>
                {ZONES.map(z => <option key={z}>{z}</option>)}
              </select>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Current Fill Level (%)</label>
                <input type="range" min={0} max={100} value={form.current_fill_level}
                  onChange={e => setForm({ ...form, current_fill_level: +e.target.value })}
                  style={{ width: '100%', accentColor: fillColor(form.current_fill_level) }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>0%</span>
                  <span style={{ fontSize: '0.875rem', fontWeight: 700, color: fillColor(form.current_fill_level) }}>
                    {form.current_fill_level}%
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>100%</span>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Collection Frequency (days)</label>
                <input type="number" className="form-input" value={form.collection_frequency_days}
                  onChange={e => setForm({ ...form, collection_frequency_days: +e.target.value })} min={1} max={7} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Population Density (per km²)</label>
              <input type="number" className="form-input" value={form.population_density}
                onChange={e => setForm({ ...form, population_density: +e.target.value })} min={100} max={50000} />
            </div>
            <button className="btn btn-primary" onClick={handlePredict} disabled={loading} style={{ width: '100%' }}>
              {loading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Analyzing...</> : '🗑️ Predict Collection Schedule'}
            </button>

            {error && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontSize: '0.82rem', color: '#ef4444' }}>
                {error}
              </div>
            )}

            {result && (
              <div className={`result-panel ${result.needs_immediate_collection ? 'danger' : 'warning'}`} style={{ marginTop: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 700, fontSize: '1.4rem' }}>
                    {result.predicted_full_in_hours}h
                    <span style={{ fontSize: '0.85rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 6 }}>until full</span>
                  </div>
                  <span className={`badge ${priorityBadge(result.priority)}`}>{result.priority}</span>
                </div>
                {[
                  ['Zone', result.zone],
                  ['Needs Immediate', result.needs_immediate_collection ? '🚨 YES' : '✅ No'],
                  ['Recommended Time', result.recommended_collection_time],
                  ['Estimated Waste', `${result.estimated_waste_kg} kg`],
                ].map(([k, v]) => (
                  <div key={k as string} className="result-row">
                    <span className="result-key">{k}</span>
                    <span className="result-value">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Zone Fill Chart */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">Zone Fill Levels</div>
                <div className="section-subtitle">Real-time capacity monitoring</div>
              </div>
              <button onClick={loadZones} className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }}>
                ↻ Refresh
              </button>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={zones} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#8b9cb8' }} tickFormatter={v => `${v}%`} />
                <YAxis type="category" dataKey="zone" tick={{ fontSize: 11, fill: '#8b9cb8' }} width={55} />
                <Tooltip formatter={(v: any) => [`${Number(v).toFixed(1)}%`, 'Fill Level']} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                <Bar dataKey="fill_level" radius={[0, 4, 4, 0]}>
                  {zones.map((z, i) => <Cell key={i} fill={fillColor(z.fill_level)} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Zone Table */}
            <div className="table-wrapper" style={{ marginTop: '1rem' }}>
              <table>
                <thead>
                  <tr>
                    <th>Zone</th>
                    <th>Fill Level</th>
                    <th>Priority</th>
                    <th>Last Collection</th>
                  </tr>
                </thead>
                <tbody>
                  {zones.map(z => (
                    <tr key={z.zone}>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{z.zone}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div className="progress-bar" style={{ width: 60 }}>
                            <div className="progress-fill" style={{ width: `${z.fill_level}%`, background: fillColor(z.fill_level) }} />
                          </div>
                          <span style={{ color: fillColor(z.fill_level), fontWeight: 600 }}>{Number(z.fill_level).toFixed(1)}%</span>
                        </div>
                      </td>
                      <td><span className={`badge ${priorityBadge(z.priority)}`}>{z.priority}</span></td>
                      <td>{z.last_collection}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}
