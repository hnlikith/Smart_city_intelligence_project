'use client';
import PageHeader from '@/components/PageHeader';

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Platform configuration and tenant management" />
      <div className="page-body">
        <div className="grid-2">
          {/* Tenant Config */}
          <div className="card">
            <div className="section-header">
              <div className="section-title">Tenant Configuration</div>
            </div>
            {[
              { label: 'Organization Name', value: 'Bangalore City Corporation', type: 'text' },
              { label: 'Tenant ID', value: 'tenant-blr-001', type: 'text' },
              { label: 'Time Zone', value: 'Asia/Kolkata', type: 'text' },
              { label: 'Admin Email', value: 'admin@bbmp.gov.in', type: 'email' },
            ].map(f => (
              <div key={f.label} className="form-group">
                <label className="form-label">{f.label}</label>
                <input type={f.type} className="form-input" defaultValue={f.value} />
              </div>
            ))}
            <button className="btn btn-primary">Save Changes</button>
          </div>

          {/* Service Health */}
          <div className="card">
            <div className="section-header">
              <div className="section-title">Service Health</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[
                { name: 'ML Service (FastAPI)', port: '8000', status: 'online', url: 'http://localhost:8000' },
                { name: 'API Gateway (NestJS)', port: '4000', status: 'online', url: 'http://localhost:4000' },
                { name: 'Web Dashboard (Next.js)', port: '3000', status: 'online', url: 'http://localhost:3000' },
                { name: 'Supabase (PostgreSQL)', port: 'Cloud', status: 'online', url: '#' },
              ].map(s => (
                <div key={s.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span className={`status-dot ${s.status}`} />
                    <div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 500, color: 'var(--text-primary)' }}>{s.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Port: {s.port}</div>
                    </div>
                  </div>
                  <span className="badge badge-green">RUNNING</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)', borderRadius: 8, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              💡 <strong style={{ color: 'var(--accent-blue)' }}>Tip:</strong> Start all services with the commands in README.md
            </div>
          </div>
        </div>

        {/* API Keys */}
        <div className="card" style={{ marginTop: '1.25rem' }}>
          <div className="section-header">
            <div className="section-title">Environment Variables Required</div>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Variable</th>
                  <th>Service</th>
                  <th>Where to Find</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['NEXT_PUBLIC_SUPABASE_URL', 'Web', 'Supabase Dashboard → Settings → API'],
                  ['NEXT_PUBLIC_SUPABASE_ANON_KEY', 'Web', 'Supabase Dashboard → Settings → API'],
                  ['NEXT_PUBLIC_API_URL', 'Web', 'Your NestJS server URL'],
                  ['SUPABASE_URL', 'API (NestJS)', 'Supabase Dashboard → Settings → API'],
                  ['SUPABASE_SERVICE_KEY', 'API (NestJS)', 'Supabase Dashboard → Settings → API → service_role'],
                  ['SUPABASE_JWT_SECRET', 'API (NestJS)', 'Supabase Dashboard → Settings → API → JWT Secret'],
                  ['ML_SERVICE_URL', 'API (NestJS)', 'URL of FastAPI service (default: http://localhost:8000)'],
                ].map(([v, s, w]) => (
                  <tr key={v}>
                    <td><code style={{ background: 'rgba(255,255,255,0.06)', padding: '0.15rem 0.4rem', borderRadius: 4, fontSize: '0.78rem' }}>{v}</code></td>
                    <td><span className="badge badge-blue">{s}</span></td>
                    <td style={{ fontSize: '0.8rem' }}>{w}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
