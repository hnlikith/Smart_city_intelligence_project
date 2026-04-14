'use client';
import { useState } from 'react';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, AreaChart, Area
} from 'recharts';

const peakHoursData = [
  { hour: '6AM', traffic: 420, waste: 30, water: 980 },
  { hour: '8AM', traffic: 1840, waste: 45, water: 1420 },
  { hour: '10AM', traffic: 1120, waste: 72, water: 1180 },
  { hour: '12PM', traffic: 980, waste: 65, water: 1350 },
  { hour: '2PM', traffic: 860, waste: 60, water: 1100 },
  { hour: '4PM', traffic: 1040, waste: 55, water: 1080 },
  { hour: '6PM', traffic: 1760, waste: 80, water: 1240 },
  { hour: '8PM', traffic: 1100, waste: 70, water: 1060 },
  { hour: '10PM', traffic: 680, waste: 40, water: 890 },
];

const weeklyData = Array.from({ length: 7 }, (_, i) => ({
  day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
  predictions: Math.round(180 + Math.random() * 80),
  anomalies: Math.round(2 + Math.random() * 8),
  collections: Math.round(3 + Math.random() * 5),
}));

const radarData = [
  { subject: 'Traffic', A: 88, fullMark: 100 },
  { subject: 'Waste', A: 74, fullMark: 100 },
  { subject: 'Water Quality', A: 91, fullMark: 100 },
  { subject: 'Response Time', A: 83, fullMark: 100 },
  { subject: 'Coverage', A: 79, fullMark: 100 },
  { subject: 'Uptime', A: 98, fullMark: 100 },
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: '0.75rem', fontSize: '0.8rem' }}>
        <div style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>{label}</div>
        {payload.map((p: any, i: number) => (
          <div key={i} style={{ color: p.color, fontWeight: 600 }}>{p.name}: {p.value}</div>
        ))}
      </div>
    );
  }
  return null;
};

export default function AnalyticsPage() {
  return (
    <>
      <PageHeader title="Analytics" subtitle="City-wide intelligence insights and operational metrics" />
      <div className="page-body">

        <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
          <KpiCard label="Total Predictions" value="1,842" icon="🤖" trend="18.3%" trendDir="up" color="blue" subtitle="this week" />
          <KpiCard label="Anomalies Resolved" value="97.2%" icon="✅" trend="2.1%" trendDir="up" color="green" subtitle="resolution rate" />
          <KpiCard label="Waste Saved" value="4.2 T" icon="♻️" trend="optimized routes" trendDir="up" color="amber" subtitle="via smart scheduling" />
          <KpiCard label="Water Losses Prevented" value="₹2.4L" icon="💧" trend="8.7%" trendDir="up" color="purple" subtitle="anomaly early-detection" />
        </div>

        {/* Multi-module cross-chart */}
        <div className="card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <div>
              <div className="section-title">Cross-Module Activity Heatmap</div>
              <div className="section-subtitle">Traffic volume, waste collection events & water usage across the day</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={peakHoursData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gTraffic" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gWater" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#8b9cb8' }} />
              <YAxis tick={{ fontSize: 10, fill: '#8b9cb8' }} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="traffic" name="Traffic Vol" stroke="#3b82f6" strokeWidth={2} fill="url(#gTraffic)" />
              <Area type="monotone" dataKey="water" name="Water Usage (L)" stroke="#8b5cf6" strokeWidth={2} fill="url(#gWater)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
          {/* Weekly ML activity */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">Weekly ML Activity</div>
                <div className="section-subtitle">Predictions, anomalies & collection events</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={weeklyData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#8b9cb8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#8b9cb8' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="predictions" name="Predictions" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="anomalies" name="Anomalies" fill="#ef4444" radius={[3, 3, 0, 0]} />
                <Bar dataKey="collections" name="Collections" fill="#10b981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Radar performance */}
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">System Performance Score</div>
                <div className="section-subtitle">Bangalore City — all modules</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.08)" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#8b9cb8', fontSize: 11 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: '#4a5568' }} />
                <Radar name="Score" dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Insights cards */}
        <div className="section-header" style={{ marginBottom: '1rem' }}>
          <div className="section-title">AI-Generated City Insights</div>
        </div>
        <div className="grid-3">
          {[
            {
              icon: '🚗', color: '#3b82f6', title: 'Peak Traffic Hours',
              insight: 'Traffic volume peaks at 8–9 AM and 6–7 PM on weekdays. MG Road and Brigade Road account for 62% of congestion events.',
              action: 'Add traffic signals at MG Road junction during peak hours.',
            },
            {
              icon: '🗑️', color: '#f59e0b', title: 'Waste Hotspots',
              insight: 'Zone D consistently exceeds 85% fill level by day 3. Zone C has the lowest turnover despite highest population density.',
              action: 'Increase Zone D collection frequency from 3 days to 2 days.',
            },
            {
              icon: '🚰', color: '#8b5cf6', title: 'Water Anomaly Pattern',
              insight: 'High-consumption anomalies spike between 6–8 PM. Sensors 002 and 005 have 3x more anomalies than the city average.',
              action: 'Schedule physical inspection for Sensors 002 and 005.',
            },
          ].map(ins => (
            <div key={ins.title} className="card">
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: `${ins.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0 }}>
                  {ins.icon}
                </div>
                <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 600, fontSize: '0.95rem' }}>{ins.title}</div>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.65, marginBottom: '0.75rem' }}>{ins.insight}</p>
              <div style={{ padding: '0.65rem', background: `${ins.color}0d`, border: `1px solid ${ins.color}25`, borderRadius: 8 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: ins.color, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.25rem' }}>Recommended Action</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)' }}>{ins.action}</div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </>
  );
}
