'use client';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Polygon, Popup, useMap, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { trafficApi } from '@/lib/api';
import * as h3 from 'h3-js';
import { supabase } from '@/lib/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────
interface HexCell {
  h3_index: string;
  lat: number;
  lon: number;
  predicted_volume: number;
  congestion_level: string;
  area_name: string;
  hour: number;
  confidence: number;
}

interface Snapshot {
  timestamp: string;
  hour: number;
  total_cells: number;
  cells: HexCell[];
}

// ─── Colour scheme ────────────────────────────────────────────────────────────
const CONGESTION_COLORS: Record<string, { fill: string; stroke: string; opacity: number }> = {
  Low:      { fill: '#10b981', stroke: '#059669', opacity: 0.55 },
  Moderate: { fill: '#f59e0b', stroke: '#d97706', opacity: 0.60 },
  High:     { fill: '#f97316', stroke: '#ea580c', opacity: 0.65 },
  Severe:   { fill: '#ef4444', stroke: '#dc2626', opacity: 0.75 },
};

function getColor(level: string) {
  return CONGESTION_COLORS[level] ?? CONGESTION_COLORS.Low;
}

// ─── Animated recenter helper ─────────────────────────────────────────────────
function MapController() {
  const map = useMap();
  useEffect(() => {
    map.setView([12.9716, 77.5946], 11);
  }, [map]);
  return null;
}

