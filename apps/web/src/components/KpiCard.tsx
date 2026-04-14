'use client';

interface KpiCardProps {
  label: string;
  value: string | number;
  icon: string;
  trend?: string;
  trendDir?: 'up' | 'down';
  color?: 'blue' | 'green' | 'amber' | 'purple';
  subtitle?: string;
}

export default function KpiCard({
  label, value, icon, trend, trendDir = 'up', color = 'blue', subtitle
}: KpiCardProps) {
  const isLoading = value === '—';

  return (
    <div className={`kpi-card ${color}`}>
      <div className="kpi-header">
        <div className={`kpi-icon ${color}`}>{icon}</div>
        {trend && (
          <span className={`kpi-trend ${trendDir}`}>
            {trendDir === 'up' ? '↑' : '↓'} {trend}
          </span>
        )}
      </div>
      <div className="kpi-value">
        {isLoading ? (
          <span style={{ display: 'inline-block', width: 80, height: 28 }} className="loading-skeleton" />
        ) : value}
      </div>
      <div className="kpi-label">{label}</div>
      {subtitle && (
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.28rem', letterSpacing: '0.01em' }}>
          {subtitle}
        </div>
      )}
    </div>
  );
}
