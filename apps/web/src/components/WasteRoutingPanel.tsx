'use client';
import { useState } from 'react';

interface RouteResult { success: boolean; zonesCollected: number; trafficHotspotsAvoided: number; instructions: string; }

export default function WasteRoutingPanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState<RouteResult | null>(null);

  const optimizeRoutes = async () => {
    setLoading(true); setResult(null);
    try {
      const res = await fetch('http://localhost:4000/api/v1/waste/dispatch-routes', { method: 'POST' });
      if (!res.ok) throw new Error('API failed');
      setResult(await res.json());
    } catch { alert('Failed to optimize routes.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="command-panel orange">
      <div className="panel-header">
        <div className="panel-icon orange">♻️</div>
        <div><div className="panel-title orange">Traffic-Aware Waste Routing</div></div>
      </div>
      <p className="panel-desc">
        Identifies bins &gt;85% full and generates collection routes that bypass ML-predicted traffic hotspots — reducing civic fuel costs and minimising congestion impact.
      </p>

      <button onClick={optimizeRoutes} disabled={loading} className="btn btn-orange">
        {loading
          ? <><span className="spinner" style={{ width: 14, height: 14, borderTopColor: '#fff' }} /> Computing...</>
          : <>🗺 Generate 5AM Routes</>}
      </button>

      {result && (
        <div className="alert-strip success" style={{ flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ fontWeight: 700, marginBottom: '0.2rem' }}>✅ Route Dispatch Complete</div>
          <div style={{ fontSize: '0.78rem', opacity: 0.85 }}>Zones: {result.zonesCollected} · Hotspots bypassed: {result.trafficHotspotsAvoided}</div>
          <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>{result.instructions}</div>
        </div>
      )}
    </div>
  );
}
