'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const navItems = [
  { href: '/dashboard',          icon: '⊞', label: 'Dashboard',       status: 'live' },
  { href: '/dashboard/traffic',  icon: '🚗', label: 'Traffic Intel',   status: 'live' },
  { href: '/dashboard/waste',    icon: '♻️', label: 'Waste Management', status: 'live' },
  { href: '/dashboard/water',    icon: '🚰', label: 'Water Analytics',  status: 'live' },
];

const systemItems = [
  { href: '/dashboard/dispatch',  icon: '🚨', label: 'Action Center',  badge: null  },
  { href: '/dashboard/analytics', icon: '📊', label: 'Analytics',      badge: null  },
  { href: '/dashboard/settings',  icon: '⚙️', label: 'Settings',       badge: null  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string>('admin@city.gov');
  const [uptime, setUptime]       = useState('');
  const [activeEmergencies, setActiveEmergencies] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user?.email) setUserEmail(session.user.email);
    });

    // Live emergency count
    supabase
      .from('active_emergencies')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true)
      .then(({ count }) => { if (count) setActiveEmergencies(count); });

    // Uptime clock
    const start = Date.now();
    const tick = setInterval(() => {
      const s = Math.floor((Date.now() - start) / 1000);
      const h = Math.floor(s / 3600).toString().padStart(2, '0');
      const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
      const sec = (s % 60).toString().padStart(2, '0');
      setUptime(`${h}:${m}:${sec}`);
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const initials = userEmail.substring(0, 2).toUpperCase();

  return (
    <aside className="sidebar">

      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-mark">
          <div className="logo-icon">🏙️</div>
          <div>
            <div className="logo-text">SmartCity AI</div>
            <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginTop: '-1px', letterSpacing: '0.04em' }}>
              Intelligence Platform
            </div>
          </div>
        </div>
      </div>

      {/* City / Tenant */}
      <div className="sidebar-tenant">
        <div className="tenant-badge">
          <span>🏛️</span>
          <span>Bangalore City</span>
          {activeEmergencies > 0 && (
            <span style={{
              marginLeft: 'auto', background: 'rgba(239,68,68,0.2)', color: '#f87171',
              border: '1px solid rgba(239,68,68,0.3)', borderRadius: 20,
              padding: '0.1rem 0.5rem', fontSize: '0.62rem', fontWeight: 700,
              animation: 'pulse 1.5s infinite'
            }}>
              {activeEmergencies} LIVE
            </span>
          )}
        </div>
      </div>

      {/* System status strip */}
      <div style={{
        margin: '0.6rem 1rem', padding: '0.55rem 0.75rem',
        background: 'rgba(16,185,129,0.07)', borderRadius: 8,
        border: '1px solid rgba(16,185,129,0.14)',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span className="status-dot online" />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--accent-green)', fontWeight: 600 }}>All Systems Online</div>
          {uptime && (
            <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontFamily: "'JetBrains Mono', monospace", marginTop: '1px' }}>
              Session: {uptime}
            </div>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        <div className="nav-section-label">Modules</div>
        {navItems.map(item => (
          <Link key={item.href} href={item.href} className={`nav-item ${pathname === item.href ? 'active' : ''}`}>
            <span style={{ fontSize: '1rem' }}>{item.icon}</span>
            <span>{item.label}</span>
            <span className="nav-status live" />
          </Link>
        ))}

        <div className="nav-section-label" style={{ marginTop: '0.75rem' }}>Operations</div>
        {systemItems.map(item => (
          <Link key={item.href} href={item.href} className={`nav-item ${pathname === item.href ? 'active' : ''}`}>
            <span style={{ fontSize: '1rem' }}>{item.icon}</span>
            <span>{item.label}</span>
            {item.badge && <span className="nav-badge">{item.badge}</span>}
          </Link>
        ))}
      </nav>

      {/* Quick stats */}
      <div style={{
        margin: '0 0.6rem 0.6rem',
        padding: '0.75rem', borderRadius: 10,
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid var(--border)',
      }}>
        <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>Live Grid</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
          {[
            { label: 'ML Engine', value: 'Port 8000', color: 'var(--accent-green)' },
            { label: 'API Server', value: 'Port 4000', color: 'var(--accent-blue)' },
            { label: 'H3 Resolution', value: 'Res. 8', color: 'var(--accent-purple)' },
            { label: 'Refresh', value: '30s', color: 'var(--accent-cyan)' },
          ].map(s => (
            <div key={s.label} style={{ background: 'rgba(255,255,255,0.02)', borderRadius: 6, padding: '0.35rem 0.5rem' }}>
              <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', marginBottom: '1px' }}>{s.label}</div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: s.color, fontFamily: "'JetBrains Mono', monospace" }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">{initials}</div>
          <div className="user-details">
            <div className="user-name">{userEmail}</div>
            <div className="user-role">City Administrator</div>
          </div>
          <span className="status-dot online" title="Online" />
        </div>
      </div>
    </aside>
  );
}
