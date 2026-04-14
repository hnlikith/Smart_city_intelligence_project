'use client';
import { useEffect, useState } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {children}
        <div className="realtime-badge">
          <span className="status-dot online" />
          ML Live
        </div>
        <div style={{
          textAlign: 'right', fontSize: '0.75rem',
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid var(--border)',
          borderRadius: 8, padding: '0.35rem 0.7rem',
        }}>
          <div style={{
            fontWeight: 700, color: 'var(--text-primary)',
            fontFamily: "'JetBrains Mono', monospace", fontSize: '0.85rem',
            letterSpacing: '0.03em',
          }}>
            {timeStr}
          </div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>{dateStr}</div>
        </div>
      </div>
    </div>
  );
}
