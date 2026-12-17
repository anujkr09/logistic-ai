'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { apiGet, apiPost } from '@/lib/api';

type User = { id: string; name: string; email: string; role: 'admin' | 'staff' | 'driver' | 'customer' };
type Invite = { email: string; name: string; role: string; expiresAt: string; acceptedAt: string | null };
type Summary = { shipments: { totalShipments: number; statusCounts: Array<{ status: string; count: number }>; averageActualDeliveryDays: number | null; deliveriesWithRecordedTimes: number }; billing: { invoiceStates: Array<{ status: string; count: number; totalPaise: number }>; paymentsRecorded: { count: number; totalPaise: number } }; generatedAt: string };
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const statusColors: Record<string, string> = { Booked: '#7250aa', 'Picked Up': '#3479ad', 'In Transit': '#168c83', 'Out for Delivery': '#bd7c28', Delivered: '#438666', Exception: '#ba5360', Cancelled: '#8792a0' };
const sampleShipments = [
  { ref: 'SAMPLE-01', from: 'Jaipur', to: 'New Delhi', parcel: 'General parcel · 2.4 kg', status: 'In Transit' },
  { ref: 'SAMPLE-02', from: 'Mumbai', to: 'Pune', parcel: 'General parcel · 1.1 kg', status: 'Out for Delivery' },
];

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [message, setMessage] = useState('Loading your secure workspace...');
  const [busy, setBusy] = useState(false);
  const [showSampleShipments, setShowSampleShipments] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await apiGet<{ user: User }>('/api/auth/me');
      setUser(result.user); setMessage('');
      if (result.user.role === 'driver') { window.location.assign('/driver'); return; }
      if (result.user.role === 'customer') { window.location.assign('/shipments'); return; }
      setSummary(await apiGet<Summary>('/api/dashboard/summary'));
      if (result.user.role === 'admin') {
        const invitationResult = await apiGet<{ invites: Invite[] }>('/api/auth/invites');
        setInvites(invitationResult.invites);
      }
    } catch { window.location.assign('/login'); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function invite(formData: FormData) {
    setBusy(true); setMessage('');
    try {
      await apiPost('/api/auth/invites', { name: formData.get('name'), email: formData.get('email'), role: formData.get('role') });
      setMessage('Invitation sent.'); await load();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The invitation could not be sent.'); }
    finally { setBusy(false); }
  }

  async function signOut() {
    try { await apiPost('/api/auth/logout', {}); } finally { window.location.assign('/login'); }
  }

  const countFor = (status: string) => summary?.shipments.statusCounts.find((item) => item.status === status)?.count || 0;
  const invoiceState = (status: string) => summary?.billing.invoiceStates.find((item) => item.status === status);

  return <main className="workspace-shell">
    <header className="workspace-header">
      <Link href="/dashboard" className="workspace-brand"><span className="workspace-brand-mark">Z</span><span>ZYRAVIQ<small>LOGISTICS OPERATIONS</small></span></Link>
      {user && <><nav aria-label="Main navigation" className="workspace-nav"><Link href="/shipments">Shipments</Link><Link href="/billing">Billing</Link><Link href="/reports">Reports</Link><Link href="/assistant">Assistant</Link></nav><div className="workspace-account"><span className="workspace-avatar">{user.name.trim().charAt(0).toUpperCase()}</span><span className="workspace-account-copy"><b>{user.name}</b><small>{user.role}</small></span><button onClick={() => void signOut()} className="workspace-signout">Sign out</button></div></>}
    </header>

    <section className="dashboard-page">
      <div className="dashboard-hero">
        <div className="dashboard-hero-copy"><span className="dashboard-eyebrow"><i /> COMPANY OPERATIONS</span><h1>Good to see you,<br /><em>{user?.name || 'team'}.</em></h1><p>Your delivery operation, at a glance.</p></div>
        <div className="dashboard-hero-actions"><span className="dashboard-date"><b>WORKSPACE</b><small>Live company records</small></span>{(user?.role === 'admin' || user?.role === 'staff') && <Link href="/shipments" className="dashboard-primary-action"><span>＋</span> Book a shipment <b>↗</b></Link>}</div>
        <div className="dashboard-hero-art" aria-hidden="true"><span className="hero-orbit hero-orbit-one" /><span className="hero-orbit hero-orbit-two" /><span className="hero-route-line" /><span className="hero-route-dot hero-route-dot-one" /><span className="hero-route-dot hero-route-dot-two" /><span className="hero-route-dot hero-route-dot-three" /><span className="hero-package">Z</span></div>
      </div>

      {message && <p role="status" className="dashboard-notice">{message}</p>}

      {summary && <>
        <div className="dashboard-section-heading"><div><span className="dashboard-section-kicker">YOUR NETWORK</span><h2>Shipment overview</h2></div><div className="dashboard-heading-actions">{user?.role === 'admin' && <button type="button" className="sample-toggle" aria-expanded={showSampleShipments} onClick={() => setShowSampleShipments((visible) => !visible)}>{showSampleShipments ? 'Hide sample preview' : 'Preview sample shipments'}</button>}<Link href="/shipments" className="dashboard-text-link">All shipments <span>↗</span></Link></div></div>
        <div className="dashboard-metrics">
          <Metric icon="▤" label="Total shipments" value={summary.shipments.totalShipments} note="Recorded in your company" tone="purple" />
          <Metric icon="↗" label="In transit" value={countFor('In Transit')} note="Currently moving" tone="teal" />
          <Metric icon="⌖" label="Out for delivery" value={countFor('Out for Delivery')} note="With your drivers" tone="amber" />
          <Metric icon="✓" label="Delivered" value={countFor('Delivered')} note="Delivery confirmed" tone="green" />
        </div>

        {user?.role === 'admin' && showSampleShipments && <section className="sample-preview" aria-label="Sample shipment preview"><div className="sample-preview-heading"><span className="sample-preview-label">ADMIN PREVIEW · SAMPLE DATA</span><span>Not saved to your company</span></div><p className="sample-preview-note">These illustrative examples are not real shipments, cannot be tracked, and are excluded from live totals and reports.</p><div className="sample-shipment-grid">{sampleShipments.map((shipment) => <article className="sample-shipment" key={shipment.ref}><div className="sample-shipment-top"><span>{shipment.ref}</span><span className="sample-status" style={{ '--sample-status-color': statusColors[shipment.status] } as CSSProperties}>{shipment.status}</span></div><div className="sample-route"><div><small>ORIGIN</small><b>{shipment.from}</b></div><span aria-hidden="true">→</span><div><small>DESTINATION</small><b>{shipment.to}</b></div></div><div className="sample-parcel">{shipment.parcel}</div></article>)}</div></section>}

        <div className="dashboard-main-grid">
          <section className="dashboard-panel status-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-section-kicker">LIVE RECORDS</span><h2>Shipment status</h2><p>Current status across your company</p></div><span className="dashboard-live-tag"><i /> LIVE</span></div>
            {summary.shipments.totalShipments ? <div className="status-list">{summary.shipments.statusCounts.map((item) => { const color = statusColors[item.status] || '#7250aa'; const ratio = item.count / summary.shipments.totalShipments * 100; return <div className="status-row" key={item.status}><div className="status-row-label"><span><i style={{ backgroundColor: color }} />{item.status}</span><b>{item.count}</b></div><div className="status-track"><span style={{ width: `${ratio}%`, backgroundColor: color }} /></div></div>; })}</div> : <div className="dashboard-empty"><span className="empty-icon">▤</span><b>No shipment activity yet</b><p>Once your team books shipments, their real statuses will appear here.</p><Link href="/shipments">View shipment records <span>→</span></Link></div>}
            <div className="panel-footnote">{summary.shipments.averageActualDeliveryDays === null ? 'Delivery time insights appear after completed deliveries are recorded.' : `Recorded delivery average: ${summary.shipments.averageActualDeliveryDays} days across ${summary.shipments.deliveriesWithRecordedTimes} deliveries.`}</div>
          </section>

          <section className="dashboard-panel billing-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-section-kicker">PAYMENTS & INVOICES</span><h2>Billing snapshot</h2><p>Amounts recorded by your team</p></div><Link href="/billing" className="panel-arrow" aria-label="Open billing">↗</Link></div>
            <div className="billing-total-label">Payments recorded</div><div className="billing-total">{currency.format(summary.billing.paymentsRecorded.totalPaise / 100)}</div><div className="billing-total-note">{summary.billing.paymentsRecorded.count} payment(s) marked received</div>
            <div className="invoice-summary">{['draft', 'issued', 'paid'].map((status) => <div key={status}><span className={`invoice-icon invoice-${status}`}>{status === 'paid' ? '✓' : status === 'issued' ? '↗' : '·'}</span><small>{status}</small><b>{invoiceState(status)?.count || 0}</b></div>)}</div>
            <Link href="/billing" className="billing-link">Open billing records <span>→</span></Link>
          </section>
        </div>
        <div className="dashboard-data-note"><span>ⓘ</span> Figures reflect recorded company data. Updated {new Date(summary.generatedAt).toLocaleString('en')}.</div>
      </>}

      {user?.role === 'admin' && <><div className="dashboard-section-heading team-heading"><div><span className="dashboard-section-kicker">PEOPLE & ACCESS</span><h2>Build your delivery team</h2></div></div><div className="dashboard-team-grid">
        <section className="dashboard-panel invite-panel"><div className="invite-icon">＋</div><h2>Invite a teammate</h2><p>Send a secure invitation. Team accounts cannot receive administrator access.</p><form action={invite} className="invite-form">
          <label>Full name<input name="name" required maxLength={120} placeholder="e.g. Alex Morgan" /></label>
          <label>Work email<input name="email" type="email" required placeholder="name@company.com" /></label>
          <label>Team role<select name="role"><option value="staff">Staff member</option><option value="driver">Driver</option><option value="customer">Customer</option></select></label>
          <button disabled={busy} className="invite-submit">{busy ? 'Sending invitation…' : 'Send invitation'} <span>→</span></button>
        </form><small className="invite-caption">Invitations expire after 48 hours.</small></section>
        <section className="dashboard-panel invitations-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-section-kicker">TEAM ACCESS</span><h2>Recent invitations</h2><p>Invitations sent by administrators</p></div><span className="invite-count">{invites.length}</span></div>
          {invites.length ? <div className="invite-list">{invites.map((item) => <div className="invite-row" key={`${item.email}-${item.expiresAt}`}><span className="invite-person-mark">{item.name.trim().charAt(0).toUpperCase()}</span><span className="invite-person"><b>{item.name}</b><small>{item.email}</small></span><span className="invite-meta"><b className={`invite-status ${item.acceptedAt ? 'is-accepted' : ''}`}>{item.acceptedAt ? 'Accepted' : 'Pending'}</b><small>{item.acceptedAt ? item.role : `Expires ${new Date(item.expiresAt).toLocaleDateString('en')}`}</small></span></div>)}</div> : <div className="dashboard-empty invite-empty"><span className="empty-icon">♙</span><b>No invitations sent</b><p>New team invitations will show here with their current status.</p></div>}
        </section>
      </div></>}
    </section>
  </main>;
}

function Metric({ icon, label, value, note, tone }: { icon: string; label: string; value: number; note: string; tone: string }) {
  return <section className={`dashboard-metric metric-${tone}`}><span className="metric-icon">{icon}</span><div className="metric-label">{label}</div><div className="metric-value">{value.toLocaleString('en')}</div><div className="metric-note">{note}</div><span className="metric-decoration" aria-hidden="true" /> </section>;
}
