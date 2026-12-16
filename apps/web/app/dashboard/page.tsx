'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet, apiPost } from '@/lib/api';

type User = { id: string; name: string; email: string; role: 'admin' | 'staff' | 'driver' | 'customer' };
type Invite = { email: string; name: string; role: string; expiresAt: string; acceptedAt: string | null };
type Summary = { shipments: { totalShipments: number; statusCounts: Array<{ status: string; count: number }>; averageActualDeliveryDays: number | null; deliveriesWithRecordedTimes: number }; billing: { invoiceStates: Array<{ status: string; count: number; totalPaise: number }>; paymentsRecorded: { count: number; totalPaise: number } }; generatedAt: string };
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [message, setMessage] = useState('Loading your secure workspace...');
  const [busy, setBusy] = useState(false);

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
  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/" className="font-bold tracking-[.18em] text-[#17324d]">ZYRAVIQ</Link>
    {user && <div className="flex items-center gap-4"><Link href="/shipments" className="text-sm font-medium text-[#4d148c]">Shipments</Link><Link href="/billing" className="text-sm font-medium text-[#4d148c]">Billing</Link><Link href="/reports" className="text-sm font-medium text-[#4d148c]">Reports</Link><Link href="/assistant" className="text-sm font-medium text-[#4d148c]">Assistant</Link><div className="hidden text-right sm:block"><p className="text-sm font-medium">{user.name}</p><p className="text-xs capitalize text-[#64748b]">{user.role}</p></div><button onClick={() => void signOut()} className="rounded-lg border border-[#d6cdec] bg-white px-3 py-2 text-sm">Sign out</button></div>}
  </header><section className="mx-auto mt-16 max-w-6xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#0e8f87]">Operations workspace</p><h1 className="mt-3 text-4xl font-semibold">Welcome{user ? `, ${user.name}` : ''}.</h1><p className="mt-4 max-w-2xl text-lg leading-8 text-[#64748b]">Manage shipment bookings, driver assignments, and real status updates from your team.</p>
    {message && <p role="status" className="mt-5 rounded-lg bg-white p-4 text-sm text-[#17324d]">{message}</p>}
    {summary && <><section className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Shipments recorded" value={String(summary.shipments.totalShipments)} /><Metric title="In transit" value={String(countFor('In Transit'))} /><Metric title="Out for delivery" value={String(countFor('Out for Delivery'))} /><Metric title="Delivered" value={String(countFor('Delivered'))} /></section><div className="mt-6 grid gap-6 lg:grid-cols-2"><section className="rounded-2xl border border-[#e2d8f1] bg-white p-6"><div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold">Shipment status</h2><p className="mt-1 text-sm text-[#64748b]">Current records for your company</p></div><Link href="/reports" className="text-sm font-semibold text-[#4d148c]">View reports</Link></div><div className="mt-5 space-y-4">{summary.shipments.statusCounts.map((item) => <div key={item.status}><div className="mb-1 flex justify-between text-sm"><span>{item.status}</span><span className="font-medium">{item.count}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ee]"><div className="h-full rounded-full bg-[#0e8f87]" style={{ width: `${summary.shipments.totalShipments ? item.count / summary.shipments.totalShipments * 100 : 0}%` }} /></div></div>)}</div></section><section className="rounded-2xl border border-[#e2d8f1] bg-white p-6"><div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold">Billing records</h2><p className="mt-1 text-sm text-[#64748b]">Amounts entered and payments recorded by staff</p></div><Link href="/billing" className="text-sm font-semibold text-[#4d148c]">Open billing</Link></div><p className="mt-6 text-sm text-[#64748b]">Payments recorded</p><p className="mt-1 text-3xl font-semibold">{currency.format(summary.billing.paymentsRecorded.totalPaise / 100)}</p><p className="mt-1 text-sm text-[#64748b]">{summary.billing.paymentsRecorded.count} invoice payment(s) marked received</p><div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#e9e2f2] pt-4 text-sm">{['draft', 'issued', 'paid'].map((status) => <div key={status}><p className="capitalize text-[#64748b]">{status}</p><p className="mt-1 font-semibold">{invoiceState(status)?.count || 0}</p></div>)}</div></section></div><p className="mt-4 text-xs text-[#64748b]">Actual recorded delivery time average: {summary.shipments.averageActualDeliveryDays === null ? 'No completed delivery times recorded.' : `${summary.shipments.averageActualDeliveryDays} days across ${summary.shipments.deliveriesWithRecordedTimes} deliveries.`} Updated {new Date(summary.generatedAt).toLocaleString('en')}.</p></>}
    {user?.role === 'admin' && <div className="mt-10 grid gap-8 lg:grid-cols-[.8fr_1.2fr]"><section className="rounded-2xl border border-[#e2d8f1] bg-white p-6"><h2 className="text-xl font-semibold">Invite a team member</h2><p className="mt-2 text-sm text-[#64748b]">Invitations expire after 48 hours and can't grant administrator access.</p><form action={invite} className="mt-5 space-y-4">
      <label className="block text-sm font-medium">Full name<input name="name" required maxLength={120} className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>
      <label className="block text-sm font-medium">Work email<input name="email" type="email" required className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>
      <label className="block text-sm font-medium">Role<select name="role" className="mt-2 block w-full rounded-lg border border-[#d6cdec] bg-white px-3 py-2.5"><option value="staff">Staff</option><option value="driver">Driver</option><option value="customer">Customer</option></select></label>
      <button disabled={busy} className="rounded-lg bg-[#4d148c] px-4 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? 'Sending...' : 'Send invitation'}</button>
    </form></section><section className="rounded-2xl border border-[#e2d8f1] bg-white p-6"><h2 className="text-xl font-semibold">Recent invitations</h2><div className="mt-4 divide-y divide-[#e9e2f2]">{invites.length ? invites.map((invite) => <div key={`${invite.email}-${invite.expiresAt}`} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{invite.name}</p><p className="text-sm text-[#64748b]">{invite.email}</p></div><div className="text-right"><p className="text-sm capitalize">{invite.role}</p><p className="text-xs text-[#64748b]">{invite.acceptedAt ? 'Accepted' : `Expires ${new Date(invite.expiresAt).toLocaleDateString('en')}`}</p></div></div>) : <p className="py-4 text-sm text-[#64748b]">No invitations yet.</p>}</div></section></div>}
  </section></main>;
}

function Metric({ title, value }: { title: string; value: string }) { return <section className="rounded-2xl border border-[#e2d8f1] bg-white p-5"><p className="text-sm text-[#64748b]">{title}</p><p className="mt-2 text-3xl font-semibold">{value}</p></section>; }
