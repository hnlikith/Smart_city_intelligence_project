'use client';
import { useState, useCallback, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import { trafficApi } from '@/lib/api';
import EmergencyDispatchPanel from '@/components/EmergencyDispatchPanel';
import MonsoonSimulationPanel from '@/components/MonsoonSimulationPanel';
import WasteRoutingPanel from '@/components/WasteRoutingPanel';
import PipeBurstSimulationPanel from '@/components/PipeBurstSimulationPanel';
import SignalOptimizationPanel from '@/components/SignalOptimizationPanel';

const CityMap = dynamic(() => import('@/components/CityMap'), {
  ssr: false,
  loading: () => (
    <div style={{
      height: 580, background: 'linear-gradient(135deg, #060b14, #0d1526)',
      borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 14, position: 'relative', overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: 'linear-gradient(rgba(59,130,246,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.04) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
      }} />
      <div style={{
        width: 44, height: 44, border: '3px solid rgba(59,130,246,0.3)',
        borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 0.9s linear infinite'
      }} />
      <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', letterSpacing: '0.04em' }}>
        Loading city intelligence grid…
      </span>
    </div>
  )
});

const TrafficHistoryChart = dynamic(() => import('@/components/TrafficHistoryChart'), { ssr: false });

export default function TrafficPage() {
  const [totalTrafficVolume, setTotalTrafficVolume] = useState(0);
  const [severeHotspots, setSevereHotspots]         = useState(0);
  const [totalCells, setTotalCells]                 = useState(0);
  const [highCount, setHighCount]                   = useState(0);
  const [isLoading, setIsLoading]                   = useState(true);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchTrafficMetrics = useCallback(async () => {
    try {
      const snapshot = await trafficApi.citySnapshot();
      if (snapshot?.cells?.length > 0) {
        setTotalCells(snapshot.cells.length);
        setTotalTrafficVolume(snapshot.cells.reduce((s: number, c: any) => s + c.predicted_volume, 0));
        setSevereHotspots(snapshot.cells.filter((c: any) => c.congestion_level === 'Severe').length);
        setHighCount(snapshot.cells.filter((c: any) => c.congestion_level === 'High').length);
      }
    } catch { /* keep previous */ }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => {
    fetchTrafficMetrics();
    intervalRef.current = setInterval(fetchTrafficMetrics, 30_000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [fetchTrafficMetrics]);

  const cityStatus = severeHotspots > 15 ? '🔴 Critical' : severeHotspots > 6 ? '🟠 Elevated' : '🟢 Normal';

  return (
    <>
      <PageHeader
        title="Traffic Command Center"
        subtitle="Real-time hexagonal grid intelligence across all of Bangalore"
      />
      <div className="page-body">

        {/* ── Live Status Bar ── */}
        <div className="live-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="status-dot online" />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Live · All Bangalore zones · ML inference pipeline · 30s refresh
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>City Status:</span>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{isLoading ? '—' : cityStatus}</span>
          </div>
        </div>

        {/* ── KPI Row ── */}
        <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
          <KpiCard
            label="Active H3 Cells"
            value={totalCells > 0 ? `~${Math.round(totalCells / 10) * 10}` : '—'}
            icon="⬡" trend="Live" trendDir="up" color="purple" subtitle="Resolution 8"
          />
          <KpiCard
            label="City-Wide Volume"
            value={totalTrafficVolume > 0 ? totalTrafficVolume.toLocaleString() : '—'}
            icon="🚗" trend="veh/hr" trendDir="up" color="blue" subtitle="Aggregated across grid"
          />
          <KpiCard
            label="Severe Hotspots"
            value={isLoading ? '—' : severeHotspots.toString()}
            icon="🔴" trend={severeHotspots > 0 ? 'Active' : 'Clear'} trendDir={severeHotspots > 0 ? 'down' : 'up'} color="amber" subtitle="currently detected"
          />
          <KpiCard
            label="High Congestion"
            value={isLoading ? '—' : highCount.toString()}
            icon="🟠" trend={highCount > 0 ? 'Active' : 'Clear'} trendDir={highCount > 0 ? 'down' : 'up'} color="green" subtitle="zones elevated"
          />
        </div>

        {/* ── City Map ── */}
        <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
          <div className="section-header">
            <div>
              <div className="section-title">City-Wide Hotspot Monitor</div>
              <div className="section-subtitle">ML-predicted real-time traffic density across Bangalore</div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span className="badge badge-blue">📡 H3 Grid</span>
              <span className="realtime-badge"><span style={{ animation: 'pulse 2s infinite' }}>●</span> 30s Refresh</span>
            </div>
          </div>
          <div style={{ height: 580, borderRadius: 10, overflow: 'hidden', position: 'relative' }}>
            <div className="map-scanner" />
            <CityMap />
          </div>
        </div>

        {/* ── Operations Command Center ── */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="section-header" style={{ marginBottom: '0.5rem' }}>
            <div>
              <div className="section-title">⚡ Operations Command Center</div>
              <div className="section-subtitle">Real-world simulation controls — trigger, monitor and respond to live city events</div>
            </div>
          </div>
          <div className="command-panels-grid">
            <EmergencyDispatchPanel />
            <MonsoonSimulationPanel />
            <WasteRoutingPanel />
            <PipeBurstSimulationPanel />
            <SignalOptimizationPanel />
          </div>
        </div>

        {/* ── Historical Chart ── */}
        <div className="card">
          <div className="section-header">
            <div>
              <div className="section-title">24-Hour Traffic Trend</div>
              <div className="section-subtitle">Historical ML-predicted congestion for selected Bangalore areas</div>
            </div>
          </div>
          <div style={{ maxWidth: '900px' }}>
            <TrafficHistoryChart defaultArea="MG Road" height={340} showAreaSelector={true} />
          </div>
        </div>

      </div>
    </>
  );
}
