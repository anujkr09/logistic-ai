'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet, apiPost } from '@/lib/api';

type User = { id: string; name: string; email: string; role: 'admin' | 'staff' | 'driver' | 'customer' };
type Invite = { email: string; name: string; role: string; expiresAt: string; acceptedAt: string | null };

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [message, setMessage] = useState('Loading your secure workspace...');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await apiGet<{ user: User }>('/api/auth/me');
      setUser(result.user); setMessage('');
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

  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/" className="font-bold tracking-[.18em] text-[#173d31]">ZYRAVIQ</Link>
    {user && <div className="flex items-center gap-4"><Link href={user.role === 'driver' ? '/driver' : '/shipments'} className="text-sm font-medium text-[#216747]">{user.role === 'driver' ? 'My deliveries' : 'Shipments'}</Link><div className="hidden text-right sm:block"><p className="text-sm font-medium">{user.name}</p><p className="text-xs capitalize text-[#68756e]">{user.role}</p></div><button onClick={() => void signOut()} className="rounded-lg border border-[#d4ddd7] bg-white px-3 py-2 text-sm">Sign out</button></div>}
  </header><section className="mx-auto mt-16 max-w-6xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#537364]">Operations workspace</p><h1 className="mt-3 text-4xl font-semibold">Welcome{user ? `, ${user.name}` : ''}.</h1><p className="mt-4 max-w-2xl text-lg leading-8 text-[#627069]">Manage shipment bookings, driver assignments, and real status updates from your team.</p>
    {message && <p role="status" className="mt-5 rounded-lg bg-white p-4 text-sm text-[#315744]">{message}</p>}
    {user?.role === 'admin' && <div className="mt-10 grid gap-8 lg:grid-cols-[.8fr_1.2fr]"><section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="text-xl font-semibold">Invite a team member</h2><p className="mt-2 text-sm text-[#68756e]">Invitations expire after 48 hours and can't grant administrator access.</p><form action={invite} className="mt-5 space-y-4">
      <label className="block text-sm font-medium">Full name<input name="name" required maxLength={120} className="mt-2 block w-full rounded-lg border border-[#d4ddd7] px-3 py-2.5" /></label>
      <label className="block text-sm font-medium">Work email<input name="email" type="email" required className="mt-2 block w-full rounded-lg border border-[#d4ddd7] px-3 py-2.5" /></label>
      <label className="block text-sm font-medium">Role<select name="role" className="mt-2 block w-full rounded-lg border border-[#d4ddd7] bg-white px-3 py-2.5"><option value="staff">Staff</option><option value="driver">Driver</option><option value="customer">Customer</option></select></label>
      <button disabled={busy} className="rounded-lg bg-[#216747] px-4 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? 'Sending...' : 'Send invitation'}</button>
    </form></section><section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="text-xl font-semibold">Recent invitations</h2><div className="mt-4 divide-y divide-[#e9eeea]">{invites.length ? invites.map((invite) => <div key={`${invite.email}-${invite.expiresAt}`} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{invite.name}</p><p className="text-sm text-[#68756e]">{invite.email}</p></div><div className="text-right"><p className="text-sm capitalize">{invite.role}</p><p className="text-xs text-[#68756e]">{invite.acceptedAt ? 'Accepted' : `Expires ${new Date(invite.expiresAt).toLocaleDateString('en')}`}</p></div></div>) : <p className="py-4 text-sm text-[#68756e]">No invitations yet.</p>}</div></section></div>}
  </section></main>;
}
