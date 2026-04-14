'use client';
import { useState, useEffect } from 'react';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import { waterApi } from '@/lib/api';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, ReferenceLine, Legend
} from 'recharts';

const SENSOR_PRESETS = [
  { id: 'SENSOR-001', usage: 1200, pressure: 3.2, ph: 7.1, temp: 22 },
  { id: 'SENSOR-002', usage: 3200, pressure: 3.8, ph: 7.3, temp: 23 },  // anomaly - high usage
  { id: 'SENSOR-003', usage: 950,  pressure: 6.8, ph: 7.0, temp: 21 },  // anomaly - high pressure
  { id: 'SENSOR-004', usage: 1100, pressure: 2.9, ph: 5.1, temp: 22 },  // anomaly - pH
  { id: 'SENSOR-005', usage: 180,  pressure: 3.1, ph: 7.2, temp: 22 },  // anomaly - low flow
];

const generateTimeSeriesData = () =>
  Array.from({ length: 24 }, (_, h) => ({
    hour: `${h}:00`,
    usage: Math.round(900 + Math.sin(h * 0.4) * 200 + Math.random() * 80),
    pressure: +(3.0 + Math.sin(h * 0.3) * 0.4 + Math.random() * 0.2).toFixed(2),
  }));

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: '0.75rem 1rem', fontSize: '0.8rem' }}>
        <div style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>{label}</div>
        {payload.map((p: any, i: number) => (
          <div key={i} style={{ color: p.color, fontWeight: 600 }}>{p.name}: {p.value}</div>
        ))}
      </div>
    );
  }
  return null;
};

