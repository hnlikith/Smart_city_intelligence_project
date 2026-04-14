'use client';
import { useState } from 'react';
import * as h3 from 'h3-js';

const PIPE_ZONES = [
  { name: 'Majestic Bus Stand',  lat: 12.9766, lng: 77.5713 },
  { name: 'JP Nagar Phase 2',   lat: 12.9073, lng: 77.5835 },
  { name: 'Whitefield Main Rd', lat: 12.9698, lng: 77.7499 },
];

export default function PipeBurstSimulationPanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState<{ loss: number; zone: string } | null>(null);

  const triggerBurst = async () => {
    setLoading(true); setResult(null);
    try {
      const zone = PIPE_ZONES[Math.floor(Math.random() * PIPE_ZONES.length)];
      const hex  = h3.latLngToCell(zone.lat, zone.lng, 8);
      const res  = await fetch('http://localhost:4000/api/v1/water/simulate-burst', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hex })
      });
      if (!res.ok) throw new Error('API failed');
      const data = await res.json();
      setResult({ loss: data.details.estimatedLoss, zone: zone.name });
    } catch { alert('Failed to trigger pipe burst simulation.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="command-panel red">
      <div className="panel-header">
        <div className="panel-icon red">🚰</div>
        <div><div className="panel-title red">NRW Pipe Burst Detection</div></div>
      </div>
      <p className="panel-desc">
        Cross-references reservoir supply vs. smart-meter consumption per H3 hex. A massive variance flags an underground rupture — crew dispatch auto-triggers within seconds.
      </p>

      <button onClick={triggerBurst} disabled={loading} className="btn btn-red">
        {loading
          ? <><span className="spinner" style={{ width: 14, height: 14, borderTopColor: '#fff' }} /> Simulating...</>
          : <>💥 Simulate Pipe Burst</>}
      </button>

      {result && (
        <div className="alert-strip danger" style={{ flexDirection: 'column', gap: '0.25rem' }}>
          <div style={{ fontWeight: 700 }}>🚨 CRITICAL: Burst Detected — {result.zone}</div>
          <div style={{ fontSize: '0.78rem', opacity: 0.85 }}>Estimated NRW Loss: {result.loss.toLocaleString()} L. Engineering crew dispatched!</div>
        </div>
      )}
    </div>
  );
}