// ─── Stat badge component ─────────────────────────────────────────────────────
function StatBadge({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div style={{
      background: 'rgba(15,23,42,0.85)', border: `1px solid ${color}40`,
      borderRadius: 8, padding: '0.35rem 0.65rem', display: 'flex',
      flexDirection: 'column', alignItems: 'center', gap: 2
    }}>
      <span style={{ fontSize: '0.95rem', fontWeight: 700, color }}>{value}</span>
      <span style={{ fontSize: '0.6rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function CityMap() {
  const [snapshot, setSnapshot]     = useState<Snapshot | null>(null);
  const [loading, setLoading]       = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError]           = useState<string | null>(null);
  const [mounted, setMounted]       = useState(false);
  const [aiRoute, setAiRoute]       = useState<[number, number][] | null>(null);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [waterlogging, setWaterlogging] = useState<any[]>([]);
  const [pipeBursts, setPipeBursts]   = useState<any[]>([]);
  const intervalRef                 = useRef<NodeJS.Timeout | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      const data = await trafficApi.citySnapshot();
      setSnapshot(data);
      setLastUpdated(new Date());
      setError(null);
    } catch (err: any) {
      setError('ML service offline — showing last data');
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll active emergencies every 30s (Realtime subscription is a bonus, not required)
  const fetchEmergencies = useCallback(async () => {
    const { data } = await supabase.from('active_emergencies').select('*').eq('is_active', true);
    if (data) setEmergencies(data);
  }, []);

  useEffect(() => {
    setMounted(true);
    fetchSnapshot();
    fetchEmergencies();

    // Auto-refresh map snapshot every 30 seconds
    intervalRef.current = setInterval(fetchSnapshot, 30_000);
    // Poll emergencies every 30 seconds as a reliable fallback
    const emgInterval = setInterval(fetchEmergencies, 30_000);

    // ── Event: AI copilot drew a route ──────────────────────────────
    const handleAiDrawRoute = (e: Event) => {
      const ev = e as CustomEvent;
      if (ev.detail?.route_polyline) setAiRoute(ev.detail.route_polyline);
    };
    window.addEventListener('ai_draw_route', handleAiDrawRoute);

    // ── Event: Emergency dispatched from panel (instant, no Realtime needed) ──
    const handleEmergency = (e: Event) => {
      const ev = e as CustomEvent;
      const record = ev.detail;
      if (!record) return;
      setEmergencies(prev => {
        const idx = prev.findIndex((em: any) => em.id === record.id);
        if (idx >= 0) { const c = [...prev]; c[idx] = record; return c; }
        return [...prev, record];
      });
    };
    window.addEventListener('emergency_dispatched', handleEmergency);

    // Use unique channel names per mount to avoid StrictMode double-subscribe conflicts
    const uid = Date.now();

    // Supabase Realtime Listener — active_emergencies
    const channel = supabase.channel(`emergencies_rt_${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'active_emergencies' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          if (payload.new.is_active) {
            setEmergencies(prev => {
              const idx = prev.findIndex(e => e.id === payload.new.id);
              if (idx >= 0) { const copy = [...prev]; copy[idx] = payload.new; return copy; }
              return [...prev, payload.new];
            });
          } else {
            setEmergencies(prev => prev.filter(e => e.id !== payload.new.id));
          }
        } else if (payload.eventType === 'DELETE') {
          setEmergencies(prev => prev.filter(e => e.id !== payload.old.id));
        }
      })
      .subscribe();

    // Initial waterlogging load
    supabase.from('waterlogging_events').select('*').eq('is_flooded', true)
      .then(({ data }) => { if (data) setWaterlogging(data); });

    // Supabase Realtime Listener — waterlogging_events
    const waterChannel = supabase.channel(`waterlogging_rt_${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'waterlogging_events' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          if (payload.new.is_flooded) {
            setWaterlogging(prev => {
              const idx = prev.findIndex(e => e.id === payload.new.id);
              if (idx >= 0) { const copy = [...prev]; copy[idx] = payload.new; return copy; }
              return [...prev, payload.new];
            });
          } else {
            setWaterlogging(prev => prev.filter(e => e.id !== payload.new.id));
          }
        } else if (payload.eventType === 'DELETE') {
          setWaterlogging(prev => prev.filter(e => e.id !== payload.old.id));
        }
      })
      .subscribe();

    // Initial pipe bursts load
    supabase.from('pipe_burst_events').select('*').eq('is_active', true)
      .then(({ data }) => { if (data) setPipeBursts(data); });

    // Supabase Realtime Listener — pipe_burst_events
    const pipeChannel = supabase.channel(`pipe_bursts_rt_${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pipe_burst_events' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          if (payload.new.is_active) {
            setPipeBursts(prev => {
              const idx = prev.findIndex(e => e.id === payload.new.id);
              if (idx >= 0) { const copy = [...prev]; copy[idx] = payload.new; return copy; }
              return [...prev, payload.new];
            });
          } else {
            setPipeBursts(prev => prev.filter(e => e.id !== payload.new.id));
          }
        } else if (payload.eventType === 'DELETE') {
          setPipeBursts(prev => prev.filter(e => e.id !== payload.old.id));
        }
      })
      .subscribe();

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      clearInterval(emgInterval);
      window.removeEventListener('ai_draw_route', handleAiDrawRoute);
      window.removeEventListener('emergency_dispatched', handleEmergency);
      supabase.removeChannel(channel);
      supabase.removeChannel(waterChannel);
      supabase.removeChannel(pipeChannel);
    };
  }, [fetchSnapshot, fetchEmergencies]);

  if (!mounted) {
    return <MapSkeleton />;
  }

  // Compute summary stats
  const cells        = snapshot?.cells ?? [];
  const severe       = cells.filter(c => c.congestion_level === 'Severe').length;
  const high         = cells.filter(c => c.congestion_level === 'High').length;
  const moderate     = cells.filter(c => c.congestion_level === 'Moderate').length;
  const low          = cells.filter(c => c.congestion_level === 'Low').length;
  const totalVolume  = cells.reduce((s, c) => s + c.predicted_volume, 0);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {/* Status bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem'
      }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <StatBadge label="Total Volume" value={totalVolume.toLocaleString()} color="#3b82f6" />
          <StatBadge label="Severe"   value={severe}   color="#ef4444" />
          <StatBadge label="High"     value={high}     color="#f97316" />
          <StatBadge label="Moderate" value={moderate} color="#f59e0b" />
          <StatBadge label="Low"      value={low}      color="#10b981" />
          <StatBadge label="Cells"    value={cells.length} color="#8b5cf6" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {loading && (
            <span style={{ fontSize: '0.7rem', color: '#3b82f6', animation: 'pulse 1.5s infinite' }}>
              ↻ Updating…
            </span>
          )}
          {error && (
            <span style={{ fontSize: '0.7rem', color: '#f59e0b' }}>⚠ {error}</span>
          )}
          {lastUpdated && !error && (
            <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
              🕐 {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <span style={{
            fontSize: '0.65rem', color: '#10b981', background: '#10b98120',
            borderRadius: 20, padding: '0.2rem 0.5rem', border: '1px solid #10b98140'
          }}>
            ● LIVE 30s
          </span>
        </div>
      </div>

      {/* Legend */}
      <div style={{
        display: 'flex', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap'
      }}>
        {Object.entries(CONGESTION_COLORS).map(([level, c]) => (
          <div key={level} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 14, height: 14, borderRadius: 3, background: c.fill, opacity: 0.9 }} />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{level}</span>
          </div>
        ))}
      </div>

      {/* Map */}
      <div style={{ height: '400px', width: '100%', borderRadius: '12px', overflow: 'hidden', position: 'relative' }}>
        {loading && cells.length === 0 && <MapSkeleton />}
        <MapContainer
          center={[12.9716, 77.5946]}
          zoom={11}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <MapController />
          <TileLayer
            attribution='&copy; <a href="https://carto.com">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />

          {cells.map((cell) => {
            const boundary = h3.cellToBoundary(cell.h3_index);
            // h3 returns [lat, lng] pairs; Leaflet needs the same
            const positions = boundary.map(([lat, lng]) => [lat, lng] as [number, number]);
            const color = getColor(cell.congestion_level);

            return (
              <Polygon
                key={cell.h3_index}
                positions={positions}
                pathOptions={{
                  color:       color.stroke,
                  fillColor:   color.fill,
                  fillOpacity: color.opacity,
                  weight:      1,
                }}
              >
                <Popup>
                  <div style={{ minWidth: 180, fontFamily: 'Inter, sans-serif' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 6 }}>
                      {cell.area_name}
                    </div>
                    <table style={{ fontSize: '0.78rem', width: '100%', borderCollapse: 'collapse' }}>
                      <tbody>
                        <tr><td style={{ color: '#64748b', paddingBottom: 3 }}>Volume</td>
                            <td style={{ fontWeight: 600, textAlign: 'right' }}>{cell.predicted_volume.toLocaleString()} veh/hr</td></tr>
                        <tr><td style={{ color: '#64748b', paddingBottom: 3 }}>Congestion</td>
                            <td style={{ fontWeight: 600, textAlign: 'right', color: getColor(cell.congestion_level).fill }}>
                              {cell.congestion_level}
                            </td></tr>
                        <tr><td style={{ color: '#64748b', paddingBottom: 3 }}>Hour</td>
                            <td style={{ textAlign: 'right' }}>{cell.hour.toString().padStart(2,'0')}:00 IST</td></tr>
                        <tr><td style={{ color: '#64748b' }}>Confidence</td>
                            <td style={{ textAlign: 'right' }}>{(cell.confidence * 100).toFixed(1)}%</td></tr>
                      </tbody>
                    </table>
                    <div style={{ marginTop: 6, fontSize: '0.68rem', color: '#94a3b8' }}>
                      H3: {cell.h3_index}
                    </div>
                  </div>
                </Popup>
              </Polygon>
            );
          })}
          
          {aiRoute && (
            <Polyline 
              positions={aiRoute} 
              pathOptions={{ color: '#09f', weight: 6, dashArray: '10, 10', className: 'animate-pulse' }} 
            />
          )}

          {emergencies.map((e: any) => {
            const pathIndexes: string[] = e.path_h3_indexes || [];
            if (pathIndexes.length === 0) return null;

            // h3.cellToLatLng returns [lat, lng] in h3-js v4
            const routePoints = pathIndexes.map(hex => h3.cellToLatLng(hex) as [number, number]);
            const currentIdx = Math.min(e.current_hex_index ?? 0, pathIndexes.length - 1);
            const currentHex = pathIndexes[currentIdx];
            const currentBoundary = currentHex
              ? (h3.cellToBoundary(currentHex) as [number, number][])
              : [];

            return (
              // React.Fragment with key — <> shorthand cannot carry a key prop
              <React.Fragment key={`emg-${e.id}`}>
                {/* Dashed cyan polyline for the full corridor path */}
                <Polyline
                  positions={routePoints}
                  pathOptions={{ color: '#00ffff', weight: 5, dashArray: '10, 6', opacity: 0.9 }}
                />
                {/* Glowing hex at current ambulance position */}
                {currentBoundary.length > 0 && (
                  <Polygon
                    positions={currentBoundary}
                    pathOptions={{ color: '#ffffff', fillColor: '#00ffff', fillOpacity: 0.85, weight: 3 }}
                  >
                    <Popup>
                      <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 160 }}>
                        <div style={{ fontWeight: 700, color: '#00ffff', marginBottom: 4 }}>🚨 Active Green Corridor</div>
                        <div>Vehicle: {e.type}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                          {pathIndexes.length} H3 cells · Cell {currentIdx + 1} of {pathIndexes.length}
                        </div>
                      </div>
                    </Popup>
                  </Polygon>
                )}
              </React.Fragment>
            );
          })}

          {waterlogging.map(w => {
            const boundary = h3.cellToBoundary(w.h3_index);
            if (!boundary) return null;
            
            return (
              <Polygon 
                key={w.id}
                positions={boundary as [number, number][]} 
                pathOptions={{ color: '#06b6d4', fillColor: '#0891b2', fillOpacity: 0.8, weight: 4, dashArray: '5, 5' }}
              >
                <Popup>
                  <strong>⚠️ Severe Waterlogging</strong><br/>
                  Flooded hex: {w.h3_index}<br/>
                  Estimated level: {w.water_level_mm}mm<br/>
                  Traffic automatically redirected!
                </Popup>
              </Polygon>
            );
          })}

          {pipeBursts.map(b => {
            const boundary = h3.cellToBoundary(b.h3_index);
            if (!boundary) return null;
            
            return (
              <Polygon 
                key={b.id}
                positions={boundary as [number, number][]} 
                pathOptions={{ color: '#ff0000', fillColor: '#ef4444', fillOpacity: 0.9, weight: 5, className: 'animate-pulse' }}
              >
                <Popup>
                  <strong style={{ color: '#ef4444' }}>🚨 CRITICAL PIPE BURST DETECTED</strong><br/>
                  <strong>Hex:</strong> {b.h3_index}<br/>
                  <strong>Supply Pushed:</strong> {b.water_pushed_l.toLocaleString()} L<br/>
                  <strong>Metered Consumption:</strong> {b.water_consumed_l.toLocaleString()} L<br/>
                  <strong>Estimated NRW Loss:</strong> <span style={{ color: '#ef4444', fontWeight: 'bold' }}>{b.estimated_loss_l.toLocaleString()} L</span><br/>
                  <em>Engineering Team Dispatched</em>
                </Popup>
              </Polygon>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}

function MapSkeleton() {
  return (
    <div style={{
      height: '400px', width: '100%', borderRadius: '12px',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12
    }}>
      <div style={{
        width: 48, height: 48, border: '3px solid #3b82f6', borderTopColor: 'transparent',
        borderRadius: '50%', animation: 'spin 1s linear infinite'
      }} />
      <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Loading Bangalore city grid…</span>
    </div>
  );
}
