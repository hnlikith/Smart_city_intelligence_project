'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-defaulticon-compatibility';
import 'leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css';
import { supabase } from '@/lib/supabase';
import { cellToBoundary } from 'h3-js';

interface HexagonData {
  h3_index: string;
  lat: number;
  lng: number;
  volume: number;
  congestion_level: string;
  last_updated: string;
}

export default function TrafficLiveMap() {
  const [mounted, setMounted] = useState(false);
  const [gridData, setGridData] = useState<Record<string, HexagonData>>({});

  useEffect(() => {
    setMounted(true);
    
    // Initial fetch
    const fetchGrid = async () => {
      const { data, error } = await supabase
        .from('live_traffic_grid')
        .select('*');
      if (data) {
        const map: Record<string, HexagonData> = {};
        data.forEach((d: any) => { map[d.h3_index] = d; });
        setGridData(map);
      }
    };
    fetchGrid();

    // Setup realtime subscription
    const channel = supabase.channel('live-traffic-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'live_traffic_grid' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            setGridData(prev => ({
              ...prev,
              [payload.new.h3_index]: payload.new as HexagonData
            }));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!mounted) {
    return <div className="map-placeholder" style={{ height: 600, background: '#1e293b', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>Loading Map...</div>;
  }

  const getMarkerColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'severe': return '#ef4444'; // Red
      case 'high': return '#f59e0b'; // Orange
      case 'moderate': return '#3b82f6'; // Blue
      case 'low': return '#10b981'; // Green
      default: return '#10b981';
    }
  };

  const getPolygonPositions = (h3Index: string): [number, number][] => {
    try {
      // cellToBoundary returns [[lat, lng], [lat, lng], ...]
      const boundary = cellToBoundary(h3Index);
      return boundary as [number, number][];
    } catch {
      return [];
    }
  };

  return (
    <div style={{ height: '600px', width: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)' }}>
      <MapContainer 
        center={[12.9716, 77.5946]} 
        zoom={12} 
        scrollWheelZoom={true} 
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {Object.values(gridData).map((cell) => {
          const positions = getPolygonPositions(cell.h3_index);
          if (!positions.length) return null;
          
          return (
            <Polygon
              key={cell.h3_index}
              positions={positions}
              pathOptions={{
                color: getMarkerColor(cell.congestion_level),
                fillColor: getMarkerColor(cell.congestion_level),
                fillOpacity: 0.4,
                weight: 1
              }}
            >
              <Popup>
                <div style={{ fontFamily: 'var(--font-inter)' }}>
                  <strong>H3 Cell: {cell.h3_index}</strong><br/>
                  Volume: {cell.volume} veh/hr <br/>
                  Congestion: <span style={{ color: getMarkerColor(cell.congestion_level), fontWeight: 'bold'}}>{cell.congestion_level}</span><br/>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Updated: {new Date(cell.last_updated).toLocaleTimeString()}
                  </span>
                </div>
              </Popup>
            </Polygon>
          );
        })}
      </MapContainer>
    </div>
  );
}
