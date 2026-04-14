'use client';
import { useState } from 'react';

interface SignalResult { success: boolean; totalIntersections: number; surgeOverrides: number; normalPhase: number; summary: string; }

const TIMING = [
  { label: 'LOW',      green: '45s', red: '20s', color: 'var(--accent-green)'  },
  { label: 'MODERATE', green: '55s', red: '25s', color: 'var(--accent-amber)'  },
  { label: 'HIGH',     green: '75s', red: '15s', color: 'var(--accent-orange)' },
  { label: 'SEVERE',   green: '90s', red: '10s', color: 'var(--accent-red)'    },
];

export default function SignalOptimizationPanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState<SignalResult | null>(null);

  const optimizeSignals = async () => {
    setLoading(true); setResult(null);
    try {
      const res = await fetch('http://localhost:4000/api/v1/traffic/optimize-signals', { method: 'POST' });
      if (!res.ok) throw new Error('API failed');
      setResult(await res.json());
    } catch { alert('Failed to compute signal plans. Is the API running?'); }
    finally { setLoading(false); }
  };

  return (
    <div className="command-panel amber">
      <div className="panel-header">
        <div className="panel-icon amber">🚦</div>
        <div><div className="panel-title amber">Adaptive Signal Intelligence</div></div>
      </div>
      <p className="panel-desc">
        Reads the live ML congestion grid and recomputes optimal green/red phase durations for every city intersection — dissolving gridlock before it cascades downstream.
      </p>

      {/* Timing legend */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
        {TIMING.map(t => (
          <div key={t.label} style={{
            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 6, padding: '0.35rem 0.6rem', minWidth: '72px',
          }}>
            <div style={{ fontSize: '0.6rem', color: t.color, fontWeight: 700, letterSpacing: '0.06em' }}>{t.label}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
              🟢 {t.green} &nbsp; 🔴 {t.red}
            </div>
          </div>
        ))}
      </div>

      <button onClick={optimizeSignals} disabled={loading} className="btn btn-amber">
        {loading
          ? <><span className="spinner" style={{ width: 14, height: 14, borderTopColor: '#0f172a' }} /> Computing...</>
          : <>⚡ Optimise All Signals</>}
      </button>

      {result && (
        <div className="alert-strip warning" style={{ flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ fontWeight: 700 }}>✅ Signal Plans Deployed — {result.totalIntersections} intersections</div>
          <div style={{ fontSize: '0.78rem', opacity: 0.85, display: 'flex', gap: '1.2rem' }}>
            <span>🟠 Surge: {result.surgeOverrides}</span>
            <span>🟢 Normal: {result.normalPhase}</span>
          </div>
        </div>
      )}
    </div>
  );
}