export default function WaterPage() {
  const [form, setForm] = useState({ sensor_id: 'SENSOR-001', usage_liters: 1200, pressure_bar: 3.2, temperature: 22, ph_level: 7.2 });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [sensors, setSensors] = useState<any[]>([]);
  const [timeData] = useState(generateTimeSeriesData());
  const [error, setError] = useState('');

  useEffect(() => { loadSensors(); }, []);

  const loadSensors = async () => {
    try {
      const data = await waterApi.sensors();
      setSensors(data.sensors || []);
    } catch {
      setSensors([
        { sensor_id: 'SENSOR-001', status: 'normal',  last_reading: 1180.2, pressure: 3.21 },
        { sensor_id: 'SENSOR-002', status: 'anomaly', last_reading: 3210.0, pressure: 3.78 },
        { sensor_id: 'SENSOR-003', status: 'anomaly', last_reading: 952.5,  pressure: 6.82 },
        { sensor_id: 'SENSOR-004', status: 'normal',  last_reading: 1090.3, pressure: 2.95 },
        { sensor_id: 'SENSOR-005', status: 'anomaly', last_reading: 183.1,  pressure: 3.11 },
        { sensor_id: 'SENSOR-006', status: 'normal',  last_reading: 1340.9, pressure: 3.55 },
        { sensor_id: 'SENSOR-007', status: 'normal',  last_reading: 1015.8, pressure: 3.08 },
      ]);
    }
  };

  const applyPreset = (preset: typeof SENSOR_PRESETS[0]) => {
    setForm({ sensor_id: preset.id, usage_liters: preset.usage, pressure_bar: preset.pressure, ph_level: preset.ph, temperature: preset.temp });
    setResult(null);
  };

  const handleAnalyze = async () => {
    setLoading(true); setError(''); setResult(null);
    try {
      const data = await waterApi.analyze(form);
      setResult(data);
    } catch (e: any) {
      console.error(e);
      setError(`⚠️ Error: ${e.message || 'Network issue'}. API URL: ${process.env.NEXT_PUBLIC_API_URL}`);
    } finally {
      setLoading(false);
    }
  };

  const anomalyCount = sensors.filter(s => s.status === 'anomaly').length;
  const normalCount = sensors.filter(s => s.status === 'normal').length;

  const severityColor = (s: string) => {
    const map: any = { NONE: '#10b981', MEDIUM: '#f59e0b', HIGH: '#f97316', CRITICAL: '#ef4444' };
    return map[s] || '#8b9cb8';
  };

  return (
    <>
      <PageHeader title="Water Analytics" subtitle="ML-powered anomaly detection across city water sensor network" />
      <div className="page-body">

        {/* KPIs */}
        <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
          <KpiCard label="Total Sensors" value={sensors.length || 7} icon="📡" color="blue" subtitle="active IoT sensors" />
          <KpiCard label="Anomalies Detected" value={anomalyCount} icon="⚠️" trendDir="down" color="amber" subtitle="require investigation" />
          <KpiCard label="Normal Sensors" value={normalCount} icon="✅" trend="stable" trendDir="up" color="green" subtitle="operating within range" />
          <KpiCard label="Avg Usage" value="1,124 L" icon="💧" color="purple" subtitle="per sensor today" />
        </div>

        <div className="grid-1-2" style={{ marginBottom: '1.25rem' }}>
          {/* Analysis Form */}
          <div className="card">
            <div className="section-header">
              <div className="section-title">Anomaly Detector</div>
            </div>

            {/* Quick Presets */}
            <div style={{ marginBottom: '1rem' }}>
              <div className="form-label" style={{ marginBottom: '0.5rem' }}>Quick Presets</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {SENSOR_PRESETS.map(p => (
                  <button key={p.id} onClick={() => applyPreset(p)} className="btn btn-secondary"
                    style={{ fontSize: '0.72rem', padding: '0.3rem 0.6rem' }}>
                    {p.id}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Sensor ID</label>
              <input type="text" className="form-input" value={form.sensor_id}
                onChange={e => setForm({ ...form, sensor_id: e.target.value })} />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Usage (Liters)</label>
                <input type="number" className="form-input" value={form.usage_liters}
                  onChange={e => setForm({ ...form, usage_liters: +e.target.value })} min={0} />
              </div>
              <div className="form-group">
                <label className="form-label">Pressure (bar)</label>
                <input type="number" className="form-input" value={form.pressure_bar}
                  onChange={e => setForm({ ...form, pressure_bar: +e.target.value })} min={0} max={10} step={0.1} />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Temperature (°C)</label>
                <input type="number" className="form-input" value={form.temperature}
                  onChange={e => setForm({ ...form, temperature: +e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">pH Level (0–14)</label>
                <input type="number" className="form-input" value={form.ph_level}
                  onChange={e => setForm({ ...form, ph_level: +e.target.value })} min={0} max={14} step={0.1} />
              </div>
            </div>

            <button className="btn btn-primary" onClick={handleAnalyze} disabled={loading} style={{ width: '100%' }}>
              {loading
                ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Analyzing...</>
                : '🔍 Detect Anomaly'}
            </button>

            {error && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontSize: '0.82rem', color: '#ef4444' }}>
                {error}
              </div>
            )}

            {result && (
              <div className={`result-panel ${result.anomaly_flag ? 'danger' : ''}`} style={{ marginTop: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 700, fontSize: '1.5rem', color: result.anomaly_flag ? '#ef4444' : '#10b981' }}>
                    {result.anomaly_flag ? '⚠️ ANOMALY' : '✅ NORMAL'}
                  </div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: severityColor(result.severity) }}>
                    {result.severity}
                  </span>
                </div>
                {[
                  ['Sensor ID', result.sensor_id],
                  ['Anomaly Score', (result.anomaly_score * 100).toFixed(1) + '%'],
                  ['Anomaly Type', result.anomaly_type || 'None'],
                  ['Action', result.recommended_action],
                ].map(([k, v]) => (
                  <div key={k as string} className="result-row">
                    <span className="result-key">{k}</span>
                    <span className="result-value" style={{ fontSize: '0.8rem', maxWidth: '60%', textAlign: 'right' }}>{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Usage Timeline Chart */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">24-Hour Usage & Pressure</div>
                <div className="section-subtitle">City-wide sensor readings</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={timeData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#8b9cb8' }} interval={3} />
                <YAxis yAxisId="usage" tick={{ fontSize: 10, fill: '#8b9cb8' }} />
                <YAxis yAxisId="pressure" orientation="right" tick={{ fontSize: 10, fill: '#8b9cb8' }} domain={[0, 8]} />
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={(v) => <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{v}</span>} />
                <ReferenceLine yAxisId="usage" y={2500} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Alert', fill: '#ef4444', fontSize: 10 }} />
                <Line yAxisId="usage" type="monotone" dataKey="usage" name="Usage (L)" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                <Line yAxisId="pressure" type="monotone" dataKey="pressure" name="Pressure (bar)" stroke="#06b6d4" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>

            {/* Sensor Grid */}
            <div style={{ marginTop: '1.25rem' }}>
              <div className="section-title" style={{ marginBottom: '0.75rem', fontSize: '0.9rem' }}>Sensor Network Status</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '0.6rem' }}>
                {sensors.map(s => (
                  <div key={s.sensor_id} style={{
                    background: s.status === 'anomaly' ? 'rgba(239,68,68,0.06)' : 'rgba(16,185,129,0.06)',
                    border: `1px solid ${s.status === 'anomaly' ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.15)'}`,
                    borderRadius: 8, padding: '0.75rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>{s.sensor_id}</span>
                      <span className={`status-dot ${s.status === 'anomaly' ? 'danger' : 'online'}`} />
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      {Number(s.last_reading).toFixed(0)} L · {Number(s.pressure).toFixed(2)} bar
                    </div>
                    {s.status === 'anomaly' && (
                      <span className="badge badge-red" style={{ marginTop: '0.35rem', fontSize: '0.62rem' }}>ANOMALY</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Anomaly Type Reference */}
        <div className="card">
          <div className="section-title" style={{ marginBottom: '1rem' }}>Anomaly Classification Reference</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            {[
              { type: 'HIGH_CONSUMPTION', icon: '📈', color: '#ef4444', desc: 'Usage > 2500L. Possible leak or unauthorized draw.' },
              { type: 'LOW_FLOW', icon: '📉', color: '#f59e0b', desc: 'Usage < 200L. Possible pipe blockage.' },
              { type: 'HIGH_PRESSURE', icon: '🔴', color: '#f97316', desc: 'Pressure > 5.5 bar. Check regulators.' },
              { type: 'LOW_PRESSURE', icon: '🟡', color: '#f59e0b', desc: 'Pressure < 1.5 bar. Possible pipe burst.' },
              { type: 'PH_ANOMALY', icon: '🧪', color: '#8b5cf6', desc: 'pH < 6.0 or > 9.0. Water quality issue.' },
            ].map(a => (
              <div key={a.type} style={{ background: `${a.color}10`, border: `1px solid ${a.color}25`, borderRadius: 8, padding: '1rem' }}>
                <div style={{ fontSize: '1.3rem', marginBottom: '0.4rem' }}>{a.icon}</div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: a.color, marginBottom: '0.3rem' }}>{a.type}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{a.desc}</div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </>
  );
}
