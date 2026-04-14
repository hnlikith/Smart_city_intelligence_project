'use client';
import { useState } from 'react';

const LOCATIONS = [
  { name: 'MG Road',                       lat: 12.9716, lng: 77.5946 },
  { name: 'Indiranagar',                   lat: 12.9784, lng: 77.6408 },
  { name: 'Koramangala',                   lat: 12.9352, lng: 77.6245 },
  { name: 'Whitefield',                    lat: 12.9698, lng: 77.7499 },
  { name: 'Fortis Hospital (Bannerghatta)',lat: 12.8795, lng: 77.6408 },
  { name: 'Yeshwanthpur',                  lat: 13.0100, lng: 77.5500 },
];

export default function EmergencyDispatchPanel() {
  const [startIdx, setStartIdx] = useState(0);
  const [endIdx,   setEndIdx]   = useState(4);
  const [loading,  setLoading]  = useState(false);
  const [success,  setSuccess]  = useState('');
  const [error,    setError]    = useState('');

  const triggerCorridor = async () => {
    if (startIdx === endIdx) { setError('Origin and destination cannot be the same.'); return; }
    setLoading(true); setSuccess(''); setError('');

    try {
      const start = LOCATIONS[startIdx];
      const end   = LOCATIONS[endIdx];

      const res = await fetch('http://localhost:4000/api/v1/dispatch/green-corridor', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startLat: start.lat, startLng: start.lng,
          endLat:   end.lat,   endLng:   end.lng,
          type:     'AMBULANCE',
        }),
      });

      if (!res.ok) throw new Error(`API error ${res.status}`);
      const data = await res.json();

      setSuccess(`Green Corridor active! ${start.name} → ${end.name} (${data.path_h3_indexes?.length ?? '?'} cells)`);
      setTimeout(() => setSuccess(''), 9000);

      // 🗺 Fire event so CityMap renders the route IMMEDIATELY
      // (doesn't require Supabase Realtime to be enabled on the table)
      window.dispatchEvent(new CustomEvent('emergency_dispatched', { detail: data }));

    } catch (e: any) {
      setError('Failed to trigger. Is the API running on port 4000?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="command-panel green">
      <div className="panel-header">
        <div className="panel-icon green">🚨</div>
        <div>
          <div className="panel-title green">Emergency Green Corridor</div>
        </div>
      </div>
      <p className="panel-desc">
        Preempts all traffic signals along an ambulance path and forces surrounding H3
        grid cells to Low congestion — clearing the road before the vehicle arrives.
      </p>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '0.85rem' }}>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <label className="form-label">From</label>
          <select value={startIdx} onChange={e => { setStartIdx(+e.target.value); setError(''); }} className="form-select">
            {LOCATIONS.map((l, i) => <option key={i} value={i}>{l.name}</option>)}
          </select>
        </div>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <label className="form-label">Destination</label>
          <select value={endIdx} onChange={e => { setEndIdx(+e.target.value); setError(''); }} className="form-select">
            {LOCATIONS.map((l, i) => <option key={i} value={i}>{l.name}</option>)}
          </select>
        </div>
      </div>

      <button onClick={triggerCorridor} disabled={loading} className="btn btn-green" style={{ width: '100%' }}>
        {loading
          ? <><span className="spinner" style={{ width: 14, height: 14, borderTopColor: '#fff' }} /> Initializing corridor...</>
          : <>🚑 Dispatch Ambulance</>}
      </button>

      {success && (
        <div className="alert-strip success">
          <span style={{ animation: 'pulse 1.5s infinite', flexShrink: 0 }}>●</span>
          <span>{success} — route rendered on map.</span>
        </div>
      )}
      {error && (
        <div className="alert-strip danger">
          <span style={{ flexShrink: 0 }}>⚠️</span> {error}
        </div>
      )}
    </div>
  );
}
