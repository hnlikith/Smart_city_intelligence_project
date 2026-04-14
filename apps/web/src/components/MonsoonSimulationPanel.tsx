'use client';
import { useState } from 'react';
import * as h3 from 'h3-js';

const FLOOD_ZONES = [
  { name: 'Silk Board Junction',  lat: 12.9176, lng: 77.6237 },
  { name: 'Outer Ring Road',      lat: 12.9355, lng: 77.6868 },
  { name: 'Marathahalli Bridge',  lat: 12.9591, lng: 77.6986 },
  { name: 'Hebbal Flyover',       lat: 13.0358, lng: 77.5970 },
  { name: 'KR Puram Bridge',      lat: 13.0197, lng: 77.6987 },
];

export default function MonsoonSimulationPanel() {
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState('');

  const triggerMonsoon = async () => {
    setLoading(true); setSuccess('');
    try {
      const zones = FLOOD_ZONES.slice(0, 3 + Math.floor(Math.random() * 2));
      const hexes = zones.map(z => h3.latLngToCell(z.lat, z.lng, 8));
      const res = await fetch('http://localhost:4000/api/v1/water/simulate-monsoon', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hexes })
      });
      if (!res.ok) throw new Error('API failed');
      setSuccess(`${zones.length} zones flooded — ${zones.map(z => z.name.split(' ')[0]).join(', ')}. Traffic rerouted!`);
      setTimeout(() => setSuccess(''), 7000);
    } catch { alert('Failed to trigger monsoon simulation.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="command-panel cyan">
      <div className="panel-header">
        <div className="panel-icon cyan">⛈️</div>
        <div><div className="panel-title cyan">Flash Flood Preemption</div></div>
      </div>
      <p className="panel-desc">
        Simulates sudden Bangalore monsoon flooding in critical underpasses. Instantly forces Severe congestion overrides and reroutes traffic away from waterlogged H3 zones.
      </p>

      <button onClick={triggerMonsoon} disabled={loading} className="btn btn-cyan">
        {loading
          ? <><span className="spinner" style={{ width: 14, height: 14, borderTopColor: '#fff' }} /> Simulating...</>
          : <>🌊 Simulate Monsoon Surge</>}
      </button>

      {success && (
        <div className="alert-strip warning">
          <span style={{ flexShrink: 0 }}>⚠️</span> {success}
        </div>
      )}
    </div>
  );
}
